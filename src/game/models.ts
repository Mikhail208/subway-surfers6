import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  RAMP_LENGTH,
  TRAIN_BODY_LENGTH,
  TRAIN_HEIGHT,
  TRAIN_WIDTH,
  type LiveryId,
  type PowerUpType,
} from './rules';
import { buildSculptedRunnerRig } from './heroModel';
import { buildSculptedInspectorRig } from './inspectorModel';
import type { JetpackFlamesController } from './jetpackFlame';
import type { MagnetFieldController } from './magnetAura';
import type { ProceduralTextureSet } from './textures';

export interface TwoJointLimb {
  hip: THREE.Group;
  joint: THREE.Group; // elbow or knee
}

export interface RunnerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: TwoJointLimb;
  rightArm: TwoJointLimb;
  leftLeg: TwoJointLimb;
  rightLeg: TwoJointLimb;
  jetpackAttach: THREE.Group;
  jetpackFlames?: JetpackFlamesController;
  jetFlameLeft: THREE.Mesh;
  jetFlameRight: THREE.Mesh;
  hoverboardAttach: THREE.Group;
  magnetAura: THREE.Mesh;
  magnetField?: MagnetFieldController;
  sneakerGlowLeft: THREE.Object3D;
  sneakerGlowRight: THREE.Object3D;
  shadowDisc: THREE.Mesh;
  backpackAttach?: THREE.Group;
  hoodAttach?: THREE.Group;
}

export interface InspectorRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: TwoJointLimb;
  rightArm: TwoJointLimb;
  leftLeg: TwoJointLimb;
  rightLeg: TwoJointLimb;
  shadowDisc: THREE.Mesh;
  antennaAttach?: THREE.Group;
  beltGearAttach?: THREE.Group;
}

export interface SharedMaterials {
  steel: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  headlight: THREE.MeshStandardMaterial;
  taillight: THREE.MeshStandardMaterial;
  hazard: THREE.MeshStandardMaterial;
  ramp: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  gold: THREE.MeshPhysicalMaterial;
  wood: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  trainBody: THREE.MeshPhysicalMaterial[];
  trainRoof: THREE.MeshPhysicalMaterial;
  trainNose: THREE.MeshPhysicalMaterial[];
  shadowDisc: THREE.MeshBasicMaterial;
  foliage: THREE.MeshStandardMaterial[];
  foliageCards: THREE.MeshStandardMaterial[];
  buildings: THREE.MeshStandardMaterial[];
  buildingTrim: THREE.MeshStandardMaterial;
  buildingRoof: THREE.MeshStandardMaterial;
  heroHoodie: THREE.MeshStandardMaterial;
  heroDenim: THREE.MeshStandardMaterial;
  heroBackpack: THREE.MeshStandardMaterial;
  heroCap: THREE.MeshStandardMaterial;
  heroLeather: THREE.MeshStandardMaterial;
  heroSneaker: THREE.MeshStandardMaterial;
  heroKnit: THREE.MeshStandardMaterial;
  heroStrap: THREE.MeshStandardMaterial;
  heroSkin: THREE.MeshPhysicalMaterial;
  heroHair: THREE.MeshStandardMaterial;
  policeUniform: THREE.MeshPhysicalMaterial;
  policeTrouser: THREE.MeshPhysicalMaterial;
  policeShirt: THREE.MeshStandardMaterial;
  policeLeather: THREE.MeshPhysicalMaterial;
  policeBoot: THREE.MeshPhysicalMaterial;
  policeSkin: THREE.MeshPhysicalMaterial;
  policeHair: THREE.MeshPhysicalMaterial;
  policeHiVis: THREE.MeshStandardMaterial;
  policeBrass: THREE.MeshPhysicalMaterial;
  coinFace: THREE.MeshPhysicalMaterial;
  coinEdge: THREE.MeshPhysicalMaterial;
  powerupMagnetRed: THREE.MeshPhysicalMaterial;
  powerupJetpackHull: THREE.MeshPhysicalMaterial;
  powerupNozzleGunmetal: THREE.MeshPhysicalMaterial;
  powerupSneakerTech: THREE.MeshPhysicalMaterial;
  powerupHoverboardDeck: THREE.MeshPhysicalMaterial;
  powerupMultiplierGold: THREE.MeshPhysicalMaterial;
  sneakerMidsole: THREE.MeshPhysicalMaterial;
  sneakerOutsole: THREE.MeshPhysicalMaterial;
  powerupSneakerWing: THREE.MeshPhysicalMaterial;
}

