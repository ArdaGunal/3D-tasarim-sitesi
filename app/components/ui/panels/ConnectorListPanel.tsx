import React from 'react';
import { Edit2, Zap, Trash2 } from 'lucide-react';
import { JointInstance } from '../../types';
import { JointParams } from '@/lib/joints';

interface ConnectorListPanelProps {
    connectorMode: boolean;
    activeJoints: JointInstance[];
    selectedJointId: string | null;
    setSelectedJointId: (id: string | null) => void;
    setJointParams: (params: JointParams) => void;
    setIsPlacing: (v: boolean) => void;
    deleteJoint: (id: string) => void;
}

/**
 * ConnectorListPanel - Shows list of existing connectors in bottom-left
 * Allows selecting and deleting connectors
 */
export function ConnectorListPanel({
    connectorMode, activeJoints, selectedJointId, setSelectedJointId,
    setJointParams, setIsPlacing, deleteJoint
}: ConnectorListPanelProps) {
    // ConnectorListPanel
    if (!connectorMode || activeJoints.length === 0) return null;

    return (
        <div className="fixed bottom-2 left-6 z-50 w-80 h-72 pointer-events-auto bg-card/95 backdrop-blur-xl border border-border rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            {/* Header */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-secondary/30">
                <Edit2 size={16} className="text-primary" />
                <span className="font-bold text-sm">Edit Connectors</span>
                <div className="ml-auto bg-primary/20 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {activeJoints.length}
                </div>
            </div>

            {/* Scrollable Connector List */}
            <div className="overflow-y-auto overflow-x-hidden flex-1 p-2 space-y-1.5">
                {activeJoints.map((joint, index) => {
                    const isSelected = selectedJointId === joint.id;
                    return (
                        <div
                            key={joint.id}
                            onClick={() => { setSelectedJointId(joint.id); setJointParams(joint.params); setIsPlacing(false); }}
                            className={`p-3 rounded-xl cursor-pointer transition-all border ${isSelected
                                ? "bg-primary/20 border-primary shadow-md"
                                : "bg-secondary/50 border-border hover:bg-secondary/80"
                                }`}
                        >
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    <Zap size={14} className={isSelected ? "text-primary" : "text-muted-foreground"} />
                                    <span className="font-bold text-xs">Connector #{index + 1}</span>
                                </div>
                                <button
                                    onClick={(e) => { e.stopPropagation(); deleteJoint(joint.id); }}
                                    className="text-red-500 hover:text-red-600 p-1 hover:bg-red-500/10 rounded transition-colors"
                                    title="Delete"
                                >
                                    <Trash2 size={12} />
                                </button>
                            </div>
                            <div className="grid grid-cols-2 gap-1 text-[10px]">
                                <div className="text-muted-foreground">Type:</div>
                                <div className="font-bold capitalize">{joint.type}</div>
                                <div className="text-muted-foreground">Ø:</div>
                                <div className="font-bold">{joint.params.diameter}mm</div>
                                <div className="text-muted-foreground">Depth:</div>
                                <div className="font-bold">{joint.params.depth}mm</div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
