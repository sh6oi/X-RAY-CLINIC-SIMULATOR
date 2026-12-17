import * as THREE from 'three';
import type {PatientCategory, RealisticHairStyle} from '../utils/realisticPatientTextures';

export type CharacterLodLevel = 0 | 1 | 2;

export const BONE_IDX = {
  HIPS: 0,
  SPINE: 1,
  CHEST: 2,
  NECK: 3,
  HEAD: 4,
  L_CLAVICLE: 5,
  L_UPPER_ARM: 6,
  L_FOREARM: 7,
  L_HAND: 8,
  R_CLAVICLE: 9,
  R_UPPER_ARM: 10,
  R_FOREARM: 11,
  R_HAND: 12,
  L_THIGH: 13,
  L_SHIN: 14,
  L_FOOT: 15,
  R_THIGH: 16,
  R_SHIN: 17,
  R_FOOT: 18,
} as const;

export interface BodyProportions {
  category: PatientCategory;
  shoulderHalfX: number;
  chestRx: number;
  chestRz: number;
  bustBoost: number;
  waistRx: number;
  waistRz: number;
  hipRx: number;
  hipRz: number;
  hipJointX: number;
  armScale: number;
  legScale: number;
  neckScale: number;
  jawWidth: number;
  browStrength: number;
  cheekboneStrength: number;
  lipFullness: number;
  noseWidth: number;
}

export function getBodyProportions(category: PatientCategory): BodyProportions {
  switch (category) {
    case 'man':
      return {
        category,
        shoulderHalfX: 0.222,
        chestRx: 0.194,
        chestRz: 0.128,
        bustBoost: 0.012,
        waistRx: 0.152,
        waistRz: 0.112,
        hipRx: 0.158,
        hipRz: 0.115,
        hipJointX: 0.102,
        armScale: 1.03,
        legScale: 1.01,
        neckScale: 1.04,
        jawWidth: 1.04,
        browStrength: 1.15,
        cheekboneStrength: 0.95,
        lipFullness: 0.92,
        noseWidth: 1.05,
      };
    case 'woman':
      return {
        category,
        shoulderHalfX: 0.184,
        chestRx: 0.162,
        chestRz: 0.112,
        bustBoost: 0.036,
        waistRx: 0.122,
        waistRz: 0.095,
        hipRx: 0.172,
        hipRz: 0.124,
        hipJointX: 0.108,
        armScale: 0.87,
        legScale: 0.95,
        neckScale: 0.85,
        jawWidth: 0.86,
        browStrength: 0.55,
        cheekboneStrength: 1.15,
        lipFullness: 1.18,
        noseWidth: 0.86,
      };
    case 'boy':
      return {
        category,
        shoulderHalfX: 0.188,
        chestRx: 0.158,
        chestRz: 0.11,
        bustBoost: 0.004,
        waistRx: 0.136,
        waistRz: 0.102,
        hipRx: 0.146,
        hipRz: 0.108,
        hipJointX: 0.096,
        armScale: 0.89,
        legScale: 0.92,
        neckScale: 0.88,
        jawWidth: 0.88,
        browStrength: 0.45,
        cheekboneStrength: 0.85,
        lipFullness: 1.04,
        noseWidth: 0.88,
      };
    case 'girl':
      return {
        category,
        shoulderHalfX: 0.178,
        chestRx: 0.15,
        chestRz: 0.105,
        bustBoost: 0.006,
        waistRx: 0.126,
        waistRz: 0.096,
        hipRx: 0.152,
        hipRz: 0.112,
        hipJointX: 0.098,
        armScale: 0.84,
        legScale: 0.89,
        neckScale: 0.83,
        jawWidth: 0.82,
        browStrength: 0.4,
        cheekboneStrength: 0.95,
        lipFullness: 1.1,
        noseWidth: 0.84,
      };
  }
}

interface LoftRing {
  y: number;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  /** Positive flattens sides into athletic squareness; negative pinches */
  square?: number;
  /** Front (+Z) vs Back (-Z) asymmetry */
  frontPush?: number;
  /** Subtle twin pectoral / gluteal / scapular double-lobe along cos(2θ) modulated on +Z or -Z */
  bilateralFront?: number;
  bilateralBack?: number;
  /** Cloth vertical wrinkle amplitude */
  foldAmp?: number;
  foldFreq?: number;
  /** Skeletal bone indices & weights */
  bones: [number, number, number, number];
  weights: [number, number, number, number];
}

function finalizeGeometry(
  positions: number[],
  uvs: number[],
  indices: number[],
  skinIndices?: number[],
  skinWeights?: number[],
  morphPositions?: number[][]
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const uvAttr = new THREE.Float32BufferAttribute(uvs, 2);
  geo.setAttribute('uv', uvAttr);
  // Populate uv2 for aoMap compatibility
  geo.setAttribute('uv2', uvAttr.clone());
  geo.setIndex(indices);

  if (skinIndices && skinWeights) {
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  }

  if (morphPositions && morphPositions.length > 0) {
    geo.morphAttributes.position = morphPositions.map(
      (arr) => new THREE.Float32BufferAttribute(arr, 3)
    );
  }

  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates a closed or open continuous lofted anatomical mesh with smooth joints & optional morph displacement.
 */
function buildLoftedPart(
  rings: LoftRing[],
  radialSegs: number,
  capBottom = false,
  capTop = false,
  morphFn?: (x: number, y: number, z: number, ringIdx: number, theta: number) => [number, number, number]
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const morphArr: number[] | undefined = morphFn ? [] : undefined;

  const numRings = rings.length;
  for (let r = 0; r < numRings; r++) {
    const ring = rings[r];
    const v = r / Math.max(1, numRings - 1);
    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      // theta=0 at -Z (back), theta=PI at +Z (front center at u=0.5!), theta=PI/2 at +X, 3PI/2 at -X
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const frontFactor = Math.max(0, -cosT); // +Z when theta=PI => -cos(PI)=+1!
      const backFactor = Math.max(0, cosT);   // -Z when theta=0  => cos(0)=+1!

      let radialScale = 1.0;
      if (ring.square) {
        radialScale += ring.square * (0.08 * Math.cos(theta * 4) + 0.04 * Math.sin(theta * 2));
      }
      if (ring.bilateralFront && frontFactor > 0.05) {
        // Subtle twin pectoral/bust contours on left/right chest with sternal valley at center
        const lobe = Math.sin(Math.abs(sinT) * Math.PI);
        radialScale += ring.bilateralFront * frontFactor * (lobe * 1.1 - (1 - Math.abs(sinT)) * 0.25);
      }
      if (ring.bilateralBack && backFactor > 0.05) {
        // Subtle spinal furrow at center back & gluteal/scapular fullness bilaterally
        const lobe = Math.sin(Math.abs(sinT) * Math.PI);
        radialScale += ring.bilateralBack * backFactor * (lobe * 0.9 - (1 - Math.abs(sinT)) * 0.35);
      }
      if (ring.foldAmp && ring.foldFreq) {
        radialScale += Math.sin(theta * ring.foldFreq + r * 0.8) * ring.foldAmp;
      }

      const x = ring.cx + sinT * ring.rx * radialScale;
      const z =
        ring.cz -
        cosT * ring.rz * radialScale +
        (ring.frontPush ? ring.frontPush * frontFactor : 0);
      const y = ring.y;

      positions.push(x, y, z);
      uvs.push(u, v);
      skinIndices.push(...ring.bones);
      skinWeights.push(...ring.weights);

      if (morphFn && morphArr) {
        const [mx, my, mz] = morphFn(x, y, z, r, theta);
        morphArr.push(mx, my, mz);
      }
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < numRings - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, d, b, a, c, d);
    }
  }

  if (capBottom && rings.length > 0) {
    const r0 = rings[0];
    const centerIdx = positions.length / 3;
    positions.push(r0.cx, r0.y, r0.cz);
    uvs.push(0.5, 0);
    skinIndices.push(...r0.bones);
    skinWeights.push(...r0.weights);
    if (morphFn && morphArr) {
      const [mx, my, mz] = morphFn(r0.cx, r0.y, r0.cz, 0, 0);
      morphArr.push(mx, my, mz);
    }
    for (let s = 0; s < radialSegs; s++) {
      indices.push(centerIdx, s, s + 1);
    }
  }

  if (capTop && rings.length > 0) {
    const rLast = rings[rings.length - 1];
    const baseRow = (rings.length - 1) * stride;
    const centerIdx = positions.length / 3;
    positions.push(rLast.cx, rLast.y, rLast.cz);
    uvs.push(0.5, 1);
    skinIndices.push(...rLast.bones);
    skinWeights.push(...rLast.weights);
    if (morphFn && morphArr) {
      const [mx, my, mz] = morphFn(rLast.cx, rLast.y, rLast.cz, rings.length - 1, 0);
      morphArr.push(mx, my, mz);
    }
    for (let s = 0; s < radialSegs; s++) {
      indices.push(centerIdx, baseRow + s + 1, baseRow + s);
    }
  }

  return finalizeGeometry(
    positions,
    uvs,
    indices,
    skinIndices,
    skinWeights,
    morphArr ? [morphArr] : undefined
  );
}

function mergeSkinnedGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  const hasMorph = geos.some((g) => g.morphAttributes.position?.length);
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const uv2 = new Float32Array(totalVerts * 2);
  const sIdx = new Uint16Array(totalVerts * 4);
  const sWgt = new Float32Array(totalVerts * 4);
  const idxOut = new Uint32Array(totalIndices);
  const morphOut = hasMorph ? new Float32Array(totalVerts * 3) : null;

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const gPos = g.attributes.position as THREE.BufferAttribute;
    const gUv = g.attributes.uv as THREE.BufferAttribute;
    const gUv2 = (g.attributes.uv2 || gUv) as THREE.BufferAttribute;
    const gSIdx = g.attributes.skinIndex as THREE.BufferAttribute;
    const gSWgt = g.attributes.skinWeight as THREE.BufferAttribute;
    const gMorph = g.morphAttributes.position?.[0] as THREE.BufferAttribute | undefined;

    pos.set(gPos.array as Float32Array, vOffset * 3);
    uv.set(gUv.array as Float32Array, vOffset * 2);
    uv2.set(gUv2.array as Float32Array, vOffset * 2);
    if (gSIdx) sIdx.set(gSIdx.array as Uint16Array, vOffset * 4);
    if (gSWgt) sWgt.set(gSWgt.array as Float32Array, vOffset * 4);
    if (morphOut) {
      if (gMorph) {
        morphOut.set(gMorph.array as Float32Array, vOffset * 3);
      } else {
        morphOut.set(gPos.array as Float32Array, vOffset * 3);
      }
    }

    if (g.index) {
      const src = g.index.array;
      for (let i = 0; i < src.length; i++) {
        idxOut[iOffset + i] = src[i] + vOffset;
      }
      iOffset += src.length;
    } else {
      for (let i = 0; i < gPos.count; i++) {
        idxOut[iOffset + i] = vOffset + i;
      }
      iOffset += gPos.count;
    }
    vOffset += gPos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setAttribute('uv2', new THREE.BufferAttribute(uv2, 2));
  merged.setAttribute('skinIndex', new THREE.BufferAttribute(sIdx, 4));
  merged.setAttribute('skinWeight', new THREE.BufferAttribute(sWgt, 4));
  merged.setIndex(new THREE.BufferAttribute(idxOut, 1));
  if (morphOut) {
    merged.morphAttributes.position = [new THREE.BufferAttribute(morphOut, 3)];
  }
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds seamless skinned anatomical torso + pelvis + shoulders + neck mesh with pregnant morph target.
 */