export function createSharedMaterials(tex: ProceduralTextureSet): SharedMaterials {
  const concrete = new THREE.MeshStandardMaterial({
    color: 0xb5afa5,
    map: tex.concreteMap,
    roughness: 0.9,
    metalness: 0.02,
    envMapIntensity: 0.3,
  });
  tex.onConcreteReady((t) => {
    concrete.map = t;
    concrete.needsUpdate = true;
  });

  const brick = new THREE.MeshStandardMaterial({
    color: 0xb8866c,
    map: tex.concreteMap,
    roughness: 0.9,
    metalness: 0.02,
    envMapIntensity: 0.25,
  });
  tex.onBrickReady((t) => {
    brick.map = t;
    brick.needsUpdate = true;
  });

  const bark = new THREE.MeshStandardMaterial({
    color: 0xd0c6ba,
    map: tex.woodMap,
    bumpMap: tex.woodMap,
    bumpScale: 0.14,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });
  tex.onTreeBarkReady((t) => {
    bark.map = t;
    bark.bumpMap = t;
    bark.needsUpdate = true;
  });

  const foliageTints = [0xd6e8c8, 0xe8f0c8, 0xbad6b0];
  const foliage = foliageTints.map(
    (tint) =>
      new THREE.MeshStandardMaterial({
        color: tint,
        roughness: 0.86,
        metalness: 0.0,
        envMapIntensity: 0.22,
      }),
  );
  tex.onTreeFoliageReady((t) => {
    foliage.forEach((m) => {
      m.map = t;
      m.bumpMap = t;
      m.bumpScale = 0.07;
      m.needsUpdate = true;
    });
  });

  // Procedural fallback alpha leaf sprig shown momentarily until the photo card finishes keying
  const fallbackLeafCanvas = document.createElement('canvas');
  fallbackLeafCanvas.width = 64;
  fallbackLeafCanvas.height = 64;
  const fCtx = fallbackLeafCanvas.getContext('2d')!;
  fCtx.clearRect(0, 0, 64, 64);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    fCtx.fillStyle = i % 2 === 0 ? '#3f7f31' : '#519339';
    fCtx.beginPath();
    fCtx.ellipse(32 + Math.cos(a) * 14, 32 + Math.sin(a) * 14, 12, 8, a, 0, Math.PI * 2);
    fCtx.fill();
  }
  const fallbackLeafTex = new THREE.CanvasTexture(fallbackLeafCanvas);
  fallbackLeafTex.colorSpace = THREE.SRGBColorSpace;

  // 3 depth/lighting tiers for realistic fine-leaved dark elm/linden branch cards:
  // [0] warm sunlit outer tips, [1] deep natural forest mid-canopy, [2] shadowed interior
  const foliageCardTints = [0xd8e2c9, 0xb2c2a3, 0x738a6a];
  const foliageCards = foliageCardTints.map(
    (tint, idx) =>
      new THREE.MeshStandardMaterial({
        color: tint,
        map: fallbackLeafTex,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
        roughness: idx === 0 ? 0.72 : 0.84,
        metalness: 0.0,
        envMapIntensity: idx === 2 ? 0.12 : 0.2,
      }),
  );
  tex.onTreeLeafCardReady((t) => {
    foliageCards.forEach((m) => {
      m.map = t;
      m.needsUpdate = true;
    });
  });

  const buildings = [0, 1, 2].map(
    (i) =>
      new THREE.MeshStandardMaterial({
        color: 0xf4eee6,
        map: tex.buildingMaps[i % tex.buildingMaps.length],
        bumpMap: tex.buildingMaps[i % tex.buildingMaps.length],
        bumpScale: 0.05,
        roughness: 0.8,
        metalness: 0.06,
        envMapIntensity: 0.34,
      }),
  );
  [0, 1, 2].forEach((i) => {
    tex.onBuildingFacadeReady(i, (t) => {
      const m = buildings[i];
      m.map = t;
      m.bumpMap = t;
      m.needsUpdate = true;
    });
  });

  const buildingTrim = new THREE.MeshStandardMaterial({
    color: 0x807970,
    map: tex.concreteMap,
    roughness: 0.88,
    metalness: 0.04,
    envMapIntensity: 0.25,
  });
  tex.onConcreteReady((t) => {
    buildingTrim.map = t;
    buildingTrim.needsUpdate = true;
  });

  const buildingRoof = new THREE.MeshStandardMaterial({
    color: 0x3a3d42,
    roughness: 0.92,
    metalness: 0.08,
    envMapIntensity: 0.22,
  });

  const trainBody = [0, 1, 2, 3].map((i) => {
    const srcIdx = i % 3;
    const mat = new THREE.MeshPhysicalMaterial({
      color: i === 3 ? 0xf2dfc8 : 0xffffff,
      map: tex.trainGraffitiMaps[i % tex.trainGraffitiMaps.length],
      roughness: 0.48,
      metalness: 0.16,
      clearcoat: 0.26,
      clearcoatRoughness: 0.3,
      envMapIntensity: 0.42,
    });
    tex.onTrainSideReady(srcIdx, (t) => {
      mat.map = t;
      mat.bumpMap = t;
      mat.bumpScale = 0.025;
      mat.needsUpdate = true;
    });
    return mat;
  });

  const noseTints = [0xffe8e4, 0xe8f0ff, 0xe2f5ee, 0xfff0dc];
  const trainNose = noseTints.map((c) => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: c,
      roughness: 0.48,
      metalness: 0.15,
      clearcoat: 0.2,
      clearcoatRoughness: 0.32,
      envMapIntensity: 0.42,
    });
    tex.onTrainFrontReady((t) => {
      mat.map = t;
      mat.bumpMap = t;
      mat.bumpScale = 0.03;
      mat.needsUpdate = true;
    });
    return mat;
  });

  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x8692a2,
    metalness: 0.45,
    roughness: 0.56,
    envMapIntensity: 0.48,
  });
  tex.onGantrySteelReady((t) => {
    darkSteel.map = t;
    darkSteel.bumpMap = t;
    darkSteel.bumpScale = 0.04;
    darkSteel.needsUpdate = true;
  });

  const hazard = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.hazardMap,
    roughness: 0.56,
    metalness: 0.22,
    envMapIntensity: 0.42,
  });
  tex.onHazardReady((t) => {
    hazard.map = t;
    hazard.bumpMap = t;
    hazard.bumpScale = 0.045;
    hazard.needsUpdate = true;
  });

  const ramp = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.rampMap,
    roughness: 0.52,
    metalness: 0.36,
    envMapIntensity: 0.52,
  });
  tex.onRampReady((t) => {
    ramp.map = t;
    ramp.bumpMap = t;
    ramp.bumpScale = 0.05;
    ramp.needsUpdate = true;
  });

  const heroHoodie = new THREE.MeshStandardMaterial({
    color: 0xe2583e,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.34,
  });
  tex.onHeroHoodieReady(({ map, normalMap, roughnessMap }) => {
    heroHoodie.color.setHex(0xffffff);
    heroHoodie.map = map;
    heroHoodie.normalMap = normalMap;
    heroHoodie.normalScale.set(1.15, 1.15);
    heroHoodie.roughnessMap = roughnessMap;
    heroHoodie.needsUpdate = true;
  });

  const heroDenim = new THREE.MeshStandardMaterial({
    color: 0x33507a,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.3,
  });
  tex.onHeroDenimReady(({ map, normalMap, roughnessMap }) => {
    heroDenim.color.setHex(0xffffff);
    heroDenim.map = map;
    heroDenim.normalMap = normalMap;
    heroDenim.normalScale.set(1.1, 1.1);
    heroDenim.roughnessMap = roughnessMap;
    heroDenim.needsUpdate = true;
  });

  const heroBackpack = new THREE.MeshStandardMaterial({
    color: 0x1c7572,
    roughness: 1.0,
    metalness: 0.06,
    envMapIntensity: 0.42,
  });
  const heroStrap = new THREE.MeshStandardMaterial({
    color: 0x2a313c,
    roughness: 1.0,
    metalness: 0.08,
    envMapIntensity: 0.34,
  });
  tex.onHeroBackpackReady(({ map, normalMap, roughnessMap }) => {
    heroBackpack.color.setHex(0xffffff);
    heroBackpack.map = map;
    heroBackpack.normalMap = normalMap;
    heroBackpack.normalScale.set(1.25, 1.25);
    heroBackpack.roughnessMap = roughnessMap;
    heroBackpack.needsUpdate = true;
  });
  tex.onHeroStrapReady(({ map, normalMap, roughnessMap }) => {
    heroStrap.color.setHex(0xffffff);
    heroStrap.map = map;
    heroStrap.normalMap = normalMap;
    heroStrap.normalScale.set(1.2, 1.2);
    heroStrap.roughnessMap = roughnessMap;
    heroStrap.needsUpdate = true;
  });

  const heroCap = new THREE.MeshStandardMaterial({
    color: 0x244c99,
    roughness: 1.0,
    metalness: 0.03,
    envMapIntensity: 0.35,
  });
  tex.onHeroCapReady(({ map, normalMap, roughnessMap }) => {
    heroCap.color.setHex(0xffffff);
    heroCap.map = map;
    heroCap.normalMap = normalMap;
    heroCap.normalScale.set(1.05, 1.05);
    heroCap.roughnessMap = roughnessMap;
    heroCap.needsUpdate = true;
  });

  const heroLeather = new THREE.MeshStandardMaterial({
    color: 0x6b4528,
    roughness: 1.0,
    metalness: 0.1,
    envMapIntensity: 0.45,
  });
  tex.onHeroLeatherReady(({ map, normalMap, roughnessMap }) => {
    heroLeather.color.setHex(0xffffff);
    heroLeather.map = map;
    heroLeather.normalMap = normalMap;
    heroLeather.normalScale.set(1.0, 1.0);
    heroLeather.roughnessMap = roughnessMap;
    heroLeather.needsUpdate = true;
  });

  const heroSneaker = new THREE.MeshStandardMaterial({
    color: 0xede9e1,
    roughness: 1.0,
    metalness: 0.04,
    envMapIntensity: 0.36,
  });
  tex.onHeroSneakerReady(({ map, normalMap, roughnessMap }) => {
    heroSneaker.color.setHex(0xffffff);
    heroSneaker.map = map;
    heroSneaker.normalMap = normalMap;
    heroSneaker.normalScale.set(1.3, 1.3);
    heroSneaker.roughnessMap = roughnessMap;
    heroSneaker.needsUpdate = true;
  });

  const heroKnit = new THREE.MeshStandardMaterial({
    color: 0xe6e0d4,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.28,
  });
  tex.onHeroKnitReady(({ map, normalMap, roughnessMap }) => {
    heroKnit.color.setHex(0xffffff);
    heroKnit.map = map;
    heroKnit.normalMap = normalMap;
    heroKnit.normalScale.set(1.1, 1.1);
    heroKnit.roughnessMap = roughnessMap;
    heroKnit.needsUpdate = true;
  });

  const heroSkin = new THREE.MeshPhysicalMaterial({
    color: 0xe6ac86,
    roughness: 1.0,
    metalness: 0.0,
    sheen: 0.26,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(0xffc9ae),
    envMapIntensity: 0.32,
  });
  tex.onHeroSkinReady(({ map, normalMap, roughnessMap }) => {
    heroSkin.color.setHex(0xffffff);
    heroSkin.map = map;
    heroSkin.normalMap = normalMap;
    heroSkin.normalScale.set(0.45, 0.45);
    heroSkin.roughnessMap = roughnessMap;
    heroSkin.needsUpdate = true;
  });

  const heroHair = new THREE.MeshStandardMaterial({
    color: 0x2b1d15,
    roughness: 1.0,
    metalness: 0.06,
    envMapIntensity: 0.38,
  });
  tex.onHeroHairReady(({ map, normalMap, roughnessMap }) => {
    heroHair.color.setHex(0xffffff);
    heroHair.map = map;
    heroHair.normalMap = normalMap;
    heroHair.normalScale.set(1.2, 1.2);
    heroHair.roughnessMap = roughnessMap;
    heroHair.needsUpdate = true;
  });

  const policeUniform = new THREE.MeshPhysicalMaterial({
    color: 0x1b2d4d,
    roughness: 1.0,
    metalness: 0.03,
    sheen: 0.22,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0x6e8dc2),
    envMapIntensity: 0.48,
  });
  tex.onPoliceUniformReady(({ map, normalMap, roughnessMap }) => {
    policeUniform.color.setHex(0xd4e2f7);
    policeUniform.map = map;
    policeUniform.normalMap = normalMap;
    policeUniform.normalScale.set(1.2, 1.2);
    policeUniform.roughnessMap = roughnessMap;
    policeUniform.needsUpdate = true;
  });

  const policeTrouser = new THREE.MeshPhysicalMaterial({
    color: 0x15233b,
    roughness: 1.0,
    metalness: 0.02,
    sheen: 0.16,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0x526b94),
    envMapIntensity: 0.38,
  });
  tex.onPoliceTrouserReady(({ map, normalMap, roughnessMap }) => {
    policeTrouser.color.setHex(0xb8c8e2);
    policeTrouser.map = map;
    policeTrouser.normalMap = normalMap;
    policeTrouser.normalScale.set(1.15, 1.15);
    policeTrouser.roughnessMap = roughnessMap;
    policeTrouser.needsUpdate = true;
  });

  const policeShirt = new THREE.MeshStandardMaterial({
    color: 0x5d88bd,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.32,
  });
  tex.onHeroCapReady(({ map, normalMap, roughnessMap }) => {
    policeShirt.color.setHex(0x8bbbf0);
    policeShirt.map = map;
    policeShirt.normalMap = normalMap;
    policeShirt.normalScale.set(0.95, 0.95);
    policeShirt.roughnessMap = roughnessMap;
    policeShirt.needsUpdate = true;
  });

  const policeLeather = new THREE.MeshPhysicalMaterial({
    color: 0x171a22,
    roughness: 1.0,
    metalness: 0.12,
    clearcoat: 0.34,
    clearcoatRoughness: 0.38,
    envMapIntensity: 0.48,
  });
  tex.onPoliceLeatherReady(({ map, normalMap, roughnessMap }) => {
    policeLeather.color.setHex(0xb8bcc4);
    policeLeather.map = map;
    policeLeather.normalMap = normalMap;
    policeLeather.normalScale.set(1.35, 1.35);
    policeLeather.roughnessMap = roughnessMap;
    policeLeather.needsUpdate = true;
  });

  const policeBoot = new THREE.MeshPhysicalMaterial({
    color: 0x12151c,
    roughness: 1.0,
    metalness: 0.18,
    clearcoat: 0.62,
    clearcoatRoughness: 0.26,
    envMapIntensity: 0.56,
  });
  tex.onPoliceBootReady(({ map, normalMap, roughnessMap }) => {
    policeBoot.color.setHex(0xbec3cc);
    policeBoot.map = map;
    policeBoot.normalMap = normalMap;
    policeBoot.normalScale.set(1.05, 1.05);
    policeBoot.roughnessMap = roughnessMap;
    policeBoot.needsUpdate = true;
  });

  const policeSkin = new THREE.MeshPhysicalMaterial({
    color: 0xe3a67e,
    roughness: 1.0,
    metalness: 0.0,
    sheen: 0.24,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xffc8a8),
    envMapIntensity: 0.32,
  });
  tex.onPoliceSkinReady(({ map, normalMap, roughnessMap }) => {
    policeSkin.color.setHex(0xffffff);
    policeSkin.map = map;
    policeSkin.normalMap = normalMap;
    policeSkin.normalScale.set(0.42, 0.42);
    policeSkin.roughnessMap = roughnessMap;
    policeSkin.needsUpdate = true;
  });

  const policeHair = new THREE.MeshPhysicalMaterial({
    color: 0x3b271c,
    roughness: 1.0,
    metalness: 0.08,
    sheen: 0.42,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(0xb58660),
    envMapIntensity: 0.44,
  });
  tex.onPoliceHairReady(({ map, normalMap, roughnessMap }) => {
    policeHair.color.setHex(0xe8d0bc);
    policeHair.map = map;
    policeHair.normalMap = normalMap;
    policeHair.normalScale.set(1.55, 1.55);
    policeHair.roughnessMap = roughnessMap;
    policeHair.needsUpdate = true;
  });

  const policeHiVis = new THREE.MeshStandardMaterial({
    color: 0xdcc53e,
    roughness: 1.0,
    metalness: 0.28,
    emissive: 0x3f3c08,
    emissiveIntensity: 0.16,
    envMapIntensity: 0.6,
  });
  tex.onPoliceHiVisReady(({ map, normalMap, roughnessMap }) => {
    policeHiVis.color.setHex(0xffffff);
    policeHiVis.map = map;
    policeHiVis.normalMap = normalMap;
    policeHiVis.normalScale.set(1.25, 1.25);
    policeHiVis.roughnessMap = roughnessMap;
    policeHiVis.needsUpdate = true;
  });

  const policeBrass = new THREE.MeshPhysicalMaterial({
    color: 0xd6ad4f,
    roughness: 1.0,
    metalness: 0.88,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
    envMapIntensity: 0.8,
  });
  tex.onPoliceBrassReady(({ map, normalMap, roughnessMap }) => {
    policeBrass.color.setHex(0xffffff);
    policeBrass.map = map;
    policeBrass.normalMap = normalMap;
    policeBrass.normalScale.set(0.95, 0.95);
    policeBrass.roughnessMap = roughnessMap;
    policeBrass.needsUpdate = true;
  });

  const coinFace = new THREE.MeshPhysicalMaterial({
    color: 0xffd24c,
    emissive: 0x8f5908,
    emissiveIntensity: 0.42,
    metalness: 0.86,
    roughness: 1.0,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.35,
  });
  tex.onCoinFaceReady(({ map, normalMap, roughnessMap }) => {
    coinFace.color.setHex(0xffffff);
    coinFace.map = map;
    coinFace.normalMap = normalMap;
    coinFace.normalScale.set(1.65, 1.65);
    coinFace.roughnessMap = roughnessMap;
    coinFace.needsUpdate = true;
  });

  const coinEdge = new THREE.MeshPhysicalMaterial({
    color: 0xf7be32,
    emissive: 0x7d4c08,
    emissiveIntensity: 0.34,
    metalness: 0.86,
    roughness: 1.0,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.2,
  });
  tex.onCoinEdgeReady(({ map, normalMap, roughnessMap }) => {
    coinEdge.color.setHex(0xffffff);
    coinEdge.map = map;
    coinEdge.normalMap = normalMap;
    coinEdge.normalScale.set(1.85, 1.85);
    coinEdge.roughnessMap = roughnessMap;
    coinEdge.needsUpdate = true;
  });

  // Photorealistic PBR materials for all 5 power-ups (shared between floating pickups & worn hero gear)
  const powerupMagnetRed = new THREE.MeshPhysicalMaterial({
    color: 0xd91d3b,
    metalness: 0.62,
    roughness: 0.34,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.15,
  });
  tex.onPowerupMagnetRedReady(({ map, normalMap, roughnessMap }) => {
    powerupMagnetRed.color.setHex(0xffffff);
    powerupMagnetRed.map = map;
    powerupMagnetRed.normalMap = normalMap;
    powerupMagnetRed.normalScale.set(1.55, 1.55);
    powerupMagnetRed.roughnessMap = roughnessMap;
    powerupMagnetRed.roughness = 1.0;
    powerupMagnetRed.needsUpdate = true;
  });

  const powerupJetpackHull = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    metalness: 0.78,
    roughness: 0.36,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
    envMapIntensity: 1.15,
  });
  tex.onPowerupJetpackHullReady(({ map, normalMap, roughnessMap }) => {
    powerupJetpackHull.color.setHex(0xffffff);
    powerupJetpackHull.map = map;
    powerupJetpackHull.normalMap = normalMap;
    powerupJetpackHull.normalScale.set(1.6, 1.6);
    powerupJetpackHull.roughnessMap = roughnessMap;
    powerupJetpackHull.roughness = 1.0;
    powerupJetpackHull.needsUpdate = true;
  });

  const powerupNozzleGunmetal = new THREE.MeshPhysicalMaterial({
    color: 0x525b66,
    metalness: 0.85,
    roughness: 0.42,
    clearcoat: 0.45,
    clearcoatRoughness: 0.32,
    envMapIntensity: 1.1,
  });
  tex.onPowerupNozzleGunmetalReady(({ map, normalMap, roughnessMap }) => {
    powerupNozzleGunmetal.color.setHex(0xffffff);
    powerupNozzleGunmetal.map = map;
    powerupNozzleGunmetal.normalMap = normalMap;
    powerupNozzleGunmetal.normalScale.set(1.85, 1.85);
    powerupNozzleGunmetal.roughnessMap = roughnessMap;
    powerupNozzleGunmetal.roughness = 1.0;
    powerupNozzleGunmetal.needsUpdate = true;
  });

  const powerupSneakerTech = new THREE.MeshPhysicalMaterial({
    color: 0x06b6d4,
    metalness: 0.08,
    roughness: 0.62,
    clearcoat: 0.25,
    clearcoatRoughness: 0.42,
    envMapIntensity: 0.68,
  });
  tex.onPowerupSneakerTechReady(({ map, normalMap, roughnessMap }) => {
    powerupSneakerTech.color.setHex(0xffffff);
    powerupSneakerTech.map = map;
    powerupSneakerTech.normalMap = normalMap;
    powerupSneakerTech.normalScale.set(1.75, 1.75);
    powerupSneakerTech.roughnessMap = roughnessMap;
    powerupSneakerTech.roughness = 1.0;
    powerupSneakerTech.needsUpdate = true;
  });

  const powerupHoverboardDeck = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    emissive: 0x0369a1,
    emissiveIntensity: 0.34,
    metalness: 0.55,
    roughness: 0.28,
    clearcoat: 0.95,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.25,
  });
  tex.onPowerupHoverboardDeckReady(({ map, normalMap, roughnessMap }) => {
    powerupHoverboardDeck.color.setHex(0xffffff);
    powerupHoverboardDeck.map = map;
    powerupHoverboardDeck.normalMap = normalMap;
    powerupHoverboardDeck.normalScale.set(1.5, 1.5);
    powerupHoverboardDeck.roughnessMap = roughnessMap;
    powerupHoverboardDeck.roughness = 1.0;
    powerupHoverboardDeck.needsUpdate = true;
  });

  const powerupMultiplierGold = new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    emissive: 0x854d0e,
    emissiveIntensity: 0.32,
    metalness: 0.92,
    roughness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.35,
  });
  tex.onPowerupMultiplierGoldReady(({ map, normalMap, roughnessMap }) => {
    powerupMultiplierGold.color.setHex(0xffffff);
    powerupMultiplierGold.map = map;
    powerupMultiplierGold.normalMap = normalMap;
    powerupMultiplierGold.normalScale.set(1.8, 1.8);
    powerupMultiplierGold.roughnessMap = roughnessMap;
    powerupMultiplierGold.roughness = 1.0;
    powerupMultiplierGold.needsUpdate = true;
  });

  // Shared photorealistic sneaker midsole foam, lugged rubber outsole & feathered wing materials
  const sneakerMidsole = new THREE.MeshPhysicalMaterial({
    color: 0xf4f6f9,
    metalness: 0.02,
    roughness: 0.56,
    clearcoat: 0.14,
    clearcoatRoughness: 0.5,
    envMapIntensity: 0.45,
  });
  tex.onSneakerMidsoleReady(({ map, normalMap, roughnessMap }) => {
    sneakerMidsole.color.setHex(0xffffff);
    sneakerMidsole.map = map;
    sneakerMidsole.normalMap = normalMap;
    sneakerMidsole.normalScale.set(1.5, 1.5);
    sneakerMidsole.roughnessMap = roughnessMap;
    sneakerMidsole.roughness = 1.0;
    sneakerMidsole.needsUpdate = true;
  });

  const sneakerOutsole = new THREE.MeshPhysicalMaterial({
    color: 0x26292e,
    metalness: 0.04,
    roughness: 0.84,
    envMapIntensity: 0.3,
  });
  tex.onSneakerOutsoleReady(({ map, normalMap, roughnessMap }) => {
    sneakerOutsole.color.setHex(0xffffff);
    sneakerOutsole.map = map;
    sneakerOutsole.normalMap = normalMap;
    sneakerOutsole.normalScale.set(1.9, 1.9);
    sneakerOutsole.roughnessMap = roughnessMap;
    sneakerOutsole.roughness = 1.0;
    sneakerOutsole.needsUpdate = true;
  });

  const powerupSneakerWing = new THREE.MeshPhysicalMaterial({
    color: 0xf4f8fc,
    metalness: 0.24,
    roughness: 0.38,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.05,
  });
  tex.onPowerupSneakerWingReady(({ map, normalMap, roughnessMap }) => {
    powerupSneakerWing.color.setHex(0xffffff);
    powerupSneakerWing.map = map;
    powerupSneakerWing.normalMap = normalMap;
    powerupSneakerWing.normalScale.set(1.65, 1.65);
    powerupSneakerWing.roughnessMap = roughnessMap;
    powerupSneakerWing.roughness = 1.0;
    powerupSneakerWing.needsUpdate = true;
  });

  return {
    steel: new THREE.MeshStandardMaterial({
      color: 0x9aa6b4,
      metalness: 0.72,
      roughness: 0.32,
      envMapIntensity: 0.65,
    }),
    darkSteel,
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x1a3147,
      metalness: 0.25,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
    headlight: new THREE.MeshStandardMaterial({
      color: 0xfff8d6,
      emissive: 0xffd56a,
      emissiveIntensity: 1.55,
      roughness: 0.14,
    }),
    taillight: new THREE.MeshStandardMaterial({
      color: 0xff6b6b,
      emissive: 0xef4444,
      emissiveIntensity: 1.4,
      roughness: 0.18,
    }),
    hazard,
    ramp,
    concrete,
    brick,
    gold: new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      emissive: 0x78350f,
      emissiveIntensity: 0.28,
      metalness: 0.92,
      roughness: 0.18,
      clearcoat: 0.7,
      clearcoatRoughness: 0.18,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.woodMap,
      roughness: 0.88,
      metalness: 0.02,
    }),
    bark,
    trainBody,
    trainNose,
    trainRoof: new THREE.MeshPhysicalMaterial({
      color: 0x7c8591,
      roughness: 0.48,
      metalness: 0.46,
      clearcoat: 0.4,
      clearcoatRoughness: 0.34,
      envMapIntensity: 0.72,
    }),
    shadowDisc: new THREE.MeshBasicMaterial({
      map: tex.shadowDiscMap,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
    foliage,
    foliageCards,
    buildings,
    buildingTrim,
    buildingRoof,
    heroHoodie,
    heroDenim,
    heroBackpack,
    heroCap,
    heroLeather,
    heroSneaker,
    heroKnit,
    heroStrap,
    heroSkin,
    heroHair,
    policeUniform,
    policeTrouser,
    policeShirt,
    policeLeather,
    policeBoot,
    policeSkin,
    policeHair,
    policeHiVis,
    policeBrass,
    coinFace,
    coinEdge,
    powerupMagnetRed,
    powerupJetpackHull,
    powerupNozzleGunmetal,
    powerupSneakerTech,
    powerupHoverboardDeck,
    powerupMultiplierGold,
    sneakerMidsole,
    sneakerOutsole,
    powerupSneakerWing,
  };
}

