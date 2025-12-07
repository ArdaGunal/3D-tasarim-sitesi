
import * as THREE from 'three';
import { JointType, JointParams } from '@/lib/joints';

export interface Part {
    id: string;
    geometry: THREE.BufferGeometry;
    position: THREE.Vector3;
    rotation: THREE.Euler;
    scale: THREE.Vector3;
    color: string;
    visible: boolean;
    cutNormal?: THREE.Vector3 | null; // Stored cut plane normal for connector alignment
}

export interface JointInstance {
    id: string;
    type: JointType;
    params: JointParams;
    position: THREE.Vector3; // World Space (on Part 1)
    rotation: THREE.Euler;   // World Space (aligned to Part 1 Normal)
    part1Id: string;
    part2Id: string;
    partnerPosition?: THREE.Vector3; // Optional: Position on Part 2 if separated
    partnerRotation?: THREE.Euler;   // Optional: Rotation on Part 2
}
