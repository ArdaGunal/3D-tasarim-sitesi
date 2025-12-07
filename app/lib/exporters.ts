import * as THREE from 'three';
import { STLExporter } from 'three-stdlib';

export function exportToSTL(
    geometry: THREE.BufferGeometry,
    filename: string,
    transform?: { position?: THREE.Vector3, rotation?: THREE.Euler, scale?: THREE.Vector3 }
) {
    const exporter = new STLExporter();

    // Create a mesh to hold the geometry
    const mesh = new THREE.Mesh(geometry);

    // Apply transforms if provided (so the exported STL matches the visual placement)
    if (transform) {
        if (transform.position) mesh.position.copy(transform.position);
        if (transform.rotation) mesh.rotation.copy(transform.rotation);
        if (transform.scale) mesh.scale.copy(transform.scale);
        mesh.updateMatrixWorld();
        // Bake the transform into the geometry for the export?
        // STLExporter.parse(mesh) respects the mesh's world matrix if valid.
        // Actually, it often exports local geometry unless we manually apply matrix.
        // Let's verify: STLExporter iterates over geometry and applies matrixWorld.
    }

    const result = exporter.parse(mesh, { binary: true });

    const blob = new Blob([result as BlobPart], { type: 'application/octet-stream' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename.endsWith('.stl') ? filename : `${filename}.stl`;
    link.click();
    URL.revokeObjectURL(link.href);
}
