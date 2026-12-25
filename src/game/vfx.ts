import * as THREE from 'three';

/**
 * High-detail, zero-GC cinematic particle & VFX engine.
 *
 * Layered systems:
 *  1. Soft volumetric smoke / dust / crimson mist puffs (Points + organic cloud atlas ShaderMaterial)
 *  2. Additive soft bokeh motes, coin starburst glints, power-up glows & impact flashes (Points ShaderMaterial)
 *  3. High-velocity directional glowing sparks oriented along 3D velocity (InstancedMesh + ground bounce)
 *  4. Glossy velocity-stretched liquid droplets for blood splatters & wet mud/gravel sprays (InstancedMesh + Lathe teardrop)
 *  5. Faceted 3D tumbling debris: ballast pebbles, wood splinters, metal shards & board fragments (InstancedMesh + bounce)
 *  6. Crisp expanding shockwave & ground compression rings (InstancedMesh + procedural ring ShaderMaterial)
 *  7. Persistent world-scrolling ground decals: organic crimson blood splatters & impact scuffs (pooled Mesh quads)
 *  8. Wind-blown curved oak leaves tumbling through golden-hour air (InstancedMesh)
 */

const PUFF_COUNT = 480;
const GLOW_COUNT = 190; // includes ambient bokeh motes + transient flares/glints
const MOTE_START = 0;
const MOTE_COUNT = 72;
const SPARK_COUNT = 240;
const DROPLET_COUNT = 160;
const DEBRIS_COUNT = 140;
const RING_COUNT = 28;
const DECAL_COUNT = 18;
const LEAF_COUNT = 30;

// Module-level scratch objects (zero GC per frame)
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _velDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _fwd = new THREE.Vector3(0, 0, 1);
const _euler = new THREE.Euler();
const _color = new THREE.Color();

interface PuffParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  sizeStart: number;
  sizeEnd: number;
  alpha: number;
  rot: number;
  vRot: number;
  drag: number;
  gravity: number;
  r0: number;
  g0: number;
  b0: number;
  r1: number;
  g1: number;
  b1: number;
}

interface GlowParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  sizeStart: number;
  sizeEnd: number;
  alpha: number;
  rot: number;
  vRot: number;
  r: number;
  g: number;
  b: number;
  isStar: boolean;
}

interface BokehMote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  phase: number;
  size: number;
  r: number;
  g: number;
  b: number;
}

interface StreakParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  radius: number;
  stretch: number;
  gravity: number;
  drag: number;
  bounce: number;
  groundY: number;
  r0: number;
  g0: number;
  b0: number;
  r1: number;
  g1: number;
  b1: number;
  spawnDecalOnBounce?: boolean;
}

interface DebrisParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  sx: number;
  sy: number;
  sz: number;
  life: number;
  maxLife: number;
  gravity: number;
  bounce: number;
  groundY: number;
  color: THREE.Color;
}

interface RingParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  life: number;
  maxLife: number;
  sizeStart: number;
  sizeEnd: number;
  alpha: number;
  r: number;
  g: number;
  b: number;
}

interface GroundDecal {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  baseOpacity: number;
}

interface LeafParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  phase: number;
  scale: number;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

/** Soft organic billowing cloud/smoke/mist puff texture (radial multi-lobe noise). */
function createPuffTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size);
  ctx.clearRect(0, 0, size, size);

  const blobs: Array<[number, number, number, number]> = [
    [64, 64, 42, 0.56],
    [46, 54, 30, 0.42],
    [82, 56, 28, 0.4],
    [52, 78, 29, 0.38],
    [79, 77, 27, 0.36],
    [63, 44, 24, 0.34],
    [42, 66, 22, 0.28],
    [86, 67, 22, 0.28],
    [65, 86, 21, 0.25],
    [60, 60, 18, 0.36],
  ];

  for (const [bx, by, br, a] of blobs) {
    const g = ctx.createRadialGradient(bx, by, br * 0.08, bx, by, br);
    g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
    g.addColorStop(0.45, `rgba(248, 245, 240, ${a * 0.58})`);
    g.addColorStop(0.78, `rgba(235, 232, 228, ${a * 0.16})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle internal cottony wisps so puffs never look like flat circles
  for (let i = 0; i < 40; i++) {
    const angle = (i / 40) * Math.PI * 2 + (i * 1.618) % 1;
    const dist = 6 + ((i * 37) % 34);
    const rx = 64 + Math.cos(angle) * dist;
    const ry = 64 + Math.sin(angle) * dist;
    const rr = 6 + (i % 7) * 2.2;
    const g = ctx.createRadialGradient(rx, ry, 0, rx, ry, rr);
    g.addColorStop(0, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp 4-point anamorphic starburst flare & glowing radial bokeh texture. */
function createGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Soft core halo
  const core = ctx.createRadialGradient(cx, cy, 1, cx, cy, 56);
  core.addColorStop(0, 'rgba(255, 255, 255, 1)');
  core.addColorStop(0.16, 'rgba(255, 252, 240, 0.85)');
  core.addColorStop(0.38, 'rgba(255, 240, 210, 0.25)');
  core.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarburstTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Central hot bloom
  const bloom = ctx.createRadialGradient(cx, cy, 1, cx, cy, 34);
  bloom.addColorStop(0, 'rgba(255,255,255,1)');
  bloom.addColorStop(0.3, 'rgba(255,248,225,0.75)');
  bloom.addColorStop(1, 'rgba(255,235,190,0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();

  // Sharp horizontal & vertical rays
  const drawRay = (angle: number, len: number, width: number, alpha: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.42, `rgba(255,255,255,${alpha * 0.45})`);
    g.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.58, `rgba(255,255,255,${alpha * 0.45})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -width, len, 0);
    ctx.quadraticCurveTo(0, width, -len, 0);
    ctx.fill();
    ctx.restore();
  };

  drawRay(0, 62, 7.5, 0.96);
  drawRay(Math.PI / 2, 56, 6.2, 0.9);
  drawRay(Math.PI / 4, 34, 3.6, 0.55);
  drawRay(-Math.PI / 4, 34, 3.6, 0.55);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Organic multi-droplet crimson blood splatter ground decal. */
function createBloodSplatterTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const cx = 128;
  const cy = 128;
  ctx.clearRect(0, 0, size, size);

  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Faint crimson wet outer halo
  const halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, 74);
  halo.addColorStop(0, 'rgba(110, 8, 12, 0.85)');
  halo.addColorStop(0.55, 'rgba(130, 12, 16, 0.52)');
  halo.addColorStop(1, 'rgba(85, 4, 8, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.fill();

  // Irregular pooled central lobes
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const d = 8 + rand() * 34;
    const r = 14 + rand() * 24;
    const bx = cx + Math.cos(a) * d;
    const by = cy + Math.sin(a) * d;
    const g = ctx.createRadialGradient(bx, by, r * 0.12, bx, by, r);
    g.addColorStop(0, 'rgba(92, 6, 10, 0.94)');
    g.addColorStop(0.7, 'rgba(128, 10, 14, 0.82)');
    g.addColorStop(1, 'rgba(72, 4, 8, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Radiating elongated splash streaks
  for (let i = 0; i < 24; i++) {
    const a = rand() * Math.PI * 2;
    const start = 20 + rand() * 26;
    const len = 18 + rand() * 68;
    const w = 2.5 + rand() * 6.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    const g = ctx.createLinearGradient(start, 0, start + len, 0);
    g.addColorStop(0, 'rgba(105, 8, 12, 0.9)');
    g.addColorStop(0.65, 'rgba(135, 12, 16, 0.72)');
    g.addColorStop(1, 'rgba(90, 5, 8, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(start, -w);
    ctx.lineTo(start + len, -w * 0.22);
    ctx.arc(start + len, 0, w * 0.48, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(start, w);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Crisp flying satellite droplets around periphery
  for (let i = 0; i < 52; i++) {
    const a = rand() * Math.PI * 2;
    const d = 42 + rand() * 78;
    const dx = cx + Math.cos(a) * d;
    const dy = cy + Math.sin(a) * d;
    const r = 1.6 + rand() * 5.8;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(a);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(155, 14, 18, 0.88)' : 'rgba(95, 6, 10, 0.9)';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * (1.1 + rand() * 0.9), r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Dark radial impact scorch / ballast dust scuff decal. */
function createScuffTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const cx = 128;
  const cy = 128;
  ctx.clearRect(0, 0, size, size);

  const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 112);
  g.addColorStop(0, 'rgba(30, 24, 20, 0.65)');
  g.addColorStop(0.45, 'rgba(48, 38, 30, 0.38)');
  g.addColorStop(0.75, 'rgba(72, 58, 44, 0.14)');
  g.addColorStop(1, 'rgba(40, 32, 24, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 112, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + (i * 0.37);
    const len = 32 + ((i * 29) % 72);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    const sg = ctx.createLinearGradient(12, 0, len, 0);
    sg.addColorStop(0, 'rgba(28, 22, 18, 0.48)');
    sg.addColorStop(1, 'rgba(28, 22, 18, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(12, -2.5, len - 12, 5);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Realistic organic oak leaf silhouette texture for drifting corridor leaves. */
function createLeafTexture(): THREE.CanvasTexture {
  const size = 64;
  const [canvas, ctx] = makeCanvas(size);
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(32, 34);
  const g = ctx.createLinearGradient(0, -26, 0, 24);
  g.addColorStop(0, '#9fc45b');
  g.addColorStop(0.5, '#6d9941');
  g.addColorStop(1, '#4c702d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.bezierCurveTo(15, -16, 20, -2, 12, 12);
  ctx.quadraticCurveTo(6, 20, 0, 23);
  ctx.quadraticCurveTo(-6, 20, -12, 12);
  ctx.bezierCurveTo(-20, -2, -15, -16, 0, -25);
  ctx.closePath();
  ctx.fill();

  // Central vein
  ctx.strokeStyle = 'rgba(218, 236, 152, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.lineTo(0, 27);
  ctx.stroke();

  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Tapered droplet geometry along +Y (rounded head leading at +Y, fine tail trailing at -Y). */
function createTeardropGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.26),
    new THREE.Vector2(0.012, -0.14),
    new THREE.Vector2(0.028, -0.02),
    new THREE.Vector2(0.044, 0.06),
    new THREE.Vector2(0.04, 0.115),
    new THREE.Vector2(0.022, 0.148),
    new THREE.Vector2(0.0, 0.158),
  ];
  return new THREE.LatheGeometry(pts, 7);
}

/** Sharp elongated diamond streak geometry for additive velocity-aligned sparks. */
function createSparkGeometry(): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(0.042, 0);
  geo.scale(0.65, 5.2, 0.65);
  return geo;
}

/** Slightly cupped curved quad for realistic fluttering leaves. */
function createCurvedLeafGeometry(): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(0.22, 0.22, 2, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, (x * x + y * y) * 1.4 - 0.018);
  }
  geo.computeVertexNormals();
  return geo;
}

export class CinematicVFX {
  private root = new THREE.Group();

  // 1. Soft volumetric smoke/dust/mist puffs
  private puffGeo: THREE.BufferGeometry;
  private puffMat: THREE.ShaderMaterial;
  private puffPoints: THREE.Points;
  private puffPos = new Float32Array(PUFF_COUNT * 3);
  private puffColor = new Float32Array(PUFF_COUNT * 3);
  private puffSize = new Float32Array(PUFF_COUNT);
  private puffAlpha = new Float32Array(PUFF_COUNT);
  private puffRot = new Float32Array(PUFF_COUNT);
  private puffs: PuffParticle[] = [];
  private puffCursor = 0;

  // 2. Additive soft bokeh motes + transient flares/glints
  private glowGeo: THREE.BufferGeometry;
  private glowMat: THREE.ShaderMaterial;
  private glowPoints: THREE.Points;
  private glowPos = new Float32Array(GLOW_COUNT * 3);
  private glowColor = new Float32Array(GLOW_COUNT * 3);
  private glowSize = new Float32Array(GLOW_COUNT);
  private glowAlpha = new Float32Array(GLOW_COUNT);
  private glowRot = new Float32Array(GLOW_COUNT);
  private glowStar = new Float32Array(GLOW_COUNT);
  private motes: BokehMote[] = [];
  private glows: GlowParticle[] = [];
  private glowCursor = 0;

  // 3. Velocity-aligned glowing additive sparks
  private sparkGeo: THREE.BufferGeometry;
  private sparkMat: THREE.MeshBasicMaterial;
  private sparkMesh: THREE.InstancedMesh;
  private sparks: StreakParticle[] = [];
  private sparkCursor = 0;

  // 4. Velocity-aligned glossy droplets (blood / mud / water)
  private dropletGeo: THREE.LatheGeometry;
  private dropletMat: THREE.MeshStandardMaterial;
  private dropletMesh: THREE.InstancedMesh;
  private droplets: StreakParticle[] = [];
  private dropletCursor = 0;

  // 5. Tumbling faceted 3D physical debris (gravel / splinters / shards)
  private debrisGeo: THREE.DodecahedronGeometry;
  private debrisMat: THREE.MeshStandardMaterial;
  private debrisMesh: THREE.InstancedMesh;
  private debris: DebrisParticle[] = [];
  private debrisCursor = 0;

  // 6. Expanding shockwave rings (single draw-call InstancedMesh ShaderMaterial)
  private ringGeo: THREE.PlaneGeometry;
  private ringMat: THREE.ShaderMaterial;
  private ringMesh: THREE.InstancedMesh;
  private ringAlphaAttr: THREE.InstancedBufferAttribute;
  private ringColorAttr: THREE.InstancedBufferAttribute;
  private ringAlphas = new Float32Array(RING_COUNT);
  private ringColors = new Float32Array(RING_COUNT * 3);
  private rings: RingParticle[] = [];
  private ringCursor = 0;

  // 7. World-scrolling ground decals (blood splatters & impact scuffs)
  private decalGeo: THREE.PlaneGeometry;
  private bloodDecalTex: THREE.CanvasTexture;
  private scuffDecalTex: THREE.CanvasTexture;
  private decals: GroundDecal[] = [];
  private decalCursor = 0;

  // 8. Wind-blown curved oak leaves
  private leafGeo: THREE.PlaneGeometry;
  private leafMat: THREE.MeshStandardMaterial;
  private leafMesh: THREE.InstancedMesh;
  private leaves: LeafParticle[] = [];

  // Textures to dispose
  private puffTex: THREE.CanvasTexture;
  private glowTex: THREE.CanvasTexture;
  private starTex: THREE.CanvasTexture;
  private leafTex: THREE.CanvasTexture;

  private elapsed = 0;

  constructor(scene: THREE.Scene, pixelRatio: number) {
    this.puffTex = createPuffTexture();
    this.glowTex = createGlowTexture();
    this.starTex = createStarburstTexture();
    this.bloodDecalTex = createBloodSplatterTexture();
    this.scuffDecalTex = createScuffTexture();
    this.leafTex = createLeafTexture();

    // 1. Volumetric Puffs (NormalBlending)
    this.puffGeo = new THREE.BufferGeometry();
    this.puffGeo.setAttribute('position', new THREE.BufferAttribute(this.puffPos, 3));
    this.puffGeo.setAttribute('aColor', new THREE.BufferAttribute(this.puffColor, 3));
    this.puffGeo.setAttribute('aSize', new THREE.BufferAttribute(this.puffSize, 1));
    this.puffGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.puffAlpha, 1));
    this.puffGeo.setAttribute('aRot', new THREE.BufferAttribute(this.puffRot, 1));

    this.puffMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uMap: { value: this.puffTex },
        uPixelRatio: { value: pixelRatio },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        attribute float aRot;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vRot;
        uniform float uPixelRatio;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vRot = aRot;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1.0, -mv.z);
          gl_PointSize = clamp(aSize * uPixelRatio * 480.0 / dist, 0.0, 220.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vRot;
        void main() {
          if (vAlpha <= 0.004) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vRot);
          float s = sin(vRot);
          uv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
          vec4 tex = texture2D(uMap, uv);
          float a = tex.a * vAlpha;
          if (a <= 0.004) discard;
          gl_FragColor = vec4(vColor * tex.rgb, a);
        }
      `,
    });

    this.puffPoints = new THREE.Points(this.puffGeo, this.puffMat);
    this.puffPoints.frustumCulled = false;
    this.puffPoints.renderOrder = 10;
    this.root.add(this.puffPoints);

    for (let i = 0; i < PUFF_COUNT; i++) {
      this.puffs.push({
        active: false,
        x: 0, y: -100, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1,
        sizeStart: 0.4, sizeEnd: 1.2,
        alpha: 0, rot: 0, vRot: 0,
        drag: 2.5, gravity: 0,
        r0: 1, g0: 1, b0: 1,
        r1: 0.7, g1: 0.7, b1: 0.7,
      });
      this.puffPos[i * 3 + 1] = -100;
    }

    // 2. Additive Bokeh Motes & Starburst Flares
    this.glowGeo = new THREE.BufferGeometry();
    this.glowGeo.setAttribute('position', new THREE.BufferAttribute(this.glowPos, 3));
    this.glowGeo.setAttribute('aColor', new THREE.BufferAttribute(this.glowColor, 3));
    this.glowGeo.setAttribute('aSize', new THREE.BufferAttribute(this.glowSize, 1));
    this.glowGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.glowAlpha, 1));
    this.glowGeo.setAttribute('aRot', new THREE.BufferAttribute(this.glowRot, 1));
    this.glowGeo.setAttribute('aStar', new THREE.BufferAttribute(this.glowStar, 1));

    this.glowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uGlowMap: { value: this.glowTex },
        uStarMap: { value: this.starTex },
        uPixelRatio: { value: pixelRatio },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        attribute float aRot;
        attribute float aStar;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vRot;
        varying float vStar;
        uniform float uPixelRatio;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vRot = aRot;
          vStar = aStar;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1.0, -mv.z);
          gl_PointSize = clamp(aSize * uPixelRatio * 480.0 / dist, 0.0, 260.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uGlowMap;
        uniform sampler2D uStarMap;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vRot;
        varying float vStar;
        void main() {
          if (vAlpha <= 0.004) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vRot);
          float s = sin(vRot);
          uv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
          vec4 tGlow = texture2D(uGlowMap, uv);
          vec4 tStar = texture2D(uStarMap, uv);
          vec4 tex = mix(tGlow, tStar, vStar);
          float a = tex.a * vAlpha;
          if (a <= 0.004) discard;
          gl_FragColor = vec4(vColor * tex.rgb * a, a);
        }
      `,
    });

    this.glowPoints = new THREE.Points(this.glowGeo, this.glowMat);
    this.glowPoints.frustumCulled = false;
    this.glowPoints.renderOrder = 14;
    this.root.add(this.glowPoints);

    // First MOTE_COUNT slots are persistent golden-hour bokeh dust motes
    for (let i = 0; i < MOTE_COUNT; i++) {
      const warm = Math.random();
      this.motes.push({
        x: (Math.random() - 0.5) * 19,
        y: 0.45 + Math.random() * 7.8,
        z: 7 - Math.random() * 70,
        vx: (Math.random() - 0.5) * 0.55,
        vy: 0.12 + Math.random() * 0.28,
        phase: Math.random() * Math.PI * 2,
        size: 0.09 + Math.random() * 0.16,
        r: 1.0,
        g: 0.86 + warm * 0.11,
        b: 0.58 + warm * 0.26,
      });
    }
    const transientGlows = GLOW_COUNT - MOTE_COUNT;
    for (let i = 0; i < transientGlows; i++) {
      this.glows.push({
        active: false,
        x: 0, y: -100, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1,
        sizeStart: 0.2, sizeEnd: 1.0,
        alpha: 0, rot: 0, vRot: 0,
        r: 1, g: 1, b: 1,
        isStar: false,
      });
    }

    // 3. Velocity-Aligned Additive Glowing Sparks
    this.sparkGeo = createSparkGeometry();
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkMesh = new THREE.InstancedMesh(this.sparkGeo, this.sparkMat, SPARK_COUNT);
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.renderOrder = 13;
    for (let i = 0; i < SPARK_COUNT; i++) {
      this.sparks.push({
        active: false,
        x: 0, y: -100, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1,
        radius: 1, stretch: 1,
        gravity: 16, drag: 1.2, bounce: 0.45, groundY: 0.06,
        r0: 1, g0: 0.9, b0: 0.5,
        r1: 1, g1: 0.3, b1: 0.05,
      });
      _mat4.makeScale(0, 0, 0);
      this.sparkMesh.setMatrixAt(i, _mat4);
      this.sparkMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    this.root.add(this.sparkMesh);

    // 4. Glossy Velocity-Stretched Liquid Droplets (Blood & Wet Gravel/Mud Sprays)
    this.dropletGeo = createTeardropGeometry();
    this.dropletMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.12,
      envMapIntensity: 1.35,
    });
    this.dropletMesh = new THREE.InstancedMesh(this.dropletGeo, this.dropletMat, DROPLET_COUNT);
    this.dropletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dropletMesh.frustumCulled = false;
    this.dropletMesh.renderOrder = 9;
    for (let i = 0; i < DROPLET_COUNT; i++) {
      this.droplets.push({
        active: false,
        x: 0, y: -100, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1,
        radius: 1, stretch: 1,
        gravity: 22, drag: 0.8, bounce: 0.25, groundY: 0.05,
        r0: 0.72, g0: 0.05, b0: 0.07,
        r1: 0.35, g1: 0.015, b1: 0.025,
      });
      _mat4.makeScale(0, 0, 0);
      this.dropletMesh.setMatrixAt(i, _mat4);
      this.dropletMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.dropletMesh.instanceMatrix.needsUpdate = true;
    if (this.dropletMesh.instanceColor) this.dropletMesh.instanceColor.needsUpdate = true;
    this.root.add(this.dropletMesh);

    // 5. Tumbling Faceted 3D Debris (Ballast Gravel, Wood Splinters, Metal Shards)
    this.debrisGeo = new THREE.DodecahedronGeometry(0.068, 0);
    this.debrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.22,
      envMapIntensity: 0.7,
    });
    this.debrisMesh = new THREE.InstancedMesh(this.debrisGeo, this.debrisMat, DEBRIS_COUNT);
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisMesh.frustumCulled = false;
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      this.debris.push({
        active: false,
        x: 0, y: -100, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0, vrz: 0,
        sx: 1, sy: 1, sz: 1,
        life: 0, maxLife: 1,
        gravity: 21, bounce: 0.38, groundY: 0.05,
        color: new THREE.Color(0x6b6156),
      });
      _mat4.makeScale(0, 0, 0);
      this.debrisMesh.setMatrixAt(i, _mat4);
      this.debrisMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    this.root.add(this.debrisMesh);

    // 6. Single-Draw-Call Expanding Shockwave Rings
    this.ringGeo = new THREE.PlaneGeometry(1, 1);
    this.ringAlphaAttr = new THREE.InstancedBufferAttribute(this.ringAlphas, 1);
    this.ringColorAttr = new THREE.InstancedBufferAttribute(this.ringColors, 3);
    this.ringGeo.setAttribute('aRingAlpha', this.ringAlphaAttr);
    this.ringGeo.setAttribute('aRingColor', this.ringColorAttr);

    this.ringMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aRingAlpha;
        attribute vec3 aRingColor;
        varying vec2 vUv;
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          vUv = uv;
          vAlpha = aRingAlpha;
          vColor = aRingColor;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          if (vAlpha <= 0.004) discard;
          float d = length(vUv - 0.5) * 2.0;
          float outer = smoothstep(0.68, 0.87, d) * (1.0 - smoothstep(0.89, 1.0, d));
          float inner = (1.0 - smoothstep(0.42, 0.87, d)) * smoothstep(0.24, 0.68, d) * 0.22;
          float a = (outer + inner) * vAlpha;
          if (a <= 0.004) discard;
          gl_FragColor = vec4(vColor * a, a);
        }
      `,
    });

    this.ringMesh = new THREE.InstancedMesh(this.ringGeo, this.ringMat, RING_COUNT);
    this.ringMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.ringMesh.frustumCulled = false;
    this.ringMesh.renderOrder = 12;
    for (let i = 0; i < RING_COUNT; i++) {
      this.rings.push({
        active: false,
        x: 0, y: -100, z: 0,
        nx: 0, ny: 1, nz: 0,
        life: 0, maxLife: 1,
        sizeStart: 0.4, sizeEnd: 3.0,
        alpha: 0,
        r: 1, g: 1, b: 1,
      });
      _mat4.makeScale(0, 0, 0);
      this.ringMesh.setMatrixAt(i, _mat4);
      this.ringAlphas[i] = 0;
    }
    this.ringMesh.instanceMatrix.needsUpdate = true;
    this.ringAlphaAttr.needsUpdate = true;
    this.root.add(this.ringMesh);

    // 7. Persistent Ground Decals (crimson splatters & impact scuffs)
    this.decalGeo = new THREE.PlaneGeometry(1, 1);
    this.decalGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < DECAL_COUNT; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.bloodDecalTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(this.decalGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 2;
      this.root.add(mesh);
      this.decals.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 8,
        baseOpacity: 0.85,
      });
    }

    // 8. Wind-blown curved oak leaves
    this.leafGeo = createCurvedLeafGeometry();
    this.leafMat = new THREE.MeshStandardMaterial({
      map: this.leafTex,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.0,
    });
    this.leafMesh = new THREE.InstancedMesh(this.leafGeo, this.leafMat, LEAF_COUNT);
    this.leafMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.leafMesh.frustumCulled = false;
    const leafTints = [0x9dc754, 0x6ea043, 0xd4a44c, 0xc77d38, 0x7cb04b];
    for (let i = 0; i < LEAF_COUNT; i++) {
      this.leaves.push({
        x: (Math.random() - 0.5) * 16,
        y: 1.2 + Math.random() * 6.5,
        z: 6 - Math.random() * 62,
        vx: (Math.random() - 0.5) * 1.4,
        vy: -0.45 - Math.random() * 0.55,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        vrx: (Math.random() - 0.5) * 3.8,
        vry: (Math.random() - 0.5) * 2.8,
        vrz: (Math.random() - 0.5) * 4.2,
        phase: Math.random() * Math.PI * 2,
        scale: 0.72 + Math.random() * 0.65,
      });
      this.leafMesh.setColorAt(i, _color.setHex(leafTints[i % leafTints.length]));
    }
    if (this.leafMesh.instanceColor) this.leafMesh.instanceColor.needsUpdate = true;
    this.root.add(this.leafMesh);

    scene.add(this.root);
  }

  public setPixelRatio(dpr: number): void {
    this.puffMat.uniforms.uPixelRatio.value = dpr;
    this.glowMat.uniforms.uPixelRatio.value = dpr;
  }

  public clearTransients(): void {
    for (const p of this.puffs) p.active = false;
    for (const g of this.glows) g.active = false;
    for (let i = 0; i < SPARK_COUNT; i++) {
      this.sparks[i].active = false;
      _mat4.makeScale(0, 0, 0);
      this.sparkMesh.setMatrixAt(i, _mat4);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < DROPLET_COUNT; i++) {
      this.droplets[i].active = false;
      _mat4.makeScale(0, 0, 0);
      this.dropletMesh.setMatrixAt(i, _mat4);
    }
    this.dropletMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < DEBRIS_COUNT; i++) {
      this.debris[i].active = false;
      _mat4.makeScale(0, 0, 0);
      this.debrisMesh.setMatrixAt(i, _mat4);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < RING_COUNT; i++) {
      this.rings[i].active = false;
      _mat4.makeScale(0, 0, 0);
      this.ringMesh.setMatrixAt(i, _mat4);
      this.ringAlphas[i] = 0;
    }
    this.ringMesh.instanceMatrix.needsUpdate = true;
    this.ringAlphaAttr.needsUpdate = true;

    for (const d of this.decals) {
      d.active = false;
      d.mesh.visible = false;
    }
  }

  // ---- Low-level pool emitters ----

  private spawnPuff(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    sizeStart: number, sizeEnd: number,
    maxLife: number, alpha: number,
    hexStart: number, hexEnd: number,
    drag = 2.4, gravity = -0.35,
  ): void {
    const p = this.puffs[this.puffCursor];
    this.puffCursor = (this.puffCursor + 1) % PUFF_COUNT;
    p.active = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = 0; p.maxLife = maxLife;
    p.sizeStart = sizeStart; p.sizeEnd = sizeEnd;
    p.alpha = alpha;
    p.rot = Math.random() * Math.PI * 2;
    p.vRot = (Math.random() - 0.5) * 2.2;
    p.drag = drag; p.gravity = gravity;
    _color.setHex(hexStart); p.r0 = _color.r; p.g0 = _color.g; p.b0 = _color.b;
    _color.setHex(hexEnd); p.r1 = _color.r; p.g1 = _color.g; p.b1 = _color.b;
  }

  private spawnGlow(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    sizeStart: number, sizeEnd: number,
    maxLife: number, alpha: number,
    hexColor: number, isStar: boolean,
  ): void {
    const g = this.glows[this.glowCursor];
    this.glowCursor = (this.glowCursor + 1) % this.glows.length;
    g.active = true;
    g.x = x; g.y = y; g.z = z;
    g.vx = vx; g.vy = vy; g.vz = vz;
    g.life = 0; g.maxLife = maxLife;
    g.sizeStart = sizeStart; g.sizeEnd = sizeEnd;
    g.alpha = alpha;
    g.rot = Math.random() * Math.PI;
    g.vRot = (Math.random() - 0.5) * 3.0;
    _color.setHex(hexColor); g.r = _color.r; g.g = _color.g; g.b = _color.b;
    g.isStar = isStar;
  }

  private spawnSpark(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    maxLife: number, radius: number, stretch: number,
    hexStart: number, hexEnd: number,
    gravity = 16, bounce = 0.48, groundY = 0.06,
  ): void {
    const s = this.sparks[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % SPARK_COUNT;
    s.active = true;
    s.x = x; s.y = y; s.z = z;
    s.vx = vx; s.vy = vy; s.vz = vz;
    s.life = 0; s.maxLife = maxLife;
    s.radius = radius; s.stretch = stretch;
    s.gravity = gravity; s.drag = 0.9; s.bounce = bounce; s.groundY = groundY;
    _color.setHex(hexStart); s.r0 = _color.r; s.g0 = _color.g; s.b0 = _color.b;
    _color.setHex(hexEnd); s.r1 = _color.r; s.g1 = _color.g; s.b1 = _color.b;
  }

  private spawnDroplet(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    maxLife: number, radius: number, stretch: number,
    hexStart: number, hexEnd: number,
    gravity = 22, bounce = 0.18, groundY = 0.055,
    spawnDecalOnBounce = false,
  ): void {
    const d = this.droplets[this.dropletCursor];
    this.dropletCursor = (this.dropletCursor + 1) % DROPLET_COUNT;
    d.active = true;
    d.x = x; d.y = y; d.z = z;
    d.vx = vx; d.vy = vy; d.vz = vz;
    d.life = 0; d.maxLife = maxLife;
    d.radius = radius; d.stretch = stretch;
    d.gravity = gravity; d.drag = 0.55; d.bounce = bounce; d.groundY = groundY;
    d.spawnDecalOnBounce = spawnDecalOnBounce;
    _color.setHex(hexStart); d.r0 = _color.r; d.g0 = _color.g; d.b0 = _color.b;
    _color.setHex(hexEnd); d.r1 = _color.r; d.g1 = _color.g; d.b1 = _color.b;
  }

  private spawnDebris(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    sx: number, sy: number, sz: number,
    maxLife: number, hexColor: number,
    gravity = 21, bounce = 0.36, groundY = 0.055,
  ): void {
    const d = this.debris[this.debrisCursor];
    this.debrisCursor = (this.debrisCursor + 1) % DEBRIS_COUNT;
    d.active = true;
    d.x = x; d.y = y; d.z = z;
    d.vx = vx; d.vy = vy; d.vz = vz;
    d.rx = Math.random() * Math.PI * 2;
    d.ry = Math.random() * Math.PI * 2;
    d.rz = Math.random() * Math.PI * 2;
    d.vrx = (Math.random() - 0.5) * 18;
    d.vry = (Math.random() - 0.5) * 16;
    d.vrz = (Math.random() - 0.5) * 18;
    d.sx = sx; d.sy = sy; d.sz = sz;
    d.life = 0; d.maxLife = maxLife;
    d.gravity = gravity; d.bounce = bounce; d.groundY = groundY;
    d.color.setHex(hexColor);
  }

  private spawnRing(
    x: number, y: number, z: number,
    nx: number, ny: number, nz: number,
    sizeStart: number, sizeEnd: number,
    maxLife: number, alpha: number, hexColor: number,
  ): void {
    const r = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % RING_COUNT;
    r.active = true;
    r.x = x; r.y = y; r.z = z;
    r.nx = nx; r.ny = ny; r.nz = nz;
    r.life = 0; r.maxLife = maxLife;
    r.sizeStart = sizeStart; r.sizeEnd = sizeEnd;
    r.alpha = alpha;
    _color.setHex(hexColor); r.r = _color.r; r.g = _color.g; r.b = _color.b;
  }

  private spawnDecal(
    x: number, y: number, z: number,
    size: number, kind: 'blood' | 'scuff', opacity = 0.86, maxLife = 10,
  ): void {
    const d = this.decals[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % DECAL_COUNT;
    d.active = true;
    d.life = 0;
    d.maxLife = maxLife;
    d.baseOpacity = opacity;
    d.mat.map = kind === 'blood' ? this.bloodDecalTex : this.scuffDecalTex;
    d.mat.opacity = opacity;
    d.mat.needsUpdate = true;
    d.mesh.position.set(x, y + 0.055, z);
    d.mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
    d.mesh.scale.set(size, 1, size * (0.85 + Math.random() * 0.35));
    d.mesh.visible = true;
  }

  // ---- High-level Cinematic Gameplay VFX Triggers ----

  /** Ballast gravel, sunlit dust puff & wet micro-splash kicked up on every footstep! */
  public emitFootstep(x: number, y: number, z: number, runSpeed: number, onTrainRoof: boolean): void {
    const speedK = Math.min(1.85, Math.max(0.75, runSpeed / 15));
    const dustColor0 = onTrainRoof ? 0xcbd5e1 : 0xdec8a6;
    const dustColor1 = onTrainRoof ? 0x7b8390 : 0x7c654a;

    // Visible billowing sunlit dust plume kicked up off the heel
    for (let i = 0; i < 2; i++) {
      this.spawnPuff(
        x + (Math.random() - 0.5) * 0.2,
        y + 0.14 + i * 0.05,
        z + 0.14 + i * 0.08,
        (Math.random() - 0.5) * 1.15,
        0.75 + Math.random() * 0.85,
        2.0 + speedK * 2.4,
        0.38 + i * 0.08, 1.32 + speedK * 0.35,
        0.48 + Math.random() * 0.22,
        onTrainRoof ? 0.3 : 0.48,
        dustColor0, dustColor1,
        2.5, -0.35,
      );
    }

    // Kicked-up ballast gravel pebbles flying backward
    const gritCount = onTrainRoof ? 2 : 5;
    const rockPalette = onTrainRoof
      ? [0x5b6472, 0x94a3b8]
      : [0x4c4237, 0x6d5f4e, 0x968570, 0x3b3228];
    for (let i = 0; i < gritCount; i++) {
      this.spawnDebris(
        x + (Math.random() - 0.5) * 0.22,
        y + 0.09,
        z + 0.08,
        (Math.random() - 0.5) * 2.8,
        1.7 + Math.random() * 2.3,
        2.0 + speedK * 3.0 + Math.random() * 2.2,
        0.44 + Math.random() * 0.44,
        0.3 + Math.random() * 0.26,
        0.48 + Math.random() * 0.36,
        0.38 + Math.random() * 0.26,
        rockPalette[Math.floor(Math.random() * rockPalette.length)],
        19, 0.34, y + 0.04,
      );
    }

    // Crisp wet ballast splash droplets catching golden-hour specular rim light
    if (!onTrainRoof) {
      for (let i = 0; i < 3; i++) {
        this.spawnDroplet(
          x + (Math.random() - 0.5) * 0.2,
          y + 0.11,
          z + 0.08,
          (Math.random() - 0.5) * 2.4,
          1.9 + Math.random() * 1.9,
          2.3 + speedK * 2.4,
          0.3 + Math.random() * 0.18,
          0.5 + Math.random() * 0.3,
          1.1,
          0xa69378, 0x5c4d3c,
          20, 0.12, y + 0.04,
        );
      }
    }
  }

  /** Continuous gritty wake & mist plume while sliding / duck-gliding. */
  public emitSlideWake(x: number, y: number, z: number, runSpeed: number, onTrainRoof: boolean): void {
    const dust0 = onTrainRoof ? 0xcbd5e1 : 0xe0c9a5;
    const dust1 = onTrainRoof ? 0x6f7785 : 0x745f46;
    for (let i = 0; i < 2; i++) {
      this.spawnPuff(
        x + (i === 0 ? -0.18 : 0.18) + (Math.random() - 0.5) * 0.22,
        y + 0.16,
        z + 0.2,
        (i === 0 ? -1.4 : 1.4) + (Math.random() - 0.5) * 1.1,
        0.95 + Math.random() * 0.95,
        runSpeed * 0.26 + 1.8,
        0.48, 1.65,
        0.52 + Math.random() * 0.2,
        0.5,
        dust0, dust1,
        2.2, -0.32,
      );
    }
    if (onTrainRoof) {
      // Metallic slide friction sparks on train roof!
      for (let i = 0; i < 2; i++) {
        this.spawnSpark(
          x + (Math.random() - 0.5) * 0.34,
          y + 0.09,
          z + 0.15,
          (Math.random() - 0.5) * 3.8,
          1.6 + Math.random() * 2.6,
          runSpeed * 0.32 + 2.6,
          0.25 + Math.random() * 0.16,
          0.72, 1.25,
          0xfef08a, 0xf97316,
          14, 0.45, y + 0.04,
        );
      }
    } else {
      for (let i = 0; i < 3; i++) {
        this.spawnDebris(
          x + (Math.random() - 0.5) * 0.38,
          y + 0.09,
          z + 0.14,
          (Math.random() - 0.5) * 4.0,
          1.5 + Math.random() * 2.2,
          runSpeed * 0.24 + 2.0,
          0.54, 0.32, 0.58,
          0.42,
          Math.random() < 0.5 ? 0x564b3e : 0x8d7a62,
          18, 0.32, y + 0.04,
        );
      }
    }
  }

  /** Hoverboard electric cyan glide sparks & soft ionization mist. */
  public emitHoverboardTrail(x: number, y: number, z: number, runSpeed: number): void {
    this.spawnSpark(
      x + (Math.random() - 0.5) * 0.44,
      y + 0.12,
      z + 0.72,
      (Math.random() - 0.5) * 2.2,
      0.8 + Math.random() * 1.8,
      runSpeed * 0.28 + 2.6,
      0.24 + Math.random() * 0.16,
      0.8, 1.25,
      0xe0f2fe, 0x0284c7,
      10, 0.55, y + 0.02,
    );
    if (Math.random() < 0.55) {
      this.spawnPuff(
        x + (Math.random() - 0.5) * 0.3,
        y + 0.14,
        z + 0.75,
        (Math.random() - 0.5) * 0.8,
        0.35 + Math.random() * 0.5,
        runSpeed * 0.18 + 1.4,
        0.24, 0.85,
        0.36, 0.24,
        0x7dd3fc, 0x0369a1,
        2.5, -0.3,
      );
    }
  }

  /** Dramatic ignition blast on jetpack takeoff: flash, downward compression ring, embers & smoke ring. */
  public emitJetpackIgnition(x: number, y: number, z: number): void {
    this.spawnGlow(x, y + 0.72, z + 0.35, 0, -0.6, 0.4, 0.9, 3.8, 0.38, 1.0, 0xfff7d6, true);
    this.spawnGlow(x, y + 0.55, z + 0.4, 0, -1.2, 0.6, 0.75, 3.2, 0.42, 0.85, 0xff7b14, false);
    this.spawnRing(x, Math.max(0.12, y + 0.1), z + 0.25, 0, 1, 0, 0.45, 4.4, 0.48, 0.88, 0xfb923c);
    this.spawnRing(x, Math.max(0.14, y + 0.25), z + 0.25, 0, 1, 0, 0.3, 2.8, 0.34, 0.92, 0xfef08a);

    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + Math.random() * 0.22;
      const spd = 2.8 + Math.random() * 4.8;
      this.spawnSpark(
        x + Math.cos(a) * 0.16,
        y + 0.75,
        z + 0.36 + Math.sin(a) * 0.16,
        Math.cos(a) * spd,
        -5.8 - Math.random() * 4.6,
        Math.sin(a) * spd + 1.8,
        0.38 + Math.random() * 0.28,
        1.15, 1.85,
        0xfffbeb, 0xea580c,
        7, 0.42, 0.06,
      );
    }

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
      const r = 0.22 + Math.random() * 0.25;
      this.spawnPuff(
        x + Math.cos(a) * r,
        y + 0.35,
        z + 0.4 + Math.sin(a) * r,
        Math.cos(a) * 2.6,
        -1.6 - Math.random() * 1.4,
        Math.sin(a) * 2.0 + 1.8,
        0.52, 2.25,
        0.72 + Math.random() * 0.32,
        0.46,
        0xffedd5, 0x4b5563,
        2.1, -0.45,
      );
    }
  }

  /** Twin-nozzle core plasma glow, tight incandescent embers & rich two-tone billowing exhaust smoke. */
  public emitJetpackExhaust(
    lx: number, ly: number, lz: number,
    rx: number, ry: number, rz: number,
    runSpeed = 16,
    intensity = 1.0,
  ): void {
    const nozzles: Array<[number, number, number, number]> = [
      [lx, ly, lz, -1],
      [rx, ry, rz, 1],
    ];
    const slipZ = Math.min(8.5, runSpeed * 0.25 + 2.8);

    for (const [nx, ny, nz, side] of nozzles) {
      // 1. Soft fiery orange-amber glow puff right behind flame throat/tail (away from legs)
      this.spawnGlow(
        nx + side * 0.14 + (Math.random() - 0.5) * 0.05,
        ny - 0.24 - Math.random() * 0.18,
        nz + 0.34 + Math.random() * 0.12,
        side * 0.65 + (Math.random() - 0.5) * 0.4,
        -2.2 - Math.random() * 1.4,
        slipZ * 0.62,
        0.34 * intensity,
        0.88 * intensity,
        0.16 + Math.random() * 0.08,
        0.46 * Math.min(1.15, intensity),
        Math.random() > 0.3 ? 0xff6a14 : 0xfbbf24,
        false,
      );

      // 2. Tight, crackling fiery ember sparks fanning outward and backward along the thrust vector
      const sparkCount = intensity > 0.75 ? 2 : 1;
      for (let s = 0; s < sparkCount; s++) {
        this.spawnSpark(
          nx + side * (0.14 + Math.random() * 0.16),
          ny - 0.28 - Math.random() * 0.30,
          nz + 0.36 + Math.random() * 0.22,
          side * (1.4 + Math.random() * 1.9) + (Math.random() - 0.5) * 1.2,
          -4.2 - Math.random() * 3.0 * Math.max(0.5, intensity),
          slipZ * 0.88 + 1.8 + Math.random() * 2.4,
          0.18 + Math.random() * 0.18,
          0.62 + Math.random() * 0.26,
          0.42 + Math.random() * 0.24,
          Math.random() > 0.35 ? 0xffe066 : 0xff7b14,
          Math.random() > 0.4 ? 0xea580c : 0x991b1b,
          6.5, 0.28, 0.06,
        );
      }

      // 3. Dense fire-illuminated amber/peach inner smoke emerging right where the flame tail dissolves
      for (let k = 0; k < 2; k++) {
        this.spawnPuff(
          nx + side * (0.28 + Math.random() * 0.16),
          ny - 0.56 - Math.random() * 0.28,
          nz + 0.58 + Math.random() * 0.22,
          side * (0.85 + Math.random() * 0.55) + (Math.random() - 0.5) * 0.75,
          -1.45 - Math.random() * 1.1,
          slipZ * 0.62 + 1.2 + Math.random() * 1.5,
          0.66, 2.25,
          0.72 + Math.random() * 0.26,
          0.56,
          k === 0 ? 0xfdba74 : 0xe7d3be,
          0x6b7280,
          2.25, -0.85,
        );
      }

      // 4. Thick billowing twin rocket smoke clouds (warm sunlit light-gray -> rich charcoal)
      for (let k = 0; k < 2; k++) {
        this.spawnPuff(
          nx + side * (0.34 + Math.random() * 0.24),
          ny - 0.78 - Math.random() * 0.34,
          nz + 0.76 + Math.random() * 0.28,
          side * (1.05 + Math.random() * 0.75) + (Math.random() - 0.5) * 1.15,
          -0.85 - Math.random() * 0.95,
          slipZ * 0.72 + 1.4 + Math.random() * 1.8,
          0.92, 3.35,
          1.15 + Math.random() * 0.42,
          0.60,
          k === 0 ? 0xd6d3d1 : 0xb8bdc4,
          0x3f434a,
          2.05, -1.05,
        );
      }

      // 5. Lingering wide turbulent vapor trail curling outward behind the runner
      this.spawnPuff(
        nx + side * (0.40 + Math.random() * 0.30),
        ny - 0.95 - Math.random() * 0.40,
        nz + 0.98 + Math.random() * 0.34,
        side * (1.25 + Math.random() * 0.85) + (Math.random() - 0.5) * 1.4,
        -0.4 - Math.random() * 0.7,
        slipZ * 0.80 + 1.6 + Math.random() * 2.0,
        1.22, 4.15,
        1.55 + Math.random() * 0.50,
        0.44,
        0x9ca3af,
        0x374151,
        1.9, -1.25,
      );
    }
  }

  /** Crisp golden starburst glint + spark rays + mini ring on coin pickup! */
  public emitCoinPickup(x: number, y: number, z: number, combo: number): void {
    const boost = Math.min(1.4, 1 + combo * 0.03);
    // Crisp anamorphic starburst flash
    this.spawnGlow(x, y, z, 0, 0.4, 0, 0.65 * boost, 1.85 * boost, 0.24, 0.96, 0xfff3b0, true);
    // Warm core bloom
    this.spawnGlow(x, y, z, 0, 0.2, 0, 0.45, 1.25, 0.2, 0.72, 0xfbbf24, false);
    // Expanding golden ring
    this.spawnRing(x, y, z, 0, 0, 1, 0.28, 1.55 * boost, 0.3, 0.78, 0xfde047);

    // 10 directional gleaming gold spark streaks radiating outward
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.6 + Math.random() * 3.4;
      this.spawnSpark(
        x, y, z,
        Math.cos(a) * spd,
        Math.sin(a) * spd * 0.85 + 1.2,
        (Math.random() - 0.5) * 2.6,
        0.26 + Math.random() * 0.18,
        0.78, 1.1,
        0xfffbeb, 0xf59e0b,
        12, 0.4, 0.06,
      );
    }
    // Delicate golden dust shimmer
    for (let i = 0; i < 2; i++) {
      this.spawnPuff(
        x + (Math.random() - 0.5) * 0.25,
        y + (Math.random() - 0.5) * 0.2,
        z,
        (Math.random() - 0.5) * 1.4,
        0.9 + Math.random() * 1.1,
        (Math.random() - 0.5) * 1.2,
        0.28, 0.9,
        0.38, 0.3,
        0xfef08a, 0xd97706,
        3.0, -0.4,
      );
    }
  }

  /** Jump takeoff air-compression ring, radial ballast spray & soft sneakers boost sparks. */
  public emitJump(x: number, y: number, z: number, sneakersBoost: boolean): void {
    this.spawnRing(x, y + 0.08, z, 0, 1, 0, 0.35, sneakersBoost ? 2.4 : 1.75, 0.32, sneakersBoost ? 0.85 : 0.45, sneakersBoost ? 0x4ade80 : 0xffe4b5);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random() * 0.45;
      this.spawnPuff(
        x + Math.cos(a) * 0.22,
        y + 0.12,
        z + Math.sin(a) * 0.18,
        Math.cos(a) * (1.8 + Math.random() * 1.4),
        0.7 + Math.random() * 0.9,
        Math.sin(a) * (1.6 + Math.random() * 1.2) + 0.8,
        0.34, 1.18,
        0.46 + Math.random() * 0.2,
        0.36,
        0xd6c3a5, 0x7c6850,
        2.8, -0.25,
      );
    }

    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 2.8;
      this.spawnDebris(
        x + Math.cos(a) * 0.18,
        y + 0.08,
        z + Math.sin(a) * 0.14,
        Math.cos(a) * spd,
        2.0 + Math.random() * 2.4,
        Math.sin(a) * spd + 1.0,
        0.42 + Math.random() * 0.38,
        0.28 + Math.random() * 0.2,
        0.44 + Math.random() * 0.3,
        0.42 + Math.random() * 0.25,
        i % 2 === 0 ? 0x5c5042 : 0x827462,
        20, 0.34, y + 0.04,
      );
    }

    if (sneakersBoost) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        this.spawnSpark(
          x, y + 0.18, z,
          Math.cos(a) * 3.8,
          1.4 + Math.random() * 3.2,
          Math.sin(a) * 3.8,
          0.32, 0.9, 1.25,
          0xecfdf5, 0x22c55e,
          12, 0.45, y + 0.04,
        );
      }
    }
  }

  /** Heavy radial dust shockwave ring, bouncing gravel burst & scuff decal on landing! */
  public emitLand(x: number, y: number, z: number, intensity: number): void {
    const k = Math.max(0.45, Math.min(1.5, 0.55 + intensity * 0.95));
    // Ground shockwave dust ring
    this.spawnRing(x, y + 0.07, z, 0, 1, 0, 0.4, 2.5 * k, 0.36 + k * 0.1, 0.52 * Math.min(1.2, k), 0xe8d5b7);

    // Subtle ground scuff on hard drops
    if (intensity > 0.55 && y < 0.25) {
      this.spawnDecal(x, 0, z, 1.25 * k, 'scuff', 0.36, 6.5);
    }

    const puffN = Math.round(7 + k * 5);
    for (let i = 0; i < puffN; i++) {
      const a = (i / puffN) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const spd = (2.1 + Math.random() * 2.2) * k;
      this.spawnPuff(
        x + Math.cos(a) * 0.24,
        y + 0.12,
        z + Math.sin(a) * 0.24,
        Math.cos(a) * spd,
        0.55 + Math.random() * 1.15 * k,
        Math.sin(a) * spd,
        0.38 * k, 1.45 * k,
        0.5 + Math.random() * 0.28,
        0.42,
        0xcab699, 0x76634d,
        2.9, -0.18,
      );
    }

    const rockN = Math.round(6 + k * 6);
    for (let i = 0; i < rockN; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (2.0 + Math.random() * 3.4) * k;
      this.spawnDebris(
        x + Math.cos(a) * 0.2,
        y + 0.08,
        z + Math.sin(a) * 0.2,
        Math.cos(a) * spd,
        (2.0 + Math.random() * 2.8) * k,
        Math.sin(a) * spd,
        0.45 + Math.random() * 0.45,
        0.28 + Math.random() * 0.26,
        0.48 + Math.random() * 0.4,
        0.46 + Math.random() * 0.3,
        i % 3 === 0 ? 0x3e352c : i % 3 === 1 ? 0x6b5d4d : 0x91816e,
        21, 0.36, y + 0.04,
      );
    }
  }

  /** Crisp sideways drift dust & tiny sparks when snapping lanes. */
  public emitLaneSwitch(x: number, y: number, z: number, moveDir: number): void {
    const pushX = -moveDir;
    for (let i = 0; i < 4; i++) {
      this.spawnPuff(
        x + (Math.random() - 0.5) * 0.2,
        y + 0.16 + Math.random() * 0.15,
        z + 0.12,
        pushX * (1.8 + Math.random() * 2.2),
        0.45 + Math.random() * 0.65,
        0.8 + Math.random() * 1.4,
        0.28, 0.95,
        0.38 + Math.random() * 0.14,
        0.32,
        0xddc9ab, 0x806c53,
        2.9, -0.2,
      );
    }
    for (let i = 0; i < 4; i++) {
      this.spawnDebris(
        x, y + 0.1, z + 0.1,
        pushX * (2.2 + Math.random() * 2.6),
        1.2 + Math.random() * 1.6,
        (Math.random() - 0.5) * 2.0,
        0.35, 0.25, 0.38,
        0.34, 0x6b5c4c,
        19, 0.3, y + 0.04,
      );
    }
  }

  /** Color-coded radial aura blast, dual shockwave rings & spiraling energy embers for power-ups. */
  public emitPowerUp(x: number, y: number, z: number, powerupType?: string): void {
    let cCore = 0xffffff;
    let cMain = 0x38bdf8;
    let cDeep = 0x0284c7;
    if (powerupType === 'multiplier') {
      cCore = 0xfffbeb; cMain = 0xfbbf24; cDeep = 0xd97706;
    } else if (powerupType === 'sneakers') {
      cCore = 0xecfdf5; cMain = 0x4ade80; cDeep = 0x15803d;
    } else if (powerupType === 'jetpack') {
      cCore = 0xfff7ed; cMain = 0xf97316; cDeep = 0xb91c1c;
    } else if (powerupType === 'magnet') {
      cCore = 0xfff1f2; cMain = 0xf43f5e; cDeep = 0x9f1239;
    }

    this.spawnGlow(x, y, z, 0, 0.4, 0, 0.9, 3.4, 0.36, 0.98, cCore, true);
    this.spawnGlow(x, y, z, 0, 0.2, 0, 0.7, 2.8, 0.42, 0.68, cMain, false);
    this.spawnRing(x, y, z, 0, 0, 1, 0.4, 3.4, 0.42, 0.9, cMain);
    this.spawnRing(x, Math.max(0.08, y - 0.85), z, 0, 1, 0, 0.5, 3.6, 0.48, 0.78, cMain);

    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const spd = 3.2 + Math.random() * 4.4;
      this.spawnSpark(
        x, y, z,
        Math.cos(a) * spd,
        (Math.random() - 0.2) * 5.2 + 2.0,
        Math.sin(a) * spd,
        0.38 + Math.random() * 0.24,
        1.05, 1.35,
        cCore, cDeep,
        9, 0.5, 0.06,
      );
    }

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.spawnPuff(
        x + Math.cos(a) * 0.35,
        y + (Math.random() - 0.5) * 0.4,
        z + Math.sin(a) * 0.35,
        Math.cos(a) * 2.2,
        1.0 + Math.random() * 2.0,
        Math.sin(a) * 2.2,
        0.48, 1.6,
        0.58, 0.34,
        cMain, cDeep,
        2.6, -0.5,
      );
    }
  }

  /** Cyber-cyan energy ring pulse when activating Hoverboard. */
  public emitHoverboardOn(x: number, y: number, z: number): void {
    this.spawnRing(x, y + 0.14, z, 0, 1, 0, 0.45, 3.2, 0.42, 0.92, 0x38bdf8);
    this.spawnGlow(x, y + 0.25, z, 0, 0.2, 0, 0.7, 2.4, 0.3, 0.85, 0xe0f2fe, true);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.spawnSpark(
        x + Math.cos(a) * 0.3, y + 0.16, z + Math.sin(a) * 0.3,
        Math.cos(a) * 4.5, 1.2 + Math.random() * 2.6, Math.sin(a) * 4.5,
        0.35 + Math.random() * 0.18, 0.95, 1.3,
        0xe0f2fe, 0x0284c7, 10, 0.55, 0.05,
      );
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this.spawnPuff(
        x + Math.cos(a) * 0.35, y + 0.14, z + Math.sin(a) * 0.35,
        Math.cos(a) * 2.4, 0.6 + Math.random() * 0.8, Math.sin(a) * 2.4,
        0.4, 1.35, 0.5, 0.34, 0x7dd3fc, 0x0369a1, 2.7, -0.35,
      );
    }
  }

  /** Shattering cyan/carbon composite shards, electric arc sparks, flash & shockwave on board break. */
  public emitHoverboardBreak(x: number, y: number, z: number): void {
    this.spawnGlow(x, y, z, 0, 0, 0, 1.4, 4.8, 0.26, 1.0, 0xffffff, true);
    this.spawnGlow(x, y, z, 0, 0, 0, 1.1, 3.8, 0.36, 0.82, 0x38bdf8, false);
    this.spawnRing(x, y, z, 0, 0, 1, 0.5, 5.2, 0.44, 0.95, 0x38bdf8);
    this.spawnRing(x, 0.08, z, 0, 1, 0, 0.6, 5.6, 0.52, 0.82, 0x7dd3fc);
    this.spawnDecal(x, 0, z, 2.2, 'scuff', 0.58, 9.0);

    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.15) * 6.5;
      const spd = 4.2 + Math.random() * 7.2;
      this.spawnSpark(
        x, y, z,
        Math.cos(a) * spd, elev + 2.6, Math.sin(a) * spd,
        0.38 + Math.random() * 0.32, 1.15, 1.5,
        0xf0f9ff, 0x0284c7, 16, 0.58, 0.06,
      );
    }

    const shardPalette = [0x38bdf8, 0x0ea5e9, 0x1e293b, 0xf8fafc];
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3.2 + Math.random() * 6.5;
      this.spawnDebris(
        x + (Math.random() - 0.5) * 0.4,
        y + (Math.random() - 0.5) * 0.35,
        z,
        Math.cos(a) * spd,
        3.2 + Math.random() * 5.2,
        Math.sin(a) * spd,
        0.95 + Math.random() * 1.1,
        0.22 + Math.random() * 0.18,
        0.55 + Math.random() * 0.7,
        0.85 + Math.random() * 0.55,
        shardPalette[i % shardPalette.length],
        21, 0.42, 0.06,
      );
    }

    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      this.spawnPuff(
        x + Math.cos(a) * 0.3, y + (Math.random() - 0.3) * 0.4, z,
        Math.cos(a) * (2.0 + Math.random() * 3.0),
        1.2 + Math.random() * 2.8,
        Math.sin(a) * (2.0 + Math.random() * 3.0),
        0.55, 2.2, 0.78 + Math.random() * 0.35, 0.46,
        0xbae6fd, 0x334155, 2.4, -0.5,
      );
    }
  }

  /** Tactical non-fatal stumble impact: amber sparks, splinter chips, small crimson graze & dust puff. */
  public emitStumble(x: number, y: number, z: number): void {
    this.spawnGlow(x, y, z, 0, 0, 0, 0.9, 2.8, 0.2, 0.95, 0xffedd5, true);
    this.spawnRing(x, y, z, 0, 0, 1, 0.35, 2.6, 0.3, 0.76, 0xfb923c);
    this.spawnDecal(x, 0, z, 1.35, 'scuff', 0.45, 7.0);

    // Metallic amber sparks
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3.2 + Math.random() * 5.2;
      this.spawnSpark(
        x, y, z,
        Math.cos(a) * spd, 2.0 + Math.random() * 4.4, Math.sin(a) * spd + 1.2,
        0.3 + Math.random() * 0.25, 0.95, 1.4,
        0xfff7ed, 0xea580c, 18, 0.52, 0.06,
      );
    }

    // Small crimson graze splatter droplets
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.0;
      this.spawnDroplet(
        x, y, z,
        Math.cos(a) * spd, 2.2 + Math.random() * 3.4, Math.sin(a) * spd + 1.6,
        0.48 + Math.random() * 0.28, 0.8 + Math.random() * 0.55, 1.15,
        0xc81d25, 0x5c0a0e, 22, 0.14, 0.055, i % 6 === 0,
      );
    }

    // Faint crimson mist + barrier splinters + dust
    for (let i = 0; i < 4; i++) {
      this.spawnPuff(
        x + (Math.random() - 0.5) * 0.3, y, z,
        (Math.random() - 0.5) * 3.2, 0.8 + Math.random() * 2.0, (Math.random() - 0.5) * 2.8,
        0.45, 1.55, 0.58, 0.34, 0x9b1c1c, 0x450a0a, 2.8, 0.2,
      );
    }
    for (let i = 0; i < 10; i++) {
      this.spawnDebris(
        x, y, z,
        (Math.random() - 0.5) * 6.0, 2.5 + Math.random() * 4.2, (Math.random() - 0.5) * 5.0 + 1.5,
        1.1, 0.25, 0.42, 0.65 + Math.random() * 0.3,
        i % 2 === 0 ? 0xeab308 : 0x334155, 20, 0.38, 0.055,
      );
    }
  }

  /**
   * Full blockbuster cinematic crash impact:
   *  - Bright white-orange impact flash flare + double shockwave rings
   *  - Bouncing hot metallic sparks off steel rails
   *  - Glossy crimson blood droplets & mist spray with organic ground splatters
   *  - Tumbling paint/metal/wood/ballast shards
   *  - Thick billowing warm smoke & dust plume
   */
  public emitCrash(x: number, y: number, z: number): void {
    // 1. Impact flash + dual shockwave rings
    this.spawnGlow(x, y, z, 0, 0, 0, 1.6, 5.4, 0.28, 1.0, 0xfff7ed, true);
    this.spawnGlow(x, y, z, 0, 0, 0, 1.2, 4.2, 0.38, 0.82, 0xf97316, false);
    this.spawnRing(x, y, z, 0, 0, 1, 0.45, 5.4, 0.44, 0.96, 0xffd166);
    this.spawnRing(x, 0.09, z, 0, 1, 0, 0.55, 6.2, 0.58, 0.84, 0xfb923c);

    // 2. Ground impact scuff + main organic crimson splatter decal
    this.spawnDecal(x, 0, z + 0.15, 2.8, 'scuff', 0.62, 16);
    this.spawnDecal(x, 0, z + 0.35, 2.5, 'blood', 0.92, 18);
    this.spawnDecal(x + 0.65, 0, z + 0.75, 1.35, 'blood', 0.8, 18);
    this.spawnDecal(x - 0.58, 0, z - 0.18, 1.15, 'blood', 0.78, 18);

    // 3. Hot metallic sparks bouncing wildly off steel rails & train front
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 4.0 + Math.random() * 9.5;
      this.spawnSpark(
        x + (Math.random() - 0.5) * 0.35,
        y + (Math.random() - 0.5) * 0.4,
        z,
        Math.cos(a) * spd,
        2.5 + Math.random() * 7.8,
        Math.sin(a) * spd + 2.2,
        0.45 + Math.random() * 0.42,
        1.15 + Math.random() * 0.35,
        1.65,
        0xfffbeb,
        i % 3 === 0 ? 0xef4444 : 0xf97316,
        19, 0.58, 0.06,
      );
    }

    // 4. Glossy velocity-stretched crimson blood droplet burst (with decal splashes on landing)
    for (let i = 0; i < 56; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.8 + Math.random() * 8.2;
      const isFine = i % 3 === 0;
      this.spawnDroplet(
        x + (Math.random() - 0.5) * 0.34,
        y + (Math.random() - 0.5) * 0.36,
        z + (Math.random() - 0.5) * 0.28,
        Math.cos(a) * spd,
        2.4 + Math.random() * 6.8,
        Math.sin(a) * spd + 2.8,
        0.65 + Math.random() * 0.52,
        isFine ? 0.8 + Math.random() * 0.4 : 1.25 + Math.random() * 0.85,
        isFine ? 1.65 : 1.25,
        i % 4 === 0 ? 0xef233c : 0xa31621,
        0x46070c,
        22, 0.14, 0.055,
        i % 8 === 0,
      );
    }

    // 5. Dense crimson mist cloud layered with warm dust & dark smoke plume
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 4.5;
      this.spawnPuff(
        x + (Math.random() - 0.5) * 0.5,
        y + (Math.random() - 0.3) * 0.5,
        z + (Math.random() - 0.5) * 0.32,
        Math.cos(a) * spd,
        0.9 + Math.random() * 3.2,
        Math.sin(a) * spd + 1.5,
        0.85, 3.05,
        0.98 + Math.random() * 0.48,
        0.62,
        0xc1121f, 0x46070c,
        2.1, 0.28,
      );
    }
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 4.8;
      this.spawnPuff(
        x + (Math.random() - 0.5) * 0.65,
        y - 0.25 + Math.random() * 0.6,
        z + (Math.random() - 0.5) * 0.4,
        Math.cos(a) * spd,
        1.2 + Math.random() * 3.4,
        Math.sin(a) * spd + 1.0,
        0.75, 3.1,
        1.05 + Math.random() * 0.55,
        0.48,
        i % 2 === 0 ? 0xc2b29b : 0x52525b,
        0x27272a,
        2.1, -0.45,
      );
    }

    // 6. Physical tumbling debris shards (metal plates, wood, hazard yellow, ballast)
    const debrisPalette = [0xef4444, 0x334155, 0xf59e0b, 0x94a3b8, 0x5c5042];
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3.0 + Math.random() * 7.8;
      this.spawnDebris(
        x + (Math.random() - 0.5) * 0.4,
        y + (Math.random() - 0.3) * 0.4,
        z,
        Math.cos(a) * spd,
        3.2 + Math.random() * 6.5,
        Math.sin(a) * spd + 2.4,
        0.8 + Math.random() * 1.35,
        0.24 + Math.random() * 0.3,
        0.5 + Math.random() * 0.85,
        0.95 + Math.random() * 0.6,
        debrisPalette[i % debrisPalette.length],
        22, 0.42, 0.055,
      );
    }
  }

  /** Per-frame update of all 8 cinematic VFX systems. Zero allocations! */
  public update(dt: number, worldDz: number, isPlaying: boolean): void {
    this.elapsed += dt;
    const airDz = isPlaying ? worldDz * 0.38 : 0.42 * dt;

    // 1. Volumetric Puffs
    for (let i = 0; i < PUFF_COUNT; i++) {
      const p = this.puffs[i];
      if (!p.active) {
        this.puffAlpha[i] = 0;
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.puffAlpha[i] = 0;
        continue;
      }
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vz *= damp;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt + worldDz * 0.25;
      p.rot += p.vRot * dt;

      const u = p.life / p.maxLife;
      const easeOut = 1 - (1 - u) * (1 - u);
      const fadeIn = Math.min(1, u / 0.14);
      const fadeOut = Math.pow(1 - u, 1.55);

      const i3 = i * 3;
      this.puffPos[i3] = p.x;
      this.puffPos[i3 + 1] = p.y;
      this.puffPos[i3 + 2] = p.z;
      this.puffSize[i] = p.sizeStart + (p.sizeEnd - p.sizeStart) * easeOut;
      this.puffAlpha[i] = p.alpha * fadeIn * fadeOut;
      this.puffRot[i] = p.rot;
      this.puffColor[i3] = p.r0 + (p.r1 - p.r0) * u;
      this.puffColor[i3 + 1] = p.g0 + (p.g1 - p.g0) * u;
      this.puffColor[i3 + 2] = p.b0 + (p.b1 - p.b0) * u;
    }
    (this.puffGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.puffGeo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
    (this.puffGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.puffGeo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    (this.puffGeo.attributes.aRot as THREE.BufferAttribute).needsUpdate = true;

    // 2. Bokeh Motes & Transient Flares/Starbursts
    for (let i = 0; i < MOTE_COUNT; i++) {
      const m = this.motes[i];
      m.x += (m.vx + Math.sin(this.elapsed * 0.9 + m.phase) * 0.28) * dt;
      m.y += Math.sin(this.elapsed * 1.25 + m.phase) * m.vy * dt;
      m.z += airDz;
      if (m.z > 9.5) {
        m.z = -62 - Math.random() * 6;
        m.x = (Math.random() - 0.5) * 19;
        m.y = 0.5 + Math.random() * 7.6;
      }
      const twinkle = 0.5 + 0.5 * Math.sin(this.elapsed * 2.4 + m.phase * 1.7);
      const i3 = i * 3;
      this.glowPos[i3] = m.x;
      this.glowPos[i3 + 1] = m.y;
      this.glowPos[i3 + 2] = m.z;
      this.glowSize[i] = m.size * (0.85 + twinkle * 0.35);
      this.glowAlpha[i] = 0.16 + twinkle * 0.26;
      this.glowRot[i] = m.phase;
      this.glowStar[i] = 0;
      this.glowColor[i3] = m.r;
      this.glowColor[i3 + 1] = m.g;
      this.glowColor[i3 + 2] = m.b;
    }

    for (let i = 0; i < this.glows.length; i++) {
      const g = this.glows[i];
      const slot = MOTE_START + MOTE_COUNT + i;
      if (!g.active) {
        this.glowAlpha[slot] = 0;
        continue;
      }
      g.life += dt;
      if (g.life >= g.maxLife) {
        g.active = false;
        this.glowAlpha[slot] = 0;
        continue;
      }
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.z += g.vz * dt;
      g.rot += g.vRot * dt;

      const u = g.life / g.maxLife;
      const easeOut = 1 - Math.pow(1 - u, 2.2);
      const fade = Math.pow(1 - u, 1.35);

      const i3 = slot * 3;
      this.glowPos[i3] = g.x;
      this.glowPos[i3 + 1] = g.y;
      this.glowPos[i3 + 2] = g.z;
      this.glowSize[slot] = g.sizeStart + (g.sizeEnd - g.sizeStart) * easeOut;
      this.glowAlpha[slot] = g.alpha * fade;
      this.glowRot[slot] = g.rot;
      this.glowStar[slot] = g.isStar ? 1.0 : 0.0;
      this.glowColor[i3] = g.r;
      this.glowColor[i3 + 1] = g.g;
      this.glowColor[i3 + 2] = g.b;
    }
    (this.glowGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.glowGeo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
    (this.glowGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.glowGeo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    (this.glowGeo.attributes.aRot as THREE.BufferAttribute).needsUpdate = true;
    (this.glowGeo.attributes.aStar as THREE.BufferAttribute).needsUpdate = true;

    // 3. Velocity-Aligned Additive Sparks
    let sparkDirty = false;
    for (let i = 0; i < SPARK_COUNT; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      sparkDirty = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        _mat4.makeScale(0, 0, 0);
        this.sparkMesh.setMatrixAt(i, _mat4);
        continue;
      }
      const damp = Math.exp(-s.drag * dt);
      s.vx *= damp;
      s.vz *= damp;
      s.vy -= s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.y < s.groundY && s.vy < 0) {
        s.y = s.groundY;
        s.vy = -s.vy * s.bounce;
        s.vx *= 0.72;
        s.vz *= 0.72;
      }

      const u = s.life / s.maxLife;
      const spd = Math.sqrt(s.vx * s.vx + s.vy * s.vy + s.vz * s.vz);
      if (spd > 0.01) {
        _velDir.set(s.vx / spd, s.vy / spd, s.vz / spd);
        _quat.setFromUnitVectors(_up, _velDir);
      } else {
        _quat.identity();
      }
      const fade = 1 - u;
      const rad = s.radius * (0.35 + fade * 0.75);
      const len = Math.max(0.28, Math.min(3.8, spd * 0.16 * s.stretch)) * (0.4 + fade * 0.65);
      _pos.set(s.x, s.y, s.z);
      _scale.set(rad, len, rad);
      _mat4.compose(_pos, _quat, _scale);
      this.sparkMesh.setMatrixAt(i, _mat4);
      _color.setRGB(
        s.r0 + (s.r1 - s.r0) * u,
        s.g0 + (s.g1 - s.g0) * u,
        s.b0 + (s.b1 - s.b0) * u,
      );
      this.sparkMesh.setColorAt(i, _color);
    }
    if (sparkDirty) {
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    }

    // 4. Glossy Liquid Droplets (Blood & Wet Gravel Sprays)
    let dropDirty = false;
    for (let i = 0; i < DROPLET_COUNT; i++) {
      const d = this.droplets[i];
      if (!d.active) continue;
      dropDirty = true;
      d.life += dt;
      if (d.life >= d.maxLife) {
        d.active = false;
        _mat4.makeScale(0, 0, 0);
        this.dropletMesh.setMatrixAt(i, _mat4);
        continue;
      }
      const damp = Math.exp(-d.drag * dt);
      d.vx *= damp;
      d.vz *= damp;
      d.vy -= d.gravity * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      if (d.y < d.groundY && d.vy < 0) {
        if (d.spawnDecalOnBounce) {
          d.spawnDecalOnBounce = false;
          this.spawnDecal(d.x, 0, d.z, 0.52 + Math.random() * 0.42, 'blood', 0.78, 16);
        }
        d.y = d.groundY;
        d.vy = -d.vy * d.bounce;
        d.vx *= 0.42;
        d.vz *= 0.42;
      }

      const u = d.life / d.maxLife;
      const spd = Math.sqrt(d.vx * d.vx + d.vy * d.vy + d.vz * d.vz);
      if (spd > 0.01) {
        _velDir.set(d.vx / spd, d.vy / spd, d.vz / spd);
        _quat.setFromUnitVectors(_up, _velDir);
      } else {
        _quat.identity();
      }
      const fade = Math.min(1, (1 - u) * 1.45);
      const rad = d.radius * fade;
      const len = d.radius * (0.75 + Math.min(1.65, spd * 0.14 * d.stretch)) * fade;
      _pos.set(d.x, d.y, d.z);
      _scale.set(rad, len, rad);
      _mat4.compose(_pos, _quat, _scale);
      this.dropletMesh.setMatrixAt(i, _mat4);
      _color.setRGB(
        d.r0 + (d.r1 - d.r0) * u,
        d.g0 + (d.g1 - d.g0) * u,
        d.b0 + (d.b1 - d.b0) * u,
      );
      this.dropletMesh.setColorAt(i, _color);
    }
    if (dropDirty) {
      this.dropletMesh.instanceMatrix.needsUpdate = true;
      if (this.dropletMesh.instanceColor) this.dropletMesh.instanceColor.needsUpdate = true;
    }

    // 5. Tumbling 3D Debris
    let debrisDirty = false;
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      const d = this.debris[i];
      if (!d.active) continue;
      debrisDirty = true;
      d.life += dt;
      if (d.life >= d.maxLife) {
        d.active = false;
        _mat4.makeScale(0, 0, 0);
        this.debrisMesh.setMatrixAt(i, _mat4);
        continue;
      }
      d.vy -= d.gravity * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      d.rx += d.vrx * dt;
      d.ry += d.vry * dt;
      d.rz += d.vrz * dt;
      if (d.y < d.groundY && d.vy < 0) {
        d.y = d.groundY;
        d.vy = -d.vy * d.bounce;
        d.vx *= 0.65;
        d.vz *= 0.65;
        d.vrx *= 0.6;
        d.vry *= 0.6;
        d.vrz *= 0.6;
      }
      const fade = Math.min(1, (1 - d.life / d.maxLife) * 2.2);
      _pos.set(d.x, d.y, d.z);
      _euler.set(d.rx, d.ry, d.rz);
      _quat.setFromEuler(_euler);
      _scale.set(d.sx * fade, d.sy * fade, d.sz * fade);
      _mat4.compose(_pos, _quat, _scale);
      this.debrisMesh.setMatrixAt(i, _mat4);
      this.debrisMesh.setColorAt(i, d.color);
    }
    if (debrisDirty) {
      this.debrisMesh.instanceMatrix.needsUpdate = true;
      if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    }

    // 6. Shockwave Rings
    let ringDirty = false;
    for (let i = 0; i < RING_COUNT; i++) {
      const r = this.rings[i];
      if (!r.active) {
        if (this.ringAlphas[i] !== 0) {
          this.ringAlphas[i] = 0;
          ringDirty = true;
        }
        continue;
      }
      ringDirty = true;
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
        this.ringAlphas[i] = 0;
        _mat4.makeScale(0, 0, 0);
        this.ringMesh.setMatrixAt(i, _mat4);
        continue;
      }
      const u = r.life / r.maxLife;
      const easeOut = 1 - Math.pow(1 - u, 3);
      const size = r.sizeStart + (r.sizeEnd - r.sizeStart) * easeOut;
      _pos.set(r.x, r.y, r.z);
      _velDir.set(r.nx, r.ny, r.nz).normalize();
      _quat.setFromUnitVectors(_fwd, _velDir);
      _scale.set(size, size, 1);
      _mat4.compose(_pos, _quat, _scale);
      this.ringMesh.setMatrixAt(i, _mat4);
      this.ringAlphas[i] = r.alpha * Math.pow(1 - u, 1.5);
      const i3 = i * 3;
      this.ringColors[i3] = r.r;
      this.ringColors[i3 + 1] = r.g;
      this.ringColors[i3 + 2] = r.b;
    }
    if (ringDirty) {
      this.ringMesh.instanceMatrix.needsUpdate = true;
      this.ringAlphaAttr.needsUpdate = true;
      this.ringColorAttr.needsUpdate = true;
    }

    // 7. Ground Decals (scroll backward with track speed)
    for (let i = 0; i < DECAL_COUNT; i++) {
      const d = this.decals[i];
      if (!d.active) continue;
      d.life += dt;
      d.mesh.position.z += worldDz;
      if (d.life >= d.maxLife || d.mesh.position.z > 16) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      const u = d.life / d.maxLife;
      const fade = u > 0.7 ? (1 - u) / 0.3 : 1;
      d.mat.opacity = d.baseOpacity * fade;
    }

    // 8. Wind-Blown Curved Oak Leaves
    for (let i = 0; i < LEAF_COUNT; i++) {
      const l = this.leaves[i];
      l.x += (l.vx + Math.sin(this.elapsed * 1.9 + l.phase) * 1.15) * dt;
      l.y += (l.vy + Math.cos(this.elapsed * 2.2 + l.phase) * 0.25) * dt;
      l.z += isPlaying ? worldDz * 0.55 : 0.85 * dt;
      l.rx += l.vrx * dt;
      l.ry += l.vry * dt;
      l.rz += l.vrz * dt;
      if (l.y < 0.1 || l.z > 10 || Math.abs(l.x) > 10.5) {
        l.x = (Math.random() < 0.5 ? -1 : 1) * (4.2 + Math.random() * 4.2);
        l.y = 4.2 + Math.random() * 4.2;
        l.z = -18 - Math.random() * 42;
      }
      _pos.set(l.x, l.y, l.z);
      _euler.set(l.rx, l.ry, l.rz);
      _quat.setFromEuler(_euler);
      _scale.setScalar(l.scale);
      _mat4.compose(_pos, _quat, _scale);
      this.leafMesh.setMatrixAt(i, _mat4);
    }
    this.leafMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.puffGeo.dispose();
    this.puffMat.dispose();
    this.glowGeo.dispose();
    this.glowMat.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.dropletGeo.dispose();
    this.dropletMat.dispose();
    this.debrisGeo.dispose();
    this.debrisMat.dispose();
    this.ringGeo.dispose();
    this.ringMat.dispose();
    this.decalGeo.dispose();
    for (const d of this.decals) d.mat.dispose();
    this.leafGeo.dispose();
    this.leafMat.dispose();
    this.puffTex.dispose();
    this.glowTex.dispose();
    this.starTex.dispose();
    this.bloodDecalTex.dispose();
    this.scuffDecalTex.dispose();
    this.leafTex.dispose();
    this.root.parent?.remove(this.root);
  }
}
