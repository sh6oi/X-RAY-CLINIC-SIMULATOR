import type {
  PlayerBodyShape,
  PlayerFaceShape,
  PlayerFacialHair,
  PlayerGlassesStyle,
  PlayerOutfitPreset,
  PlayerSkinConfig,
} from '../types/radiology';
import type {
  OutfitStyle,
  PatientVisualProfile,
  RealisticHairStyle,
} from '../utils/realisticPatientTextures';

export const SHARED_CLINIC_PRICE = 10_000;

export const SKIN_TONE_OPTIONS: ReadonlyArray<{
  id: number;
  labelAr: string;
  labelEn: string;
  skinHex: number;
  lipHex: number;
  swatch: string;
}> = [
  {id: 0, labelAr: 'فاتح دافئ', labelEn: 'Fair Warm', skinHex: 0xe6beaa, lipHex: 0xbe726b, swatch: '#E6BEAA'},
  {id: 1, labelAr: 'قمحي فاتح', labelEn: 'Light Olive', skinHex: 0xdcb092, lipHex: 0xb66860, swatch: '#DCB092'},
  {id: 2, labelAr: 'قمحي متوسط', labelEn: 'Medium Tan', skinHex: 0xcf9b7b, lipHex: 0xa65b53, swatch: '#CF9B7B'},
  {id: 3, labelAr: 'حنطي برونزي', labelEn: 'Warm Bronze', skinHex: 0xbd8565, lipHex: 0x935048, swatch: '#BD8565'},
  {id: 4, labelAr: 'أسمر متوسط', labelEn: 'Rich Brown', skinHex: 0xa76f51, lipHex: 0x84473f, swatch: '#A76F51'},
  {id: 5, labelAr: 'أسمر داكن', labelEn: 'Deep Ebony', skinHex: 0x87563d, lipHex: 0x6b3a32, swatch: '#87563D'},
];

export const EYE_COLOR_OPTIONS: ReadonlyArray<{
  id: number;
  labelAr: string;
  labelEn: string;
  hex: number;
  swatch: string;
}> = [
  {id: 0, labelAr: 'بني داكن', labelEn: 'Dark Brown', hex: 0x2f1c10, swatch: '#3B2314'},
  {id: 1, labelAr: 'بني عسلي', labelEn: 'Warm Hazel', hex: 0x6b4720, swatch: '#7A5226'},
  {id: 2, labelAr: 'كهرماني', labelEn: 'Amber', hex: 0x996515, swatch: '#B37B1F'},
  {id: 3, labelAr: 'أخضر زمردي', labelEn: 'Emerald Green', hex: 0x2d6b47, swatch: '#2E7D4F'},
  {id: 4, labelAr: 'أزرق محيطي', labelEn: 'Ocean Blue', hex: 0x26659e, swatch: '#2B79C2'},
  {id: 5, labelAr: 'رمادي فولاذي', labelEn: 'Steel Grey', hex: 0x5c6d7e, swatch: '#6A7E91'},
  {id: 6, labelAr: 'أسود عميق', labelEn: 'Obsidian', hex: 0x161414, swatch: '#1C1919'},
];

export const HAIR_STYLE_OPTIONS: ReadonlyArray<{
  id: number;
  labelAr: string;
  labelEn: string;
  rigStyle: RealisticHairStyle;
  genderHint: 'M' | 'F' | 'ANY';
  usesHijab?: boolean;
}> = [
  {id: 0, labelAr: 'مفروق جانبي', labelEn: 'Side Part', rigStyle: 'man_side_part', genderHint: 'M'},
  {id: 1, labelAr: 'قصير مدرّج', labelEn: 'Textured Short', rigStyle: 'man_textured_short', genderHint: 'M'},
  {id: 2, labelAr: 'شعر مجعد', labelEn: 'Soft Curls', rigStyle: 'boy_soft_curls', genderHint: 'ANY'},
  {id: 3, labelAr: 'قصير كلاسيكي', labelEn: 'Classic Crop', rigStyle: 'man_senior_silver', genderHint: 'M'},
  {id: 4, labelAr: 'حجاب أنيق', labelEn: 'Modest Hijab', rigStyle: 'woman_hijab', genderHint: 'F', usesHijab: true},
  {id: 5, labelAr: 'طويل متدرج', labelEn: 'Long Layered', rigStyle: 'woman_long_layered', genderHint: 'F'},
  {id: 6, labelAr: 'كعكة منخفضة', labelEn: 'Low Bun', rigStyle: 'woman_low_bun', genderHint: 'F'},
  {id: 7, labelAr: 'جدائل مزدوجة', labelEn: 'Twin Tails', rigStyle: 'girl_pigtails', genderHint: 'F'},
];

