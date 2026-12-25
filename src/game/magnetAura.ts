import * as THREE from 'three';

/**
 * Intricate multi-layered procedural GLSL electromagnetic field aura for the
 * Magnet power-up.
 *
 * Uses NormalBlending for saturated ruby-crimson / rose-magenta gradient layers
 * so they remain crisp and rich against bright golden-hour daylight, paired with
 * restrained AdditiveBlending traveling highlights and spark beads for depth.
 */

export interface MagnetFieldController {
  group: THREE.Group;
  light: THREE.PointLight;
  setActive: (active: boolean) => void;
  update: (
    time: number,
    remainingRatio: number,
    elapsedActive: number,
    laneTilt: number,
    targetY: number,
    dt: number,
  ) => void;
  dispose: () => void;
}

const SIMPLE_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// 1. Horizontal concentric inward-pulling electromagnetic wave disc
const FIELD_DISC_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;

varying vec2 vUv;

void main() {
  vec2 p = (vUv - vec2(0.5)) * 2.0;
  float r = length(p);
  if (r > 1.0 || r < 0.14) discard;

  float angle = atan(p.y, p.x);

  // Soft inner hole & outer feathered edge (zero hard circle seam)
  float radialMask = smoothstep(0.14, 0.34, r) * (1.0 - smoothstep(0.76, 1.0, r));

  // Three concentric wave ripples rushing INWARD toward the runner (magnetic attraction!)
  float wave = sin(r * 22.0 + uTime * 8.5) * 0.5 + 0.5;
  float sharpWave = pow(wave, 2.4);

  // Counter-rotating polar spiral harmonics
  float spiral1 = sin(angle * 4.0 + r * 9.0 - uTime * 4.2) * 0.5 + 0.5;
  float spiral2 = sin(angle * 6.0 - r * 7.0 + uTime * 3.1) * 0.5 + 0.5;
  float filaments = pow(spiral1 * 0.65 + spiral2 * 0.35, 2.6);

  // Crisp segmented outer radar/compass ring arcs
  float outerBand = exp(-pow((r - 0.80) / 0.045, 2.0));
  float outerDashes = smoothstep(0.28, 0.68, sin(angle * 8.0 - uTime * 2.8) * 0.5 + 0.5);
  float innerBand = exp(-pow((r - 0.44) / 0.032, 2.0));
  float innerDashes = smoothstep(0.22, 0.72, sin(angle * 6.0 + uTime * 3.6) * 0.5 + 0.5);

  float density = radialMask * (0.16 + sharpWave * 0.34 + filaments * 0.28)
                + outerBand * (0.28 + outerDashes * 0.68)
                + innerBand * (0.24 + innerDashes * 0.62);

  // Rich crimson -> ruby-magenta -> electric coral -> pale rose-gold gradient
  vec3 cDeep    = vec3(0.58, 0.03, 0.14);
  vec3 cCrimson = vec3(0.92, 0.09, 0.28);
  vec3 cCoral   = vec3(1.0,  0.34, 0.42);
  vec3 cGold    = vec3(1.0,  0.86, 0.76);

  float heat = clamp(sharpWave * 0.55 + filaments * 0.4 + outerBand * 0.55 + innerBand * 0.45, 0.0, 1.0);
  vec3 col = mix(cDeep, cCrimson, smoothstep(0.05, 0.42, heat));
  col = mix(col, cCoral, smoothstep(0.38, 0.74, heat));
  col = mix(col, cGold,  smoothstep(0.76, 1.00, heat));

  float a = clamp(density * 0.68 * uIntensity, 0.0, 0.82);
  gl_FragColor = vec4(col, a);
}
`;

// 2. Flowing gradient orbital torus rings with traveling comet pulses
const RING_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewDirW;

void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewDirW = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const RING_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uSpeed;
uniform float uPhase;
uniform float uSegments;
uniform float uIsSecondary;

varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewDirW;

void main() {
  float theta = vUv.x * 6.2831853;
  // Two bright sweeping energy comets chasing around the orbital ring
  float comet1 = pow(0.5 + 0.5 * sin(theta * 2.0 - uTime * uSpeed + uPhase), 5.0);
  float comet2 = pow(0.5 + 0.5 * sin(theta * 3.0 + uTime * uSpeed * 0.7 + uPhase * 1.6), 3.0);

  // Fine segmented flux dashes
  float segWave = sin(theta * uSegments - uTime * uSpeed * 1.4 + uPhase) * 0.5 + 0.5;
  float dashes = smoothstep(0.18, 0.76, segWave);

  // Soft edge wrap across tube cross-section
  float ndv = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
  float tubeSoft = pow(smoothstep(0.05, 0.88, ndv), 0.75);

  vec3 cDark   = mix(vec3(0.68, 0.04, 0.16), vec3(0.55, 0.06, 0.28), uIsSecondary);
  vec3 cMain   = mix(vec3(0.96, 0.14, 0.30), vec3(0.98, 0.26, 0.48), uIsSecondary);
  vec3 cBright = mix(vec3(1.0,  0.58, 0.42), vec3(1.0,  0.80, 0.90), uIsSecondary);
  vec3 cTip    = vec3(1.0, 0.95, 0.86);

  float grad = 0.5 + 0.5 * sin(theta - uTime * (uSpeed * 0.45) + uPhase);
  vec3 col = mix(cDark, cMain, grad);
  col = mix(col, cBright, smoothstep(0.25, 0.85, comet2 * 0.65 + comet1 * 0.85));
  col = mix(col, cTip, smoothstep(0.72, 1.0, comet1));

  float bodyAlpha = mix(0.24, 0.78, dashes) + comet1 * 0.45;
  float a = clamp(bodyAlpha * tubeSoft * 0.88 * uIntensity, 0.0, 0.95);
  gl_FragColor = vec4(col, a);
}
`;

