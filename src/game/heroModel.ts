import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createJetpackFlames } from './jetpackFlame';
import { createMagnetFieldAura } from './magnetAura';
import type { RunnerRig, SharedMaterials, TwoJointLimb } from './models';

interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  zOff?: number;
  xOff?: number;
  /** Asymmetric front (-Z) vs rear (+Z) fullness multiplier for realistic anatomy. */
  frontMul?: number;
  rearMul?: number;
  /** Flattens left/right corners slightly for squareness (e.g. chest/pelvis vs round limbs). */
  squareness?: number;
}

/**
 * Generates a smooth, closed organic lofted BufferGeometry from anatomical cross-section rings.
 * Produces natural human curves (clavicles, pecs, waist taper, calf bulge, deltoid-to-wrist taper)
 * with smooth vertex normals — zero boxy/capsule snowman joints.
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
        // Superellipse blend for natural anatomical planes (chest, ribcage, pelvis)
        const p = 1 - sq * 0.35;
        cx = Math.sign(cx) * Math.pow(Math.abs(cx), p);
        cz = Math.sign(cz) * Math.pow(Math.abs(cz), p);
      }

      // Apply anterior (-Z) vs posterior (+Z) fullness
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

  // Cap bottom & top cleanly so no open backfaces ever appear under dynamic angles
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

/** Sculpted anatomical human head (elongated cranium, brow ridge, cheekbones, jawline, chin). */
function buildSculptedHeadGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.0, rx: 0.048, rz: 0.056, zOff: -0.014, frontMul: 1.05, rearMul: 0.85 }, // chin / submental base
    { y: 0.028, rx: 0.068, rz: 0.078, zOff: -0.018, frontMul: 1.12, rearMul: 0.88, squareness: 0.35 }, // sharp jawline
    { y: 0.068, rx: 0.08, rz: 0.092, zOff: -0.01, frontMul: 1.04, rearMul: 0.96, squareness: 0.25 }, // cheeks / zygoma
    { y: 0.115, rx: 0.084, rz: 0.1, zOff: 0.002, frontMul: 1.0, rearMul: 1.08 }, // temples / mid-cranium
    { y: 0.16, rx: 0.086, rz: 0.106, zOff: 0.008, frontMul: 0.98, rearMul: 1.14 }, // occipital curve
    { y: 0.2, rx: 0.074, rz: 0.094, zOff: 0.008, frontMul: 0.94, rearMul: 1.08 }, // upper skull
    { y: 0.228, rx: 0.044, rz: 0.056, zOff: 0.006 }, // crown dome
    { y: 0.238, rx: 0.012, rz: 0.014, zOff: 0.006 }, // vertex cap
  ];
  return buildLoftedGeometry(rings, 24);
}

/** Sculpted anatomical hand: beveled palm, angled opposable thumb, curled athletic 4-finger silhouette. */
function buildHandGroup(side: -1 | 1, skinMat: THREE.Material, castShadow: boolean): THREE.Group {
  const hand = new THREE.Group();

  const palm = new THREE.Mesh(
    new RoundedBoxGeometry(0.036, 0.086, 0.072, 2, 0.014),
    skinMat,
  );
  palm.position.set(0, -0.042, -0.004);
  palm.castShadow = castShadow;
  hand.add(palm);

  // Curled athletic fingers (4 tapered finger segments grouped with subtle natural stagger)
  const fingerLen = [0.056, 0.064, 0.06, 0.046];
  const fingerZ = [-0.026, -0.009, 0.009, 0.025];
  fingerLen.forEach((len, idx) => {
    const fBase = new THREE.Group();
    fBase.position.set(side * -0.004, -0.078, fingerZ[idx]);
    fBase.rotation.z = side * 0.28; // Slight natural curl inward toward palm
    const f1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, len * 0.55, 4, 8), skinMat);
    f1.position.y = -len * 0.35;
    fBase.add(f1);
    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, len * 0.4, 4, 8), skinMat);
    tip.position.set(side * -0.008, -len * 0.72, 0);
    tip.rotation.z = side * 0.42;
    fBase.add(tip);
    hand.add(fBase);
  });

  // Angled opposable thumb on anterior (-Z) side
  const thumb = new THREE.Group();
  thumb.position.set(side * -0.008, -0.044, -0.038);
  thumb.rotation.x = -0.45;
  thumb.rotation.z = side * 0.22;
  const thMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.042, 4, 8), skinMat);
  thMesh.position.y = -0.025;
  thumb.add(thMesh);
  hand.add(thumb);

  return hand;
}

