'use client';

import React, { useRef, useEffect } from 'react';
import { TransformControls } from '@react-three/drei';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';

interface ConnectorGizmoProps {
    selectedJointId: string | null;
    activeJoints: any[];
    onRotationChange: (jointId: string, rotation: THREE.Euler) => void;
}

export function ConnectorGizmo({ selectedJointId, activeJoints, onRotationChange }: ConnectorGizmoProps) {
    const transformRef = useRef<any>(null);
    const { camera, gl } = useThree();

    const selectedJoint = activeJoints.find(j => j.id === selectedJointId);

    useEffect(() => {
        if (transformRef.current) {
            const controls = transformRef.current;

            const handleChange = () => {
                if (selectedJoint && controls.object) {
                    // Get the rotation from the transform helper
                    const newRotation = controls.object.rotation.clone();
                    onRotationChange(selectedJoint.id, newRotation);
                }
            };

            controls.addEventListener('objectChange', handleChange);

            return () => {
                controls.removeEventListener('objectChange', handleChange);
            };
        }
    }, [selectedJoint, onRotationChange]);

    if (!selectedJoint) return null;

    return (
        <TransformControls
            ref={transformRef}
            mode="rotate"
            position={selectedJoint.position}
            rotation={selectedJoint.rotation}
            camera={camera}
            domElement={gl.domElement}
            size={0.8}
            showX={true}
            showY={true}
            showZ={true}
        >
            {/* Invisible helper object for the gizmo */}
            <mesh visible={false}>
                <sphereGeometry args={[0.1]} />
            </mesh>
        </TransformControls>
    );
}
