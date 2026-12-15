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
  rolling_lead_barrier: {
    title: 'Mobile Rolling Lead Barrier',
    description:
      'Wheeled 2.0mm lead-equivalent mobile shield protects staff during bedside and upright exposures (+$1 safety/X-Ray + $80 grant).',
    benefit: '+$1 safety/X-Ray · +$80 grant',
  },
  pediatric_gonadal_set: {
    title: 'Pediatric Protective Shield Set',
    description:
      'Contoured child-sized gonadal and thyroid shields safeguard young patients (+$1 safety/X-Ray + $100 grant).',
    benefit: '+$1 pediatric safety · +$100 grant',
  },
  door_interlock_beacon: {
    title: 'Door Interlock & X-Ray Beacon',
    description:
      'Automatic room door interlock with illuminated exposure warning beacon (+$1 safety/X-Ray + $130 grant).',
    benefit: '+$1 safety/X-Ray · +$130 grant',
  },
  barium_wall_lining: {
    title: 'Barium Plaster Wall Shielding',
    description:
      'High-density barium sulfate wall lining blocks structural scatter leakage (+$2 safety/X-Ray + $200 grant).',
    benefit: '+$2 safety/X-Ray · +$200 grant',
  },
  digital_dap_meter: {
    title: 'Digital DAP Dose Area Meter',
    description:
      'Tube-mounted chamber logs Dose Area Product accurately for every exposure (+$2 safety/X-Ray + $250 grant).',
    benefit: '+$2 dose audit/X-Ray · +$250 grant',
  },
  wireless_scatter_pod: {
    title: 'Wireless Scatter Telemetry Pod',
    description:
      'Multi-point wireless scatter sensors alert operators to secondary radiation zones (+$2 safety/X-Ray + $320 grant).',
    benefit: '+$2 scatter telemetry · +$320 grant',
  },
  ceiling_acrylic_shield: {
    title: 'Suspended Lead-Acrylic Shield',
    description:
      'Articulated ceiling-hung transparent lead glass shield for upper-body protection (+$2 safety/X-Ray + $410 grant).',
    benefit: '+$2 shield/X-Ray · +$410 grant',
  },
  dose_audit_logger: {
    title: 'Automated Radiation Audit System',
    description:
      'Continuous patient radiation dose compliance archiving and threshold alerts (+$3 safety/X-Ray + $530 grant).',
    benefit: '+$3 safety/X-Ray · +$530 grant',
  },
  negative_pressure_lock: {
    title: 'Negative-Pressure Isolation Lock',
    description:
      'Hospital-grade airlock maintains sterile airflow across X-Ray & Ultrasound suites (+$3 safety/exam + $720 grant).',
    benefit: '+$3 safety/exam · +$720 grant',
  },
  rad_decon_station: {
    title: 'Radiation Safety & Decon Kit',
    description:
      'Emergency radiation monitoring & clinic decontamination response station (+$4 safety/X-Ray + $950 grant).',
    benefit: '+$4 safety/X-Ray · +$950 grant',
  },
  hospital_faraday_vault: {
    title: 'Full-Room Lead & RF Vault',
    description:
      'Complete architectural lead & electromagnetic shielding upgrade for all imaging rooms (+$4 safety/exam + $1,450 grant).',
    benefit: '+$4 shielding/exam · +$1,450 grant',
  },
  wireless_footswitch: {
    title: 'Dual-Pedal Wireless Footswitch',
    description:
      'Hands-free wireless prep and exposure pedal speeds up positioning (+$1 quality/exam + $75 grant).',
    benefit: '+$1 workflow/exam · +$75 grant',
  },
  digital_angle_caliper: {
    title: 'Digital Beam Angle Caliper',
    description:
      'Precision digital inclinometer ensures exact X-ray tube angulation (+$1 quality/X-Ray + $120 grant).',
    benefit: '+$1 angle precision · +$120 grant',
  },
  heated_gel_warmer: {
    title: 'Dual-Bay Ultrasound Gel Warmer',
    description:
      'Maintains body-temperature acoustic gel for clearer ultrasound coupling (+$2 quality/US + $160 grant).',
    benefit: '+$2 quality/US · +$160 grant',
  },
  carbon_floating_table: {
    title: 'Motorized Carbon Floating Table',
    description:
      'Low-attenuation carbon-fiber table glides smoothly in 4 directions (+$2 quality/X-Ray + $240 grant).',
    benefit: '+$2 clarity/X-Ray · +$240 grant',
  },
  dual_track_suspension: {
    title: 'Ceiling Tube Suspension Servo',
    description:
      'Counterbalanced overhead rail crane aligns effortlessly to wall and table buckys (+$2 quality/X-Ray + $300 grant).',
    benefit: '+$2 speed/X-Ray · +$300 grant',
  },
  panel_battery_dock: {
    title: 'Rapid Panel Charging Dock',
    description:
      'Zero-downtime fast charger keeps wireless imaging detectors at peak readiness (+$2 quality/X-Ray + $370 grant).',
    benefit: '+$2 readiness/X-Ray · +$370 grant',
  },
  cassette_barcode_hub: {
    title: 'RFID Cassette Barcode Tracker',
    description:
      'Instant patient-to-cassette pairing eliminates film mislabeling (+$2 quality/X-Ray + $430 grant).',
    benefit: '+$2 tracking/X-Ray · +$430 grant',
  },
  motorized_wall_bucky: {
    title: 'Motorized Wall Bucky Stand',
    description:
      'Servo-assisted vertical chest and spine stand tilts for fast standing exams (+$2 quality/X-Ray + $510 grant).',
    benefit: '+$2 positioning/X-Ray · +$510 grant',
  },
  hf_inverter_generator: {
    title: 'High-Frequency X-Ray Generator',
    description:
      '80kW constant-potential inverter delivers ultra-clean exposures with zero ripple (+$3 quality/X-Ray + $630 grant).',
    benefit: '+$3 output/X-Ray · +$630 grant',
  },
  ergonomic_dual_console: {
    title: 'Ergonomic Dual-Screen Console',
    description:
      'Height-adjustable control workstation improves operator focus across modalities (+$3 quality/exam + $760 grant).',
    benefit: '+$3 console/exam · +$760 grant',
  },
  acoustic_room_panels: {
    title: 'Acoustic Noise-Damping Panels',
    description:
      'Medical sound-absorbing walls create a calm clinical space for accurate exams (+$3 quality/exam + $890 grant).',
    benefit: '+$3 comfort/exam · +$890 grant',
  },
  qa_calibration_phantom: {
    title: 'Automated QA Calibration Kit',
    description:
      'Precision line-pair and grayscale phantoms verify peak imaging sharpness (+$3 quality/exam + $1,040 grant).',
    benefit: '+$3 QA score/exam · +$1,040 grant',
  },
  dicom_fiber_archive: {
    title: '10Gbps DICOM Fiber Archive',
    description:
      'Enterprise fiber-optic storage transfers lossless medical studies instantaneously (+$4 quality/exam + $1,350 grant).',
    benefit: '+$4 speed/exam · +$1,350 grant',
  },
  robotic_tube_stand: {
    title: 'Robotic Auto-Tracking Tube Arm',
    description:
      'Automated motorized tube crane centers on the bucky detector automatically (+$4 quality/X-Ray + $1,650 grant).',
    benefit: '+$4 robotics/X-Ray · +$1,650 grant',
  },
  probe_sanitizer_uv: {
    title: 'UV-C Ultrasound Probe Chamber',
    description:
      'High-level UV-C probe disinfection cabinet speeds up ultrasound room turnover (+$2 quality/US + $220 grant).',
    benefit: '+$2 hygiene/US · +$220 grant',
  },
  cardiac_phased_probe: {
    title: 'Wideband Cardiac Phased Probe',
    description:
      'Single-crystal phased array transducer boosts echo & abdominal Doppler detail (+$3 quality/US + $490 grant).',
    benefit: '+$3 clarity/US · +$490 grant',
  },
  portable_ward_xray: {
    title: 'Mobile Ward X-Ray Cart',
    description:
      'Motorized bedside portable X-Ray unit expands clinic emergency throughput (+$3 quality/X-Ray + $680 grant).',
    benefit: '+$3 mobile/X-Ray · +$680 grant',
  },
  mammography_addon: {
    title: 'Micro-Focus Mammography Suite',
    description:
      'High-resolution soft-tissue diagnostic imaging expansion (+$3 quality/X-Ray + $840 grant).',
    benefit: '+$3 micro-focus/X-Ray · +$840 grant',
  },
  c_arm_fluoroscopy: {
    title: 'Mobile C-Arm Fluoroscopy Unit',
    description:
      'Real-time orthopedic and surgical fluoroscopy imaging system (+$4 quality/X-Ray + $1,140 grant).',
    benefit: '+$4 fluoro/X-Ray · +$1,140 grant',
  },
  dexa_bone_scanner: {
    title: 'Dual-Energy DEXA Bone Suite',
    description:
      'Dedicated bone mineral density densitometry add-on elevates diagnostic value (+$4 quality/X-Ray + $1,240 grant).',
    benefit: '+$4 DEXA/X-Ray · +$1,240 grant',
  },
  dental_opg_ceph: {
    title: 'Panoramic Dental OPG Rig',
    description:
      'Full-arch maxillofacial and cephalometric radiography wing (+$4 quality/X-Ray + $1,390 grant).',
    benefit: '+$4 OPG/X-Ray · +$1,390 grant',
  },
  color_doppler_4d: {
    title: '4D Color Doppler Ultrasound',
    description:
      'Real-time 4D volumetric rendering and spectral color Doppler engine (+$4 quality/US + $1,500 grant).',
    benefit: '+$4 4D Doppler/US · +$1,500 grant',
  },
  oled_diagnostic_bank: {
    title: '12MP Medical OLED Display Array',
    description:
      'DICOM-calibrated dual 12MP OLED monitors reveal hairline fractures effortlessly (+$4 quality/exam + $1,580 grant).',
    benefit: '+$4 display/exam · +$1,580 grant',
  },
  cbct_orthopedic_3d: {
    title: 'Cone-Beam 3D Orthopedic Suite',
    description:
      'Ultra-sharp 3D volumetric extremity & spine reconstruction system (+$5 quality/X-Ray + $1,800 grant).',
    benefit: '+$5 3D CBCT/X-Ray · +$1,800 grant',
  },
  angio_workstation: {
    title: 'Interventional Angio Console',
    description:
      'Vascular subtraction & real-time catheter guidance diagnostic console (+$5 quality/exam + $2,050 grant).',
    benefit: '+$5 angio/exam · +$2,050 grant',
  },
  pacs_cloud_cluster: {
    title: 'Redundant AI Cloud PACS Cluster',
    description:
      'Multi-node hospital PACS backbone with AI fracture & organ triaging (+$5 quality/exam + $2,250 grant).',
    benefit: '+$5 AI PACS/exam · +$2,250 grant',
  },
  contrast_power_pump: {
    title: 'Dual-Head Contrast Injector',
    description:
      'Automated pressure-controlled contrast delivery system for specialized studies (+$5 quality/X-Ray + $2,450 grant).',
    benefit: '+$5 contrast/X-Ray · +$2,450 grant',
  },
  trauma_resus_bay: {
    title: 'Rapid Trauma Imaging Bay',
    description:
      'Fully outfitted emergency trauma imaging bay with overhead rails & fast-scan ultrasound (+$6 quality/exam + $2,850 grant).',
    benefit: '+$6 trauma bay/exam · +$2,850 grant',
  },
  triage_coordinator: {
    title: 'Patient Triage Coordinator',
    description:
      'Dedicated front-desk specialist prepares patient charts & prep checks smoothly (+$1 quality/exam + $150 grant).',
    benefit: '+$1 triage/exam · +$150 grant',
  },
  infection_ctrl_nurse: {
    title: 'Infection Control Specialist',
    description:
      'Certified clinical hygiene nurse enforces strict room & probe sanitization (+$2 safety/exam + $275 grant).',
    benefit: '+$2 safety/exam · +$275 grant',
  },
  biomed_calib_eng: {
    title: 'Biomedical Calibration Engineer',
    description:
      'On-site engineer keeps X-Ray tubes and ultrasound probes tuned at peak accuracy (+$2 quality/exam + $450 grant).',
    benefit: '+$2 uptime/exam · +$450 grant',
  },
  pediatric_comfort_aid: {
    title: 'Pediatric Comfort Specialist',
    description:
      'Child-life specialist calms pediatric and anxious patients for motion-free scans (+$3 quality/exam + $580 grant).',
    benefit: '+$3 pediatric care/exam · +$580 grant',
  },
  consultant_radiologist: {
    title: 'On-Call Consultant Radiologist',
    description:
      'Senior board-certified radiologist signs off rapid specialist clinical reports (+$4 quality/exam + $1,100 grant).',
    benefit: '+$4 specialist/exam · +$1,100 grant',
  },
  night_shift_support: {
    title: 'Night-Shift Clinical Support',
    description:
      'Round-the-clock auxiliary imaging staff ensures uninterrupted clinic service (+$4 quality/exam + $1,550 grant).',
    benefit: '+$4 staffing/exam · +$1,550 grant',
  },
  qa_accreditation_dir: {
    title: 'Clinical QA Accreditation Lead',
    description:
      'International radiology accreditation director elevates clinic fees & prestige (+$5 quality/exam + $2,200 grant).',
    benefit: '+$5 QA director/exam · +$2,200 grant',
  },
};
