import * as THREE from 'three';
import { SUBTRACTION, Brush, Evaluator } from 'three-bvh-csg';

// Helpers to work with geometries
function toBrush(geometry: THREE.BufferGeometry, material?: THREE.Material) {
    const brush = new Brush(geometry, material);
    brush.updateMatrixWorld();
    return brush;
}

/**
 * Creates a "Frustum Blade" - a cutter projected from the camera view.
 */
function createFrustumBlade(
    points: THREE.Vector3[],
    camera: THREE.Camera,
    tolerance: number
): THREE.BufferGeometry {
    if (points.length < 2) throw new Error('Need points to cut');

    // 1. Convert 3D surface points back to Screen Line (NDC)
    const ndcPoints: THREE.Vector3[] = points.map(p => p.clone().project(camera));

    const NDC_OFFSET = 0.002;

    const bladeParts: THREE.BufferGeometry[] = [];

    for (let i = 0; i < ndcPoints.length - 1; i++) {
        const n1 = ndcPoints[i];
        const n2 = ndcPoints[i + 1];

        // Segment Direction in Screen Space (ignoring Z)
        const seg = new THREE.Vector2(n2.x - n1.x, n2.y - n1.y).normalize();
        const normal = new THREE.Vector2(-seg.y, seg.x).multiplyScalar(NDC_OFFSET);

        // Helper to unproject to Near/Far world points
        const getRay = (ndx: number, ndy: number) => {
            const v = new THREE.Vector3(ndx, ndy, -1).unproject(camera); // Near
            const vFar = new THREE.Vector3(ndx, ndy, 1).unproject(camera); // Far
            return { start: v, end: vFar };
        };

        const a_left = getRay(n1.x + normal.x, n1.y + normal.y);
        const a_right = getRay(n1.x - normal.x, n1.y - normal.y);
        const b_left = getRay(n2.x + normal.x, n2.y + normal.y);
        const b_right = getRay(n2.x - normal.x, n2.y - normal.y);

        // Vertices order for Box (8 points)
        const v = [
            a_left.start, a_right.start, b_left.start, b_right.start, // 0-3 (Near)
            a_left.end, a_right.end, b_left.end, b_right.end,       // 4-7 (Far)
        ];

        // Box Indices (CCW)
        const indices = [
            0, 1, 2, 0, 2, 3, // Near Face
            4, 7, 6, 4, 6, 5, // Far Face
            0, 3, 7, 0, 7, 4, // Side 1
            1, 5, 6, 1, 6, 2, // Side 2
            0, 4, 5, 0, 5, 1, // Side 3
            3, 2, 6, 3, 6, 7  // Side 4
        ];

        const positions: number[] = [];
        v.forEach(p => positions.push(p.x, p.y, p.z));

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();

        bladeParts.push(geo);
    }

    if (bladeParts.length === 1) return bladeParts[0];
    return mergeBufferGeometries(bladeParts);
}

/**
 * Creates a massive Planar Blade that cuts through everything based on Best Fit Plane of points.
 */
