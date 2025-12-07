
import * as THREE from 'three';

/**
 * Calculates the position and rotation for a Dual Connector partner.
 * Uses Coordinate Space Projection to ensuring perfect alignment across sliced parts.
 */
export function calculatePartnerProjection(
    part1Mesh: THREE.Mesh,
    part2Mesh: THREE.Mesh,
    position: THREE.Vector3, // World Position on Part 1
    faceNormal: THREE.Vector3, // Local Face Normal on Part 1
    cutGap: number,
    cutNormal: THREE.Vector3 | null = null
): {
    partnerPosition: THREE.Vector3,
    partnerRotation: THREE.Euler,
    targetLocalNormal: THREE.Vector3 // Returned for debugging or P1 rotation usage
} {

    // 1. Convert World Position to Local Space of Part 1
    // The parts share the same "Geometry Origin" from the slicer.
    const localPos = part1Mesh.worldToLocal(position.clone());

    // 2. Determine the best Local Normal to use
    let localNormal = faceNormal.clone().normalize();

    // If an Absolute Cut Normal is provided (from Slicer), use it for perfect precision
    if (cutNormal) {
        // Transform World Cut Normal to Local Space of Part 1
        // We use part1Mesh quaternion inverse
        const localCutNormal = cutNormal.clone().applyQuaternion(part1Mesh.quaternion.clone().invert()).normalize();

        // Ensure alignment with the face normal (don't flip inside out)
        if (localCutNormal.dot(localNormal) < 0) {
            localCutNormal.negate();
        }
        localNormal = localCutNormal;
    }

    // 3. Calculate Target Local Position (Jump the Gap)
    // We move along the normal by the gap amount.
    const targetLocalPos = localPos.clone().add(localNormal.clone().multiplyScalar(cutGap));

    // 4. Transform Target Local Position to World Space of Part 2
    // Since Part 2 shares the same geometry coordinate system, this works perfectly.
    const partnerPosition = targetLocalPos.clone().applyMatrix4(part2Mesh.matrixWorld);

    // 5. Calculate Partner Rotation
    // The partner connector should face OPPOSITE to the local normal.
    // We transform this opposing normal to World Space of Part 2.
    const targetLocalNormal = localNormal.clone().negate();
    const targetWorldNormal = targetLocalNormal.clone().transformDirection(part2Mesh.matrixWorld).normalize();

    const partnerRotation = new THREE.Euler().setFromQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), targetWorldNormal)
    );

    return { partnerPosition, partnerRotation, targetLocalNormal: localNormal }; // Return un-negated local normal as base
}

/**
 * Calculates the rotation for the primary connector to align with the normal.
 */
export function calculateConnectorRotation(
    normal: THREE.Vector3,
    mesh: THREE.Object3D,
    cutNormal: THREE.Vector3 | null = null
): THREE.Euler {
    let useNormal = normal.clone();

    // Apply Absolute Normal fix if available
    // Note: normal passed here is usually World Normal or Local? 
    // Usually setFromUnitVectors uses World vectors if object is rotated? 
    // Standard logic uses Local Normal transformed to World.

    // If cutNormal is provided (World Space), we prioritize it.
    if (cutNormal) {
        if (cutNormal.dot(useNormal) < 0) {
            useNormal = cutNormal.clone().negate();
        } else {
            useNormal = cutNormal.clone();
        }
    }

    return new THREE.Euler().setFromQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), useNormal)
    );
}
