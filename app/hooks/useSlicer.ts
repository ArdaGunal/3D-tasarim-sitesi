
import { useState, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Part } from '../components/types';
import { useJoints } from './useJoints';
import { useDrawing } from './useDrawing';

// Define return types for the hooks to use in props
type DrawingHook = ReturnType<typeof useDrawing>;
type JointsHook = ReturnType<typeof useJoints>;

interface UseSlicerProps {
    modelGeo: THREE.BufferGeometry | null;
    modelMesh: THREE.Mesh | null;
    drawing: DrawingHook;
    joints: JointsHook;
    setParts: (parts: Part[]) => void;
    setModelGeo: (geo: THREE.BufferGeometry | null) => void;
    setSelectedPartIds: (ids: string[]) => void;
    theme: 'dark' | 'light';
    cameraRef: React.MutableRefObject<THREE.Camera | null>;
}

export function useSlicer({
    modelGeo, modelMesh, drawing, joints, setParts, setModelGeo, setSelectedPartIds, theme, cameraRef
}: UseSlicerProps) {
    const [slicing, setSlicing] = useState(false);
    const workerRef = useRef<Worker | null>(null);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            workerRef.current = new Worker(new URL('../workers/slicer.worker.ts', import.meta.url));
            workerRef.current.onmessage = (e: MessageEvent) => {
                const { success, parts: rawParts, error } = e.data;
                if (success) {
                    const newParts: Part[] = rawParts.map((p: any, index: number) => {
                        const g = new THREE.BufferGeometry();
                        g.setAttribute('position', new THREE.Float32BufferAttribute(p.position, 3));
                        if (p.normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(p.normal, 3));
                        if (p.index) g.setIndex(new THREE.BufferAttribute(p.index, 1));
                        return {
                            id: `part-${Date.now()}-${index}`,
                            geometry: g,
                            position: new THREE.Vector3(index * 20, 0, 0),
                            rotation: new THREE.Euler(0, 0, 0),
                            scale: new THREE.Vector3(1, 1, 1),
                            color: rawParts.length === 2 && index % 2 ? "#f472b6" : "#14b8a6", // Basic alternating color
                            visible: true
                        };
                    });

                    // Fix colors more robustly if needed
                    newParts.forEach((p, i) => p.color = i % 2 ? "#f472b6" : "#14b8a6");

                    setParts(newParts);
                    setModelGeo(null);
                    drawing.setIsRefining(false);
                    drawing.setPoints([]);

                    // Reset drawing visual references safely
                    if (drawing.drawingPlaneRef) drawing.drawingPlaneRef.current = null;
                    drawing.setDrawingPlaneVisual(null);

                    if (drawing.refineSettings.mode === 'joint' && newParts.length === 2) {
                        setSelectedPartIds(newParts.map(p => p.id));
                        joints.setBaseParts(newParts);
                        joints.setConnectorMode(true);
                        joints.setActiveJoints([]);
                    } else {
                        setSelectedPartIds([]);
                    }
                } else {
                    alert("Failure: " + error);
                }
                setSlicing(false);
            };
        }
        return () => { workerRef.current?.terminate(); }
    }, [theme, drawing.refineSettings.mode, drawing.setIsRefining, drawing.setPoints, drawing.setDrawingPlaneVisual, joints.setBaseParts, joints.setConnectorMode, joints.setActiveJoints, setParts, setModelGeo, setSelectedPartIds]);

    const performFinalSlice = () => {
        if (!modelGeo || drawing.refinedPoints.length < 2 || !workerRef.current) return;
        setSlicing(true);
        const cam = drawing.projectionMode === 'view' ? cameraRef.current : undefined;

        const position = modelGeo.attributes.position.array;
        const normal = modelGeo.attributes.normal?.array;
        const index = modelGeo.index?.array;

        workerRef.current.postMessage({
            geometryBuffer: { position, normal, index },
            matrixWorld: modelMesh?.matrixWorld.toArray() || new THREE.Matrix4().toArray(),
            points: drawing.refinedPoints.map(p => ({ x: p.x, y: p.y, z: p.z })),
            tolerance: drawing.refineSettings.tolerance,
            cameraPosition: cam ? { x: cam.position.x, y: cam.position.y, z: cam.position.z } : undefined,
            cameraQuaternion: cam ? { x: cam.quaternion.x, y: cam.quaternion.y, z: cam.quaternion.z, w: cam.quaternion.w } : undefined,
            cameraProjectionMatrix: cam?.projectionMatrix.toArray(),
            projectionMode: drawing.projectionMode
        });
    };

    return { slicing, performFinalSlice };
}
