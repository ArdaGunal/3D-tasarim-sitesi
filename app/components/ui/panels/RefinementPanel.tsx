
import React from 'react';
import { clsx } from 'clsx';
import { Wand2, Plane as PlaneIcon, Eye, ScanLine, Activity, XCircle, Loader2, Scissors } from 'lucide-react';

interface RefinementPanelProps {
    isRefining: boolean;
    setIsRefining: (v: boolean) => void;
    setIsDrawing: (v: boolean) => void;
    refineSettings: any;
    setRefineSettings: (v: any) => void; // Using any for setState flexible updates
    projectionMode: 'view' | 'planar' | 'surface';
    setProjectionMode: (v: 'view' | 'planar' | 'surface') => void;
    performFinalSlice: () => void;
    slicing: boolean;
}

export function RefinementPanel({
    isRefining, setIsRefining, setIsDrawing,
    refineSettings, setRefineSettings,
    projectionMode, setProjectionMode,
    performFinalSlice, slicing
}: RefinementPanelProps) {
    if (!isRefining) return null;

    return (
        <div className="pointer-events-auto p-4 rounded-2xl bg-card/95 backdrop-blur-xl border border-primary/50 shadow-2xl space-y-4 animate-in fade-in slide-in-from-right-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center gap-2 pb-2 border-b border-border">
                <Wand2 className="text-primary" size={20} />
                <span className="font-bold text-lg">Smart Refinement</span>
            </div>
            <div className="space-y-2">
                <div className="flex justify-between items-center text-xs font-bold text-muted-foreground uppercase">
                    <span>Axis Lock</span>
                    <span className={clsx("text-[10px] px-1.5 rounded", refineSettings.axisLock !== 'none' ? "bg-primary text-primary-foreground" : "bg-secondary")}>{refineSettings.axisLock.toUpperCase()}</span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                    {['none', 'auto', 'x', 'y', 'z'].map(ax => (
                        <button key={ax} onClick={() => setRefineSettings((s: any) => ({ ...s, axisLock: ax as any }))} className={clsx("py-1 rounded text-[10px] font-bold uppercase transition-all", refineSettings.axisLock === ax ? "bg-primary text-white" : "bg-secondary text-muted-foreground hover:bg-secondary/80")}>{ax}</button>
                    ))}
                </div>
            </div>
            <button onClick={() => setRefineSettings((s: any) => ({ ...s, smartPlane: !s.smartPlane }))} className={clsx("w-full p-2 rounded-lg text-xs font-medium border transition-colors flex items-center justify-center gap-2", refineSettings.smartPlane ? "bg-indigo-500/10 border-indigo-500 text-indigo-500" : "bg-secondary/50 border-transparent text-muted-foreground")}><PlaneIcon size={14} /> Smart Plane Detection</button>
            <div className="space-y-3 pt-2 border-t border-border/50">
                <div className="space-y-1"><div className="flex justify-between text-xs font-medium"><span>Auto-Straighten</span><span>{(refineSettings.straightness * 100).toFixed(0)}%</span></div><input type="range" min="0" max="1" step="0.05" value={refineSettings.straightness} onChange={(e) => setRefineSettings({ ...refineSettings, straightness: parseFloat(e.target.value) })} className="w-full h-1.5 bg-secondary rounded-lg accent-primary" /></div>
                <div className="space-y-1"><div className="flex justify-between text-xs font-medium"><span>Path Smoothing</span><span>{(refineSettings.smooth * 100).toFixed(0)}%</span></div><input type="range" min="0" max="1" step="0.1" value={refineSettings.smooth} onChange={(e) => setRefineSettings({ ...refineSettings, smooth: parseFloat(e.target.value) })} className="w-full h-1.5 bg-secondary rounded-lg accent-primary" /></div>
                <div className="flex items-center justify-between text-xs bg-secondary/30 p-2 rounded"><span className="font-medium">Tolerance</span><div className="flex items-center gap-1"><input type="number" step="0.05" min="0.01" max="5.0" value={refineSettings.tolerance} onChange={e => setRefineSettings({ ...refineSettings, tolerance: parseFloat(e.target.value) })} className="w-12 bg-transparent text-right font-mono focus:outline-none" /><span className="text-muted-foreground">mm</span></div></div>
            </div>
            <div className="pt-2 border-t border-border/50">
                <label className="text-xs font-bold text-muted-foreground uppercase mb-2 block">Cutter Type</label>
                <div className="grid grid-cols-3 gap-1">
                    <button title="Cuts based on camera view" onClick={() => setProjectionMode('view')} className={clsx("p-2 rounded-lg text-xs font-medium border transition-colors flex flex-col items-center gap-1", projectionMode === 'view' ? "bg-amber-500/10 border-amber-500 text-amber-500" : "bg-secondary/50 border-transparent text-muted-foreground")}><Eye size={12} /> Laser</button>
                    <button title="Simple clean cut (Recommended)" onClick={() => setProjectionMode('planar')} className={clsx("p-2 rounded-lg text-xs font-medium border transition-colors flex flex-col items-center gap-1", projectionMode === 'planar' ? "bg-emerald-500/10 border-emerald-500 text-emerald-500" : "bg-secondary/50 border-transparent text-muted-foreground")}><ScanLine size={12} /> Planar</button>
                    <button title="Follows surface normals" onClick={() => setProjectionMode('surface')} className={clsx("p-2 rounded-lg text-xs font-medium border transition-colors flex flex-col items-center gap-1", projectionMode === 'surface' ? "bg-blue-500/10 border-blue-500 text-blue-500" : "bg-secondary/50 border-transparent text-muted-foreground")}><Activity size={12} /> Surface</button>
                </div>
            </div>
            <div className="flex p-1 bg-secondary rounded-lg mt-2">
                <button onClick={() => setRefineSettings((s: any) => ({ ...s, mode: 'simple' }))} className={clsx("flex-1 py-1.5 text-xs rounded-md font-medium transition-all", refineSettings.mode === 'simple' ? "bg-background shadow text-foreground" : "text-muted-foreground")}>Simple Cut</button>
                <button onClick={() => setRefineSettings((s: any) => ({ ...s, mode: 'joint' }))} className={clsx("flex-1 py-1.5 text-xs rounded-md font-medium transition-all", refineSettings.mode === 'joint' ? "bg-background shadow text-foreground" : "text-muted-foreground")}>Joint Cut</button>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
                <button onClick={() => { setIsRefining(false); setIsDrawing(true) }} className="py-3 rounded-xl bg-secondary hover:bg-secondary/80 text-muted-foreground font-bold text-sm flex items-center justify-center gap-2"><XCircle size={16} /> Back</button>
                <button onClick={performFinalSlice} disabled={slicing} className="py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg hover:shadow-emerald-500/25">{slicing ? <Loader2 className="animate-spin" size={16} /> : <><Scissors size={16} /> Apply Cut</>}</button>
            </div>
        </div>
    );
}
