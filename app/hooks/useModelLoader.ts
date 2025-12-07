
import { useState, useRef } from 'react';
import * as THREE from 'three';
import { STLLoader } from 'three-stdlib';
import { Part } from '../components/types';

interface UseModelLoaderProps {
    setParts: (parts: Part[]) => void;
    setPoints: (points: THREE.Vector3[]) => void;
    setIsDrawing: (v: boolean) => void;
    setIsRefining: (v: boolean) => void;
    setDrawingPlaneVisual: (v: any) => void;
    drawingPlaneRef: any;
    setCameraAction: (v: string | null) => void;
    setModelGeo: (geo: THREE.BufferGeometry | null) => void;
}

export function useModelLoader({
    setParts, setPoints, setIsDrawing, setIsRefining,
    setDrawingPlaneVisual, drawingPlaneRef, setCameraAction, setModelGeo
}: UseModelLoaderProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [loadingProgress, setLoadingProgress] = useState(0);
    const [loadingStatus, setLoadingStatus] = useState("");
    const [modelRadius, setModelRadius] = useState(50);
    const inputRef = useRef<HTMLInputElement>(null);

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsLoading(true);
        setLoadingProgress(0);
        setLoadingStatus(`Reading ${file.name}...`);

        const isOBJ = file.name.toLowerCase().endsWith('.obj');
        const reader = new FileReader();

        reader.onprogress = (ev) => ev.lengthComputable && setLoadingProgress(Math.round((ev.loaded / ev.total) * 100));

        reader.onload = async (ev) => {
            const result = ev.target?.result;
            setLoadingStatus("Parsing 3D data...");
            setTimeout(async () => {
                try {
                    let geo: THREE.BufferGeometry;
                    if (isOBJ) {
                        const { OBJLoader } = await import('three-stdlib');
                        const loader = new OBJLoader();
                        const group = loader.parse(result as string);
                        let foundGeo: THREE.BufferGeometry | null = null;
                        group.traverse((child) => {
                            if (foundGeo) return;
                            if ((child as THREE.Mesh).isMesh) foundGeo = (child as THREE.Mesh).geometry;
                        });
                        if (!foundGeo) throw new Error("No mesh found in OBJ");
                        geo = foundGeo;
                    } else {
                        const loader = new STLLoader();
                        geo = loader.parse(result as ArrayBuffer);
                    }
                    geo.center(); geo.computeVertexNormals(); geo.computeBoundingSphere();

                    const rad = geo.boundingSphere?.radius || 50;
                    setModelRadius(rad);
                    setModelGeo(geo);

                    // Reset States
                    setParts([]);
                    setPoints([]);
                    drawingPlaneRef.current = null;
                    setDrawingPlaneVisual(null);
                    setCameraAction('fit');
                    setIsRefining(false);
                } catch (err) {
                    alert("Load Failed: " + (err as Error).message);
                } finally {
                    setIsLoading(false); setLoadingStatus("");
                }
            }, 50);
        };
        if (isOBJ) reader.readAsText(file); else reader.readAsArrayBuffer(file);
    };

    return {
        isLoading, loadingProgress, loadingStatus, modelRadius, inputRef, handleFileUpload
    };
}
