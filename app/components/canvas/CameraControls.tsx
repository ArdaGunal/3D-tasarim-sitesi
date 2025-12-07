import React, { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

export function CameraManager({ action, onHandled, bounds }: { action: string | null, onHandled: () => void, bounds: number }) {
    const { camera, controls } = useThree();
    const orbit = controls as unknown as any;
    useEffect(() => {
        if (!action) return;
        if (action === 'fit') {
            const dist = bounds * 2.5 || 100;
            camera.position.set(dist, dist, dist);
            camera.lookAt(0, 0, 0);
            if (orbit) orbit.target.set(0, 0, 0);
        } else if (action === 'in') camera.position.multiplyScalar(0.8);
        else if (action === 'out') camera.position.multiplyScalar(1.2);

        if (orbit) orbit.update();
        onHandled();
    }, [action, camera, bounds, onHandled, orbit, controls]);
    return null;
}

export function CameraTracker({ onUpdate, cameraRef }: { onUpdate: (pos: { x: number, y: number, z: number }) => void, cameraRef: React.MutableRefObject<THREE.Camera | null> }) {
    const { camera } = useThree();
    useEffect(() => {
        cameraRef.current = camera;
        const interval = setInterval(() => {
            onUpdate({ x: camera.position.x, y: camera.position.y, z: camera.position.z });
        }, 200);
        return () => clearInterval(interval);
    }, [camera, onUpdate, cameraRef]);
    return null;
}
