
import React from 'react';
import { clsx } from 'clsx';
import { Upload, RotateCcw, Download } from 'lucide-react';
import { Part } from '../types';
import { exportToSTL } from '@/lib/exporters';

interface LeftSidebarProps {
    modelGeo: any;
    parts: Part[];
    inputRef: React.RefObject<HTMLInputElement | null>;
    isLoading: boolean;
    loadingStatus: string;
    loadingProgress: number;
    handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    resetAll: () => void;
    selectedPartIds: string[];
    setSelectedPartIds: (v: any) => void;
}

export function LeftSidebar({
    modelGeo, parts, inputRef, isLoading, loadingStatus, loadingProgress,
    handleFileUpload, resetAll, selectedPartIds, setSelectedPartIds
}: LeftSidebarProps) {
    return (
        <div className="absolute top-24 left-6 z-40 w-80 flex flex-col gap-4 pointer-events-none">
            <div className="p-5 rounded-2xl bg-card/80 backdrop-blur-xl border border-border shadow-xl pointer-events-auto transition-all">
                <div className="flex justify-between mb-4"><span className="font-semibold text-sm">Project Files</span></div>
                <button onClick={() => inputRef.current?.click()} disabled={isLoading} className={clsx("w-full h-24 rounded-xl border-2 border-dashed transition-all flex flex-col items-center justify-center gap-2 group", isLoading ? "border-border opacity-50" : "border-input hover:border-primary")}>
                    <Upload size={24} className="text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">{modelGeo ? "Replace File" : "Upload STL/OBJ"}</span>
                </button>
                <input type="file" ref={inputRef} onChange={handleFileUpload} accept=".stl,.obj" className="hidden" />
                {isLoading && <span className="text-xs text-primary mt-2 block">{loadingStatus} {loadingProgress}%</span>}
            </div>
            {parts.length > 0 && (
                <div className="p-4 rounded-xl bg-card/80 backdrop-blur border border-border mt-4 pointer-events-auto">
                    <div className="flex justify-between mb-2"><span className="font-semibold text-sm">Parts</span><button onClick={resetAll}><RotateCcw size={14} /></button></div>
                    <div className="space-y-1 max-h-40 overflow-auto">
                        {parts.map((p, i) => {
                            const isSelected = selectedPartIds.includes(p.id);
                            return (
                                <div key={p.id} className={clsx("flex gap-1", isSelected && "ring-1 ring-primary rounded")}>
                                    <button
                                        onClick={(e) => {
                                            if (e.ctrlKey || e.shiftKey) {
                                                setSelectedPartIds((prev: any[]) => prev.includes(p.id) ? prev.filter(id => id !== p.id) : [...prev, p.id]);
                                            } else {
                                                setSelectedPartIds([p.id]);
                                            }
                                        }}
                                        className={clsx("flex-1 text-left p-2 rounded text-xs font-medium flex items-center gap-2", isSelected ? "bg-primary/20 text-primary" : "bg-secondary/50 hover:bg-secondary")}
                                    >
                                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                                        Part {i + 1}
                                    </button>
                                    <button onClick={() => exportToSTL(p.geometry, `Part_${i + 1}`, { position: p.position, rotation: p.rotation, scale: p.scale })} className="p-2 bg-secondary/50 rounded hover:bg-secondary text-xs">
                                        <Download size={14} />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
