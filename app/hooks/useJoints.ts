
import { useState, useCallback, useEffect } from 'react';
import * as THREE from 'three';
import { Part, JointInstance } from '../components/types';
import { JointType, JointParams, applyJointToGeometries } from '@/lib/joints';
import { validateConnectorPlacement } from '@/lib/connector-validation';
import { calculatePartnerProjection } from '@/lib/connector-projection';

export function useJoints(
    selectedPartIds: string[],
    setSelectedPartIds: (ids: string[]) => void,
    setParts: (parts: Part[]) => void,
    cutGap: number = 0.1,
    cutNormal: THREE.Vector3 | null = null
) {
    // State for Edit Mode
    const [selectedJointId, setSelectedJointId] = useState<string | null>(null);
    const [isPlacing, setIsPlacing] = useState(false);

    const [connectorMode, setConnectorMode] = useState(false);
    const [activeJoints, setActiveJoints] = useState<JointInstance[]>([]);
    const [baseParts, setBaseParts] = useState<Part[]>([]);
    const [jointType, setJointType] = useState<JointType>('peg');
    const [jointParams, setJointParams] = useState<JointParams>({
        type: 'peg',
        diameter: 5,
        depth: 10,
        tolerance: 0.2,
        chamfer: true,
        rotationOffset: { x: 0, y: 0, z: 0 } // Default: no rotation offset
    });
    const [ghostPreview, setGhostPreview] = useState<{ position: THREE.Vector3, rotation: THREE.Euler, isValid: boolean } | null>(null);

    // Auto-disable placement when connector mode is closed
    useEffect(() => {
        if (!connectorMode) setIsPlacing(false);
    }, [connectorMode]);

    const rebuildParts = useCallback((base: Part[], joints: JointInstance[]) => {
        if (!joints.length) {
            setParts(base);
            return;
        }
        let currentParts = base.map(p => ({ ...p, geometry: p.geometry.clone() }));
        for (const joint of joints) {
            const p1 = currentParts.find(p => p.id === joint.part1Id);
            const p2 = currentParts.find(p => p.id === joint.part2Id);
            if (p1 && p2) {
                const { geo1, geo2 } = applyJointToGeometries(
                    p1.geometry, p2.geometry, joint.params,
                    joint.position, joint.rotation,
                    p1.position, p1.rotation,
                    p2.position, p2.rotation,
                    joint.partnerPosition, joint.partnerRotation
                );
                p1.geometry.dispose(); p2.geometry.dispose();
                p1.geometry = geo1; p2.geometry = geo2;
            }
        }
        setParts(currentParts);
    }, [setParts]);

    // Better approach: Modify setJointParams to also update the joint if one is selected.
    const updateJointParams = (newParams: JointParams) => {
        setJointParams(newParams);
        if (selectedJointId) {
            const updatedJoints = activeJoints.map(j =>
                j.id === selectedJointId ? { ...j, params: newParams } : j
            );
            setActiveJoints(updatedJoints);
            rebuildParts(baseParts, updatedJoints);
        }
    };

    const handleConnectorClick = (e: any, partId: string) => {
        if (!connectorMode || !isPlacing) return;

        if (selectedJointId) {
            setSelectedJointId(null);
            return;
        }

        if (!e.face || selectedPartIds.length !== 2) return;

        const part1Id = partId;
        const part2Id = selectedPartIds.find(id => id !== part1Id);
        if (!part2Id) return;
        const part2 = baseParts.find(p => p.id === part2Id);
        if (!part2) return;

        const position = e.point.clone();

        // Get cut normal from part
        const part1 = baseParts.find(p => p.id === part1Id);
        const faceNormalWorld = e.face.normal.clone().transformDirection(e.object.matrixWorld).normalize();
        const partCutNormal = part1?.cutNormal || cutNormal;

        // KEY INSIGHT from user image:
        // Connector should be HORIZONTAL (parallel to ground XZ plane)
        // NOT perpendicular to cut surface!
        // This allows two parts to mate at 90 degrees

        // Project cut normal to horizontal plane (remove Y component)
        let horizontalDirection = partCutNormal ?
            new THREE.Vector3(partCutNormal.x, 0, partCutNormal.z).normalize() :
            new THREE.Vector3(faceNormalWorld.x, 0, faceNormalWorld.z).normalize();

        // If projection is too small (nearly vertical cut), use a default direction
        if (horizontalDirection.length() < 0.1) {
            horizontalDirection = new THREE.Vector3(1, 0, 0); // Default to X-axis
        } else {
            horizontalDirection.normalize();
        }

        // Align connector to horizontal direction
        const baseQuaternion = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            horizontalDirection
        );

        // Apply user's rotation offset
        const offset = jointParams.rotationOffset || { x: 0, y: 0, z: 0 };
        const offsetEuler = new THREE.Euler(
            offset.x * (Math.PI / 180),
            offset.y * (Math.PI / 180),
            offset.z * (Math.PI / 180),
            'XYZ'
        );
        const offsetQuaternion = new THREE.Quaternion().setFromEuler(offsetEuler);

        // Combine: horizontal alignment + user offset
        const finalQuaternion = baseQuaternion.multiply(offsetQuaternion);
        let rotation = new THREE.Euler().setFromQuaternion(finalQuaternion);

        // Partner: opposite horizontal direction
        let partnerRotation = new THREE.Euler().setFromQuaternion(
            new THREE.Quaternion().setFromUnitVectors(
                new THREE.Vector3(0, 1, 0),
                horizontalDirection.clone().negate()
            ).multiply(offsetQuaternion)
        );

        let partnerPosition = position.clone();

        // Validation (but don't block placement for horizontal connectors)
        const validation = validateConnectorPlacement(
            e.object,
            position,
            horizontalDirection,
            jointParams.diameter,
            jointParams.depth
        );

        if (!validation.isValid) {
            console.warn(`Validation warning: ${validation.reason} - Allowing horizontal placement anyway`);
            // Don't return - allow placement for horizontal connectors
        }

        setSelectedJointId(null);

        // Find partner position
        try {
            const parent = e.object.parent;
            if (parent) {
                const part2Mesh = parent.children.find((c: any) => c.name === part2Id) as THREE.Mesh;
                if (part2Mesh) {
                    const projection = calculatePartnerProjection(e.object, part2Mesh, position, horizontalDirection, cutGap, partCutNormal);
                    partnerPosition = projection.partnerPosition;
                }
            }
        } catch (err) {
            console.warn("Partner projection failed");
        }

        const newJoint: JointInstance = {
            id: `joint-${Date.now()}`,
            type: jointParams.type,
            params: { ...jointParams },
            position, rotation, part1Id: partId, part2Id: selectedPartIds.find(id => id !== partId)!,
            partnerPosition, partnerRotation
        };

        const newJoints = [...activeJoints, newJoint];
        setActiveJoints(newJoints);
        rebuildParts(baseParts, newJoints);
    };

    const handleConnectorHover = (e: any) => {
        if (connectorMode && isPlacing && e.face) {
            e.stopPropagation();

            // Get cut normal
            const clickedPartId = e.object.name;
            const clickedPart = baseParts.find(p => p.id === clickedPartId);
            const partCutNormal = clickedPart?.cutNormal || cutNormal;
            const faceNormalWorld = e.face.normal.clone().transformDirection(e.object.matrixWorld).normalize();

            // Project to horizontal (parallel to ground)
            let horizontalDirection = partCutNormal ?
                new THREE.Vector3(partCutNormal.x, 0, partCutNormal.z).normalize() :
                new THREE.Vector3(faceNormalWorld.x, 0, faceNormalWorld.z).normalize();

            if (horizontalDirection.length() < 0.1) {
                horizontalDirection = new THREE.Vector3(1, 0, 0);
            } else {
                horizontalDirection.normalize();
            }

            // Align to horizontal
            const baseQuaternion = new THREE.Quaternion().setFromUnitVectors(
                new THREE.Vector3(0, 1, 0),
                horizontalDirection
            );

            // User offset
            const offset = jointParams.rotationOffset || { x: 0, y: 0, z: 0 };
            const offsetEuler = new THREE.Euler(
                offset.x * (Math.PI / 180),
                offset.y * (Math.PI / 180),
                offset.z * (Math.PI / 180),
                'XYZ'
            );
            const offsetQuaternion = new THREE.Quaternion().setFromEuler(offsetEuler);
            const finalQuaternion = baseQuaternion.multiply(offsetQuaternion);

            const validation = validateConnectorPlacement(e.object, e.point.clone(), horizontalDirection, jointParams.diameter, jointParams.depth);
            const rotation = new THREE.Euler().setFromQuaternion(finalQuaternion);
            // Show validation result (red/green) but don't block placement
            setGhostPreview({ position: e.point.clone(), rotation, isValid: validation.isValid });
        } else {
            setGhostPreview(null);
        }
    };

    // Unified handler for identifying a joint click (Left or Right)
    // Uses Local Space Comparison for Robustness against Part Transformations
    const handleJointEditClick = (e: any) => {
        if (!activeJoints.length) return false;

        const clickPoint = e.point; // World Point
        if (!clickPoint || !e.object) return false;

        // Convert click to Local Space of the clicked mesh
        const localClickPoint = e.object.worldToLocal(clickPoint.clone());
        const clickedPartId = e.object.name;

        // Find closest joint
        let closestJoint = null;
        let minDst = Infinity;

        for (const joint of activeJoints) {
            let targetPos = null;

            // Check if we clicked Part 1 or Part 2 of the joint
            if (joint.part1Id === clickedPartId) {
                targetPos = joint.position;
            } else if (joint.part2Id === clickedPartId) {
                targetPos = joint.partnerPosition;
            }

            if (targetPos) {
                // Calculate distance in Local Space
                // Note: We are assuming joint.position is suitable for local comparison because it was created at Identity (or matched).
                const dist = targetPos.distanceTo(localClickPoint);
                // Using a generous threshold like diameter * 2 to make it easy to click
                if (dist < joint.params.diameter * 2 && dist < minDst) {
                    minDst = dist;
                    closestJoint = joint;
                }
            }
        }

        if (closestJoint) {
            // If we found a joint, enter Edit Mode
            setSelectedJointId(closestJoint.id);
            setJointParams(closestJoint.params);
            setIsPlacing(false); // Ensure we stop placing when selecting edits
            // setConnectorMode(true); // DISABLED: Explicit add only
            return true; // Handled
        }
        return false; // Not handled
    };

    const deleteJoint = (jointId: string) => {
        const newJoints = activeJoints.filter(j => j.id !== jointId);
        setActiveJoints(newJoints);
        rebuildParts(baseParts, newJoints);
        if (selectedJointId === jointId) {
            setSelectedJointId(null);
            setIsPlacing(false); // Optionally close mode
        }
    };

    // Alias for context menu for backward compatibility or explicit right click
    const handleContextMenu = (e: any) => {
        const handled = handleJointEditClick(e);
        if (handled) {
            e.stopPropagation();
            if (e.nativeEvent) e.nativeEvent.preventDefault();
        }
    }

    return {
        connectorMode, setConnectorMode, isPlacing, setIsPlacing,
        activeJoints, setActiveJoints, baseParts, setBaseParts,
        jointType, setJointType,
        jointParams, setJointParams: updateJointParams, // Wrapper to sync updates
        ghostPreview, setGhostPreview,
        rebuildParts, handleConnectorClick, handleConnectorHover,
        handleContextMenu, handleJointEditClick, selectedJointId, setSelectedJointId, deleteJoint
    };
}