/** Realistic multi-part athletic running sneaker with Boost midsole, vulcanized tread outsole, heel cage, air-pod & laces. */
function buildSculptedSneaker(
  mats: SharedMaterials,
  soleAccentMat: THREE.Material,
  castShadow: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const laceWhiteMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f6f9, roughness: 0.65, metalness: 0.0 });

  // Side profile shape drawn in XY where X = -Z (forward), then rotated to align with -Z runner direction
  const upperShape = new THREE.Shape();
  upperShape.moveTo(-0.088, 0.032); // heel back bottom
  upperShape.quadraticCurveTo(-0.096, 0.092, -0.056, 0.108); // Achilles heel counter
  upperShape.quadraticCurveTo(-0.012, 0.074, 0.022, 0.112); // collar dip -> padded tongue crest
  upperShape.quadraticCurveTo(0.08, 0.072, 0.148, 0.044); // sloped instep & vamp
  upperShape.quadraticCurveTo(0.184, 0.032, 0.178, 0.018); // tapered toe cap rocker
  upperShape.lineTo(-0.088, 0.018);
  upperShape.closePath();

  const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
    depth: 0.088,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 16,
  });
  upperGeo.translate(0, 0, -0.044);
  upperGeo.rotateY(Math.PI / 2); // Align +X forward -> -Z forward!
  const upper = new THREE.Mesh(upperGeo, mats.heroSneaker);
  upper.castShadow = castShadow;
  g.add(upper);

  // Textured white Boost-foam midsole wedge with arched heel flare
  const midsoleShape = new THREE.Shape();
  midsoleShape.moveTo(-0.102, 0.008);
  midsoleShape.lineTo(0.152, 0.008);
  midsoleShape.quadraticCurveTo(0.188, 0.014, 0.188, 0.03);
  midsoleShape.lineTo(0.172, 0.035);
  midsoleShape.quadraticCurveTo(0.04, 0.028, -0.102, 0.046);
  midsoleShape.closePath();
  const midsoleGeo = new THREE.ExtrudeGeometry(midsoleShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.013,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 14,
  });
  midsoleGeo.translate(0, 0, -0.05);
  midsoleGeo.rotateY(Math.PI / 2);
  const midsole = new THREE.Mesh(midsoleGeo, mats.sneakerMidsole);
  g.add(midsole);

  // Dark vulcanized rubber lugged traction outsole + upturned toe bumper
  const outsoleShape = new THREE.Shape();
  outsoleShape.moveTo(-0.104, -0.002);
  outsoleShape.lineTo(0.152, -0.002);
  outsoleShape.quadraticCurveTo(0.194, 0.004, 0.194, 0.025);
  outsoleShape.lineTo(0.182, 0.027);
  outsoleShape.quadraticCurveTo(0.168, 0.01, 0.146, 0.01);
  outsoleShape.lineTo(-0.104, 0.01);
  outsoleShape.closePath();
  const outsoleGeo = new THREE.ExtrudeGeometry(outsoleShape, {
    depth: 0.104,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  outsoleGeo.translate(0, 0, -0.052);
  outsoleGeo.rotateY(Math.PI / 2);
  const outsole = new THREE.Mesh(outsoleGeo, mats.sneakerOutsole);
  g.add(outsole);

  // Visible heel air-cushion window pod recessed in midsole
  const airPod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.132, 12), soleAccentMat);
  airPod.rotation.z = Math.PI / 2;
  airPod.position.set(0, 0.024, 0.064);
  g.add(airPod);

  // Molded crimson TPU heel counter stabilizer cage
  const heelClip = new THREE.Mesh(
    new RoundedBoxGeometry(0.122, 0.036, 0.072, 2, 0.008),
    soleAccentMat,
  );
  heelClip.position.set(0, 0.052, 0.06);
  g.add(heelClip);

  // Padded rolled ankle collar torus
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.011, 8, 16), laceWhiteMat);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(0.95, 1.24, 1.0);
  collar.position.set(0, 0.098, 0.026);
  g.add(collar);

  // Crisp crimson athletic speed stripe on both outer flanks
  [-0.063, 0.063].forEach((sx) => {
    const stripe = new THREE.Mesh(new RoundedBoxGeometry(0.009, 0.018, 0.115, 2, 0.004), soleAccentMat);
    stripe.position.set(sx, 0.058, -0.025);
    stripe.rotation.x = 0.28;
    g.add(stripe);
  });

  // 3 tubular white cross-laces & gleaming brass eyelets along the instep
  for (let l = 0; l < 3; l++) {
    const lz = -0.022 - l * 0.026;
    const ly = 0.092 - l * 0.018;
    const lace = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.094, 8), laceWhiteMat);
    lace.rotation.z = Math.PI / 2;
    lace.position.set(0, ly, lz);
    g.add(lace);
    [-0.046, 0.046].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.01, 8), mats.powerupMultiplierGold);
      eye.rotation.z = Math.PI / 2;
      eye.position.set(ex, ly, lz);
      g.add(eye);
    });
  }

  // Woven heel pull-tab loop clearly visible from trailing chase camera
  const pullTab = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.04, 0.014, 2, 0.005), soleAccentMat);
  pullTab.position.set(0, 0.106, 0.088);
  pullTab.rotation.x = 0.28;
  g.add(pullTab);

  return g;
}

/**
 * Anatomically proportioned sculpted athletic runner rig (pure clay/solid matte shading — zero textures).
 * Total height ~1.84m (7.6-head athletic ratio), facing -Z away from camera.
 */
