import * as THREE from 'three';

/**
 * Multi-layered procedural GLSL rocket plume assembly for the hero jetpack.
 *
 * Designed to read with rich, saturated orange/amber/crimson fire contrast
 * against a bright golden-hour daytime sky (NormalBlending outer turbulent
 * fire body + restrained AdditiveBlending Mach shock diamonds core).
 */

export interface JetpackNozzlePlume {
  group: THREE.Group;
  exitAnchor: THREE.Object3D;
  update: (time: number, intensity: number, swayX: number, swayZ: number) => void;
  dispose: () => void;
}

export interface JetpackFlamesController {
  left: JetpackNozzlePlume;
  right: JetpackNozzlePlume;
  light: THREE.PointLight;
  update: (
    time: number,
    intensity: number,
    bankTilt: number,
    fuelRatio: number,
  ) => void;
  setActive: (active: boolean) => void;
  dispose: () => void;
}

const GLSL_NOISE = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * valueNoise(p);
    p = rot * p * 2.07 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
`;

const PLUME_VERT = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uSeed;
uniform float uSwayX;
uniform float uSwayZ;
uniform float uFlutter;
uniform float uLength;

varying vec2 vUv;
varying float vT;
varying vec3 vNormalW;
varying vec3 vViewDirW;

void main() {
  vUv = uv;
  float t = clamp(-position.y / max(0.001, uLength), 0.0, 1.0);
  vT = t;

  vec3 pos = position;
  float lenScale = mix(0.45, 1.06, clamp(uIntensity, 0.0, 1.25));
  pos.y *= lenScale;

  // High-frequency radial breathing pulse near throat + billowing flutter toward tail
  float pulse = 1.0 + sin(uTime * 54.0 + uSeed - t * 13.0) * 0.055 * (0.25 + t);
  float swell = 1.0 + sin(uTime * 31.0 + uSeed * 1.9 - t * 9.0) * 0.11 * t;
  pos.x *= pulse * swell;
  pos.z *= pulse * swell;

  // Aerodynamic slipstream bend & turbulent whip growing down the plume (aways from legs)
  float bend = pow(t, 1.65);
  float whipX = sin(uTime * 42.0 - t * 11.5 + uSeed) * 0.065 * uFlutter * bend;
  float whipZ = cos(uTime * 37.0 - t * 10.5 + uSeed * 1.7) * 0.065 * uFlutter * bend;
  pos.x += uSwayX * bend + whipX;
  pos.z += uSwayZ * bend + whipZ;

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewDirW = normalize(cameraPosition - worldPos.xyz);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const OUTER_FLAME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uSeed;

varying vec2 vUv;
varying float vT;
varying vec3 vNormalW;
varying vec3 vViewDirW;

${GLSL_NOISE}

void main() {
  float t = vT;
  float angle = vUv.x * 6.2831853;

  // Fast downward turbulent kerosene/rocket-fuel flow without UV seam
  float n1 = fbm(vec2(sin(angle) * 1.55 + uSeed, t * 4.6 - uTime * 21.0));
  float n2 = fbm(vec2(cos(angle) * 2.4 - uSeed * 0.6, t * 9.2 - uTime * 32.0));
  float turb = mix(n1, n2, 0.46);

  // Soft silhouette fade hides cylinder edges cleanly from any angle
  float ndv = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
  float edgeFade = pow(smoothstep(0.05, 0.86, ndv), 0.95);

  // Eroding jagged flame tongues toward the tail
  float tipMask = 1.0 - smoothstep(0.24, 0.96, t + (turb - 0.5) * 0.48);
  float throatFade = smoothstep(0.0, 0.04, t);
  float licks = smoothstep(0.24, 0.80, turb + (1.0 - t) * 0.42);
  float alphaShape = tipMask * throatFade * edgeFade * mix(0.62, 1.0, licks);

  // Saturated blackbody rocket fire gradient (reads richly against daylight sky!)
  float heat = clamp((1.0 - t) * 0.92 + turb * 0.32 + (ndv - 0.5) * 0.24, 0.0, 1.15);
  vec3 cSmoke   = vec3(0.28, 0.05, 0.02);
  vec3 cCrimson = vec3(0.82, 0.11, 0.015);
  vec3 cOrange  = vec3(1.0,  0.34, 0.03);
  vec3 cAmber   = vec3(1.0,  0.68, 0.10);
  vec3 cYellow  = vec3(1.0,  0.90, 0.44);

  vec3 col = mix(cSmoke, cCrimson, smoothstep(0.02, 0.20, heat));
  col = mix(col, cOrange, smoothstep(0.18, 0.48, heat));
  col = mix(col, cAmber,  smoothstep(0.46, 0.74, heat));
  col = mix(col, cYellow, smoothstep(0.72, 1.00, heat));

  float flicker = 0.92 + 0.14 * sin(uTime * 61.0 + uSeed) + 0.10 * (n2 - 0.5);
  float gain = clamp(uIntensity, 0.0, 1.25) * flicker;

  gl_FragColor = vec4(col * mix(0.82, 1.04, min(1.0, gain)), clamp(alphaShape * 0.94 * min(1.15, gain), 0.0, 0.95));
}
`;

