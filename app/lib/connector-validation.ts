
import * as THREE from 'three';

/**
 * Validates if a connector can be placed at the given position and normal.
 * Checks for wall thickness and edge protrusions using a 5-point probe.
 * 
 * @returns { isValid: boolean, reason?: string }
 */
export function validateConnectorPlacement(
    object: THREE.Object3D,
    position: THREE.Vector3,
    normal: THREE.Vector3,
    diameter: number,
    depth: number
): { isValid: boolean, reason?: string } {
    const radius = diameter / 2;
    // slightly relaxed checkDepth to allow grazing touches, but strict on wall thickness
    const checkDepth = depth;

    // Create basis vectors for the perimeter probes
    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    const tangentX = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion);
    const tangentZ = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion);

    // 9-Point Probe: Center + 8 Perimeter points (every 45 degrees)
    const probes = [position.clone()];

    // Generate 8 perimeter points
    for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;

        const offset = tangentX.clone().multiplyScalar(x).add(tangentZ.clone().multiplyScalar(z));
        probes.push(position.clone().add(offset));
    }

    const raycaster = new THREE.Raycaster();
    const rayDir = normal.clone().negate(); // Pointing INWARDS

    for (const probe of probes) {
        // Start ray slightly inside (0.1mm) to avoid hitting the exact surface we are on
        const rayOrigin = probe.clone().add(normal.clone().multiplyScalar(-0.1));

        raycaster.set(rayOrigin, rayDir);

        // Raycast against the specific object only
        const hits = raycaster.intersectObject(object, false);

        // Filter out false positives (very close hits due to surface noise)
        const realHit = hits.find(h => h.distance > 0.2);

        if (realHit && realHit.face) {
            // Transform hit normal to world space for direction check
            const hitNormal = realHit.face.normal.clone().transformDirection(object.matrixWorld).normalize();

            // Check if we entered a face or exited a face.
            // rayDir is pointing IN.
            // If we hit a Front Face (normal opposes ray), dot product < 0.
            // If we hit a Back Face (normal aligns with ray), dot product > 0.

            const dot = rayDir.dot(hitNormal);

            if (dot < 0) {
                // Hit a Front Face. This means the probe started in "Air" (outside the mesh) 
                // and then hit the mesh from the outside.
                // This implies the connector is protruding into a void or off the edge.
                return { isValid: false, reason: "Edge Protrusion (Started in Void)" };
            } else {
                // Hit a Back Face. This means we are inside the mesh and hit the exit wall.
                // Check if the wall is thick enough.
                // We started at -0.1. The hit distance is from that starting point.
                // Total thickness = hit.distance + 0.1
                const totalThickness = realHit.distance + 0.1;

                if (totalThickness < checkDepth) {
                    return { isValid: false, reason: "Wall too thin" };
                }
            }
        }
        // If NO hit is found, we assume infinite depth (valid) or complex geometry where we didn't hit anything.
        // Usually validity on no-hit is safe for closed manifolds.
    }

    return { isValid: true };
}
