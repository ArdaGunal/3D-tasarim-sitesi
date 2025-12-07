
import React, { useRef, useState } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import { TransformControls } from '@react-three/drei';
import * as THREE from 'three';

import { Part } from '../types';

export function PartObject({ part, isSelected, transformMode, rotationSnap, showGizmo = true, onSelect, onUpdate, onPointerMove, onContextMenu }: {
    part: Part,
    isSelected: boolean,
    transformMode: 'translate' | 'rotate',
    rotationSnap: number | null,
    showGizmo?: boolean,
    onSelect: (e: ThreeEvent<MouseEvent>) => void,
    onUpdate: (pos: THREE.Vector3, rot: THREE.Euler) => void,
    onPointerMove?: (e: ThreeEvent<PointerEvent>) => void,
    onContextMenu?: (e: ThreeEvent<MouseEvent>) => void
}) {
    const meshRef = useRef<THREE.Mesh>(null);
    const [isHovered, setIsHovered] = useState(false);

    return (
        <>
            <mesh
                name={part.id} // Added for Raycasting identification
                ref={meshRef}
                geometry={part.geometry}
                position={part.position}
                rotation={part.rotation}
                scale={part.scale}
                onClick={(e) => { e.stopPropagation(); onSelect(e); }}
                onContextMenu={(e) => { if (onContextMenu) onContextMenu(e); }}
                onPointerOver={() => setIsHovered(true)}
                onPointerOut={() => setIsHovered(false)}
                onPointerMove={onPointerMove}
            >
                <meshStandardMaterial
                    color={isSelected ? "#f97316" : (isHovered ? "#38bdf8" : part.color)} // Slightly softer orange
                    emissive={isSelected ? "#c2410c" : "#000000"} // Add emissive for 'glow' but control intensity
                    emissiveIntensity={isSelected ? 0.4 : 0} // Moderate intensity
                    roughness={0.8}
                    metalness={0.1}
                />
            </mesh>
            {isSelected && showGizmo && meshRef.current && (
                <TransformControls
                    object={meshRef.current}
                    mode={transformMode}
                    rotationSnap={rotationSnap}
                    onMouseUp={() => {
                        if (meshRef.current) {
                            onUpdate(meshRef.current.position.clone(), meshRef.current.rotation.clone());
                        }
                    }}
                />
            )}
        </>
    );
}