/**
 * Upgraded two-joint articulated hero runner facing -Z (away from camera).
 * Features rounded torso hoodie, kangaroo pocket, curved backpack straps, over-ear headphones,
 * sculpted face & backwards baseball cap, plus hinged elbow & knee joints!
 */
export function buildRunnerRig(mats: SharedMaterials, castShadow: boolean): RunnerRig {
  return buildSculptedRunnerRig(mats, castShadow);
}

/**
 * Sculpted anatomical Rail Inspector in navy uniform with epaulets, duty belt, radio mic, mustache & peaked cap.
 */
export function buildInspectorRig(mats: SharedMaterials, castShadow: boolean): InspectorRig {
  return buildSculptedInspectorRig(mats, castShadow);
}

/**
 * Reusable grated ramp with amber directional chevrons & safety side rails attached to any train!
 */
export function buildTrainRampOverlay(mats: SharedMaterials, castShadow: boolean): THREE.Group {
  const g = new THREE.Group();
  const frontZ = TRAIN_BODY_LENGTH * 0.5;
  const rampLenHyp = Math.hypot(RAMP_LENGTH, TRAIN_HEIGHT);
  const rampAngle = Math.atan2(TRAIN_HEIGHT, RAMP_LENGTH);

  // Use BoxGeometry with per-face materials so diamond-plate deck + chevrons stay crisp on top surface only
  const rampMats = [
    mats.darkSteel,
    mats.darkSteel,
    mats.ramp,
    mats.darkSteel,
    mats.darkSteel,
    mats.darkSteel,
  ];
  const rampPlate = new THREE.Mesh(
    new THREE.BoxGeometry(TRAIN_WIDTH * 0.96, 0.18, rampLenHyp),
    rampMats,
  );
  rampPlate.position.set(0, TRAIN_HEIGHT * 0.5 - 0.06, frontZ + RAMP_LENGTH * 0.5);
  rampPlate.rotation.x = rampAngle;
  rampPlate.receiveShadow = true;
  rampPlate.castShadow = castShadow;
  g.add(rampPlate);

  // Heavy steel end-cap lip plate resting flush on track sleepers at foot of ramp
  const footLip = new THREE.Mesh(
    new THREE.BoxGeometry(TRAIN_WIDTH * 1.0, 0.1, 0.42),
    mats.darkSteel,
  );
  footLip.position.set(0, 0.05, frontZ + RAMP_LENGTH - 0.1);
  g.add(footLip);

  [-1, 1].forEach((side) => {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.28, rampLenHyp),
      mats.hazard,
    );
    rail.position.set(
      side * (TRAIN_WIDTH * 0.47),
      TRAIN_HEIGHT * 0.5 + 0.08,
      frontZ + RAMP_LENGTH * 0.5,
    );
    rail.rotation.x = rampAngle;
    g.add(rail);
  });

  return g;
}

/**
 * Detailed procedural fallback subway car (clearcoat RoundedBoxGeometry + pantograph + bogies + headlights)
 */