export const HAIR_COLOR_OPTIONS: ReadonlyArray<{
  id: number;
  labelAr: string;
  labelEn: string;
  hex: number;
  secondaryHex: number;
  swatch: string;
}> = [
  {id: 0, labelAr: 'أسود فاحم', labelEn: 'Jet Black', hex: 0x18181b, secondaryHex: 0x2d2d34, swatch: '#18181B'},
  {id: 1, labelAr: 'بني إسبريسو', labelEn: 'Espresso', hex: 0x362419, secondaryHex: 0x4f3626, swatch: '#3B281C'},
  {id: 2, labelAr: 'كستنائي', labelEn: 'Chestnut', hex: 0x5c3622, secondaryHex: 0x784a31, swatch: '#6B3F27'},
  {id: 3, labelAr: 'أشقر ذهبي', labelEn: 'Golden Blonde', hex: 0xb58d4c, secondaryHex: 0xd1aa69, swatch: '#C49A52'},
  {id: 4, labelAr: 'نحاسي أحمر', labelEn: 'Auburn Red', hex: 0x7a2f1f, secondaryHex: 0x99422e, swatch: '#8B3624'},
  {id: 5, labelAr: 'رمادي دخاني', labelEn: 'Ash Grey', hex: 0x646b75, secondaryHex: 0x858d99, swatch: '#6E7682'},
  {id: 6, labelAr: 'فضي أبيض', labelEn: 'Silver White', hex: 0xcbd2db, secondaryHex: 0xe2e8f0, swatch: '#CBD2DB'},
  {id: 7, labelAr: 'كحلي ليلي', labelEn: 'Midnight Blue', hex: 0x1d3152, secondaryHex: 0x2f4b7a, swatch: '#223B63'},
];

export const HIJAB_COLOR_OPTIONS: ReadonlyArray<{
  id: number;
  labelAr: string;
  labelEn: string;
  hex: number;
  trimHex: number;
  swatch: string;
}> = [
  {id: 0, labelAr: 'عاجي ناعم', labelEn: 'Soft Ivory', hex: 0xf2e9e4, trimHex: 0xcbbcb4, swatch: '#F2E9E4'},
  {id: 1, labelAr: 'أبيض طبي', labelEn: 'Clinic White', hex: 0xf8fafc, trimHex: 0xcbd5e1, swatch: '#F8FAFC'},
  {id: 2, labelAr: 'تركواز هادئ', labelEn: 'Sage Teal', hex: 0xcde3df, trimHex: 0x1e6060, swatch: '#CDE3DF'},
  {id: 3, labelAr: 'كحلي أنيق', labelEn: 'Navy Blue', hex: 0x1e304d, trimHex: 0x3b5984, swatch: '#1E304D'},
  {id: 4, labelAr: 'أسود ملكي', labelEn: 'Classic Black', hex: 0x1a1d24, trimHex: 0x3d4352, swatch: '#1A1D24'},
  {id: 5, labelAr: 'وردي ترابي', labelEn: 'Dusty Rose', hex: 0xc48b99, trimHex: 0x8e5262, swatch: '#C48B99'},
  {id: 6, labelAr: 'لافندر', labelEn: 'Lavender', hex: 0xd8d3ea, trimHex: 0x6c6394, swatch: '#D8D3EA'},
  {id: 7, labelAr: 'موكا دافئ', labelEn: 'Warm Mocha', hex: 0x9c826d, trimHex: 0x6b5645, swatch: '#9C826D'},
];

