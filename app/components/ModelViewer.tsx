'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Canvas, ThreeEvent } from '@react-three/fiber';
import { OrbitControls, Environment, Grid, TransformControls } from '@react-three/drei';
import * as THREE from 'three';


// --- Components ---
import { Part, JointInstance } from './types';
import { PartObject } from './canvas/PartObject';
import { CameraManager, CameraTracker } from './canvas/CameraControls';
import { PlaneVisual, Line } from './canvas/VisualHelpers';
import { ConnectorGizmo } from './canvas/ConnectorGizmo';
import { ThemeToggle } from './ui/ThemeToggle';
import { RightSidebar } from './ui/RightSidebar';
import { LeftSidebar } from './ui/LeftSidebar';
import { ConnectorListPanel } from './ui/panels/ConnectorListPanel';

// --- Custom Hooks ---
import { useModelLoader } from '../hooks/useModelLoader';
import { useDrawing } from '../hooks/useDrawing';
import { useJoints } from '../hooks/useJoints';
import { useSlicer } from '../hooks/useSlicer';

export type { Part, JointInstance };

export default function ModelViewer() {
    // --- Core State ---
    const [modelGeo, setModelGeo] = useState<THREE.BufferGeometry | null>(null);
    const [modelMesh, setModelMesh] = useState<THREE.Mesh | null>(null);
    const [parts, setParts] = useState<Part[]>([]);
    const [selectedPartIds, setSelectedPartIds] = useState<string[]>([]);
    const [transformMode, setTransformMode] = useState<'translate' | 'rotate'>('translate');
    const [isModelTransforming, setIsModelTransforming] = useState(false);
    const [snapEnabled, setSnapEnabled] = useState(false);
    const [modelRotation, setModelRotation] = useState(new THREE.Euler(0, 0, 0));

    // --- View State ---
    const [viewMode, setViewMode] = useState<'solid' | 'wireframe'>('solid');
    const [cameraPos, setCameraPos] = useState({ x: 0, y: 0, z: 0 });
    const [cameraAction, setCameraAction] = useState<string | null>(null);
    const cameraRef = useRef<THREE.Camera | null>(null);
    const [theme, setTheme] = useState<'dark' | 'light'>('dark');

    // --- Hooks ---
    const drawing = useDrawing(modelGeo, modelMesh, 50);
    const joints = useJoints(selectedPartIds, setSelectedPartIds, setParts, drawing.refineSettings.tolerance, drawing.lastCutNormal);
    const loader = useModelLoader({
        setParts, setPoints: drawing.setPoints,
        setIsDrawing: drawing.setIsDrawing, setIsRefining: drawing.setIsRefining,
        setDrawingPlaneVisual: drawing.setDrawingPlaneVisual, drawingPlaneRef: drawing.drawingPlaneRef,
        setCameraAction, setModelGeo
    });

    const slicer = useSlicer({
        modelGeo, modelMesh, drawing, joints,
        setParts, setModelGeo, setSelectedPartIds, theme, cameraRef
    });

    useEffect(() => {
        if (typeof window !== 'undefined') {
            document.documentElement.classList.remove('dark', 'light');
            document.documentElement.classList.add(theme);
        }
    }, [theme]);

    // Global Handlers
    const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
        drawing.handleDrawingPointerMove(e);
        joints.handleConnectorHover(e);
    }
    const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
        drawing.handleDrawingPointerDown(e);
    }

    const updatePart = (id: string, pos: THREE.Vector3, rot: THREE.Euler) => {
        setParts(prev => prev.map(p => p.id === id ? { ...p, position: pos, rotation: rot } : p));
    };

    const resetAll = () => {
        setParts([]);
        drawing.setPoints([]);
        drawing.setIsDrawing(false);
        drawing.setIsRefining(false);
        setModelGeo(modelGeo);
    };

    // Keyboard Shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
                e.preventDefault();
                drawing.setPoints(prev => prev.slice(0, -1));
            }
            if ((e.key === 'Delete' || e.key === 'Backspace') && joints.selectedJointId) {
                joints.deleteJoint(joints.selectedJointId);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [joints.selectedJointId, joints.deleteJoint]);

    return (
        <div className="relative h-screen w-full bg-background text-foreground overflow-hidden font-sans select-none" onContextMenu={(e) => e.preventDefault()}>

            {/* Header */}
            <div className="absolute top-0 w-full z-50 p-6 flex justify-between pointer-events-none">
                <div className="pointer-events-auto">
                    <h1 className="text-3xl font-extrabold bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent">PolyCutter</h1>
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-widest ml-1">Advanced Slicer</span>
                </div>
                <div className="pointer-events-auto flex gap-2">
                    <ThemeToggle theme={theme} toggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} />
                </div>
            </div>

            {/* Left Sidebar */}
            <LeftSidebar
                modelGeo={modelGeo} parts={parts} inputRef={loader.inputRef}
                isLoading={loader.isLoading} loadingStatus={loader.loadingStatus} loadingProgress={loader.loadingProgress}
                handleFileUpload={loader.handleFileUpload} resetAll={resetAll}
                selectedPartIds={selectedPartIds} setSelectedPartIds={setSelectedPartIds}
            />

            {/* Right Sidebar */}
            <RightSidebar
                viewMode={viewMode} setViewMode={setViewMode}
                parts={parts} selectedPartIds={selectedPartIds}
                modelGeo={modelGeo} modelMesh={modelMesh}
                transformMode={transformMode} setTransformMode={setTransformMode}
                isModelTransforming={isModelTransforming} setIsModelTransforming={setIsModelTransforming}
                snapEnabled={snapEnabled} setSnapEnabled={setSnapEnabled}
                modelRotation={modelRotation} setModelRotation={setModelRotation}
                updatePart={updatePart}
                drawing={drawing} joints={joints} slicer={slicer}
                setIsPlacing={joints.setIsPlacing}
                deleteJoint={joints.deleteJoint}
            />

            {/* Canvas */}
            <Canvas shadows camera={{ position: [0, 80, 160], fov: 50, near: 0.1, far: 20000 }}>
                <color attach="background" args={[theme === 'dark' ? '#020617' : '#f8fafc']} />
                <Environment preset={theme === 'dark' ? "city" : "apartment"} />
                <ambientLight intensity={3.0} />
                <pointLight position={[50, 50, 50]} intensity={2.5} />
                <axesHelper args={[100]} />
                <Grid infiniteGrid sectionSize={10} sectionColor={theme === 'dark' ? "#334155" : "#cbd5e1"} cellColor={theme === 'dark' ? "#1e293b" : "#e2e8f0"} fadeDistance={250} />
                <CameraTracker onUpdate={setCameraPos} cameraRef={cameraRef} />
                <OrbitControls makeDefault enableDamping dampingFactor={0.1} enabled={!drawing.isDrawing || drawing.drawingMode !== 'freehand'} />
                <CameraManager action={cameraAction} onHandled={() => setCameraAction(null)} bounds={loader.modelRadius} />

                <group position={[0, 0, 0]}>
                    <PlaneVisual visual={drawing.drawingPlaneVisual} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} />

                    {modelGeo && !parts.length && (
                        <>
                            <mesh geometry={modelGeo} ref={setModelMesh} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove}>
                                {viewMode === 'wireframe' ? <meshBasicMaterial color="red" wireframe side={THREE.DoubleSide} /> : <meshStandardMaterial color={theme === 'dark' ? "#6366f1" : "#4f46e5"} roughness={0.3} side={THREE.DoubleSide} />}
                            </mesh>
                            {isModelTransforming && modelMesh && <TransformControls object={modelMesh} mode={transformMode} rotationSnap={snapEnabled ? Math.PI / 2 : null} onMouseUp={() => { if (modelMesh) setModelRotation(modelMesh.rotation.clone()); }} />}
                        </>
                    )}

                    {parts.map((part) => (
                        <PartObject
                            key={part.id} part={part} isSelected={selectedPartIds.includes(part.id)}
                            transformMode={transformMode} rotationSnap={snapEnabled ? Math.PI / 2 : null}
                            showGizmo={selectedPartIds.length === 1}
                            onSelect={(e) => {
                                if (joints.connectorMode) { joints.handleConnectorClick(e, part.id); return; }
                                if (e.ctrlKey || e.shiftKey) { setSelectedPartIds(prev => prev.includes(part.id) ? prev.filter(id => id !== part.id) : [...prev, part.id]); } else { setSelectedPartIds([part.id]); }
                            }}
                            onPointerMove={(e) => {
                                if (joints.connectorMode && e.face) {
                                    e.stopPropagation(); // Stop propagation here if interacting with part
                                    joints.handleConnectorHover(e);
                                }
                            }}
                            onContextMenu={(e) => joints.handleContextMenu(e)}
                            onUpdate={(pos, rot) => updatePart(part.id, pos, rot)}
                        />
                    ))}

                    {/* Selected Joint Highlight */}
                    {joints.selectedJointId && (() => {
                        const j = joints.activeJoints.find(j => j.id === joints.selectedJointId);
                        if (!j) return null;
                        return (
                            <mesh position={j.position} rotation={j.rotation}>
                                <cylinderGeometry args={[j.params.diameter / 2 + 0.2, j.params.diameter / 2 + 0.2, j.params.depth + 0.5, 32]} />
                                <meshBasicMaterial color="#3b82f6" transparent opacity={0.4} depthTest={false} />
                            </mesh>
                        );
                    })()}

                    {drawing.points.length > 0 && <Line points={drawing.points} color={drawing.isRefining ? "#64748b" : "#fbbf24"} lineWidth={drawing.isRefining ? 1 : drawing.brushSize ? drawing.brushSize * 5 : 2.5} />}

                    {/* Ghost Preview */}
                    {joints.connectorMode && joints.ghostPreview && (
                        <mesh position={joints.ghostPreview.position} rotation={joints.ghostPreview.rotation}>
                            <cylinderGeometry args={[joints.jointParams.diameter / 2, joints.jointParams.diameter / 2, joints.jointParams.depth, 16]} />
                            <meshStandardMaterial
                                color={joints.ghostPreview.isValid ? "#84cc16" : "#ef4444"}
                                transparent opacity={0.6} depthTest={false}
                                emissive={joints.ghostPreview.isValid ? "#84cc16" : "#ef4444"}
                                emissiveIntensity={0.5}
                            />
                        </mesh>
                    )}

                    {drawing.isRefining && drawing.refinedPoints.length > 0 && (
                        <>
                            {drawing.projectionMode === 'view' && <group><Line points={drawing.refinedPoints} color="#ef4444" lineWidth={2} /></group>}
                            {drawing.refineSettings.axisLock !== 'none' && drawing.refinedPoints.length >= 2 && <Line points={[drawing.refinedPoints[0].clone().add(new THREE.Vector3(-1000, 0, 0)), drawing.refinedPoints[0].clone().add(new THREE.Vector3(1000, 0, 0))]} color={drawing.refineSettings.axisLock === 'x' ? 'red' : drawing.refineSettings.axisLock === 'y' ? 'green' : 'blue'} lineWidth={1} />}
                            {drawing.projectionMode !== 'view' && <Line points={drawing.refinedPoints} color="#f97316" lineWidth={4} />}
                            {drawing.refinedPoints.map((p, i) => <mesh key={`r${i}`} position={p}><sphereGeometry args={[0.8, 8, 8]} /><meshBasicMaterial color={drawing.projectionMode === 'view' ? "#ef4444" : "#f97316"} toneMapped={false} /></mesh>)}
                        </>
                    )}

                    {drawing.isDrawing && ['line', 'polyline'].includes(drawing.drawingMode) && drawing.points.length > 0 && drawing.cursorPoint && <Line points={[drawing.points[drawing.points.length - 1], drawing.cursorPoint]} color="#fbbf24" lineWidth={2.5} />}
                    {drawing.isDrawing && drawing.cursorPoint && <mesh position={drawing.cursorPoint}><sphereGeometry args={[loader.modelRadius * 0.015, 16, 16]} /><meshBasicMaterial color="#ef4444" /></mesh>}
                </group>
            </Canvas>
        </div>
    );
}
