import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TRAIN_BODY_LENGTH, TRAIN_HEIGHT, TRAIN_WIDTH } from './rules';

export interface LoadedModelPack {
  trains: THREE.Group[]; // glossy clearcoat trains normalized to fit collision boxes
  trainForRamp: THREE.Group[]; // subway/city cars best paired with a roof ramp
  buildings: THREE.Group[];
  skyscrapers: THREE.Group[];
  lowBarrier: THREE.Group | null;
  tallBarrier: THREE.Group | null;
  lampDouble: THREE.Group | null;
  trees: THREE.Group[];
  ready: boolean;
}

const TRAIN_PATHS = [
  '/models/train/train-electric-subway-a.glb',
  '/models/train/train-electric-city-a.glb',
  '/models/train/train-electric-bullet-a.glb',
  '/models/train/train-diesel-a.glb',
  '/models/train/train-carriage-container-red.glb',
  '/models/train/train-carriage-container-blue.glb',
  '/models/train/train-tram-modern.glb',
  '/models/train/train-electric-subway-b.glb',
];

const BUILDING_PATHS = [
  '/models/city/building-a.glb',
  '/models/city/building-b.glb',
  '/models/city/building-d.glb',
  '/models/city/building-f.glb',
  '/models/city/building-g.glb',
];

const SKYSCRAPER_PATHS = [
  '/models/city/building-skyscraper-a.glb',
  '/models/city/building-skyscraper-b.glb',
];

const TREE_PATHS = [
  '/models/nature/tree_detailed.glb',
  '/models/nature/tree_oak.glb',
];

function normalizeBottomCenter(
  obj: THREE.Object3D,
  targetSize: { width?: number; height?: number; length?: number; uniformMax?: number },
  castShadow: boolean,
  receiveShadow: boolean,
): THREE.Group {
  const wrapper = new THREE.Group();
  const inner = obj.clone(true);

  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // Center X & Z and place bottom flush at y = 0
  inner.position.set(-center.x, -box.min.y, -center.z);

  const holder = new THREE.Group();
  holder.add(inner);

  if (targetSize.width && targetSize.height && targetSize.length) {
    const sx = size.x > 0.001 ? targetSize.width / size.x : 1;
    const sy = size.y > 0.001 ? targetSize.height / size.y : 1;
    const sz = size.z > 0.001 ? targetSize.length / size.z : 1;
    holder.scale.set(sx, sy, sz);
  } else if (targetSize.height) {
    const s = size.y > 0.001 ? targetSize.height / size.y : 1;
    holder.scale.setScalar(s);
  } else if (targetSize.width) {
    const s = size.x > 0.001 ? targetSize.width / size.x : 1;
    holder.scale.setScalar(s);
  } else if (targetSize.uniformMax) {
    const m = Math.max(size.x, size.y, size.z, 0.001);
    holder.scale.setScalar(targetSize.uniformMax / m);
  }

  holder.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = castShadow;
      m.receiveShadow = receiveShadow;
    }
  });

  wrapper.add(holder);
  return wrapper;
}

/**
 * Upgrade a loaded train GLB's materials to glossy clearcoat MeshPhysicalMaterial
 * so sunlight and golden rim light shimmer across the car roofs and rounded sides.
 */
function upgradeTrainMaterials(group: THREE.Group, maxAniso: number): void {
  group.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const upgraded = srcMats.map((raw) => {
      const std = raw as THREE.MeshStandardMaterial;
      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        std.map.anisotropy = Math.min(8, maxAniso);
        std.map.needsUpdate = true;
      }
      const isWheelOrDark = /wheel|bogie|metal|dark/i.test(std.name || '');
      const phys = new THREE.MeshPhysicalMaterial({
        color: std.map ? 0xcfd4dc : std.color.clone().multiplyScalar(0.88),
        map: std.map || null,
        roughness: isWheelOrDark ? 0.54 : 0.28,
        metalness: isWheelOrDark ? 0.58 : 0.22,
        clearcoat: isWheelOrDark ? 0.0 : 0.96,
        clearcoatRoughness: 0.1,
        envMapIntensity: isWheelOrDark ? 0.65 : 1.05,
      });
      return phys;
    });
    mesh.material = Array.isArray(mesh.material) ? upgraded : upgraded[0];
  });
}

function tuneStandardMaterials(
  group: THREE.Group,
  maxAniso: number,
  roughness = 0.78,
  tintHex = 0xe2e4e8,
  envIntensity = 0.35,
): void {
  group.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = srcMats.map((raw) => {
      const std = (raw as THREE.MeshStandardMaterial).clone();
      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        std.map.anisotropy = Math.min(8, maxAniso);
        std.color.setHex(tintHex);
      } else {
        std.color.multiply(new THREE.Color(tintHex));
      }
      std.roughness = Math.max(roughness, std.roughness ?? roughness);
      std.metalness = Math.min(0.42, std.metalness ?? 0.06);
      std.envMapIntensity = envIntensity;
      return std;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  });
}

