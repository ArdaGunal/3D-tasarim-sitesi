
import React from 'react';
import { clsx } from 'clsx';
import { Grid3x3 } from 'lucide-react';
import * as THREE from 'three';

interface RotateControlsProps {
    rotation: THREE.Euler;
    onUpdate: (updatedRotation: THREE.Euler) => void;
    snapEnabled: boolean;
    setSnapEnabled: (v: boolean) => void;
}

export function RotateControls({ rotation, onUpdate, snapEnabled, setSnapEnabled }: RotateControlsProps) {
    const updateRot = (axis: 'x' | 'y' | 'z', val: number) => {
        const newRot = rotation.clone();
        newRot[axis] = val * (Math.PI / 180);
        onUpdate(newRot);
    };

    return (
        <div className="space-y-2 pt-2 border-t border-border/50">
            <button onClick={() => setSnapEnabled(!snapEnabled)} className={clsx("w-full py-1.5 rounded text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-2 border", snapEnabled ? "bg-emerald-500/10 border-emerald-500 text-emerald-500" : "bg-secondary/50 border-transparent text-muted-foreground")}>
                <Grid3x3 size={12} /> Snap 90°: {snapEnabled ? "ON" : "OFF"}
            </button>
            <div className="grid grid-cols-3 gap-1">
                {(['x', 'y', 'z'] as const).map(axis => (
                    <div key={axis} className="bg-secondary/30 rounded p-1 flex items-center gap-1">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase w-3">{axis}</span>
                        <input
                            type="number"
                            value={Math.round(rotation[axis] * (180 / Math.PI))}
                            onChange={(e) => {
                                let val = parseFloat(e.target.value);
                                if (isNaN(val)) val = 0;
                                updateRot(axis, val);
                            }}
                            className="w-full bg-transparent text-xs font-mono text-center focus:outline-none"
                        />
                    </div>
                ))}
            </div>
        </div>
    );
}