export const BODY_SHAPE_OPTIONS: ReadonlyArray<{
  id: PlayerBodyShape;
  labelAr: string;
  labelEn: string;
  scale: [number, number, number];
}> = [
  {id: 'slim', labelAr: 'نحيف', labelEn: 'Slim', scale: [0.91, 1.02, 0.91]},
  {id: 'average', labelAr: 'متوسط', labelEn: 'Average', scale: [1.0, 1.0, 1.0]},
  {id: 'athletic', labelAr: 'رياضي', labelEn: 'Athletic', scale: [1.07, 1.03, 1.04]},
  {id: 'broad', labelAr: 'عريض القوام', labelEn: 'Broad', scale: [1.14, 0.99, 1.13]},
];

export const FACE_SHAPE_OPTIONS: ReadonlyArray<{
  id: PlayerFaceShape;
  labelAr: string;
  labelEn: string;
  headScale: [number, number, number];
}> = [
  {id: 'oval', labelAr: 'بيضاوي', labelEn: 'Oval', headScale: [1.0, 1.02, 1.0]},
  {id: 'round', labelAr: 'دائري', labelEn: 'Round', headScale: [1.09, 0.95, 1.06]},
  {id: 'angular', labelAr: 'حادة / عريض', labelEn: 'Angular', headScale: [1.07, 1.0, 0.97]},
  {id: 'narrow', labelAr: 'طويل / نحيف', labelEn: 'Narrow', headScale: [0.91, 1.08, 0.96]},
];

export const FACIAL_HAIR_OPTIONS: ReadonlyArray<{
  id: PlayerFacialHair;
  labelAr: string;
  labelEn: string;
}> = [
  {id: 'none', labelAr: 'بدون', labelEn: 'Clean'},
  {id: 'stubble', labelAr: 'ذقن خفيف', labelEn: 'Stubble'},
  {id: 'mustache', labelAr: 'شارب', labelEn: 'Mustache'},
  {id: 'beard', labelAr: 'لحية مهذبة', labelEn: 'Beard'},
  {id: 'full_beard', labelAr: 'لحية وشارب', labelEn: 'Full Beard'},
];

export const GLASSES_OPTIONS: ReadonlyArray<{
  id: PlayerGlassesStyle;
  labelAr: string;
  labelEn: string;
}> = [
  {id: 'none', labelAr: 'بدون نظارة', labelEn: 'None'},
  {id: 'rect', labelAr: 'نظارة طبية مستطيلة', labelEn: 'Rectangular'},
  {id: 'round', labelAr: 'نظارة دائرية', labelEn: 'Round'},
];

export const OUTFIT_STYLE_OPTIONS: ReadonlyArray<{
  id: PlayerOutfitPreset;
  labelAr: string;
  labelEn: string;
  rigOutfit: OutfitStyle;
  defaultLongSleeves: boolean;
}> = [
  {id: 'scrubs_classic', labelAr: 'سكراب طبي', labelEn: 'Medical Scrubs', rigOutfit: 'polo_knit', defaultLongSleeves: false},
  {id: 'lab_coat', labelAr: 'معطف طبي مفتوح', labelEn: 'Open Lab Coat', rigOutfit: 'open_jacket', defaultLongSleeves: true},
  {id: 'oxford_clinic', labelAr: 'قميص عيادة رسمي', labelEn: 'Clinic Shirt', rigOutfit: 'oxford_shirt', defaultLongSleeves: true},
  {id: 'polo_uniform', labelAr: 'بولو رياضي', labelEn: 'Clinic Polo', rigOutfit: 'polo_knit', defaultLongSleeves: false},
  {id: 'knit_sweater', labelAr: 'كنزة محبوكة', labelEn: 'Knit Sweater', rigOutfit: 'crew_sweater', defaultLongSleeves: true},
  {id: 'modest_tunic', labelAr: 'تونيك طبي طويل', labelEn: 'Long Tunic', rigOutfit: 'modest_tunic', defaultLongSleeves: true},
  {id: 'cardigan_blouse', labelAr: 'كارديغان وبلوزة', labelEn: 'Cardigan Set', rigOutfit: 'cardigan_blouse', defaultLongSleeves: true},
];

