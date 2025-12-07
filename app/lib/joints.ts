
import * as THREE from 'three';
import { Brush, Evaluator, SUBTRACTION, ADDITION } from 'three-bvh-csg';

// --- Types ---
export type JointType = 'peg' | 'keyed-peg' | 'snap' | 'magnet' | 'rail' | 'ball' | 'twist' | 'puzzle' | 'pin' | 'dowel' | 'oval';

export interface JointParams {
    type: JointType;
    diameter: number; // mm
    depth: number; // mm
    tolerance: number; // mm (gap)
    wallThickness?: number; // for snap fits
    chamfer?: boolean;
    rotationOffset?: { x: number; y: number; z: number }; // Manual angle adjustment (degrees)
}

// --- Geometry Generators ---

export function generateJointGeometry(params: JointParams): { male: THREE.BufferGeometry, female: THREE.BufferGeometry } {
    let result;
    switch (params.type) {
        case 'peg': result = createPeg(params); break;
        case 'dowel': result = createPeg(params); break; // Alias
        case 'magnet': result = createMagnet(params); break;
        case 'pin': result = createAlignmentPin(params); break;
        case 'oval': result = createOval(params); break;
        case 'snap': result = createSnap(params); break;
        default: result = createPeg(params); break;
    }
    return result;
}

function createPeg(params: JointParams) {
    const { diameter, depth, tolerance } = params;
    const radius = diameter / 2;
    const segs = 32;

    // Male: Standard Peg
    const embedDepth = 2.0;
    const totalMaleDepth = depth + embedDepth;
    const maleGeo = new THREE.CylinderGeometry(radius, radius, totalMaleDepth, segs);
    // Position: -2 to +Depth
    maleGeo.translate(0, (depth - embedDepth) / 2, 0);

    // Female: Deep Cutter (Hole)
    // Must extend DEEP into the part (Negative Y direction relative to Surface Normal).
    // Start slightly outside (+1mm) to ensure clean surface cut.
    const startY = 1.0;
    const endY = -(depth + tolerance + 1.0); // Depth into the mesh
    const length = startY - endY;
    const centerY = (startY + endY) / 2;

    const clearRadius = radius + tolerance;
    const femaleGeo = new THREE.CylinderGeometry(clearRadius, clearRadius, length, segs);
    femaleGeo.translate(0, centerY, 0);

    return { male: maleGeo, female: femaleGeo };
}

function createMagnet(params: JointParams) {
    const { diameter, depth, tolerance } = params;
    const radius = diameter / 2 + tolerance;
    const segs = 32;

    // Magnet Male (Part 1 Hole):
    // Ranges from -Depth to 0 (Inside Part 1).
    const maleGeo = new THREE.CylinderGeometry(radius, radius, depth, segs);
    maleGeo.translate(0, -depth / 2, 0);

    // Magnet Female (Part 2 Hole):
    // Also needs to go INSIDE Part 2.
    // Since we align Y to the Surface Normal (pointing OUT), we must go Negative Y.
    const femaleGeo = new THREE.CylinderGeometry(radius, radius, depth, segs);
    femaleGeo.translate(0, -depth / 2, 0);

    return { male: maleGeo, female: femaleGeo };
}

function createAlignmentPin(params: JointParams) {
    const { diameter, depth, tolerance } = params;
    const embedDepth = 2.0;
    const rBottom = diameter / 2;
    const rTop = rBottom * 0.8;
    const segs = 32;

    const maleGeo = new THREE.CylinderGeometry(rTop, rBottom, depth + embedDepth, segs);
    maleGeo.translate(0, (depth - embedDepth) / 2, 0);

    // Female: Deep Cutter logic
    const fRBottom = rBottom + tolerance;
    const fRTop = rTop + tolerance; // Approximation for hole, maybe straight is better?
    // Let's keep tapered hole but make it deep.
    // If we extend "backwards" with a taper, the radius gets bigger.
    // Cylinder might be safer for female cutter to avoid "loose" fit at surface?
    // No, tapered pin needs tapered hole.
    // To extend backwards: we need to project the cone.
    // Slope = (fRBottom - fRTop) / depth.
    // At Y=-5, Radius = fRBottom + Slope * 5.

    // Simplified: Just use a Cylinder for the Female hole? 
    // No, that defeats the "alignment" tight fit.
    // Let's stick to the overlap logic but strictly -1.0. 
    // Or just 1.0mm overlap is fine if Geometry is robust?
    // Let's use the -5.0mm start but calculating the radius correctly is annoying.
    // Fallback: Use Cylinder for hole (loose fit but safer CSG).
    // OR: Just extend 2mm.
    const cutterOverlap = 2.0;
    const fTotalDepth = depth + tolerance + cutterOverlap; // Depth + T + 2
    // Center: (D+T+2)/2 - 2 = (D+T-2)/2.
    // Range: -2 to D+T.

    const femaleGeo = new THREE.CylinderGeometry(fRTop, fRBottom, fTotalDepth, segs);
    femaleGeo.translate(0, (depth + tolerance - cutterOverlap) / 2, 0);

    return { male: maleGeo, female: femaleGeo };
}

