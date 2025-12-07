
// No change needed for DrawingPanel yet as it uses 'any' for now.
// Proceeding to update ModelViewer.tsx
import { clsx } from 'clsx';
import { PenTool, Spline, Activity, Move3d, RotateCcw, Eraser, Wand2 } from 'lucide-react';
import { DrawingMode } from '@/lib/drawing-utils';

interface DrawingPanelProps {
    isDrawing: boolean;
    setIsDrawing: (v: boolean) => void;
    isModelTransforming: boolean;
    drawingMode: DrawingMode;
    setDrawingMode: (v: DrawingMode) => void;
    magneticSnap: boolean;
    setMagneticSnap: (v: boolean) => void;
    points: any[];
    setPoints: (v: any) => void;
    startRefinement: () => void;
    modelGeo: any;
    parts: any[];
    setDrawingPlaneVisual: (v: any) => void;
    drawingPlaneRef: any;
    setCursorPoint: (v: any) => void;
}

export function DrawingPanel({
    isDrawing, setIsDrawing, isModelTransforming,
    drawingMode, setDrawingMode,
    magneticSnap, setMagneticSnap,
    points, setPoints,
    startRefinement,
    modelGeo, parts,
    setDrawingPlaneVisual, drawingPlaneRef
}: DrawingPanelProps) {
    if (!modelGeo || parts.length > 0 || isModelTransforming) return null;

    if (!isDrawing) {
        return (
            <button onClick={() => { setIsDrawing(!isDrawing); drawingPlaneRef.current = null; setDrawingPlaneVisual(null); setPoints([]); }} className={clsx("pointer-events-auto w-full py-3 rounded-xl font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition-all", isDrawing ? "bg-amber-500 text-white" : "bg-primary text-primary-foreground hover:bg-primary/90")}>
                Start Drawing <PenTool size={16} />
            </button>
        );
    }

    return (
        <>
            <button onClick={() => { setIsDrawing(!isDrawing); drawingPlaneRef.current = null; setDrawingPlaneVisual(null); setPoints([]); }} className={clsx("pointer-events-auto w-full py-3 rounded-xl font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition-all", isDrawing ? "bg-amber-500 text-white" : "bg-primary text-primary-foreground hover:bg-primary/90")}>
                {isDrawing ? "Finish & Refine" : "Start Drawing"} <PenTool size={16} />
            </button>
            <div className="pointer-events-auto p-4 rounded-2xl bg-card/90 backdrop-blur-xl border border-border shadow-2xl space-y-4 animate-in slide-in-from-right-2">
                <label className="text-xs font-bold text-muted-foreground uppercase">Drawing Mode</label>
                <div className="grid grid-cols-3 gap-2">
                    {[{ id: 'polyline', icon: Spline }, { id: 'freehand', icon: PenTool }, { id: 'line', icon: Activity }].map(m => (
                        <button key={m.id} onClick={() => setDrawingMode(m.id as DrawingMode)} className={clsx("p-2 rounded flex justify-center", drawingMode === m.id ? "bg-primary text-primary-foreground" : "bg-secondary")}><m.icon /></button>
                    ))}
                </div>
                <button onClick={() => setMagneticSnap(!magneticSnap)} className={clsx("w-full py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 border transition-all", magneticSnap ? "bg-emerald-500/10 border-emerald-500 text-emerald-500" : "bg-secondary text-muted-foreground border-transparent")}>
                    <Move3d size={14} /> Magnetic Guides: {magneticSnap ? "ON" : "OFF"}
                </button>
                <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => setPoints((p: any) => p.slice(0, -1))} disabled={points.length === 0} className="py-2 rounded-lg bg-secondary hover:bg-secondary/80 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50"><RotateCcw size={14} /> Undo Last</button>
                    <button onClick={() => setPoints([])} disabled={points.length === 0} className="py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-500 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50"><Eraser size={14} /> Clear All</button>
                </div>
                <button onClick={startRefinement} disabled={points.length < 2} className="w-full py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-blue-500 to-indigo-500 text-white flex gap-2 justify-center items-center">Next: Refine Cut <Wand2 size={16} /></button>
            </div>
        </>
    );
}
