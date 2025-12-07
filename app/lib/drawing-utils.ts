import * as THREE from 'three';

// --- Types ---
export type DrawingMode = 'freehand' | 'line' | 'polyline' | 'bezier' | 'circle' | 'rect' | 'polygon';

// --- Smoothing Algorithms ---

// Chaikin's Algorithm for corner cutting (Smoothing)
export function chaikinSmooth(points: THREE.Vector3[], iterations: number = 1): THREE.Vector3[] {
    if (points.length < 3) return points;

    let current = points;
    for (let i = 0; i < iterations; i++) {
        const next: THREE.Vector3[] = [];
        // Keep first point
        next.push(current[0]);

        for (let j = 0; j < current.length - 1; j++) {
            const p0 = current[j];
            const p1 = current[j + 1];

            // Q = 0.75 P0 + 0.25 P1
            // R = 0.25 P0 + 0.75 P1
            const q = new THREE.Vector3().copy(p0).multiplyScalar(0.75).add(p1.clone().multiplyScalar(0.25));
            const r = new THREE.Vector3().copy(p0).multiplyScalar(0.25).add(p1.clone().multiplyScalar(0.75));

            next.push(q);
            next.push(r);
        }

        // Keep last point
        next.push(current[current.length - 1]);
        current = next;
    }
    return current;
}

// Catmull-Rom Spline Interpolation
export function getSplinePoints(points: THREE.Vector3[], divisions: number = 20): THREE.Vector3[] {
    if (points.length < 2) return points;
    const curve = new THREE.CatmullRomCurve3(points);
    // Catmull-Rom can overshoot, maybe nice for smooth curves
    return curve.getPoints(points.length * divisions);
}


// --- Simplification Algorithms ---

// Perpendicular distance from point to line segment
function perpendicularDistance(point: THREE.Vector3, lineStart: THREE.Vector3, lineEnd: THREE.Vector3): number {
    const line = new THREE.Line3(lineStart, lineEnd);
    const closest = new THREE.Vector3();
    line.closestPointToPoint(point, true, closest);
    return point.distanceTo(closest);
}

// Ramer-Douglas-Peucker (RDP) Simplification
export function simplifyPoints(points: THREE.Vector3[], epsilon: number): THREE.Vector3[] {
    if (points.length < 3) return points;

    let dmax = 0;
    let index = 0;
    const end = points.length - 1;

    for (let i = 1; i < end; i++) {
        const d = perpendicularDistance(points[i], points[0], points[end]);
        if (d > dmax) {
            index = i;
            dmax = d;
        }
    }

    if (dmax > epsilon) {
        const recResults1 = simplifyPoints(points.slice(0, index + 1), epsilon);
        const recResults2 = simplifyPoints(points.slice(index, end + 1), epsilon);

        // Build the result list
        return recResults1.slice(0, recResults1.length - 1).concat(recResults2);
    } else {
        return [points[0], points[end]];
    }
}

// --- Shape Generation in 2D (Screen Space) --- 
// Note: We generate 2D Normalized Device Coordinates (NDC) or simple offsets, 
// then the caller handles Raycasting to 3D.
// Actually, easier to handle "direction from center" in world space if we assume specific camera plane,
// BUT robust way is: Generate 2D points on screen -> Raycast each -> Find Mesh Intersection.

export function generateCirclePoints2D(center: { x: number, y: number }, radius: number, segments: number = 64) {
    const points: { x: number, y: number }[] = [];
    for (let i = 0; i <= segments; i++) {
        const theta = (i / segments) * Math.PI * 2;
        points.push({
            x: center.x + Math.cos(theta) * radius,
            y: center.y + Math.sin(theta) * radius
        });
    }
    return points;
}

export function generateRectPoints2D(start: { x: number, y: number }, end: { x: number, y: number }) {
    // 5 points to close the loop
    return [
        { x: start.x, y: start.y },
        { x: end.x, y: start.y },
        { x: end.x, y: end.y },
        { x: start.x, y: end.y },
        { x: start.x, y: start.y }
    ];
}

export function generatePolygonPoints2D(center: { x: number, y: number }, radius: number, sides: number) {
    const points: { x: number, y: number }[] = [];
    for (let i = 0; i <= sides; i++) {
        const theta = (i / sides) * Math.PI * 2 - Math.PI / 2; // Start at top
        points.push({
            x: center.x + Math.cos(theta) * radius,
            y: center.y + Math.sin(theta) * radius
        });
    }
    return points;
}

// --- Bezier Helpers ---
export function getQuadraticBezierPoint(t: number, p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3) {
    // B(t) = (1-t)^2 P0 + 2(1-t)t P1 + t^2 P2
    const a = (1 - t) * (1 - t);
    const b = 2 * (1 - t) * t;
    const c = t * t;

    const res = new THREE.Vector3();
    res.addScaledVector(p0, a);
    res.addScaledVector(p1, b);
    res.addScaledVector(p2, c);
    return res;
}