const MACH_CORE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uSeed;

varying vec2 vUv;
varying float vT;
varying vec3 vNormalW;
varying vec3 vViewDirW;

${GLSL_NOISE}

void main() {
  float t = vT;
  float ndv = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
  float coreFade = pow(smoothstep(0.12, 0.92, ndv), 1.5);

  float angle = vUv.x * 6.2831853;
  float n = fbm(vec2(sin(angle) * 1.2 + uSeed, t * 5.8 - uTime * 28.0));

  // Four crisp supersonic standing Mach shock diamonds along the jet axis
  float d1 = exp(-pow((t - 0.10) / 0.055, 2.0));
  float d2 = exp(-pow((t - 0.29) / 0.062, 2.0)) * 0.88;
  float d3 = exp(-pow((t - 0.51) / 0.072, 2.0)) * 0.65;
  float d4 = exp(-pow((t - 0.75) / 0.085, 2.0)) * 0.36;
  float diamonds = (d1 + d2 + d3 + d4) * (0.86 + 0.22 * sin(uTime * 48.0 + uSeed));

  float throatCore = exp(-t * 6.2);
  float baseFade = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.55, 0.95, t + (n - 0.5) * 0.18));

  vec3 cCyanWhite = vec3(0.68, 0.90, 1.0);
  vec3 cHotWhite  = vec3(1.0,  0.96, 0.74);
  vec3 cAmber     = vec3(1.0,  0.52, 0.08);

  vec3 col = mix(cAmber, cHotWhite, smoothstep(0.18, 0.82, diamonds + throatCore * 0.6));
  col = mix(col, cCyanWhite, smoothstep(0.0, 0.22, 1.0 - t) * 0.5);

  float strength = (throatCore * 0.72 + diamonds * 0.86 + (1.0 - t) * 0.12) * coreFade * baseFade;
  float gain = clamp(uIntensity, 0.0, 1.25);

  // Restrained additive gain so diamonds stay crisp inside the orange mantle instead of clipping white
  gl_FragColor = vec4(col * (0.86 * gain), clamp(strength * gain * 0.82, 0.0, 0.88));
}
`;

const SHEATH_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uSeed;

varying vec2 vUv;
varying float vT;
varying vec3 vNormalW;
varying vec3 vViewDirW;

${GLSL_NOISE}

void main() {
  float t = vT;
  float ndv = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
  float edge = pow(smoothstep(0.06, 0.90, ndv), 1.3);

  float angle = vUv.x * 6.2831853;
  float n = fbm(vec2(cos(angle) * 2.4 - uSeed, t * 5.2 - uTime * 17.5));
  float wisps = smoothstep(0.46, 0.92, n + (1.0 - t) * 0.22);

  float env = smoothstep(0.06, 0.22, t) * (1.0 - smoothstep(0.32, 1.0, t));
  vec3 col = mix(vec3(0.24, 0.06, 0.03), vec3(0.92, 0.26, 0.03), (1.0 - t) * 0.72 + n * 0.28);

  float gain = clamp(uIntensity, 0.0, 1.25);
  float a = wisps * env * edge * 0.52 * min(1.0, gain);
  gl_FragColor = vec4(col, a);
}
`;

const HALO_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const HALO_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uSeed;

varying vec2 vUv;

void main() {
  vec2 p = vec2((vUv.x - 0.5) * 2.35, (vUv.y - 0.68) * 1.48);
  float d = length(p);
  float glow = pow(max(0.0, 1.0 - d), 2.55);

  float flicker = 0.9 + 0.12 * sin(uTime * 47.0 + uSeed);
  vec3 col = mix(vec3(0.95, 0.22, 0.02), vec3(1.0, 0.60, 0.14), smoothstep(0.4, 1.0, glow));
  float gain = clamp(uIntensity, 0.0, 1.25) * flicker;
  gl_FragColor = vec4(col * (0.42 * gain), glow * 0.16 * gain);
}
`;

const THROAT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uSeed;

varying vec2 vUv;

void main() {
  float d = length(vUv - vec2(0.5)) * 2.0;
  float core = max(0.0, 1.0 - d);
  float hot = pow(core, 0.78);
  float flicker = 0.93 + 0.10 * sin(uTime * 68.0 + uSeed);
  vec3 cRim = vec3(1.0, 0.34, 0.04);
  vec3 cMid = vec3(1.0, 0.88, 0.52);
  vec3 cCtr = vec3(0.75, 0.95, 1.0);
  vec3 col = mix(cRim, cMid, smoothstep(0.18, 0.66, hot));
  col = mix(col, cCtr, smoothstep(0.68, 1.0, hot));
  float gain = clamp(uIntensity, 0.0, 1.25) * flicker;
  gl_FragColor = vec4(col * (1.25 * gain), smoothstep(0.0, 0.32, core) * min(1.0, gain));
}
`;