export function buildTrainMesh(
  mats: SharedMaterials,
  livery: LiveryId,
  withRamp: boolean,
  isMoving: boolean,
  castShadow: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = mats.trainBody[livery % mats.trainBody.length];
  const noseMat = mats.trainNose[livery % mats.trainNose.length];
  const chassisH = 0.46;
  const bodyH = TRAIN_HEIGHT - chassisH - 0.14;
  const frontZ = TRAIN_BODY_LENGTH * 0.5;

  // Heavy steel underframe chassis
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(TRAIN_WIDTH * 0.86, 0.28, TRAIN_BODY_LENGTH - 0.2),
    mats.darkSteel,
  );
  chassis.position.set(0, 0.38, 0);
  group.add(chassis);

  // Underfloor equipment boxes between bogies
  [-1.3, 1.3].forEach((uz) => {
    const eq = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.34, 1.9), mats.darkSteel);
    eq.position.set(0, 0.28, uz);
    group.add(eq);
  });

  // Twin detailed bogie trucks with side frames & 8 steel flanged wheels on tracks
  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.14, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  [-4.4, 4.4].forEach((bz) => {
    const bogieFrame = new THREE.Mesh(
      new THREE.BoxGeometry(TRAIN_WIDTH * 0.88, 0.18, 2.35),
      mats.darkSteel,
    );
    bogieFrame.position.set(0, 0.31, bz);
    group.add(bogieFrame);
    [-0.78, 0.78].forEach((wzOff) => {
      const axle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, TRAIN_WIDTH * 0.78, 8).rotateZ(Math.PI / 2),
        mats.darkSteel,
      );
      axle.position.set(0, 0.28, bz + wzOff);
      group.add(axle);
      [-0.74, 0.74].forEach((wx) => {
        const w = new THREE.Mesh(wheelGeo, mats.steel);
        w.position.set(wx, 0.28, bz + wzOff);
        group.add(w);
      });
    });
  });

  // Main textured metro carbody (sides = cropped photorealistic brushed steel/doors/windows; ends = riveted cab face)
  const bodyMaterials = [bodyMat, bodyMat, mats.trainRoof, mats.darkSteel, noseMat, noseMat];
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(TRAIN_WIDTH, bodyH, TRAIN_BODY_LENGTH),
    bodyMaterials,
  );
  body.position.set(0, chassisH + bodyH * 0.5, 0);
  body.castShadow = castShadow;
  body.receiveShadow = true;
  group.add(body);

  // Subtle metallic corner trim pillars framing front/rear cab edges
  [-TRAIN_WIDTH * 0.5, TRAIN_WIDTH * 0.5].forEach((cx) => {
    [-frontZ, frontZ].forEach((cz) => {
      const corner = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, bodyH + 0.08, 0.08),
        mats.darkSteel,
      );
      corner.position.set(cx, chassisH + bodyH * 0.5, cz);
      group.add(corner);
    });
  });

  // Roof deck with 3D corrugated steel longitudinal ribs
  const roof = new THREE.Mesh(
    new RoundedBoxGeometry(TRAIN_WIDTH * 0.96, 0.18, TRAIN_BODY_LENGTH - 0.08, 3, 0.07),
    mats.trainRoof,
  );
  roof.position.set(0, TRAIN_HEIGHT - 0.06, 0);
  roof.receiveShadow = true;
  group.add(roof);

  [-0.72, -0.36, 0, 0.36, 0.72].forEach((rx) => {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.045, TRAIN_BODY_LENGTH - 0.5),
      mats.steel,
    );
    rib.position.set(rx, TRAIN_HEIGHT + 0.04, 0);
    group.add(rib);
  });

  // Recessed AC chiller units with dark louvered fan grilles
  [-4.0, 0, 4.0].forEach((az) => {
    const ac = new THREE.Mesh(new RoundedBoxGeometry(1.26, 0.16, 1.95, 2, 0.03), mats.darkSteel);
    ac.position.set(0, TRAIN_HEIGHT + 0.09, az);
    group.add(ac);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.03, 1.55), mats.steel);
    grille.position.set(0, TRAIN_HEIGHT + 0.175, az);
    group.add(grille);
  });

  // Folded diamond pantograph frame on livery 1 & 2 for extra roof silhouette detail
  if (livery === 1 || livery === 2) {
    const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 1.0), mats.darkSteel);
    pBase.position.set(0, TRAIN_HEIGHT + 0.06, -5.6);
    group.add(pBase);
    [-0.36, 0.36].forEach((px) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.25), mats.steel);
      arm.position.set(px, TRAIN_HEIGHT + 0.28, -5.6);
      arm.rotation.x = 0.28;
      group.add(arm);
    });
    const bow = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.05, 0.12), mats.darkSteel);
    bow.position.set(0, TRAIN_HEIGHT + 0.48, -5.05);
    group.add(bow);
  }

  // Front steel bumper bar, central coupler & rubber handrails
  const bumper = new THREE.Mesh(
    new RoundedBoxGeometry(TRAIN_WIDTH + 0.06, 0.2, 0.22, 2, 0.04),
    mats.darkSteel,
  );
  bumper.position.set(0, 0.46, frontZ + 0.07);
  group.add(bumper);
  const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.28), mats.darkSteel);
  coupler.position.set(0, 0.42, frontZ + 0.18);
  group.add(coupler);

  [-TRAIN_WIDTH * 0.46, TRAIN_WIDTH * 0.46].forEach((hx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.82, 6), mats.steel);
    rail.position.set(hx, 1.0, frontZ + 0.05);
    group.add(rail);
  });

  // 3D glowing headlamp lenses seated directly over the front cab texture's headlight bezels
  if (isMoving) {
    [-0.82, 0.82].forEach((lx) => {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 14), mats.headlight);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(lx, 0.9, frontZ + 0.03);
      group.add(lens);
    });
  } else {
    [-0.84, 0.84].forEach((lx) => {
      const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 12), mats.taillight);
      marker.rotation.x = Math.PI / 2;
      marker.position.set(lx, 0.68, frontZ + 0.03);
      group.add(marker);
    });
  }

  if (withRamp) {
    group.add(buildTrainRampOverlay(mats, castShadow));
  }

  return group;
}

/** Low jump-over sawhorse barrier (height ~1.12m). */
export function buildLowBarrier(mats: SharedMaterials, castShadow: boolean): THREE.Group {
  const g = new THREE.Group();
  const board = new THREE.Mesh(new RoundedBoxGeometry(2.15, 0.42, 0.18, 2, 0.03), mats.hazard);
  board.position.set(0, 0.9, 0);
  board.castShadow = castShadow;
  g.add(board);

  const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.12), mats.steel);
  lowerRail.position.set(0, 0.46, 0);
  g.add(lowerRail);

  [-0.9, 0.9].forEach((lx) => {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.05, 0.11), mats.darkSteel);
    legF.position.set(lx, 0.5, 0.18);
    legF.rotation.x = -0.26;
    g.add(legF);

    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.05, 0.11), mats.darkSteel);
    legB.position.set(lx, 0.5, -0.18);
    legB.rotation.x = 0.26;
    g.add(legB);

    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.14, 0.62, 2, 0.03), mats.concrete);
    foot.position.set(lx, 0.07, 0);
    g.add(foot);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), mats.taillight);
    lamp.position.set(lx, 1.16, 0);
    g.add(lamp);
  });

  return g;
}

/** High roll-under overhead gantry signal barrier (clearance y = 0..1.18m). */
export function buildHighBarrier(mats: SharedMaterials, castShadow: boolean): THREE.Group {
  const g = new THREE.Group();

  [-1.08, 1.08].forEach((px) => {
    const post = new THREE.Mesh(new RoundedBoxGeometry(0.16, 2.8, 0.18, 2, 0.03), mats.darkSteel);
    post.position.set(px, 1.4, 0);
    post.castShadow = castShadow;
    g.add(post);

    const base = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.2, 0.48, 2, 0.04), mats.concrete);
    base.position.set(px, 0.1, 0);
    g.add(base);
  });

  const panel = new THREE.Mesh(new RoundedBoxGeometry(2.38, 0.92, 0.24, 2, 0.04), mats.hazard);
  panel.position.set(0, 1.72, 0);
  panel.castShadow = castShadow;
  g.add(panel);

  const topBeam = new THREE.Mesh(new RoundedBoxGeometry(2.48, 0.26, 0.3, 2, 0.04), mats.darkSteel);
  topBeam.position.set(0, 2.48, 0);
  g.add(topBeam);

  [-0.65, 0, 0.65].forEach((sx) => {
    const sig = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12), mats.taillight);
    sig.rotation.x = Math.PI / 2;
    sig.position.set(sx, 2.48, 0.17);
    g.add(sig);
  });

  return g;
}

/** Tall un-jumpable concrete barrier (must dodge laterally). */
export function buildTallBarrier(mats: SharedMaterials, castShadow: boolean): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new RoundedBoxGeometry(2.2, 1.05, 0.85, 2, 0.06), mats.concrete);
  base.position.set(0, 0.52, 0);
  base.castShadow = castShadow;
  g.add(base);

  const sign = new THREE.Mesh(new RoundedBoxGeometry(2.12, 1.02, 0.24, 2, 0.04), mats.hazard);
  sign.position.set(0, 1.62, 0);
  sign.castShadow = castShadow;
  g.add(sign);

  [-0.86, 0.86].forEach((px) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.32, 0.3), mats.darkSteel);
    strut.position.set(px, 1.56, 0);
    g.add(strut);
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.18, 10), mats.taillight);
    beacon.position.set(px, 2.26, 0);
    g.add(beacon);
  });

  return g;
}

/** Collectible spinning minted gold bullion coin with embossed relief face, reeded edge & chamfered rims. */
export function buildCoinMesh(mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.37, 0.37, 0.092, 36),
    [mats.coinEdge, mats.coinFace, mats.coinFace],
  );
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  // Subtle chamfered outer lip rings around both coin faces (leave beaded border unobstructed)
  [-0.04, 0.04].forEach((rz) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.362, 0.017, 10, 36), mats.coinEdge);
    rim.position.z = rz;
    g.add(rim);
  });
  return g;
}

/** Cached shared accent materials for power-up pickups so zero duplicate materials are allocated per chunk. */
let _powerupCopperMat: THREE.MeshPhysicalMaterial | null = null;
let _powerupWhiteMat: THREE.MeshPhysicalMaterial | null = null;
let _powerupCyanGlowMat: THREE.MeshBasicMaterial | null = null;
let _powerupRedGlowMat: THREE.MeshBasicMaterial | null = null;
let _powerupFlameInnerMat: THREE.MeshBasicMaterial | null = null;
let _powerupFlameOuterMat: THREE.MeshBasicMaterial | null = null;
let _powerupHaloMat: THREE.MeshBasicMaterial | null = null;

function ensurePowerupAccentMats() {
  if (!_powerupCopperMat) {
    _powerupCopperMat = new THREE.MeshPhysicalMaterial({
      color: 0xd97736,
      metalness: 0.9,
      roughness: 0.26,
      clearcoat: 0.45,
      envMapIntensity: 1.15,
    });
  }
  if (!_powerupWhiteMat) {
    _powerupWhiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f7fb,
      roughness: 0.34,
      metalness: 0.08,
      clearcoat: 0.4,
    });
  }
  if (!_powerupCyanGlowMat) {
    _powerupCyanGlowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    });
  }
  if (!_powerupRedGlowMat) {
    _powerupRedGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.92,
    });
  }
  if (!_powerupFlameInnerMat) {
    _powerupFlameInnerMat = new THREE.MeshBasicMaterial({
      color: 0xfff8d6,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }
  if (!_powerupFlameOuterMat) {
    _powerupFlameOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff6b14,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }
  if (!_powerupHaloMat) {
    _powerupHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfff3b0,
      transparent: true,
      opacity: 0.68,
    });
  }
  return {
    copper: _powerupCopperMat,
    white: _powerupWhiteMat,
    cyanGlow: _powerupCyanGlowMat,
    redGlow: _powerupRedGlowMat,
    flameInner: _powerupFlameInnerMat,
    flameOuter: _powerupFlameOuterMat,
    halo: _powerupHaloMat,
  };
}

