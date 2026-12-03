import * as THREE from 'three';

export type PatientCategory = 'man' | 'woman' | 'boy' | 'girl';

export type OutfitStyle =
  | 'oxford_shirt'
  | 'polo_knit'
  | 'open_jacket'
  | 'crew_sweater'
  | 'modest_tunic'
  | 'cardigan_blouse'
  | 'knit_blouse'
  | 'maternity_tunic'
  | 'kids_hoodie'
  | 'kids_raglan_stripe'
  | 'kids_cardigan_tee'
  | 'kids_pastel_sweater';

export type RealisticHairStyle =
  | 'man_side_part'
  | 'man_textured_short'
  | 'man_senior_silver'
  | 'woman_hijab'
  | 'woman_long_layered'
  | 'woman_low_bun'
  | 'boy_swept_fringe'
  | 'boy_soft_curls'
  | 'girl_pigtails'
  | 'girl_clip_bob';

export interface PatientVisualProfile {
  cacheKey: string;
  category: PatientCategory;
  isSenior: boolean;
  isPediatric: boolean;
  isFemale: boolean;
  outfitStyle: OutfitStyle;
  hairStyle: RealisticHairStyle;
  hasLongSleeves: boolean;
  hasTailoredCollar: boolean;
  hasHood: boolean;
  hasCrewNeckRib: boolean;
  hasBelt: boolean;
  hasTunicSkirt: boolean;
  hasBeard: boolean;
  hasMustache: boolean;
  hasStubble: boolean;
  hasGlasses: boolean;
  glassesStyle: 'rect' | 'round';
  hasEarrings: boolean;
  skinHex: number;
  lipHex: number;
  irisHex: number;
  hairHex: number;
  hairSecondaryHex: number;
  topHex: number;
  sleeveHex: number;
  innerTeeHex: number;
  accentHex: number;
  pantsHex: number;
  pantsKind: 'slacks' | 'chinos' | 'jeans' | 'joggers';
  hijabHex: number;
  hijabTrimHex: number;
  hairAccessoryHex: number;
  shoeUpperHex: number;
  shoeAccentHex: number;
  shoeSoleHex: number;
  beltHex: number;
}

export interface RealisticPatientTextures {
  headSkinTex: THREE.CanvasTexture;
  torsoTex: THREE.CanvasTexture;
  torsoSolidTex: THREE.CanvasTexture;
  sleeveTex: THREE.CanvasTexture;
  forearmTex: THREE.CanvasTexture;
  pantsTex: THREE.CanvasTexture;
  hairTex: THREE.CanvasTexture;
}

export interface SharedAnatomyMaps {
  skinBump: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  hairBump: THREE.CanvasTexture;
  irisMap: THREE.CanvasTexture;
}

const SKIN_PALETTE = [
  {skin: 0xe6bfa4, lip: 0xc2766d},
  {skin: 0xd9aa8c, lip: 0xb46961},
  {skin: 0xc89373, lip: 0x9f5d55},
  {skin: 0xf0cdb8, lip: 0xc98078},
  {skin: 0xb27b5b, lip: 0x8e5149},
  {skin: 0x926046, lip: 0x76423a},
];

const IRIS_COLORS = [0x3b2314, 0x4e321b, 0x2a1a10, 0x5c4627, 0x3b5266];

const MAN_OUTFITS: Array<{
  style: OutfitStyle;
  top: number;
  sleeve: number;
  inner: number;
  accent: number;
  pants: number;
  pantsKind: 'slacks' | 'chinos' | 'jeans' | 'joggers';
  shoe: number;
  shoeAccent: number;
  sole: number;
  longSleeves: boolean;
}> = [
  {
    // Crisp sky-blue Oxford dress shirt + navy tailored slacks + dark brown loafers
    style: 'oxford_shirt',
    top: 0x6b8eb5,
    sleeve: 0x6b8eb5,
    inner: 0xf1f5f9,
    accent: 0x52759c,
    pants: 0x1f2a3d,
    pantsKind: 'slacks',
    shoe: 0x452d20,
    shoeAccent: 0x2e1d14,
    sole: 0x261a14,
    longSleeves: true,
  },
  {
    // Charcoal-slate open zip cardigan/jacket over heather-grey tee + dark denim
    style: 'open_jacket',
    top: 0x364559,
    sleeve: 0x364559,
    inner: 0xcbd2da,
    accent: 0x263242,
    pants: 0x2c4260,
    pantsKind: 'jeans',
    shoe: 0x3a404a,
    shoeAccent: 0x1e242c,
    sole: 0xe5eaf0,
    longSleeves: true,
  },
  {
    // Deep forest-olive knit polo + warm khaki chinos + tan leather sneakers
    style: 'polo_knit',
    top: 0x3e5440,
    sleeve: 0x3e5440,
    inner: 0xe2e8f0,
    accent: 0x2d4030,
    pants: 0xa6947a,
    pantsKind: 'chinos',
    shoe: 0x5c4332,
    shoeAccent: 0x3e2d22,
    sole: 0xedf2f7,
    longSleeves: false,
  },
  {
    // Rich burgundy heather crewneck sweater + charcoal trousers + navy sneakers
    style: 'crew_sweater',
    top: 0x5e2430,
    sleeve: 0x5e2430,
    inner: 0xdce2e8,
    accent: 0x481a24,
    pants: 0x2a313c,
    pantsKind: 'slacks',
    shoe: 0x273549,
    shoeAccent: 0x1a2433,
    sole: 0xe8edf3,
    longSleeves: true,
  },
  {
    // Crisp stone-grey Oxford shirt + olive-taupe chinos + espresso dress shoes
    style: 'oxford_shirt',
    top: 0x9aa6b4,
    sleeve: 0x9aa6b4,
    inner: 0xf8fafc,
    accent: 0x7c8a99,
    pants: 0x525248,
    pantsKind: 'chinos',
    shoe: 0x3a2a22,
    shoeAccent: 0x241a15,
    sole: 0x1e1612,
    longSleeves: true,
  },
];

