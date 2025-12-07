import React, { useMemo } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';

export function PlaneVisual({ visual, onPointerDown, onPointerMove }: {
    visual: { plane: THREE.Plane, center: THREE.Vector3 } | null,
    onPointerDown?: (e: ThreeEvent<PointerEvent>) => void,
    onPointerMove?: (e: ThreeEvent<PointerEvent>) => void
}) {
    if (!visual) return null;
    const { plane, center } = visual;
    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), plane.normal);
    return (
        <mesh position={center} quaternion={quaternion} onPointerDown={onPointerDown} onPointerMove={onPointerMove}>
            <planeGeometry args={[1000, 1000]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.1} side={THREE.DoubleSide} depthWrite={false} />
            <gridHelper args={[1000, 100]} rotation={[-Math.PI / 2, 0, 0]} />
        </mesh>
    );
}

export function Line({ points, color, lineWidth }: { points: THREE.Vector3[], color: string, lineWidth: number }) {
    const line = useMemo(() => {
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const material = new THREE.LineBasicMaterial({ color, linewidth: lineWidth, depthTest: false });
        // Use generic Line to be safe
        // @ts-ignore - Three.js Line type mismatch in some versions, simpler to ignore for this helper
        return new THREE.Line(geometry, material);
    }, [points, color, lineWidth]);
    return <primitive object={line} />;
}
