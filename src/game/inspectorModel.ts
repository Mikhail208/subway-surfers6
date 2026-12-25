import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { InspectorRig, SharedMaterials, TwoJointLimb } from './models';

interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  zOff?: number;
  xOff?: number;
  frontMul?: number;
  rearMul?: number;
  squareness?: number;
}

/**
 * Generates a smooth closed organic lofted BufferGeometry from anatomical cross-section rings.
 */
function buildLoftedGeometry(rings: LoftRing[], radialSegs = 20): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const zOff = ring.zOff ?? 0;
    const xOff = ring.xOff ?? 0;
    const fMul = ring.frontMul ?? 1.0;
    const bMul = ring.rearMul ?? 1.0;
    const sq = ring.squareness ?? 0.0;
    const vCoord = r / Math.max(1, rings.length - 1);

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const theta = u * Math.PI * 2;
      let cx = Math.cos(theta);
      let cz = Math.sin(theta);

      if (sq > 0) {
        const p = 1 - sq * 0.35;
        cx = Math.sign(cx) * Math.pow(Math.abs(cx), p);
        cz = Math.sign(cz) * Math.pow(Math.abs(cz), p);
      }

      const zScale = cz < 0 ? ring.rz * fMul : ring.rz * bMul;
      positions.push(xOff + cx * ring.rx, ring.y, zOff + cz * zScale);
      uvs.push(u, vCoord);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const botCenterIdx = positions.length / 3;
  const first = rings[0];
  positions.push(first.xOff ?? 0, first.y, first.zOff ?? 0);
  uvs.push(0.5, 0);
  for (let s = 0; s < radialSegs; s++) {
    indices.push(botCenterIdx, s, s + 1);
  }

  const topCenterIdx = positions.length / 3;
  const last = rings[rings.length - 1];
  const lastRowStart = (rings.length - 1) * stride;
  positions.push(last.xOff ?? 0, last.y, last.zOff ?? 0);
  uvs.push(0.5, 1);
  for (let s = 0; s < radialSegs; s++) {
    indices.push(topCenterIdx, lastRowStart + s + 1, lastRowStart + s);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted sturdy adult male head (broader jaw, mature cheekbones, brow ridge, occipital dome). */
function buildInspectorHeadGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.0, rx: 0.056, rz: 0.064, zOff: -0.012, frontMul: 1.04, rearMul: 0.88 }, // chin base
    { y: 0.032, rx: 0.078, rz: 0.088, zOff: -0.016, frontMul: 1.1, rearMul: 0.9, squareness: 0.42 }, // strong square jaw
    { y: 0.078, rx: 0.09, rz: 0.1, zOff: -0.008, frontMul: 1.04, rearMul: 0.98, squareness: 0.3 }, // cheeks / zygoma
    { y: 0.128, rx: 0.094, rz: 0.108, zOff: 0.003, frontMul: 1.0, rearMul: 1.08 }, // temples
    { y: 0.175, rx: 0.095, rz: 0.114, zOff: 0.009, frontMul: 0.98, rearMul: 1.12 }, // upper cranium
    { y: 0.215, rx: 0.08, rz: 0.098, zOff: 0.008, frontMul: 0.94, rearMul: 1.06 }, // dome
    { y: 0.242, rx: 0.044, rz: 0.056, zOff: 0.006 },
    { y: 0.25, rx: 0.012, rz: 0.014, zOff: 0.006 },
  ];
  return buildLoftedGeometry(rings, 24);
}