function createOpenPlumeGeo(profile: Array<[number, number]>, segs = 22): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, segs);
}

function createNozzlePlume(seed: number, side: -1 | 1): JetpackNozzlePlume {
  const group = new THREE.Group();
  const exitAnchor = new THREE.Object3D();
  exitAnchor.position.set(0, -0.05, 0);
  group.add(exitAnchor);

  // Outer sculpted mantle: NormalBlending so vivid molten orange/crimson reads richly over bright sky
  const outerLen = 1.48;
  const outerGeo = createOpenPlumeGeo([
    [0.064, 0.02],
    [0.086, -0.09],
    [0.104, -0.24],
    [0.096, -0.48],
    [0.076, -0.78],
    [0.050, -1.10],
    [0.022, -1.34],
    [0.004, -outerLen],
  ], 24);

  const outerMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uSeed: { value: seed },
      uSwayX: { value: side * 0.14 },
      uSwayZ: { value: 0.38 },
      uFlutter: { value: 1.0 },
      uLength: { value: outerLen },
    },
    vertexShader: PLUME_VERT,
    fragmentShader: OUTER_FLAME_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  });
  const outerMesh = new THREE.Mesh(outerGeo, outerMat);
  outerMesh.renderOrder = 12;
  group.add(outerMesh);

  // Inner supersonic core with standing Mach shock diamonds
  const coreLen = 1.02;
  const coreGeo = createOpenPlumeGeo([
    [0.038, 0.02],
    [0.048, -0.10],
    [0.044, -0.26],
    [0.036, -0.48],
    [0.025, -0.72],
    [0.012, -0.92],
    [0.003, -coreLen],
  ], 20);

  const coreMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uSeed: { value: seed + 3.7 },
      uSwayX: { value: side * 0.10 },
      uSwayZ: { value: 0.26 },
      uFlutter: { value: 0.55 },
      uLength: { value: coreLen },
    },
    vertexShader: PLUME_VERT,
    fragmentShader: MACH_CORE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.renderOrder = 13;
  group.add(coreMesh);

  // Wispy turbulent red-orange / smoky outer licks curling off the mantle
  const sheathLen = 1.66;
  const sheathGeo = createOpenPlumeGeo([
    [0.078, -0.04],
    [0.122, -0.22],
    [0.140, -0.52],
    [0.122, -0.90],
    [0.088, -1.28],
    [0.040, -sheathLen],
  ], 18);

  const sheathMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uSeed: { value: seed + 9.2 },
      uSwayX: { value: side * 0.20 },
      uSwayZ: { value: 0.52 },
      uFlutter: { value: 1.5 },
      uLength: { value: sheathLen },
    },
    vertexShader: PLUME_VERT,
    fragmentShader: SHEATH_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  });
  const sheathMesh = new THREE.Mesh(sheathGeo, sheathMat);
  sheathMesh.renderOrder = 11;
  group.add(sheathMesh);

  // Recessed incandescent plasma throat disc tucked right inside the bell exit
  const throatGeo = new THREE.CircleGeometry(0.064, 20);
  const throatMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uSeed: { value: seed + 1.1 },
    },
    vertexShader: HALO_VERT,
    fragmentShader: THROAT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const throatDisc = new THREE.Mesh(throatGeo, throatMat);
  throatDisc.rotation.x = Math.PI / 2;
  throatDisc.position.y = 0.014;
  throatDisc.renderOrder = 14;
  group.add(throatDisc);

  // Heated cherry-orange thermal glow ring right on the machined gunmetal bell lip
  const rimGeo = new THREE.TorusGeometry(0.074, 0.010, 8, 22);
  const rimMat = new THREE.MeshBasicMaterial({
    color: 0xff5a12,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rimRing = new THREE.Mesh(rimGeo, rimMat);
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 0.002;
  rimRing.renderOrder = 14;
  group.add(rimRing);

  // Soft warm amber halo planes for subtle atmospheric bloom without bleaching the flame white
  const haloGeo = new THREE.PlaneGeometry(0.76, 1.55);
  const haloMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uSeed: { value: seed + 5.3 },
    },
    vertexShader: HALO_VERT,
    fragmentShader: HALO_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const haloGroup = new THREE.Group();
  haloGroup.position.set(side * 0.04, -0.52, 0.10);
  for (let i = 0; i < 3; i++) {
    const plane = new THREE.Mesh(haloGeo, haloMat);
    plane.rotation.y = (i * Math.PI) / 3;
    plane.renderOrder = 10;
    haloGroup.add(plane);
  }
  group.add(haloGroup);

  const update = (time: number, intensity: number, swayX: number, swayZ: number): void => {
    const outX = side * 0.16 + swayX;
    outerMat.uniforms.uTime.value = time;
    outerMat.uniforms.uIntensity.value = intensity;
    outerMat.uniforms.uSwayX.value = outX;
    outerMat.uniforms.uSwayZ.value = swayZ;

    coreMat.uniforms.uTime.value = time;
    coreMat.uniforms.uIntensity.value = intensity;
    coreMat.uniforms.uSwayX.value = outX * 0.72;
    coreMat.uniforms.uSwayZ.value = swayZ * 0.70;

    sheathMat.uniforms.uTime.value = time;
    sheathMat.uniforms.uIntensity.value = intensity;
    sheathMat.uniforms.uSwayX.value = outX * 1.38;
    sheathMat.uniforms.uSwayZ.value = swayZ * 1.36;

    throatMat.uniforms.uTime.value = time;
    throatMat.uniforms.uIntensity.value = intensity;

    haloMat.uniforms.uTime.value = time;
    haloMat.uniforms.uIntensity.value = intensity;

    const rimPulse = 0.65 + 0.25 * Math.sin(time * 58.0 + seed);
    rimMat.opacity = Math.min(0.95, rimPulse * intensity);
    haloGroup.scale.set(
      0.86 + 0.16 * Math.min(1.15, intensity),
      0.74 + 0.28 * Math.min(1.15, intensity),
      0.86 + 0.16 * Math.min(1.15, intensity),
    );
  };

  const dispose = (): void => {
    outerGeo.dispose();
    outerMat.dispose();
    coreGeo.dispose();
    coreMat.dispose();
    sheathGeo.dispose();
    sheathMat.dispose();
    throatGeo.dispose();
    throatMat.dispose();
    rimGeo.dispose();
    rimMat.dispose();
    haloGeo.dispose();
    haloMat.dispose();
  };

  return { group, exitAnchor, update, dispose };
}