/** High-detail composite 3D pickup models with photorealistic PBR materials matching HUD icons 1:1. */
export function buildPowerUpMesh(type: PowerUpType, mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  const acc = ensurePowerupAccentMats();

  // Slim beveled outer beacon ring + 4 cardinal ticks for crisp visibility at speed
  const haloColor =
    type === 'magnet'
      ? 0xfb7185
      : type === 'sneakers'
        ? 0x22d3ee
        : type === 'jetpack'
          ? 0xfb923c
          : type === 'hoverboard'
            ? 0x38bdf8
            : 0xfde047;
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.6, 0.026, 8, 36),
    new THREE.MeshBasicMaterial({ color: haloColor, transparent: true, opacity: 0.72 }),
  );
  g.add(halo);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.032), mats.powerupNozzleGunmetal);
    tick.position.set(Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0);
    tick.rotation.z = a + Math.PI / 2;
    g.add(tick);
  }

  if (type === 'magnet') {
    // Beveled extruded heavy-duty horseshoe electromagnet body
    const uOuterR = 0.34;
    const uInnerR = 0.16;
    const armH = 0.24;
    const uShape = new THREE.Shape();
    uShape.moveTo(-uOuterR, armH);
    uShape.lineTo(-uOuterR, 0);
    uShape.absarc(0, 0, uOuterR, Math.PI, Math.PI * 2, false);
    uShape.lineTo(uOuterR, armH);
    uShape.lineTo(uInnerR, armH);
    uShape.lineTo(uInnerR, 0);
    uShape.absarc(0, 0, uInnerR, Math.PI * 2, Math.PI, true);
    uShape.lineTo(-uInnerR, armH);
    uShape.closePath();
    const uGeo = new THREE.ExtrudeGeometry(uShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.02,
      bevelSegments: 3,
      curveSegments: 24,
    });
    uGeo.center();
    const core = new THREE.Mesh(uGeo, mats.powerupMagnetRed);
    core.position.y = -0.02;
    g.add(core);

    // Central machined gunmetal yoke brace + hex bolts
    const brace = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.075, 0.23, 2, 0.015), mats.powerupNozzleGunmetal);
    brace.position.set(0, 0.04, 0);
    g.add(brace);
    [-0.14, 0.14].forEach((bx) => {
      [-0.11, 0.11].forEach((bz) => {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.024, 6), mats.steel);
        bolt.rotation.x = Math.PI / 2;
        bolt.position.set(bx, 0.04, bz);
        g.add(bolt);
      });
    });

    // Wound copper induction coils + gunmetal end collars + pole shoes on both arms
    [-0.25, 0.25].forEach((ox, idx) => {
      for (let c = 0; c < 4; c++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.019, 8, 20), acc.copper);
        coil.rotation.x = Math.PI / 2;
        coil.position.set(ox, 0.02 + c * 0.038, 0);
        g.add(coil);
      }
      const collar = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.042, 0.23, 2, 0.01), mats.powerupNozzleGunmetal);
      collar.position.set(ox, 0.18, 0);
      g.add(collar);
      const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.21, 0.13, 0.22, 2, 0.016), mats.steel);
      shoe.position.set(ox, 0.265, 0);
      g.add(shoe);
      const polarityBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.026, 0.23),
        idx === 0 ? acc.cyanGlow : acc.redGlow,
      );
      polarityBar.position.set(ox, 0.28, 0);
      g.add(polarityBar);
    });

    // Soft electric magnetic field arc bridging the two pole tips
    const arcPts = [
      new THREE.Vector3(-0.18, 0.34, 0),
      new THREE.Vector3(-0.07, 0.42, 0.03),
      new THREE.Vector3(0.06, 0.39, -0.03),
      new THREE.Vector3(0.18, 0.34, 0),
    ];
    const arc = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 16, 0.012, 6, false),
      acc.cyanGlow,
    );
    g.add(arc);
  } else if (type === 'sneakers') {
    const shoeGroup = new THREE.Group();
    shoeGroup.rotation.y = Math.PI * 0.28;
    shoeGroup.position.set(0, -0.1, 0);

    // Sculpted side profile high-top sneaker last (+X forward -> rotated to align nicely)
    const uShape = new THREE.Shape();
    uShape.moveTo(-0.27, 0.08); // heel back bottom
    uShape.quadraticCurveTo(-0.3, 0.26, -0.2, 0.41); // Achilles heel counter & high cuff
    uShape.quadraticCurveTo(-0.08, 0.34, 0.01, 0.45); // ankle collar dip -> tall padded tongue
    uShape.quadraticCurveTo(0.1, 0.32, 0.24, 0.21); // sloped instep & vamp
    uShape.quadraticCurveTo(0.35, 0.16, 0.36, 0.075); // sleek rounded toe cap rocker
    uShape.lineTo(-0.27, 0.075);
    uShape.closePath();

    const uGeo = new THREE.ExtrudeGeometry(uShape, {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.025,
      bevelSegments: 4,
      curveSegments: 18,
    });
    uGeo.translate(0, 0, -0.1);
    const upper = new THREE.Mesh(uGeo, mats.powerupSneakerTech);
    shoeGroup.add(upper);

    // Sculpted white Boost-foam midsole wedge with arched shank & heel flare
    const mShape = new THREE.Shape();
    mShape.moveTo(-0.31, 0.02);
    mShape.lineTo(0.34, 0.02);
    mShape.quadraticCurveTo(0.39, 0.036, 0.39, 0.09);
    mShape.lineTo(0.35, 0.1);
    mShape.quadraticCurveTo(0.08, 0.08, -0.3, 0.125);
    mShape.closePath();
    const mGeo = new THREE.ExtrudeGeometry(mShape, {
      depth: 0.23,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.016,
      bevelSegments: 3,
      curveSegments: 16,
    });
    mGeo.translate(0, 0, -0.115);
    const midsole = new THREE.Mesh(mGeo, mats.sneakerMidsole);
    shoeGroup.add(midsole);

    // Dark vulcanized rubber lugged traction outsole + upturned toe bumper
    const oShape = new THREE.Shape();
    oShape.moveTo(-0.315, -0.012);
    oShape.lineTo(0.33, -0.012);
    oShape.quadraticCurveTo(0.4, 0.0, 0.405, 0.072);
    oShape.lineTo(0.38, 0.072);
    oShape.quadraticCurveTo(0.35, 0.022, 0.31, 0.022);
    oShape.lineTo(-0.315, 0.022);
    oShape.closePath();
    const oGeo = new THREE.ExtrudeGeometry(oShape, {
      depth: 0.235,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    oGeo.translate(0, 0, -0.1175);
    const outsole = new THREE.Mesh(oGeo, mats.sneakerOutsole);
    shoeGroup.add(outsole);

    // Visible glowing cyan heel air-cushion pod recessed in midsole
    const airPod = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.285, 16), acc.cyanGlow);
    airPod.rotation.x = Math.PI / 2;
    airPod.position.set(-0.19, 0.068, 0);
    shoeGroup.add(airPod);

    // Molded gunmetal TPU heel counter cage + woven heel pull-tab
    const heelCage = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.16, 0.275, 2, 0.024), mats.powerupNozzleGunmetal);
    heelCage.position.set(-0.22, 0.18, 0);
    shoeGroup.add(heelCage);
    const pullTab = new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.09, 0.07, 2, 0.012), acc.cyanGlow);
    pullTab.position.set(-0.23, 0.4, 0);
    pullTab.rotation.z = 0.28;
    shoeGroup.add(pullTab);

    // Padded collar rim + athletic side racing stripes + gold eyelets & tubular white laces
    const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.026, 8, 18), acc.white);
    collarRim.rotation.x = Math.PI / 2;
    collarRim.scale.set(1.22, 1.0, 1.0);
    collarRim.position.set(-0.1, 0.37, 0);
    shoeGroup.add(collarRim);

    [-0.14, 0.14].forEach((sz) => {
      const stripe = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.042, 0.018, 2, 0.008), acc.white);
      stripe.position.set(0.04, 0.18, sz);
      stripe.rotation.z = -0.34;
      shoeGroup.add(stripe);
    });
    for (let l = 0; l < 4; l++) {
      const lx = 0.05 + l * 0.058;
      const ly = 0.34 - l * 0.042;
      const lace = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.21, 8), acc.white);
      lace.rotation.x = Math.PI / 2;
      lace.position.set(lx, ly, 0);
      shoeGroup.add(lace);
      [-0.102, 0.102].forEach((ez) => {
        const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8), mats.powerupMultiplierGold);
        eye.rotation.x = Math.PI / 2;
        eye.position.set(lx, ly, ez);
        shoeGroup.add(eye);
      });
    }

    // Layered sculpted feathered aerodynamic wings wrapped in pearl-white feather PBR texture
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(-0.2, 0.08, -0.34, 0.24);
    wingShape.quadraticCurveTo(-0.26, 0.14, -0.2, 0.1);
    wingShape.quadraticCurveTo(-0.28, 0.07, -0.32, 0.02);
    wingShape.quadraticCurveTo(-0.21, 0.0, -0.14, -0.02);
    wingShape.quadraticCurveTo(-0.2, -0.07, -0.24, -0.11);
    wingShape.quadraticCurveTo(-0.1, -0.1, 0, -0.06);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(wingGeo, mats.powerupSneakerWing);
      wing.position.set(-0.14, 0.26, side * 0.13);
      wing.rotation.y = side * 0.42;
      wing.rotation.x = side * 0.08;
      shoeGroup.add(wing);
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 14), mats.powerupMultiplierGold);
      hinge.rotation.x = Math.PI / 2;
      hinge.position.set(-0.14, 0.25, side * 0.14);
      shoeGroup.add(hinge);
    });
    g.add(shoeGroup);
  } else if (type === 'jetpack') {
    const jp = new THREE.Group();
    jp.position.y = 0.04;

    // Classic cylindrical twin fuel tanks with rounded domes & welded flange seams
    const tankProfile = [
      new THREE.Vector2(0.001, 0.3),
      new THREE.Vector2(0.06, 0.285),
      new THREE.Vector2(0.104, 0.235),
      new THREE.Vector2(0.114, 0.17),
      new THREE.Vector2(0.114, -0.17),
      new THREE.Vector2(0.102, -0.225),
      new THREE.Vector2(0.056, -0.26),
    ];
    const tankGeo = new THREE.LatheGeometry(tankProfile, 22);

    // Classic machined rocket nozzle bell with slight outer cooling flange
    const bellProfile = [
      new THREE.Vector2(0.05, 0.0),
      new THREE.Vector2(0.042, -0.045),
      new THREE.Vector2(0.076, -0.14),
      new THREE.Vector2(0.098, -0.195),
      new THREE.Vector2(0.084, -0.195),
      new THREE.Vector2(0.036, -0.045),
    ];
    const bellGeo = new THREE.LatheGeometry(bellProfile, 20);

    // Twin main fuel cylinders + clamping rings + brass filler valves + canted bell nozzles
    [-0.175, 0.175].forEach((ox) => {
      const side = Math.sign(ox);
      const tank = new THREE.Mesh(tankGeo, mats.powerupJetpackHull);
      tank.position.set(ox, 0.05, 0.02);
      jp.add(tank);

      // Welded steel mounting collars around each cylinder
      [-0.08, 0.16].forEach((ry) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.013, 8, 22), mats.powerupNozzleGunmetal);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(ox, ry, 0.02);
        jp.add(ring);
      });

      // Real brass filler valve & hexagonal cap nut on top dome
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.05, 10), mats.policeBrass);
      neck.position.set(ox, 0.36, 0.02);
      jp.add(neck);
      const capNut = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.022, 6), mats.steel);
      capNut.position.set(ox, 0.39, 0.02);
      jp.add(capNut);

      // Machined thruster neck + slightly canted rocket bell nozzle (real rocket-belt vector angle)
      const nozzleGroup = new THREE.Group();
      nozzleGroup.position.set(ox, -0.2, 0.02);
      nozzleGroup.rotation.z = side * 0.1;
      const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.09, 14), mats.powerupNozzleGunmetal);
      elbow.position.y = 0.01;
      nozzleGroup.add(elbow);
      const bell = new THREE.Mesh(bellGeo, mats.powerupNozzleGunmetal);
      bell.position.y = -0.02;
      nozzleGroup.add(bell);
      [-0.1, -0.16].forEach((cy, idx) => {
        const coolRing = new THREE.Mesh(
          new THREE.TorusGeometry(idx === 0 ? 0.068 : 0.088, 0.009, 8, 18),
          mats.steel,
        );
        coolRing.rotation.x = Math.PI / 2;
        coolRing.position.y = cy;
        nozzleGroup.add(coolRing);
      });
      const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.22, 12), acc.flameInner);
      innerFlame.rotation.x = Math.PI;
      innerFlame.position.y = -0.29;
      const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.086, 0.32, 12), acc.flameOuter);
      outerFlame.rotation.x = Math.PI;
      outerFlame.position.y = -0.34;
      nozzleGroup.add(outerFlame, innerFlame);
      jp.add(nozzleGroup);

      // Iconic real rocket-belt curved tubular throttle control arm + ribbed rubber grip
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ox + side * 0.09, -0.11, 0.04),
        new THREE.Vector3(ox + side * 0.145, -0.18, -0.08),
        new THREE.Vector3(ox + side * 0.135, -0.21, -0.2),
      ]);
      const armTube = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.015, 8, false), mats.steel);
      jp.add(armTube);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.09, 10), mats.heroLeather);
      grip.rotation.x = Math.PI / 2 + 0.18;
      grip.position.set(ox + side * 0.134, -0.215, -0.23);
      jp.add(grip);

      // Curved braided copper fuel transfer hose from center valve block to each tank top
      const hose = new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.045, 0.25, -0.04),
            new THREE.Vector3(side * 0.11, 0.34, -0.04),
            new THREE.Vector3(ox, 0.34, 0.02),
          ]),
          10,
          0.013,
          6,
          false,
        ),
        acc.copper,
      );
      jp.add(hose);

      // Classic padded canvas/leather shoulder harness strap with brass buckle
      const strapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.115, 0.21, 0.12),
        new THREE.Vector3(side * 0.12, 0.26, 0.2),
        new THREE.Vector3(side * 0.12, 0.02, 0.22),
        new THREE.Vector3(side * 0.115, -0.16, 0.13),
      ]);
      const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 12, 0.018, 6, false), mats.heroStrap);
      jp.add(strap);
      const buckle = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.036, 0.02, 1, 0.005), mats.policeBrass);
      buckle.position.set(side * 0.12, 0.08, 0.225);
      jp.add(buckle);
    });

    // Center smaller nitrogen pressurization bottle (matte dark gunmetal) tucked between main tanks
    const n2Bottle = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.31, 8, 16), mats.powerupNozzleGunmetal);
    n2Bottle.position.set(0, 0.04, 0.0);
    jp.add(n2Bottle);
    const n2Valve = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.04, 0.07, 10), mats.policeBrass);
    n2Valve.position.set(0, 0.265, 0.0);
    jp.add(n2Valve);

    // Rigid steel horizontal mounting frame straps with hex bolts clamping all 3 cylinders together
    [-0.08, 0.16].forEach((sy) => {
      const bar = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.046, 0.19, 2, 0.01), mats.powerupNozzleGunmetal);
      bar.position.set(0, sy, 0.02);
      jp.add(bar);
      [-0.24, 0.0, 0.24].forEach((bx) => {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.215, 6), mats.steel);
        bolt.rotation.x = Math.PI / 2;
        bolt.position.set(bx, sy, 0.02);
        jp.add(bolt);
      });
    });

    // Stitched leather lumbar backplate behind the tanks
    const backPlate = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.38, 0.055, 2, 0.016), mats.heroLeather);
    backPlate.position.set(0, 0.03, 0.125);
    jp.add(backPlate);

    // Authentic round brass analog pressure gauge dial (white face + red needle, zero sci-fi glow)
    const gaugeCase = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.028, 18), mats.policeBrass);
    gaugeCase.rotation.x = Math.PI / 2;
    gaugeCase.position.set(0, 0.06, -0.095);
    jp.add(gaugeCase);
    const gaugeFace = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.008, 18), acc.white);
    gaugeFace.rotation.x = Math.PI / 2;
    gaugeFace.position.set(0, 0.06, -0.108);
    jp.add(gaugeFace);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.032, 0.005), acc.redGlow);
    needle.position.set(0.006, 0.067, -0.114);
    needle.rotation.z = -0.55;
    jp.add(needle);

    g.add(jp);
  } else if (type === 'multiplier') {
    // Chamfered 24k engraved octagonal medallion + dual precision gimbal rings + diamond finials
    const medallionGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.1, 8);
    const medallion = new THREE.Mesh(medallionGeo, mats.powerupMultiplierGold);
    medallion.rotation.x = Math.PI / 2;
    medallion.rotation.z = Math.PI / 8;
    g.add(medallion);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.032, 10, 8), mats.powerupNozzleGunmetal);
    bezel.rotation.z = Math.PI / 8;
    g.add(bezel);

    // Bold 3D raised 'X' cross bars on both faces for unmistakable multiplier silhouette
    [-0.062, 0.062].forEach((fz) => {
      [-Math.PI / 4, Math.PI / 4].forEach((rot) => {
        const bar = new THREE.Mesh(new RoundedBoxGeometry(0.062, 0.32, 0.028, 2, 0.008), acc.white);
        bar.position.z = fz;
        bar.rotation.z = rot;
        g.add(bar);
      });
    });

    // Tilted gyroscopic outer gimbal ring with 4 faceted diamond studs
    const gimbal = new THREE.Group();
    gimbal.rotation.set(Math.PI / 3.4, 0.28, 0);
    gimbal.add(new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.028, 10, 32), mats.powerupMultiplierGold));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), acc.white);
      stud.position.set(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0);
      gimbal.add(stud);
    }
    g.add(gimbal);
  } else {
    // Sculpted carbon-fiber twin-kicktail hoverboard pickup with under-deck repulsor pods
    const boardGroup = new THREE.Group();
    boardGroup.rotation.x = 0.26;
    boardGroup.rotation.z = 0.32;

    const hbShape = new THREE.Shape();
    hbShape.moveTo(-0.2, -0.34);
    hbShape.quadraticCurveTo(0, -0.49, 0.2, -0.34);
    hbShape.lineTo(0.21, 0.34);
    hbShape.quadraticCurveTo(0, 0.49, -0.21, 0.34);
    hbShape.closePath();
    const hbGeo = new THREE.ExtrudeGeometry(hbShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.016,
      bevelSegments: 3,
      curveSegments: 16,
    });
    hbGeo.rotateX(Math.PI / 2);
    hbGeo.center();
    const deck = new THREE.Mesh(hbGeo, mats.powerupHoverboardDeck);
    boardGroup.add(deck);

    // Gunmetal side rub-rails + nose/tail bumper guards
    [-0.22, 0.22].forEach((sx) => {
      const rail = new THREE.Mesh(new RoundedBoxGeometry(0.032, 0.058, 0.62, 2, 0.01), mats.powerupNozzleGunmetal);
      rail.position.set(sx, 0, 0);
      boardGroup.add(rail);
    });
    // Glowing top center traction rail
    const strip = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.02, 0.64, 2, 0.008), acc.cyanGlow);
    strip.position.set(0, 0.044, 0);
    boardGroup.add(strip);

    // Twin under-deck magnetic repulsor thruster pods + plasma hover rings
    [-0.22, 0.22].forEach((pz) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.112, 0.065, 16), mats.powerupNozzleGunmetal);
      pod.position.set(0, -0.062, pz);
      boardGroup.add(pod);
      const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.018, 8, 20), acc.cyanGlow);
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.set(0, -0.098, pz);
      boardGroup.add(glowRing);
    });
    g.add(boardGroup);
  }

  return g;
}