/** Sculpted anatomical hand with palm, opposable thumb & curled fingers (gripping when holding baton). */
function buildInspectorHand(
  side: -1 | 1,
  skinMat: THREE.Material,
  closedGrip: boolean,
  castShadow: boolean,
): THREE.Group {
  const hand = new THREE.Group();

  const palm = new THREE.Mesh(
    new RoundedBoxGeometry(0.042, 0.092, 0.08, 2, 0.015),
    skinMat,
  );
  palm.position.set(0, -0.044, -0.004);
  palm.castShadow = castShadow;
  hand.add(palm);

  const fingerLen = [0.058, 0.066, 0.062, 0.048];
  const fingerZ = [-0.028, -0.009, 0.01, 0.028];
  fingerLen.forEach((len, idx) => {
    const fBase = new THREE.Group();
    fBase.position.set(side * -0.004, -0.082, fingerZ[idx]);
    fBase.rotation.z = side * (closedGrip ? 0.52 : 0.28);
    const f1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0108, len * 0.55, 4, 8), skinMat);
    f1.position.y = -len * 0.34;
    fBase.add(f1);
    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0092, len * 0.4, 4, 8), skinMat);
    tip.position.set(side * (closedGrip ? -0.014 : -0.008), -len * 0.7, 0);
    tip.rotation.z = side * (closedGrip ? 0.78 : 0.4);
    fBase.add(tip);
    hand.add(fBase);
  });

  const thumb = new THREE.Group();
  thumb.position.set(side * -0.01, -0.046, -0.042);
  thumb.rotation.x = closedGrip ? -0.68 : -0.45;
  thumb.rotation.z = side * (closedGrip ? 0.48 : 0.22);
  const thMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.046, 4, 8), skinMat);
  thMesh.position.y = -0.026;
  thumb.add(thMesh);
  hand.add(thumb);

  return hand;
}