// 3. Curved 3D magnetic dipole flux arcs arching around the runner
const ARC_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const ARC_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uSeed;

varying vec2 vUv;

void main() {
  // vUv.x runs 0 -> 1 from shoulder pole down around outside to hip pole
  float s = vUv.x;
  float ends = smoothstep(0.0, 0.16, s) * (1.0 - smoothstep(0.84, 1.0, s));

  // Multiple glowing dashes rushing along the dipole curve
  float pulse = pow(0.5 + 0.5 * sin(s * 18.0 - uTime * 7.8 + uSeed), 2.8);
  float shimmer = 0.5 + 0.5 * sin(s * 8.0 - uTime * 4.0 + uSeed * 1.3);

  vec3 cRuby  = vec3(0.86, 0.07, 0.24);
  vec3 cCoral = vec3(1.0,  0.38, 0.44);
  vec3 cHot   = vec3(1.0,  0.90, 0.82);

  vec3 col = mix(cRuby, cCoral, shimmer * 0.6 + pulse * 0.4);
  col = mix(col, cHot, smoothstep(0.68, 1.0, pulse));

  float a = ends * (0.14 + pulse * 0.68) * uIntensity;
  gl_FragColor = vec4(col, clamp(a, 0.0, 0.85));
}
`;

// 4. Delicate Fresnel holographic rim shell (transparent center so runner stays crisp!)
const SHELL_VERT = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vViewDirW;
varying vec3 vLocalPos;

void main() {
  vLocalPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewDirW = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SHELL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;

varying vec3 vNormalW;
varying vec3 vViewDirW;
varying vec3 vLocalPos;

void main() {
  float ndv = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
  float fresnel = pow(1.0 - ndv, 3.1);

  // Subtle horizontal contour scan bands pulsing vertically toward torso
  float bands = pow(0.5 + 0.5 * sin(vLocalPos.y * 16.0 - uTime * 5.2), 4.0);
  float angle = atan(vLocalPos.z, vLocalPos.x);
  float hexLine = pow(0.5 + 0.5 * sin(angle * 6.0 + uTime * 1.8), 6.0);

  vec3 cRim  = vec3(0.95, 0.14, 0.34);
  vec3 cGlow = vec3(1.0,  0.56, 0.62);
  vec3 col = mix(cRim, cGlow, bands * 0.65 + hexLine * 0.35);

  float a = (fresnel * 0.52 + fresnel * bands * 0.42 + fresnel * hexLine * 0.25) * uIntensity;
  gl_FragColor = vec4(col, clamp(a, 0.0, 0.58));
}
`;