/**
 * Overhead railway catenary gantry spanning all 3 tracks with diagonal cross-bracing.
 */
export function buildCatenaryGantry(mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  [-5.15, 5.15].forEach((px) => {
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.34, 7.6, 0.34), mats.darkSteel);
    mast.position.set(px, 3.8, 0);
    g.add(mast);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.68, 0.8, 2, 0.06), mats.concrete);
    foot.position.set(px, 0.34, 0);
    g.add(foot);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.32, 0.32), mats.darkSteel);
  beam.position.set(0, 7.25, 0);
  g.add(beam);
  // Subtle truss top rail
  const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.12, 0.18), mats.steel);
  upperBeam.position.set(0, 7.58, 0);
  g.add(upperBeam);
  // Insulator bells above each of the 3 lanes
  [-2.7, 0, 2.7].forEach((lx) => {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.56, 10), mats.steel);
    ins.position.set(lx, 6.9, 0);
    g.add(ins);
  });
  return g;
}

/**
 * Detailed multi-part architectural city building with real photorealistic facade textures,
 * protruding stone plinth, horizontal cornice belt courses, parapet roof, HVAC & antennas.
 */
export function buildDetailedBuilding(
  mats: SharedMaterials,
  variant: number,
  width: number,
  height: number,
  depth: number,
  isSkyscraper: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const baseMat = mats.buildings[variant % mats.buildings.length];
  const trimMat = mats.buildingTrim;
  const roofMat = mats.buildingRoof;

  // Main textured mass (uses world-scaled UV box so windows stay square & crisp)
  const mainGeo = new THREE.BoxGeometry(width, height, depth);
  const uv = mainGeo.attributes.uv;
  const repXSide = Math.max(1, Math.round(depth / 7.5));
  const repXFront = Math.max(1, Math.round(width / 7.5));
  const repY = Math.max(1, Math.round(height / (isSkyscraper ? 12.5 : 10.5)));
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 vertices per face)
  for (let face = 0; face < 6; face++) {
    const rx = face < 2 ? repXSide : face >= 4 ? repXFront : 1;
    const ry = face === 2 || face === 3 ? 1 : repY;
    for (let v = 0; v < 4; v++) {
      const idx = face * 4 + v;
      uv.setXY(idx, uv.getX(idx) * rx, uv.getY(idx) * ry);
    }
  }
  uv.needsUpdate = true;

  const faceMats = [baseMat, baseMat, roofMat, roofMat, baseMat, baseMat];
  const body = new THREE.Mesh(mainGeo, faceMats);
  body.position.y = height * 0.5;
  body.receiveShadow = true;
  g.add(body);

  // Heavy ground-floor plinth ledge
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.36, 0.72, depth + 0.36),
    trimMat,
  );
  plinth.position.y = 0.36;
  g.add(plinth);

  // Projecting horizontal cornice belt courses dividing facade storeys
  const beltStep = isSkyscraper ? 9.5 : 5.4;
  for (let y = beltStep; y < height - 2.0; y += beltStep) {
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.42, 0.32, depth + 0.42),
      trimMat,
    );
    belt.position.y = y;
    g.add(belt);
  }

  // Ornate projecting top roof cornice & parapet wall
  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.68, 0.58, depth + 0.68),
    trimMat,
  );
  cornice.position.y = height + 0.14;
  g.add(cornice);

  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.2, 0.52, depth + 0.2),
    roofMat,
  );
  parapet.position.y = height + 0.62;
  g.add(parapet);

  // Rooftop mechanical penthouse, HVAC chillers & spire/antenna for real skyline silhouette
  const pentW = width * 0.38;
  const pentD = depth * 0.32;
  const pentH = isSkyscraper ? 3.2 : 2.1;
  const penthouse = new THREE.Mesh(
    new THREE.BoxGeometry(pentW, pentH, pentD),
    trimMat,
  );
  penthouse.position.set(width * 0.12, height + 0.7 + pentH * 0.5, depth * 0.14);
  g.add(penthouse);

  const hvac = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 1.05, 1.6),
    mats.darkSteel,
  );
  hvac.position.set(-width * 0.18, height + 1.0, -depth * 0.18);
  g.add(hvac);

  if (isSkyscraper) {
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.22, 6.2, 8),
      mats.steel,
    );
    spire.position.set(width * 0.12, height + pentH + 3.6, depth * 0.14);
    g.add(spire);
  } else {
    // Classic stone cornice overhang on lower storey for architectural depth
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.38, 0.22, depth + 0.38),
      trimMat,
    );
    awning.position.y = 3.8;
    g.add(awning);
  }

  return g;
}

/** Deterministic tiny PRNG for organic tree variation per segment. */
function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a tapered, organically curved wooden trunk or branch along a 3D Catmull-Rom curve
 * with continuous bark UVs and subtle radial furrow displacement.
 */