/** Sculpted heavy-duty lace-up patrol boot with ankle collar, heel counter & chunky lugged sole. */
function buildPatrolBoot(
  upperMat: THREE.Material,
  soleMat: THREE.Material,
  castShadow: boolean,
): THREE.Group {
  const g = new THREE.Group();

  const upperShape = new THREE.Shape();
  upperShape.moveTo(-0.095, 0.022); // heel bottom
  upperShape.quadraticCurveTo(-0.102, 0.115, -0.068, 0.142); // high ankle collar rear
  upperShape.lineTo(0.022, 0.142); // collar top
  upperShape.quadraticCurveTo(0.058, 0.09, 0.148, 0.052); // vamp slope
  upperShape.quadraticCurveTo(0.188, 0.036, 0.18, 0.016); // solid rounded toe cap
  upperShape.lineTo(-0.095, 0.016);
  upperShape.closePath();

  const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
    depth: 0.096,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  upperGeo.translate(0, 0, -0.048);
  upperGeo.rotateY(Math.PI / 2); // Align +X forward -> -Z forward
  const upper = new THREE.Mesh(upperGeo, upperMat);
  upper.castShadow = castShadow;
  g.add(upper);

  // Thick lugged rubber patrol sole & defined heel block
  const soleShape = new THREE.Shape();
  soleShape.moveTo(-0.108, 0.0);
  soleShape.lineTo(-0.015, 0.0);
  soleShape.lineTo(0.0, 0.01); // subtle arch cutout
  soleShape.lineTo(0.16, 0.0);
  soleShape.quadraticCurveTo(0.196, 0.01, 0.192, 0.028);
  soleShape.lineTo(-0.108, 0.036);
  soleShape.closePath();

  const soleGeo = new THREE.ExtrudeGeometry(soleShape, {
    depth: 0.106,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  soleGeo.translate(0, 0, -0.053);
  soleGeo.rotateY(Math.PI / 2);
  g.add(new THREE.Mesh(soleGeo, soleMat));

  // Rear woven heel pull-tab & subtle heel counter strip (matches hero sneaker rear craft)
  const pullTab = new THREE.Mesh(new RoundedBoxGeometry(0.024, 0.044, 0.012, 1, 0.004), upperMat);
  pullTab.position.set(0, 0.148, 0.088);
  pullTab.rotation.x = 0.28;
  g.add(pullTab);

  const counterSeam = new THREE.Mesh(new RoundedBoxGeometry(0.016, 0.082, 0.01, 1, 0.003), soleMat);
  counterSeam.position.set(0, 0.08, 0.106);
  g.add(counterSeam);

  return g;
}

/**
 * Anatomically proportioned sculpted Rail Inspector rig (pure solid clay/PBR shading — ZERO textures).
 * Sturdy authoritative adult male build (~1.92m tall), facing -Z away from camera.
 */
export function buildSculptedInspectorRig(
  mats: SharedMaterials,
  castShadow: boolean,
): InspectorRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Photorealistic PBR materials with pixel-aligned Sobel normal & roughness maps
  const navyMat = mats.policeUniform;
  const trouserMat = mats.policeTrouser;
  const shirtMat = mats.policeShirt;
  const tieMat = mats.policeLeather;
  const skinMat = mats.policeSkin;
  const hairMat = mats.policeHair;
  const leatherMat = mats.policeLeather;
  const bootMat = mats.policeBoot;
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.9, metalness: 0.04 });
  const hiVisMat = mats.policeHiVis;
  const brassMat = mats.policeBrass;

  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.68, 22), mats.shadowDisc);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  // 1. SCULPTED ANATOMICAL PELVIS / TROUSER SEAT (y = 0.83 -> 1.04)
  const pelvisGeo = buildLoftedGeometry([
    { y: 0.82, rx: 0.168, rz: 0.118, zOff: 0.008, frontMul: 0.9, rearMul: 1.18, squareness: 0.38 },
    { y: 0.9, rx: 0.194, rz: 0.136, zOff: 0.015, frontMul: 0.96, rearMul: 1.24, squareness: 0.46 },
    { y: 0.98, rx: 0.188, rz: 0.13, zOff: 0.006, frontMul: 1.02, rearMul: 1.08, squareness: 0.48 },
    { y: 1.04, rx: 0.182, rz: 0.128, zOff: 0.0, frontMul: 1.04, rearMul: 1.02, squareness: 0.46 },
  ], 24);
  const pelvis = new THREE.Mesh(pelvisGeo, trouserMat);
  pelvis.castShadow = castShadow;
  pelvis.receiveShadow = true;
  bodyPivot.add(pelvis);

  // 2. SCULPTED STURDY PATROL TORSO / UNIFORM JACKET (y = 0.97 -> 1.56)
  // Smooth organic trapezius slope & broad chest (no boxy shoulder shelf)
  const torsoGeo = buildLoftedGeometry([
    { y: 0.96, rx: 0.194, rz: 0.138, zOff: 0.005, frontMul: 1.04, rearMul: 1.1, squareness: 0.4 }, // flared jacket hem
    { y: 1.055, rx: 0.184, rz: 0.13, zOff: 0.002, frontMul: 1.06, rearMul: 1.05, squareness: 0.38 }, // waist belt recess
    { y: 1.175, rx: 0.204, rz: 0.144, zOff: -0.006, frontMul: 1.1, rearMul: 1.06, squareness: 0.38 }, // sturdy ribcage / core
    { y: 1.32, rx: 0.236, rz: 0.156, zOff: -0.01, frontMul: 1.12, rearMul: 1.1, squareness: 0.4 }, // broad chest & lats
    { y: 1.41, rx: 0.242, rz: 0.146, zOff: -0.006, frontMul: 1.06, rearMul: 1.08, squareness: 0.34 }, // shoulder line
    { y: 1.468, rx: 0.214, rz: 0.128, zOff: 0.0, frontMul: 1.0, rearMul: 1.06, squareness: 0.24 }, // smooth deltoid-to-trap curve
    { y: 1.515, rx: 0.152, rz: 0.106, zOff: 0.005, frontMul: 0.98, rearMul: 1.04, squareness: 0.16 }, // trapezius muscle slope
    { y: 1.558, rx: 0.086, rz: 0.086, zOff: 0.006 }, // collar socket
  ], 28);
  const torso = new THREE.Mesh(torsoGeo, navyMat);
  torso.castShadow = castShadow;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Curved spine-hugging tailored center-back seam & subtle rear vent flap
  const seamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.51, 0.114),
    new THREE.Vector3(0, 1.41, 0.151),
    new THREE.Vector3(0, 1.32, 0.161),
    new THREE.Vector3(0, 1.175, 0.147),
    new THREE.Vector3(0, 1.055, 0.138),
  ]);
  bodyPivot.add(new THREE.Mesh(new THREE.TubeGeometry(seamCurve, 14, 0.006, 6, false), trouserMat));

  // Tailored rear shoulder yoke curve across upper back (adds realistic uniform silhouette)
  const yokeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.21, 1.405, 0.088),
    new THREE.Vector3(-0.11, 1.392, 0.148),
    new THREE.Vector3(0.0, 1.385, 0.159),
    new THREE.Vector3(0.11, 1.392, 0.148),
    new THREE.Vector3(0.21, 1.405, 0.088),
  ]);
  bodyPivot.add(new THREE.Mesh(new THREE.TubeGeometry(yokeCurve, 16, 0.0055, 6, false), trouserMat));

  // Slimmer contoured hi-vis reflective rail safety band hugging lofted torso cleanly
  const hiVisGeo = buildLoftedGeometry([
    { y: 1.198, rx: 0.212, rz: 0.149, zOff: -0.007, frontMul: 1.11, rearMul: 1.08, squareness: 0.39 },
    { y: 1.236, rx: 0.22, rz: 0.152, zOff: -0.008, frontMul: 1.12, rearMul: 1.09, squareness: 0.4 },
  ], 28);
  bodyPivot.add(new THREE.Mesh(hiVisGeo, hiVisMat));

  // Sculpted rear trouser pockets below jacket hem for clean untextured read from behind
  [-0.082, 0.082].forEach((px) => {
    const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.092, 0.022, 2, 0.008), navyMat);
    pocket.position.set(px, 0.895, 0.155);
    pocket.rotation.y = px < 0 ? -0.18 : 0.18;
    pocket.rotation.x = 0.08;
    bodyPivot.add(pocket);
    const flap = new THREE.Mesh(new RoundedBoxGeometry(0.104, 0.024, 0.026, 1, 0.005), trouserMat);
    flap.position.set(px, 0.935, 0.156);
    flap.rotation.y = px < 0 ? -0.18 : 0.18;
    bodyPivot.add(flap);
  });

  // Tailored rear jacket center vent flap & waist adjuster tabs with brushed-brass buttons
  const ventFlap = new THREE.Mesh(new RoundedBoxGeometry(0.032, 0.085, 0.014, 1, 0.004), trouserMat);
  ventFlap.position.set(0, 1.005, 0.148);
  ventFlap.rotation.x = 0.1;
  bodyPivot.add(ventFlap);

  [-0.148, 0.148].forEach((tx) => {
    const tab = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.022, 0.016, 1, 0.004), navyMat);
    tab.position.set(tx, 1.115, 0.128);
    tab.rotation.y = tx < 0 ? -0.45 : 0.45;
    bodyPivot.add(tab);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.01, 10), brassMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(tx * 0.92, 1.115, 0.14);
    btn.rotation.z = tx < 0 ? -0.3 : 0.3;
    bodyPivot.add(btn);
  });

  // Heavy duty patrol leather belt contoured around waist + brass buckle + rear duty gear
  const beltGeo = buildLoftedGeometry([
    { y: 1.02, rx: 0.192, rz: 0.138, zOff: 0.003, frontMul: 1.08, rearMul: 1.08, squareness: 0.48 },
    { y: 1.078, rx: 0.19, rz: 0.136, zOff: 0.002, frontMul: 1.08, rearMul: 1.08, squareness: 0.48 },
  ], 24);
  bodyPivot.add(new THREE.Mesh(beltGeo, leatherMat));

  const buckle = new THREE.Mesh(new RoundedBoxGeometry(0.088, 0.068, 0.024, 1, 0.006), brassMat);
  buckle.position.set(0, 1.048, -0.15);
  bodyPivot.add(buckle);

  // Secondary-motion group for heavy rear utility gear pouches & whip antenna
  const beltGearAttach = new THREE.Group();
  bodyPivot.add(beltGearAttach);

  // Left rear: patrol radio unit with articulated whip antenna
  const radioPouch = new THREE.Mesh(new RoundedBoxGeometry(0.072, 0.12, 0.056, 2, 0.012), leatherMat);
  radioPouch.position.set(-0.115, 1.045, 0.148);
  radioPouch.rotation.y = -0.22;
  beltGearAttach.add(radioPouch);
  const radioSnap = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.01, 8), brassMat);
  radioSnap.rotation.x = Math.PI / 2;
  radioSnap.position.set(-0.118, 1.068, 0.178);
  beltGearAttach.add(radioSnap);

  const antennaAttach = new THREE.Group();
  antennaAttach.position.set(-0.136, 1.095, 0.152);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.008, 0.19, 8), bootMat);
  antenna.position.set(0, 0.095, 0);
  antennaAttach.add(antenna);
  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), bootMat);
  antennaTip.position.set(0, 0.19, 0);
  antennaAttach.add(antennaTip);
  beltGearAttach.add(antennaAttach);

  // Center-right rear: twin equipment & handcuff pouches with brushed metal snaps
  const cuffCase = new THREE.Mesh(new RoundedBoxGeometry(0.086, 0.082, 0.048, 2, 0.014), leatherMat);
  cuffCase.position.set(0.055, 1.048, 0.156);
  cuffCase.rotation.y = 0.12;
  beltGearAttach.add(cuffCase);
  const cuffSnap = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 8), mats.steel);
  cuffSnap.rotation.x = Math.PI / 2;
  cuffSnap.position.set(0.055, 1.052, 0.181);
  beltGearAttach.add(cuffSnap);

  const rearPouchR = new THREE.Mesh(new RoundedBoxGeometry(0.064, 0.095, 0.048, 2, 0.012), leatherMat);
  rearPouchR.position.set(0.142, 1.044, 0.132);
  rearPouchR.rotation.y = 0.42;
  beltGearAttach.add(rearPouchR);
  const rearSnapR = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.01, 8), brassMat);
  rearSnapR.rotation.x = Math.PI / 2;
  rearSnapR.position.set(0.152, 1.055, 0.156);
  beltGearAttach.add(rearSnapR);

  // Rear belt keepers
  [-0.025, 0.185].forEach((kx) => {
    const keeper = new THREE.Mesh(new RoundedBoxGeometry(0.018, 0.072, 0.024, 1, 0.004), bootMat);
    keeper.position.set(kx, 1.048, kx < 0 ? 0.15 : 0.088);
    keeper.rotation.y = kx < 0 ? -0.1 : 0.72;
    bodyPivot.add(keeper);
  });

  // Front uniform details: brass badge, tie & button placket
  const shirtV = new THREE.Mesh(new RoundedBoxGeometry(0.118, 0.215, 0.036, 2, 0.01), shirtMat);
  shirtV.position.set(0, 1.44, -0.142);
  bodyPivot.add(shirtV);
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.195, 0.024), tieMat);
  tie.position.set(0, 1.42, -0.152);
  bodyPivot.add(tie);
  const badge = new THREE.Mesh(new RoundedBoxGeometry(0.064, 0.072, 0.02, 1, 0.005), brassMat);
  badge.position.set(0.122, 1.385, -0.168);
  badge.rotation.y = 0.22;
  bodyPivot.add(badge);

  // Sculpted shoulder epaulets seated flush along curved trapezius slope with brushed brass buttons
  [-0.17, 0.17].forEach((ex) => {
    const tilt = ex < 0 ? 0.34 : -0.34;
    const ep = new THREE.Mesh(new RoundedBoxGeometry(0.118, 0.024, 0.068, 2, 0.008), navyMat);
    ep.position.set(ex, 1.496, 0.003);
    ep.rotation.z = tilt;
    bodyPivot.add(ep);
    const epTrim = new THREE.Mesh(new RoundedBoxGeometry(0.098, 0.013, 0.052, 1, 0.004), brassMat);
    epTrim.position.set(ex, 1.506, 0.003);
    epTrim.rotation.z = tilt;
    bodyPivot.add(epTrim);
    const epBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 10), brassMat);
    epBtn.position.set(ex * 0.72, 1.519, 0.003);
    epBtn.rotation.z = tilt;
    bodyPivot.add(epBtn);
  });

  // Shoulder radio speaker-mic & subtly coiled spring cord running smoothly over trap & down back
  const mic = new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.054, 0.032, 1, 0.006), bootMat);
  mic.position.set(-0.168, 1.448, -0.118);
  mic.rotation.y = -0.35;
  bodyPivot.add(mic);
  const baseCordPts: THREE.Vector3[] = [];
  const cordSpline = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.168, 1.462, -0.092),
    new THREE.Vector3(-0.178, 1.504, 0.012),
    new THREE.Vector3(-0.162, 1.402, 0.132),
    new THREE.Vector3(-0.136, 1.245, 0.158),
    new THREE.Vector3(-0.12, 1.11, 0.152),
  ]);
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const pt = cordSpline.getPoint(t);
    if (t > 0.38 && t < 0.92) {
      const coilPhase = (t - 0.38) * Math.PI * 16;
      pt.x += Math.sin(coilPhase) * 0.007;
      pt.z += Math.cos(coilPhase) * 0.0055;
    }
    baseCordPts.push(pt);
  }
  const coiledCord = new THREE.CatmullRomCurve3(baseCordPts);
  bodyPivot.add(new THREE.Mesh(new THREE.TubeGeometry(coiledCord, 34, 0.0058, 6, false), bootMat));

  // 3. ANATOMICAL NECK, SCULPTED MATURE HEAD & PEAKED PATROL CAP
  const head = new THREE.Group();
  head.position.set(0, 1.605, 0);
  bodyPivot.add(head);

  const neckGeo = buildLoftedGeometry([
    { y: -0.095, rx: 0.082, rz: 0.082, zOff: 0.01 },
    { y: -0.042, rx: 0.068, rz: 0.07, zOff: 0.003 },
    { y: 0.022, rx: 0.064, rz: 0.068, zOff: -0.002 },
  ], 16);
  head.add(new THREE.Mesh(neckGeo, skinMat));

  // Crisp light-blue shirt collar band around base of neck
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.016, 8, 20), shirtMat);
  collarRing.rotation.x = Math.PI * 0.48;
  collarRing.position.set(0, -0.056, 0.004);
  head.add(collarRing);

  const skull = new THREE.Mesh(buildInspectorHeadGeo(), skinMat);
  skull.position.y = -0.012;
  skull.castShadow = castShadow;
  head.add(skull);

  // Nose bridge & ears
  const nose = new THREE.Mesh(new RoundedBoxGeometry(0.028, 0.048, 0.04, 2, 0.01), skinMat);
  nose.position.set(0, 0.094, -0.112);
  nose.rotation.x = 0.25;
  head.add(nose);

  [-0.092, 0.092].forEach((ex, i) => {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.032, 5, 8), skinMat);
    ear.scale.set(0.65, 1.0, 0.85);
    ear.rotation.z = i === 0 ? 0.14 : -0.14;
    ear.position.set(ex, 0.102, 0.004);
    head.add(ear);
  });

  // Sculpted curved handlebar mustache (facing -Z)
  [-0.028, 0.028].forEach((mx) => {
    const mHalf = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.042, 4, 8), hairMat);
    mHalf.rotation.z = mx < 0 ? 1.24 : -1.24;
    mHalf.position.set(mx, 0.055, -0.104);
    head.add(mHalf);
  });

  // Tapered short dark-brown hair along nape & temples beneath peaked cap with layered strand depth
  const hairBack = new THREE.Mesh(
    buildLoftedGeometry([
      { y: 0.028, rx: 0.056, rz: 0.028, zOff: 0.072 }, // clean tapered nape fade
      { y: 0.058, rx: 0.078, rz: 0.048, zOff: 0.076 },
      { y: 0.098, rx: 0.098, rz: 0.068, zOff: 0.072 },
      { y: 0.148, rx: 0.104, rz: 0.08, zOff: 0.06 },
    ], 24),
    hairMat,
  );
  hairBack.castShadow = castShadow;
  head.add(hairBack);

  // Subtle sculpted rear nape hair locks so silhouette breaks softly under golden rim light
  [-0.048, -0.024, 0, 0.024, 0.048].forEach((hx, i) => {
    const lockLen = i === 2 ? 0.082 : i === 1 || i === 3 ? 0.076 : 0.064;
    const zArc = Math.cos(hx * 11) * 0.024;
    const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.0155, lockLen, 5, 8), hairMat);
    lock.scale.set(1.05, 1.0, 0.56);
    lock.position.set(hx, 0.096 + (i % 2 === 0 ? 0.004 : -0.003), 0.118 + zArc);
    lock.rotation.x = 0.22;
    lock.rotation.z = hx * -1.4;
    head.add(lock);
  });

  // Sculpted sideburns / temple hair strips wrapping forward toward ear tops
  [-0.088, 0.088].forEach((tx) => {
    const temple = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.062, 0.078, 2, 0.01), hairMat);
    temple.position.set(tx, 0.128, 0.016);
    head.add(temple);
  });

  // Classic flared peaked patrol cap (sculpted lofted crown + brushed brass piping + rear leather strap + visor)
  const capBand = new THREE.Mesh(
    buildLoftedGeometry([
      { y: 0.142, rx: 0.106, rz: 0.122, zOff: 0.006 },
      { y: 0.184, rx: 0.11, rz: 0.126, zOff: 0.006 },
    ], 24),
    bootMat,
  );
  head.add(capBand);
  const goldPiping = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.0085, 8, 28), brassMat);
  goldPiping.rotation.x = Math.PI / 2;
  goldPiping.scale.set(1.0, 1.14, 1.0);
  goldPiping.position.set(0, 0.162, 0.006);
  head.add(goldPiping);

  // Subtle rear cap band stitched seam strip
  const capRearTrim = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.026, 0.012, 1, 0.004), leatherMat);
  capRearTrim.position.set(0, 0.163, 0.13);
  head.add(capRearTrim);

  const capCrown = new THREE.Mesh(
    buildLoftedGeometry([
      { y: 0.18, rx: 0.112, rz: 0.128, zOff: 0.006 },
      { y: 0.228, rx: 0.142, rz: 0.162, zOff: 0.01, frontMul: 1.06, rearMul: 1.02 },
      { y: 0.264, rx: 0.132, rz: 0.15, zOff: 0.012 },
      { y: 0.278, rx: 0.075, rz: 0.088, zOff: 0.01 },
    ], 26),
    navyMat,
  );
  capCrown.castShadow = castShadow;
  head.add(capCrown);

  const capCrest = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.05, 0.016, 1, 0.004), brassMat);
  capCrest.position.set(0, 0.214, -0.145);
  capCrest.rotation.x = -0.22;
  head.add(capCrest);

  // Curved glossy front visor (-Z)
  const visorShape = new THREE.Shape();
  visorShape.moveTo(-0.088, 0);
  visorShape.quadraticCurveTo(0, 0.112, 0.088, 0);
  visorShape.lineTo(0.076, -0.012);
  visorShape.quadraticCurveTo(0, 0.016, -0.076, -0.012);
  visorShape.closePath();
  const visorGeo = new THREE.ExtrudeGeometry(visorShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  visorGeo.rotateX(Math.PI / 2 + 0.18);
  visorGeo.rotateZ(Math.PI); // Aim forward toward -Z!
  const visor = new THREE.Mesh(visorGeo, bootMat);
  visor.position.set(0, 0.155, -0.122);
  head.add(visor);

  // 4. ANATOMICAL TWO-JOINT ARMS (tucked rounded deltoids -> muscular sleeves -> tapered forearms -> sculpted hands)
  const makeSculptedArm = (side: -1 | 1, withBaton: boolean): TwoJointLimb => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.252, 1.415, 0.002);

    const deltoidCap = new THREE.Mesh(new THREE.SphereGeometry(0.084, 16, 12), navyMat);
    deltoidCap.scale.set(0.94, 1.06, 1.04);
    deltoidCap.position.set(side * -0.016, 0.004, 0.002);
    deltoidCap.castShadow = castShadow;
    hip.add(deltoidCap);

    const upperGeo = buildLoftedGeometry([
      { y: -0.31, rx: 0.051, rz: 0.055, zOff: 0.0 },
      { y: -0.22, rx: 0.06, rz: 0.064, zOff: 0.004 },
      { y: -0.135, rx: 0.072, rz: 0.076, zOff: 0.002, frontMul: 1.06, rearMul: 1.08 },
      { y: -0.04, rx: 0.08, rz: 0.084, zOff: 0.0, frontMul: 1.05, rearMul: 1.06 },
      { y: 0.025, rx: 0.074, rz: 0.078, zOff: 0.0 },
      { y: 0.062, rx: 0.048, rz: 0.052, zOff: 0.0 },
    ], 18);
    const upperArm = new THREE.Mesh(upperGeo, navyMat);
    upperArm.castShadow = castShadow;
    hip.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.31, 0);
    hip.add(elbow);

    const forearmGeo = buildLoftedGeometry([
      { y: -0.255, rx: 0.036, rz: 0.042 }, // jacket cuff wrist
      { y: -0.16, rx: 0.044, rz: 0.048 },
      { y: -0.065, rx: 0.054, rz: 0.056, frontMul: 1.08 },
      { y: 0.0, rx: 0.05, rz: 0.052 },
    ], 16);
    const forearm = new THREE.Mesh(forearmGeo, navyMat);
    forearm.castShadow = castShadow;
    elbow.add(forearm);

    const wristCuff = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.0085, 8, 16), brassMat);
    wristCuff.rotation.x = Math.PI / 2;
    wristCuff.position.y = -0.236;
    elbow.add(wristCuff);

    const hand = buildInspectorHand(side, skinMat, withBaton, castShadow);
    hand.position.set(0, -0.255, 0);
    elbow.add(hand);

    if (withBaton) {
      const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.017, 0.48, 10), bootMat);
      baton.position.set(side * -0.006, -0.32, -0.18);
      baton.rotation.x = Math.PI * 0.46;
      baton.castShadow = castShadow;
      elbow.add(baton);
      const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.028, 10), brassMat);
      guard.position.set(side * -0.006, -0.312, -0.055);
      guard.rotation.x = Math.PI * 0.46;
      elbow.add(guard);
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), brassMat);
      pommel.position.set(side * -0.006, -0.305, 0.05);
      elbow.add(pommel);
    }

    return { hip, joint: elbow };
  };
  const leftArm = makeSculptedArm(-1, false);
  const rightArm = makeSculptedArm(1, true);
  bodyPivot.add(leftArm.hip, rightArm.hip);

  // 5. ANATOMICAL TWO-JOINT LEGS & SCULPTED PATROL BOOTS (flush at world y = 0.00m)
  const makeSculptedLeg = (side: -1 | 1): TwoJointLimb => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.132, 0.94, 0);

    const thighGeo = buildLoftedGeometry([
      { y: -0.44, rx: 0.064, rz: 0.068, zOff: -0.004 },
      { y: -0.34, rx: 0.076, rz: 0.082, zOff: -0.004, frontMul: 1.08 },
      { y: -0.2, rx: 0.092, rz: 0.104, zOff: 0.0, frontMul: 1.12, rearMul: 1.12 },
      { y: -0.06, rx: 0.102, rz: 0.114, zOff: 0.006, frontMul: 1.04, rearMul: 1.16 },
      { y: 0.04, rx: 0.092, rz: 0.102, zOff: 0.008 },
    ], 20);
    const thigh = new THREE.Mesh(thighGeo, trouserMat);
    thigh.castShadow = castShadow;
    thigh.receiveShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    hip.add(knee);

    const patella = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), trouserMat);
    patella.scale.set(0.95, 1.0, 1.06);
    patella.position.set(0, -0.005, -0.012);
    knee.add(patella);

    const shinGeo = buildLoftedGeometry([
      { y: -0.38, rx: 0.048, rz: 0.056, zOff: 0.004, rearMul: 1.12 },
      { y: -0.29, rx: 0.054, rz: 0.062, zOff: 0.006, rearMul: 1.16 },
      { y: -0.18, rx: 0.068, rz: 0.08, zOff: 0.016, frontMul: 0.92, rearMul: 1.32 },
      { y: -0.09, rx: 0.07, rz: 0.078, zOff: 0.012, frontMul: 0.94, rearMul: 1.2 },
      { y: 0.0, rx: 0.064, rz: 0.066, zOff: -0.004 },
    ], 20);
    const shin = new THREE.Mesh(shinGeo, trouserMat);
    shin.castShadow = castShadow;
    shin.receiveShadow = true;
    knee.add(shin);

    const boot = buildPatrolBoot(bootMat, soleMat, castShadow);
    boot.position.set(0, -0.5, 0.005);
    knee.add(boot);

    return { hip, joint: knee };
  };
  const leftLeg = makeSculptedLeg(-1);
  const rightLeg = makeSculptedLeg(1);
  bodyPivot.add(leftLeg.hip, rightLeg.hip);

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadowDisc,
    antennaAttach,
    beltGearAttach,
  };
}