export const TOP_COLOR_OPTIONS: ReadonlyArray<{
  id: number;
  labelAr: string;
  labelEn: string;
  hex: number;
  accentHex: number;
  innerHex: number;
  swatch: string;
}> = [
  {id: 0, labelAr: 'تركواز طبي', labelEn: 'Scrubs Teal', hex: 0x0f766e, accentHex: 0x0b5852, innerHex: 0xe6f7f5, swatch: '#0F766E'},
  {id: 1, labelAr: 'أبيض معطف', labelEn: 'Lab White', hex: 0xe8eef5, accentHex: 0xcbd5e1, innerHex: 0x1e3a5f, swatch: '#E8EEF5'},
  {id: 2, labelAr: 'أزرق جراحي', labelEn: 'Surgical Blue', hex: 0x2563a8, accentHex: 0x1a477d, innerHex: 0xf1f5f9, swatch: '#2563A8'},
  {id: 3, labelAr: 'كحلي عميق', labelEn: 'Deep Navy', hex: 0x1e2e4a, accentHex: 0x142036, innerHex: 0xdce6f2, swatch: '#1E2E4A'},
  {id: 4, labelAr: 'سماوي فاتح', labelEn: 'Sky Blue', hex: 0x6b93bd, accentHex: 0x4f769e, innerHex: 0xf8fafc, swatch: '#6B93BD'},
  {id: 5, labelAr: 'عنابي ملكي', labelEn: 'Royal Burgundy', hex: 0x722638, accentHex: 0x541a28, innerHex: 0xf4ecef, swatch: '#722638'},
  {id: 6, labelAr: 'زيتوني', labelEn: 'Clinical Olive', hex: 0x3f5e48, accentHex: 0x2d4534, innerHex: 0xedf2ee, swatch: '#3F5E48'},
  {id: 7, labelAr: 'رمادي فحمي', labelEn: 'Charcoal', hex: 0x333e4d, accentHex: 0x222a36, innerHex: 0xdbe3ec, swatch: '#333E4D'},
  {id: 8, labelAr: 'وردي هادئ', labelEn: 'Dusty Rose', hex: 0x9e5669, accentHex: 0x7d3f50, innerHex: 0xf8f0f2, swatch: '#9E5669'},
  {id: 9, labelAr: 'بنفسجي طبي', labelEn: 'Plum Scrubs', hex: 0x5c4f82, accentHex: 0x433863, innerHex: 0xf2f0fa, swatch: '#5C4F82'},
];

export const PANTS_COLOR_OPTIONS: ReadonlyArray<{
  id: number;
  labelAr: string;
  labelEn: string;
  hex: number;
  kind: 'slacks' | 'chinos' | 'jeans' | 'joggers';
  swatch: string;
}> = [
  {id: 0, labelAr: 'كحلي طبي', labelEn: 'Navy Slacks', hex: 0x1c283b, kind: 'slacks', swatch: '#1C283B'},
  {id: 1, labelAr: 'تركواز سكراب', labelEn: 'Teal Scrubs', hex: 0x0e5e58, kind: 'joggers', swatch: '#0E5E58'},
  {id: 2, labelAr: 'فحمي داكن', labelEn: 'Dark Charcoal', hex: 0x252b34, kind: 'slacks', swatch: '#252B34'},
  {id: 3, labelAr: 'جينز أزرق', labelEn: 'Denim Blue', hex: 0x2c4668, kind: 'jeans', swatch: '#2C4668'},
  {id: 4, labelAr: 'بيج كاكي', labelEn: 'Warm Khaki', hex: 0x9c8b72, kind: 'chinos', swatch: '#9C8B72'},
  {id: 5, labelAr: 'رمادي فاتح', labelEn: 'Stone Grey', hex: 0x626c78, kind: 'chinos', swatch: '#626C78'},
];

export const SHOE_COLOR_OPTIONS: ReadonlyArray<{
  id: number;
  labelAr: string;
  labelEn: string;
  upperHex: number;
  accentHex: number;
  soleHex: number;
  swatch: string;
}> = [
  {id: 0, labelAr: 'أبيض طبي', labelEn: 'Clinic White', upperHex: 0xe6ecf2, accentHex: 0x94a3b8, soleHex: 0xf8fafc, swatch: '#E6ECF2'},
  {id: 1, labelAr: 'أسود رياضي', labelEn: 'Stealth Black', upperHex: 0x1f242c, accentHex: 0x3b4452, soleHex: 0xe2e8f0, swatch: '#1F242C'},
  {id: 2, labelAr: 'كحلي', labelEn: 'Navy Runner', upperHex: 0x253854, accentHex: 0x182538, soleHex: 0xedf2f7, swatch: '#253854'},
  {id: 3, labelAr: 'بني جلد', labelEn: 'Leather Brown', upperHex: 0x4d3222, accentHex: 0x332015, soleHex: 0x261810, swatch: '#4D3222'},
  {id: 4, labelAr: 'تركواز رياضي', labelEn: 'Teal Accent', upperHex: 0x1c5c5c, accentHex: 0x0f3d3d, soleHex: 0xf1f5f9, swatch: '#1C5C5C'},
];

