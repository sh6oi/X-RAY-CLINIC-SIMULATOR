import React, {createContext, useContext, useEffect, useState} from 'react';
import type {
  BodyRegion,
  BodySide,
  Language,
  Modality,
  PatientPosture,
  ProjectionType,
  UpgradeId,
} from '../types/radiology';

const LANG_STORAGE_KEY = 'radiology_clinic_lang_v1';

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'ar',
  setLang: () => {},
  toggleLang: () => {},
});

export const LanguageProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const toggleLang = () => setLang(lang === 'ar' ? 'en' : 'ar');

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  return (
    <LanguageContext.Provider value={{lang, setLang, toggleLang}}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export const DESIGNER_INSTAGRAM_URL =
  'https://www.instagram.com/mojtabakr1.sc?gwpx=bXR0YjM1MzJ0NmE0';

export const BILATERAL_REGIONS: ReadonlySet<BodyRegion> = new Set<BodyRegion>([
  'ribs',
  'shoulder',
  'clavicle',
  'humerus',
  'elbow',
  'forearm',
  'wrist',
  'hand',
  'hip',
  'femur',
  'knee',
  'tibia_fibula',
  'ankle',
  'foot',
  'toes',
]);

export function isBilateralRegion(region: BodyRegion): boolean {
  return BILATERAL_REGIONS.has(region);
}

export const SIDE_LABELS_I18N: Record<Language, Record<BodySide, string>> = {
  ar: {
    RIGHT: 'الجانب الأيمن (Right R)',
    LEFT: 'الجانب الأيسر (Left L)',
    NONE: 'محوري / ثنائي',
  },
  en: {
    RIGHT: 'Right (R)',
    LEFT: 'Left (L)',
    NONE: 'Midline / Bilateral',
  },
};

export const SIDE_SHORT_I18N: Record<Language, Record<BodySide, string>> = {
  ar: {
    RIGHT: 'أيمن (R)',
    LEFT: 'أيسر (L)',
    NONE: '',
  },
  en: {
    RIGHT: 'Right (R)',
    LEFT: 'Left (L)',
    NONE: '',
  },
};

export const REGION_LABELS_I18N: Record<Language, Record<BodyRegion, string>> = {
  ar: {
    head: 'الجمجمة (Skull)',
    facial_bones: 'عظام الوجه (Facial bones)',
    nasal_bones: 'الأنف (Nasal bones)',
    soft_tissue_neck: 'العنق (Soft tissue neck)',
    cervical: 'الفقرات العنقية (C-spine)',
    thoracic: 'الفقرات الصدرية (T-spine)',
    lumbar: 'الفقرات القطنية (L-spine)',
    chest: 'الصدر (Chest)',
    ribs: 'الأضلاع (Ribs)',
    abdomen: 'البطن (Abdomen)',
    kidney: 'الكلى (Kidneys · سونار)',
    pregnancy_abdomen: 'البطن للحوامل (Obstetric · سونار)',
    liver_gallbladder: 'الكبد والمرارة (Liver & GB · سونار)',
    thyroid: 'الغدة الدرقية (Thyroid · سونار)',
    cardiac_echo: 'إيكو القلب (Cardiac Echo · سونار)',
    pelvis_bladder: 'الحوض والمثانة (Pelvis & Bladder · سونار)',
    shoulder: 'الكتف (Shoulder)',
    clavicle: 'الترقوة (Clavicle)',
    humerus: 'عظمة العضد (Humerus)',
    elbow: 'مفصل الكوع (Elbow)',
    forearm: 'عظمة الساعد (Forearm)',
    wrist: 'مفصل الرسغ (Wrist)',
    hand: 'اليد (Hand)',
    pelvis: 'الحوض (Pelvis)',
    hip: 'مفصل الورك (Hip)',
    femur: 'عظمة الفخذ (Femur)',
    knee: 'مفصل الركبة (Knee)',
    tibia_fibula: 'عظمة الساق (Tibia/Fibula)',
    ankle: 'مفصل الكاحل (Ankle)',
    foot: 'القدم (Foot)',
    toes: 'أصابع القدم (Toes)',
    sacrum_coccyx: 'العجز والعصعص (Sacrum/Coccyx)',
  },
  en: {
    head: 'Skull (AP/PA & Lateral)',
    facial_bones: 'Facial Bones',
    nasal_bones: 'Nasal Bones',
    soft_tissue_neck: 'Soft Tissue Neck',
    cervical: 'Cervical Spine (C-spine)',
    thoracic: 'Thoracic Spine (T-spine)',
    lumbar: 'Lumbar Spine (L-spine)',
    chest: 'Chest',
    ribs: 'Ribs',
    abdomen: 'Abdomen',
    kidney: 'Kidneys (Renal Ultrasound)',
    pregnancy_abdomen: 'Pregnancy Abdomen (Obstetric US)',
    liver_gallbladder: 'Liver & Gallbladder (Ultrasound)',
    thyroid: 'Thyroid Gland (Linear Ultrasound)',
    cardiac_echo: 'Cardiac Echo (Phased Ultrasound)',
    pelvis_bladder: 'Pelvis & Bladder (Ultrasound)',
    shoulder: 'Shoulder',
    clavicle: 'Clavicle',
    humerus: 'Humerus',
    elbow: 'Elbow Joint',
    forearm: 'Forearm',
    wrist: 'Wrist Joint',
    hand: 'Hand',
    pelvis: 'Pelvis',
    hip: 'Hip Joint',
    femur: 'Femur',
    knee: 'Knee Joint',
    tibia_fibula: 'Tibia / Fibula',
    ankle: 'Ankle Joint',
    foot: 'Foot',
    toes: 'Toes',
    sacrum_coccyx: 'Sacrum / Coccyx',
  },
};

export const REGION_SHORT_I18N: Record<Language, Record<BodyRegion, string>> = {
  ar: {
    head: 'الجمجمة',
    facial_bones: 'عظام الوجه',
    nasal_bones: 'الأنف',
    soft_tissue_neck: 'العنق الرخوة',
    cervical: 'العنقية',
    thoracic: 'الصدرية',
    lumbar: 'القطنية',
    chest: 'الصدر',
    ribs: 'الأضلاع',
    abdomen: 'البطن',
    kidney: 'الكلى',
    pregnancy_abdomen: 'بطن الحامل',
    liver_gallbladder: 'الكبد والمرارة',
    thyroid: 'الغدة الدرقية',
    cardiac_echo: 'إيكو القلب',
    pelvis_bladder: 'الحوض والمثانة',
    shoulder: 'الكتف',
    clavicle: 'الترقوة',
    humerus: 'العضد',
    elbow: 'الكوع',
    forearm: 'الساعد',
    wrist: 'الرسغ',
    hand: 'اليد',
    pelvis: 'الحوض',
    hip: 'الورك',
    femur: 'الفخذ',
    knee: 'الركبة',
    tibia_fibula: 'الساق',
    ankle: 'الكاحل',
    foot: 'القدم',
    toes: 'أصابع القدم',
    sacrum_coccyx: 'العجز والعصعص',
  },
  en: {
    head: 'Skull',
    facial_bones: 'Facial',
    nasal_bones: 'Nasal',
    soft_tissue_neck: 'Soft Neck',
    cervical: 'C-spine',
    thoracic: 'T-spine',
    lumbar: 'L-spine',
    chest: 'Chest',
    ribs: 'Ribs',
    abdomen: 'Abdomen',
    kidney: 'Kidneys',
    pregnancy_abdomen: 'Obstetric',
    liver_gallbladder: 'Liver & GB',
    thyroid: 'Thyroid',
    cardiac_echo: 'Cardiac Echo',
    pelvis_bladder: 'Pelvis/Bladder',
    shoulder: 'Shoulder',
    clavicle: 'Clavicle',
    humerus: 'Humerus',
    elbow: 'Elbow',
    forearm: 'Forearm',
    wrist: 'Wrist',
    hand: 'Hand',
    pelvis: 'Pelvis',
    hip: 'Hip',
    femur: 'Femur',
    knee: 'Knee',
    tibia_fibula: 'Tibia/Fibula',
    ankle: 'Ankle',
    foot: 'Foot',
    toes: 'Toes',
    sacrum_coccyx: 'Sacrum/Coccyx',
  },
};

export function formatRegionWithSide(
  region: BodyRegion,
  side: BodySide | undefined,
  lang: Language,
  short = false
): string {
  const base = short ? REGION_SHORT_I18N[lang][region] : REGION_LABELS_I18N[lang][region];
  if (!isBilateralRegion(region) || !side || side === 'NONE') {
    return base;
  }
  const sideLabel = SIDE_SHORT_I18N[lang][side];
  return `${base} — ${sideLabel}`;
}

export interface RegionGroupDef {
  id: 'head_neck' | 'spine_torso' | 'upper_limb' | 'lower_limb';
  titleAr: string;
  titleEn: string;
  regions: BodyRegion[];
}

export const REGION_GROUPS: RegionGroupDef[] = [
  {
    id: 'head_neck',
    titleAr: 'الرأس والوجه والعنق',
    titleEn: 'Head, Face & Neck',
    regions: ['head', 'facial_bones', 'nasal_bones', 'soft_tissue_neck', 'cervical'],
  },
  {
    id: 'spine_torso',
    titleAr: 'الصدر والعمود والبطن والحوض',
    titleEn: 'Thorax, Spine, Abdomen & Pelvis',
    regions: ['chest', 'ribs', 'thoracic', 'lumbar', 'abdomen', 'pelvis', 'sacrum_coccyx'],
  },
  {
    id: 'upper_limb',
    titleAr: 'الطرف العلوي (يمين / يسار)',
    titleEn: 'Upper Extremity (Right / Left)',
    regions: ['clavicle', 'shoulder', 'humerus', 'elbow', 'forearm', 'wrist', 'hand'],
  },
  {
    id: 'lower_limb',
    titleAr: 'الطرف السفلي (يمين / يسار)',
    titleEn: 'Lower Extremity (Right / Left)',
    regions: ['hip', 'femur', 'knee', 'tibia_fibula', 'ankle', 'foot', 'toes'],
  },
];

export const POSTURE_SHORT_I18N: Record<
  Language,
  Record<PatientPosture, string>
> = {
  ar: {
    ERECT_PA: 'Erect PA',
    ERECT_AP: 'Erect AP',
    ERECT_LEFT_LAT: 'Erect Left Lateral',
    ERECT_RIGHT_LAT: 'Erect Right Lateral',
    ERECT_RAO: 'Erect RAO',
    ERECT_LAO: 'Erect LAO',
    SUPINE: 'Supine',
    PRONE: 'Prone',
    TABLE_LEFT_LAT: 'Table Left Lateral',
    TABLE_RIGHT_LAT: 'Table Right Lateral',
    TABLE_RPO: 'Table RPO',
    TABLE_LPO: 'Table LPO',
  },
  en: {
    ERECT_PA: 'Erect PA',
    ERECT_AP: 'Erect AP',
    ERECT_LEFT_LAT: 'Erect Left Lateral',
    ERECT_RIGHT_LAT: 'Erect Right Lateral',
    ERECT_RAO: 'Erect RAO',
    ERECT_LAO: 'Erect LAO',
    SUPINE: 'Supine',
    PRONE: 'Prone',
    TABLE_LEFT_LAT: 'Table Left Lateral',
    TABLE_RIGHT_LAT: 'Table Right Lateral',
    TABLE_RPO: 'Table RPO',
    TABLE_LPO: 'Table LPO',
  },
};

export const POSTURE_LABELS_I18N: Record<
  Language,
  Record<PatientPosture, string>
> = {
  ar: {
    SUPINE: 'Supine (On Back)',
    PRONE: 'Prone (On Stomach)',
    TABLE_LEFT_LAT: 'Table Left Lateral',
    TABLE_RIGHT_LAT: 'Table Right Lateral',
    TABLE_RPO: 'Table Right Posterior Oblique (RPO 45°)',
    TABLE_LPO: 'Table Left Posterior Oblique (LPO 45°)',
    ERECT_PA: 'Erect · PA Standing',
    ERECT_AP: 'Erect · AP Standing',
    ERECT_LEFT_LAT: 'Erect · Left Lateral',
    ERECT_RIGHT_LAT: 'Erect · Right Lateral',
    ERECT_RAO: 'Erect · Right Anterior Oblique (RAO 45°)',
    ERECT_LAO: 'Erect · Left Anterior Oblique (LAO 45°)',
  },
  en: {
    SUPINE: 'Supine (On Back)',
    PRONE: 'Prone (On Stomach)',
    TABLE_LEFT_LAT: 'Table Left Lateral',
    TABLE_RIGHT_LAT: 'Table Right Lateral',
    TABLE_RPO: 'Table Right Posterior Oblique (RPO 45°)',
    TABLE_LPO: 'Table Left Posterior Oblique (LPO 45°)',
    ERECT_PA: 'Erect · PA Standing',
    ERECT_AP: 'Erect · AP Standing',
    ERECT_LEFT_LAT: 'Erect · Left Lateral',
    ERECT_RIGHT_LAT: 'Erect · Right Lateral',
    ERECT_RAO: 'Erect · Right Anterior Oblique (RAO 45°)',
    ERECT_LAO: 'Erect · Left Anterior Oblique (LAO 45°)',
  },
};

export const PROJECTION_LABELS_I18N: Record<
  Language,
  Record<ProjectionType, string>
> = {
  ar: {
    PA: 'خلفي-أمامي (PA)',
    AP: 'أمامي-خلفي (AP)',
    LATERAL: 'جانبي (Lateral)',
    OBLIQUE: 'مائل (Oblique 45°)',
    AXIAL: 'مقطعي محوري (Axial)',
    SAGITTAL: 'رنين سهمي (Sagittal)',
    SONOGRAM: 'سونار بالموجات فوق الصوتية (B-Mode)',
  },
  en: {
    PA: 'Posteroanterior (PA)',
    AP: 'Anteroposterior (AP)',
    LATERAL: 'Lateral View',
    OBLIQUE: 'Oblique View (45°)',
    AXIAL: 'Axial CT Slice',
    SAGITTAL: 'Sagittal MRI',
    SONOGRAM: 'Ultrasound Sonogram (B-Mode)',
  },
};

export const MODALITY_LABELS_I18N: Record<Language, Record<Modality, string>> = {
  ar: {
    XRAY: 'أشعة سينية',
    CT: 'أشعة مقطعية CT',
    MRI: 'رنين مغناطيسي MRI',
    ULTRASOUND: 'جهاز السونار (US)',
  },
  en: {
    XRAY: 'X-Ray Radiography',
    CT: 'CT Scan',
    MRI: 'MRI Scan',
    ULTRASOUND: 'Ultrasound (US)',
  },
};

export const RANK_TITLES_I18N: Record<Language, Record<string, string>> = {
  ar: {
    starter: 'عيادة أشعة ناشئة',
    neighborhood: 'عيادة حي معتمدة',
    specialized: 'مركز الأشعة التخصصي',
    diagnostic_hub: 'مجمع التصوير الطبي المتكامل',
    medical_empire: 'صرح التصوير التشخيصي الرائد',
  },
  en: {
    starter: 'Starter Radiology Clinic',
    neighborhood: 'Certified Local Clinic',
    specialized: 'Specialized Imaging Center',
    diagnostic_hub: 'Diagnostic Imaging Complex',
    medical_empire: 'Premier Medical Imaging Hub',
  },
};

export const UPGRADE_EN: Record<
  UpgradeId,
  {title: string; description: string; benefit: string}
> = {
  lead_shield: {
    title: 'Lead Apron & Gonadal Shield',
    description:
      'Provides protective lead shielding for patients during exposure, adding +$1 safety bonus per exam plus $60 instant install grant.',
    benefit: '+$1 safety/exam · +$60 grant',
  },
  area_radiation_monitor: {
    title: 'Wall Radiation Area Monitor',
    description:
      'Digital radiation detector continuously tracks room dose levels, adding +$1 per exam plus $85 install bonus.',
    benefit: 'Monitoring + $1/exam · +$85 grant',
  },
  dosimeter_badge: {
    title: 'Digital Personal Dosimeter',
    description:
      'Displays live kVp & mAs protocol alignment inside the console and adds +$1 safety bonus per exam plus $100 install reward.',
    benefit: 'Live guide + $1/exam · +$100 grant',
  },
  thyroid_collar: {
    title: 'Thyroid Collar & Lead Eyewear',
    description:
      'Extra radiation protection for neck and eyes against scatter radiation, adding +$1 safety per exam plus $130 install reward.',
    benefit: '+$1 safety/exam · +$130 grant',
  },
  lead_glass_barrier: {
    title: 'Heavy Lead-Glass Control Shield',
    description:
      'Reinforced high-density leaded glass window shields the booth from scatter, adding +$2 safety per exam plus $160 reward.',
    benefit: '+$2 booth safety/exam · +$160 grant',
  },
  auto_processor: {
    title: 'Automatic Film Processor',
    description:
      'Faster film processing inside the CR reader with sharper diagnostic contrast, +$1 accuracy bonus per exam, and $180 grant.',
    benefit: 'Faster CR + $1/exam · +$180 grant',
  },
  immobilization_kit: {
    title: 'Immobilization Wedges & Pads',
    description:
      'Reduces patient motion and widens kVp/mAs tolerance margins, adding +$1 quality per exam plus $210 install grant.',
    benefit: 'Wider tolerance + $1/exam · +$210 grant',
  },
  bucky_grid: {
    title: 'Anti-Scatter Carbon Bucky Grid',
    description:
      'Absorbs secondary scatter radiation for crisp bone contrast, widens exposure margins, and adds +$1 quality per exam plus $230 grant.',
    benefit: 'Anti-scatter + $1/exam · +$230 grant',
  },
  collimator_laser: {
    title: 'Precision Laser Collimator',
    description:
      'Crisp laser crosshair field alignment lowers scatter and boosts diagnostic score by +$1 per exam plus $260 install reward.',
    benefit: 'Laser alignment + $1/exam · +$260 grant',
  },
  protocol_assist: {
    title: 'Smart Protocol Auto-Calibrator',
    description:
      'Adds one-tap Auto-Calibrate for both X-Ray & Ultrasound, plus +$1 accuracy bonus per exam and $300 install reward.',
    benefit: 'Auto-Tune + $1/exam · +$300 grant',
  },
  aec_sensor: {
    title: 'Automatic Exposure Control (AEC)',
    description:
      'Three-field ionization sensor prevents under/overexposed films and adds +$2 quality per exam plus $350 install grant.',
    benefit: 'Smart AEC + $2/exam · +$350 grant',
  },
  waiting_room: {
    title: 'Waiting Room Expansion',
    description:
      'Increases clinic waiting room capacity to 6 seats and boosts daily visitors to 20–25 patients plus $400 expansion bonus.',
    benefit: '20–25 pts/day · +$400 grant',
  },
  ergonomic_table_pad: {
    title: 'Radiolucent Memory-Foam Table Pad',
    description:
      'Ergonomic X-ray table mattress stabilizes positioning cleanly and adds +$2 comfort & quality bonus per exam plus $420 reward.',
    benefit: 'Comfort + $2/exam · +$420 grant',
  },
  tube_cooler: {
    title: 'High-Capacity Tube Cooling',
    description:
      'Cuts X-ray tube heat load and speeds up exposure & CR processing by 40% (+$2 efficiency per exam + $460 install reward).',
    benefit: 'Faster cycle + $2/exam · +$460 grant',
  },
  hepa_sterilizer: {
    title: 'Medical HEPA & UV-C Air Sterilizer',
    description:
      'Hospital-grade air purification keeps X-Ray & Ultrasound suites sterile and boosts care rating by +$2/exam + $520 grant.',
    benefit: '+$2 hygiene/exam · +$520 grant',
  },
  dry_laser_printer: {
    title: 'Dry Laser Medical Imager',
    description:
      'High-contrast medical dry film printing for patients, increasing every X-Ray & Ultrasound fee by +$2/exam + $600 grant.',
    benefit: '+$2 print fee/exam · +$600 grant',
  },
  ai_pacs: {
    title: 'Dual-Monitor AI PACS Suite',
    description:
      'Advanced diagnostic workstation boosts image review precision and adds +$2 per completed exam plus $780 install bonus.',
    benefit: '+$2 diagnostic/exam · +$780 grant',
  },
  teleradiology_link: {
    title: 'Encrypted Teleradiology Hub',
    description:
      'Real-time consultant radiologist reporting link adds +$2 specialist consultation bonus per exam plus $920 install reward.',
    benefit: '+$2 specialist/exam · +$920 grant',
  },
  digital_dr: {
    title: 'Digital Radiography Flat-Panel (DR)',
    description:
      'Upgrade from CR to full Digital DR! Zero film consumption, instant PC transfer, +$2 per X-Ray exam + $1,050 install reward!',
    benefit: 'Instant DR · +$2/exam · +$1,050 grant',
  },
  vip_lounge: {
    title: 'VIP Patient Comfort Lounge',
    description:
      'Luxury patient waiting suite with calm ambiance and hospitality, adding +$2 revenue per exam plus $1,250 grand-opening bonus!',
    benefit: '+$2 VIP/exam · +$1,250 grant',
  },
  ct_scanner: {
    title: '64-Slice CT Scanner Suite',
    description:
      'For the locked CT Scanner Room — currently unavailable for purchase (Coming Soon).',
    benefit: 'Unavailable · Coming Soon',
  },
  mri_suite: {
    title: '1.5T MRI Imaging Suite',
    description:
      'For the locked MRI Suite — currently unavailable for purchase (Coming Soon).',
    benefit: 'Unavailable · Coming Soon',
  },
  assistant_tech: {
    title: 'Hire Assistant Radiographer',
    description:
      'Assistant Radiographer staffing option — currently unavailable for purchase (Coming Soon).',
    benefit: 'Unavailable · Coming Soon',
  },
};