function makeTaperedBranchGeo(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegs: number,
  radialSegs: number,
  barkRipple: number,
  seed: number,
  uvLengthScale = 0.55,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const totalLen = curve.getLength();

  const tmp = new THREE.Vector3();
  const vtx = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, tmp);
    // Natural concave flare near base when radiusStart is wide
    const rBase = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(t, 0.85));
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const vCoord = t * totalLen * uvLengthScale;

    for (let j = 0; j <= radialSegs; j++) {
      const uFrac = j / radialSegs;
      const theta = uFrac * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      // Organic longitudinal bark ridges & subtle swell knots
      const ridge =
        1.0 +
        barkRipple *
          (Math.sin(theta * 5 + t * 4.5 + seed) * 0.55 +
            Math.cos(theta * 3 - t * 8.0 + seed * 1.7) * 0.45);
      const r = rBase * ridge;

      vtx.x = tmp.x + r * (cosT * N.x + sinT * B.x);
      vtx.y = tmp.y + r * (cosT * N.y + sinT * B.y);
      vtx.z = tmp.z + r * (cosT * N.z + sinT * B.z);

      positions.push(vtx.x, vtx.y, vtx.z);
      uvs.push(uFrac, vCoord);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const _leafCardGeoCache: THREE.BufferGeometry[] = [];
/** Gently cupped/arched leaf-sprig quad so cards look full and volumetric from every camera angle. */
function getCuppedLeafCardGeo(archIdx: number): THREE.BufferGeometry {
  if (_leafCardGeoCache.length === 0) {
    for (let k = 0; k < 2; k++) {
      const g = new THREE.PlaneGeometry(1.0, 1.0, 2, 2);
      const pos = g.attributes.position;
      const bend = k === 0 ? 0.19 : 0.28;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = -bend * (x * x + y * y) * 1.9 + (k === 1 ? y * 0.08 : 0);
        pos.setZ(i, z);
      }
      g.computeVertexNormals();
      _leafCardGeoCache.push(g);
    }
  }
  return _leafCardGeoCache[archIdx % _leafCardGeoCache.length];
}

let _soilMatCache: THREE.MeshStandardMaterial | null = null;
let _curbMatCache: THREE.MeshStandardMaterial | null = null;

/**
 * Photorealistic urban oak/maple street tree with grounded soil tree bed, flared root buttresses,
 * curved gnarled bark trunk, multi-level diverging wooden limbs & twigs, and layered
 * alpha-cutout oak+maple leaf-sprig cards (zero low-poly spheres).
 */
export function buildStylizedTree(
  mats: SharedMaterials,
  variant: number,
  castShadow = false,
): THREE.Group {
  const g = new THREE.Group();
  const rng = mulberry32(variant * 137 + 193);
  const barkMat = mats.bark;
  const sunlitLeaf = mats.foliageCards[0];
  const midLeaf = mats.foliageCards[1];
  const darkLeaf = mats.foliageCards[2];

  // 5 distinct natural urban street-tree silhouettes using the exact existing textures:
  // 0: Spreading old oak (thick gnarled trunk, broad low-forking umbrella crown)
  // 1: Tall tiered chestnut (sturdy straight trunk, two full broadleaf crown tiers)
  // 2: Multi-stem twin linden (diverging twin trunks from base, double-lobed lush crown)
  // 3: Graceful curved elm (leaning trunk, tall arching vase-shaped limbs & airy canopy)
  // 4: Compact young park maple (thin shorter trunk, dense rounded low canopy)
  const archetype = Math.abs(variant) % 5;

  // Grounded stone planter ring + dark mulched soil bed scaled to trunk footprint
  if (!_soilMatCache) {
    _soilMatCache = new THREE.MeshStandardMaterial({
      color: 0x3b2c1e,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.08,
    });
  }
  if (!_curbMatCache) {
    _curbMatCache = new THREE.MeshStandardMaterial({
      color: 0x8d8982,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.16,
    });
  }
  const bedSize =
    archetype === 0 ? 1.82 : archetype === 1 ? 1.62 : archetype === 2 ? 1.72 : archetype === 4 ? 1.3 : 1.56;
  const soilBed = new THREE.Mesh(new THREE.BoxGeometry(bedSize, 0.06, bedSize), _soilMatCache);
  soilBed.position.y = 0.03;
  soilBed.receiveShadow = true;
  g.add(soilBed);

  const curbLen = bedSize + 0.18;
  const curbHalf = bedSize * 0.5 + 0.03;
  const curbFrameGeo = new THREE.BoxGeometry(curbLen, 0.09, 0.12);
  const curbSideGeo = new THREE.BoxGeometry(0.12, 0.09, Math.max(0.4, bedSize - 0.06));
  const cN = new THREE.Mesh(curbFrameGeo, _curbMatCache);
  cN.position.set(0, 0.045, curbHalf);
  const cS = new THREE.Mesh(curbFrameGeo, _curbMatCache);
  cS.position.set(0, 0.045, -curbHalf);
  const cE = new THREE.Mesh(curbSideGeo, _curbMatCache);
  cE.position.set(curbHalf, 0.045, 0);
  const cW = new THREE.Mesh(curbSideGeo, _curbMatCache);
  cW.position.set(-curbHalf, 0.045, 0);
  g.add(cN, cS, cE, cW);

  const crownAnchors: Array<{ pos: THREE.Vector3; radius: number; tier: 0 | 1 | 2 }> = [];
  const apexTips: Array<{ pos: THREE.Vector3; radius: number; spread: number }> = [];

  const addRoots = (count: number, baseR: number, maxSpread: number, seedOffset: number) => {
    for (let r = 0; r < count; r++) {
      const ang = (r / count) * Math.PI * 2 + (rng() - 0.5) * 0.48;
      const spread = maxSpread * (0.78 + rng() * 0.34);
      const rootPts = [
        new THREE.Vector3(Math.cos(ang) * baseR * 0.38, 0.55 + rng() * 0.25, Math.sin(ang) * baseR * 0.38),
        new THREE.Vector3(Math.cos(ang) * spread * 0.55, 0.22, Math.sin(ang) * spread * 0.55),
        new THREE.Vector3(Math.cos(ang) * spread, -0.02, Math.sin(ang) * spread),
      ];
      const rootMesh = new THREE.Mesh(
        makeTaperedBranchGeo(rootPts, baseR * 0.36, 0.04, 5, 6, 0.085, variant * 5 + r * 2.1 + seedOffset, 0.9),
        barkMat,
      );
      rootMesh.receiveShadow = true;
      g.add(rootMesh);
    }
  };

  if (archetype === 2) {
    // Twin / Multi-stem linden splitting low from a thick root collar
    addRoots(6, 0.38, 0.72, 1.3);
    for (let tIdx = 0; tIdx < 2; tIdx++) {
      const dirSign = tIdx === 0 ? -1 : 1;
      const yaw = (variant * 0.9 + (rng() - 0.5) * 0.5);
      const splayX = Math.cos(yaw) * dirSign * (0.78 + rng() * 0.36);
      const splayZ = Math.sin(yaw) * dirSign * (0.58 + rng() * 0.32);
      const forkY = 2.45 + rng() * 0.72 + tIdx * 0.38;
      const rStart = tIdx === 0 ? 0.27 + rng() * 0.05 : 0.22 + rng() * 0.05;
      const rMid = rStart * 0.56;

      const stemPts = [
        new THREE.Vector3(dirSign * 0.08, -0.05, 0),
        new THREE.Vector3(splayX * 0.32, forkY * 0.38, splayZ * 0.32),
        new THREE.Vector3(splayX * 0.76, forkY * 0.75, splayZ * 0.76),
        new THREE.Vector3(splayX, forkY, splayZ),
      ];
      const stemMesh = new THREE.Mesh(
        makeTaperedBranchGeo(stemPts, rStart, rMid, 9, 8, 0.09, variant * 4.3 + tIdx * 7.1, 0.55),
        barkMat,
      );
      stemMesh.castShadow = castShadow;
      stemMesh.receiveShadow = true;
      g.add(stemMesh);

      const subLeaderTip = new THREE.Vector3(
        splayX + dirSign * (0.2 + rng() * 0.28),
        forkY + 1.55 + rng() * 0.55,
        splayZ + (rng() - 0.5) * 0.35,
      );
      const leaderMesh = new THREE.Mesh(
        makeTaperedBranchGeo([stemPts[3], subLeaderTip], rMid * 0.9, 0.048, 5, 6, 0.06, variant + tIdx * 9, 0.7),
        barkMat,
      );
      leaderMesh.castShadow = castShadow;
      g.add(leaderMesh);
      crownAnchors.push({ pos: subLeaderTip.clone().add(new THREE.Vector3(0, 0.2, 0)), radius: 0.98 + rng() * 0.16, tier: 0 });
      crownAnchors.push({ pos: subLeaderTip.clone().add(new THREE.Vector3(0, -0.45, 0)), radius: 0.92, tier: 2 });
      apexTips.push({ pos: subLeaderTip, radius: 1.08, spread: 0.36 });

      const limbCount = 4;
      for (let b = 0; b < limbCount; b++) {
        const az = (b / limbCount) * Math.PI * 2 + yaw + tIdx * 0.8 + (rng() - 0.5) * 0.4;
        const reach = 1.05 + rng() * 0.48;
        const basePt = stemPts[3].clone().add(new THREE.Vector3(0, -0.25 + (b % 2) * 0.2, 0));
        const midPt = new THREE.Vector3(
          basePt.x + Math.cos(az) * reach * 0.56,
          basePt.y + 0.55 + rng() * 0.32,
          basePt.z + Math.sin(az) * reach * 0.56,
        );
        const tipPt = new THREE.Vector3(
          basePt.x + Math.cos(az) * reach,
          basePt.y + 0.98 + rng() * 0.58,
          basePt.z + Math.sin(az) * reach,
        );
        const limbMesh = new THREE.Mesh(
          makeTaperedBranchGeo([basePt, midPt, tipPt], rMid * 0.72, 0.036, 5, 6, 0.06, variant * 13 + tIdx * 23 + b, 0.75),
          barkMat,
        );
        limbMesh.castShadow = castShadow;
        g.add(limbMesh);
        crownAnchors.push({ pos: tipPt, radius: 0.94 + rng() * 0.2, tier: b % 2 === 0 ? 1 : 0 });
        crownAnchors.push({ pos: midPt.clone().add(new THREE.Vector3(0, 0.25, 0)), radius: 0.86, tier: 2 });
      }
    }
  } else {
    // Configure per-archetype geometry ratios for dramatic visual variety
    let rBase = 0.36;
    let rFork = 0.17;
    let forkY = 2.85;
    let leaderH = 1.9;
    let leanMag = 0.34;
    let limbCount = 5;
    let reachMin = 1.45;
    let reachSpan = 0.52;
    let limbRise = 1.25;
    let cardBaseRadius = 1.05;
    let rootCount = 5;
    let rootSpread = 0.65;

    if (archetype === 0) {
      // Spreading Old Oak: massive trunk, wide flat umbrella canopy
      rBase = 0.44 + rng() * 0.09;
      rFork = 0.22 + rng() * 0.04;
      forkY = 2.25 + rng() * 0.48;
      leaderH = 1.45 + rng() * 0.42;
      leanMag = 0.46;
      limbCount = 6;
      reachMin = 1.72;
      reachSpan = 0.68;
      limbRise = 0.92;
      cardBaseRadius = 1.18;
      rootCount = 6;
      rootSpread = 0.82;
    } else if (archetype === 1) {
      // Tall Tiered Chestnut: sturdy upright trunk, full broad lower tier + lush domed upper tier
      rBase = 0.35 + rng() * 0.07;
      rFork = 0.17 + rng() * 0.03;
      forkY = 2.95 + rng() * 0.55;
      leaderH = 2.65 + rng() * 0.58;
      leanMag = 0.22;
      limbCount = 5;
      reachMin = 1.48;
      reachSpan = 0.44;
      limbRise = 0.72;
      cardBaseRadius = 1.08;
      rootCount = 5;
      rootSpread = 0.72;
    } else if (archetype === 3) {
      // Graceful Curved Elm: expressive trunk arc, high vase-shaped arching crown
      rBase = 0.32 + rng() * 0.06;
      rFork = 0.15 + rng() * 0.03;
      forkY = 3.05 + rng() * 0.65;
      leaderH = 2.25 + rng() * 0.6;
      leanMag = 0.78;
      limbCount = 5;
      reachMin = 1.55;
      reachSpan = 0.62;
      limbRise = 1.55;
      cardBaseRadius = 1.04;
      rootCount = 5;
      rootSpread = 0.7;
    } else {
      // Compact Young Park Maple: shorter, thinner trunk, dense rounded low foliage
      rBase = 0.21 + rng() * 0.05;
      rFork = 0.105 + rng() * 0.02;
      forkY = 1.95 + rng() * 0.52;
      leaderH = 1.35 + rng() * 0.45;
      leanMag = 0.28;
      limbCount = 5;
      reachMin = 0.98;
      reachSpan = 0.38;
      limbRise = 1.02;
      cardBaseRadius = 0.92;
      rootCount = 4;
      rootSpread = 0.48;
    }

    const leanAngle = rng() * Math.PI * 2;
    const leanX = Math.cos(leanAngle) * (0.3 + rng() * 0.7) * leanMag;
    const leanZ = Math.sin(leanAngle) * (0.3 + rng() * 0.7) * leanMag;
    const midSwayX = (rng() - 0.5) * (archetype === 3 ? 0.36 : 0.18);
    const midSwayZ = (rng() - 0.5) * (archetype === 3 ? 0.32 : 0.16);

    const trunkPts = [
      new THREE.Vector3(0, -0.05, 0),
      new THREE.Vector3(leanX * 0.28, forkY * 0.32, leanZ * 0.28),
      new THREE.Vector3(leanX * 0.68 + midSwayX, forkY * 0.68, leanZ * 0.65 + midSwayZ),
      new THREE.Vector3(leanX, forkY, leanZ),
    ];
    const trunkMesh = new THREE.Mesh(
      makeTaperedBranchGeo(trunkPts, rBase, rFork, 10, 10, archetype === 0 ? 0.13 : 0.085, variant * 3.1, 0.55),
      barkMat,
    );
    trunkMesh.castShadow = castShadow;
    trunkMesh.receiveShadow = true;
    g.add(trunkMesh);

    addRoots(rootCount, rBase, rootSpread, 0);

    // Central leader shaping peak height
    const leaderTip = new THREE.Vector3(
      leanX + (rng() - 0.5) * (archetype === 1 ? 0.38 : 0.55),
      forkY + leaderH,
      leanZ + (rng() - 0.5) * (archetype === 1 ? 0.38 : 0.55),
    );
    const leaderPts = [
      new THREE.Vector3(leanX, forkY - 0.18, leanZ),
      new THREE.Vector3(
        leanX + (leaderTip.x - leanX) * 0.4 + (rng() - 0.5) * 0.2,
        forkY + leaderH * 0.48,
        leanZ + (leaderTip.z - leanZ) * 0.4 + (rng() - 0.5) * 0.18,
      ),
      leaderTip,
    ];
    const leaderMesh = new THREE.Mesh(
      makeTaperedBranchGeo(leaderPts, rFork * 0.88, 0.045, 6, 7, 0.07, variant * 7.3, 0.65),
      barkMat,
    );
    leaderMesh.castShadow = castShadow;
    g.add(leaderMesh);

    crownAnchors.push({ pos: leaderTip.clone().add(new THREE.Vector3(0, 0.2, 0)), radius: cardBaseRadius * 1.05, tier: 0 });
    crownAnchors.push({ pos: leaderTip.clone().add(new THREE.Vector3(0, -0.58, 0)), radius: cardBaseRadius * 0.92, tier: 2 });
    if (archetype === 1) {
      // Full upper-tier whorl around the central leader creates a lush tiered chestnut crown
      const upperBase = leaderPts[1].clone();
      const upperCount = 4;
      for (let u = 0; u < upperCount; u++) {
        const uAz = (u / upperCount) * Math.PI * 2 + variant * 0.85 + (rng() - 0.5) * 0.35;
        const uReach = 0.95 + rng() * 0.4;
        const uStart = upperBase.clone().add(new THREE.Vector3(0, (u % 2) * 0.28 - 0.1, 0));
        const uMid = new THREE.Vector3(
          uStart.x + Math.cos(uAz) * uReach * 0.55,
          uStart.y + 0.56 + rng() * 0.22,
          uStart.z + Math.sin(uAz) * uReach * 0.55,
        );
        const uTip = new THREE.Vector3(
          uStart.x + Math.cos(uAz) * uReach,
          uStart.y + 0.96 + rng() * 0.36,
          uStart.z + Math.sin(uAz) * uReach,
        );
        const uMesh = new THREE.Mesh(
          makeTaperedBranchGeo([uStart, uMid, uTip], rFork * 0.56, 0.032, 5, 5, 0.06, variant * 19 + u, 0.72),
          barkMat,
        );
        uMesh.castShadow = castShadow;
        g.add(uMesh);
        crownAnchors.push({ pos: uTip, radius: cardBaseRadius * 0.96, tier: 0 });
        crownAnchors.push({ pos: uMid.clone().add(new THREE.Vector3(0, 0.22, 0)), radius: cardBaseRadius * 0.86, tier: 1 });
      }
    }
    apexTips.push({ pos: leaderTip, radius: 1.18, spread: 0.46 });

    // Primary diverging limbs + forked secondary twigs
    for (let b = 0; b < limbCount; b++) {
      const az = (b / limbCount) * Math.PI * 2 + variant * 0.62 + (rng() - 0.5) * 0.38;
      const reach = reachMin + rng() * reachSpan;
      const startY =
        archetype === 1
          ? forkY - 0.28 + (b % 2) * 0.22 + rng() * 0.12
          : forkY - 0.38 + (b % 2) * 0.28 + rng() * 0.18;
      const startPt = new THREE.Vector3(leanX * 0.92, startY, leanZ * 0.92);
      const midPt = new THREE.Vector3(
        startPt.x + Math.cos(az) * reach * 0.55,
        startY + limbRise * (archetype === 3 ? 0.68 : 0.56) + rng() * 0.28,
        startPt.z + Math.sin(az) * reach * 0.55,
      );
      const droop = archetype === 3 ? -0.18 + rng() * 0.28 : archetype === 0 ? rng() * 0.25 : 0.26 + rng() * 0.32;
      const tipPt = new THREE.Vector3(
        startPt.x + Math.cos(az) * reach,
        startY + limbRise + droop,
        startPt.z + Math.sin(az) * reach,
      );

      const limbMesh = new THREE.Mesh(
        makeTaperedBranchGeo([startPt, midPt, tipPt], rFork * 0.76, 0.036, 6, 6, 0.065, variant * 11 + b, 0.7),
        barkMat,
      );
      limbMesh.castShadow = castShadow;
      g.add(limbMesh);

      crownAnchors.push({ pos: tipPt.clone(), radius: cardBaseRadius * (0.95 + rng() * 0.2), tier: 1 });
      crownAnchors.push({ pos: midPt.clone().add(new THREE.Vector3(0, 0.28, 0)), radius: cardBaseRadius * 0.88, tier: 2 });

      const subCount = 2;
      for (let s = 0; s < subCount; s++) {
        const subAz = az + (s === 0 ? -0.6 : 0.6) + (rng() - 0.5) * 0.3;
        const subLen = (archetype === 0 ? 0.88 : archetype === 1 ? 0.76 : 0.7) + rng() * 0.34;
        const forkBase = s === 0 ? midPt.clone().lerp(tipPt, 0.28) : midPt.clone().lerp(tipPt, 0.56);
        const subTip = new THREE.Vector3(
          forkBase.x + Math.cos(subAz) * subLen,
          forkBase.y + (archetype === 0 ? 0.28 : archetype === 1 ? 0.44 : 0.38) + rng() * 0.42,
          forkBase.z + Math.sin(subAz) * subLen,
        );
        const subMesh = new THREE.Mesh(
          makeTaperedBranchGeo([forkBase, subTip], 0.055, 0.022, 3, 5, 0.04, b * 17 + s, 0.9),
          barkMat,
        );
        g.add(subMesh);
        crownAnchors.push({
          pos: subTip,
          radius: cardBaseRadius * (0.86 + rng() * 0.22),
          tier: s === 1 || subTip.y > forkY + leaderH * 0.65 ? 0 : 1,
        });
      }
    }
  }

  // Populate cupped alpha-cutout fine-leaved cards richly around every branch tip
  crownAnchors.forEach((anchor, idx) => {
    const cardsPerAnchor = anchor.tier === 2 ? 3 : 4;
    for (let c = 0; c < cardsPerAnchor; c++) {
      const theta = (c / cardsPerAnchor) * Math.PI * 2 + rng() * 1.4;
      const offsetR = anchor.tier === 2 ? 0.2 + rng() * 0.26 : 0.22 + rng() * 0.42;
      const cx = anchor.pos.x + Math.cos(theta) * offsetR;
      const cy = anchor.pos.y + (rng() - 0.42) * 0.5;
      const cz = anchor.pos.z + Math.sin(theta) * offsetR;

      const mat =
        anchor.tier === 0
          ? sunlitLeaf
          : anchor.tier === 2
            ? darkLeaf
            : c === 0 && rng() > 0.52
              ? sunlitLeaf
              : midLeaf;

      const card = new THREE.Mesh(getCuppedLeafCardGeo(idx + c), mat);
      const scale = anchor.radius * (1.36 + rng() * 0.46);
      // Slight per-card aspect stretch adds organic sprig diversity
      const aspectX = 0.88 + rng() * 0.26;
      const aspectY = 0.88 + rng() * 0.28;
      card.scale.set(scale * aspectX, scale * aspectY, scale);
      card.position.set(cx, cy, cz);

      card.lookAt(
        cx + cx * 1.05 + (rng() - 0.5) * 0.9,
        cy + 0.55 + (rng() - 0.4) * 1.0,
        cz + cz * 1.05 + (rng() - 0.5) * 0.9,
      );
      card.rotateZ(rng() * Math.PI * 2);
      card.rotateX((rng() - 0.5) * 0.55);
      card.castShadow = castShadow && anchor.tier !== 2;
      card.receiveShadow = true;
      g.add(card);
    }
  });

  // Extra top crown apex cards so every tree silhouette stays crisp against the golden sky
  for (const apex of apexTips) {
    for (let top = 0; top < 4; top++) {
      const a = (top / 4) * Math.PI * 2 + rng() * 0.5;
      const apexCard = new THREE.Mesh(getCuppedLeafCardGeo(top), top < 3 ? sunlitLeaf : midLeaf);
      const s = apex.radius + rng() * 0.34;
      apexCard.scale.set(s, s, s);
      apexCard.position.set(
        apex.pos.x + Math.cos(a) * apex.spread,
        apex.pos.y + 0.32 + rng() * 0.34,
        apex.pos.z + Math.sin(a) * apex.spread,
      );
      apexCard.rotation.set(
        -0.35 + (rng() - 0.5) * 0.7,
        a + rng() * Math.PI,
        rng() * Math.PI * 2,
      );
      apexCard.receiveShadow = true;
      g.add(apexCard);
    }
  }

  return g;
}