export const DEFAULT_PLAYER_SKIN: PlayerSkinConfig = {
  gender: 'M',
  bodyShape: 'average',
  faceShape: 'oval',
  skinTone: 1,
  eyeColor: 0,
  hairStyle: 0,
  hairColor: 0,
  hijabColor: 0,
  facialHair: 'none',
  glasses: 'none',
  earrings: false,
  outfitStyle: 'scrubs_classic',
  longSleeves: false,
  topColor: 0,
  pantsColor: 1,
  shoeColor: 0,
};

const BODY_SHAPES: PlayerBodyShape[] = ['slim', 'average', 'athletic', 'broad'];
const FACE_SHAPES: PlayerFaceShape[] = ['oval', 'round', 'angular', 'narrow'];
const FACIAL_HAIRS: PlayerFacialHair[] = ['none', 'stubble', 'mustache', 'beard', 'full_beard'];
const GLASSES_LIST: PlayerGlassesStyle[] = ['none', 'rect', 'round'];
const OUTFIT_LIST: PlayerOutfitPreset[] = [
  'scrubs_classic',
  'lab_coat',
  'oxford_clinic',
  'polo_uniform',
  'knit_sweater',
  'modest_tunic',
  'cardigan_blouse',
];

function clampIdx(val: unknown, max: number, fallback: number): number {
  const n = typeof val === 'number' ? Math.round(val) : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(max, n));
}

export function sanitizePlayerSkin(
  raw?: Partial<PlayerSkinConfig> | null
): PlayerSkinConfig {
  if (!raw || typeof raw !== 'object') return {...DEFAULT_PLAYER_SKIN};
  const gender: 'M' | 'F' = raw.gender === 'F' ? 'F' : 'M';
  const bodyShape: PlayerBodyShape = BODY_SHAPES.includes(
    raw.bodyShape as PlayerBodyShape
  )
    ? (raw.bodyShape as PlayerBodyShape)
    : 'average';
  const faceShape: PlayerFaceShape = FACE_SHAPES.includes(
    raw.faceShape as PlayerFaceShape
  )
    ? (raw.faceShape as PlayerFaceShape)
    : 'oval';
  const facialHair: PlayerFacialHair =
    gender === 'F'
      ? 'none'
      : FACIAL_HAIRS.includes(raw.facialHair as PlayerFacialHair)
        ? (raw.facialHair as PlayerFacialHair)
        : 'none';
  const glasses: PlayerGlassesStyle = GLASSES_LIST.includes(
    raw.glasses as PlayerGlassesStyle
  )
    ? (raw.glasses as PlayerGlassesStyle)
    : 'none';
  const outfitStyle: PlayerOutfitPreset = OUTFIT_LIST.includes(
    raw.outfitStyle as PlayerOutfitPreset
  )
    ? (raw.outfitStyle as PlayerOutfitPreset)
    : gender === 'F'
      ? 'modest_tunic'
      : 'scrubs_classic';

  return {
    gender,
    bodyShape,
    faceShape,
    skinTone: clampIdx(raw.skinTone, SKIN_TONE_OPTIONS.length - 1, 1),
    eyeColor: clampIdx(raw.eyeColor, EYE_COLOR_OPTIONS.length - 1, 0),
    hairStyle: clampIdx(
      raw.hairStyle,
      HAIR_STYLE_OPTIONS.length - 1,
      gender === 'F' ? 4 : 0
    ),
    hairColor: clampIdx(raw.hairColor, HAIR_COLOR_OPTIONS.length - 1, 0),
    hijabColor: clampIdx(raw.hijabColor, HIJAB_COLOR_OPTIONS.length - 1, 0),
    facialHair,
    glasses,
    earrings: Boolean(raw.earrings),
    outfitStyle,
    longSleeves:
      typeof raw.longSleeves === 'boolean'
        ? raw.longSleeves
        : outfitStyle !== 'scrubs_classic' && outfitStyle !== 'polo_uniform',
    topColor: clampIdx(raw.topColor, TOP_COLOR_OPTIONS.length - 1, 0),
    pantsColor: clampIdx(raw.pantsColor, PANTS_COLOR_OPTIONS.length - 1, 1),
    shoeColor: clampIdx(raw.shoeColor, SHOE_COLOR_OPTIONS.length - 1, 0),
  };
}

