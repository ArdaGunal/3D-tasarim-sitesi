import React from 'react';
import { clsx } from 'clsx';
import { Move3d, ArrowRightLeft, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { Part } from '../../types';
import { RotateControls } from '../RotateControls';

interface TransformPanelProps {
    isRefining: boolean;
    parts: Part[];
    selectedPartIds: string[];
    transformMode: 'translate' | 'rotate';
    setTransformMode: (v: 'translate' | 'rotate') => void;
    snapEnabled: boolean;
    setSnapEnabled: (v: boolean) => void;
    updatePart: (id: string, pos: THREE.Vector3, rot: THREE.Euler) => void;
}

export function TransformPanel({
    isRefining, parts, selectedPartIds,
    transformMode, setTransformMode,
    snapEnabled, setSnapEnabled,
    updatePart
}: TransformPanelProps) {
    if (isRefining || parts.length === 0 || selectedPartIds.length !== 1) return null;

    return (
        <div className="pointer-events-auto p-4 rounded-2xl bg-card/90 backdrop-blur-xl border border-border shadow-2xl space-y-3 animate-in fade-in slide-in-from-right-4">
            <div className="flex items-center gap-2 pb-2 border-b border-border">
                <Move3d className="text-primary" size={18} />
                <span className="font-bold text-sm">Transform Part</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setTransformMode('translate')} className={clsx("py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all", transformMode === 'translate' ? "bg-blue-600 text-white shadow-sm" : "bg-secondary hover:bg-secondary/80 text-muted-foreground")}>
                    <ArrowRightLeft size={14} /> Move
                </button>
                <button onClick={() => setTransformMode('rotate')} className={clsx("py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all", transformMode === 'rotate' ? "bg-blue-600 text-white shadow-sm" : "bg-secondary hover:bg-secondary/80 text-muted-foreground")}>
                    <RotateCcw size={14} /> Rotate
                </button>
            </div>
            {transformMode === 'rotate' && (() => {
                const part = parts.find(p => p.id === selectedPartIds[0]);
                if (!part) return null;
                return (
                    <RotateControls
                        rotation={part.rotation}
                        snapEnabled={snapEnabled}
                        setSnapEnabled={setSnapEnabled}
                        onUpdate={(newRot) => updatePart(part.id, part.position, newRot)}
                    />
                );
            })()}
        </div>
    );
}

interface ModelTransformPanelProps {
    isModelTransforming: boolean;
    setIsModelTransforming: (v: boolean) => void;
    transformMode: 'translate' | 'rotate';
    setTransformMode: (v: 'translate' | 'rotate') => void;
    snapEnabled: boolean;
    setSnapEnabled: (v: boolean) => void;
    modelRotation: THREE.Euler;
    setModelRotation: (v: THREE.Euler) => void;
    modelMesh: THREE.Mesh | null;
}

export function ModelTransformPanel({
    isModelTransforming, setIsModelTransforming,
    transformMode, setTransformMode,
    snapEnabled, setSnapEnabled,
    modelRotation, setModelRotation, modelMesh
}: ModelTransformPanelProps) {
    if (!isModelTransforming) return (
        <button onClick={() => setIsModelTransforming(!isModelTransforming)} className={clsx("pointer-events-auto w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border transition-all", isModelTransforming ? "bg-amber-500 text-white border-amber-600 shadow-lg" : "bg-card hover:bg-secondary border-border text-muted-foreground hover:text-foreground")}>
            {isModelTransforming ? "Done Editing" : "Adjust Model Position"} <Move3d size={14} />
        </button>
    );

    return (
        <>
            <button onClick={() => setIsModelTransforming(!isModelTransforming)} className={clsx("pointer-events-auto w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border transition-all", isModelTransforming ? "bg-amber-500 text-white border-amber-600 shadow-lg" : "bg-card hover:bg-secondary border-border text-muted-foreground hover:text-foreground")}>
                {isModelTransforming ? "Done Editing" : "Adjust Model Position"} <Move3d size={14} />
            </button>
            <div className="pointer-events-auto p-4 rounded-2xl bg-card/90 backdrop-blur-xl border border-border shadow-2xl space-y-3 animate-in slide-in-from-right-2">
                <div className="flex items-center gap-2 pb-2 border-b border-border">
                    <Move3d className="text-primary" size={18} />
                    <span className="font-bold text-sm">Transform Model</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => setTransformMode('translate')} className={clsx("py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all", transformMode === 'translate' ? "bg-blue-600 text-white shadow-sm" : "bg-secondary hover:bg-secondary/80 text-muted-foreground")}>
                        <ArrowRightLeft size={14} /> Move
                    </button>
                    <button onClick={() => setTransformMode('rotate')} className={clsx("py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all", transformMode === 'rotate' ? "bg-blue-600 text-white shadow-sm" : "bg-secondary hover:bg-secondary/80 text-muted-foreground")}>
                        <RotateCcw size={14} /> Rotate
                    </button>
                </div>
                {transformMode === 'rotate' && (
                    <RotateControls
                        rotation={modelRotation}
                        snapEnabled={snapEnabled}
                        setSnapEnabled={setSnapEnabled}
                        onUpdate={(newRot) => {
                            if (modelMesh) {
                                modelMesh.rotation.copy(newRot);
                                setModelRotation(newRot);
                            }
                        }}
                    />
                )}
            </div>
        </>
    );
}