const WOMAN_OUTFITS: Array<{
  style: OutfitStyle;
  top: number;
  inner: number;
  accent: number;
  pants: number;
  hijab: number;
  hijabTrim: number;
  shoe: number;
  sole: number;
}> = [
  {
    // Dusty-rose modest long tunic + soft cream chiffon hijab + tailored charcoal trousers
    style: 'modest_tunic',
    top: 0x9e5669,
    inner: 0xf7f1ee,
    accent: 0x824254,
    pants: 0x222936,
    hijab: 0xf2e9e4,
    hijabTrim: 0x8d485b,
    shoe: 0x3d3338,
    sole: 0x241f22,
  },
  {
    // Deep teal-emerald cardigan over ivory silk blouse + soft sage hijab + dark navy pants
    style: 'cardigan_blouse',
    top: 0x1f6363,
    inner: 0xf4f2ec,
    accent: 0x164a4a,
    pants: 0x1b2434,
    hijab: 0xdbe9e6,
    hijabTrim: 0x1a5454,
    shoe: 0x2e3540,
    sole: 0x1e232b,
  },
  {
    // Soft slate-lavender knit tunic blouse + pearl-grey hijab + dark jeans
    style: 'knit_blouse',
    top: 0x5e5c82,
    inner: 0xf3f2f8,
    accent: 0x484669,
    pants: 0x25334a,
    hijab: 0xe3e1ee,
    hijabTrim: 0x525075,
    shoe: 0x3b3c4a,
    sole: 0xe6eaf0,
  },
  {
    // Warm camel-taupe cardigan over soft white blouse + muted mocha hijab + black trousers
    style: 'cardigan_blouse',
    top: 0x8c7058,
    inner: 0xfaf7f2,
    accent: 0x6e5642,
    pants: 0x1f242c,
    hijab: 0xeadfd5,
    hijabTrim: 0x7a604a,
    shoe: 0x473428,
    sole: 0x291e17,
  },
  {
    // Soft sage-olive modest blouse + ivory hijab + tailored charcoal pants
    style: 'modest_tunic',
    top: 0x4d6b5c,
    inner: 0xf5f7f4,
    accent: 0x3a5447,
    pants: 0x242b35,
    hijab: 0xe8efe9,
    hijabTrim: 0x415c4e,
    shoe: 0x363b3e,
    sole: 0x222629,
  },
];

const BOY_OUTFITS: Array<{
  style: OutfitStyle;
  top: number;
  sleeve: number;
  accent: number;
  pants: number;
  pantsKind: 'chinos' | 'jeans' | 'joggers';
  shoe: number;
  shoeAccent: number;
  hasHood: boolean;
}> = [
  {
    // Sky-blue cozy knit sweater/hoodie + navy denim + sporty navy/white sneakers
    style: 'kids_hoodie',
    top: 0x5386b8,
    sleeve: 0x5386b8,
    accent: 0x3d6b99,
    pants: 0x2b4162,
    pantsKind: 'jeans',
    shoe: 0x243b61,
    shoeAccent: 0xc2413b,
    hasHood: true,
  },
  {
    // Warm terracotta pullover hoodie + charcoal joggers + dark navy sneakers
    style: 'kids_hoodie',
    top: 0xb85235,
    sleeve: 0xb85235,
    accent: 0x943d25,
    pants: 0x38404d,
    pantsKind: 'joggers',
    shoe: 0x27364f,
    shoeAccent: 0xe07b53,
    hasHood: true,
  },
  {
    // Soft mustard-ochre & navy striped raglan long-sleeve tee + khaki chinos + red/grey sneakers
    style: 'kids_raglan_stripe',
    top: 0xc49a3c,
    sleeve: 0x243554,
    accent: 0x243554,
    pants: 0xa69478,
    pantsKind: 'chinos',
    shoe: 0x8f2d32,
    shoeAccent: 0x484e58,
    hasHood: false,
  },
  {
    // Forest-emerald varsity striped pullover + blue jeans + grey/navy sneakers
    style: 'kids_raglan_stripe',
    top: 0x2d6649,
    sleeve: 0x234f38,
    accent: 0xd9be5b,
    pants: 0x314a70,
    pantsKind: 'jeans',
    shoe: 0x3f4959,
    shoeAccent: 0x2d6649,
    hasHood: false,
  },
];