function createBestFitPlaneBlade(
    points: THREE.Vector3[],
    tolerance: number
): THREE.BufferGeometry {
    if (points.length < 2) throw new Error('Need points to cut');

    // 1. Calculate Centroid
    const center = new THREE.Vector3();
    points.forEach(p => center.add(p));
    center.divideScalar(points.length);

    // 2. Compute Normal using Covariance/Eigen method (Approx: PCA)
    // Or simple Plane fitting.
    const plane = new THREE.Plane();

    // Using Three.js Plane.setFromCoplanarPoints requires 3 perfect points.
    // We start with simple average cross product of segments.
    if (points.length >= 3) {
        const nAccum = new THREE.Vector3();
        for (let i = 0; i < points.length - 1; i++) {
            const a = new THREE.Vector3().subVectors(points[i], center);
            const b = new THREE.Vector3().subVectors(points[i + 1], center);
            nAccum.add(new THREE.Vector3().crossVectors(a, b));
        }
        nAccum.normalize();
        if (nAccum.lengthSq() < 0.1) {
            // Points are collinear. Fallback to default up (Y).
            nAccum.set(0, 1, 0);
        }
        plane.setFromNormalAndCoplanarPoint(nAccum, center);
    } else {
        // 2 points: Line. Ambiguous.
        // Create plane passing through line and "Up".
        const p0 = points[0];
        const p1 = points[1];
        const dir = new THREE.Vector3().subVectors(p1, p0).normalize();

        // Try Cross with Y, if parallel then Z
        let normal = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0));
        if (normal.lengthSq() < 0.1) normal = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1));
        normal.normalize();

        plane.setFromNormalAndCoplanarPoint(normal, center);
    }

    // 3. Create a Giant Box oriented to this Plane
    const size = 10000;
    const thickness = tolerance; // We want to remove a slice of thickness, or just split?
    // If we want to SPLIT, we should effectively "Cut".
    // But bvh-csg subtracts geometry.
    // If we subtract a THIN plane, we get 2 parts with a gap. This is acceptable.

    const geo = new THREE.BoxGeometry(size, size, thickness);

    // Align Box Z (normal) to Plane Normal
    const currentNormal = new THREE.Vector3(0, 0, 1);
    const q = new THREE.Quaternion().setFromUnitVectors(currentNormal, plane.normal);
    geo.applyQuaternion(q);
    geo.translate(center.x, center.y, center.z);

    return geo;
}

/**
 * Creates a "Blade" volume that cuts THROUGH the object toward Center.
 */
function createBlade(
    points: THREE.Vector3[],
    center: THREE.Vector3,
    thickness: number
): THREE.BufferGeometry {
    // ... [Existing createBlade implementation preserved] ...
    if (points.length < 2) throw new Error('Need points to cut');

    // 1. Ensure Loop is Closed if endpoints are close
    const pFirst = points[0];
    const pLast = points[points.length - 1];
    if (pFirst.distanceTo(pLast) < 5.0) { // Auto-close if within 5 units
        points.push(pFirst.clone());
    }

    // 2. Build segments to create a continuous volume
    const bladeParts: THREE.BufferGeometry[] = [];
    const OVERSHOOT = 1000;

    for (let i = 0; i < points.length - 1; i++) {
        const p1 = points[i];
        const p2 = points[i + 1];

        const segDir = new THREE.Vector3().subVectors(p2, p1).normalize();
        const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
        const toCenter = new THREE.Vector3().subVectors(center, mid).normalize();
        const side = new THREE.Vector3().crossVectors(segDir, toCenter).normalize().multiplyScalar(thickness / 2);

        const v1 = new THREE.Vector3().addVectors(p1, side);
        const v2 = new THREE.Vector3().subVectors(p1, side);
        const v3 = new THREE.Vector3().subVectors(p2, side);
        const v4 = new THREE.Vector3().addVectors(p2, side);

        const deepVec = toCenter.clone().multiplyScalar(OVERSHOOT);

        const v1_d = v1.clone().add(deepVec);
        const v2_d = v2.clone().add(deepVec);
        const v3_d = v3.clone().add(deepVec);
        const v4_d = v4.clone().add(deepVec);

        const vertices = [
            v1, v2, v3, v4,
            v1_d, v2_d, v3_d, v4_d
        ];

        const indices = [
            0, 1, 2, 0, 2, 3,
            4, 7, 6, 4, 6, 5,
            0, 3, 7, 0, 7, 4,
            1, 5, 6, 1, 6, 2,
            0, 4, 5, 0, 5, 1,
            3, 2, 6, 3, 6, 7
        ];

        const positions: number[] = [];
        vertices.forEach(v => positions.push(v.x, v.y, v.z));

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();

        bladeParts.push(geo);
    }

    if (bladeParts.length === 1) return bladeParts[0];
    return mergeBufferGeometries(bladeParts);
}