// 5. Spiraling glowing orbital beads pulled smoothly inward
const BEAD_VERT = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
uniform float uPixelRatio;

varying float vAlpha;
varying vec3 vColor;

void main() {
  vAlpha = aAlpha;
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float dist = max(1.0, -mv.z);
  gl_PointSize = clamp(aSize * uPixelRatio * 220.0 / dist, 0.0, 32.0);
  gl_Position = projectionMatrix * mv;
}
`;

const BEAD_FRAG = /* glsl */ `
varying float vAlpha;
varying vec3 vColor;

void main() {
  vec2 p = gl_PointCoord - vec2(0.5);
  float d = length(p) * 2.0;
  if (d > 1.0) discard;
  float glow = pow(1.0 - d, 1.85);
  gl_FragColor = vec4(vColor, glow * vAlpha);
}
`;

const BEAD_COUNT = 22;

export function createMagnetFieldAura(pixelRatio = 1): MagnetFieldController {
  const group = new THREE.Group();
  group.position.set(0, 1.04, 0);
  group.visible = false;

  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Horizontal concentric wave disc
  const discGeo = new THREE.PlaneGeometry(2.65, 2.65);
  const discMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
    },
    vertexShader: SIMPLE_VERT,
    fragmentShader: FIELD_DISC_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  });
  const discMesh = new THREE.Mesh(discGeo, discMat);
  discMesh.rotation.x = -Math.PI / 2;
  discMesh.position.y = -0.04;
  discMesh.renderOrder = 8;
  group.add(discMesh);
  disposables.push(discGeo, discMat);

  // 2. Primary tilted orbital ring + counter-rotating secondary harmonic ring
  const innerRingGeo = new THREE.TorusGeometry(0.86, 0.036, 12, 64);
  const innerRingMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uSpeed: { value: 4.4 },
      uPhase: { value: 0.4 },
      uSegments: { value: 12.0 },
      uIsSecondary: { value: 0.0 },
    },
    vertexShader: RING_VERT,
    fragmentShader: RING_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const innerRingPivot = new THREE.Group();
  innerRingPivot.rotation.set(Math.PI / 2 + 0.34, 0, -0.22);
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.renderOrder = 10;
  innerRingPivot.add(innerRing);
  group.add(innerRingPivot);
  disposables.push(innerRingGeo, innerRingMat);

  const outerRingGeo = new THREE.TorusGeometry(1.10, 0.028, 12, 72);
  const outerRingMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uSpeed: { value: -3.4 },
      uPhase: { value: 2.3 },
      uSegments: { value: 16.0 },
      uIsSecondary: { value: 1.0 },
    },
    vertexShader: RING_VERT,
    fragmentShader: RING_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const outerRingPivot = new THREE.Group();
  outerRingPivot.rotation.set(Math.PI / 2 - 0.28, 0, 0.36);
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRing.renderOrder = 9;
  outerRingPivot.add(outerRing);
  group.add(outerRingPivot);
  disposables.push(outerRingGeo, outerRingMat);

  // Subtle horizontal glowing halo ring right along the main disc rim (Additive)
  const glowRingGeo = new THREE.TorusGeometry(0.98, 0.016, 8, 56);
  const glowRingMat = new THREE.MeshBasicMaterial({
    color: 0xff4d6d,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowRing = new THREE.Mesh(glowRingGeo, glowRingMat);
  glowRing.rotation.x = Math.PI / 2;
  glowRing.renderOrder = 11;
  group.add(glowRing);
  disposables.push(glowRingGeo, glowRingMat);

  // 3. Six curved 3D dipole magnetic flux lines arching around the runner
  const arcsGroup = new THREE.Group();
  const arcMats: THREE.ShaderMaterial[] = [];
  for (let i = 0; i < 6; i++) {
    const theta = (i / 6) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const rOuter = 0.96 + (i % 2) * 0.14;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cosT * 0.26, 0.66, sinT * 0.26),
      new THREE.Vector3(cosT * (rOuter * 0.86), 0.46, sinT * (rOuter * 0.86)),
      new THREE.Vector3(cosT * rOuter, 0.02, sinT * rOuter),
      new THREE.Vector3(cosT * (rOuter * 0.86), -0.44, sinT * (rOuter * 0.86)),
      new THREE.Vector3(cosT * 0.26, -0.62, sinT * 0.26),
    ]);
    const arcGeo = new THREE.TubeGeometry(curve, 24, 0.014, 6, false);
    const arcMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 1 },
        uSeed: { value: i * 1.15 },
      },
      vertexShader: ARC_VERT,
      fragmentShader: ARC_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    arcMesh.renderOrder = 9;
    arcsGroup.add(arcMesh);
    arcMats.push(arcMat);
    disposables.push(arcGeo, arcMat);
  }
  group.add(arcsGroup);

  // 4. Delicate Fresnel holographic rim shell
  const shellGeo = new THREE.SphereGeometry(0.92, 26, 20);
  const shellMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
    },
    vertexShader: SHELL_VERT,
    fragmentShader: SHELL_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  const shellMesh = new THREE.Mesh(shellGeo, shellMat);
  shellMesh.scale.set(1.0, 1.08, 0.90);
  shellMesh.renderOrder = 7;
  group.add(shellMesh);
  disposables.push(shellGeo, shellMat);

  // 5. Spiraling glowing orbital spark beads pulled inward toward the hero
  const beadPos = new Float32Array(BEAD_COUNT * 3);
  const beadSize = new Float32Array(BEAD_COUNT);
  const beadAlpha = new Float32Array(BEAD_COUNT);
  const beadColor = new Float32Array(BEAD_COUNT * 3);
  const beadSeeds: Array<{ angle: number; phase: number; yAmp: number; speed: number }> = [];
  const palette = [
    new THREE.Color(0xff4d6d),
    new THREE.Color(0xff9eb5),
    new THREE.Color(0xffe0c4),
    new THREE.Color(0xf43f5e),
  ];
  for (let i = 0; i < BEAD_COUNT; i++) {
    const c = palette[i % palette.length];
    beadColor[i * 3] = c.r;
    beadColor[i * 3 + 1] = c.g;
    beadColor[i * 3 + 2] = c.b;
    beadSize[i] = 0.24 + (i % 4) * 0.08;
    beadSeeds.push({
      angle: (i / BEAD_COUNT) * Math.PI * 2,
      phase: i / BEAD_COUNT,
      yAmp: ((i % 5) - 2) * 0.20,
      speed: 2.2 + (i % 3) * 0.65,
    });
  }
  const beadGeo = new THREE.BufferGeometry();
  beadGeo.setAttribute('position', new THREE.BufferAttribute(beadPos, 3));
  beadGeo.setAttribute('aSize', new THREE.BufferAttribute(beadSize, 1));
  beadGeo.setAttribute('aAlpha', new THREE.BufferAttribute(beadAlpha, 1));
  beadGeo.setAttribute('aColor', new THREE.BufferAttribute(beadColor, 3));
  const beadMat = new THREE.ShaderMaterial({
    uniforms: { uPixelRatio: { value: pixelRatio } },
    vertexShader: BEAD_VERT,
    fragmentShader: BEAD_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beadPoints = new THREE.Points(beadGeo, beadMat);
  beadPoints.renderOrder = 12;
  group.add(beadPoints);
  disposables.push(beadGeo, beadMat);

  // 6. Subtle warm ruby-rose dynamic rim light on the hero during active magnet
  const light = new THREE.PointLight(0xf43f5e, 0, 5.2, 2.0);
  light.position.set(0, 0.0, 0.45);
  light.visible = false;
  group.add(light);

  let currentScale = 0.01;
  let currentY = 1.04;

  const setActive = (active: boolean): void => {
    group.visible = active;
    light.visible = active;
    if (!active) {
      light.intensity = 0;
      currentScale = 0.01;
    }
  };

  const update = (
    time: number,
    remainingRatio: number,
    elapsedActive: number,
    laneTilt: number,
    targetY: number,
    dt: number,
  ): void => {
    // Crisp elastic pop-in on pickup
    const targetScale =
      elapsedActive < 0.28
        ? Math.min(1.08, 0.25 + (elapsedActive / 0.28) * 0.83)
        : 1.0 + Math.sin(time * 5.2) * 0.035;
    currentScale = THREE.MathUtils.damp(currentScale, targetScale, 14, dt);
    group.scale.setScalar(currentScale);

    currentY = THREE.MathUtils.damp(currentY, targetY, 12, dt);
    group.position.y = currentY + Math.sin(time * 3.8) * 0.04;
    group.rotation.z = THREE.MathUtils.damp(group.rotation.z, -laneTilt * 0.35, 10, dt);

    // Smooth fade + gentle pulse warning in final ~15% of duration
    const low = remainingRatio < 0.16 ? 1 - remainingRatio / 0.16 : 0;
    const warnPulse = 1 - low * (0.35 + 0.45 * Math.max(0, Math.sin(time * 18.0)));
    const flare = elapsedActive < 0.25 ? 1 + (1 - elapsedActive / 0.25) * 0.3 : 1.0;
    const intensity = Math.max(0.18, warnPulse * flare);

    discMat.uniforms.uTime.value = time;
    discMat.uniforms.uIntensity.value = intensity;

    innerRingMat.uniforms.uTime.value = time;
    innerRingMat.uniforms.uIntensity.value = intensity;
    innerRingPivot.rotation.z = -0.22 + Math.sin(time * 1.4) * 0.08;
    innerRing.rotation.z = time * 1.65;

    outerRingMat.uniforms.uTime.value = time;
    outerRingMat.uniforms.uIntensity.value = intensity;
    outerRingPivot.rotation.z = 0.36 + Math.cos(time * 1.1) * 0.1;
    outerRing.rotation.z = -time * 1.15;

    glowRingMat.opacity = (0.30 + 0.18 * Math.sin(time * 6.5)) * intensity;
    glowRing.scale.setScalar(0.95 + Math.sin(time * 6.5) * 0.06);

    arcsGroup.rotation.y = time * 0.75;
    for (let i = 0; i < arcMats.length; i++) {
      arcMats[i].uniforms.uTime.value = time;
      arcMats[i].uniforms.uIntensity.value = intensity;
    }

    shellMat.uniforms.uTime.value = time;
    shellMat.uniforms.uIntensity.value = intensity;

    // Update spiraling inward beads
    for (let i = 0; i < BEAD_COUNT; i++) {
      const s = beadSeeds[i];
      const u = (s.phase + time * 0.85) % 1.0; // 0 (outer) -> 1 (pulled inward)
      const radius = THREE.MathUtils.lerp(1.42, 0.28, u * u);
      const a = s.angle + time * s.speed + u * 2.4;
      const i3 = i * 3;
      beadPos[i3] = Math.cos(a) * radius;
      beadPos[i3 + 1] = s.yAmp * (1 - u * 0.65) + Math.sin(time * 4.0 + i) * 0.06;
      beadPos[i3 + 2] = Math.sin(a) * radius;
      beadAlpha[i] = Math.sin(u * Math.PI) * 0.92 * intensity;
    }
    (beadGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (beadGeo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;

    light.intensity = 2.6 * intensity * (0.88 + 0.14 * Math.sin(time * 11.0));
  };

  const dispose = (): void => {
    for (const d of disposables) d.dispose();
  };

  return { group, light, setActive, update, dispose };
}
