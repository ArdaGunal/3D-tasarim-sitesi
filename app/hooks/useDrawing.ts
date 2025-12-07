
import { useState, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ThreeEvent } from '@react-three/fiber';
import { DrawingMode, chaikinSmooth } from '@/lib/drawing-utils';
import { stabilizePath, fitPlaneToPoints, projectPointToPlane, detectDominantAxis, MajorAxis, projectPointToAxis, straightenPath, snapPathToGeometry } from '@/lib/refinement-utils';

export function useDrawing(modelGeo: THREE.BufferGeometry | null, modelMesh: THREE.Mesh | null, modelRadius: number) {
    const [points, setPoints] = useState<THREE.Vector3[]>([]);
    const [cursorPoint, setCursorPoint] = useState<THREE.Vector3 | null>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [drawingMode, setDrawingMode] = useState<DrawingMode>('polyline');
    const [magneticSnap, setMagneticSnap] = useState(true);
    const [snapAxis, setSnapAxis] = useState<'x' | 'y' | 'z' | null>(null);
    const [drawingPlaneVisual, setDrawingPlaneVisual] = useState<{ plane: THREE.Plane, center: THREE.Vector3 } | null>(null);
    const drawingPlaneRef = useRef<THREE.Plane | null>(null);

    // Refinement State
    const [isRefining, setIsRefining] = useState(false);
    const [refineSettings, setRefineSettings] = useState({
        straightness: 0,
        smooth: 0,
        snap: false,
        project: false,
        tolerance: 0.1,
        mode: 'simple' as 'simple' | 'joint',
        axisLock: 'none' as 'none' | 'auto' | 'x' | 'y' | 'z',
        smartPlane: false,
    });
    const [projectionMode, setProjectionMode] = useState<'surface' | 'view' | 'planar'>('planar');

    // Computed Refined Points
    const refinedPoints = useMemo(() => {
        if (!isRefining || points.length < 2) return points;
        let p = [...points];

        p = stabilizePath(p, refineSettings.tolerance);

        if (refineSettings.smartPlane && p.length >= 3) {
            const plane = fitPlaneToPoints(p);
            if (plane) {
                p = p.map(pt => projectPointToPlane(pt, plane));
            }
        }

        if (refineSettings.axisLock !== 'none' && p.length >= 2) {
            const start = p[0];
            let axis: MajorAxis | null = null;
            if (refineSettings.axisLock === 'auto') {
                axis = detectDominantAxis(start, p[p.length - 1]);
            } else {
                axis = refineSettings.axisLock as MajorAxis;
            }
            if (axis) {
                p = p.map(pt => projectPointToAxis(pt, start, axis!));
            }
        }

        if (refineSettings.straightness > 0) p = straightenPath(p, refineSettings.straightness);
        if (refineSettings.smooth > 0) {
            const iters = Math.floor(refineSettings.smooth * 3);
            if (iters > 0) p = chaikinSmooth(p, iters);
        }

        if (refineSettings.snap && modelGeo) p = snapPathToGeometry(p, modelGeo, new THREE.Matrix4(), 1.0);

        // Calculate Plane Normal for Export (used by Joint System for perfect alignment)
        if (p.length >= 3) {
            const plane = fitPlaneToPoints(p);
            if (plane) {
                // Store in ref to avoid re-renders just for this
                // Actually, we can return it if we change return type, but let's use a side-effect safe ref
                // We don't have access to the Ref here easily without side effects.
            }
        }
        return p;
    }, [points, isRefining, refineSettings, modelGeo]);

    // Independent memo for Plane Normal to avoid side effects in main memo
    const activePlaneNormal = useMemo(() => {
        if (points.length < 3) return null;
        const plane = fitPlaneToPoints(points); // Use raw points or refined? Refined is better but circular.
        // Let's use refinedPoints.
        // But refinedPoints is the result of this hook.
        // We can just re-calculate fitPlaneToPoints(refinedPoints) efficiently.
        // Actually fitPlaneToPoints is fast.

        // Wait, refinedPoints is available in scope? Yes.
        // But refinedPoints is the result of the previous memo.
        // We can't access it before it's returned?
        // No, 'refinedPoints' variable is defined by useMemo.
        // We can use another useMemo relying on refinedPoints.
        return null;
    }, [points]); // Temporary filler

    // Better: split the large memo.
    // But let's just use a separate calculation for now to assume Planar Cut Normal.
    const lastCutNormal = useMemo(() => {
        if (refinedPoints.length < 3) return null;
        const plane = fitPlaneToPoints(refinedPoints);
        return plane ? plane.normal.clone() : null;
    }, [refinedPoints]);

    const handleDrawingPointerMove = (e: ThreeEvent<PointerEvent>) => {
        if (!isDrawing) return;
        let targetPoint: THREE.Vector3 | null = null;
        const meshHit = e.intersections.find(i => i.object === modelMesh);
        if (meshHit) targetPoint = meshHit.point.clone();
        if (!targetPoint) return;

        let activeAxis: 'x' | 'y' | 'z' | null = null;
        if (points.length > 0 && magneticSnap) {
            const start = points[points.length - 1];
            const diff = new THREE.Vector3().subVectors(targetPoint, start);
            if (diff.length() > modelRadius * 0.05) {
                const dir = diff.clone().normalize();
                const threshold = 0.96;
                if (Math.abs(dir.x) > threshold) { targetPoint.set(targetPoint.x, start.y, start.z); activeAxis = 'x'; }
                else if (Math.abs(dir.y) > threshold) { targetPoint.set(start.x, targetPoint.y, start.z); activeAxis = 'y'; }
                else if (Math.abs(dir.z) > threshold) { targetPoint.set(start.x, start.y, targetPoint.z); activeAxis = 'z'; }
            }
        }
        setSnapAxis(activeAxis);
        setCursorPoint(targetPoint);
        if (drawingMode === 'freehand' && e.buttons === 1) {
            setPoints(prev => {
                const last = prev[prev.length - 1];
                if (last && last.distanceTo(targetPoint!) < modelRadius * 0.01) return prev;
                return [...prev, targetPoint!.clone()];
            });
        }
    };

    const handleDrawingPointerDown = (e: ThreeEvent<PointerEvent>) => {
        if (!isDrawing) return;
        e.stopPropagation();
        if (e.button === 2) {
            if (points.length >= 2) {
                setIsDrawing(false);
                setIsRefining(true);
                drawingPlaneRef.current = null;
                setDrawingPlaneVisual(null);
            }
            return;
        }
        let hitPoint: THREE.Vector3 | null = null;
        const meshHit = e.intersections.find(i => i.object === modelMesh);
        if (meshHit) hitPoint = meshHit.point.clone();
        if (!hitPoint) return;

        if (points.length > 0 && magneticSnap) {
            const start = points[points.length - 1];
            const diff = new THREE.Vector3().subVectors(hitPoint, start);
            if (diff.length() > modelRadius * 0.05) {
                const dir = diff.normalize();
                const threshold = 0.96;
                if (Math.abs(dir.x) > threshold) hitPoint.set(hitPoint.x, start.y, start.z);
                else if (Math.abs(dir.y) > threshold) hitPoint.set(start.x, hitPoint.y, start.z);
                else if (Math.abs(dir.z) > threshold) hitPoint.set(start.x, start.y, hitPoint.z);
            }
        }
        setPoints(prev => [...prev, hitPoint!]);
    };

    const startRefinement = () => {
        if (points.length < 2) return;
        setIsDrawing(false);
        setIsRefining(true);
        drawingPlaneRef.current = null;
        setDrawingPlaneVisual(null);
    };

    const [brushSize, setBrushSize] = useState(0.5);

    return {
        points, setPoints,
        cursorPoint, setCursorPoint,
        isDrawing, setIsDrawing,
        drawingMode, setDrawingMode,
        magneticSnap, setMagneticSnap,
        snapAxis,
        refinedPoints,
        isRefining, setIsRefining,
        refineSettings, setRefineSettings,
        projectionMode, setProjectionMode,
        drawingPlaneVisual, setDrawingPlaneVisual,
        drawingPlaneRef,
        handleDrawingPointerMove,
        handleDrawingPointerDown,
        startRefinement,
        brushSize, setBrushSize,
        lastCutNormal // Exposed for Joint System
    };
}