export function buildSculptedRunnerRig(
  mats: SharedMaterials,
  castShadow: boolean,
): RunnerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Photorealistic PBR skin, fabric, denim, ripstop canvas, twill, leather, webbing & sneaker mesh textures
  const skinMat = mats.heroSkin;
  const hoodieMat = mats.heroHoodie;
  const hoodieTrimMat = mats.heroKnit;
  const jeansMat = mats.heroDenim;
  const capMat = mats.heroCap;
  const packMat = mats.heroBackpack;
  const strapMat = mats.heroStrap;
  const leatherMat = mats.heroLeather;
  const soleMat = new THREE.MeshPhysicalMaterial({ color: 0xc23a32, roughness: 0.44, metalness: 0.04, clearcoat: 0.26, envMapIntensity: 0.4 });
  const hairMat = mats.heroHair;
  const stitchMat = new THREE.MeshStandardMaterial({ color: 0xd9a15b, roughness: 0.78, metalness: 0.05 });
  const reflectiveMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0x94a3b8,
    emissiveIntensity: 0.22,
    roughness: 0.24,
    metalness: 0.78,
    envMapIntensity: 0.9,
  });
  const phoneMat = new THREE.MeshPhysicalMaterial({ color: 0x1a2230, roughness: 0.24, metalness: 0.48, clearcoat: 0.78 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.5,
    roughness: 0.22,
  });

  // Soft ground contact shadow disc
  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.56, 22), mats.shadowDisc);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  // 1. SCULPTED ANATOMICAL PELVIS / GLUTES / HIPS (y = 0.84 -> 1.02)
  const pelvisGeo = buildLoftedGeometry([
    { y: 0.83, rx: 0.145, rz: 0.1, zOff: 0.008, frontMul: 0.88, rearMul: 1.18, squareness: 0.35 },
    { y: 0.9, rx: 0.168, rz: 0.118, zOff: 0.014, frontMul: 0.92, rearMul: 1.24, squareness: 0.42 }, // gluteal fullness
    { y: 0.97, rx: 0.16, rz: 0.11, zOff: 0.004, frontMul: 0.96, rearMul: 1.08, squareness: 0.45 }, // iliac crest
    { y: 1.03, rx: 0.148, rz: 0.104, zOff: 0.0, frontMul: 1.0, rearMul: 1.0, squareness: 0.42 }, // waist root
  ], 24);
  const pelvis = new THREE.Mesh(pelvisGeo, jeansMat);
  pelvis.castShadow = castShadow;
  pelvis.receiveShadow = true;
  bodyPivot.add(pelvis);

  // Subtle belt line around iliac waist + belt loops + rear leather brand-free patch
  const beltGeo = buildLoftedGeometry([
    { y: 0.965, rx: 0.164, rz: 0.115, zOff: 0.004, squareness: 0.45 },
    { y: 0.995, rx: 0.162, rz: 0.113, zOff: 0.002, squareness: 0.45 },
  ], 22);
  bodyPivot.add(new THREE.Mesh(beltGeo, strapMat));

  // Jeans back pockets with warm contrast topstitching (clearly readable from gameplay camera!)
  [-0.072, 0.072].forEach((px) => {
    const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.088, 0.094, 0.018, 2, 0.006), jeansMat);
    pocket.position.set(px, 0.9, 0.141);
    pocket.rotation.x = -0.14;
    pocket.rotation.y = px < 0 ? -0.18 : 0.18;
    bodyPivot.add(pocket);

    const pStitch = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.008, 0.008), stitchMat);
    pStitch.position.set(px, 0.935, 0.149);
    pStitch.rotation.y = px < 0 ? -0.18 : 0.18;
    bodyPivot.add(pStitch);

    const vStitch = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.006, 0.006), stitchMat);
    vStitch.position.set(px, 0.892, 0.15);
    vStitch.rotation.z = px < 0 ? 0.18 : -0.18;
    vStitch.rotation.y = px < 0 ? -0.18 : 0.18;
    bodyPivot.add(vStitch);
  });

  // Waist belt loops + aged leather back waistband patch
  [-0.125, -0.052, 0.052, 0.125].forEach((lx) => {
    const loop = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.042, 0.018), strapMat);
    loop.position.set(lx, 0.98, 0.118 - Math.abs(lx) * 0.12);
    loop.rotation.y = lx * -1.4;
    bodyPivot.add(loop);
  });
  const backPatch = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.032, 0.012, 1, 0.003), leatherMat);
  backPatch.position.set(0.088, 0.982, 0.112);
  backPatch.rotation.y = 0.28;
  bodyPivot.add(backPatch);

  // 2. SCULPTED ATHLETIC TORSO / HOODIE (broad V-taper shoulders, ribcage, lean waist, ribbed hem)
  const torsoGeo = buildLoftedGeometry([
    { y: 0.98, rx: 0.152, rz: 0.108, zOff: 0.002, frontMul: 0.98, rearMul: 1.02, squareness: 0.42 }, // ribbed hem
    { y: 1.07, rx: 0.146, rz: 0.104, zOff: 0.004, frontMul: 0.96, rearMul: 1.04, squareness: 0.36 }, // lean tapered waist
    { y: 1.18, rx: 0.172, rz: 0.118, zOff: -0.004, frontMul: 1.08, rearMul: 1.06, squareness: 0.40 }, // lower lats / ribcage
    { y: 1.31, rx: 0.208, rz: 0.132, zOff: -0.008, frontMul: 1.12, rearMul: 1.10, squareness: 0.48 }, // pectoral / scapulae flare
    { y: 1.41, rx: 0.226, rz: 0.126, zOff: -0.002, frontMul: 1.04, rearMul: 1.06, squareness: 0.48 }, // natural athletic clavicles
    { y: 1.465, rx: 0.168, rz: 0.102, zOff: 0.002, frontMul: 0.98, rearMul: 1.04, squareness: 0.30 }, // natural trapezius slope
    { y: 1.505, rx: 0.072, rz: 0.072, zOff: 0.004 }, // neck collar socket
  ], 26);
  const torso = new THREE.Mesh(torsoGeo, hoodieMat);
  torso.castShadow = castShadow;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Subtle ribbed waist hem cuff & athletic chest color-block seam
  const hemGeo = buildLoftedGeometry([
    { y: 0.975, rx: 0.154, rz: 0.111, zOff: 0.002, squareness: 0.44 },
    { y: 1.02, rx: 0.152, rz: 0.109, zOff: 0.003, squareness: 0.42 },
  ], 22);
  bodyPivot.add(new THREE.Mesh(hemGeo, hoodieTrimMat));

  const chestBandGeo = buildLoftedGeometry([
    { y: 1.24, rx: 0.200, rz: 0.130, zOff: -0.006, frontMul: 1.10, rearMul: 1.08, squareness: 0.46 },
    { y: 1.30, rx: 0.214, rz: 0.135, zOff: -0.008, frontMul: 1.12, rearMul: 1.10, squareness: 0.50 },
  ], 24);
  bodyPivot.add(new THREE.Mesh(chestBandGeo, hoodieTrimMat));

  // Sculpted draped hood cowl wrapping trapezius & resting cleanly on upper back (secondary bounce group)
  const hoodAttach = new THREE.Group();
  hoodAttach.position.set(0, 1.485, 0.014);
  bodyPivot.add(hoodAttach);

  const hoodCollar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.036, 12, 22), hoodieMat);
  hoodCollar.rotation.x = Math.PI * 0.44;
  hoodAttach.add(hoodCollar);

  const hoodFold = new THREE.Mesh(
    buildLoftedGeometry([
      { y: -0.115, rx: 0.075, rz: 0.034, zOff: 0.118 },
      { y: -0.065, rx: 0.128, rz: 0.056, zOff: 0.104 },
      { y: -0.01, rx: 0.118, rz: 0.048, zOff: 0.081 },
    ], 18),
    hoodieMat,
  );
  hoodFold.castShadow = castShadow;
  hoodAttach.add(hoodFold);

  // Subtle hood edge seam piping & drawstring aglets on front collar
  [-0.046, 0.046].forEach((dx) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.115, 6), hoodieTrimMat);
    cord.position.set(dx, -0.065, -0.115);
    cord.rotation.x = -0.14;
    hoodAttach.add(cord);
    const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.006, 0.022, 6), mats.steel);
    aglet.position.set(dx, -0.124, -0.122);
    hoodAttach.add(aglet);
  });

  // Slim vertical spine-hugger athletic backpack (secondary bounce/sway group)
  const backpackAttach = new THREE.Group();
  backpackAttach.position.set(0, 1.24, 0.16);
  bodyPivot.add(backpackAttach);

  const packGeo = buildLoftedGeometry([
    { y: -0.16, rx: 0.118, rz: 0.062, zOff: 0.008, squareness: 0.6 },
    { y: -0.05, rx: 0.132, rz: 0.082, zOff: 0.024, squareness: 0.65 },
    { y: 0.09, rx: 0.128, rz: 0.078, zOff: 0.018, squareness: 0.65 },
    { y: 0.18, rx: 0.106, rz: 0.058, zOff: -0.002, squareness: 0.55 },
  ], 20);
  const pack = new THREE.Mesh(packGeo, packMat);
  pack.castShadow = castShadow;
  backpackAttach.add(pack);

  const packPocket = new THREE.Mesh(
    new RoundedBoxGeometry(0.188, 0.132, 0.044, 3, 0.02),
    hoodieTrimMat,
  );
  packPocket.position.set(0, -0.092, 0.092);
  backpackAttach.add(packPocket);

  // Reflective safety strip + metallic zipper track on backpack pocket
  const reflectStrip = new THREE.Mesh(new THREE.BoxGeometry(0.164, 0.016, 0.008), reflectiveMat);
  reflectStrip.position.set(0, -0.126, 0.115);
  backpackAttach.add(reflectStrip);

  const zipTrack = new THREE.Mesh(new THREE.BoxGeometry(0.166, 0.01, 0.009), mats.darkSteel);
  zipTrack.position.set(0, -0.046, 0.114);
  backpackAttach.add(zipTrack);
  [-0.032, 0.032].forEach((zx) => {
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.024, 0.01), mats.steel);
    pull.position.set(zx, -0.055, 0.119);
    backpackAttach.add(pull);
  });

  // Top woven grab handle loop visible behind the neck/hood
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.042, 0.175, -0.012),
    new THREE.Vector3(-0.032, 0.228, 0.008),
    new THREE.Vector3(0.032, 0.228, 0.008),
    new THREE.Vector3(0.042, 0.175, -0.012),
  ]);
  backpackAttach.add(new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 12, 0.0095, 6, false), strapMat));

  const packFlap = new THREE.Mesh(
    new RoundedBoxGeometry(0.214, 0.062, 0.068, 3, 0.024),
    packMat,
  );
  packFlap.position.set(0, 0.115, 0.058);
  packFlap.rotation.x = 0.22;
  backpackAttach.add(packFlap);

  [-0.072, 0.072].forEach((lx) => {
    const tStrap = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.175, 0.016), leatherMat);
    tStrap.position.set(lx, 0.03, 0.102);
    backpackAttach.add(tStrap);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.02), mats.gold);
    buckle.position.set(lx, -0.02, 0.109);
    backpackAttach.add(buckle);
  });

  // Low-profile side bottle pouches
  [-0.138, 0.138].forEach((bx) => {
    const pouch = new THREE.Mesh(new RoundedBoxGeometry(0.034, 0.12, 0.084, 2, 0.014), strapMat);
    pouch.position.set(bx, -0.09, 0.02);
    backpackAttach.add(pouch);
  });

  // Contoured S-curved shoulder straps wrapping naturally across broad clavicles & pectorals
  [-0.124, 0.124].forEach((sx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.9, 1.38, 0.152),
      new THREE.Vector3(sx * 1.16, 1.472, 0.02),
      new THREE.Vector3(sx * 1.14, 1.36, -0.146),
      new THREE.Vector3(sx * 1.04, 1.14, -0.134),
      new THREE.Vector3(sx * 1.2, 1.08, 0.0),
      new THREE.Vector3(sx * 1.02, 1.09, 0.14),
    ]);
    const strap = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.0155, 6, false), strapMat);
    bodyPivot.add(strap);
  });

  // Sternum chest buckle connecting shoulder straps on front (-Z)
  const chestStrap = new THREE.Mesh(new THREE.BoxGeometry(0.265, 0.024, 0.018), strapMat);
  chestStrap.position.set(0, 1.3, -0.15);
  bodyPivot.add(chestStrap);

  // 3. ANATOMICAL NECK & SCULPTED HEAD (y = 1.48 -> 1.80)
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0);
  bodyPivot.add(head);

  const neckGeo = buildLoftedGeometry([
    { y: -0.09, rx: 0.068, rz: 0.068, zOff: 0.008 }, // clavicle base
    { y: -0.04, rx: 0.056, rz: 0.058, zOff: 0.002 }, // sternocleidomastoid taper
    { y: 0.02, rx: 0.052, rz: 0.056, zOff: -0.004 }, // throat/occipital junction
  ], 16);
  head.add(new THREE.Mesh(neckGeo, skinMat));

  const skull = new THREE.Mesh(buildSculptedHeadGeo(), skinMat);
  skull.position.y = -0.01;
  skull.castShadow = castShadow;
  head.add(skull);

  // Sculpted nose bridge (facing -Z)
  const nose = new THREE.Mesh(new RoundedBoxGeometry(0.024, 0.044, 0.036, 2, 0.009), skinMat);
  nose.position.set(0, 0.088, -0.102);
  nose.rotation.x = 0.28;
  head.add(nose);

  // Subtle sculpted ears aligned anatomically behind cheekbones
  [-0.082, 0.082].forEach((ex, i) => {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.03, 5, 8), skinMat);
    ear.scale.set(0.65, 1.0, 0.85);
    ear.rotation.z = i === 0 ? 0.14 : -0.14;
    ear.position.set(ex, 0.095, 0.004);
    head.add(ear);
  });

  // Layered sculpted hair volume at nape & temples under backwards cap
  const hairBack = new THREE.Mesh(
    buildLoftedGeometry([
      { y: 0.038, rx: 0.058, rz: 0.034, zOff: 0.072 }, // tapered nape fade
      { y: 0.088, rx: 0.086, rz: 0.056, zOff: 0.068 }, // rear volume
      { y: 0.146, rx: 0.092, rz: 0.072, zOff: 0.058 }, // tucked cleanly under cap rim
    ], 20),
    hairMat,
  );
  head.add(hairBack);

  [-0.074, 0.074].forEach((tx) => {
    const temple = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.055, 0.072, 2, 0.01), hairMat);
    temple.position.set(tx, 0.125, 0.02);
    head.add(temple);
  });

  // Backwards baseball cap sized to cleanly envelope full occipital skull & crown
  const capGeo = new THREE.SphereGeometry(0.108, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  capGeo.scale(0.94, 1.06, 1.18);
  const capCrown = new THREE.Mesh(capGeo, capMat);
  capCrown.position.set(0, 0.140, 0.014);
  capCrown.castShadow = castShadow;
  head.add(capCrown);

  // Subtle top button on cap crown
  const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), capMat);
  capButton.scale.set(1, 0.65, 1);
  capButton.position.set(0, 0.256, 0.014);
  head.add(capButton);

  // Low-profile sweatband rim hugging hairline/nape transition
  const capRim = new THREE.Mesh(new THREE.TorusGeometry(0.101, 0.008, 8, 28), capMat);
  capRim.rotation.x = Math.PI / 2;
  capRim.scale.set(1.0, 1.24, 1.0);
  capRim.position.set(0, 0.132, 0.014);
  head.add(capRim);

  // Curved backwards brim (ExtrudeGeometry arch!) attached flush to rear cap rim
  const brimShape = new THREE.Shape();
  brimShape.moveTo(-0.074, 0);
  brimShape.quadraticCurveTo(0, 0.104, 0.074, 0);
  brimShape.lineTo(0.066, -0.012);
  brimShape.quadraticCurveTo(0, 0.012, -0.066, -0.012);
  brimShape.closePath();
  const brimGeo = new THREE.ExtrudeGeometry(brimShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  brimGeo.rotateX(Math.PI / 2 + 0.12);
  const brim = new THREE.Mesh(brimGeo, capMat);
  brim.position.set(0, 0.138, 0.122);
  brim.castShadow = castShadow;
  head.add(brim);

  // Sleek contoured over-ear studio headphones resting cleanly over cap dome
  const hpCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.104, 0.102, 0.006),
    new THREE.Vector3(-0.108, 0.205, 0.010),
    new THREE.Vector3(0, 0.270, 0.014),
    new THREE.Vector3(0.108, 0.205, 0.010),
    new THREE.Vector3(0.104, 0.102, 0.006),
  ]);
  head.add(new THREE.Mesh(new THREE.TubeGeometry(hpCurve, 22, 0.0125, 8, false), phoneMat));

  [-0.104, 0.104].forEach((hx) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.032, 16), phoneMat);
    cup.scale.set(1.0, 1.0, 1.24);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(hx, 0.098, 0.006);
    head.add(cup);
    const pad = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.009, 8, 18), leatherMat);
    pad.scale.set(1.0, 1.22, 1.0);
    pad.rotation.y = Math.PI / 2;
    pad.position.set(hx + (hx < 0 ? 0.015 : -0.015), 0.098, 0.006);
    head.add(pad);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0045, 8, 16), mats.gold);
    ring.scale.set(1.0, 1.24, 1.0);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(hx + (hx < 0 ? -0.016 : 0.016), 0.098, 0.006);
    head.add(ring);
  });

  // 4. ANATOMICAL TWO-JOINT ARMS (wide glenohumeral shoulder -> deltoid ball -> biceps/triceps -> forearm -> sculpted hand)
  const makeSculptedArm = (side: -1 | 1): TwoJointLimb => {
    const hip = new THREE.Group();
    // Set cleanly outside the ribcage/clavicles with natural athletic width
    hip.position.set(side * 0.252, 1.404, 0);

    // Continuous spherical deltoid cap so shoulder joint stays seamless at any arm swing angle
    const deltoidCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), hoodieMat);
    deltoidCap.scale.set(1.0, 0.94, 1.02);
    deltoidCap.position.set(side * -0.01, 0.002, 0);
    deltoidCap.castShadow = castShadow;
    hip.add(deltoidCap);

    // Sculpted deltoid/upper-arm sleeve (y = 0 -> -0.30)
    const upperGeo = buildLoftedGeometry([
      { y: -0.3, rx: 0.045, rz: 0.048, zOff: 0.0 }, // elbow cuff
      { y: -0.22, rx: 0.053, rz: 0.057, zOff: 0.004 }, // lower sleeve fold
      { y: -0.135, rx: 0.062, rz: 0.066, zOff: 0.002, frontMul: 1.08, rearMul: 1.08 }, // biceps / triceps belly
      { y: -0.04, rx: 0.074, rz: 0.076, zOff: 0.0, frontMul: 1.06, rearMul: 1.06 }, // full lateral deltoid
      { y: 0.015, rx: 0.070, rz: 0.072, zOff: 0.0 }, // shoulder blend
      { y: 0.052, rx: 0.048, rz: 0.052, zOff: 0.0 }, // acromion taper
    ], 18);
    const upperArm = new THREE.Mesh(upperGeo, hoodieMat);
    upperArm.castShadow = castShadow;
    hip.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.3, 0);
    hip.add(elbow);

    // Rolled sleeve cuff at elbow
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 16), hoodieTrimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.008;
    elbow.add(cuff);

    // Tapered athletic forearm (full brachioradialis -> lean oval wrist, y = 0 -> -0.25)
    const forearmGeo = buildLoftedGeometry([
      { y: -0.245, rx: 0.025, rz: 0.032 }, // anatomical oval wrist
      { y: -0.16, rx: 0.033, rz: 0.038 }, // mid-forearm
      { y: -0.065, rx: 0.044, rz: 0.046, frontMul: 1.08 }, // brachioradialis bulge
      { y: 0.0, rx: 0.04, rz: 0.042 }, // elbow joint root
    ], 16);
    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    forearm.castShadow = castShadow;
    elbow.add(forearm);

    // Athletic wristband
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.029, 0.032, 12), soleMat);
    band.position.y = -0.21;
    elbow.add(band);

    // Sculpted anatomical hand with thumb + curled fingers
    const hand = buildHandGroup(side, skinMat, castShadow);
    hand.position.set(0, -0.245, 0);
    elbow.add(hand);

    return { hip, joint: elbow };
  };
  const leftArm = makeSculptedArm(-1);
  const rightArm = makeSculptedArm(1);
  bodyPivot.add(leftArm.hip, rightArm.hip);

  // 5. ANATOMICAL TWO-JOINT LEGS (hip/quad/hamstring -> knee -> gastrocnemius calf -> Achilles/ankle -> sculpted sneaker!)
  const makeSculptedLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.112, 0.94, 0);

    // Sculpted athletic thigh (y = 0 -> -0.44)
    const thighGeo = buildLoftedGeometry([
      { y: -0.44, rx: 0.056, rz: 0.058, zOff: -0.004 }, // knee joint
      { y: -0.34, rx: 0.066, rz: 0.072, zOff: -0.004, frontMul: 1.1 }, // teardrop vastus quad
      { y: -0.2, rx: 0.08, rz: 0.092, zOff: 0.0, frontMul: 1.12, rearMul: 1.12 }, // mid quad + hamstring curve
      { y: -0.06, rx: 0.088, rz: 0.1, zOff: 0.006, frontMul: 1.04, rearMul: 1.16 }, // upper thigh / glute fold
      { y: 0.04, rx: 0.08, rz: 0.09, zOff: 0.008 }, // hip socket blend
    ], 20);
    const thigh = new THREE.Mesh(thighGeo, jeansMat);
    thigh.castShadow = castShadow;
    thigh.receiveShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    hip.add(knee);

    // Subtle patella knee cap contour
    const patella = new THREE.Mesh(new THREE.SphereGeometry(0.054, 12, 10), jeansMat);
    patella.scale.set(0.95, 1.0, 1.06);
    patella.position.set(0, -0.005, -0.012);
    knee.add(patella);

    // Sculpted lower leg with unmistakable gastrocnemius calf muscle bulge & narrow Achilles ankle (y = 0 -> -0.40)
    const shinGeo = buildLoftedGeometry([
      { y: -0.39, rx: 0.036, rz: 0.045, zOff: 0.004, rearMul: 1.15 }, // sleek ankle / Achilles
      { y: -0.31, rx: 0.042, rz: 0.05, zOff: 0.006, rearMul: 1.18 }, // tapered lower calf
      { y: -0.19, rx: 0.058, rz: 0.072, zOff: 0.016, frontMul: 0.9, rearMul: 1.38 }, // strong calf bulge!
      { y: -0.09, rx: 0.06, rz: 0.07, zOff: 0.012, frontMul: 0.92, rearMul: 1.24 }, // upper calf
      { y: 0.0, rx: 0.055, rz: 0.056, zOff: -0.004 }, // knee junction
    ], 20);
    const shin = new THREE.Mesh(shinGeo, jeansMat);
    shin.castShadow = castShadow;
    shin.receiveShadow = true;
    knee.add(shin);

    // Clean rolled denim ankle cuff above sneaker collar
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.011, 8, 16), hoodieTrimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.375, 0.004);
    knee.add(cuff);

    // Sculpted realistic running sneaker resting flush at y = -0.50 -> world y = 0.00m
    const sneaker = buildSculptedSneaker(mats, soleMat, castShadow);
    sneaker.position.set(0, -0.5, 0.005);
    knee.add(sneaker);

    // Winged Super-Sneakers boost kit (pearl-white feathered wings + glowing cyan sole booster rim)
    const glow = new THREE.Group();
    const boostRim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 22), glowMat);
    boostRim.rotation.x = Math.PI / 2;
    boostRim.scale.set(0.75, 1.48, 1.0);
    boostRim.position.set(0, -0.49, -0.028);
    glow.add(boostRim);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(0.08, 0.04, 0.15, 0.12);
    wingShape.quadraticCurveTo(0.11, 0.07, 0.09, 0.05);
    wingShape.quadraticCurveTo(0.12, 0.03, 0.14, 0.01);
    wingShape.quadraticCurveTo(0.09, -0.01, 0.06, -0.02);
    wingShape.quadraticCurveTo(0.09, -0.04, 0.1, -0.06);
    wingShape.quadraticCurveTo(0.04, -0.05, 0, -0.03);
    wingShape.closePath();
    const wGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    wGeo.rotateY(-Math.PI / 2);
    [-1, 1].forEach((ws) => {
      const wing = new THREE.Mesh(wGeo, mats.powerupSneakerWing);
      wing.position.set(ws * 0.062, -0.42, 0.045);
      wing.rotation.y = ws * 0.46;
      wing.rotation.x = 0.14;
      glow.add(wing);
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 10), mats.powerupMultiplierGold);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(ws * 0.064, -0.42, 0.045);
      glow.add(hinge);
    });
    const boostPod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.142, 12), glowMat);
    boostPod.rotation.z = Math.PI / 2;
    boostPod.position.set(0, -0.475, 0.064);
    glow.add(boostPod);
    glow.visible = false;
    knee.add(glow);

    return { limb: { hip, joint: knee }, glow };
  };
  const ll = makeSculptedLeg(-1);
  const rl = makeSculptedLeg(1);
  bodyPivot.add(ll.limb.hip, rl.limb.hip);

  // Classic realistic rocket-belt jetpack fitted cleanly behind contoured backpack
  const jetpackAttach = new THREE.Group();
  jetpackAttach.position.set(0, 1.22, 0.31);
  jetpackAttach.visible = false;
  const heroTankProfile = [
    new THREE.Vector2(0.001, 0.24),
    new THREE.Vector2(0.044, 0.228),
    new THREE.Vector2(0.074, 0.185),
    new THREE.Vector2(0.082, 0.125),
    new THREE.Vector2(0.082, -0.135),
    new THREE.Vector2(0.07, -0.185),
    new THREE.Vector2(0.044, -0.205),
  ];
  const heroTankGeo = new THREE.LatheGeometry(heroTankProfile, 20);
  const heroBellProfile = [
    new THREE.Vector2(0.042, 0.0),
    new THREE.Vector2(0.036, -0.032),
    new THREE.Vector2(0.062, -0.098),
    new THREE.Vector2(0.08, -0.14),
    new THREE.Vector2(0.068, -0.14),
    new THREE.Vector2(0.032, -0.032),
  ];
  const heroBellGeo = new THREE.LatheGeometry(heroBellProfile, 18);
  const jetpackFlames = createJetpackFlames();
  const heroCopperMat = new THREE.MeshPhysicalMaterial({ color: 0xd97736, metalness: 0.9, roughness: 0.28 });

  [-0.12, 0.12].forEach((ox) => {
    const side = Math.sign(ox);
    const tank = new THREE.Mesh(heroTankGeo, mats.powerupJetpackHull);
    tank.position.set(ox, 0.02, 0);
    jetpackAttach.add(tank);
    [-0.08, 0.1].forEach((ry) => {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.011, 8, 20), mats.powerupNozzleGunmetal);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(ox, ry, 0);
      jetpackAttach.add(collar);
    });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.04, 8), mats.policeBrass);
    cap.position.set(ox, 0.275, 0);
    jetpackAttach.add(cap);
    const nozzleGroup = new THREE.Group();
    nozzleGroup.position.set(ox + side * 0.015, -0.18, 0.025);
    nozzleGroup.rotation.z = side * 0.22;
    nozzleGroup.rotation.x = -0.26;
    const nozzle = new THREE.Mesh(heroBellGeo, mats.powerupNozzleGunmetal);
    nozzleGroup.add(nozzle);
    // Mount GLSL rocket plume flush inside the gunmetal bell exit rim (y = -0.14)
    const plume = side < 0 ? jetpackFlames.left : jetpackFlames.right;
    plume.group.position.set(0, -0.135, 0);
    nozzleGroup.add(plume.group);
    jetpackAttach.add(nozzleGroup);
    const pipe = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.035, 0.19, 0.02),
          new THREE.Vector3(side * 0.085, 0.25, 0.02),
          new THREE.Vector3(ox, 0.255, 0.0),
        ]),
        8,
        0.01,
        6,
        false,
      ),
      heroCopperMat,
    );
    jetpackAttach.add(pipe);
  });
  const n2Core = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 6, 14), mats.powerupNozzleGunmetal);
  n2Core.position.set(0, 0.02, 0.015);
  jetpackAttach.add(n2Core);
  [-0.08, 0.1].forEach((sy) => {
    const clamp = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.036, 0.13, 2, 0.008), mats.powerupNozzleGunmetal);
    clamp.position.set(0, sy, 0.01);
    jetpackAttach.add(clamp);
  });
  const brassGauge = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.022, 14), mats.policeBrass);
  brassGauge.rotation.x = Math.PI / 2;
  brassGauge.position.set(0, 0.05, 0.072);
  jetpackAttach.add(brassGauge);
  const gaugeDial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.008, 14),
    new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.45 }),
  );
  gaugeDial.rotation.x = Math.PI / 2;
  gaugeDial.position.set(0, 0.05, 0.084);
  jetpackAttach.add(gaugeDial);

  // Invisible legacy placeholders keep RunnerRig backwards-compatible
  const dummyFlameMat = new THREE.MeshBasicMaterial({ visible: false });
  const jetFlameLeft = new THREE.Mesh(new THREE.BufferGeometry(), dummyFlameMat);
  const jetFlameRight = new THREE.Mesh(new THREE.BufferGeometry(), dummyFlameMat);
  jetFlameLeft.visible = false;
  jetFlameRight.visible = false;
  jetpackAttach.add(jetpackFlames.light, jetFlameLeft, jetFlameRight);
  bodyPivot.add(jetpackAttach);

  // Carbon-fiber repulsor hoverboard beneath feet with side rails & thruster pods
  const hoverboardAttach = new THREE.Group();
  hoverboardAttach.visible = false;
  const deckShape = new THREE.Shape();
  deckShape.moveTo(-0.34, -0.84);
  deckShape.quadraticCurveTo(0, -1.12, 0.34, -0.84);
  deckShape.lineTo(0.36, 0.84);
  deckShape.quadraticCurveTo(0, 1.12, -0.36, 0.84);
  deckShape.closePath();
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  deckGeo.rotateX(Math.PI / 2);
  const deck = new THREE.Mesh(deckGeo, mats.powerupHoverboardDeck);
  deck.position.y = 0.16;
  hoverboardAttach.add(deck);
  [-0.37, 0.37].forEach((sx) => {
    const rail = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.075, 1.48, 2, 0.015), mats.powerupNozzleGunmetal);
    rail.position.set(sx, 0.13, 0);
    hoverboardAttach.add(rail);
  });
  const deckStripe = new THREE.Mesh(
    new RoundedBoxGeometry(0.14, 0.024, 1.56, 2, 0.008),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  deckStripe.position.y = 0.19;
  hoverboardAttach.add(deckStripe);
  [-0.56, 0.56].forEach((pz) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.09, 16), mats.powerupNozzleGunmetal);
    pod.position.set(0, 0.04, pz);
    hoverboardAttach.add(pod);
    const glow = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.026, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 }),
    );
    glow.rotation.x = Math.PI / 2;
    glow.position.set(0, -0.005, pz);
    hoverboardAttach.add(glow);
  });
  bodyPivot.add(hoverboardAttach);

  // Multi-layered electromagnetic magnet field attached to root so it stays balanced during leans & rolls
  const magnetField = createMagnetFieldAura(Math.min(window.devicePixelRatio || 1, 2));
  root.add(magnetField.group);
  // Invisible legacy placeholder keeps RunnerRig backwards-compatible
  const magnetAura = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  magnetAura.visible = false;
  bodyPivot.add(magnetAura);

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg: ll.limb,
    rightLeg: rl.limb,
    jetpackAttach,
    jetpackFlames,
    jetFlameLeft,
    jetFlameRight,
    hoverboardAttach,
    magnetAura,
    magnetField,
    sneakerGlowLeft: ll.glow,
    sneakerGlowRight: rl.glow,
    shadowDisc,
    backpackAttach,
    hoodAttach,
  };
}