/**
 * Perform slicing.
 */
export async function performSlice(
    originalMesh: THREE.Mesh,
    points: THREE.Vector3[],
    tolerance: number,
    camera?: THREE.Camera, // Optional Projection Camera
    mode: 'surface' | 'view' | 'planar' = 'surface'
): Promise<THREE.BufferGeometry[]> {

    const originalBrush = toBrush(originalMesh.geometry.clone(), originalMesh.material as THREE.Material);
    originalBrush.applyMatrix4(originalMesh.matrixWorld);

    let cutterGeo: THREE.BufferGeometry;

    if (mode === 'planar') {
        // NEW: Clean Plane Cut
        cutterGeo = createBestFitPlaneBlade(points, tolerance);
    } else if (camera) {
        // VIEW PROJECTED CUT 
        cutterGeo = createFrustumBlade(points, camera, tolerance);
    } else {
        // SURFACE NORMAL CUT
        if (!originalMesh.geometry.boundingSphere) originalMesh.geometry.computeBoundingSphere();
        const center = originalMesh.geometry.boundingSphere!.center.clone();
        center.applyMatrix4(originalMesh.matrixWorld);
        cutterGeo = createBlade(points, center, tolerance);
    }

    const cutterBrush = toBrush(cutterGeo);

    // --- Performance Guardrail ---
    if (!originalMesh.geometry.boundingBox) originalMesh.geometry.computeBoundingBox();
    if (!cutterGeo.boundingBox) cutterGeo.computeBoundingBox();

    const meshBox = originalMesh.geometry.boundingBox!.clone().applyMatrix4(originalMesh.matrixWorld);
    const cutterBox = cutterGeo.boundingBox!.clone().applyMatrix4(cutterBrush.matrixWorld);

    if (!meshBox.intersectsBox(cutterBox)) {
        console.warn("Cut skipped: No intersection with model.");
        return [originalMesh.geometry.clone()];
    }
    // -----------------------------

    const evaluator = new Evaluator();
    evaluator.attributes = ['position', 'normal'];
    const resultBrush = evaluator.evaluate(originalBrush, cutterBrush, SUBTRACTION);

    const separatedGeometries = splitMeshIntoIslands(resultBrush.geometry);
    separatedGeometries.sort((a, b) => getVolume(b) - getVolume(a));

    return separatedGeometries;
}

function mergeBufferGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
    const isIndexed = geometries[0].index !== null;
    let totalVertices = 0;
    let totalIndices = 0;

    geometries.forEach(geo => {
        totalVertices += geo.attributes.position.count;
        if (isIndexed) totalIndices += geo.index!.count;
    });

    const mergedGeo = new THREE.BufferGeometry();
    const mergedIndices = isIndexed ? new Uint32Array(totalIndices) : null;
    const mergedPosition = new Float32Array(totalVertices * 3);
    const mergedNormal = new Float32Array(totalVertices * 3);

    let vertexOffset = 0;
    let indexOffset = 0;

    geometries.forEach(geo => {
        const pos = geo.attributes.position;
        const norm = geo.attributes.normal;
        mergedPosition.set(pos.array as ArrayLike<number>, vertexOffset * 3);
        if (norm) mergedNormal.set(norm.array as ArrayLike<number>, vertexOffset * 3);

        if (isIndexed && mergedIndices) {
            const indices = geo.index!.array;
            for (let i = 0; i < indices.length; i++) {
                mergedIndices[indexOffset + i] = indices[i] + vertexOffset;
            }
            indexOffset += indices.length;
        }
        vertexOffset += pos.count;
    });

    mergedGeo.setAttribute('position', new THREE.BufferAttribute(mergedPosition, 3));
    mergedGeo.setAttribute('normal', new THREE.BufferAttribute(mergedNormal, 3));
    if (mergedIndices) mergedGeo.setIndex(new THREE.BufferAttribute(mergedIndices, 1));
    return mergedGeo;
}