export function createJetpackFlames(): JetpackFlamesController {
  const left = createNozzlePlume(1.3, -1);
  const right = createNozzlePlume(7.9, 1);

  // Subtle warm dynamic firelight illuminating hero heels, backpack & machined bells
  const light = new THREE.PointLight(0xff7d1a, 0, 7.5, 2.0);
  light.position.set(0, -0.58, 0.36);
  light.visible = false;

  const setActive = (active: boolean): void => {
    left.group.visible = active;
    right.group.visible = active;
    light.visible = active;
    if (!active) {
      light.intensity = 0;
    }
  };

  const update = (
    time: number,
    intensity: number,
    bankTilt: number,
    fuelRatio: number,
  ): void => {
    // Differential thrust while banking left/right gives physical steering vector feel
    const diffL = 1 + Math.max(-0.14, Math.min(0.18, bankTilt * 0.42));
    const diffR = 1 + Math.max(-0.14, Math.min(0.18, -bankTilt * 0.42));

    // High-frequency burn flicker + sputter during final ~15% fuel
    const lowFuel = fuelRatio < 0.16 ? 1 - fuelRatio / 0.16 : 0;
    const sputterL =
      1 -
      lowFuel * (0.25 + 0.55 * Math.max(0, Math.sin(time * 34.0 + 0.7) * Math.sin(time * 19.0)));
    const sputterR =
      1 -
      lowFuel * (0.25 + 0.55 * Math.max(0, Math.sin(time * 31.0 + 2.4) * Math.sin(time * 17.0)));

    const iL = Math.max(0.08, intensity * diffL * sputterL * (0.94 + 0.08 * Math.sin(time * 63.0)));
    const iR = Math.max(0.08, intensity * diffR * sputterR * (0.94 + 0.08 * Math.sin(time * 59.0 + 1.4)));

    // Always trail clearly backward (+Z, away from legs!) and counter-bend on lane switches
    const swayX = bankTilt * 0.52;
    const swayZ = 0.42 + 0.09 * Math.sin(time * 15.0);

    left.update(time, iL, swayX, swayZ);
    right.update(time, iR, swayX, swayZ);

    // Negative rotation.x swings -Y plume BACKWARD (+Z) away from hero's legs & calves
    left.group.rotation.x = -0.10 - bankTilt * 0.04;
    right.group.rotation.x = -0.10 + bankTilt * 0.04;

    const avg = (iL + iR) * 0.5;
    light.intensity = 3.6 * avg * (0.9 + 0.14 * Math.sin(time * 52.0));
  };

  const dispose = (): void => {
    left.dispose();
    right.dispose();
  };

  return { left, right, light, update, setActive, dispose };
}
