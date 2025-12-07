import * as THREE from 'three';
import { performSlice } from '../lib/slicer';

self.onmessage = async (e: MessageEvent) => {
    const {
        geometryBuffer,
        matrixWorld,
        points,
        tolerance,
        cameraPosition,
        cameraQuaternion,
        cameraProjectionMatrix,
        projectionMode
    } = e.data;

    try {
        // Reconstruct Geometry
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(geometryBuffer.position, 3));
        if (geometryBuffer.normal) {
            geometry.setAttribute('normal', new THREE.Float32BufferAttribute(geometryBuffer.normal, 3));
        }
        if (geometryBuffer.index) {
            geometry.setIndex(new THREE.BufferAttribute(geometryBuffer.index, 1));
        }

        // Reconstruct Mesh with Matrix
        const mesh = new THREE.Mesh(geometry);
        const matrix = new THREE.Matrix4().fromArray(matrixWorld);
        mesh.matrixWorld.copy(matrix);
        // We handle matrix application inside performSlice logic usually, but let's ensure it's set.
        // Actually performSlice takes the mesh and uses its matrixWorld.

        // Reconstruct Points
        const vecPoints = points.map((p: any) => new THREE.Vector3(p.x, p.y, p.z));

        // Reconstruct Camera if needed
        let camera: THREE.PerspectiveCamera | undefined;
        if (projectionMode === 'view' && cameraPosition) {
            camera = new THREE.PerspectiveCamera();
            camera.position.set(cameraPosition.x, cameraPosition.y, cameraPosition.z);
            camera.quaternion.set(cameraQuaternion.x, cameraQuaternion.y, cameraQuaternion.z, cameraQuaternion.w);
            camera.projectionMatrix.fromArray(cameraProjectionMatrix);
            camera.updateMatrixWorld(true);
            // Need to invert projection matrix to unproject? 
            // Camera.unproject uses properties derived from projectionMatrix and worldMatrix.
            // Setting them manually is tricky. 
            // Better approach: create a dummy camera with correct matrices.
            camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
            camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
        }

        const resultParts = await performSlice(mesh, vecPoints, tolerance, camera, projectionMode);

        // Serialize Result
        const serializedParts = resultParts.map(geo => {
            const positions = geo.attributes.position.array;
            const normals = geo.attributes.normal?.array;
            const indices = geo.index?.array;

            return {
                position: positions,
                normal: normals,
                index: indices
            };
        });

        self.postMessage({ success: true, parts: serializedParts });

    } catch (err) {
        self.postMessage({ success: false, error: (err as Error).message });
    }
};
