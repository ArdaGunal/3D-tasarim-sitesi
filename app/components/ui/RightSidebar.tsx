import React from 'react';
import { clsx } from 'clsx';
import { Box, Layers } from 'lucide-react';
import * as THREE from 'three';

import { Part } from '../types';
import { ConnectorPanel } from './panels/ConnectorPanel';
import { ConnectorEntryPanel } from './panels/ConnectorEntryPanel';
import { DrawingPanel } from './panels/DrawingPanel';
import { TransformPanel, ModelTransformPanel } from './panels/TransformPanel';
import { RefinementPanel } from './panels/RefinementPanel';

interface RightSidebarProps {
    // State
    viewMode: 'solid' | 'wireframe';
    setViewMode: (v: 'solid' | 'wireframe') => void;
    parts: Part[];
    selectedPartIds: string[];
    modelGeo: THREE.BufferGeometry | null;
    modelMesh: THREE.Mesh | null;
    transformMode: 'translate' | 'rotate';
    setTransformMode: (v: 'translate' | 'rotate') => void;
    isModelTransforming: boolean;
    setIsModelTransforming: (v: boolean) => void;
    snapEnabled: boolean;
    setSnapEnabled: (v: boolean) => void;
    modelRotation: THREE.Euler;
    setModelRotation: (v: THREE.Euler) => void;

    // Functions
    updatePart: (id: string, pos: THREE.Vector3, rot: THREE.Euler) => void;

    // Hooks
    drawing: any;
    joints: any;
    slicer: any;

    // Joint specific props passed from ModelViewer
    setIsPlacing?: (v: boolean) => void;
    deleteJoint?: (id: string) => void;
}

export function RightSidebar({
    viewMode, setViewMode,
    parts, selectedPartIds, modelGeo, modelMesh,
    transformMode, setTransformMode,
    isModelTransforming, setIsModelTransforming,
    snapEnabled, setSnapEnabled,
    modelRotation, setModelRotation,
    updatePart,
    drawing, joints, slicer,
    setIsPlacing, deleteJoint
}: RightSidebarProps) {

    return (
        <div className="absolute top-24 right-6 z-40 w-80 flex flex-col gap-4 pointer-events-none animate-in slide-in-from-right">

            {/* View Mode Toggles */}
            {!drawing.isRefining && (
                <div className="pointer-events-auto grid grid-cols-2 gap-2 p-1 bg-card/80 backdrop-blur border border-border rounded-xl">
                    <button onClick={() => setViewMode('solid')} className={clsx("py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2", viewMode === 'solid' ? "bg-primary text-primary-foreground" : "hover:bg-secondary")}><Box size={14} /> Solid</button>
                    <button onClick={() => setViewMode('wireframe')} className={clsx("py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2", viewMode === 'wireframe' ? "bg-primary text-primary-foreground" : "hover:bg-secondary")}><Layers size={14} /> Wireframe</button>
                </div>
            )}

            {/* Part Transform Controls */}
            <TransformPanel
                isRefining={drawing.isRefining} parts={parts} selectedPartIds={selectedPartIds}
                transformMode={transformMode} setTransformMode={setTransformMode}
                snapEnabled={snapEnabled} setSnapEnabled={setSnapEnabled} updatePart={updatePart}
            />

            {/* Active Connector Tool (Editing/Placing) */}
            <ConnectorPanel
                connectorMode={joints.connectorMode} setConnectorMode={joints.setConnectorMode}
                setBaseParts={joints.setBaseParts} setActiveJoints={joints.setActiveJoints}
                baseParts={joints.baseParts} activeJoints={joints.activeJoints} rebuildParts={joints.rebuildParts}
                jointType={joints.jointType} setJointType={joints.setJointType}
                jointParams={joints.jointParams} setJointParams={joints.setJointParams}
                isPlacing={joints.isPlacing} setIsPlacing={joints.setIsPlacing}
            />

            {/* Helper to Open Connector Mode */}
            <ConnectorEntryPanel
                isRefining={drawing.isRefining}
                connectorMode={joints.connectorMode}
                parts={parts}
                selectedPartIds={selectedPartIds}
                setBaseParts={joints.setBaseParts}
                setConnectorMode={joints.setConnectorMode}
                setActiveJoints={joints.setActiveJoints}
                setIsPlacing={joints.setIsPlacing}
            />

            {/* Drawing Tools */}
            <DrawingPanel
                isDrawing={drawing.isDrawing} setIsDrawing={drawing.setIsDrawing} isModelTransforming={isModelTransforming}
                drawingMode={drawing.drawingMode} setDrawingMode={drawing.setDrawingMode}
                magneticSnap={drawing.magneticSnap} setMagneticSnap={drawing.setMagneticSnap}
                points={drawing.points} setPoints={drawing.setPoints} startRefinement={drawing.startRefinement}
                modelGeo={modelGeo} parts={parts} setDrawingPlaneVisual={drawing.setDrawingPlaneVisual}
                drawingPlaneRef={drawing.drawingPlaneRef} setCursorPoint={drawing.setCursorPoint}
            />

            {/* Model Transform (Initial Load) */}
            {!drawing.isRefining && modelGeo && !parts.length && !drawing.isDrawing && (
                <ModelTransformPanel
                    isModelTransforming={isModelTransforming} setIsModelTransforming={setIsModelTransforming}
                    transformMode={transformMode} setTransformMode={setTransformMode}
                    snapEnabled={snapEnabled} setSnapEnabled={setSnapEnabled}
                    modelRotation={modelRotation} setModelRotation={setModelRotation} modelMesh={modelMesh}
                />
            )}

            {/* Slicing Refinement UI */}
            <RefinementPanel
                isRefining={drawing.isRefining} setIsRefining={drawing.setIsRefining} setIsDrawing={drawing.setIsDrawing}
                refineSettings={drawing.refineSettings} setRefineSettings={drawing.setRefineSettings}
                projectionMode={drawing.projectionMode} setProjectionMode={drawing.setProjectionMode}
                performFinalSlice={slicer.performFinalSlice} slicing={slicer.slicing}
            />
        </div>
    );
}