const GIRL_OUTFITS: Array<{
  style: OutfitStyle;
  top: number;
  inner: number;
  accent: number;
  pants: number;
  accessory: number;
  shoe: number;
}> = [
  {
    // Dusty-rose knit cardigan over crisp white tee + navy leggings + blush clip/scrunchies
    style: 'kids_cardigan_tee',
    top: 0xc27883,
    inner: 0xf8fafc,
    accent: 0xa35e69,
    pants: 0x2a354d,
    accessory: 0xf2b5bf,
    shoe: 0xa85f6b,
  },
  {
    // Soft pastel lavender knit sweater + dark denim + lilac hair accessories
    style: 'kids_pastel_sweater',
    top: 0x8c7ab5,
    inner: 0xfaf7ff,
    accent: 0x6f5e96,
    pants: 0x34496e,
    accessory: 0xd8c7f5,
    shoe: 0x6e5f91,
  },
  {
    // Soft sky-mint cardigan over white tee + charcoal leggings + mint hairclip
    style: 'kids_cardigan_tee',
    top: 0x5c9c94,
    inner: 0xf8fafc,
    accent: 0x447d76,
    pants: 0x2d3645,
    accessory: 0xb2e3dc,
    shoe: 0x467a74,
  },
  {
    // Warm coral-peach cozy sweater + soft navy pants + peach ribbon
    style: 'kids_pastel_sweater',
    top: 0xd17e64,
    inner: 0xfffaf5,
    accent: 0xb3644c,
    pants: 0x2a364c,
    accessory: 0xf7cbbd,
    shoe: 0xb06650,
  },
];