/** Fluffy sunlit volumetric-style cloud cluster (unused when photographic sky backdrop active). */
export function buildCloudCluster(): THREE.Group {
  return new THREE.Group();
}

/**
 * Photorealistic golden-hour sky dome + curved cumulus cloud horizon backdrop
 * blending seamlessly into atmospheric sunset fog.
 */
export function buildSkyDome(tex?: ProceduralTextureSet): THREE.Mesh {
  const geo = new THREE.SphereGeometry(280, 26, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1f6bb3) },
      midColor: { value: new THREE.Color(0x7cb9e4) },
      horizonColor: { value: new THREE.Color(0xf1cfa0) },
      sunDir: { value: new THREE.Vector3(-0.32, 0.24, -0.91).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(vWorldPos.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.30, h));
        col = mix(col, topColor, smoothstep(0.26, 0.85, h));
        float sunAmt = max(dot(normalize(vWorldPos), sunDir), 0.0);
        col += vec3(1.0, 0.90, 0.68) * pow(sunAmt, 20.0) * 0.58;
        col += vec3(1.0, 0.98, 0.90) * pow(sunAmt, 260.0) * 1.15;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);

  if (tex) {
    // Curved panoramic sky photo canvas soaring above the distant skyline
    const arcGeo = new THREE.CylinderGeometry(235, 235, 140, 32, 1, true, Math.PI * 0.68, Math.PI * 0.64);
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      fog: false,
    });
    const arc = new THREE.Mesh(arcGeo, arcMat);
    arc.position.set(0, 62, 0);
    arc.visible = false;
    mesh.add(arc);
    tex.onSkyReady((t) => {
      arcMat.map = t;
      arcMat.needsUpdate = true;
      arc.visible = true;
    });
  }

  return mesh;
}
