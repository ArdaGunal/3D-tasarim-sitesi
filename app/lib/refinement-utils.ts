import * as THREE from 'three';
import { simplifyPoints } from './drawing-utils';

// --- Straighten (Linear Regression) ---
export function straightenPath(points: THREE.Vector3[], strength: number): THREE.Vector3[] {
    if (points.length < 2 || strength <= 0) return points;

    const start = points[0];
    const end = points[points.length - 1];
    const line = new THREE.Line3(start, end);
    const target = new THREE.Vector3();

    return points.map(p => {
        line.closestPointToPoint(p, true, target);
        return p.clone().lerp(target, strength);
    });
}

// --- Snap to Geometry ---
export function snapPathToGeometry(
    points: THREE.Vector3[],
    geometry: THREE.BufferGeometry,
    meshMatrix: THREE.Matrix4,
    threshold: number
): THREE.Vector3[] {
    if (!geometry.attributes.position) return points;

    const posAttr = geometry.attributes.position;
    const vertex = new THREE.Vector3();
    const count = posAttr.count;

    return points.map(p => {
        let bestDist = Infinity;
        let bestPoint = p.clone();

        // Stride optimization to avoid freezing
        const stride = Math.floor(count / 1000) + 1;

        for (let i = 0; i < count; i += stride) {
            vertex.fromBufferAttribute(posAttr, i);
            vertex.applyMatrix4(meshMatrix);

            const d = p.distanceTo(vertex);
            if (d < threshold && d < bestDist) {
                bestDist = d;
                bestPoint.copy(vertex);
            }
        }
        return bestPoint;
    });
}

// --- Project to Surface ---
export function projectPathToSurface(
    points: THREE.Vector3[],
    mesh: THREE.Mesh,
    camera: THREE.Camera
): THREE.Vector3[] {
    const raycaster = new THREE.Raycaster();
    const result: THREE.Vector3[] = [];

    points.forEach(p => {
        const origin = camera.position.clone();
        const dir = new THREE.Vector3().subVectors(p, origin).normalize();
        raycaster.set(origin, dir);
        const intersects = raycaster.intersectObject(mesh, false);
        if (intersects.length > 0) result.push(intersects[0].point);
        else result.push(p);
    });

    return result;
}

// --- Male/Female Joint Profile Helper ---
export function generateJointProfile(points: THREE.Vector3[], amplitude: number): THREE.Vector3[] {
    if (points.length < 2) return points;
    const result: THREE.Vector3[] = [];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const prev = points[Math.max(0, i - 1)];
        const next = points[Math.min(points.length - 1, i + 1)];
        const tangent = new THREE.Vector3().subVectors(next, prev).normalize();

        if (i % 2 === 0) result.push(p);
        else {
            const normal = new THREE.Vector3().crossVectors(tangent, up).normalize();
            result.push(p.clone().addScaledVector(normal, amplitude));
        }
    }
    return result;
}

// --- Axis Locking & Smart Plane (NEW) ---

export type MajorAxis = 'x' | 'y' | 'z';

/**
 * Detects the dominant axis of a direction vector.
 */
export function detectDominantAxis(start: THREE.Vector3, end: THREE.Vector3): MajorAxis {
    const dir = new THREE.Vector3().subVectors(end, start).normalize();
    const x = Math.abs(dir.x);
    const y = Math.abs(dir.y);
    const z = Math.abs(dir.z);

    if (x > y && x > z) return 'x';
    if (y > z) return 'y';
    return 'z';
}

/**
 * Projects a point onto an axis line starting from 'start'.
 */
export function projectPointToAxis(
    point: THREE.Vector3,
    start: THREE.Vector3,
    axis: MajorAxis
): THREE.Vector3 {
    const p = point.clone();
    // Keep the dynamic components, override the others? 
    // No, "Axis Lock" means we travel ALONG that axis.
    // So if Axis is X, we vary X, but keep Y and Z fixed to start.y/start.z

    if (axis === 'x') {
        p.y = start.y;
        p.z = start.z;
    } else if (axis === 'y') {
        p.x = start.x;
        p.z = start.z;
    } else { // z
        p.x = start.x;
        p.y = start.y;
    }
    return p;
}

/**
 * Fits a plane to the first 3 non-collinear points.
 */
export function fitPlaneToPoints(points: THREE.Vector3[]): THREE.Plane | null {
    if (points.length < 3) return null;
    const plane = new THREE.Plane();
    // Try to set from first 3 points
    plane.setFromCoplanarPoints(points[0], points[Math.floor(points.length / 2)], points[points.length - 1]);
    return plane;
}

/**
 * Projects point onto a plane.
 */
export function projectPointToPlane(point: THREE.Vector3, plane: THREE.Plane): THREE.Vector3 {
    const target = new THREE.Vector3();
    plane.projectPoint(point, target);
    return target;
}

/**
 * Stabilizes path by removing micro-segments and simplified collinear points.
 * Ensures the cut is "clean".
 */
export function stabilizePath(points: THREE.Vector3[], tolerance: number = 0.1): THREE.Vector3[] {
    if (points.length < 3) return points;

    // 1. Simplify (RDP)
    // We reuse our existing drawing utils if available or implement basic check
    // Since we can't import circulate dependency easily if strict structure, 
    // let's rely on the passed points.

    // Simple distance filter first
    const filtered = points.filter((p, i) => {
        if (i === 0) return true;
        return p.distanceTo(points[i - 1]) > tolerance;
    });

    if (filtered.length < 2) return filtered;

    // 2. Collinear simplification
    // For every triplet, if middle is close to line(start, end), remove it.
    // This reduces "ZigZag" on straight lines.

    const result = [filtered[0]];
    for (let i = 1; i < filtered.length - 1; i++) {
        const prev = result[result.length - 1];
        const curr = filtered[i];
        const next = filtered[i + 1];

        const line = new THREE.Line3(prev, next);
        const dist = line.closestPointToPointParameter(curr, true);
        // parameter 0..1 means it projects inside the segment
        // check distance from line

        const projected = new THREE.Vector3();
        line.closestPointToPoint(curr, true, projected);

        if (projected.distanceTo(curr) > tolerance) {
            result.push(curr); // Significant deviation, keep it
        }
        // else skip (it's effectively on the line)
    }
    result.push(filtered[filtered.length - 1]);

    return result;
}