function buildTorsoSkinGeo(
  p: BodyProportions,
  lod: CharacterLodLevel
): THREE.BufferGeometry {
  const rad = lod === 0 ? 34 : lod === 1 ? 20 : 12;
  const rings: LoftRing[] = [
    // Tucked safely inside pants waistband (completely enclosed by pants pelvis saddle, zero crotch poke-through)
    {
      y: -0.025,
      cx: 0,
      cz: 0.0,
      rx: p.waistRx * 0.84,
      rz: p.waistRz * 0.8,
      bones: [BONE_IDX.HIPS, BONE_IDX.SPINE, 0, 0],
      weights: [0.75, 0.25, 0, 0],
    },
    {
      y: 0.015,
      cx: 0,
      cz: 0.004,
      rx: p.waistRx * 0.94,
      rz: p.waistRz * 0.92,
      bones: [BONE_IDX.HIPS, BONE_IDX.SPINE, 0, 0],
      weights: [0.55, 0.45, 0, 0],
    },
    // Lower abdomen / iliac waist
    {
      y: 0.06,
      cx: 0,
      cz: 0.008,
      rx: p.waistRx * 0.99,
      rz: p.waistRz * 0.98,
      bilateralBack: 0.05,
      bones: [BONE_IDX.HIPS, BONE_IDX.SPINE, 0, 0],
      weights: [0.35, 0.65, 0, 0],
    },
    // Umbilicus / natural waist
    {
      y: 0.13,
      cx: 0,
      cz: 0.01,
      rx: p.waistRx * 0.98,
      rz: p.waistRz * 0.98,
      bilateralBack: 0.06,
      bones: [BONE_IDX.SPINE, BONE_IDX.CHEST, 0, 0],
      weights: [0.75, 0.25, 0, 0],
    },
    // Sub-ribcage transition
    {
      y: 0.21,
      cx: 0,
      cz: 0.01,
      rx: (p.waistRx * 0.6 + p.chestRx * 0.4) * 0.98,
      rz: (p.waistRz * 0.5 + p.chestRz * 0.5) * 0.98,
      bilateralFront: 0.04,
      bilateralBack: 0.06,
      bones: [BONE_IDX.SPINE, BONE_IDX.CHEST, 0, 0],
      weights: [0.42, 0.58, 0, 0],
    },
    // Lower chest / pectoral / bust peak
    {
      y: 0.295,
      cx: 0,
      cz: 0.013,
      rx: p.chestRx * 0.96,
      rz: p.chestRz * 0.96,
      square: p.category === 'man' ? 0.18 : 0.08,
      bilateralFront: p.bustBoost * 4.0,
      bilateralBack: 0.08,
      bones: [BONE_IDX.SPINE, BONE_IDX.CHEST, 0, 0],
      weights: [0.15, 0.85, 0, 0],
    },
    // Upper ribcage / axillary line
    {
      y: 0.38,
      cx: 0,
      cz: 0.007,
      rx: p.chestRx * 0.99,
      rz: p.chestRz * 0.92,
      square: 0.16,
      bilateralFront: p.bustBoost * 2.2,
      bilateralBack: 0.08,
      bones: [BONE_IDX.CHEST, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    // Acromion shoulder slope
    {
      y: 0.435,
      cx: 0,
      cz: -0.002,
      rx: p.shoulderHalfX * 0.81,
      rz: 0.079,
      square: 0.12,
      bones: [BONE_IDX.CHEST, BONE_IDX.NECK, 0, 0],
      weights: [0.88, 0.12, 0, 0],
    },
    // Trapezius slope toward neck base
    {
      y: 0.478,
      cx: 0,
      cz: -0.004,
      rx: p.shoulderHalfX * 0.5,
      rz: 0.074,
      bones: [BONE_IDX.CHEST, BONE_IDX.NECK, 0, 0],
      weights: [0.65, 0.35, 0, 0],
    },
    // Base of neck (sternocleidomastoid collar)
    {
      y: 0.512,
      cx: 0,
      cz: -0.003,
      rx: 0.06 * p.neckScale,
      rz: 0.06 * p.neckScale,
      bones: [BONE_IDX.CHEST, BONE_IDX.NECK, 0, 0],
      weights: [0.24, 0.76, 0, 0],
    },
    // Mid neck
    {
      y: 0.532,
      cx: 0,
      cz: 0.001,
      rx: 0.055 * p.neckScale,
      rz: 0.056 * p.neckScale,
      bones: [BONE_IDX.NECK, BONE_IDX.HEAD, 0, 0],
      weights: [0.72, 0.28, 0, 0],
    },
    // Upper neck entering submental jaw & skull base
    {
      y: 0.552,
      cx: 0,
      cz: 0.003,
      rx: 0.054 * p.neckScale,
      rz: 0.055 * p.neckScale,
      bones: [BONE_IDX.NECK, BONE_IDX.HEAD, 0, 0],
      weights: [0.4, 0.6, 0, 0],
    },
    // Internal cranial neck anchor (prevents any gap on extreme head nod/tilt)
    {
      y: 0.585,
      cx: 0,
      cz: 0.004,
      rx: 0.05 * p.neckScale,
      rz: 0.051 * p.neckScale,
      bones: [BONE_IDX.HEAD, BONE_IDX.NECK, 0, 0],
      weights: [0.85, 0.15, 0, 0],
    },
  ];

  // Pregnant belly morph target (smooth convex obstetric projection along anterior abdomen)
  const pregMorph = (x: number, y: number, z: number): [number, number, number] => {
    if (z <= 0 || y < -0.03 || y > 0.29) return [x, y, z];
    const dy = (y - 0.115) / 0.15;
    const dx = x / 0.16;
    const d = Math.hypot(dx, dy);
    if (d >= 1) return [x, y, z];
    const bulge = Math.pow(Math.cos((d * Math.PI) / 2), 1.35);
    return [x * (1 + bulge * 0.1), y, z + bulge * 0.118];
  };

  return buildLoftedPart(rings, rad, true, false, pregMorph);
}

/**
 * Builds sculpted skinned anatomical arm + short/long sleeves + wrist + palm + 5 sculpted fingers (side: +1 left/+X, -1 right/-X).
 */
function buildArmWithHandGeo(
  p: BodyProportions,
  side: 1 | -1,
  lod: CharacterLodLevel
): {
  upperSkinGeo: THREE.BufferGeometry;
  shortSleeveGeo: THREE.BufferGeometry;
  longUpperSleeveGeo: THREE.BufferGeometry;
  lowerSkinGeo: THREE.BufferGeometry;
  lowerSleeveGeo: THREE.BufferGeometry;
  handGeo: THREE.BufferGeometry;
} {
  const bClav = side === 1 ? BONE_IDX.L_CLAVICLE : BONE_IDX.R_CLAVICLE;
  const bUpper = side === 1 ? BONE_IDX.L_UPPER_ARM : BONE_IDX.R_UPPER_ARM;
  const bFore = side === 1 ? BONE_IDX.L_FOREARM : BONE_IDX.R_FOREARM;
  const bHand = side === 1 ? BONE_IDX.L_HAND : BONE_IDX.R_HAND;

  const sx = side * p.shoulderHalfX;
  const sy = 0.43; // Shoulder joint Y in root space
  const sc = p.armScale;
  const radLimb = lod === 0 ? 20 : lod === 1 ? 14 : 10;

  const makeFullUpperArmRings = (boost: number): LoftRing[] => [
    {
      y: sy - 0.282,
      cx: sx,
      cz: 0.001,
      rx: 0.041 * sc + boost,
      rz: 0.04 * sc + boost,
      bones: [bUpper, bFore, 0, 0],
      weights: [0.55, 0.45, 0, 0],
    },
    {
      y: sy - 0.21,
      cx: sx,
      cz: 0.002,
      rx: 0.045 * sc + boost,
      rz: 0.046 * sc + boost,
      bones: [bUpper, bFore, 0, 0],
      weights: [0.85, 0.15, 0, 0],
    },
    {
      y: sy - 0.135,
      cx: sx,
      cz: 0.004,
      rx: 0.049 * sc + boost,
      rz: 0.052 * sc + boost,
      frontPush: 0.004 * sc,
      bones: [bUpper, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: sy - 0.06,
      cx: sx - side * 0.003,
      cz: 0.002,
      rx: 0.052 * sc + boost,
      rz: 0.054 * sc + boost,
      bones: [bUpper, bClav, 0, 0],
      weights: [0.82, 0.18, 0, 0],
    },
    {
      // Rounded deltoid cap curving smoothly inward under trapezius slope
      y: sy - 0.004,
      cx: sx - side * 0.016,
      cz: -0.001,
      rx: 0.05 * sc + boost,
      rz: 0.052 * sc + boost,
      bones: [bUpper, bClav, 0, 0],
      weights: [0.55, 0.45, 0, 0],
    },
    {
      y: sy + 0.025,
      cx: sx - side * 0.05,
      cz: -0.003,
      rx: 0.038 * sc + boost,
      rz: 0.041 * sc + boost,
      bones: [bClav, bUpper, 0, 0],
      weights: [0.85, 0.15, 0, 0],
    },
  ];

  // Short sleeve rings strictly follow and wrap outside the upper-arm bicep silhouette with zero inward pinch
  const makeShortSleeveRings = (boost: number, cuffFlare: number): LoftRing[] => [
    {
      y: sy - 0.175,
      cx: sx,
      cz: 0.003,
      rx: (0.048 + cuffFlare) * sc + boost,
      rz: (0.05 + cuffFlare) * sc + boost,
      frontPush: 0.0035 * sc,
      bones: [bUpper, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: sy - 0.135,
      cx: sx,
      cz: 0.004,
      rx: 0.05 * sc + boost,
      rz: 0.053 * sc + boost,
      frontPush: 0.0045 * sc,
      bones: [bUpper, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: sy - 0.06,
      cx: sx - side * 0.003,
      cz: 0.002,
      rx: 0.053 * sc + boost,
      rz: 0.055 * sc + boost,
      bones: [bUpper, bClav, 0, 0],
      weights: [0.82, 0.18, 0, 0],
    },
    {
      y: sy - 0.004,
      cx: sx - side * 0.016,
      cz: -0.001,
      rx: 0.051 * sc + boost,
      rz: 0.053 * sc + boost,
      bones: [bUpper, bClav, 0, 0],
      weights: [0.55, 0.45, 0, 0],
    },
    {
      y: sy + 0.026,
      cx: sx - side * 0.05,
      cz: -0.003,
      rx: 0.04 * sc + boost,
      rz: 0.043 * sc + boost,
      bones: [bClav, bUpper, 0, 0],
      weights: [0.85, 0.15, 0, 0],
    },
  ];

  const upperSkinGeo = buildLoftedPart(makeFullUpperArmRings(0.0), radLimb, false, true);
  const shortSleeveGeo = buildLoftedPart(
    makeShortSleeveRings(0.0105, 0.0035),
    radLimb,
    false,
    true
  );
  const longUpperSleeveGeo = buildLoftedPart(
    makeFullUpperArmRings(0.0105),
    radLimb,
    true,
    true
  );

  // 2. Forearm (Elbow -> brachioradialis muscle swell -> slim wrist)
  const ey = sy - 0.275;
  const buildForearm = (radiusBoost: number) =>
    buildLoftedPart(
      [
        {
          y: ey - 0.25,
          cx: sx,
          cz: 0.005,
          rx: (0.028 + radiusBoost) * sc,
          rz: (0.024 + radiusBoost) * sc,
          bones: [bFore, bHand, 0, 0],
          weights: [0.78, 0.22, 0, 0],
        },
        {
          y: ey - 0.19,
          cx: sx,
          cz: 0.004,
          rx: (0.032 + radiusBoost) * sc,
          rz: (0.029 + radiusBoost) * sc,
          bones: [bFore, 0, 0, 0],
          weights: [1, 0, 0, 0],
        },
        {
          y: ey - 0.095,
          cx: sx,
          cz: 0.004,
          rx: (0.04 + radiusBoost) * sc,
          rz: (0.038 + radiusBoost) * sc,
          bones: [bFore, 0, 0, 0],
          weights: [1, 0, 0, 0],
        },
        {
          y: ey - 0.02,
          cx: sx,
          cz: 0.002,
          rx: (0.041 + radiusBoost) * sc,
          rz: (0.04 + radiusBoost) * sc,
          bones: [bFore, bUpper, 0, 0],
          weights: [0.75, 0.25, 0, 0],
        },
        {
          y: ey + 0.022,
          cx: sx,
          cz: 0.0,
          rx: (0.0415 + radiusBoost) * sc,
          rz: (0.0405 + radiusBoost) * sc,
          bones: [bFore, bUpper, 0, 0],
          weights: [0.42, 0.58, 0, 0],
        },
      ],
      radLimb,
      true,
      true
    );

  const lowerSkinGeo = buildForearm(0.0);
  const lowerSleeveGeo = buildForearm(0.0095);

  // 3. Sculpted Anatomical Hand (Palm + Opposed Thumb + 4 Tapered Fingers)
  const wy = ey - 0.25; // Wrist Y (~ -0.095 in root space)
  const handParts: THREE.BufferGeometry[] = [];
  const radHand = lod === 0 ? 16 : lod === 1 ? 10 : 8;

  // Anatomical sculpted palm (medial-lateral thickness along X, dorsal-palmar along Z)
  const palmRings: LoftRing[] = [
    {
      y: wy - 0.082,
      cx: sx - side * 0.004,
      cz: 0.006,
      rx: 0.0165 * sc,
      rz: 0.036 * sc,
      square: 0.28,
      bones: [bHand, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: wy - 0.054,
      cx: sx - side * 0.003,
      cz: 0.008,
      rx: 0.018 * sc,
      rz: 0.038 * sc,
      square: 0.26,
      bones: [bHand, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: wy - 0.025,
      cx: sx - side * 0.001,
      cz: 0.01,
      rx: 0.0195 * sc,
      rz: 0.034 * sc,
      frontPush: 0.006 * sc, // Thenar pad projection toward thumb
      bones: [bHand, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: wy + 0.004,
      cx: sx,
      cz: 0.005,
      rx: 0.025 * sc,
      rz: 0.024 * sc,
      bones: [bHand, bFore, 0, 0],
      weights: [0.75, 0.25, 0, 0],
    },
  ];
  handParts.push(buildLoftedPart(palmRings, radHand, true, true));

  const radFinger = lod === 0 ? 10 : 7;
  if (lod <= 1) {
    // Sculpted Opposed Thumb (3 tapered phalanx segments with gentle flexion forward & inward)
    const thumbRings: LoftRing[] = [
      {
        y: wy - 0.068,
        cx: sx - side * 0.015,
        cz: 0.048,
        rx: 0.0065 * sc,
        rz: 0.007 * sc,
        bones: [bHand, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
      {
        y: wy - 0.052,
        cx: sx - side * 0.014,
        cz: 0.043,
        rx: 0.008 * sc,
        rz: 0.0086 * sc,
        bones: [bHand, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
      {
        y: wy - 0.034,
        cx: sx - side * 0.011,
        cz: 0.035,
        rx: 0.009 * sc,
        rz: 0.0096 * sc,
        bones: [bHand, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
      {
        y: wy - 0.018,
        cx: sx - side * 0.006,
        cz: 0.025,
        rx: 0.0105 * sc,
        rz: 0.012 * sc,
        bones: [bHand, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
    ];
    handParts.push(buildLoftedPart(thumbRings, radFinger, true, true));

    // 4 Separate Sculpted Anatomical Fingers (Index, Middle, Ring, Pinky) with natural knuckle curl
    const fingerSpecs = [
      {fz: 0.027, len: 0.066, rad: 0.0086, curl: 0.014},  // Index
      {fz: 0.009, len: 0.074, rad: 0.009, curl: 0.017},   // Middle
      {fz: -0.009, len: 0.068, rad: 0.0085, curl: 0.019}, // Ring
      {fz: -0.026, len: 0.054, rad: 0.0074, curl: 0.021}, // Pinky
    ];
    fingerSpecs.forEach((f) => {
      const baseR = f.rad * sc;
      const fRings: LoftRing[] = [
        {
          y: wy - 0.08 - f.len,
          cx: sx - side * f.curl,
          cz: f.fz * sc,
          rx: baseR * 0.72,
          rz: baseR * 0.74,
          bones: [bHand, 0, 0, 0],
          weights: [1, 0, 0, 0],
        },
        {
          y: wy - 0.08 - f.len * 0.68,
          cx: sx - side * (f.curl * 0.58),
          cz: f.fz * sc,
          rx: baseR * 0.88,
          rz: baseR * 0.9,
          bones: [bHand, 0, 0, 0],
          weights: [1, 0, 0, 0],
        },
        {
          y: wy - 0.08 - f.len * 0.34,
          cx: sx - side * (f.curl * 0.24),
          cz: f.fz * sc,
          rx: baseR * 0.96,
          rz: baseR * 0.98,
          bones: [bHand, 0, 0, 0],
          weights: [1, 0, 0, 0],
        },
        {
          y: wy - 0.076,
          cx: sx - side * 0.003,
          cz: f.fz * sc,
          rx: baseR * 1.05,
          rz: baseR * 1.05,
          bones: [bHand, 0, 0, 0],
          weights: [1, 0, 0, 0],
        },
      ];
      handParts.push(buildLoftedPart(fRings, radFinger, true, true));
    });
  } else {
    // LOD 2 streamlined sculpted hand + thumb
    const simpleFingers: LoftRing[] = [
      {
        y: wy - 0.148,
        cx: sx - side * 0.014,
        cz: 0.004,
        rx: 0.011 * sc,
        rz: 0.026 * sc,
        bones: [bHand, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
      {
        y: wy - 0.08,
        cx: sx - side * 0.002,
        cz: 0.006,
        rx: 0.015 * sc,
        rz: 0.035 * sc,
        bones: [bHand, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
    ];
    handParts.push(buildLoftedPart(simpleFingers, 8, true, true));
  }

  return {
    upperSkinGeo,
    shortSleeveGeo,
    longUpperSleeveGeo,
    lowerSkinGeo,
    lowerSleeveGeo,
    handGeo: mergeSkinnedGeometries(handParts),
  };
}

/**
 * Builds sculpted skinned trouser leg + anatomical ankle + sculpted ergonomic shoe (side: +1 left, -1 right).
 */
function buildLegAndShoeGeo(
  p: BodyProportions,
  side: 1 | -1,
  lod: CharacterLodLevel
): {
  legPantsGeo: THREE.BufferGeometry;
  shoeGeo: THREE.BufferGeometry;
} {
  const bHip = BONE_IDX.HIPS;
  const bThigh = side === 1 ? BONE_IDX.L_THIGH : BONE_IDX.R_THIGH;
  const bShin = side === 1 ? BONE_IDX.L_SHIN : BONE_IDX.R_SHIN;
  const bFoot = side === 1 ? BONE_IDX.L_FOOT : BONE_IDX.R_FOOT;

  const hx = side * p.hipJointX;
  const hy = -0.11;
  const ky = -0.54;
  const ay = -0.955;
  const ls = p.legScale;
  const radLeg = lod === 0 ? 22 : lod === 1 ? 14 : 10;

  // Continuous tailored trouser leg from pelvis hip socket through thigh, knee crease folds, calf & ankle cuff
  const legRings: LoftRing[] = [
    {
      y: ay + 0.01,
      cx: hx,
      cz: -0.002,
      rx: 0.056 * ls,
      rz: 0.058 * ls,
      bones: [bShin, bFoot, 0, 0],
      weights: [0.85, 0.15, 0, 0],
    },
    {
      y: ay + 0.06,
      cx: hx,
      cz: -0.003,
      rx: 0.055 * ls,
      rz: 0.057 * ls,
      foldAmp: lod === 0 ? 0.03 : 0.015,
      foldFreq: 4,
      bones: [bShin, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: ky - 0.17, // Gastrocnemius calf swell
      cx: hx,
      cz: -0.008,
      rx: 0.063 * ls,
      rz: 0.069 * ls,
      bones: [bShin, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: ky - 0.035,
      cx: hx,
      cz: 0.003,
      rx: 0.064 * ls,
      rz: 0.068 * ls,
      foldAmp: lod === 0 ? 0.022 : 0,
      foldFreq: 3,
      bones: [bShin, bThigh, 0, 0],
      weights: [0.68, 0.32, 0, 0],
    },
    {
      y: ky + 0.035, // Knee patella
      cx: hx,
      cz: 0.005,
      rx: 0.066 * ls,
      rz: 0.071 * ls,
      bones: [bThigh, bShin, 0, 0],
      weights: [0.68, 0.32, 0, 0],
    },
    {
      y: hy - 0.24, // Mid thigh (quadriceps curve)
      cx: hx,
      cz: 0.004,
      rx: 0.078 * ls,
      rz: 0.084 * ls,
      frontPush: 0.006 * ls,
      bones: [bThigh, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: hy - 0.085, // Upper thigh
      cx: hx * 0.95,
      cz: 0.001,
      rx: 0.089 * ls,
      rz: 0.092 * ls,
      bones: [bThigh, bHip, 0, 0],
      weights: [0.8, 0.2, 0, 0],
    },
    {
      y: hy + 0.045, // Smooth hip socket merge inside pelvis saddle
      cx: hx * 0.84,
      cz: -0.002,
      rx: 0.094 * ls,
      rz: 0.094 * ls,
      bones: [bHip, bThigh, 0, 0],
      weights: [0.78, 0.22, 0, 0],
    },
  ];
  const legPantsGeo = buildLoftedPart(legRings, radLeg, true, true);

  // Ergonomic Anatomical Shoe (lofted along the foot's Z-axis from heel -0.042 to rounded toe box +0.165!)
  // Bottom outsole sits flush at y = -1.004!
  const radShoe = lod === 0 ? 20 : lod === 1 ? 14 : 10;
  const shoeSlices = [
    {z: -0.042, yMid: -0.976, rx: 0.034, ry: 0.028}, // Heel back
    {z: -0.015, yMid: -0.972, rx: 0.044, ry: 0.032}, // Heel cup
    {z: 0.022, yMid: -0.968, rx: 0.045, ry: 0.036},  // Ankle collar / tongue
    {z: 0.068, yMid: -0.974, rx: 0.048, ry: 0.03},   // Instep / laces
    {z: 0.115, yMid: -0.982, rx: 0.049, ry: 0.022},  // Ball of foot
    {z: 0.148, yMid: -0.987, rx: 0.043, ry: 0.017},  // Toe taper
    {z: 0.166, yMid: -0.991, rx: 0.028, ry: 0.013},  // Rounded toe tip
  ];

  const shoePos: number[] = [];
  const shoeUv: number[] = [];
  const shoeIdx: number[] = [];
  const shoeSIdx: number[] = [];
  const shoeSWgt: number[] = [];

  for (let i = 0; i < shoeSlices.length; i++) {
    const sl = shoeSlices[i];
    const uHoriz = i / (shoeSlices.length - 1);
    for (let s = 0; s <= radShoe; s++) {
      const ang = (s / radShoe) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      // Flatten the bottom sole at y = -1.004!
      const rawY = sl.yMid + sinA * sl.ry;
      const clampedY = Math.max(-1.004, rawY);
      // Slight lateral asymmetry (big toe side slightly fuller)
      const asym = cosA * side < 0 ? 1.04 : 0.96;
      const x = hx + cosA * sl.rx * ls * asym;
      const z = sl.z * ls;
      // Map v so outsole band is v in [0..0.24] and upper shoe is [0.25..1.0]
      const heightFrac = Math.min(1, Math.max(0, (clampedY - -1.004) / 0.068));
      shoePos.push(x, clampedY, z);
      shoeUv.push(uHoriz, heightFrac);
      shoeSIdx.push(bFoot, bShin, 0, 0);
      shoeSWgt.push(i < 2 ? 0.85 : 1.0, i < 2 ? 0.15 : 0.0, 0, 0);
    }
  }
  const shoeStride = radShoe + 1;
  for (let i = 0; i < shoeSlices.length - 1; i++) {
    for (let s = 0; s < radShoe; s++) {
      const a = i * shoeStride + s;
      const b = a + 1;
      const c = (i + 1) * shoeStride + s;
      const d = c + 1;
      shoeIdx.push(a, d, c, a, b, d);
    }
  }
  // Cap heel and toe tip
  const addCap = (sliceIdx: number, zVal: number, yVal: number, flip: boolean) => {
    const cIdx = shoePos.length / 3;
    shoePos.push(hx, yVal, zVal * ls);
    shoeUv.push(sliceIdx === 0 ? 0 : 1, 0.3);
    shoeSIdx.push(bFoot, 0, 0, 0);
    shoeSWgt.push(1, 0, 0, 0);
    const base = sliceIdx * shoeStride;
    for (let s = 0; s < radShoe; s++) {
      if (flip) shoeIdx.push(cIdx, base + s, base + s + 1);
      else shoeIdx.push(cIdx, base + s + 1, base + s);
    }
  };
  addCap(0, -0.044, -0.976, false);
  addCap(shoeSlices.length - 1, 0.168, -0.992, true);

  const shoeGeo = finalizeGeometry(shoePos, shoeUv, shoeIdx, shoeSIdx, shoeSWgt);
  return {legPantsGeo, shoeGeo};
}

interface HeadEvalResult {
  x: number;
  y: number;
  z: number;
  sinT: number;
  cosT: number;
  theta: number;
  ax: number;
  fy: number;
  neckWeight: number;
  nx: number;
  ny: number;
  nz: number;
}

const gauss2D = (dx: number, dy: number, sx: number, sy: number) =>
  Math.exp(-((dx * dx) / (2 * sx * sx) + (dy * dy) / (2 * sy * sy)));

/**
 * Shared exact anatomical head surface evaluator so head skin, facial hair, scalp hair,
 * and hijabs align millimeter-for-millimeter with zero gaps or floating edges.
 */
function evalHeadSurface(
  p: BodyProportions,
  uNorm: number,
  vNorm: number
): HeadEvalResult {
  const headCenterY = 0.652;
  const headCenterZ = 0.008;

  const phi = THREE.MathUtils.lerp(Math.PI * 0.91, Math.PI * 0.04, vNorm);
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);

  const theta = (uNorm - 0.5) * Math.PI * 2; // 0 at front (+Z), +-PI at back (-Z)
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  let rx = 0.094;
  const ry = 0.118;
  let rz = 0.104;

  const upperSkull = THREE.MathUtils.smoothstep(vNorm, 0.35, 0.72);
  const lowerJawTaper =
    1 - THREE.MathUtils.smoothstep(vNorm, 0.48, 0.05) * (1 - 0.74 * p.jawWidth);
  rx *= (0.86 + upperSkull * 0.14) * lowerJawTaper;

  if (cosT < 0) {
    rz *= 1.0 + -cosT * 0.06 * THREE.MathUtils.smoothstep(vNorm, 0.2, 0.65);
  }

  let x = sinPhi * sinT * rx;
  let y = headCenterY + cosPhi * ry;
  let z = headCenterZ + sinPhi * cosT * rz;

  const ax = Math.abs(theta);
  const fy = vNorm;

  if (cosT > 0) {
    // 1. Forehead flattening & supraorbital brow ridge
    const browPeak = gauss2D(ax, fy - 0.625, 0.46, 0.055);
    z += browPeak * 0.0095 * p.browStrength;

    // 2. Recessed Orbital Eye Sockets + Sculpted Upper & Lower Eyelid Margins
    const eyeLeftRight = gauss2D(ax - 0.34, fy - 0.545, 0.175, 0.052);
    const upperLidFold = gauss2D(ax - 0.34, fy - 0.57, 0.145, 0.015);
    const lowerLidRim = gauss2D(ax - 0.34, fy - 0.517, 0.14, 0.015);
    z -= eyeLeftRight * 0.0145;
    z += upperLidFold * 0.0048 + lowerLidRim * 0.0034;

    // 3. Zygomatic Cheekbones
    const malar = gauss2D(ax - 0.48, fy - 0.445, 0.22, 0.065);
    z += malar * 0.0085 * p.cheekboneStrength;
    x += Math.sign(sinT) * malar * 0.0045 * p.cheekboneStrength;

    // 4. Sculpted Continuous Nose
    const noseBridge = gauss2D(ax, fy - 0.505, 0.095, 0.075);
    const noseTip = gauss2D(ax, fy - 0.415, 0.092 * p.noseWidth, 0.036);
    const noseWing = gauss2D(ax - 0.125 * p.noseWidth, fy - 0.402, 0.065, 0.026);
    const nostrilDimple = gauss2D(ax - 0.078 * p.noseWidth, fy - 0.386, 0.035, 0.014);
    z +=
      noseBridge * 0.017 +
      noseTip * 0.0265 +
      noseWing * 0.008 -
      nostrilDimple * 0.004;
    y -= noseTip * 0.004;

    // 5. Philtrum & Sculpted Two-Part Lips
    const philtrum = gauss2D(ax, fy - 0.352, 0.04, 0.022);
    z -= philtrum * 0.0028;

    const upperLip = gauss2D(ax, fy - 0.322, 0.165, 0.017);
    const mouthPart = gauss2D(ax, fy - 0.298, 0.155, 0.009);
    const lowerLip = gauss2D(ax, fy - 0.274, 0.145, 0.019);
    z +=
      (upperLip * 0.0085 + lowerLip * 0.0095) * p.lipFullness -
      mouthPart * 0.0055;

    // 6. Mentolabial cleft, Chin & Jawline
    const chinCleft = gauss2D(ax, fy - 0.235, 0.14, 0.018);
    const chin = gauss2D(ax, fy - 0.175, 0.2, 0.048);
    const jawCorner = gauss2D(ax - 0.68, fy - 0.24, 0.19, 0.065);
    z -= chinCleft * 0.004;
    z += chin * 0.0115;
    y -= chin * 0.008;
    x += Math.sign(sinT) * jawCorner * 0.006 * p.jawWidth;
  }

  // 7. Integrated Sculpted Ears (smoothly rounded, never sharp triangles)
  const earDist = gauss2D(ax - 1.56, fy - 0.455, 0.175, 0.082);
  if (earDist > 0.04) {
    const earHollow = gauss2D(ax - 1.5, fy - 0.455, 0.08, 0.045);
    const earProj = earDist * 0.0125 - earHollow * 0.0045;
    x += Math.sign(sinT) * earProj;
    z -= earDist * 0.003;
  }

  // 8. Seamless Submental Throat-to-Neck Junction (vNorm < 0.16 descends smoothly into neck y=0.495)
  const throatBlend =
    vNorm < 0.16 ? THREE.MathUtils.smoothstep(0.16 - vNorm, 0, 0.16) : 0;
  if (throatBlend > 0) {
    const neckX = sinT * (0.054 * p.neckScale);
    const neckZ = 0.002 + cosT * (0.055 * p.neckScale);
    x = THREE.MathUtils.lerp(x, neckX, throatBlend);
    y = THREE.MathUtils.lerp(y, 0.495, throatBlend);
    z = THREE.MathUtils.lerp(z, neckZ, throatBlend);
  }
  const neckWeight = throatBlend * 0.85;

  // Approximate unit outward normal for uniform shell offsets
  const dxC = x;
  const dyC = throatBlend > 0.2 ? 0 : y - headCenterY;
  const dzC = z - headCenterZ;
  const nLen = Math.hypot(dxC, dyC, dzC) || 1;

  return {
    x,
    y,
    z,
    sinT,
    cosT,
    theta,
    ax,
    fy,
    neckWeight,
    nx: dxC / nLen,
    ny: dyC / nLen,
    nz: dzC / nLen,
  };
}

/**
 * Builds sculpted anatomical human head + mouthOpen morph target for realistic lip-sync.
 */
function buildSculptedHeadGeo(
  p: BodyProportions,
  lod: CharacterLodLevel
): THREE.BufferGeometry {
  const segU = lod === 0 ? 48 : lod === 1 ? 30 : 18;
  const segV = lod === 0 ? 36 : lod === 1 ? 22 : 14;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const mouthMorph: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const vNorm = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const ev = evalHeadSurface(p, uNorm, vNorm);
      positions.push(ev.x, ev.y, ev.z);
      uvs.push(uNorm, vNorm);
      skinIndices.push(BONE_IDX.HEAD, BONE_IDX.NECK, 0, 0);
      skinWeights.push(1 - ev.neckWeight, ev.neckWeight, 0, 0);

      let my = ev.y;
      let mz = ev.z;
      if (ev.cosT > 0.2 && ev.fy > 0.16) {
        const lowerJawZone =
          gauss2D(ev.ax, ev.fy - 0.22, 0.26, 0.085) *
          THREE.MathUtils.smoothstep(0.31 - ev.fy, 0, 0.05);
        const upperLipLift = gauss2D(ev.ax, ev.fy - 0.324, 0.14, 0.016);
        my -= lowerJawZone * 0.014;
        mz -= lowerJawZone * 0.003;
        my += upperLipLift * 0.0025;
      }
      mouthMorph.push(ev.x, my, mz);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  return finalizeGeometry(positions, uvs, indices, skinIndices, skinWeights, [
    mouthMorph,
  ]);
}

/**
 * Builds tailored 3D upper garment (sloped trapezius shoulders + integrated collar neckline + tucked/standard/tunic/rolled-up variants).
 */
function buildUpperGarmentGeo(
  p: BodyProportions,
  variant: 'standard' | 'tucked' | 'tunic' | 'rolled_up',
  lod: CharacterLodLevel
): THREE.BufferGeometry {
  const rad = lod === 0 ? 34 : lod === 1 ? 20 : 12;
  const pad = 0.014;

  const pregMorph = (x: number, y: number, z: number): [number, number, number] => {
    if (z <= 0 || y < -0.06 || y > 0.29) return [x, y, z];
    const dy = (y - 0.115) / 0.16;
    const dx = x / 0.17;
    const d = Math.hypot(dx, dy);
    if (d >= 1) return [x, y, z];
    const bulge = Math.pow(Math.cos((d * Math.PI) / 2), 1.3);
    return [x * (1 + bulge * 0.11), y, z + bulge * 0.126];
  };

  if (variant === 'rolled_up') {
    const rings: LoftRing[] = [
      {
        y: 0.232,
        cx: 0,
        cz: 0.01,
        rx: p.waistRx * 0.55 + p.chestRx * 0.45 + 0.02,
        rz: p.waistRz * 0.5 + p.chestRz * 0.5 + 0.022,
        foldAmp: 0.032,
        foldFreq: 7,
        bones: [BONE_IDX.SPINE, BONE_IDX.CHEST, 0, 0],
        weights: [0.35, 0.65, 0, 0],
      },
      {
        y: 0.268,
        cx: 0,
        cz: 0.013,
        rx: p.chestRx + 0.018,
        rz: p.chestRz + 0.019,
        foldAmp: 0.024,
        foldFreq: 6,
        bones: [BONE_IDX.CHEST, BONE_IDX.SPINE, 0, 0],
        weights: [0.8, 0.2, 0, 0],
      },
      {
        y: 0.34,
        cx: 0,
        cz: 0.012,
        rx: p.chestRx + pad,
        rz: p.chestRz + pad,
        bilateralFront: p.bustBoost * 4.2,
        bilateralBack: 0.09,
        bones: [BONE_IDX.CHEST, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
      {
        y: 0.415,
        cx: 0,
        cz: 0.004,
        rx: p.chestRx * 1.02 + pad,
        rz: p.chestRz * 0.94 + pad,
        square: 0.18,
        bilateralBack: 0.09,
        bones: [BONE_IDX.CHEST, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
      {
        y: 0.448,
        cx: 0,
        cz: -0.002,
        rx: p.shoulderHalfX * 0.87,
        rz: 0.091,
        bones: [BONE_IDX.CHEST, BONE_IDX.NECK, 0, 0],
        weights: [0.88, 0.12, 0, 0],
      },
      {
        y: 0.486,
        cx: 0,
        cz: -0.004,
        rx: p.shoulderHalfX * 0.54,
        rz: 0.082,
        bones: [BONE_IDX.CHEST, BONE_IDX.NECK, 0, 0],
        weights: [0.65, 0.35, 0, 0],
      },
      {
        y: 0.518,
        cx: 0,
        cz: -0.003,
        rx: 0.068 * p.neckScale,
        rz: 0.066 * p.neckScale,
        bones: [BONE_IDX.CHEST, BONE_IDX.NECK, 0, 0],
        weights: [0.3, 0.7, 0, 0],
      },
    ];
    return buildLoftedPart(rings, rad, true, false);
  }

  const rings: LoftRing[] = [];
  if (variant === 'tunic') {
    rings.push(
      {
        y: -0.21,
        cx: 0,
        cz: 0.0,
        rx: p.hipRx + 0.052,
        rz: p.hipRz + 0.042,
        foldAmp: lod === 0 ? 0.036 : 0.02,
        foldFreq: 8,
        bones: [BONE_IDX.HIPS, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
      {
        y: -0.105,
        cx: 0,
        cz: 0.0,
        rx: p.hipRx + 0.032,
        rz: p.hipRz + 0.028,
        foldAmp: lod === 0 ? 0.026 : 0.015,
        foldFreq: 7,
        bones: [BONE_IDX.HIPS, 0, 0, 0],
        weights: [1, 0, 0, 0],
      }
    );
  }

  if (variant !== 'tucked') {
    rings.push({
      y: variant === 'tunic' ? -0.01 : -0.068,
      cx: 0,
      cz: 0.002,
      rx: p.hipRx + pad * 1.45,
      rz: p.hipRz + pad * 1.45,
      bilateralBack: 0.17,
      foldAmp: lod === 0 ? 0.012 : 0.006,
      foldFreq: 6,
      bones: [BONE_IDX.HIPS, BONE_IDX.SPINE, 0, 0],
      weights: [0.78, 0.22, 0, 0],
    });
  }

  rings.push(
    {
      y: variant === 'tucked' ? 0.022 : 0.06,
      cx: 0,
      cz: 0.008,
      rx: p.waistRx + (variant === 'tucked' ? 0.0095 : pad * 1.25),
      rz: p.waistRz + (variant === 'tucked' ? 0.0095 : pad * 1.25),
      bilateralBack: 0.08,
      foldAmp: lod === 0 && variant !== 'tucked' ? 0.012 : 0.005,
      foldFreq: 6,
      bones: [BONE_IDX.HIPS, BONE_IDX.SPINE, 0, 0],
      weights: [0.35, 0.65, 0, 0],
    },
    {
      y: 0.13,
      cx: 0,
      cz: 0.01,
      rx: p.waistRx + pad * 1.12,
      rz: p.waistRz + pad * 1.12,
      bilateralBack: 0.08,
      bones: [BONE_IDX.SPINE, BONE_IDX.CHEST, 0, 0],
      weights: [0.75, 0.25, 0, 0],
    },
    {
      y: 0.21,
      cx: 0,
      cz: 0.01,
      rx: p.waistRx * 0.6 + p.chestRx * 0.4 + pad,
      rz: p.waistRz * 0.5 + p.chestRz * 0.5 + pad,
      bilateralFront: 0.05,
      bilateralBack: 0.08,
      bones: [BONE_IDX.SPINE, BONE_IDX.CHEST, 0, 0],
      weights: [0.42, 0.58, 0, 0],
    },
    {
      y: 0.295,
      cx: 0,
      cz: 0.013,
      rx: p.chestRx + pad,
      rz: p.chestRz + pad,
      square: p.category === 'man' ? 0.2 : 0.09,
      bilateralFront: p.bustBoost * 4.2,
      bilateralBack: 0.09,
      bones: [BONE_IDX.SPINE, BONE_IDX.CHEST, 0, 0],
      weights: [0.15, 0.85, 0, 0],
    },
    {
      y: 0.38,
      cx: 0,
      cz: 0.007,
      rx: p.chestRx * 1.02 + pad,
      rz: p.chestRz * 0.94 + pad,
      square: 0.18,
      bilateralFront: p.bustBoost * 2.4,
      bilateralBack: 0.09,
      bones: [BONE_IDX.CHEST, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    // Sloped acromion shoulder line
    {
      y: 0.44,
      cx: 0,
      cz: -0.002,
      rx: p.shoulderHalfX * 0.87,
      rz: 0.091,
      square: 0.12,
      bones: [BONE_IDX.CHEST, BONE_IDX.NECK, 0, 0],
      weights: [0.88, 0.12, 0, 0],
    },
    // Sloped trapezius slope
    {
      y: 0.484,
      cx: 0,
      cz: -0.004,
      rx: p.shoulderHalfX * 0.54,
      rz: 0.082,
      bones: [BONE_IDX.CHEST, BONE_IDX.NECK, 0, 0],
      weights: [0.65, 0.35, 0, 0],
    },
    // Hugging ribbed collar neckline base
    {
      y: 0.518,
      cx: 0,
      cz: -0.003,
      rx: 0.068 * p.neckScale,
      rz: 0.066 * p.neckScale,
      bones: [BONE_IDX.CHEST, BONE_IDX.NECK, 0, 0],
      weights: [0.3, 0.7, 0, 0],
    }
  );

  return buildLoftedPart(rings, rad, variant === 'standard', false, pregMorph);
}

/**
 * Builds sculpted anatomical trouser pelvis saddle covering hips and crotch completely with zero skin gaps.
 */
function buildPantsPelvisGeo(
  p: BodyProportions,
  lod: CharacterLodLevel
): THREE.BufferGeometry {
  const rad = lod === 0 ? 28 : lod === 1 ? 18 : 12;
  const pad = 0.013;
  const rings: LoftRing[] = [
    {
      y: -0.145,
      cx: 0,
      cz: -0.003,
      rx: p.hipRx * 0.86 + pad,
      rz: p.hipRz * 0.8 + pad,
      bilateralBack: 0.12,
      bones: [BONE_IDX.HIPS, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: -0.075,
      cx: 0,
      cz: -0.004,
      rx: p.hipRx + pad,
      rz: p.hipRz + pad,
      bilateralBack: 0.16,
      bones: [BONE_IDX.HIPS, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: 0.015,
      cx: 0,
      cz: 0.004,
      rx: p.waistRx * 0.3 + p.hipRx * 0.7 + pad,
      rz: p.waistRz * 0.3 + p.hipRz * 0.7 + pad,
      bones: [BONE_IDX.HIPS, BONE_IDX.SPINE, 0, 0],
      weights: [0.85, 0.15, 0, 0],
    },
    {
      y: 0.072,
      cx: 0,
      cz: 0.007,
      rx: p.waistRx + 0.0125,
      rz: p.waistRz + 0.0125,
      bones: [BONE_IDX.HIPS, BONE_IDX.SPINE, 0, 0],
      weights: [0.6, 0.4, 0, 0],
    },
  ];
  const geo = buildLoftedPart(rings, rad, true, true);
  // Sculpt smooth crotch arch on bottom ring & cap center so midline tucks naturally between thighs with full coverage
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const stride = rad + 1;
  for (let s = 0; s < stride; s++) {
    const x = posAttr.getX(s);
    const z = posAttr.getZ(s);
    const latFrac = Math.min(1, Math.abs(x) / Math.max(0.06, p.hipJointX));
    const archUp = (1 - latFrac * latFrac) * 0.024;
    const pinchZ = 0.84 + 0.16 * latFrac;
    posAttr.setY(s, posAttr.getY(s) + archUp);
    posAttr.setZ(s, z * pinchZ);
  }
  // Raise the bottom cap center vertex (placed right after the ring vertices) to match the midline arch
  const bottomCapCenterIdx = rings.length * stride;
  if (bottomCapCenterIdx < posAttr.count) {
    posAttr.setY(bottomCapCenterIdx, posAttr.getY(bottomCapCenterIdx) + 0.024);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds sculpted volumetric hairstyles, hijabs, and facial hair conformed directly to evalHeadSurface().
 */
function buildHairAndFacialAccessories(
  p: BodyProportions,
  lod: CharacterLodLevel
): {
  scalpShort: THREE.BufferGeometry;
  sweptCrown: THREE.BufferGeometry;
  curlyCrown: THREE.BufferGeometry;
  longLayered: THREE.BufferGeometry;
  lowBun: THREE.BufferGeometry;
  pigtails: THREE.BufferGeometry;
  hijabWrap: THREE.BufferGeometry;
  hijabDrape: THREE.BufferGeometry;
  beard: THREE.BufferGeometry;
  mustache: THREE.BufferGeometry;
} {
  const segU = lod === 0 ? 36 : lod === 1 ? 22 : 14;
  const segV = lod === 0 ? 24 : lod === 1 ? 15 : 10;

  const makeHairShell = (
    offsetBase: number,
    minV: number,
    maxV: number,
    ridgeFn: (theta: number, v: number) => number,
    bonePrimary = BONE_IDX.HEAD,
    boneSecondary = BONE_IDX.NECK
  ): THREE.BufferGeometry => {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const sIdx: number[] = [];
    const sWgt: number[] = [];

    for (let iv = 0; iv <= segV; iv++) {
      const vt = iv / segV;
      const v = THREE.MathUtils.lerp(minV, maxV, vt);
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const ev = evalHeadSurface(p, u, v);
        const ax = ev.ax;

        // Organic hairline curving around forehead, temples, & sideburns (NO straight bowl-cut shelf!)
        const strandRipple =
          Math.sin(ev.theta * 18) * 0.012 + Math.cos(ev.theta * 31) * 0.007;
        const sideburnDip = gauss2D(ax - 1.18, 0, 0.24, 1) * 0.17;
        const foreheadArch =
          0.695 -
          THREE.MathUtils.smoothstep(ax, 0.15, 0.95) * 0.055 -
          sideburnDip +
          strandRipple;

        let radialOff = offsetBase + ridgeFn(ev.theta, v);
        if (ev.cosT > -0.25) {
          const edgeBlend = THREE.MathUtils.smoothstep(
            v - (foreheadArch - 0.055),
            0,
            0.095
          );
          radialOff = THREE.MathUtils.lerp(-0.005, radialOff, edgeBlend);
        }
        // Taper nape smoothly into skull skin
        const bottomBlend = THREE.MathUtils.smoothstep(v - minV, 0, 0.08);
        radialOff = THREE.MathUtils.lerp(-0.004, radialOff, bottomBlend);

        pos.push(
          ev.x + ev.nx * radialOff,
          ev.y + ev.ny * radialOff * 0.92,
          ev.z + ev.nz * radialOff
        );
        uv.push(u, vt);
        const nw = v < 0.28 ? 0.35 : 0;
        sIdx.push(bonePrimary, boneSecondary, 0, 0);
        sWgt.push(1 - nw, nw, 0, 0);
      }
    }
    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * stride + iu;
        const b = a + 1;
        const c = (iv + 1) * stride + iu;
        const d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
    return finalizeGeometry(pos, uv, idx, sIdx, sWgt);
  };

  // 1. Short natural tapered scalp hair
  const scalpShort = makeHairShell(0.0075, 0.32, 1.0, (t, v) => {
    const wave = Math.sin(t * 14 + v * 6) * 0.0018;
    const crownLift = Math.max(0, v - 0.72) * 0.015;
    return wave + crownLift;
  });

  // 2. Swept sculpted volume crown + subtle organic side-part/fringe wave (clean clearance over scalpShort)
  const sweptCrown = makeHairShell(0.0145, 0.48, 1.0, (t, v) => {
    const partValley = -Math.exp(-Math.pow((t - 0.42) / 0.24, 2)) * 0.0028;
    const sweptWave =
      Math.sin(t * 7 + v * 12) * 0.0028 + Math.cos(t * 13) * 0.0016;
    const frontQuiff =
      Math.max(0, Math.cos(t)) *
      THREE.MathUtils.smoothstep(v, 0.68, 0.9) *
      0.012;
    return partValley + sweptWave + frontQuiff;
  });

  // 3. Textured natural curly boy/man hair
  const curlyCrown = makeHairShell(0.02, 0.38, 1.0, (t, v) => {
    const c1 = Math.abs(Math.sin(t * 9 + Math.cos(v * 18) * 1.4)) * 0.011;
    const c2 = Math.abs(Math.cos(v * 22 + Math.sin(t * 11) * 1.2)) * 0.009;
    const napeFade = THREE.MathUtils.smoothstep(v, 0.38, 0.55);
    return (c1 + c2) * napeFade;
  });

  // 4. Long flowing layered woman/girl hair draping gracefully down past neck onto shoulders
  const longRings: LoftRing[] = [
    {
      y: 0.445,
      cx: 0,
      cz: -0.088,
      rx: 0.105,
      rz: 0.036,
      foldAmp: 0.06,
      foldFreq: 9,
      bones: [BONE_IDX.CHEST, BONE_IDX.HEAD, 0, 0],
      weights: [0.75, 0.25, 0, 0],
    },
    {
      y: 0.48,
      cx: 0,
      cz: -0.084,
      rx: 0.114,
      rz: 0.045,
      foldAmp: 0.055,
      foldFreq: 8,
      bones: [BONE_IDX.NECK, BONE_IDX.HEAD, 0, 0],
      weights: [0.5, 0.5, 0, 0],
    },
    {
      y: 0.53,
      cx: 0,
      cz: -0.072,
      rx: 0.115,
      rz: 0.058,
      foldAmp: 0.04,
      foldFreq: 7,
      bones: [BONE_IDX.HEAD, BONE_IDX.NECK, 0, 0],
      weights: [0.75, 0.25, 0, 0],
    },
    {
      y: 0.62,
      cx: 0,
      cz: -0.055,
      rx: 0.108,
      rz: 0.068,
      bones: [BONE_IDX.HEAD, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: 0.71,
      cx: 0,
      cz: -0.035,
      rx: 0.082,
      rz: 0.058,
      bones: [BONE_IDX.HEAD, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
  ];
  const longLayered = buildLoftedPart(longRings, lod === 0 ? 24 : 14, true, true);

  // 5. Neat Low Chignon Bun sculpted at nape/occiput
  const bunRings: LoftRing[] = [
    {
      y: 0.555,
      cx: 0,
      cz: -0.128,
      rx: 0.034,
      rz: 0.028,
      bones: [BONE_IDX.HEAD, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: 0.595,
      cx: 0,
      cz: -0.146,
      rx: 0.052,
      rz: 0.04,
      foldAmp: 0.04,
      foldFreq: 8,
      bones: [BONE_IDX.HEAD, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
    {
      y: 0.635,
      cx: 0,
      cz: -0.134,
      rx: 0.042,
      rz: 0.032,
      bones: [BONE_IDX.HEAD, 0, 0, 0],
      weights: [1, 0, 0, 0],
    },
  ];
  const lowBun = buildLoftedPart(bunRings, lod === 0 ? 18 : 12, true, true);

  // 6. Twin sculpted tapered pigtails for girls
  const pigParts: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const pRings: LoftRing[] = [
      {
        y: 0.52,
        cx: side * 0.135,
        cz: -0.025,
        rx: 0.02,
        rz: 0.02,
        bones: [BONE_IDX.HEAD, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
      {
        y: 0.58,
        cx: side * 0.134,
        cz: -0.024,
        rx: 0.03,
        rz: 0.03,
        foldAmp: 0.04,
        foldFreq: 6,
        bones: [BONE_IDX.HEAD, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
      {
        y: 0.645,
        cx: side * 0.124,
        cz: -0.02,
        rx: 0.026,
        rz: 0.026,
        bones: [BONE_IDX.HEAD, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
      {
        y: 0.685,
        cx: side * 0.105,
        cz: -0.015,
        rx: 0.015,
        rz: 0.015,
        bones: [BONE_IDX.HEAD, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
    ];
    pigParts.push(buildLoftedPart(pRings, lod === 0 ? 14 : 10, true, true));
  });
  const pigtails = mergeSkinnedGeometries(pigParts);

  // 7. Draped Layered Hijab conformed tightly around evalHeadSurface
  const hPos: number[] = [];
  const hUv: number[] = [];
  const hIdx: number[] = [];
  const hSIdx: number[] = [];
  const hSWgt: number[] = [];
  for (let iv = 0; iv <= segV; iv++) {
    const vt = iv / segV;
    const v = THREE.MathUtils.lerp(0.08, 1.0, vt);
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const ev = evalHeadSurface(p, u, v);
      const faceD = Math.hypot(ev.ax / 0.74, (v - 0.44) / 0.24);
      let off = 0.014 + Math.sin(ev.theta * 5 + v * 7) * 0.0022;
      if (ev.cosT > 0.1 && faceD < 1.0) {
        const pull = THREE.MathUtils.smoothstep(1.0 - faceD, 0, 0.22);
        off = THREE.MathUtils.lerp(off, -0.014, pull);
      }
      hPos.push(
        ev.x + ev.nx * off,
        ev.y + ev.ny * off * 0.9,
        ev.z + ev.nz * off - (ev.cosT < 0 ? 0.008 : 0)
      );
      hUv.push(u, vt);
      const nw = Math.max(ev.neckWeight, v < 0.25 ? 0.35 : 0.04);
      hSIdx.push(BONE_IDX.HEAD, BONE_IDX.NECK, 0, 0);
      hSWgt.push(1 - nw, nw, 0, 0);
    }
  }
  const strideH = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * strideH + iu;
      const b = a + 1;
      const c = (iv + 1) * strideH + iu;
      const d = c + 1;
      hIdx.push(a, b, d, a, d, c);
    }
  }
  const hijabWrap = finalizeGeometry(hPos, hUv, hIdx, hSIdx, hSWgt);

  // Hijab flowing shoulder/chest shawl drape
  const hijabDrape = buildLoftedPart(
    [
      {
        y: 0.435,
        cx: 0,
        cz: 0.015,
        rx: p.chestRx + 0.022,
        rz: p.chestRz + 0.024,
        foldAmp: 0.045,
        foldFreq: 7,
        bones: [BONE_IDX.CHEST, BONE_IDX.NECK, 0, 0],
        weights: [0.85, 0.15, 0, 0],
      },
      {
        y: 0.482,
        cx: 0,
        cz: 0.008,
        rx: 0.118,
        rz: 0.105,
        foldAmp: 0.036,
        foldFreq: 6,
        bones: [BONE_IDX.NECK, BONE_IDX.CHEST, 0, 0],
        weights: [0.65, 0.35, 0, 0],
      },
      {
        y: 0.52,
        cx: 0,
        cz: 0.006,
        rx: 0.086,
        rz: 0.092,
        foldAmp: 0.022,
        foldFreq: 5,
        bones: [BONE_IDX.HEAD, BONE_IDX.NECK, 0, 0],
        weights: [0.5, 0.5, 0, 0],
      },
    ],
    lod === 0 ? 28 : 16,
    false,
    false
  );

  // 8. Flush Head-Conforming Groomed Beard (melts cleanly into cheek skin & lips with zero detached mask edge)
  const bPos: number[] = [];
  const bUv: number[] = [];
  const bIdx: number[] = [];
  const bSIdx: number[] = [];
  const bSWgt: number[] = [];
  for (let iv = 0; iv <= segV; iv++) {
    const vt = iv / segV;
    const v = THREE.MathUtils.lerp(0.11, 0.44, vt);
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      // Cover front jaw & cheeks continuously (-1.18..+1.18 rad)
      const uHead = 0.5 + (u - 0.5) * 0.42;
      const ev = evalHeadSurface(p, uHead, v);

      // Smooth anatomical cheek line rising up toward sideburns near ears
      const upperLine = 0.295 + THREE.MathUtils.smoothstep(ev.ax, 0.25, 1.05) * 0.135;
      const topFeather = THREE.MathUtils.smoothstep(upperLine - v, -0.025, 0.055);
      const sideFeather = THREE.MathUtils.smoothstep(1.22 - ev.ax, 0, 0.18);
      const bottomFeather = THREE.MathUtils.smoothstep(v - 0.11, 0, 0.06);

      // Soft feathered lip opening (no harsh geometric notch!)
      const mouthDist = Math.hypot(ev.ax / 0.21, (v - 0.3) / 0.036);
      const mouthFeather = THREE.MathUtils.smoothstep(mouthDist, 0.75, 1.25);

      const beardMask = topFeather * sideFeather * bottomFeather * mouthFeather;
      const chinExtra = gauss2D(ev.ax, v - 0.18, 0.3, 0.07) * 0.0045;
      const off = THREE.MathUtils.lerp(-0.0032, 0.0068 + chinExtra, beardMask);

      bPos.push(
        ev.x + ev.nx * off,
        ev.y + ev.ny * off * 0.7,
        ev.z + ev.nz * off
      );
      bUv.push(u, vt);
      bSIdx.push(BONE_IDX.HEAD, BONE_IDX.NECK, 0, 0);
      bSWgt.push(1 - ev.neckWeight * 0.5, ev.neckWeight * 0.5, 0, 0);
    }
  }
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * strideH + iu;
      const b = a + 1;
      const c = (iv + 1) * strideH + iu;
      const d = c + 1;
      bIdx.push(a, b, d, a, d, c);
    }
  }
  const beard = finalizeGeometry(bPos, bUv, bIdx, bSIdx, bSWgt);

  // Groomed tapered mustache conformed directly to evalHeadSurface upper lip ridge
  const mustPts = [-0.044, -0.022, 0, 0.022, 0.044].map((du) => {
    const ev = evalHeadSurface(p, 0.5 + du, 0.348);
    return new THREE.Vector3(ev.x, ev.y, ev.z + 0.0035);
  });
  const mustCurve = new THREE.CatmullRomCurve3(mustPts);
  const mustache = new THREE.TubeGeometry(mustCurve, 12, 0.0046, 7, false);
  const mPosCount = mustache.attributes.position.count;
  const mSIdx = new Uint16Array(mPosCount * 4);
  const mSWgt = new Float32Array(mPosCount * 4);
  for (let i = 0; i < mPosCount; i++) {
    mSIdx[i * 4] = BONE_IDX.HEAD;
    mSWgt[i * 4] = 1;
  }
  mustache.setAttribute('skinIndex', new THREE.BufferAttribute(mSIdx, 4));
  mustache.setAttribute('skinWeight', new THREE.BufferAttribute(mSWgt, 4));
  mustache.setAttribute('uv2', mustache.attributes.uv.clone());

  return {
    scalpShort,
    sweptCrown,
    curlyCrown,
    longLayered,
    lowBun,
    pigtails,
    hijabWrap,
    hijabDrape,
    beard,
    mustache,
  };
}

export interface CategoryGeometrySet {
  lod: CharacterLodLevel;
  proportions: BodyProportions;
  bodySkinGeo: THREE.BufferGeometry;
  headGeo: THREE.BufferGeometry;
  shirtStandardGeo: THREE.BufferGeometry;
  shirtTuckedGeo: THREE.BufferGeometry;
  shirtTunicGeo: THREE.BufferGeometry;
  shirtRolledGeo: THREE.BufferGeometry;
  shortSleeveGeo: THREE.BufferGeometry;
  longUpperSleeveGeo: THREE.BufferGeometry;
  forearmSleeveGeo: THREE.BufferGeometry;
  pantsGeo: THREE.BufferGeometry;
  shoesGeo: THREE.BufferGeometry;
  hairGeos: ReturnType<typeof buildHairAndFacialAccessories>;
}

const categoryGeoCache = new Map<string, CategoryGeometrySet>();

export function getCategoryGeometrySet(
  category: PatientCategory,
  lod: CharacterLodLevel
): CategoryGeometrySet {
  const key = `${category}_lod${lod}`;
  const existing = categoryGeoCache.get(key);
  if (existing) return existing;

  const p = getBodyProportions(category);

  const torsoSkin = buildTorsoSkinGeo(p, lod);
  const leftArm = buildArmWithHandGeo(p, 1, lod);
  const rightArm = buildArmWithHandGeo(p, -1, lod);
  const leftLeg = buildLegAndShoeGeo(p, 1, lod);
  const rightLeg = buildLegAndShoeGeo(p, -1, lod);

  // Merge bare skin parts (torso+neck+pelvis + upper arms + forearms + sculpted hands)
  const bodySkinGeo = mergeSkinnedGeometries([
    torsoSkin,
    leftArm.upperSkinGeo,
    rightArm.upperSkinGeo,
    leftArm.lowerSkinGeo,
    rightArm.lowerSkinGeo,
    leftArm.handGeo,
    rightArm.handGeo,
  ]);

  const shortSleeveGeo = mergeSkinnedGeometries([
    leftArm.shortSleeveGeo,
    rightArm.shortSleeveGeo,
  ]);
  const longUpperSleeveGeo = mergeSkinnedGeometries([
    leftArm.longUpperSleeveGeo,
    rightArm.longUpperSleeveGeo,
  ]);
  const forearmSleeveGeo = mergeSkinnedGeometries([
    leftArm.lowerSleeveGeo,
    rightArm.lowerSleeveGeo,
  ]);

  const pantsGeo = mergeSkinnedGeometries([
    buildPantsPelvisGeo(p, lod),
    leftLeg.legPantsGeo,
    rightLeg.legPantsGeo,
  ]);
  const shoesGeo = mergeSkinnedGeometries([leftLeg.shoeGeo, rightLeg.shoeGeo]);

  const headGeo = buildSculptedHeadGeo(p, lod);
  const shirtStandardGeo = buildUpperGarmentGeo(p, 'standard', lod);
  const shirtTuckedGeo = buildUpperGarmentGeo(p, 'tucked', lod);
  const shirtTunicGeo = buildUpperGarmentGeo(p, 'tunic', lod);
  const shirtRolledGeo = buildUpperGarmentGeo(p, 'rolled_up', lod);
  const hairGeos = buildHairAndFacialAccessories(p, lod);

  const set: CategoryGeometrySet = {
    lod,
    proportions: p,
    bodySkinGeo,
    headGeo,
    shirtStandardGeo,
    shirtTuckedGeo,
    shirtTunicGeo,
    shirtRolledGeo,
    shortSleeveGeo,
    longUpperSleeveGeo,
    forearmSleeveGeo,
    pantsGeo,
    shoesGeo,
    hairGeos,
  };
  categoryGeoCache.set(key, set);
  return set;
}

/**
 * Builds sculpted anatomical first-person gloved hand + tailored white coat forearm sleeve (no capsules/boxes).
 * Oriented pointing forward along -Z (wrist at Z=0, fingertips around Z=-0.16, sleeve extending to +Z=+0.28).
 */
export function buildAnatomicalFirstPersonHandGeos(side: -1 | 1): {
  coatSleeveGeo: THREE.BufferGeometry;
  glovedHandGeo: THREE.BufferGeometry;
} {
  // Helper to orient a vertical lofted tube along Z (local Z = -y)
  const rotateMinusX90 = (g: THREE.BufferGeometry) => {
    g.rotateX(-Math.PI / 2);
    g.computeVertexNormals();
    return g;
  };

  // 1. Tailored White Coat Forearm + Folded Cuff
  const sleeveRings: LoftRing[] = [
    {y: 0.02, cx: 0, cz: 0, rx: 0.036, rz: 0.028, foldAmp: 0.03, foldFreq: 5, bones: [0,0,0,0], weights: [1,0,0,0]},
    {y: 0.04, cx: 0, cz: 0, rx: 0.04, rz: 0.033, foldAmp: 0.035, foldFreq: 6, bones: [0,0,0,0], weights: [1,0,0,0]},
    {y: 0.14, cx: 0, cz: -0.004, rx: 0.044, rz: 0.039, foldAmp: 0.03, foldFreq: 5, bones: [0,0,0,0], weights: [1,0,0,0]},
    {y: 0.28, cx: 0, cz: -0.01, rx: 0.049, rz: 0.044, bones: [0,0,0,0], weights: [1,0,0,0]},
  ];
  // Rotate +X 90 so y=[0.02..0.28] becomes z=[+0.02..+0.28] toward technician's body!
  const coatSleeveGeo = buildLoftedPart(sleeveRings, 18, true, true);
  coatSleeveGeo.rotateX(Math.PI / 2);
  coatSleeveGeo.computeVertexNormals();

  // 2. Sculpted Anatomical Gloved Hand pointing forward along -Z
  const handParts: THREE.BufferGeometry[] = [];
  // Wrist + Glove cuff + Anatomical Metacarpal Palm
  const palmRings: LoftRing[] = [
    {y: -0.095, cx: 0, cz: 0.002, rx: 0.036, rz: 0.013, square: 0.35, bones: [0,0,0,0], weights: [1,0,0,0]},
    {y: -0.062, cx: -side * 0.002, cz: 0.004, rx: 0.038, rz: 0.0155, square: 0.3, bones: [0,0,0,0], weights: [1,0,0,0]},
    {y: -0.026, cx: -side * 0.003, cz: 0.005, rx: 0.034, rz: 0.0175, bones: [0,0,0,0], weights: [1,0,0,0]},
    {y: 0.008, cx: 0, cz: 0.002, rx: 0.027, rz: 0.022, bones: [0,0,0,0], weights: [1,0,0,0]},
    {y: 0.036, cx: 0, cz: 0, rx: 0.029, rz: 0.024, bones: [0,0,0,0], weights: [1,0,0,0]},
  ];
  handParts.push(rotateMinusX90(buildLoftedPart(palmRings, 16, true, true)));

  // Opposed Thumb (extending medially & slightly upward)
  const thumbGeo = buildLoftedPart(
    [
      {y: -0.072, cx: -side * 0.052, cz: 0.014, rx: 0.0072, rz: 0.007, bones: [0,0,0,0], weights: [1,0,0,0]},
      {y: -0.052, cx: -side * 0.044, cz: 0.011, rx: 0.0088, rz: 0.0086, bones: [0,0,0,0], weights: [1,0,0,0]},
      {y: -0.03, cx: -side * 0.033, cz: 0.007, rx: 0.0102, rz: 0.01, bones: [0,0,0,0], weights: [1,0,0,0]},
      {y: -0.012, cx: -side * 0.022, cz: 0.004, rx: 0.012, rz: 0.0115, bones: [0,0,0,0], weights: [1,0,0,0]},
    ],
    10,
    true,
    true
  );
  handParts.push(rotateMinusX90(thumbGeo));

  // 4 Anatomical Tapered Fingers with slight natural curl
  [
    {fx: -side * 0.026, len: 0.068, rad: 0.0082, curl: -0.012},
    {fx: -side * 0.008, len: 0.076, rad: 0.0086, curl: -0.014},
    {fx: side * 0.01, len: 0.07, rad: 0.008, curl: -0.015},
    {fx: side * 0.027, len: 0.056, rad: 0.007, curl: -0.016},
  ].forEach((f) => {
    const fg = buildLoftedPart(
      [
        {y: -0.094 - f.len, cx: f.fx, cz: f.curl, rx: f.rad * 0.7, rz: f.rad * 0.72, bones: [0,0,0,0], weights: [1,0,0,0]},
        {y: -0.094 - f.len * 0.65, cx: f.fx, cz: f.curl * 0.55, rx: f.rad * 0.86, rz: f.rad * 0.86, bones: [0,0,0,0], weights: [1,0,0,0]},
        {y: -0.094 - f.len * 0.3, cx: f.fx, cz: f.curl * 0.2, rx: f.rad * 0.96, rz: f.rad * 0.96, bones: [0,0,0,0], weights: [1,0,0,0]},
        {y: -0.09, cx: f.fx, cz: 0.002, rx: f.rad * 1.05, rz: f.rad * 1.05, bones: [0,0,0,0], weights: [1,0,0,0]},
      ],
      10,
      true,
      true
    );
    handParts.push(rotateMinusX90(fg));
  });

  const glovedHandGeo = mergeSkinnedGeometries(handParts);
  return {coatSleeveGeo, glovedHandGeo};
}