export function encodeSkinCompact(skin: PlayerSkinConfig): string {
  const s = sanitizePlayerSkin(skin);
  const bIdx = Math.max(0, BODY_SHAPES.indexOf(s.bodyShape));
  const fIdx = Math.max(0, FACE_SHAPES.indexOf(s.faceShape));
  const fhIdx = Math.max(0, FACIAL_HAIRS.indexOf(s.facialHair));
  const glIdx = Math.max(0, GLASSES_LIST.indexOf(s.glasses));
  const outIdx = Math.max(0, OUTFIT_LIST.indexOf(s.outfitStyle));
  return [
    s.gender,
    bIdx,
    fIdx,
    s.skinTone,
    s.eyeColor,
    s.hairStyle,
    s.hairColor,
    s.hijabColor,
    fhIdx,
    glIdx,
    s.earrings ? '1' : '0',
    outIdx,
    s.longSleeves ? '1' : '0',
    s.topColor,
    s.pantsColor,
    s.shoeColor,
  ].join('');
}

export function decodeSkinCompact(compact: string): PlayerSkinConfig | null {
  if (!compact || compact.length < 16) return null;
  const g = compact[0];
  if (g !== 'M' && g !== 'F') return null;
  const digit = (i: number) => parseInt(compact[i], 10);
  if (
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].some((i) =>
      Number.isNaN(digit(i))
    )
  ) {
    return null;
  }
  return sanitizePlayerSkin({
    gender: g,
    bodyShape: BODY_SHAPES[digit(1)] ?? 'average',
    faceShape: FACE_SHAPES[digit(2)] ?? 'oval',
    skinTone: digit(3),
    eyeColor: digit(4),
    hairStyle: digit(5),
    hairColor: digit(6),
    hijabColor: digit(7),
    facialHair: FACIAL_HAIRS[digit(8)] ?? 'none',
    glasses: GLASSES_LIST[digit(9)] ?? 'none',
    earrings: digit(10) === 1,
    outfitStyle: OUTFIT_LIST[digit(11)] ?? 'scrubs_classic',
    longSleeves: digit(12) === 1,
    topColor: digit(13),
    pantsColor: digit(14),
    shoeColor: digit(15),
  });
}