/** Kenney Nature trees use very pale mint/cream colors; shift them to lush green foliage & warm bark. */
function tintTreeMaterials(group: THREE.Group, variantIdx: number): void {
  const leafPalette = [0x3d8b40, 0x4e9a3d, 0x2f7539];
  const leafHex = leafPalette[variantIdx % leafPalette.length];
  group.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = srcMats.map((raw) => {
      const std = (raw as THREE.MeshStandardMaterial).clone();
      const matName = `${std.name || ''} ${mesh.name || ''}`.toLowerCase();
      const isWood =
        /wood|bark|trunk|stem/i.test(matName) ||
        (std.color.r > std.color.g * 0.96 && std.color.r > std.color.b);
      std.color.setHex(isWood ? 0x6b4b32 : leafHex);
      std.roughness = isWood ? 0.92 : 0.84;
      std.metalness = 0.0;
      std.envMapIntensity = 0.25;
      return std;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  });
}

async function safeLoadGltf(loader: GLTFLoader, url: string): Promise<THREE.Group | null> {
  try {
    const gltf = await loader.loadAsync(url);
    return gltf.scene;
  } catch (err) {
    console.warn('[assets] Failed to load', url, err);
    return null;
  }
}

export function createEmptyModelPack(): LoadedModelPack {
  return {
    trains: [],
    trainForRamp: [],
    buildings: [],
    skyscrapers: [],
    lowBarrier: null,
    tallBarrier: null,
    lampDouble: null,
    trees: [],
    ready: false,
  };
}

export async function loadCC0Models(
  maxAniso: number,
  castShadow: boolean,
): Promise<LoadedModelPack> {
  const loader = new GLTFLoader();
  const pack = createEmptyModelPack();

  const [
    trainRaws,
    buildingRaws,
    skyRaws,
    lowBarrierRaw,
    tallBarrierRaw,
    lampRaw,
    treeRaws,
  ] = await Promise.all([
    Promise.all(TRAIN_PATHS.map((p) => safeLoadGltf(loader, p))),
    Promise.all(BUILDING_PATHS.map((p) => safeLoadGltf(loader, p))),
    Promise.all(SKYSCRAPER_PATHS.map((p) => safeLoadGltf(loader, p))),
    safeLoadGltf(loader, '/models/urban/detail-barrier-type-a.glb'),
    safeLoadGltf(loader, '/models/urban/detail-barrier-strong-type-a.glb'),
    safeLoadGltf(loader, '/models/urban/detail-light-double.glb'),
    Promise.all(TREE_PATHS.map((p) => safeLoadGltf(loader, p))),
  ]);

  trainRaws.forEach((raw, idx) => {
    if (!raw) return;
    // Slight stretch to fit our crisp 3-lane subway physical collider cleanly
    const norm = normalizeBottomCenter(
      raw,
      { width: TRAIN_WIDTH, height: TRAIN_HEIGHT, length: TRAIN_BODY_LENGTH },
      castShadow,
      true,
    );
    upgradeTrainMaterials(norm, maxAniso);
    pack.trains.push(norm);
    if (idx === 0 || idx === 1 || idx === 2 || idx === 7) {
      pack.trainForRamp.push(norm);
    }
  });

  buildingRaws.forEach((raw) => {
    if (!raw) return;
    const norm = normalizeBottomCenter(raw, { height: 11.5 }, false, true);
    tuneStandardMaterials(norm, maxAniso, 0.82, 0xd8cfc4, 0.28);
    pack.buildings.push(norm);
  });

  skyRaws.forEach((raw) => {
    if (!raw) return;
    const norm = normalizeBottomCenter(raw, { height: 28.0 }, false, true);
    tuneStandardMaterials(norm, maxAniso, 0.72, 0xcbd5e1, 0.34);
    pack.skyscrapers.push(norm);
  });

  if (lowBarrierRaw) {
    const norm = normalizeBottomCenter(
      lowBarrierRaw,
      { width: 2.15, height: 1.12, length: 0.72 },
      castShadow,
      true,
    );
    tuneStandardMaterials(norm, maxAniso, 0.62, 0xd0d4dc, 0.4);
    pack.lowBarrier = norm;
  }

  if (tallBarrierRaw) {
    const norm = normalizeBottomCenter(
      tallBarrierRaw,
      { width: 2.2, height: 1.35, length: 0.92 },
      castShadow,
      true,
    );
    tuneStandardMaterials(norm, maxAniso, 0.78, 0xbec2c8, 0.32);
    pack.tallBarrier = norm;
  }

  if (lampRaw) {
    const norm = normalizeBottomCenter(lampRaw, { height: 5.8 }, false, false);
    tuneStandardMaterials(norm, maxAniso, 0.42, 0x525d6d, 0.65);
    pack.lampDouble = norm;
  }

  treeRaws.forEach((raw, idx) => {
    if (!raw) return;
    const norm = normalizeBottomCenter(raw, { height: 5.6 }, castShadow, true);
    tintTreeMaterials(norm, idx);
    pack.trees.push(norm);
  });

  pack.ready = pack.trains.length > 0 || pack.buildings.length > 0;
  return pack;
}
