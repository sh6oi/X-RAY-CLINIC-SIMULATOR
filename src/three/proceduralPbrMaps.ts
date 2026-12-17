import * as THREE from 'three';
import type {PatientVisualProfile} from '../utils/realisticPatientTextures';

export type FabricKind = 'woven' | 'knit' | 'denim' | 'chiffon' | 'leather';

export interface FabricPbrMaps {
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
}

export interface SharedCharacterPbrMaps {
  skinNormalMap: THREE.DataTexture;
  skinRoughnessMap: THREE.DataTexture;
  headNormalMap: THREE.DataTexture;
  headRoughnessMap: THREE.DataTexture;
  headAoMap: THREE.DataTexture;
  bodyAoMap: THREE.DataTexture;
  garmentAoMap: THREE.DataTexture;
  pantsAoMap: THREE.DataTexture;
  hairNormalMap: THREE.DataTexture;
  hairRoughnessMap: THREE.DataTexture;
  hairAoMap: THREE.DataTexture;
  gloveNormalMap: THREE.DataTexture;
  gloveRoughnessMap: THREE.DataTexture;
  irisMap: THREE.CanvasTexture;
  irisNormalMap: THREE.DataTexture;
  fabric: Record<FabricKind, FabricPbrMaps>;
}

export interface CharacterAlbedoSet {
  headSkinTex: THREE.CanvasTexture;
  bodySkinTex: THREE.CanvasTexture;
  torsoTex: THREE.CanvasTexture;
  torsoRolledTex: THREE.CanvasTexture;
  sleeveTex: THREE.CanvasTexture;
  pantsTex: THREE.CanvasTexture;
  hairTex: THREE.CanvasTexture;
  hijabTex: THREE.CanvasTexture;
  shoeTex: THREE.CanvasTexture;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function nextRng(state: number): number {
  return (Math.imul(state, 1664525) + 1013904223) >>> 0;
}

function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function shadeHexCss(hex: number, factor: number, alpha = 1): string {
  const [r, g, b] = hexToRgb(hex);
  const rr = Math.min(255, Math.max(0, Math.round(r * factor)));
  const gg = Math.min(255, Math.max(0, Math.round(g * factor)));
  const bb = Math.min(255, Math.max(0, Math.round(b * factor)));
  return alpha < 1 ? `rgba(${rr},${gg},${bb},${alpha})` : `rgb(${rr},${gg},${bb})`;
}

/**
 * Converts a scalar height buffer [0..1] (row-major, y=0 at top) into a tangent-space normal DataTexture.
 */
function heightToNormalTexture(
  height: Float32Array,
  width: number,
  heightPx: number,
  strength: number,
  repeatX = 1,
  repeatY = 1,
  wrap = true
): THREE.DataTexture {
  const data = new Uint8Array(width * heightPx * 4);
  const sample = (x: number, y: number) => {
    const xx = wrap ? ((x % width) + width) % width : Math.max(0, Math.min(width - 1, x));
    const yy = wrap
      ? ((y % heightPx) + heightPx) % heightPx
      : Math.max(0, Math.min(heightPx - 1, y));
    return height[yy * width + xx];
  };

  for (let y = 0; y < heightPx; y++) {
    for (let x = 0; x < width; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = dY * strength; // Flip Y so +G corresponds to +V (upward in canvas UV space)
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * width + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, width, heightPx, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.flipY = true;
  tex.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function scalarToLinearTexture(
  values: Float32Array,
  width: number,
  heightPx: number,
  repeatX = 1,
  repeatY = 1,
  wrap = true
): THREE.DataTexture {
  const data = new Uint8Array(width * heightPx * 4);
  for (let i = 0; i < width * heightPx; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    const idx = i * 4;
    data[idx] = v;
    data[idx + 1] = v;
    data[idx + 2] = v;
    data[idx + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, width, heightPx, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.flipY = true;
  tex.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

let sharedPbrCache: SharedCharacterPbrMaps | null = null;
const albedoCache = new Map<string, CharacterAlbedoSet>();

export function getSharedCharacterPbrMaps(anisotropy = 4): SharedCharacterPbrMaps {
  if (sharedPbrCache) return sharedPbrCache;

  // 1. Tileable dermal micro-pore skin height -> normal + roughness (256x256)
  const skSize = 256;
  const skH = new Float32Array(skSize * skSize);
  const skR = new Float32Array(skSize * skSize);
  let rng = 41239;
  for (let y = 0; y < skSize; y++) {
    for (let x = 0; x < skSize; x++) {
      rng = nextRng(rng);
      const n1 = ((rng >>> 16) & 255) / 255;
      // Fine dermal diamond lattice + pore pits
      const cellA = Math.sin((x + y) * 0.34) * Math.sin((x - y) * 0.34);
      const poreGrid =
        Math.sin(x * 0.55 + Math.sin(y * 0.25)) *
        Math.cos(y * 0.55 + Math.cos(x * 0.25));
      const poreDip = poreGrid > 0.72 ? -(poreGrid - 0.72) * 1.4 : 0;
      const idx = y * skSize + x;
      skH[idx] = 0.5 + cellA * 0.08 + (n1 - 0.5) * 0.09 + poreDip * 0.22;
      skR[idx] = 0.49 + cellA * 0.04 + (poreDip < 0 ? 0.12 : -0.04) + (n1 - 0.5) * 0.05;
    }
  }
  const skinNormalMap = heightToNormalTexture(skH, skSize, skSize, 1.35, 4, 4, true);
  skinNormalMap.anisotropy = anisotropy;
  const skinRoughnessMap = scalarToLinearTexture(skR, skSize, skSize, 4, 4, true);

  // 2. Sculpted Facial UV Normal, Roughness, & Baked Ambient Occlusion (512x512, u=0.5 front center)
  const hfSize = 512;
  const hfH = new Float32Array(hfSize * hfSize);
  const hfR = new Float32Array(hfSize * hfSize);
  const hfAO = new Float32Array(hfSize * hfSize);
  rng = 99173;
  for (let y = 0; y < hfSize; y++) {
    const v = 1 - y / (hfSize - 1); // v=1 top crown, v=0 base of neck
    for (let x = 0; x < hfSize; x++) {
      const u = x / (hfSize - 1); // u=0.5 front center
      const du = u - 0.5;
      const absU = Math.abs(du);
      rng = nextRng(rng);
      const jitter = (((rng >>> 16) & 255) / 255 - 0.5) * 0.04;

      // Micro skin pores (stronger on nose/cheeks, smoother on forehead/eyelids)
      const poreMask =
        smoothstep(0.16, 0.025, absU) * smoothstep(0.32, 0.45, v) * smoothstep(0.7, 0.52, v);
      const poreVal =
        Math.sin(x * 0.48 + Math.sin(y * 0.2)) * Math.cos(y * 0.48 + Math.cos(x * 0.2));
      const porePit = poreVal > 0.7 ? -(poreVal - 0.7) * 0.42 * (0.35 + poreMask * 0.85) : 0;

      // Lip vertical fine grooves (sculpted lips are around u=0.5, absU <= 0.055, v=0.27..0.33)
      const lipU = smoothstep(0.065, 0.015, absU);
      const lipV = smoothstep(0.255, 0.28, v) * smoothstep(0.345, 0.315, v);
      const lipMask = lipU * lipV;
      const lipCrease = Math.sin(x * 0.95) * 0.14 * lipMask;

      // Subtle forehead horizontal micro-lines (v=0.64..0.77)
      const foreheadMask = smoothstep(0.12, 0.02, absU) * smoothstep(0.64, 0.69, v) * smoothstep(0.79, 0.73, v);
      const foreheadLines = Math.sin(v * 145) * 0.035 * foreheadMask;

      const idx = y * hfSize + x;
      hfH[idx] = 0.5 + porePit + lipCrease + foreheadLines + jitter;

      // Calibrated human skin roughness: glossy lips (0.32), slightly dewy T-zone (0.40), soft cheeks (0.54), matte neck (0.62)
      const tZone = smoothstep(0.1, 0.01, absU) * smoothstep(0.39, 0.58, v) * smoothstep(0.78, 0.65, v);
      const rough = 0.54 - tZone * 0.13 - lipMask * 0.2 + (v < 0.18 ? 0.08 : 0) + jitter * 0.5;
      hfR[idx] = Math.max(0.28, Math.min(0.72, rough));

      // Baked facial AO: orbital sockets, nostril base, lip parting line, under-chin shadow, ear hollows
      let ao = 1.0;
      // Orbital eye sockets (left/right at absU ~ 0.054, v ~ 0.545)
      const dEye = Math.hypot((absU - 0.054) / 0.038, (v - 0.545) / 0.042);
      ao -= Math.max(0, 1 - dEye) * 0.24;
      // Nostril wings / alar creases (absU ~ 0.018, v ~ 0.395)
      const dAlar = Math.hypot((absU - 0.018) / 0.015, (v - 0.395) / 0.018);
      ao -= Math.max(0, 1 - dAlar) * 0.28;
      // Mouth parting crease (v ~ 0.298)
      const dMouth = Math.hypot(absU / 0.055, (v - 0.298) / 0.013);
      ao -= Math.max(0, 1 - dMouth) * 0.28;
      // Submental shadow under jaw/chin into neck (v ~ 0.04..0.16)
      const submental = smoothstep(0.16, 0.03, absU) * smoothstep(0.18, 0.11, v) * smoothstep(0.02, 0.08, v);
      ao -= submental * 0.24;
      // Ear concha shadows (absU ~ 0.248, v ~ 0.455)
      const dEar = Math.hypot((absU - 0.248) / 0.032, (v - 0.455) / 0.055);
      ao -= Math.max(0, 1 - dEar) * 0.22;

      hfAO[idx] = Math.max(0.5, Math.min(1.0, ao));
    }
  }
  const headNormalMap = heightToNormalTexture(hfH, hfSize, hfSize, 1.15, 1, 1, false);
  headNormalMap.anisotropy = anisotropy;
  const headRoughnessMap = scalarToLinearTexture(hfR, hfSize, hfSize, 1, 1, false);
  const headAoMap = scalarToLinearTexture(hfAO, hfSize, hfSize, 1, 1, false);

  // 3. Body Skin & Garment AO maps (256x256, vertical anatomical shading in armpits/groin/hem)
  const aoSize = 256;
  const bodyAo = new Float32Array(aoSize * aoSize);
  const garmAo = new Float32Array(aoSize * aoSize);
  const pantAo = new Float32Array(aoSize * aoSize);
  for (let y = 0; y < aoSize; y++) {
    const v = 1 - y / (aoSize - 1);
    for (let x = 0; x < aoSize; x++) {
      const u = x / (aoSize - 1);
      const idx = y * aoSize + x;
      // Soft side-seam & under-arm AO around torso flanks (u=0.25, u=0.75)
      const flankDist = Math.min(Math.abs(u - 0.25), Math.abs(u - 0.75));
      const underArm = smoothstep(0.14, 0.02, flankDist) * smoothstep(0.55, 0.76, v) * smoothstep(0.92, 0.78, v);
      const neckLine = smoothstep(0.88, 0.99, v);
      const waistCrease = Math.exp(-Math.pow((v - 0.32) / 0.07, 2));
      const foldWave = Math.sin(u * Math.PI * 10) * 0.04 * smoothstep(0.5, 0.15, v);

      bodyAo[idx] = Math.max(0.58, 1.0 - underArm * 0.22 - neckLine * 0.1);
      garmAo[idx] = Math.max(
        0.54,
        1.0 - underArm * 0.25 - waistCrease * 0.12 - smoothstep(0.12, 0.0, v) * 0.14 + foldWave
      );

      // Pants knee folds (v ~ 0.45) + waistband/crotch shadow (v > 0.85) + ankle cuff (v < 0.08)
      const kneeFold = Math.exp(-Math.pow((v - 0.46) / 0.06, 2)) * (0.09 + 0.04 * Math.sin(u * 22));
      const topShadow = smoothstep(0.82, 0.98, v) * 0.2;
      const hemShadow = smoothstep(0.08, 0.0, v) * 0.16;
      pantAo[idx] = Math.max(0.56, 1.0 - kneeFold - topShadow - hemShadow);
    }
  }
  const bodyAoMap = scalarToLinearTexture(bodyAo, aoSize, aoSize, 1, 1, false);
  const garmentAoMap = scalarToLinearTexture(garmAo, aoSize, aoSize, 1, 1, false);
  const pantsAoMap = scalarToLinearTexture(pantAo, aoSize, aoSize, 1, 1, false);

  // 4. Fabric Normal & Roughness Sets (woven, knit, denim, chiffon, leather)
  const buildFabricSet = (kind: FabricKind): FabricPbrMaps => {
    const s = 256;
    const h = new Float32Array(s * s);
    const r = new Float32Array(s * s);
    let frng = hashSeed(`fab_${kind}`);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        frng = nextRng(frng);
        const noise = (((frng >>> 16) & 255) / 255 - 0.5) * 0.08;
        const idx = y * s + x;
        if (kind === 'woven') {
          const wx = Math.sin((x / 3) * Math.PI);
          const wy = Math.sin((y / 3) * Math.PI);
          const over = (((x / 3) | 0) + ((y / 3) | 0)) & 1;
          h[idx] = 0.5 + (over ? wx * 0.22 - wy * 0.08 : wy * 0.22 - wx * 0.08) + noise * 0.4;
          r[idx] = 0.82 + (over ? -0.04 : 0.04) + noise * 0.3;
        } else if (kind === 'knit') {
          // Interlocking V-stitch rib knit
          const col = (x % 8) / 8 - 0.5;
          const row = ((y + Math.abs(col) * 7) % 8) / 8;
          const stitch = Math.sin(row * Math.PI * 2) * (1 - Math.abs(col) * 1.4);
          h[idx] = 0.5 + stitch * 0.28 + noise * 0.5;
          r[idx] = 0.88 - stitch * 0.06 + noise * 0.3;
        } else if (kind === 'denim') {
          // 3x1 Diagonal twill + slub yarn variation
          const diag = (x + y * 2) % 8;
          const ridge = diag < 5 ? 0.22 : -0.18;
          const slub = Math.sin(y * 0.4) * 0.06;
          h[idx] = 0.5 + ridge + slub + noise * 0.6;
          r[idx] = 0.84 + (diag < 5 ? -0.06 : 0.05) + noise * 0.3;
        } else if (kind === 'chiffon') {
          const fine = Math.sin(x * 1.3) * Math.sin(y * 1.3) * 0.14;
          const drape = Math.sin(x * 0.05 + y * 0.03) * 0.1;
          h[idx] = 0.5 + fine + drape + noise * 0.25;
          r[idx] = 0.72 + fine * 0.1 + noise * 0.2;
        } else {
          // Pebble-grain leather
          const cell =
            Math.sin(x * 0.34 + Math.cos(y * 0.28) * 1.5) *
            Math.cos(y * 0.36 + Math.sin(x * 0.26) * 1.5);
          h[idx] = 0.5 + Math.abs(cell) * 0.28 + noise * 0.4;
          r[idx] = 0.42 - Math.abs(cell) * 0.1 + noise * 0.25;
        }
      }
    }
    const rep = kind === 'leather' ? 3 : kind === 'chiffon' ? 4 : 6;
    const strength = kind === 'knit' ? 2.1 : kind === 'denim' ? 1.85 : kind === 'chiffon' ? 0.9 : 1.5;
    const normalMap = heightToNormalTexture(h, s, s, strength, rep, rep, true);
    normalMap.anisotropy = anisotropy;
    const roughnessMap = scalarToLinearTexture(r, s, s, rep, rep, true);
    return {normalMap, roughnessMap};
  };

  const fabric: Record<FabricKind, FabricPbrMaps> = {
    woven: buildFabricSet('woven'),
    knit: buildFabricSet('knit'),
    denim: buildFabricSet('denim'),
    chiffon: buildFabricSet('chiffon'),
    leather: buildFabricSet('leather'),
  };

  // 5. Hair Strand Normal, Roughness, & Root AO (256x256)
  const hrSize = 256;
  const hrH = new Float32Array(hrSize * hrSize);
  const hrR = new Float32Array(hrSize * hrSize);
  const hrAO = new Float32Array(hrSize * hrSize);
  const strandSeed = new Float32Array(hrSize);
  rng = 51821;
  for (let x = 0; x < hrSize; x++) {
    rng = nextRng(rng);
    strandSeed[x] = ((rng >>> 12) & 255) / 255;
  }
  for (let y = 0; y < hrSize; y++) {
    const v = 1 - y / (hrSize - 1);
    for (let x = 0; x < hrSize; x++) {
      const waveOffset = Math.sin(v * Math.PI * 3 + x * 0.04) * 2.2;
      const sx = ((Math.round(x + waveOffset) % hrSize) + hrSize) % hrSize;
      const fiber = strandSeed[sx];
      const clump = Math.sin((x + waveOffset) * 0.22) * 0.18;
      const idx = y * hrSize + x;
      hrH[idx] = 0.5 + (fiber - 0.5) * 0.44 + clump;
      // Anisotropic glossy specular band across mid-crown (v ~ 0.62)
      const glossBand = Math.exp(-Math.pow((v - 0.64) / 0.18, 2));
      hrR[idx] = 0.46 - glossBand * 0.14 + (fiber - 0.5) * 0.08;
      hrAO[idx] = 0.72 + smoothstep(0.0, 0.35, v) * 0.28 - (1 - fiber) * 0.12;
    }
  }
  const hairNormalMap = heightToNormalTexture(hrH, hrSize, hrSize, 1.95, 3, 1, true);
  hairNormalMap.anisotropy = anisotropy;
  const hairRoughnessMap = scalarToLinearTexture(hrR, hrSize, hrSize, 3, 1, true);
  const hairAoMap = scalarToLinearTexture(hrAO, hrSize, hrSize, 1, 1, false);

  // 6. Nitrile Glove Micro-Grip Normal & Roughness (128x128)
  const glSize = 128;
  const glH = new Float32Array(glSize * glSize);
  const glR = new Float32Array(glSize * glSize);
  rng = 7731;
  for (let y = 0; y < glSize; y++) {
    for (let x = 0; x < glSize; x++) {
      rng = nextRng(rng);
      const n = (((rng >>> 16) & 255) / 255 - 0.5) * 0.08;
      const dimple = Math.sin(x * 0.72) * Math.sin(y * 0.72) * 0.16;
      const idx = y * glSize + x;
      glH[idx] = 0.5 + dimple + n;
      glR[idx] = 0.34 - dimple * 0.08 + n * 0.2;
    }
  }
  const gloveNormalMap = heightToNormalTexture(glH, glSize, glSize, 1.1, 4, 4, true);
  const gloveRoughnessMap = scalarToLinearTexture(glR, glSize, glSize, 4, 4, true);

  // 7. Ultra-Realistic Fibrotic Human Iris Albedo + Concave Normal Map (256x256)
  const irisCanvas = document.createElement('canvas');
  irisCanvas.width = 256;
  irisCanvas.height = 256;
  const iCtx = irisCanvas.getContext('2d');
  if (iCtx) {
    const cx = 128;
    const cy = 128;
    const grad = iCtx.createRadialGradient(cx, cy, 18, cx, cy, 124);
    grad.addColorStop(0, '#100c0a');
    grad.addColorStop(0.26, '#3a2b1f');
    grad.addColorStop(0.42, '#ded4c8');
    grad.addColorStop(0.76, '#b8ae9f');
    grad.addColorStop(0.9, '#3e3832');
    grad.addColorStop(1, '#1a1816');
    iCtx.fillStyle = grad;
    iCtx.fillRect(0, 0, 256, 256);

    // Iris radial stroma fibers & collarette ring
    for (let a = 0; a < 140; a++) {
      const ang = (a / 140) * Math.PI * 2 + Math.sin(a * 1.7) * 0.03;
      const rIn = 34 + (a % 5) * 3;
      const rOut = 104 + (a % 3) * 4;
      iCtx.strokeStyle =
        a % 3 === 0
          ? 'rgba(255,245,232,0.34)'
          : a % 2 === 0
            ? 'rgba(30,20,12,0.28)'
            : 'rgba(215,195,165,0.22)';
      iCtx.lineWidth = a % 4 === 0 ? 2.0 : 1.1;
      iCtx.beginPath();
      iCtx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
      iCtx.quadraticCurveTo(
        cx + Math.cos(ang + 0.04) * ((rIn + rOut) * 0.5),
        cy + Math.sin(ang + 0.04) * ((rIn + rOut) * 0.5),
        cx + Math.cos(ang) * rOut,
        cy + Math.sin(ang) * rOut
      );
      iCtx.stroke();
    }
    // Wavy collarette ring around pupil
    iCtx.strokeStyle = 'rgba(255,236,210,0.35)';
    iCtx.lineWidth = 2.2;
    iCtx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const ang = (i / 64) * Math.PI * 2;
      const rad = 52 + Math.sin(ang * 11) * 4;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) iCtx.moveTo(px, py);
      else iCtx.lineTo(px, py);
    }
    iCtx.stroke();
  }
  const irisMap = new THREE.CanvasTexture(irisCanvas);
  irisMap.colorSpace = THREE.SRGBColorSpace;
  irisMap.anisotropy = anisotropy;
  irisMap.needsUpdate = true;

  const irSize = 128;
  const irH = new Float32Array(irSize * irSize);
  for (let y = 0; y < irSize; y++) {
    for (let x = 0; x < irSize; x++) {
      const dx = (x - 64) / 64;
      const dy = (y - 64) / 64;
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const fibers = Math.sin(ang * 48) * 0.12 * smoothstep(0.25, 0.45, r) * smoothstep(0.95, 0.7, r);
      const bowl = smoothstep(0.24, 0.9, r) * 0.35;
      irH[y * irSize + x] = 0.4 + bowl + fibers;
    }
  }
  const irisNormalMap = heightToNormalTexture(irH, irSize, irSize, 1.5, 1, 1, false);

  sharedPbrCache = {
    skinNormalMap,
    skinRoughnessMap,
    headNormalMap,
    headRoughnessMap,
    headAoMap,
    bodyAoMap,
    garmentAoMap,
    pantsAoMap,
    hairNormalMap,
    hairRoughnessMap,
    hairAoMap,
    gloveNormalMap,
    gloveRoughnessMap,
    irisMap,
    irisNormalMap,
    fabric,
  };
  return sharedPbrCache;
}

function drawWeaveOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha = 0.04
) {
  ctx.save();
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  for (let y = 0; y < h; y += 5) ctx.fillRect(0, y, w, 1);
  ctx.fillStyle = `rgba(0,0,0,${alpha * 1.1})`;
  for (let x = 0; x < w; x += 5) ctx.fillRect(x, 0, 1, h);
  ctx.restore();
}

/**
 * Generates high-detail 512x512 face skin albedo aligned to sculpted head UV (front center u=0.5, v=0.5).
 */
function createSculptedHeadSkinAlbedo(
  profile: PatientVisualProfile,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  const w = 512;
  const h = 512;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.fillStyle = hexToCss(profile.skinHex);
    ctx.fillRect(0, 0, w, h);

    // Subtle organic subsurface warmth: slightly brighter forehead/cheekbones, deeper under-jaw/neck
    const vGrad = ctx.createLinearGradient(0, 0, 0, h);
    vGrad.addColorStop(0, 'rgba(255,244,232,0.08)');
    vGrad.addColorStop(0.56, 'rgba(0,0,0,0)');
    vGrad.addColorStop(0.75, 'rgba(130,52,32,0.14)');
    vGrad.addColorStop(1, 'rgba(65,24,14,0.22)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle warm scatter on nose tip (v=0.415 -> y=0.585*h), nasal bridge (v=0.505 -> y=0.495*h), & ears
    const noseGlow = ctx.createRadialGradient(cx, h * 0.585, 2, cx, h * 0.585, 22);
    noseGlow.addColorStop(0, 'rgba(225,112,92,0.20)');
    noseGlow.addColorStop(1, 'rgba(225,112,92,0)');
    ctx.fillStyle = noseGlow;
    ctx.beginPath();
    ctx.arc(cx, h * 0.585, 22, 0, Math.PI * 2);
    ctx.fill();

    const bridgeHl = ctx.createLinearGradient(cx, h * 0.47, cx, h * 0.58);
    bridgeHl.addColorStop(0, 'rgba(255,248,238,0.14)');
    bridgeHl.addColorStop(1, 'rgba(255,248,238,0)');
    ctx.fillStyle = bridgeHl;
    ctx.fillRect(cx - 4, h * 0.47, 8, h * 0.11);

    [-1, 1].forEach((side) => {
      // Soft orbital socket depth + upper eyelid crease (absU=0.054 -> 28px, v=0.545 -> y=0.455*h)
      const ex = cx + side * 28;
      const ey = h * 0.455;
      const eyeAo = ctx.createRadialGradient(ex, ey, 4, ex, ey, 22);
      eyeAo.addColorStop(0, 'rgba(80,34,24,0.22)');
      eyeAo.addColorStop(1, 'rgba(80,34,24,0)');
      ctx.fillStyle = eyeAo;
      ctx.beginPath();
      ctx.arc(ex, ey, 22, 0, Math.PI * 2);
      ctx.fill();

      // Natural warm rosy cheek blush (absU=0.076 -> 40px, v=0.445 -> y=0.555*h)
      const blushAlpha = profile.isPediatric ? 0.24 : profile.isFemale ? 0.17 : 0.09;
      const chx = cx + side * 42;
      const chy = h * 0.555;
      const blush = ctx.createRadialGradient(chx, chy, 4, chx, chy, 30);
      blush.addColorStop(0, `rgba(218,98,86,${blushAlpha})`);
      blush.addColorStop(1, 'rgba(218,98,86,0)');
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.arc(chx, chy, 30, 0, Math.PI * 2);
      ctx.fill();

      // Subtle inner ear warmth (absU=0.248 -> 127px, v=0.455 -> y=0.545*h)
      const earX = cx + side * 127;
      const earY = h * 0.545;
      const earWarm = ctx.createRadialGradient(earX, earY, 2, earX, earY, 18);
      earWarm.addColorStop(0, 'rgba(195,86,70,0.22)');
      earWarm.addColorStop(1, 'rgba(195,86,70,0)');
      ctx.fillStyle = earWarm;
      ctx.beginPath();
      ctx.arc(earX, earY, 18, 0, Math.PI * 2);
      ctx.fill();
    });

    // Natural vermilion lips blended cleanly onto sculpted mouth (v=0.298 -> y=0.702*h)
    const mouthY = h * 0.702;
    const lipGrad = ctx.createRadialGradient(cx, mouthY, 3, cx, mouthY, 24);
    lipGrad.addColorStop(0, shadeHexCss(profile.lipHex, 0.94, 0.74));
    lipGrad.addColorStop(0.65, shadeHexCss(profile.lipHex, 1.0, 0.45));
    lipGrad.addColorStop(1, shadeHexCss(profile.lipHex, 1.0, 0));
    ctx.fillStyle = lipGrad;
    ctx.beginPath();
    ctx.ellipse(cx, mouthY, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lip parting line shadow
    ctx.strokeStyle = 'rgba(54,18,16,0.36)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 17, mouthY);
    ctx.quadraticCurveTo(cx, mouthY + 2, cx + 17, mouthY);
    ctx.stroke();

    // Subtle freckles for kids / fair skin tones
    let rng = hashSeed(profile.cacheKey);
    if (profile.isPediatric || (rng & 3) === 0) {
      ctx.fillStyle = 'rgba(128,72,46,0.18)';
      for (let i = 0; i < 26; i++) {
        rng = nextRng(rng);
        const fx = cx + (((rng >>> 8) & 127) - 64) * 0.85;
        const fy = h * 0.545 + (((rng >>> 16) & 63) - 32) * 0.55;
        ctx.beginPath();
        ctx.arc(fx, fy, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Natural male 5-o'clock stubble shadow along sculpted jawline & chin (v=0.14..0.28 -> y=0.72..0.86*h)
    if (profile.hasStubble && !profile.hasBeard) {
      const stub = ctx.createRadialGradient(cx, h * 0.785, 8, cx, h * 0.775, 58);
      stub.addColorStop(0, 'rgba(30,24,22,0.22)');
      stub.addColorStop(0.72, 'rgba(30,24,22,0.13)');
      stub.addColorStop(1, 'rgba(30,24,22,0)');
      ctx.fillStyle = stub;
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.785, 56, 32, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dignified forehead creases (v=0.68..0.75 -> y=0.25..0.32*h) & nasolabial folds for seniors
    if (profile.isSenior) {
      ctx.strokeStyle = 'rgba(72,38,24,0.22)';
      ctx.lineWidth = 1.5;
      [0.265, 0.288, 0.31].forEach((ry) => {
        ctx.beginPath();
        ctx.moveTo(cx - 28, h * ry);
        ctx.quadraticCurveTo(cx, h * (ry - 0.008), cx + 28, h * ry);
        ctx.stroke();
      });
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(cx + s * 17, h * 0.59);
        ctx.quadraticCurveTo(cx + s * 28, h * 0.65, cx + s * 23, h * 0.71);
        ctx.stroke();
      });
    }

    // Subtle natural skin micro-variation over entire texture
    for (let i = 0; i < 420; i++) {
      rng = nextRng(rng);
      const px = (rng >>> 4) % w;
      const py = (rng >>> 13) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,220,0.03)' : 'rgba(90,42,26,0.03)';
      ctx.fillRect(px, py, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createBodySkinAlbedo(
  profile: PatientVisualProfile,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = hexToCss(profile.skinHex);
    ctx.fillRect(0, 0, 256, 256);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255,242,230,0.08)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(95,40,24,0.12)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle joint warmth (knuckles/elbows/knees)
    const warmth = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
    warmth.addColorStop(0, 'rgba(215,105,88,0.08)');
    warmth.addColorStop(1, 'rgba(215,105,88,0)');
    ctx.fillStyle = warmth;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createTorsoGarmentAlbedo(
  profile: PatientVisualProfile,
  anisotropy: number,
  rolledUp = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  const w = 512;
  const h = 512;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Center front = u=0.5 (x=256) in our anatomical torso UV mapping!
    const fx = w * 0.5;
    ctx.fillStyle = hexToCss(profile.topHex);
    ctx.fillRect(0, 0, w, h);
    drawWeaveOverlay(ctx, w, h, 0.045);

    // Subtle lateral tailoring seam lines along flanks (u=0.25 and u=0.75)
    [w * 0.25, w * 0.75].forEach((sx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      ctx.fillRect(sx - 3, 0, 6, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sx - 5, 0);
      ctx.lineTo(sx - 5, h);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // Subtle draped fabric fold shading near waist & chest
    const foldGrad = ctx.createLinearGradient(0, h * 0.45, 0, h);
    foldGrad.addColorStop(0, 'rgba(0,0,0,0)');
    foldGrad.addColorStop(0.65, 'rgba(0,0,0,0.08)');
    foldGrad.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = foldGrad;
    ctx.fillRect(0, h * 0.45, w, h * 0.55);

    switch (profile.outfitStyle) {
      case 'oxford_shirt': {
        // Vertical Oxford pin-stripes + center front button placket + chest pocket
        ctx.fillStyle = 'rgba(255,255,255,0.055)';
        for (let x = 0; x < w; x += 10) ctx.fillRect(x, 0, 2, h);
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.9);
        ctx.fillRect(fx - 13, 0, 26, h);
        ctx.strokeStyle = 'rgba(0,0,0,0.20)';
        ctx.lineWidth = 2;
        ctx.strokeRect(fx - 13, 0, 26, h);
        [0.2, 0.34, 0.48, 0.62, 0.76].forEach((vy) => {
          ctx.fillStyle = '#f1f5f9';
          ctx.beginPath();
          ctx.arc(fx, h * vy, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.28)';
          ctx.lineWidth = 1;
          ctx.stroke();
        });
        ctx.strokeStyle = 'rgba(0,0,0,0.24)';
        ctx.lineWidth = 2;
        ctx.strokeRect(fx + 32, h * 0.28, 48, 54);
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.85);
        ctx.fillRect(fx + 32, h * 0.28, 48, 9);
        break;
      }

      case 'polo_knit': {
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.8);
        ctx.fillRect(0, 0, w, h * 0.11);
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.88);
        ctx.fillRect(fx - 12, h * 0.08, 24, h * 0.28);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(fx - 12, h * 0.08, 24, h * 0.28);
        [0.19, 0.29].forEach((vy) => {
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(fx, h * vy, 4, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }

      case 'open_jacket':
      case 'cardigan_blouse':
      case 'kids_cardigan_tee': {
        const innerW = profile.outfitStyle === 'cardigan_blouse' ? w * 0.14 : w * 0.125;
        ctx.fillStyle = hexToCss(profile.innerTeeHex);
        ctx.fillRect(fx - innerW * 0.5, 0, innerW, h);
        drawWeaveOverlay(ctx, w, h, 0.03);
        [-1, 1].forEach((s) => {
          const ex = fx + s * (innerW * 0.5);
          ctx.fillStyle = 'rgba(0,0,0,0.24)';
          ctx.fillRect(ex - (s === 1 ? 5 : 0), 0, 5, h);
          if (profile.outfitStyle === 'open_jacket') {
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(ex - 2, h * 0.1, 4, h * 0.84);
          } else {
            ctx.fillStyle = shadeHexCss(profile.topHex, 0.78);
            ctx.fillRect(ex - (s === -1 ? 10 : 0), h * 0.08, 10, h * 0.86);
          }
        });
        if (profile.outfitStyle !== 'open_jacket') {
          ctx.fillStyle = shadeHexCss(profile.topHex, 0.52);
          [0.28, 0.44, 0.6, 0.76].forEach((vy) => {
            ctx.beginPath();
            ctx.arc(fx - innerW * 0.5 - 5, h * vy, 4.4, 0, Math.PI * 2);
            ctx.fill();
          });
        }
        break;
      }

      case 'crew_sweater':
      case 'knit_blouse':
      case 'maternity_tunic': {
        ctx.fillStyle = hexToCss(profile.innerTeeHex);
        ctx.fillRect(0, 0, w, h * 0.075);
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.8);
        ctx.fillRect(0, h * 0.075, w, h * 0.038);
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.84);
        ctx.fillRect(0, h * 0.85, w, h * 0.15);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        for (let x = 0; x < w; x += 6) ctx.fillRect(x, h * 0.85, 2, h * 0.15);
        break;
      }

      case 'modest_tunic': {
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 2;
        [-30, -17, 17, 30].forEach((dx) => {
          ctx.beginPath();
          ctx.moveTo(fx + dx, h * 0.1);
          ctx.lineTo(fx + dx, h * 0.82);
          ctx.stroke();
        });
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.86);
        ctx.fillRect(fx - 8, h * 0.08, 16, h * 0.92);
        break;
      }

      case 'kids_hoodie': {
        ctx.fillStyle = 'rgba(255,255,255,0.20)';
        ctx.fillRect(0, h * 0.38, w, h * 0.04);
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.74);
        ctx.fillRect(0, h * 0.42, w, h * 0.024);
        ctx.strokeStyle = shadeHexCss(profile.topHex, 0.62);
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(fx - 46, h * 0.84);
        ctx.lineTo(fx - 34, h * 0.56);
        ctx.lineTo(fx + 34, h * 0.56);
        ctx.lineTo(fx + 46, h * 0.84);
        ctx.stroke();
        break;
      }

      case 'kids_raglan_stripe': {
        ctx.fillStyle = hexToCss(profile.accentHex);
        ctx.fillRect(0, 0, w, h * 0.1);
        ctx.fillRect(0, h * 0.38, w, h * 0.05);
        ctx.fillStyle = '#eef2f6';
        ctx.fillRect(0, h * 0.43, w, h * 0.042);
        ctx.fillStyle = hexToCss(profile.accentHex);
        ctx.fillRect(0, h * 0.472, w, h * 0.032);
        break;
      }

      case 'kids_pastel_sweater': {
        ctx.fillStyle = hexToCss(profile.innerTeeHex);
        ctx.fillRect(0, 0, w, h * 0.09);
        const sx = fx + 34;
        const sy = h * 0.34;
        ctx.fillStyle = '#fff5f7';
        for (let i = 0; i < 5; i++) {
          const ang = (i / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(sx + Math.cos(ang) * 7, sy + Math.sin(ang) * 7, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f6d365';
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }

    if (rolledUp) {
      // Soft cloth gather folds along lower rolled-up ribcage edge for ultrasound exposure
      ctx.fillStyle = shadeHexCss(profile.topHex, 0.72, 0.45);
      ctx.fillRect(0, h * 0.78, w, h * 0.22);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 3;
      for (let x = 0; x < w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, h * 0.8);
        ctx.quadraticCurveTo(x + 14, h * 0.88, x + 28, h * 0.8);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createSleeveAlbedo(
  profile: PatientVisualProfile,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = hexToCss(profile.sleeveHex);
    ctx.fillRect(0, 0, 256, 256);
    drawWeaveOverlay(ctx, 256, 256, 0.045);
    // Subtle elbow crease + rib cuff at wrist end
    const elGrad = ctx.createLinearGradient(0, 100, 0, 155);
    elGrad.addColorStop(0, 'rgba(0,0,0,0)');
    elGrad.addColorStop(0.5, 'rgba(0,0,0,0.09)');
    elGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = elGrad;
    ctx.fillRect(0, 100, 256, 55);

    ctx.fillStyle = shadeHexCss(profile.sleeveHex, 0.82);
    ctx.fillRect(0, 224, 256, 32);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 224);
    ctx.lineTo(256, 224);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createPantsAlbedo(
  profile: PatientVisualProfile,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = hexToCss(profile.pantsHex);
    ctx.fillRect(0, 0, 256, 256);
    drawWeaveOverlay(ctx, 256, 256, 0.042);

    if (profile.pantsKind === 'jeans') {
      // Washed denim thighs & subtle knee whiskering
      const grad = ctx.createLinearGradient(0, 0, 256, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0.14)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.14)');
      grad.addColorStop(1, 'rgba(0,0,0,0.14)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      // Contrast topstitch seams on sides
      ctx.strokeStyle = 'rgba(205,155,88,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 0, 248, 256);
    } else if (profile.pantsKind === 'chinos') {
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      ctx.fillRect(0, 0, 4, 256);
      ctx.fillRect(126, 0, 4, 256);
    } else if (profile.pantsKind === 'slacks') {
      // Crisp front press crease along u=0.5 (x=128)
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(126, 0, 4, 256);
    }
    // Ankle cuff stitch
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, 242, 256, 14);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createHairAlbedo(
  profile: PatientVisualProfile,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich organic base tone with subtle vertical root-to-crown warmth
    ctx.fillStyle = hexToCss(profile.hairHex);
    ctx.fillRect(0, 0, 256, 256);

    const baseDepth = ctx.createLinearGradient(0, 0, 0, 256);
    baseDepth.addColorStop(0, shadeHexCss(profile.hairHex, 0.84, 0.35));
    baseDepth.addColorStop(0.45, shadeHexCss(profile.hairHex, 1.04, 0.12));
    baseDepth.addColorStop(1, shadeHexCss(profile.hairHex, 0.78, 0.42));
    ctx.fillStyle = baseDepth;
    ctx.fillRect(0, 0, 256, 256);

    // Fine organic wavy hair strands (no harsh vertical barcode stripes)
    let rng = hashSeed(profile.cacheKey);
    const strandCount = 340;
    for (let i = 0; i < strandCount; i++) {
      rng = nextRng(rng);
      const sx = ((rng >>> 6) & 1023) / 4;
      rng = nextRng(rng);
      const wave = (((rng >>> 8) & 63) - 32) * 0.16;
      const roll = (rng >>> 16) % 10;

      if (profile.isSenior) {
        ctx.strokeStyle =
          roll < 3
            ? 'rgba(232,236,244,0.20)'
            : roll < 6
              ? 'rgba(182,190,204,0.14)'
              : 'rgba(28,32,40,0.12)';
      } else {
        ctx.strokeStyle =
          roll < 3
            ? 'rgba(255,244,230,0.09)'
            : roll < 6
              ? shadeHexCss(profile.hairSecondaryHex, 1.05, 0.14)
              : 'rgba(0,0,0,0.14)';
      }
      ctx.lineWidth = 0.75 + (i % 3) * 0.35;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.bezierCurveTo(
        sx + wave,
        84,
        sx - wave * 0.8,
        172,
        sx + wave * 0.35,
        256
      );
      ctx.stroke();
    }

    // Subtle soft anisotropic sheen band across crown & darker root shadow
    const rootAO = ctx.createLinearGradient(0, 0, 0, 256);
    rootAO.addColorStop(0, 'rgba(0,0,0,0.22)');
    rootAO.addColorStop(0.38, 'rgba(255,255,255,0.07)');
    rootAO.addColorStop(0.65, 'rgba(0,0,0,0.04)');
    rootAO.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = rootAO;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createHijabAlbedo(
  profile: PatientVisualProfile,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = hexToCss(profile.hijabHex);
    ctx.fillRect(0, 0, 256, 256);
    drawWeaveOverlay(ctx, 256, 256, 0.032);
    // Soft decorative hem border
    ctx.fillStyle = hexToCss(profile.hijabTrimHex);
    ctx.fillRect(0, 240, 256, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createShoeAlbedo(
  profile: PatientVisualProfile,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Upper shoe body (v > 0.25) + outsole band (v < 0.25)
    ctx.fillStyle = hexToCss(profile.shoeUpperHex);
    ctx.fillRect(0, 0, 256, 200);
    // Heel accent counter
    ctx.fillStyle = hexToCss(profile.shoeAccentHex);
    ctx.fillRect(0, 140, 256, 48);
    // Stitched welt seam
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(0, 194);
    ctx.lineTo(256, 194);
    ctx.stroke();
    ctx.setLineDash([]);
    // Outsole
    ctx.fillStyle = hexToCss(profile.shoeSoleHex);
    ctx.fillRect(0, 200, 256, 56);
    // Sole tread lines
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, 246, 256, 10);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function getCharacterAlbedoSet(
  profile: PatientVisualProfile,
  anisotropy = 4
): CharacterAlbedoSet {
  const cached = albedoCache.get(profile.cacheKey);
  if (cached) return cached;

  const set: CharacterAlbedoSet = {
    headSkinTex: createSculptedHeadSkinAlbedo(profile, anisotropy),
    bodySkinTex: createBodySkinAlbedo(profile, anisotropy),
    torsoTex: createTorsoGarmentAlbedo(profile, anisotropy, false),
    torsoRolledTex: createTorsoGarmentAlbedo(profile, anisotropy, true),
    sleeveTex: createSleeveAlbedo(profile, anisotropy),
    pantsTex: createPantsAlbedo(profile, anisotropy),
    hairTex: createHairAlbedo(profile, anisotropy),
    hijabTex: createHijabAlbedo(profile, anisotropy),
    shoeTex: createShoeAlbedo(profile, anisotropy),
  };
  if (albedoCache.size > 64) {
    for (const [key, oldSet] of albedoCache.entries()) {
      if (key.startsWith('custom_tech_')) {
        Object.values(oldSet).forEach((t) => t.dispose());
        albedoCache.delete(key);
        break;
      }
    }
  }
  albedoCache.set(profile.cacheKey, set);
  return set;
}