function createOval(params: JointParams) {
    const { diameter, depth, tolerance } = params;
    const width = diameter;
    const length = diameter * 2.5;

    const shape = new THREE.Shape();
    const r = width / 2;
    const l = length / 2;
    shape.absarc(l - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
    shape.absarc(-(l - r), 0, r, Math.PI / 2, 3 * Math.PI / 2, false);
    shape.closePath();

    const embedDepth = 2.0;
    const extrudeSettings = { depth: depth + embedDepth, bevelEnabled: false };
    const maleGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    maleGeo.rotateX(-Math.PI / 2);
    maleGeo.translate(0, -embedDepth, 0);

    // Female Shape
    const fShape = new THREE.Shape();
    const fr = r + tolerance;
    fShape.absarc(l - r, 0, fr, -Math.PI / 2, Math.PI / 2, false);
    fShape.absarc(-(l - r), 0, fr, Math.PI / 2, 3 * Math.PI / 2, false);
    fShape.closePath();

    // Deep Cutter
    const startY = -5.0;
    const endY = depth + tolerance + 1.0;
    const totalLen = endY - startY;

    const fSettings = { depth: totalLen, bevelEnabled: false };
    const femaleGeo = new THREE.ExtrudeGeometry(fShape, fSettings);
    femaleGeo.rotateX(-Math.PI / 2);
    // Extrude goes 0 to Len.
    // We want -startY to endY? No.
    // We want StartY to EndY.
    // translate(0, startY, 0).
    // range: startY to startY+Len = EndY. Correct.
    femaleGeo.translate(0, startY, 0);

    return { male: maleGeo, female: femaleGeo };
}

function createSnap(params: JointParams) {
    const { diameter, depth, tolerance } = params;
    const r = diameter / 2;
    const embedDepth = 2.0;

    const maleGeo = new THREE.CylinderGeometry(r, r, depth + embedDepth, 32);
    maleGeo.translate(0, (depth - embedDepth) / 2, 0);

    // Female: Deep Cut
    const startY = -5.0;
    const endY = depth + tolerance + 1.0;
    const length = endY - startY;
    const centerY = (startY + endY) / 2;

    const femaleGeo = new THREE.CylinderGeometry(r + tolerance, r + tolerance, length, 32);
    femaleGeo.translate(0, centerY, 0);

    return { male: maleGeo, female: femaleGeo };
}

// --- CSG Operations ---

function sanitizeGeometry(geo: THREE.BufferGeometry): THREE.BufferGeometry {
    // 1. Convert to Non-Indexed (Triangle Soup)
    let cleanGeo = geo.clone();
    if (cleanGeo.index) {
        cleanGeo = cleanGeo.toNonIndexed();
    }

    // 2. Transcribe ONLY Position and Normal to a fresh Geometry
    const finalGeo = new THREE.BufferGeometry();

    if (cleanGeo.attributes.position) {
        finalGeo.setAttribute('position', cleanGeo.attributes.position.clone());
    } else {
        throw new Error("Geometry missing position attribute");
    }

    if (cleanGeo.attributes.normal) {
        finalGeo.setAttribute('normal', cleanGeo.attributes.normal.clone());
    } else {
        finalGeo.computeVertexNormals();
    }

    // 3. Clear Groups
    finalGeo.clearGroups();

    return finalGeo;
}

export function applyJointToGeometries(
    geo1: THREE.BufferGeometry,
    geo2: THREE.BufferGeometry,
    params: JointParams,
    jointPos: THREE.Vector3,
    jointRot: THREE.Euler,
    part1Pos: THREE.Vector3, part1Rot: THREE.Euler,
    part2Pos: THREE.Vector3, part2Rot: THREE.Euler,
    partnerPos?: THREE.Vector3, partnerRot?: THREE.Euler
): { geo1: THREE.BufferGeometry, geo2: THREE.BufferGeometry } {

    const cleanGeo1 = sanitizeGeometry(geo1);
    const cleanGeo2 = sanitizeGeometry(geo2);

    const brush1 = new Brush(cleanGeo1);
    brush1.position.copy(part1Pos);
    brush1.rotation.copy(part1Rot);
    brush1.updateMatrixWorld();

    const brush2 = new Brush(cleanGeo2);
    brush2.position.copy(part2Pos);
    brush2.rotation.copy(part2Rot);
    brush2.updateMatrixWorld();

    const { male, female } = generateJointGeometry(params);
    const cleanMale = sanitizeGeometry(male);
    const cleanFemale = sanitizeGeometry(female);

    const brushMale = new Brush(cleanMale);
    brushMale.position.copy(jointPos);
    brushMale.rotation.copy(jointRot);
    brushMale.updateMatrixWorld();

    // Use partner position if available (for separated parts), otherwise use jointPos
    const brushFemale = new Brush(cleanFemale);
    brushFemale.position.copy(partnerPos || jointPos);
    brushFemale.rotation.copy(partnerRot || jointRot);
    brushFemale.updateMatrixWorld();

    const evaluator = new Evaluator();
    evaluator.useGroups = false;
    evaluator.attributes = ['position', 'normal'];

    let result1: Brush, result2: Brush;

    if (params.type === 'magnet') {
        result1 = evaluator.evaluate(brush1, brushMale, SUBTRACTION);
        result2 = evaluator.evaluate(brush2, brushFemale, SUBTRACTION);
    } else {
        result1 = evaluator.evaluate(brush1, brushMale, ADDITION);
        result2 = evaluator.evaluate(brush2, brushFemale, SUBTRACTION);
    }

    const inv1 = new THREE.Matrix4().compose(part1Pos, new THREE.Quaternion().setFromEuler(part1Rot), new THREE.Vector3(1, 1, 1)).invert();
    result1.geometry.applyMatrix4(inv1);

    const inv2 = new THREE.Matrix4().compose(part2Pos, new THREE.Quaternion().setFromEuler(part2Rot), new THREE.Vector3(1, 1, 1)).invert();
    result2.geometry.applyMatrix4(inv2);

    return { geo1: result1.geometry, geo2: result2.geometry };
}
