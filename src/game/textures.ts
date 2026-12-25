import * as THREE from 'three';

export interface HeroPbrMaps {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export interface ProceduralTextureSet {
  ballastMap: THREE.CanvasTexture;
  ballastBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  hazardMap: THREE.CanvasTexture;
  rampMap: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  buildingMaps: THREE.CanvasTexture[];
  shadowDiscMap: THREE.CanvasTexture;
  trainGraffitiMaps: THREE.CanvasTexture[];
  onBallastReady: (cb: (t: THREE.Texture) => void) => void;
  onConcreteReady: (cb: (t: THREE.Texture) => void) => void;
  onBrickReady: (cb: (t: THREE.Texture) => void) => void;
  onBuildingFacadeReady: (idx: number, cb: (t: THREE.Texture) => void) => void;
  onTreeBarkReady: (cb: (t: THREE.Texture) => void) => void;
  onTreeFoliageReady: (cb: (t: THREE.Texture) => void) => void;
  onTreeLeafCardReady: (cb: (t: THREE.Texture) => void) => void;
  onTrainSideReady: (idx: number, cb: (t: THREE.Texture) => void) => void;
  onTrainFrontReady: (cb: (t: THREE.Texture) => void) => void;
  onSkyReady: (cb: (t: THREE.Texture) => void) => void;
  onHazardReady: (cb: (t: THREE.Texture) => void) => void;
  onRampReady: (cb: (t: THREE.Texture) => void) => void;
  onGantrySteelReady: (cb: (t: THREE.Texture) => void) => void;
  onHeroHoodieReady: (cb: (m: HeroPbrMaps) => void) => void;
  onHeroDenimReady: (cb: (m: HeroPbrMaps) => void) => void;
  onHeroBackpackReady: (cb: (m: HeroPbrMaps) => void) => void;
  onHeroCapReady: (cb: (m: HeroPbrMaps) => void) => void;
  onHeroLeatherReady: (cb: (m: HeroPbrMaps) => void) => void;
  onHeroSneakerReady: (cb: (m: HeroPbrMaps) => void) => void;
  onHeroKnitReady: (cb: (m: HeroPbrMaps) => void) => void;
  onHeroStrapReady: (cb: (m: HeroPbrMaps) => void) => void;
  onHeroSkinReady: (cb: (m: HeroPbrMaps) => void) => void;
  onHeroHairReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPoliceUniformReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPoliceTrouserReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPoliceLeatherReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPoliceBootReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPoliceSkinReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPoliceHiVisReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPoliceHairReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPoliceBrassReady: (cb: (m: HeroPbrMaps) => void) => void;
  onCoinFaceReady: (cb: (m: HeroPbrMaps) => void) => void;
  onCoinEdgeReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPowerupMagnetRedReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPowerupJetpackHullReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPowerupNozzleGunmetalReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPowerupSneakerTechReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPowerupHoverboardDeckReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPowerupMultiplierGoldReady: (cb: (m: HeroPbrMaps) => void) => void;
  onSneakerMidsoleReady: (cb: (m: HeroPbrMaps) => void) => void;
  onSneakerOutsoleReady: (cb: (m: HeroPbrMaps) => void) => void;
  onPowerupSneakerWingReady: (cb: (m: HeroPbrMaps) => void) => void;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAniso);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAniso: number): ProceduralTextureSet {
  const all: THREE.Texture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // 1. Gravel ballast trackbed albedo + bump
  const [bCanvas, bCtx] = makeCanvas(512, 512);
  const [bBumpCanvas, bBumpCtx] = makeCanvas(512, 512);
  bCtx.fillStyle = '#5a534a';
  bCtx.fillRect(0, 0, 512, 512);
  bBumpCtx.fillStyle = '#787878';
  bBumpCtx.fillRect(0, 0, 512, 512);

  // Subtle longitudinal track lane shading (darker oil stains in the 3 track centers)
  const laneCenters = [100, 256, 412];
  for (const cx of laneCenters) {
    const g = bCtx.createLinearGradient(cx - 56, 0, cx + 56, 0);
    g.addColorStop(0, 'rgba(30,24,18,0)');
    g.addColorStop(0.5, 'rgba(24,20,16,0.48)');
    g.addColorStop(1, 'rgba(30,24,18,0)');
    bCtx.fillStyle = g;
    bCtx.fillRect(cx - 56, 0, 112, 512);
  }

  let seed = 4219;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 4200; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const w = 2 + rnd() * 5;
    const h = 2 + rnd() * 4;
    const v = 64 + Math.floor(rnd() * 62);
    const warm = Math.floor(rnd() * 14);
    bCtx.fillStyle = `rgb(${v + warm}, ${v + Math.floor(warm * 0.55)}, ${v - 5})`;
    bCtx.fillRect(x, y, w, h);

    const bv = 55 + Math.floor(rnd() * 160);
    bBumpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bBumpCtx.fillRect(x, y, w, h);
  }
  const ballastMap = track(configureTexture(new THREE.CanvasTexture(bCanvas), true, maxAniso, 1, 5));
  const ballastBump = track(configureTexture(new THREE.CanvasTexture(bBumpCanvas), false, maxAniso, 1, 5));

  // 2. Wooden sleeper grain
  const [wCanvas, wCtx] = makeCanvas(256, 64);
  wCtx.fillStyle = '#472f1f';
  wCtx.fillRect(0, 0, 256, 64);
  for (let y = 0; y < 64; y += 2) {
    const shade = Math.floor((rnd() - 0.5) * 24);
    wCtx.fillStyle = `rgb(${71 + shade}, ${47 + Math.floor(shade * 0.7)}, ${31 + Math.floor(shade * 0.5)})`;
    wCtx.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 180; i++) {
    wCtx.fillStyle = rnd() > 0.5 ? 'rgba(20,12,6,0.35)' : 'rgba(110,76,48,0.22)';
    wCtx.fillRect(rnd() * 256, rnd() * 64, 14 + rnd() * 34, 1.5);
  }
  const woodMap = track(configureTexture(new THREE.CanvasTexture(wCanvas), true, maxAniso, 1, 1));

  // 3. Striped amber/dark warning hazard chevron texture
  const [hCanvas, hCtx] = makeCanvas(256, 64);
  hCtx.fillStyle = '#f5b31a';
  hCtx.fillRect(0, 0, 256, 64);
  hCtx.fillStyle = '#19202b';
  for (let x = -64; x < 320; x += 44) {
    hCtx.beginPath();
    hCtx.moveTo(x, 64);
    hCtx.lineTo(x + 22, 64);
    hCtx.lineTo(x + 54, 0);
    hCtx.lineTo(x + 32, 0);
    hCtx.closePath();
    hCtx.fill();
  }
  // Subtle wear scuffs
  for (let i = 0; i < 120; i++) {
    hCtx.fillStyle = 'rgba(255,255,255,0.09)';
    hCtx.fillRect(rnd() * 256, rnd() * 64, 2 + rnd() * 6, 1.5);
  }
  const hazardMap = track(configureTexture(new THREE.CanvasTexture(hCanvas), true, maxAniso, 2, 1));

  // 4. Metal grated ramp surface with directional arrow chevrons
  const [rCanvas, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#3c4552';
  rCtx.fillRect(0, 0, 256, 256);
  rCtx.fillStyle = '#272f3a';
  for (let y = 0; y < 256; y += 16) {
    rCtx.fillRect(0, y, 256, 6);
  }
  // Bright amber up-arrows guiding player onto ramp!
  rCtx.strokeStyle = '#fbbf24';
  rCtx.lineWidth = 10;
  rCtx.lineCap = 'round';
  rCtx.lineJoin = 'round';
  for (let y = 52; y < 240; y += 84) {
    rCtx.beginPath();
    rCtx.moveTo(64, y + 32);
    rCtx.lineTo(128, y - 16);
    rCtx.lineTo(192, y + 32);
    rCtx.stroke();
  }
  // Yellow edge stripes
  rCtx.fillStyle = '#f59e0b';
  rCtx.fillRect(6, 0, 14, 256);
  rCtx.fillRect(236, 0, 14, 256);
  const rampMap = track(configureTexture(new THREE.CanvasTexture(rCanvas), true, maxAniso, 1, 1));

  // 5. Concrete apron texture
  const [cCanvas, cCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = '#928d82';
  cCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const v = 128 + Math.floor(rnd() * 34);
    cCtx.fillStyle = `rgb(${v + 4},${v + 1},${v - 5})`;
    cCtx.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 4, 2 + rnd() * 4);
  }
  cCtx.strokeStyle = 'rgba(42,38,34,0.34)';
  cCtx.lineWidth = 3;
  cCtx.strokeRect(2, 2, 252, 252);
  cCtx.beginPath();
  cCtx.moveTo(0, 128);
  cCtx.lineTo(256, 128);
  cCtx.stroke();
  const concreteMap = track(configureTexture(new THREE.CanvasTexture(cCanvas), true, maxAniso, 1, 6));

  // 6. Stylized sunlit urban building facade textures (4 distinct warm-rich architectural palettes)
  const buildingPalettes = [
    { wall: '#c7a47c', trim: '#9e7c56', win: '#233b50', lit: '#f5be67' },
    { wall: '#a85a42', trim: '#7f3e2b', win: '#1f3345', lit: '#f2b862' },
    { wall: '#7f93a8', trim: '#5f7387', win: '#1d3247', lit: '#fbd085' },
    { wall: '#9dad95', trim: '#77876f', win: '#243c4a', lit: '#f2cb79' },
  ];
  const buildingMaps = buildingPalettes.map((pal) => {
    const [bc, bctx] = makeCanvas(256, 512);
    bctx.fillStyle = pal.wall;
    bctx.fillRect(0, 0, 256, 512);
    // Horizontal floor ledges
    for (let y = 0; y < 512; y += 64) {
      bctx.fillStyle = pal.trim;
      bctx.fillRect(0, y, 256, 8);
      for (let x = 20; x < 236; x += 56) {
        const isLit = rnd() < 0.24;
        // Recessed frame
        bctx.fillStyle = pal.trim;
        bctx.fillRect(x - 3, y + 16, 40, 38);
        // Glass pane
        bctx.fillStyle = isLit ? pal.lit : pal.win;
        bctx.fillRect(x, y + 19, 34, 32);
        // Sky sheen diagonal
        bctx.fillStyle = isLit ? 'rgba(255,255,255,0.22)' : 'rgba(155,215,255,0.26)';
        bctx.beginPath();
        bctx.moveTo(x, y + 19);
        bctx.lineTo(x + 18, y + 19);
        bctx.lineTo(x, y + 40);
        bctx.closePath();
        bctx.fill();
        // Mullion
        bctx.fillStyle = pal.trim;
        bctx.fillRect(x + 16, y + 19, 2, 32);
      }
    }
    return track(configureTexture(new THREE.CanvasTexture(bc), true, maxAniso, 1, 1));
  });

  // 7. Train side stripe & stylized street-art mural decal texture (4 vibrant liveries)
  const liveries = [
    { base: '#d9453a', band: '#f7f2e8', accent: '#f59e0b' }, // Crimson Express
    { base: '#1e5ba6', band: '#f7c948', accent: '#38bdf8' }, // Harbour Blue
    { base: '#1e8a7e', band: '#f0f5f2', accent: '#f97316' }, // Mint Metro
    { base: '#e08e26', band: '#283345', accent: '#fef3c7' }, // Amber Cargo
  ];
  const trainGraffitiMaps = liveries.map((liv, idx) => {
    const [tc, tctx] = makeCanvas(512, 192);
    tctx.fillStyle = liv.base;
    tctx.fillRect(0, 0, 512, 192);

    // Corrugated lower skirt ribs
    tctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 128; y < 188; y += 10) {
      tctx.fillRect(0, y, 512, 4);
    }

    // Crisp horizontal livery stripe
    tctx.fillStyle = liv.band;
    tctx.fillRect(0, 102, 512, 22);
    tctx.fillStyle = liv.accent;
    tctx.fillRect(0, 124, 512, 6);

    // Side passenger doors & windows
    const doorXs = [58, 232, 406];
    for (const dx of doorXs) {
      tctx.fillStyle = 'rgba(0,0,0,0.22)';
      tctx.fillRect(dx - 2, 24, 52, 146);
      tctx.fillStyle = liv.band;
      tctx.fillRect(dx, 26, 48, 142);
      // Door window
      tctx.fillStyle = '#1f2d3d';
      tctx.fillRect(dx + 8, 38, 32, 44);
      tctx.fillStyle = 'rgba(180,225,255,0.25)';
      tctx.fillRect(dx + 10, 40, 12, 34);
      // Door seam
      tctx.fillStyle = 'rgba(0,0,0,0.35)';
      tctx.fillRect(dx + 23, 26, 2, 142);
    }

    // Side passenger windows between doors
    const winXs = [132, 180, 306, 354];
    for (const wx of winXs) {
      tctx.fillStyle = '#182330';
      tctx.fillRect(wx - 2, 36, 38, 48);
      tctx.fillStyle = '#253c54';
      tctx.fillRect(wx, 38, 34, 44);
      tctx.fillStyle = 'rgba(200,235,255,0.24)';
      tctx.beginPath();
      tctx.moveTo(wx, 38);
      tctx.lineTo(wx + 20, 38);
      tctx.lineTo(wx, 68);
      tctx.closePath();
      tctx.fill();
    }

    // Subtle geometric metro emblem / street stripe accent (clean, crisp vector art)
    if (idx % 2 === 0) {
      tctx.fillStyle = liv.accent;
      tctx.beginPath();
      tctx.moveTo(126, 152);
      tctx.lineTo(176, 114);
      tctx.lineTo(208, 114);
      tctx.lineTo(158, 152);
      tctx.closePath();
      tctx.fill();
    }

    return track(configureTexture(new THREE.CanvasTexture(tc), true, maxAniso, 1, 1));
  });

  // 8. Soft radial contact shadow disc
  const [sCanvas, sCtx] = makeCanvas(128, 128);
  const sg = sCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  sg.addColorStop(0, 'rgba(12,18,28,0.68)');
  sg.addColorStop(0.55, 'rgba(12,18,28,0.32)');
  sg.addColorStop(1, 'rgba(12,18,28,0)');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 128, 128);
  const shadowDiscMap = track(new THREE.CanvasTexture(sCanvas));
  shadowDiscMap.needsUpdate = true;

  // 9. Load generated high-resolution seamless textures (gracefully upgrading materials once ready)
  const imgLoader = new THREE.TextureLoader();
  const applyGeneratedTile = (
    url: string,
    target: THREE.Texture,
    rx: number,
    ry: number,
    onLoaded?: (tex: THREE.Texture) => void,
  ) => {
    imgLoader.load(
      url,
      (loaded) => {
        loaded.wrapS = THREE.RepeatWrapping;
        loaded.wrapT = THREE.RepeatWrapping;
        loaded.repeat.set(rx, ry);
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.anisotropy = Math.min(8, maxAniso);
        loaded.needsUpdate = true;
        all.push(loaded);
        onLoaded?.(loaded);
      },
      undefined,
      () => {
        // Keep procedural canvas texture as fallback if unavailable
      },
    );
    return target;
  };

  const applyHeroPbrTile = (
    url: string,
    rx: number,
    ry: number,
    normalStrength: number,
    roughMin: number,
    roughMax: number,
    onLoaded: (maps: HeroPbrMaps) => void,
    opts?: { rotate90?: boolean; cropInset?: number; clamp?: boolean },
  ) => {
    imgLoader.load(
      url,
      (loaded) => {
        // Derive pixel-aligned seamless tangent-space normalMap & roughnessMap from albedo
        const size = 256;
        const [srcC, srcCtx] = makeCanvas(size, size);
        const imgEl = loaded.image as HTMLImageElement;
        const inset = opts?.cropInset ?? 0;
        const sx = (imgEl.naturalWidth || imgEl.width) * inset;
        const sy = (imgEl.naturalHeight || imgEl.height) * inset;
        const sw = (imgEl.naturalWidth || imgEl.width) * (1 - inset * 2);
        const sh = (imgEl.naturalHeight || imgEl.height) * (1 - inset * 2);

        srcCtx.save();
        if (opts?.rotate90) {
          srcCtx.translate(size / 2, size / 2);
          srcCtx.rotate(Math.PI / 2);
          srcCtx.drawImage(imgEl, sx, sy, sw, sh, -size / 2, -size / 2, size, size);
        } else {
          srcCtx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, size, size);
        }
        srcCtx.restore();

        const srcData = srcCtx.getImageData(0, 0, size, size).data;

        let albedoTex: THREE.Texture = loaded;
        if (opts?.rotate90 || inset > 0) {
          albedoTex = configureTexture(new THREE.CanvasTexture(srcC), true, maxAniso, rx, ry);
          loaded.dispose();
        } else {
          loaded.wrapS = THREE.RepeatWrapping;
          loaded.wrapT = THREE.RepeatWrapping;
          loaded.repeat.set(rx, ry);
          loaded.colorSpace = THREE.SRGBColorSpace;
          loaded.anisotropy = Math.min(8, maxAniso);
          loaded.needsUpdate = true;
        }
        if (opts?.clamp) {
          albedoTex.wrapS = THREE.ClampToEdgeWrapping;
          albedoTex.wrapT = THREE.ClampToEdgeWrapping;
          albedoTex.needsUpdate = true;
        }

        const lum = new Float32Array(size * size);
        for (let i = 0; i < size * size; i++) {
          const p = i * 4;
          lum[i] = (0.299 * srcData[p] + 0.587 * srcData[p + 1] + 0.114 * srcData[p + 2]) / 255;
        }

        const [nC, nCtx] = makeCanvas(size, size);
        const nImg = nCtx.createImageData(size, size);
        const [rC, rCtx] = makeCanvas(size, size);
        const rImg = rCtx.createImageData(size, size);

        const at = (x: number, y: number) =>
          lum[((y + size) % size) * size + ((x + size) % size)];

        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            // 3x3 Sobel filter wrapped seamlessly across tile edges
            const tl = at(x - 1, y - 1);
            const t = at(x, y - 1);
            const tr = at(x + 1, y - 1);
            const l = at(x - 1, y);
            const r = at(x + 1, y);
            const bl = at(x - 1, y + 1);
            const b = at(x, y + 1);
            const br = at(x + 1, y + 1);

            const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * normalStrength;
            const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * normalStrength;
            const nx = -dx;
            const ny = -dy;
            const nz = 1.0;
            const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);

            const idx = (y * size + x) * 4;
            nImg.data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
            nImg.data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
            nImg.data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
            nImg.data[idx + 3] = 255;

            // Darker crevices/pores are rougher; raised fibers/worn ridges catch slightly more sheen
            const lVal = at(x, y);
            const rough = roughMax - lVal * (roughMax - roughMin);
            const rv = Math.max(0, Math.min(255, Math.round(rough * 255)));
            rImg.data[idx] = rv;
            rImg.data[idx + 1] = rv;
            rImg.data[idx + 2] = rv;
            rImg.data[idx + 3] = 255;
          }
        }
        nCtx.putImageData(nImg, 0, 0);
        rCtx.putImageData(rImg, 0, 0);

        const normalMap = configureTexture(new THREE.CanvasTexture(nC), false, maxAniso, rx, ry);
        const roughnessMap = configureTexture(new THREE.CanvasTexture(rC), false, maxAniso, rx, ry);
        if (opts?.clamp) {
          normalMap.wrapS = THREE.ClampToEdgeWrapping;
          normalMap.wrapT = THREE.ClampToEdgeWrapping;
          roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
          roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
          normalMap.needsUpdate = true;
          roughnessMap.needsUpdate = true;
        }

        all.push(albedoTex, normalMap, roughnessMap);
        onLoaded({ map: albedoTex, normalMap, roughnessMap });
      },
      undefined,
      () => {
        // Keep base material fallback if unavailable
      },
    );
  };

  const ballastTexRef: { current: THREE.Texture } = { current: ballastMap };
  const concreteTexRef: { current: THREE.Texture } = { current: concreteMap };
  const brickTexRef: { current: THREE.Texture | null } = { current: null };
  const treeBarkRef: { current: THREE.Texture | null } = { current: null };
  const treeFoliageRef: { current: THREE.Texture | null } = { current: null };
  const treeLeafCardRef: { current: THREE.Texture | null } = { current: null };
  const trainFrontRef: { current: THREE.Texture | null } = { current: null };
  const skyRef: { current: THREE.Texture | null } = { current: null };
  const hazardRef: { current: THREE.Texture | null } = { current: null };
  const rampRef: { current: THREE.Texture | null } = { current: null };
  const gantrySteelRef: { current: THREE.Texture | null } = { current: null };
  const heroHoodieRef: { current: HeroPbrMaps | null } = { current: null };
  const heroDenimRef: { current: HeroPbrMaps | null } = { current: null };
  const heroBackpackRef: { current: HeroPbrMaps | null } = { current: null };
  const heroCapRef: { current: HeroPbrMaps | null } = { current: null };
  const heroLeatherRef: { current: HeroPbrMaps | null } = { current: null };
  const heroSneakerRef: { current: HeroPbrMaps | null } = { current: null };
  const heroKnitRef: { current: HeroPbrMaps | null } = { current: null };
  const heroStrapRef: { current: HeroPbrMaps | null } = { current: null };
  const heroSkinRef: { current: HeroPbrMaps | null } = { current: null };
  const heroHairRef: { current: HeroPbrMaps | null } = { current: null };
  const policeUniformRef: { current: HeroPbrMaps | null } = { current: null };
  const policeTrouserRef: { current: HeroPbrMaps | null } = { current: null };
  const policeLeatherRef: { current: HeroPbrMaps | null } = { current: null };
  const policeBootRef: { current: HeroPbrMaps | null } = { current: null };
  const policeSkinRef: { current: HeroPbrMaps | null } = { current: null };
  const policeHiVisRef: { current: HeroPbrMaps | null } = { current: null };
  const policeHairRef: { current: HeroPbrMaps | null } = { current: null };
  const policeBrassRef: { current: HeroPbrMaps | null } = { current: null };
  const coinFaceRef: { current: HeroPbrMaps | null } = { current: null };
  const coinEdgeRef: { current: HeroPbrMaps | null } = { current: null };
  const powerupMagnetRedRef: { current: HeroPbrMaps | null } = { current: null };
  const powerupJetpackHullRef: { current: HeroPbrMaps | null } = { current: null };
  const powerupNozzleGunmetalRef: { current: HeroPbrMaps | null } = { current: null };
  const powerupSneakerTechRef: { current: HeroPbrMaps | null } = { current: null };
  const powerupHoverboardDeckRef: { current: HeroPbrMaps | null } = { current: null };
  const powerupMultiplierGoldRef: { current: HeroPbrMaps | null } = { current: null };
  const sneakerMidsoleRef: { current: HeroPbrMaps | null } = { current: null };
  const sneakerOutsoleRef: { current: HeroPbrMaps | null } = { current: null };
  const powerupSneakerWingRef: { current: HeroPbrMaps | null } = { current: null };
  const buildingRefs: Array<THREE.Texture | null> = [null, null, null];
  const trainSideRefs: Array<THREE.Texture | null> = [null, null, null];

  const upgradeCallbacks: {
    ballast: Array<(t: THREE.Texture) => void>;
    concrete: Array<(t: THREE.Texture) => void>;
    brick: Array<(t: THREE.Texture) => void>;
    bark: Array<(t: THREE.Texture) => void>;
    foliage: Array<(t: THREE.Texture) => void>;
    leafCard: Array<(t: THREE.Texture) => void>;
    trainFront: Array<(t: THREE.Texture) => void>;
    sky: Array<(t: THREE.Texture) => void>;
    hazard: Array<(t: THREE.Texture) => void>;
    ramp: Array<(t: THREE.Texture) => void>;
    gantrySteel: Array<(t: THREE.Texture) => void>;
    heroHoodie: Array<(m: HeroPbrMaps) => void>;
    heroDenim: Array<(m: HeroPbrMaps) => void>;
    heroBackpack: Array<(m: HeroPbrMaps) => void>;
    heroCap: Array<(m: HeroPbrMaps) => void>;
    heroLeather: Array<(m: HeroPbrMaps) => void>;
    heroSneaker: Array<(m: HeroPbrMaps) => void>;
    heroKnit: Array<(m: HeroPbrMaps) => void>;
    heroStrap: Array<(m: HeroPbrMaps) => void>;
    heroSkin: Array<(m: HeroPbrMaps) => void>;
    heroHair: Array<(m: HeroPbrMaps) => void>;
    policeUniform: Array<(m: HeroPbrMaps) => void>;
    policeTrouser: Array<(m: HeroPbrMaps) => void>;
    policeLeather: Array<(m: HeroPbrMaps) => void>;
    policeBoot: Array<(m: HeroPbrMaps) => void>;
    policeSkin: Array<(m: HeroPbrMaps) => void>;
    policeHiVis: Array<(m: HeroPbrMaps) => void>;
    policeHair: Array<(m: HeroPbrMaps) => void>;
    policeBrass: Array<(m: HeroPbrMaps) => void>;
    coinFace: Array<(m: HeroPbrMaps) => void>;
    coinEdge: Array<(m: HeroPbrMaps) => void>;
    powerupMagnetRed: Array<(m: HeroPbrMaps) => void>;
    powerupJetpackHull: Array<(m: HeroPbrMaps) => void>;
    powerupNozzleGunmetal: Array<(m: HeroPbrMaps) => void>;
    powerupSneakerTech: Array<(m: HeroPbrMaps) => void>;
    powerupHoverboardDeck: Array<(m: HeroPbrMaps) => void>;
    powerupMultiplierGold: Array<(m: HeroPbrMaps) => void>;
    sneakerMidsole: Array<(m: HeroPbrMaps) => void>;
    sneakerOutsole: Array<(m: HeroPbrMaps) => void>;
    powerupSneakerWing: Array<(m: HeroPbrMaps) => void>;
    buildings: Array<Array<(t: THREE.Texture) => void>>;
    trainSides: Array<Array<(t: THREE.Texture) => void>>;
  } = {
    ballast: [],
    concrete: [],
    brick: [],
    bark: [],
    foliage: [],
    leafCard: [],
    trainFront: [],
    sky: [],
    hazard: [],
    ramp: [],
    gantrySteel: [],
    heroHoodie: [],
    heroDenim: [],
    heroBackpack: [],
    heroCap: [],
    heroLeather: [],
    heroSneaker: [],
    heroKnit: [],
    heroStrap: [],
    heroSkin: [],
    heroHair: [],
    policeUniform: [],
    policeTrouser: [],
    policeLeather: [],
    policeBoot: [],
    policeSkin: [],
    policeHiVis: [],
    policeHair: [],
    policeBrass: [],
    coinFace: [],
    coinEdge: [],
    powerupMagnetRed: [],
    powerupJetpackHull: [],
    powerupNozzleGunmetal: [],
    powerupSneakerTech: [],
    powerupHoverboardDeck: [],
    powerupMultiplierGold: [],
    sneakerMidsole: [],
    sneakerOutsole: [],
    powerupSneakerWing: [],
    buildings: [[], [], []],
    trainSides: [[], [], []],
  };

  /**
   * Loads an image via HTMLImageElement, crops cleanly to (sx, sy, sw, sh) normalized ratios,
   * and outputs a crisp repeating CanvasTexture with zero studio border margins.
   */
  const loadCroppedTileTexture = (
    url: string,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    rx: number,
    ry: number,
    onLoaded: (tex: THREE.CanvasTexture) => void,
  ) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const cw = Math.max(64, Math.floor(img.naturalWidth * sw));
      const ch = Math.max(64, Math.floor(img.naturalHeight * sh));
      // Cap offscreen texture size for smooth software-WebGL uploads while preserving crisp detail
      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(cw, ch));
      const [c, ctx] = makeCanvas(Math.floor(cw * scale), Math.floor(ch * scale));
      ctx.drawImage(
        img,
        img.naturalWidth * sx,
        img.naturalHeight * sy,
        img.naturalWidth * sw,
        img.naturalHeight * sh,
        0,
        0,
        c.width,
        c.height,
      );
      const tex = configureTexture(new THREE.CanvasTexture(c), true, maxAniso, rx, ry);
      all.push(tex);
      onLoaded(tex);
    };
    img.src = url;
  };

  applyGeneratedTile('/src/assets/images/rail_ballast_tile_1798227430783.jpg', ballastMap, 4.2, 12.0, (t) => {
    ballastTexRef.current = t;
    upgradeCallbacks.ballast.forEach((cb) => cb(t));
  });
  applyGeneratedTile('/src/assets/images/concrete_plaza_tile_1798227513338.jpg', concreteMap, 1.0, 9.0, (t) => {
    concreteTexRef.current = t;
    upgradeCallbacks.concrete.forEach((cb) => cb(t));
  });
  applyGeneratedTile('/src/assets/images/brick_facade_tile_1798227431554.jpg', concreteMap, 8.5, 1.0, (t) => {
    brickTexRef.current = t;
    upgradeCallbacks.brick.forEach((cb) => cb(t));
  });

  // High-resolution architectural facade photos (brick loft, classic ochre stucco, modern concrete/glass)
  const buildingUrls = [
    '/src/assets/images/building_brick_real_1798227514232.jpg',
    '/src/assets/images/building_classic_real_1798227511814.jpg',
    '/src/assets/images/building_concrete_real_1798227512574.jpg',
  ];
  buildingUrls.forEach((url, idx) => {
    applyGeneratedTile(url, buildingMaps[idx % buildingMaps.length], 1, 1, (t) => {
      buildingRefs[idx] = t;
      upgradeCallbacks.buildings[idx].forEach((cb) => cb(t));
    });
  });

  // High-resolution organic bark & dense oak leaf canopy photos
  {
    const barkImg = new Image();
    barkImg.crossOrigin = 'anonymous';
    barkImg.onload = () => {
      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(barkImg.naturalWidth, barkImg.naturalHeight));
      const [c, ctx] = makeCanvas(
        Math.floor(barkImg.naturalWidth * scale),
        Math.floor(barkImg.naturalHeight * scale),
      );
      ctx.drawImage(barkImg, 0, 0, c.width, c.height);
      const im = ctx.getImageData(0, 0, c.width, c.height);
      const d = im.data;
      // Rich dark walnut-brown bark preserving every deep furrow without looking orange or washed out
      for (let i = 0; i < d.length; i += 4) {
        const rn = Math.pow(d[i] / 255, 0.96);
        const gn = Math.pow(d[i + 1] / 255, 1.0);
        const bn = Math.pow(d[i + 2] / 255, 1.08);
        d[i] = Math.min(255, Math.round(rn * 1.0 * 255));
        d[i + 1] = Math.min(255, Math.round(gn * 0.88 * 255));
        d[i + 2] = Math.min(255, Math.round(bn * 0.74 * 255));
      }
      ctx.putImageData(im, 0, 0);
      const tex = configureTexture(new THREE.CanvasTexture(c), true, maxAniso, 2.0, 2.8);
      all.push(tex);
      treeBarkRef.current = tex;
      upgradeCallbacks.bark.forEach((cb) => cb(tex));
    };
    barkImg.src = '/src/assets/images/tree_bark_tile_1798220107579.jpg';
  }
  applyGeneratedTile('/src/assets/images/tree_foliage_dense_1798227429432.jpg', ballastMap, 2.0, 2.0, (t) => {
    treeFoliageRef.current = t;
    upgradeCallbacks.foliage.forEach((cb) => cb(t));
  });

  // Alpha-cutout fine-leaved dark realistic elm/linden branch card keyed cleanly from solid black
  {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const size = 512;
      const [c, ctx] = makeCanvas(size, size);
      ctx.drawImage(img, 0, 0, size, size);
      const im = ctx.getImageData(0, 0, size, size);
      const d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const maxC = Math.max(r, g, b);
        const lum = r * 0.299 + g * 0.587 + b * 0.114;
        // Preserve delicate dark leaves and slender woody twigs while removing pure black background
        const greenness = g - Math.max(r, b) * 0.72;
        const signal = Math.max(lum, greenness * 2.4, maxC * 0.88);
        let a = 0;
        if (signal >= 18) {
          a = 255;
        } else if (signal > 8) {
          a = Math.round(((signal - 8) / 10) * 255);
        }
        d[i + 3] = a;
        // Bleed deep dark foliage green into transparent pixels to prevent black mipmap fringes
        if (a === 0) {
          d[i] = 28;
          d[i + 1] = 48;
          d[i + 2] = 22;
        } else if (a < 255) {
          const lift = 255 / Math.max(130, a);
          d[i] = Math.min(255, Math.round(r * lift));
          d[i + 1] = Math.min(255, Math.round(g * lift));
          d[i + 2] = Math.min(255, Math.round(b * lift));
        }
      }
      ctx.putImageData(im, 0, 0);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, maxAniso);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      all.push(tex);
      treeLeafCardRef.current = tex;
      upgradeCallbacks.leafCard.forEach((cb) => cb(tex));
    };
    img.src = '/src/assets/images/tree_leaf_fine_dark_1798233332768.jpg';
  }

  // Photorealistic metro front cab face & golden-hour cumulus sky backdrop
  applyGeneratedTile('/src/assets/images/train_front_metro_1798227429809.jpg', trainGraffitiMaps[0], 1, 1, (t) => {
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    trainFrontRef.current = t;
    upgradeCallbacks.trainFront.forEach((cb) => cb(t));
  });
  applyGeneratedTile('/src/assets/images/sky_golden_realistic_1798227512823.jpg', ballastMap, 1, 1, (t) => {
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    skyRef.current = t;
    upgradeCallbacks.sky.forEach((cb) => cb(t));
  });

  // Tightly cropped photorealistic train side elevations (zero background margins!)
  const trainSideSpecs: Array<{ url: string; sx: number; sy: number; sw: number; sh: number; rx: number }> = [
    { url: '/src/assets/images/train_side_crimson_1798227430939.jpg', sx: 0.055, sy: 0.235, sw: 0.89, sh: 0.54, rx: 1.9 },
    { url: '/src/assets/images/train_side_navy_1798227431904.jpg', sx: 0.025, sy: 0.238, sw: 0.95, sh: 0.585, rx: 2.0 },
    { url: '/src/assets/images/train_side_emerald_1798220129572.jpg', sx: 0.015, sy: 0.145, sw: 0.97, sh: 0.665, rx: 1.8 },
  ];
  trainSideSpecs.forEach((spec, idx) => {
    loadCroppedTileTexture(spec.url, spec.sx, spec.sy, spec.sw, spec.sh, spec.rx, 1, (tex) => {
      trainSideRefs[idx] = tex;
      upgradeCallbacks.trainSides[idx].forEach((cb) => cb(tex));
    });
  });

  // Photorealistic barriers, diamond-plate boarding ramps & weathered structural bridge steel
  applyGeneratedTile('/src/assets/images/hazard_barrier_tile_1798220380133.jpg', hazardMap, 1.5, 1.0, (t) => {
    hazardRef.current = t;
    upgradeCallbacks.hazard.forEach((cb) => cb(t));
  });
  applyGeneratedTile('/src/assets/images/ramp_metal_grate_1798220379041.jpg', rampMap, 1, 1, (t) => {
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    rampRef.current = t;
    upgradeCallbacks.ramp.forEach((cb) => cb(t));
  });
  applyGeneratedTile('/src/assets/images/gantry_weathered_steel_1798220379349.jpg', concreteMap, 2.0, 2.0, (t) => {
    gantrySteelRef.current = t;
    upgradeCallbacks.gantrySteel.forEach((cb) => cb(t));
  });

  // Photorealistic hero PBR texture sets (albedo + Sobel tangent normalMap + calibrated roughnessMap)
  applyHeroPbrTile('/src/assets/images/hero_hoodie_folds_1798229597765.jpg', 1.0, 1.0, 3.2, 0.78, 0.96, (m) => {
    heroHoodieRef.current = m;
    upgradeCallbacks.heroHoodie.forEach((cb) => cb(m));
  });
  applyHeroPbrTile('/src/assets/images/hero_denim_washed_1798229597320.jpg', 1.15, 1.25, 2.8, 0.74, 0.95, (m) => {
    heroDenimRef.current = m;
    upgradeCallbacks.heroDenim.forEach((cb) => cb(m));
  });
  applyHeroPbrTile('/src/assets/images/hero_backpack_tactical_1798229600360.jpg', 1.0, 1.0, 3.5, 0.56, 0.86, (m) => {
    heroBackpackRef.current = m;
    upgradeCallbacks.heroBackpack.forEach((cb) => cb(m));
  });
  applyHeroPbrTile('/src/assets/images/hero_cap_washed_twill_1798229601982.jpg', 1.15, 1.15, 2.6, 0.72, 0.94, (m) => {
    heroCapRef.current = m;
    upgradeCallbacks.heroCap.forEach((cb) => cb(m));
  });
  applyHeroPbrTile('/src/assets/images/hero_leather_strap_1798221872320.jpg', 1.5, 1.5, 2.8, 0.36, 0.68, (m) => {
    heroLeatherRef.current = m;
    upgradeCallbacks.heroLeather.forEach((cb) => cb(m));
  });
  applyHeroPbrTile(
    '/src/assets/images/hero_sneaker_upper_real_1798234901270.jpg',
    2.2,
    2.2,
    4.0,
    0.5,
    0.88,
    (m) => {
      heroSneakerRef.current = m;
      upgradeCallbacks.heroSneaker.forEach((cb) => cb(m));
    },
    { cropInset: 0.03 },
  );
  applyHeroPbrTile('/src/assets/images/hero_knit_trim_1798221873230.jpg', 1.8, 1.2, 2.8, 0.8, 0.97, (m) => {
    heroKnitRef.current = m;
    upgradeCallbacks.heroKnit.forEach((cb) => cb(m));
  });
  applyHeroPbrTile('/src/assets/images/hero_webbing_strap_1798229599418.jpg', 1.5, 2.5, 3.2, 0.66, 0.92, (m) => {
    heroStrapRef.current = m;
    upgradeCallbacks.heroStrap.forEach((cb) => cb(m));
  });
  applyHeroPbrTile('/src/assets/images/hero_skin_natural_1798229698888.jpg', 1.4, 1.4, 1.2, 0.46, 0.66, (m) => {
    heroSkinRef.current = m;
    upgradeCallbacks.heroSkin.forEach((cb) => cb(m));
  });
  applyHeroPbrTile('/src/assets/images/hero_hair_strands_1798229929425.jpg', 1.2, 1.0, 2.8, 0.4, 0.72, (m) => {
    heroHairRef.current = m;
    upgradeCallbacks.heroHair.forEach((cb) => cb(m));
  });

  // Photorealistic inspector PBR texture sets (albedo + Sobel tangent normalMap + calibrated roughnessMap)
  applyHeroPbrTile('/src/assets/images/police_uniform_navy_1798230422954.jpg', 2.2, 2.2, 3.0, 0.72, 0.94, (m) => {
    policeUniformRef.current = m;
    upgradeCallbacks.policeUniform.forEach((cb) => cb(m));
  });
  applyHeroPbrTile('/src/assets/images/police_trouser_twill_1798230424673.jpg', 2.0, 2.4, 2.9, 0.74, 0.95, (m) => {
    policeTrouserRef.current = m;
    upgradeCallbacks.policeTrouser.forEach((cb) => cb(m));
  });
  applyHeroPbrTile('/src/assets/images/police_leather_duty_1798230424555.jpg', 2.0, 2.0, 3.4, 0.36, 0.68, (m) => {
    policeLeatherRef.current = m;
    upgradeCallbacks.policeLeather.forEach((cb) => cb(m));
  });
  applyHeroPbrTile('/src/assets/images/police_boot_leather_1798230423306.jpg', 1.5, 1.5, 2.6, 0.22, 0.52, (m) => {
    policeBootRef.current = m;
    upgradeCallbacks.policeBoot.forEach((cb) => cb(m));
  });
  applyHeroPbrTile('/src/assets/images/police_skin_mature_1798230421693.jpg', 1.3, 1.3, 1.25, 0.48, 0.68, (m) => {
    policeSkinRef.current = m;
    upgradeCallbacks.policeSkin.forEach((cb) => cb(m));
  });
  applyHeroPbrTile('/src/assets/images/police_hivis_reflective_1798230423213.jpg', 7.5, 0.9, 3.4, 0.2, 0.48, (m) => {
    policeHiVisRef.current = m;
    upgradeCallbacks.policeHiVis.forEach((cb) => cb(m));
  });
  // Rotate hair texture 90° and inset edges slightly so strands comb cleanly downward with zero seam artifacts
  applyHeroPbrTile(
    '/src/assets/images/police_hair_strands_1798230619659.jpg',
    2.2,
    1.1,
    3.6,
    0.34,
    0.72,
    (m) => {
      policeHairRef.current = m;
      upgradeCallbacks.policeHair.forEach((cb) => cb(m));
    },
    { rotate90: true, cropInset: 0.08 },
  );
  applyHeroPbrTile('/src/assets/images/police_brass_brushed_1798230620316.jpg', 1.6, 1.6, 2.2, 0.18, 0.42, (m) => {
    policeBrassRef.current = m;
    upgradeCallbacks.policeBrass.forEach((cb) => cb(m));
  });

  // Photorealistic minted gold coin PBR textures (embossed face + reeded milled edge)
  applyHeroPbrTile(
    '/src/assets/images/coin_gold_face_1798230811462.jpg',
    1.0,
    1.0,
    4.2,
    0.1,
    0.34,
    (m) => {
      coinFaceRef.current = m;
      upgradeCallbacks.coinFace.forEach((cb) => cb(m));
    },
    { cropInset: 0.015, clamp: true },
  );
  applyHeroPbrTile(
    '/src/assets/images/coin_gold_edge_1798230810840.jpg',
    5.0,
    1.0,
    4.6,
    0.12,
    0.42,
    (m) => {
      coinEdgeRef.current = m;
      upgradeCallbacks.coinEdge.forEach((cb) => cb(m));
    },
    { cropInset: 0.06 },
  );

  // Photorealistic power-up PBR textures (magnet, jetpack hull, nozzle alloy, sneaker tech, hoverboard deck, multiplier gold)
  applyHeroPbrTile(
    '/src/assets/images/powerup_magnet_red_metal_1798234715019.jpg',
    1.5,
    1.5,
    3.6,
    0.14,
    0.42,
    (m) => {
      powerupMagnetRedRef.current = m;
      upgradeCallbacks.powerupMagnetRed.forEach((cb) => cb(m));
    },
  );
  applyHeroPbrTile(
    '/src/assets/images/powerup_jetpack_hull_1798234716746.jpg',
    1.0,
    1.0,
    4.0,
    0.16,
    0.44,
    (m) => {
      powerupJetpackHullRef.current = m;
      upgradeCallbacks.powerupJetpackHull.forEach((cb) => cb(m));
    },
  );
  applyHeroPbrTile(
    '/src/assets/images/powerup_nozzle_gunmetal_1798234715145.jpg',
    1.0,
    1.0,
    4.4,
    0.26,
    0.6,
    (m) => {
      powerupNozzleGunmetalRef.current = m;
      upgradeCallbacks.powerupNozzleGunmetal.forEach((cb) => cb(m));
    },
    { cropInset: 0.02 },
  );
  applyHeroPbrTile(
    '/src/assets/images/powerup_sneaker_cyan_tech_1798234716405.jpg',
    1.5,
    1.5,
    4.0,
    0.52,
    0.88,
    (m) => {
      powerupSneakerTechRef.current = m;
      upgradeCallbacks.powerupSneakerTech.forEach((cb) => cb(m));
    },
  );
  applyHeroPbrTile(
    '/src/assets/images/powerup_hoverboard_deck_1798234717112.jpg',
    1.2,
    1.2,
    3.6,
    0.18,
    0.5,
    (m) => {
      powerupHoverboardDeckRef.current = m;
      upgradeCallbacks.powerupHoverboardDeck.forEach((cb) => cb(m));
    },
  );
  applyHeroPbrTile(
    '/src/assets/images/powerup_multiplier_gold_1798234716953.jpg',
    1.0,
    1.0,
    4.2,
    0.1,
    0.34,
    (m) => {
      powerupMultiplierGoldRef.current = m;
      upgradeCallbacks.powerupMultiplierGold.forEach((cb) => cb(m));
    },
  );
  applyHeroPbrTile(
    '/src/assets/images/sneaker_midsole_foam_1798234902894.jpg',
    3.0,
    3.0,
    3.6,
    0.52,
    0.86,
    (m) => {
      sneakerMidsoleRef.current = m;
      upgradeCallbacks.sneakerMidsole.forEach((cb) => cb(m));
    },
  );
  applyHeroPbrTile(
    '/src/assets/images/sneaker_outsole_rubber_1798234902858.jpg',
    2.5,
    2.5,
    4.6,
    0.66,
    0.94,
    (m) => {
      sneakerOutsoleRef.current = m;
      upgradeCallbacks.sneakerOutsole.forEach((cb) => cb(m));
    },
  );
  applyHeroPbrTile(
    '/src/assets/images/powerup_sneaker_wing_feather_1798234902199.jpg',
    1.4,
    1.4,
    4.0,
    0.36,
    0.72,
    (m) => {
      powerupSneakerWingRef.current = m;
      upgradeCallbacks.powerupSneakerWing.forEach((cb) => cb(m));
    },
  );

  return {
    ballastMap,
    ballastBump,
    woodMap,
    hazardMap,
    rampMap,
    concreteMap,
    buildingMaps,
    shadowDiscMap,
    trainGraffitiMaps,
    onBallastReady: (cb: (t: THREE.Texture) => void) => {
      if (ballastTexRef.current !== ballastMap) cb(ballastTexRef.current);
      else upgradeCallbacks.ballast.push(cb);
    },
    onConcreteReady: (cb: (t: THREE.Texture) => void) => {
      if (concreteTexRef.current !== concreteMap) cb(concreteTexRef.current);
      else upgradeCallbacks.concrete.push(cb);
    },
    onBrickReady: (cb: (t: THREE.Texture) => void) => {
      if (brickTexRef.current) cb(brickTexRef.current);
      else upgradeCallbacks.brick.push(cb);
    },
    onBuildingFacadeReady: (idx: number, cb: (t: THREE.Texture) => void) => {
      const clamped = ((idx % 3) + 3) % 3;
      if (buildingRefs[clamped]) cb(buildingRefs[clamped]!);
      else upgradeCallbacks.buildings[clamped].push(cb);
    },
    onTreeBarkReady: (cb: (t: THREE.Texture) => void) => {
      if (treeBarkRef.current) cb(treeBarkRef.current);
      else upgradeCallbacks.bark.push(cb);
    },
    onTreeFoliageReady: (cb: (t: THREE.Texture) => void) => {
      if (treeFoliageRef.current) cb(treeFoliageRef.current);
      else upgradeCallbacks.foliage.push(cb);
    },
    onTreeLeafCardReady: (cb: (t: THREE.Texture) => void) => {
      if (treeLeafCardRef.current) cb(treeLeafCardRef.current);
      else upgradeCallbacks.leafCard.push(cb);
    },
    onTrainSideReady: (idx: number, cb: (t: THREE.Texture) => void) => {
      const clamped = ((idx % 3) + 3) % 3;
      if (trainSideRefs[clamped]) cb(trainSideRefs[clamped]!);
      else upgradeCallbacks.trainSides[clamped].push(cb);
    },
    onTrainFrontReady: (cb: (t: THREE.Texture) => void) => {
      if (trainFrontRef.current) cb(trainFrontRef.current);
      else upgradeCallbacks.trainFront.push(cb);
    },
    onSkyReady: (cb: (t: THREE.Texture) => void) => {
      if (skyRef.current) cb(skyRef.current);
      else upgradeCallbacks.sky.push(cb);
    },
    onHazardReady: (cb: (t: THREE.Texture) => void) => {
      if (hazardRef.current) cb(hazardRef.current);
      else upgradeCallbacks.hazard.push(cb);
    },
    onRampReady: (cb: (t: THREE.Texture) => void) => {
      if (rampRef.current) cb(rampRef.current);
      else upgradeCallbacks.ramp.push(cb);
    },
    onGantrySteelReady: (cb: (t: THREE.Texture) => void) => {
      if (gantrySteelRef.current) cb(gantrySteelRef.current);
      else upgradeCallbacks.gantrySteel.push(cb);
    },
    onHeroHoodieReady: (cb: (m: HeroPbrMaps) => void) => {
      if (heroHoodieRef.current) cb(heroHoodieRef.current);
      else upgradeCallbacks.heroHoodie.push(cb);
    },
    onHeroDenimReady: (cb: (m: HeroPbrMaps) => void) => {
      if (heroDenimRef.current) cb(heroDenimRef.current);
      else upgradeCallbacks.heroDenim.push(cb);
    },
    onHeroBackpackReady: (cb: (m: HeroPbrMaps) => void) => {
      if (heroBackpackRef.current) cb(heroBackpackRef.current);
      else upgradeCallbacks.heroBackpack.push(cb);
    },
    onHeroCapReady: (cb: (m: HeroPbrMaps) => void) => {
      if (heroCapRef.current) cb(heroCapRef.current);
      else upgradeCallbacks.heroCap.push(cb);
    },
    onHeroLeatherReady: (cb: (m: HeroPbrMaps) => void) => {
      if (heroLeatherRef.current) cb(heroLeatherRef.current);
      else upgradeCallbacks.heroLeather.push(cb);
    },
    onHeroSneakerReady: (cb: (m: HeroPbrMaps) => void) => {
      if (heroSneakerRef.current) cb(heroSneakerRef.current);
      else upgradeCallbacks.heroSneaker.push(cb);
    },
    onHeroKnitReady: (cb: (m: HeroPbrMaps) => void) => {
      if (heroKnitRef.current) cb(heroKnitRef.current);
      else upgradeCallbacks.heroKnit.push(cb);
    },
    onHeroStrapReady: (cb: (m: HeroPbrMaps) => void) => {
      if (heroStrapRef.current) cb(heroStrapRef.current);
      else upgradeCallbacks.heroStrap.push(cb);
    },
    onHeroSkinReady: (cb: (m: HeroPbrMaps) => void) => {
      if (heroSkinRef.current) cb(heroSkinRef.current);
      else upgradeCallbacks.heroSkin.push(cb);
    },
    onHeroHairReady: (cb: (m: HeroPbrMaps) => void) => {
      if (heroHairRef.current) cb(heroHairRef.current);
      else upgradeCallbacks.heroHair.push(cb);
    },
    onPoliceUniformReady: (cb: (m: HeroPbrMaps) => void) => {
      if (policeUniformRef.current) cb(policeUniformRef.current);
      else upgradeCallbacks.policeUniform.push(cb);
    },
    onPoliceTrouserReady: (cb: (m: HeroPbrMaps) => void) => {
      if (policeTrouserRef.current) cb(policeTrouserRef.current);
      else upgradeCallbacks.policeTrouser.push(cb);
    },
    onPoliceLeatherReady: (cb: (m: HeroPbrMaps) => void) => {
      if (policeLeatherRef.current) cb(policeLeatherRef.current);
      else upgradeCallbacks.policeLeather.push(cb);
    },
    onPoliceBootReady: (cb: (m: HeroPbrMaps) => void) => {
      if (policeBootRef.current) cb(policeBootRef.current);
      else upgradeCallbacks.policeBoot.push(cb);
    },
    onPoliceSkinReady: (cb: (m: HeroPbrMaps) => void) => {
      if (policeSkinRef.current) cb(policeSkinRef.current);
      else upgradeCallbacks.policeSkin.push(cb);
    },
    onPoliceHiVisReady: (cb: (m: HeroPbrMaps) => void) => {
      if (policeHiVisRef.current) cb(policeHiVisRef.current);
      else upgradeCallbacks.policeHiVis.push(cb);
    },
    onPoliceHairReady: (cb: (m: HeroPbrMaps) => void) => {
      if (policeHairRef.current) cb(policeHairRef.current);
      else upgradeCallbacks.policeHair.push(cb);
    },
    onPoliceBrassReady: (cb: (m: HeroPbrMaps) => void) => {
      if (policeBrassRef.current) cb(policeBrassRef.current);
      else upgradeCallbacks.policeBrass.push(cb);
    },
    onCoinFaceReady: (cb: (m: HeroPbrMaps) => void) => {
      if (coinFaceRef.current) cb(coinFaceRef.current);
      else upgradeCallbacks.coinFace.push(cb);
    },
    onCoinEdgeReady: (cb: (m: HeroPbrMaps) => void) => {
      if (coinEdgeRef.current) cb(coinEdgeRef.current);
      else upgradeCallbacks.coinEdge.push(cb);
    },
    onPowerupMagnetRedReady: (cb: (m: HeroPbrMaps) => void) => {
      if (powerupMagnetRedRef.current) cb(powerupMagnetRedRef.current);
      else upgradeCallbacks.powerupMagnetRed.push(cb);
    },
    onPowerupJetpackHullReady: (cb: (m: HeroPbrMaps) => void) => {
      if (powerupJetpackHullRef.current) cb(powerupJetpackHullRef.current);
      else upgradeCallbacks.powerupJetpackHull.push(cb);
    },
    onPowerupNozzleGunmetalReady: (cb: (m: HeroPbrMaps) => void) => {
      if (powerupNozzleGunmetalRef.current) cb(powerupNozzleGunmetalRef.current);
      else upgradeCallbacks.powerupNozzleGunmetal.push(cb);
    },
    onPowerupSneakerTechReady: (cb: (m: HeroPbrMaps) => void) => {
      if (powerupSneakerTechRef.current) cb(powerupSneakerTechRef.current);
      else upgradeCallbacks.powerupSneakerTech.push(cb);
    },
    onPowerupHoverboardDeckReady: (cb: (m: HeroPbrMaps) => void) => {
      if (powerupHoverboardDeckRef.current) cb(powerupHoverboardDeckRef.current);
      else upgradeCallbacks.powerupHoverboardDeck.push(cb);
    },
    onPowerupMultiplierGoldReady: (cb: (m: HeroPbrMaps) => void) => {
      if (powerupMultiplierGoldRef.current) cb(powerupMultiplierGoldRef.current);
      else upgradeCallbacks.powerupMultiplierGold.push(cb);
    },
    onSneakerMidsoleReady: (cb: (m: HeroPbrMaps) => void) => {
      if (sneakerMidsoleRef.current) cb(sneakerMidsoleRef.current);
      else upgradeCallbacks.sneakerMidsole.push(cb);
    },
    onSneakerOutsoleReady: (cb: (m: HeroPbrMaps) => void) => {
      if (sneakerOutsoleRef.current) cb(sneakerOutsoleRef.current);
      else upgradeCallbacks.sneakerOutsole.push(cb);
    },
    onPowerupSneakerWingReady: (cb: (m: HeroPbrMaps) => void) => {
      if (powerupSneakerWingRef.current) cb(powerupSneakerWingRef.current);
      else upgradeCallbacks.powerupSneakerWing.push(cb);
    },
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
