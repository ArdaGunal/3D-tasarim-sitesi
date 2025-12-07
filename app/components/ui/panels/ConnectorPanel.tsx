
import React from 'react';
import { clsx } from 'clsx';
import { Circle as CircleIcon, Hexagon, Square, Zap, RotateCcw } from 'lucide-react';
import { JointType, JointParams } from '@/lib/joints';
import { Part, JointInstance } from '../../types';

// Temporarily defining types here if not exported from ModelViewer yet, or importing them.
// Ideally, types should be in a separate definition file or imported from logic.
// For now, I'll rely on props passed in.

interface ConnectorPanelProps {
    connectorMode: boolean;
    setConnectorMode: (v: boolean) => void;
    setBaseParts: (v: any[]) => void;
    setActiveJoints: (v: any[]) => void;
    baseParts: any[];
    activeJoints: any[];
    rebuildParts: (base: any[], joints: any[]) => void;
    jointType: JointType;
    setJointType: (t: JointType) => void;
    jointParams: JointParams;
    setJointParams: (p: any) => void;
    isPlacing: boolean;
    setIsPlacing: (v: boolean) => void;
}

export function ConnectorPanel({
    connectorMode, setConnectorMode, setBaseParts, setActiveJoints,
    baseParts, activeJoints, rebuildParts,
    jointType, setJointType,
    jointParams, setJointParams,
    isPlacing, setIsPlacing
}: ConnectorPanelProps) {
    if (!connectorMode) return null;

    return (
        <div className="pointer-events-auto p-4 rounded-2xl bg-card/90 backdrop-blur-xl border border-border shadow-2xl space-y-3 w-80 max-h-[85vh] overflow-y-auto"
        >
            <div className="flex items-center justify-between pb-2 border-b border-border">
                <div className="flex items-center gap-2">
                    <Zap className={isPlacing ? "text-green-500 animate-pulse" : "text-amber-500"} size={18} />
                    <span className="font-bold text-sm">{isPlacing ? "Placing..." : "Connector Mode"}</span>
                    {!isPlacing && (
                        <button onClick={() => setIsPlacing(true)} className="bg-primary/20 hover:bg-primary text-primary hover:text-white p-0.5 rounded transition-colors" title="Start Placing">
                            <Zap size={14} />
                        </button>
                    )}
                </div>
                <button
                    onClick={() => {
                        setConnectorMode(false);
                        setIsPlacing(false);
                        // Don't clear activeJoints - persist connectors!
                    }}
                    className="text-[10px] bg-primary text-white px-2 py-1 rounded hover:bg-primary/80 transition-colors"
                >
                    Finish
                </button>
            </div>

            {!isPlacing && (
                <button
                    onClick={() => setIsPlacing(true)}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-95"
                >
                    <div className="bg-white/20 p-1 rounded-full"><Zap size={14} fill="currentColor" /></div>
                    Add Connector
                </button>
            )}

            <div className="text-xs text-muted-foreground p-2 bg-secondary/30 rounded border border-amber-500/20">
                {isPlacing ? "Click on cut surfaces to add connectors." : "Select a connector type below and click 'Add Connector' to start."}
            </div>
            <div className="grid grid-cols-3 gap-1 bg-secondary/30 p-1 rounded-lg">
                {[{ id: 'dowel', label: 'Dowel', icon: CircleIcon }, { id: 'pin', label: 'Pin', icon: Hexagon }, { id: 'oval', label: 'Oval', icon: Square }, { id: 'snap', label: 'Snap', icon: Zap }, { id: 'magnet', label: 'Magnet', icon: CircleIcon }].map(type => (
                    <button key={type.id} onClick={() => { setJointType(type.id as JointType); setJointParams((p: any) => ({ ...p, type: type.id as JointType })); }} className={clsx("py-1.5 text-[10px] font-bold rounded flex flex-col items-center justify-center gap-1 transition-all", jointType === type.id ? "bg-primary text-white shadow-sm" : "text-muted-foreground hover:bg-secondary/50")}><type.icon size={12} /> {type.label}</button>
                ))}
            </div>
            <div className="space-y-2 pt-2 border-t border-border/50">
                <div className="text-[10px] font-bold text-muted-foreground uppercase mb-1">Parameters</div>

                {/* Diameter */}
                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-medium text-muted-foreground w-20">Diameter:</span>
                    <input
                        type="number"
                        value={jointParams.diameter}
                        onChange={(e) => setJointParams({ ...jointParams, diameter: parseFloat(e.target.value) || 0 })}
                        className="flex-1 bg-secondary/50 rounded px-2 py-1 text-xs text-center focus:outline-none focus:ring-1 focus:ring-primary"
                        step="0.1"
                        min="0.1"
                    />
                    <span className="text-[9px] text-muted-foreground">mm</span>
                </div>

                {/* Depth */}
                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-medium text-muted-foreground w-20">Depth:</span>
                    <input
                        type="number"
                        value={jointParams.depth}
                        onChange={(e) => setJointParams({ ...jointParams, depth: parseFloat(e.target.value) || 0 })}
                        className="flex-1 bg-secondary/50 rounded px-2 py-1 text-xs text-center focus:outline-none focus:ring-1 focus:ring-primary"
                        step="0.1"
                        min="0.1"
                    />
                    <span className="text-[9px] text-muted-foreground">mm</span>
                </div>

                {/* Tolerance */}
                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-medium text-muted-foreground w-20">Tolerance:</span>
                    <input
                        type="number"
                        value={jointParams.tolerance}
                        onChange={(e) => setJointParams({ ...jointParams, tolerance: parseFloat(e.target.value) || 0 })}
                        className="flex-1 bg-secondary/50 rounded px-2 py-1 text-xs text-center focus:outline-none focus:ring-1 focus:ring-primary"
                        step="0.01"
                        min="0"
                    />
                    <span className="text-[9px] text-muted-foreground">mm</span>
                </div>

                {/* Rotation Angles */}
                <div className="pt-2 border-t border-border/30">
                    <div className="text-[10px] font-bold text-muted-foreground uppercase mb-1">Rotation Offset (°)</div>
                    <div className="grid grid-cols-3 gap-1">
                        {(['x', 'y', 'z'] as const).map(axis => (
                            <div key={axis} className="bg-secondary/30 rounded p-1">
                                <div className="text-[9px] font-bold text-muted-foreground text-center uppercase mb-0.5">{axis}</div>
                                <input
                                    type="number"
                                    value={jointParams.rotationOffset?.[axis] || 0}
                                    onChange={(e) => setJointParams({
                                        ...jointParams,
                                        rotationOffset: {
                                            ...(jointParams.rotationOffset || { x: 0, y: 0, z: 0 }),
                                            [axis]: parseFloat(e.target.value) || 0
                                        }
                                    })}
                                    className="w-full bg-secondary/50 rounded px-1 py-0.5 text-[10px] text-center focus:outline-none focus:ring-1 focus:ring-primary"
                                    step="1"
                                />
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            <div className="pt-2 border-t border-border mt-2"><div className="flex justify-between items-center text-xs text-muted-foreground"><span>Active Joints: {activeJoints.length}</span><button onClick={() => { const newJoints = [...activeJoints]; newJoints.pop(); setActiveJoints(newJoints); rebuildParts(baseParts, newJoints); }} className="hover:text-red-500"><RotateCcw size={12} /></button></div></div>
        </div>
    );
}