function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function shadeHexCss(hex: number, factor: number): string {
  const r = Math.min(255, Math.max(0, Math.round(((hex >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((hex >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((hex & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

export function resolvePatientVisualProfile(info: {
  id: string;
  gender: 'M' | 'F';
  age: number;
  isPregnant?: boolean;
}): PatientVisualProfile {
  const seed = hashSeed(info.id);
  const isFemale = info.gender === 'F';
  const isPediatric = info.age < 14;
  const isSenior = !isPediatric && info.age >= 50;
  const category: PatientCategory = isPediatric
    ? isFemale
      ? 'girl'
      : 'boy'
    : isFemale
      ? 'woman'
      : 'man';

  const skinEntry = SKIN_PALETTE[seed % SKIN_PALETTE.length];
  const irisHex = IRIS_COLORS[(seed >> 2) % IRIS_COLORS.length];

  // Realistic hair color (natural dark brown, espresso, warm chestnut, or silver/salt-and-pepper for seniors)
  const hairPool = [0x1a1513, 0x291d16, 0x1c1e24, 0x3b281c];
  const baseHair = hairPool[(seed >> 4) % hairPool.length];
  const hairHex = isSenior
    ? seed % 2 === 0
      ? 0x8e96a0
      : 0x5c626b
    : baseHair;
  const hairSecondaryHex = isSenior
    ? 0xbec5ce
    : Math.min(0xffffff, baseHair + 0x16110e);

  if (category === 'man') {
    const outfit = MAN_OUTFITS[(seed >> 3) % MAN_OUTFITS.length];
    const hairStyle: RealisticHairStyle = isSenior
      ? 'man_senior_silver'
      : (seed >> 5) % 2 === 0
        ? 'man_side_part'
        : 'man_textured_short';
    const facialRoll = (seed >> 6) % 5;
    const hasBeard = facialRoll === 0 || facialRoll === 1;
    const hasMustache = hasBeard || facialRoll === 2;
    const hasStubble = !hasBeard && (facialRoll === 3 || info.age >= 26);
    const hasGlasses = (seed >> 8) % 3 === 0;

    return {
      cacheKey: `man_${outfit.style}_${outfit.top}_${skinEntry.skin}_${isSenior ? 'sr' : 'ad'}_${hasStubble ? 'st' : 'cl'}`,
      category,
      isSenior,
      isPediatric: false,
      isFemale: false,
      outfitStyle: outfit.style,
      hairStyle,
      hasLongSleeves: outfit.longSleeves,
      hasTailoredCollar:
        outfit.style === 'oxford_shirt' || outfit.style === 'polo_knit',
      hasHood: false,
      hasCrewNeckRib: outfit.style === 'crew_sweater',
      hasBelt: outfit.style === 'oxford_shirt' || outfit.style === 'polo_knit',
      hasTunicSkirt: false,
      hasBeard,
      hasMustache,
      hasStubble,
      hasGlasses,
      glassesStyle: (seed >> 9) % 2 === 0 ? 'rect' : 'round',
      hasEarrings: false,
      skinHex: skinEntry.skin,
      lipHex: skinEntry.lip,
      irisHex,
      hairHex,
      hairSecondaryHex,
      topHex: outfit.top,
      sleeveHex: outfit.sleeve,
      innerTeeHex: outfit.inner,
      accentHex: outfit.accent,
      pantsHex: outfit.pants,
      pantsKind: outfit.pantsKind,
      hijabHex: 0xf8fafc,
      hijabTrimHex: outfit.top,
      hairAccessoryHex: outfit.accent,
      shoeUpperHex: outfit.shoe,
      shoeAccentHex: outfit.shoeAccent,
      shoeSoleHex: outfit.sole,
      beltHex: outfit.shoe === 0x452d20 ? 0x3b251a : 0x1b2029,
    };
  }

  if (category === 'woman') {
    const outfit = WOMAN_OUTFITS[(seed >> 3) % WOMAN_OUTFITS.length];
    const styleRoll = (seed >> 5) % 4;
    const hairStyle: RealisticHairStyle =
      styleRoll <= 1
        ? 'woman_hijab'
        : styleRoll === 2
          ? 'woman_long_layered'
          : 'woman_low_bun';
    const outfitStyle: OutfitStyle = info.isPregnant
      ? 'maternity_tunic'
      : outfit.style;
    const hasGlasses = (seed >> 8) % 4 === 0;

    return {
      cacheKey: `woman_${outfitStyle}_${outfit.top}_${skinEntry.skin}_${isSenior ? 'sr' : 'ad'}`,
      category,
      isSenior,
      isPediatric: false,
      isFemale: true,
      outfitStyle,
      hairStyle,
      hasLongSleeves: true,
      hasTailoredCollar: outfitStyle === 'modest_tunic',
      hasHood: false,
      hasCrewNeckRib: outfitStyle === 'knit_blouse' || outfitStyle === 'maternity_tunic',
      hasBelt: false,
      hasTunicSkirt: true,
      hasBeard: false,
      hasMustache: false,
      hasStubble: false,
      hasGlasses,
      glassesStyle: 'round',
      hasEarrings: hairStyle !== 'woman_hijab',
      skinHex: skinEntry.skin,
      lipHex: skinEntry.lip,
      irisHex,
      hairHex,
      hairSecondaryHex,
      topHex: outfit.top,
      sleeveHex: outfit.top,
      innerTeeHex: outfit.inner,
      accentHex: outfit.accent,
      pantsHex: outfit.pants,
      pantsKind: 'slacks',
      hijabHex: outfit.hijab,
      hijabTrimHex: outfit.hijabTrim,
      hairAccessoryHex: outfit.hijab,
      shoeUpperHex: outfit.shoe,
      shoeAccentHex: outfit.accent,
      shoeSoleHex: outfit.sole,
      beltHex: 0x1e2530,
    };
  }

  if (category === 'boy') {
    const outfit = BOY_OUTFITS[(seed >> 3) % BOY_OUTFITS.length];
    const hairStyle: RealisticHairStyle =
      (seed >> 5) % 3 === 0 ? 'boy_soft_curls' : 'boy_swept_fringe';

    return {
      cacheKey: `boy_${outfit.style}_${outfit.top}_${skinEntry.skin}`,
      category,
      isSenior: false,
      isPediatric: true,
      isFemale: false,
      outfitStyle: outfit.style,
      hairStyle,
      hasLongSleeves: true,
      hasTailoredCollar: false,
      hasHood: outfit.hasHood,
      hasCrewNeckRib: !outfit.hasHood,
      hasBelt: false,
      hasTunicSkirt: false,
      hasBeard: false,
      hasMustache: false,
      hasStubble: false,
      hasGlasses: (seed >> 8) % 5 === 0,
      glassesStyle: 'round',
      hasEarrings: false,
      skinHex: skinEntry.skin,
      lipHex: skinEntry.lip,
      irisHex,
      hairHex: baseHair,
      hairSecondaryHex: Math.min(0xffffff, baseHair + 0x18120e),
      topHex: outfit.top,
      sleeveHex: outfit.sleeve,
      innerTeeHex: 0xf8fafc,
      accentHex: outfit.accent,
      pantsHex: outfit.pants,
      pantsKind: outfit.pantsKind,
      hijabHex: 0xf8fafc,
      hijabTrimHex: outfit.top,
      hairAccessoryHex: outfit.accent,
      shoeUpperHex: outfit.shoe,
      shoeAccentHex: outfit.shoeAccent,
      shoeSoleHex: 0xf1f5f9,
      beltHex: 0x1e293b,
    };
  }

  // category === 'girl'
  const outfit = GIRL_OUTFITS[(seed >> 3) % GIRL_OUTFITS.length];
  const hairStyle: RealisticHairStyle =
    (seed >> 5) % 2 === 0 ? 'girl_pigtails' : 'girl_clip_bob';

  return {
    cacheKey: `girl_${outfit.style}_${outfit.top}_${skinEntry.skin}`,
    category,
    isSenior: false,
    isPediatric: true,
    isFemale: true,
    outfitStyle: outfit.style,
    hairStyle,
    hasLongSleeves: true,
    hasTailoredCollar: false,
    hasHood: false,
    hasCrewNeckRib: outfit.style === 'kids_pastel_sweater',
    hasBelt: false,
    hasTunicSkirt: true,
    hasBeard: false,
    hasMustache: false,
    hasStubble: false,
    hasGlasses: (seed >> 8) % 5 === 0,
    glassesStyle: 'round',
    hasEarrings: true,
    skinHex: skinEntry.skin,
    lipHex: skinEntry.lip,
    irisHex,
    hairHex: baseHair,
    hairSecondaryHex: Math.min(0xffffff, baseHair + 0x18120e),
    topHex: outfit.top,
    sleeveHex: outfit.top,
    innerTeeHex: outfit.inner,
    accentHex: outfit.accent,
    pantsHex: outfit.pants,
    pantsKind: 'joggers',
    hijabHex: outfit.accessory,
    hijabTrimHex: outfit.top,
    hairAccessoryHex: outfit.accessory,
    shoeUpperHex: outfit.shoe,
    shoeAccentHex: outfit.accessory,
    shoeSoleHex: 0xf8fafc,
    beltHex: 0x334155,
  };
}

let sharedMapsCache: SharedAnatomyMaps | null = null;
const profileTexCache = new Map<string, RealisticPatientTextures>();

export function getSharedAnatomyMaps(anisotropy = 4): SharedAnatomyMaps {
  if (sharedMapsCache) return sharedMapsCache;

  // 1. Subtle organic micro-pore skin bump map (linear data)
  const skinCanvas = document.createElement('canvas');
  skinCanvas.width = 128;
  skinCanvas.height = 128;
  const sCtx = skinCanvas.getContext('2d');
  if (sCtx) {
    sCtx.fillStyle = '#808080';
    sCtx.fillRect(0, 0, 128, 128);
    let rng = 1337;
    for (let i = 0; i < 2400; i++) {
      rng = (rng * 1664525 + 1013904223) >>> 0;
      const x = rng & 127;
      const y = (rng >>> 8) & 127;
      const v = 116 + ((rng >>> 16) % 24);
      sCtx.fillStyle = `rgb(${v},${v},${v})`;
      sCtx.fillRect(x, y, 2, 2);
    }
  }
  const skinBump = new THREE.CanvasTexture(skinCanvas);
  skinBump.wrapS = THREE.RepeatWrapping;
  skinBump.wrapT = THREE.RepeatWrapping;
  skinBump.repeat.set(4, 4);
  skinBump.needsUpdate = true;

  // 2. Crisp woven textile fabric bump map (linear data)
  const fabCanvas = document.createElement('canvas');
  fabCanvas.width = 128;
  fabCanvas.height = 128;
  const fCtx = fabCanvas.getContext('2d');
  if (fCtx) {
    fCtx.fillStyle = '#7c7c7c';
    fCtx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        const alt = ((x + y) >> 2) & 1;
        fCtx.fillStyle = alt ? '#989898' : '#646464';
        fCtx.fillRect(x, y, 3, 2);
        fCtx.fillStyle = alt ? '#6a6a6a' : '#909090';
        fCtx.fillRect(x, y + 2, 2, 2);
      }
    }
  }
  const fabricBump = new THREE.CanvasTexture(fabCanvas);
  fabricBump.wrapS = THREE.RepeatWrapping;
  fabricBump.wrapT = THREE.RepeatWrapping;
  fabricBump.repeat.set(6, 6);
  fabricBump.needsUpdate = true;

  // 3. Silky directional hair strand bump map
  const hairCanvas = document.createElement('canvas');
  hairCanvas.width = 128;
  hairCanvas.height = 128;
  const hCtx = hairCanvas.getContext('2d');
  if (hCtx) {
    hCtx.fillStyle = '#787878';
    hCtx.fillRect(0, 0, 128, 128);
    let rng = 9001;
    for (let x = 0; x < 128; x += 2) {
      rng = (rng * 1664525 + 1013904223) >>> 0;
      const v = 90 + ((rng >>> 12) % 75);
      hCtx.fillStyle = `rgb(${v},${v},${v})`;
      hCtx.fillRect(x, 0, 1, 128);
    }
  }
  const hairBump = new THREE.CanvasTexture(hairCanvas);
  hairBump.wrapS = THREE.RepeatWrapping;
  hairBump.wrapT = THREE.RepeatWrapping;
  hairBump.repeat.set(4, 2);
  hairBump.needsUpdate = true;

  // 4. Radial fibrotic eye iris albedo map (tinted by matPatientIris.color)
  const irisCanvas = document.createElement('canvas');
  irisCanvas.width = 128;
  irisCanvas.height = 128;
  const iCtx = irisCanvas.getContext('2d');
  if (iCtx) {
    const cx = 64;
    const cy = 64;
    const grad = iCtx.createRadialGradient(cx, cy, 8, cx, cy, 62);
    grad.addColorStop(0, '#444444');
    grad.addColorStop(0.26, '#d8d0c4');
    grad.addColorStop(0.76, '#b8b0a4');
    grad.addColorStop(0.92, '#3a3632');
    grad.addColorStop(1, '#22201e');
    iCtx.fillStyle = grad;
    iCtx.fillRect(0, 0, 128, 128);
    // Radial iris fibers
    for (let a = 0; a < 72; a++) {
      const ang = (a / 72) * Math.PI * 2;
      iCtx.strokeStyle =
        a % 2 === 0 ? 'rgba(255,245,230,0.28)' : 'rgba(20,14,10,0.28)';
      iCtx.lineWidth = 1.4;
      iCtx.beginPath();
      iCtx.moveTo(cx + Math.cos(ang) * 16, cy + Math.sin(ang) * 16);
      iCtx.lineTo(cx + Math.cos(ang) * 56, cy + Math.sin(ang) * 56);
      iCtx.stroke();
    }
  }
  const irisMap = new THREE.CanvasTexture(irisCanvas);
  irisMap.colorSpace = THREE.SRGBColorSpace;
  irisMap.anisotropy = anisotropy;
  irisMap.needsUpdate = true;

  sharedMapsCache = {skinBump, fabricBump, hairBump, irisMap};
  return sharedMapsCache;
}

function drawSubtleWeave(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha = 0.045
) {
  ctx.save();
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  for (let y = 0; y < h; y += 5) {
    ctx.fillRect(0, y, w, 1);
  }
  ctx.fillStyle = `rgba(0,0,0,${alpha * 1.15})`;
  for (let x = 0; x < w; x += 5) {
    ctx.fillRect(x, 0, 1, h);
  }
  ctx.restore();
}

function createHeadSkinTexture(
  profile: PatientVisualProfile,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const w = 512;
    const h = 256;
    const fx = w * 0.25; // Exact +Z front center of Three.js SphereGeometry
    const my = h * 0.5;

    ctx.fillStyle = hexToCss(profile.skinHex);
    ctx.fillRect(0, 0, w, h);

    // Subtle organic skin tone warmth (slightly brighter forehead & nose bridge, warmer lower jaw)
    const vGrad = ctx.createLinearGradient(0, 0, 0, h);
    vGrad.addColorStop(0, 'rgba(255,240,224,0.08)');
    vGrad.addColorStop(0.5, 'rgba(0,0,0,0)');
    vGrad.addColorStop(1, 'rgba(42,16,8,0.16)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle eye-socket ambient occlusion for depth
    [-1, 1].forEach((s) => {
      const ex = fx + s * 22;
      const ey = my - 10;
      const ao = ctx.createRadialGradient(ex, ey, 3, ex, ey, 16);
      ao.addColorStop(0, 'rgba(55,25,18,0.18)');
      ao.addColorStop(1, 'rgba(55,25,18,0)');
      ctx.fillStyle = ao;
      ctx.beginPath();
      ctx.arc(ex, ey, 16, 0, Math.PI * 2);
      ctx.fill();

      // Natural warm rosy cheek blush (stronger & fresher on children and women)
      const blushAlpha = profile.isPediatric
        ? 0.24
        : profile.isFemale
          ? 0.16
          : 0.08;
      const cx = fx + s * 34;
      const cy = my + 12;
      const blush = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
      blush.addColorStop(0, `rgba(218,108,96,${blushAlpha})`);
      blush.addColorStop(1, 'rgba(218,108,96,0)');
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();
    });

    // Subtle nose-bridge specular lift & philtrum contour
    const noseHl = ctx.createLinearGradient(fx, my - 18, fx, my + 8);
    noseHl.addColorStop(0, 'rgba(255,244,230,0.12)');
    noseHl.addColorStop(1, 'rgba(255,244,230,0)');
    ctx.fillStyle = noseHl;
    ctx.fillRect(fx - 4, my - 18, 8, 26);

    // Subtle male 5-o'clock stubble shadow along lower jaw & chin
    if (profile.hasStubble && !profile.hasBeard) {
      const stubGrad = ctx.createRadialGradient(fx, my + 44, 6, fx, my + 38, 46);
      stubGrad.addColorStop(0, 'rgba(28,22,20,0.22)');
      stubGrad.addColorStop(0.75, 'rgba(28,22,20,0.14)');
      stubGrad.addColorStop(1, 'rgba(28,22,20,0)');
      ctx.fillStyle = stubGrad;
      ctx.beginPath();
      ctx.ellipse(fx, my + 42, 44, 24, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dignified subtle forehead & crow's-feet expression creases for seniors
    if (profile.isSenior) {
      ctx.strokeStyle = 'rgba(65,36,24,0.18)';
      ctx.lineWidth = 1.4;
      [-34, -28].forEach((dy) => {
        ctx.beginPath();
        ctx.moveTo(fx - 22, my + dy);
        ctx.quadraticCurveTo(fx, my + dy - 2, fx + 22, my + dy);
        ctx.stroke();
      });
      // Soft nasolabial folds
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(fx + s * 14, my + 12);
        ctx.quadraticCurveTo(fx + s * 22, my + 24, fx + s * 18, my + 36);
        ctx.stroke();
      });
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createTorsoTexture(
  profile: PatientVisualProfile,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const w = 512;
    const h = 512;
    const fx = w * 0.25;

    ctx.fillStyle = hexToCss(profile.topHex);
    ctx.fillRect(0, 0, w, h);
    drawSubtleWeave(ctx, w, h, 0.045);

    // Subtle tailoring seam shading along waist flanks (u = 0.0 and u = 0.5)
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, 0, 12, h);
    ctx.fillRect(w * 0.5 - 6, 0, 12, h);
    ctx.fillRect(w - 12, 0, 12, h);

    switch (profile.outfitStyle) {
      case 'oxford_shirt': {
        // Crisp woven vertical Oxford shirt pin-stripes + stitched front placket + chest pocket
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        for (let x = 0; x < w; x += 10) {
          ctx.fillRect(x, 0, 2, h);
        }
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.88);
        ctx.fillRect(fx - 12, 0, 24, h);
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 2;
        ctx.strokeRect(fx - 12, 0, 24, h);
        // Subtle mother-of-pearl buttons
        [0.24, 0.38, 0.52, 0.66, 0.8].forEach((vy) => {
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(fx, h * vy, 4, 0, Math.PI * 2);
          ctx.fill();
        });
        // Tailored left chest pocket with top hem
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(fx + 26, h * 0.3, 46, 52);
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.86);
        ctx.fillRect(fx + 26, h * 0.3, 46, 9);
        break;
      }

      case 'polo_knit': {
        // Fine piqué knit collar shadow + 2-button polo placket
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.78);
        ctx.fillRect(0, 0, w, h * 0.14);
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.85);
        ctx.fillRect(fx - 11, h * 0.12, 22, h * 0.28);
        ctx.strokeStyle = 'rgba(0,0,0,0.24)';
        ctx.lineWidth = 2;
        ctx.strokeRect(fx - 11, h * 0.12, 22, h * 0.28);
        [0.21, 0.31].forEach((vy) => {
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.arc(fx, h * vy, 3.8, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }

      case 'open_jacket':
      case 'cardigan_blouse':
      case 'kids_cardigan_tee': {
        // Open front cardigan / zip jacket revealing crisp inner tee/blouse
        const innerW = profile.outfitStyle === 'cardigan_blouse' ? w * 0.13 : w * 0.12;
        ctx.fillStyle = hexToCss(profile.innerTeeHex);
        ctx.fillRect(fx - innerW * 0.5, 0, innerW, h);
        drawSubtleWeave(ctx, w, h, 0.03);
        // Clean lapel edge shadows & buttons or zipper teeth
        [-1, 1].forEach((s) => {
          const ex = fx + s * (innerW * 0.5);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(ex - (s === 1 ? 5 : 0), 0, 5, h);
          if (profile.outfitStyle === 'open_jacket') {
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(ex - 1.5, h * 0.15, 3, h * 0.74);
          } else {
            ctx.fillStyle = shadeHexCss(profile.topHex, 0.8);
            ctx.fillRect(ex - (s === -1 ? 10 : 0), h * 0.14, 10, h * 0.8);
          }
        });
        if (profile.outfitStyle !== 'open_jacket') {
          ctx.fillStyle = shadeHexCss(profile.topHex, 0.52);
          [0.34, 0.5, 0.66, 0.8].forEach((vy) => {
            ctx.beginPath();
            ctx.arc(fx - innerW * 0.5 - 5, h * vy, 4.2, 0, Math.PI * 2);
            ctx.fill();
          });
        }
        // Ribbed waist hem
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.82);
        ctx.fillRect(0, h * 0.86, fx - innerW * 0.5, h * 0.14);
        ctx.fillRect(fx + innerW * 0.5, h * 0.86, w, h * 0.14);
        break;
      }

      case 'crew_sweater':
      case 'knit_blouse':
      case 'maternity_tunic': {
        // Warm heather knit with inner white tee collar peek + soft drape folds
        ctx.fillStyle = hexToCss(profile.innerTeeHex);
        ctx.fillRect(0, 0, w, h * 0.11);
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.78);
        ctx.fillRect(0, h * 0.11, w, h * 0.04);
        // Subtle knit ribbing at bottom hem
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.82);
        ctx.fillRect(0, h * 0.84, w, h * 0.16);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        for (let x = 0; x < w; x += 7) {
          ctx.fillRect(x, h * 0.84, 2, h * 0.16);
        }
        break;
      }

      case 'modest_tunic': {
        // Flowing modest coat-tunic with delicate vertical pintucks & tailored seam
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        [-28, -16, 16, 28].forEach((dx) => {
          ctx.beginPath();
          ctx.moveTo(fx + dx, h * 0.14);
          ctx.lineTo(fx + dx, h * 0.72);
          ctx.stroke();
        });
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.84);
        ctx.fillRect(fx - 7, h * 0.12, 14, h * 0.88);
        break;
      }

      case 'kids_hoodie': {
        // Cozy kids' fleece hoodie with front kangaroo pocket & sporty subtle chest stripe
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(0, h * 0.42, w, h * 0.04);
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.72);
        ctx.fillRect(0, h * 0.46, w, h * 0.025);
        // Kangaroo pocket stitching
        ctx.strokeStyle = shadeHexCss(profile.topHex, 0.65);
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(fx - 46, h * 0.84);
        ctx.lineTo(fx - 34, h * 0.58);
        ctx.lineTo(fx + 34, h * 0.58);
        ctx.lineTo(fx + 46, h * 0.84);
        ctx.stroke();
        // Ribbed hem
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.82);
        ctx.fillRect(0, h * 0.86, w, h * 0.14);
        break;
      }

      case 'kids_raglan_stripe': {
        // Playful kids' raglan crewneck with clean contrasting collar & twin chest stripes
        ctx.fillStyle = hexToCss(profile.accentHex);
        ctx.fillRect(0, 0, w, h * 0.13);
        ctx.fillRect(0, h * 0.42, w, h * 0.05);
        ctx.fillStyle = '#eef2f6';
        ctx.fillRect(0, h * 0.47, w, h * 0.042);
        ctx.fillStyle = hexToCss(profile.accentHex);
        ctx.fillRect(0, h * 0.512, w, h * 0.032);
        break;
      }

      case 'kids_pastel_sweater': {
        // Cute pastel knit sweater with soft white scalloped collar peek & subtle chest star/flower emblem
        ctx.fillStyle = hexToCss(profile.innerTeeHex);
        ctx.fillRect(0, 0, w, h * 0.12);
        ctx.fillStyle = shadeHexCss(profile.topHex, 0.84);
        ctx.fillRect(0, h * 0.85, w, h * 0.15);
        // Delicate embroidered star/blossom on left chest
        const sx = fx + 34;
        const sy = h * 0.36;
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
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createSolidGarmentTexture(
  baseHex: number,
  anisotropy: number,
  withRibHem = true
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = hexToCss(baseHex);
    ctx.fillRect(0, 0, 256, 256);
    drawSubtleWeave(ctx, 256, 256, 0.048);
    if (withRibHem) {
      ctx.fillStyle = shadeHexCss(baseHex, 0.82);
      ctx.fillRect(0, 212, 256, 44);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let x = 0; x < 256; x += 6) {
        ctx.fillRect(x, 212, 2, 44);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createPantsTexture(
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
    drawSubtleWeave(ctx, 256, 256, 0.045);

    if (profile.pantsKind === 'jeans') {
      // Authentic washed denim diagonal twill & front thigh highlight
      const grad = ctx.createLinearGradient(0, 0, 256, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0.14)');
      grad.addColorStop(0.25, 'rgba(255,255,255,0.13)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0.12)');
      grad.addColorStop(0.75, 'rgba(255,255,255,0.05)');
      grad.addColorStop(1, 'rgba(0,0,0,0.14)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth = 1.5;
      for (let i = -256; i < 512; i += 7) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 256, 256);
        ctx.stroke();
      }
    } else if (profile.pantsKind === 'chinos') {
      // Chino twill & subtle outer trouser seam + back pocket stitch
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, 0, 3, 256);
      ctx.fillRect(126, 0, 3, 256);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(168, 28, 48, 32);
    } else if (profile.pantsKind === 'slacks') {
      // Tailored vertical front press crease highlight at u = 0.25 (x = 64)
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(62, 0, 4, 256);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, 0, 3, 256);
      ctx.fillRect(126, 0, 3, 256);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createHairTexture(
  profile: PatientVisualProfile,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = hexToCss(profile.hairHex);
    ctx.fillRect(0, 0, 256, 256);
    let rng = hashSeed(profile.cacheKey);
    // Natural layered silky hair fiber strands
    for (let x = 0; x < 256; x += 2) {
      rng = (rng * 1664525 + 1013904223) >>> 0;
      const roll = (rng >>> 10) % 10;
      if (profile.isSenior && roll < 3) {
        ctx.fillStyle = 'rgba(220,226,234,0.45)';
      } else if (roll < 4) {
        ctx.fillStyle = 'rgba(255,245,235,0.10)';
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
      }
      ctx.fillRect(x, 0, 1.5, 256);
    }
    // Soft glossy anisotropic specular band across crown
    const hl = ctx.createLinearGradient(0, 40, 0, 140);
    hl.addColorStop(0, 'rgba(255,255,255,0)');
    hl.addColorStop(0.5, 'rgba(255,248,240,0.12)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hl;
    ctx.fillRect(0, 40, 256, 100);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function getRealisticPatientTextures(
  profile: PatientVisualProfile,
  anisotropy = 4
): RealisticPatientTextures {
  const cached = profileTexCache.get(profile.cacheKey);
  if (cached) return cached;

  const set: RealisticPatientTextures = {
    headSkinTex: createHeadSkinTexture(profile, anisotropy),
    torsoTex: createTorsoTexture(profile, anisotropy),
    torsoSolidTex: createSolidGarmentTexture(profile.topHex, anisotropy, true),
    sleeveTex: createSolidGarmentTexture(profile.sleeveHex, anisotropy, false),
    forearmTex: createSolidGarmentTexture(profile.sleeveHex, anisotropy, true),
    pantsTex: createPantsTexture(profile, anisotropy),
    hairTex: createHairTexture(profile, anisotropy),
  };
  profileTexCache.set(profile.cacheKey, set);
  return set;
}