export function skinConfigToVisualProfile(skinRaw: PlayerSkinConfig): {
  profile: PatientVisualProfile;
  bodyScale: [number, number, number];
  headScale: [number, number, number];
} {
  const s = sanitizePlayerSkin(skinRaw);
  const skinEntry = SKIN_TONE_OPTIONS[s.skinTone] ?? SKIN_TONE_OPTIONS[1];
  const eyeEntry = EYE_COLOR_OPTIONS[s.eyeColor] ?? EYE_COLOR_OPTIONS[0];
  const hairStyleEntry = HAIR_STYLE_OPTIONS[s.hairStyle] ?? HAIR_STYLE_OPTIONS[0];
  const hairColorEntry = HAIR_COLOR_OPTIONS[s.hairColor] ?? HAIR_COLOR_OPTIONS[0];
  const hijabEntry = HIJAB_COLOR_OPTIONS[s.hijabColor] ?? HIJAB_COLOR_OPTIONS[0];
  const outfitEntry =
    OUTFIT_STYLE_OPTIONS.find((o) => o.id === s.outfitStyle) ??
    OUTFIT_STYLE_OPTIONS[0];
  const topEntry = TOP_COLOR_OPTIONS[s.topColor] ?? TOP_COLOR_OPTIONS[0];
  const pantsEntry = PANTS_COLOR_OPTIONS[s.pantsColor] ?? PANTS_COLOR_OPTIONS[0];
  const shoeEntry = SHOE_COLOR_OPTIONS[s.shoeColor] ?? SHOE_COLOR_OPTIONS[0];
  const bodyEntry =
    BODY_SHAPE_OPTIONS.find((b) => b.id === s.bodyShape) ?? BODY_SHAPE_OPTIONS[1];
  const faceEntry =
    FACE_SHAPE_OPTIONS.find((f) => f.id === s.faceShape) ?? FACE_SHAPE_OPTIONS[0];

  const isFemale = s.gender === 'F';
  const hasBeard =
    !isFemale && (s.facialHair === 'beard' || s.facialHair === 'full_beard');
  const hasMustache =
    !isFemale &&
    (s.facialHair === 'mustache' || s.facialHair === 'full_beard');
  const hasStubble = !isFemale && s.facialHair === 'stubble';

  const compactKey = encodeSkinCompact(s);
  const profile: PatientVisualProfile = {
    cacheKey: `custom_tech_${compactKey}`,
    category: isFemale ? 'woman' : 'man',
    isSenior: false,
    isPediatric: false,
    isFemale,
    outfitStyle: outfitEntry.rigOutfit,
    hairStyle: hairStyleEntry.rigStyle,
    hasLongSleeves: s.longSleeves,
    hasTailoredCollar:
      s.outfitStyle === 'oxford_clinic' ||
      s.outfitStyle === 'lab_coat' ||
      s.outfitStyle === 'polo_uniform',
    hasHood: false,
    hasCrewNeckRib:
      s.outfitStyle === 'knit_sweater' || s.outfitStyle === 'scrubs_classic',
    hasBelt: s.outfitStyle === 'oxford_clinic',
    hasTunicSkirt:
      s.outfitStyle === 'modest_tunic' || s.outfitStyle === 'cardigan_blouse',
    hasBeard,
    hasMustache,
    hasStubble,
    hasGlasses: s.glasses !== 'none',
    glassesStyle: s.glasses === 'round' ? 'round' : 'rect',
    hasEarrings: s.earrings,
    skinHex: skinEntry.skinHex,
    lipHex: skinEntry.lipHex,
    irisHex: eyeEntry.hex,
    hairHex: hairColorEntry.hex,
    hairSecondaryHex: hairColorEntry.secondaryHex,
    topHex: topEntry.hex,
    sleeveHex: topEntry.hex,
    innerTeeHex: topEntry.innerHex,
    accentHex: topEntry.accentHex,
    pantsHex: pantsEntry.hex,
    pantsKind: pantsEntry.kind,
    hijabHex: hijabEntry.hex,
    hijabTrimHex: hijabEntry.trimHex,
    hairAccessoryHex: topEntry.accentHex,
    shoeUpperHex: shoeEntry.upperHex,
    shoeAccentHex: shoeEntry.accentHex,
    shoeSoleHex: shoeEntry.soleHex,
    beltHex: 0x261d17,
  };

  return {
    profile,
    bodyScale: bodyEntry.scale,
    headScale: faceEntry.headScale,
  };
}

export function getSkinStorageKey(uid?: string | null): string {
  return uid ? `clinic_player_skin_v1_${uid}` : 'clinic_player_skin_v1_guest';
}

export function readStoredPlayerSkin(uid?: string | null): {
  skin: PlayerSkinConfig;
  confirmed: boolean;
} {
  if (typeof window === 'undefined') {
    return {skin: {...DEFAULT_PLAYER_SKIN}, confirmed: false};
  }
  try {
    const raw = window.localStorage.getItem(getSkinStorageKey(uid));
    if (!raw) return {skin: {...DEFAULT_PLAYER_SKIN}, confirmed: false};
    const parsed = JSON.parse(raw) as {
      skin?: Partial<PlayerSkinConfig>;
      confirmed?: boolean;
    };
    return {
      skin: sanitizePlayerSkin(parsed.skin),
      confirmed: Boolean(parsed.confirmed),
    };
  } catch {
    return {skin: {...DEFAULT_PLAYER_SKIN}, confirmed: false};
  }
}

export function writeStoredPlayerSkin(
  uid: string | null | undefined,
  skin: PlayerSkinConfig,
  confirmed = true
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getSkinStorageKey(uid),
      JSON.stringify({skin: sanitizePlayerSkin(skin), confirmed})
    );
  } catch {
    // Ignore storage quota issues
  }
}