function getVolume(geometry: THREE.BufferGeometry) {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const size = new THREE.Vector3();
    geometry.boundingBox!.getSize(size);
    return size.x * size.y * size.z;
}

function splitMeshIntoIslands(geometry: THREE.BufferGeometry): THREE.BufferGeometry[] {
    const geo = geometry.clone();
    if (geo.index === null) {
        const indices = [];
        for (let i = 0; i < geo.attributes.position.count; i++) indices.push(i);
        geo.setIndex(indices);
    }
    const index = geo.index!.array;
    const positions = geo.attributes.position.array;

    const triangleCount = index.length / 3;
    const triangleGroups = new Int32Array(triangleCount).fill(-1);
    let groupCount = 0;

    const getVertKey = (idx: number) => {
        const x = positions[idx * 3];
        const y = positions[idx * 3 + 1];
        const z = positions[idx * 3 + 2];
        return `${Math.round(x * 10000)},${Math.round(y * 10000)},${Math.round(z * 10000)}`;
    };

    const vertMap = new Map<string, number[]>();

    for (let t = 0; t < triangleCount; t++) {
        for (let j = 0; j < 3; j++) {
            const vIdx = index[t * 3 + j];
            const key = getVertKey(vIdx);
            if (!vertMap.has(key)) vertMap.set(key, []);
            vertMap.get(key)!.push(t);
        }
    }

    for (let t = 0; t < triangleCount; t++) {
        if (triangleGroups[t] !== -1) continue;
        const currentGroup = groupCount++;
        const stack = [t];
        triangleGroups[t] = currentGroup;
        while (stack.length > 0) {
            const curr = stack.pop()!;
            for (let j = 0; j < 3; j++) {
                const vIdx = index[curr * 3 + j];
                const key = getVertKey(vIdx);
                const neighbors = vertMap.get(key)!;
                for (const n of neighbors) {
                    if (triangleGroups[n] === -1) {
                        triangleGroups[n] = currentGroup;
                        stack.push(n);
                    }
                }
            }
        }
    }

    const groups: THREE.BufferGeometry[] = [];
    for (let g = 0; g < groupCount; g++) {
        groups.push(new THREE.BufferGeometry());
    }
    const groupIndices: number[][] = Array(groupCount).fill(null).map(() => []);
    for (let t = 0; t < triangleCount; t++) {
        const g = triangleGroups[t];
        groupIndices[g].push(index[t * 3], index[t * 3 + 1], index[t * 3 + 2]);
    }
    groupIndices.forEach((indices, i) => {
        if (indices.length === 0) return;
        const newGeo = new THREE.BufferGeometry();
        const oldPos = geo.attributes.position;
        const oldNorm = geo.attributes.normal;
        const newPosArr: number[] = [];
        const newNormArr: number[] = [];
        const newIndexArr: number[] = [];
        const oldToNewMap = new Map<number, number>();
        indices.forEach(oldIdx => {
            let newIdx = oldToNewMap.get(oldIdx);
            if (newIdx === undefined) {
                newIdx = newPosArr.length / 3;
                newPosArr.push(oldPos.getX(oldIdx), oldPos.getY(oldIdx), oldPos.getZ(oldIdx));
                if (oldNorm) newNormArr.push(oldNorm.getX(oldIdx), oldNorm.getY(oldIdx), oldNorm.getZ(oldIdx));
                oldToNewMap.set(oldIdx, newIdx);
            }
            newIndexArr.push(newIdx);
        });
        newGeo.setAttribute('position', new THREE.Float32BufferAttribute(newPosArr, 3));
        if (newNormArr.length > 0) newGeo.setAttribute('normal', new THREE.Float32BufferAttribute(newNormArr, 3));
        newGeo.setIndex(newIndexArr);
        groups[i] = newGeo;
    });
    return groups.filter(g => g.attributes.position && g.attributes.position.count > 0);
}
