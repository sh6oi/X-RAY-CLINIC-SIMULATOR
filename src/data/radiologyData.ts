import type {
  BodyRegion,
  BodySide,
  ClinicRank,
  ExamProtocol,
  Modality,
  PatientCase,
  PatientPosture,
  ProjectionType,
  ScanEvaluation,
  UpgradeId,
  UpgradeItem,
  XrayCenterOffset,
  XraySidCm,
} from '../types/radiology';
import {
  formatRegionWithSide,
  isBilateralRegion,
  SIDE_SHORT_I18N,
} from '../i18n/translations';
import {ASSETS} from './assets';

export const CLINIC_ROOM_IMAGE = ASSETS.clinicRoomImg;
export const CLINIC_RECEPTION_IMAGE = ASSETS.clinicReceptionImg;
export const FILM_CARTON_IMAGE = ASSETS.shopFilmCartonImg;
export const GEL_BOTTLE_IMAGE = ASSETS.shopUltrasoundGelImg;

export const PATIENT_AVATARS = {
  manYoung: ASSETS.patientManYoungImg,
  manSenior: ASSETS.patientManSeniorImg,
  womanYoung: ASSETS.patientWomanYoungImg,
  womanSenior: ASSETS.patientWomanSeniorImg,
  childBoy: ASSETS.patientChildBoyImg,
  childGirl: ASSETS.patientChildGirlImg,
};

export const REGION_SCAN_IMAGES: Record<BodyRegion, string> = {
  head: ASSETS.xraySkullImg,
  facial_bones: ASSETS.xrayFacialBonesImg,
  nasal_bones: ASSETS.xrayNasalBonesImg,
  soft_tissue_neck: ASSETS.xrayNeckAirwayImg,
  cervical: ASSETS.xrayCervicalApImg,
  thoracic: ASSETS.xrayThoracicApImg,
  lumbar: ASSETS.xrayLumbarImg,
  chest: ASSETS.xrayChestImg,
  ribs: ASSETS.xrayRibsApImg,
  abdomen: ASSETS.xrayAbdomenKubImg,
  kidney: ASSETS.usRenalNormalImg,
  pregnancy_abdomen: ASSETS.usPregnancyAbdomenImg,
  liver_gallbladder: ASSETS.usLiverGallbladderImg,
  cardiac_echo: ASSETS.usCardiacEchoImg,
  pelvis_bladder: ASSETS.usPelvisBladderImg,
  shoulder: ASSETS.xrayShoulderApImg,
  clavicle: ASSETS.xrayClavicleApImg,
  humerus: ASSETS.xrayHumerusApImg,
  elbow: ASSETS.xrayElbowApImg,
  forearm: ASSETS.xrayForearmApImg,
  wrist: ASSETS.xrayWristPaImg,
  hand: ASSETS.xrayHandImg,
  pelvis: ASSETS.xrayPelvisImg,
  hip: ASSETS.xrayHipApImg,
  femur: ASSETS.xrayFemurApImg,
  knee: ASSETS.xrayKneeImg,
  tibia_fibula: ASSETS.xrayTibiaFibulaImg,
  ankle: ASSETS.xrayAnkleApImg,
  foot: ASSETS.xrayFootApImg,
  toes: ASSETS.xrayToesApImg,
  sacrum_coccyx: ASSETS.xraySacrumCoccyxImg,
};

export const CT_SCAN_IMAGE = ASSETS.ctChestImg;
export const MRI_SCAN_IMAGE = ASSETS.mriLumbarImg;

const extractAssetStem = (rawUrl: string): string => {
  const clean = rawUrl.split('?')[0].split('#')[0];
  const fileName = clean.split('/').pop() || '';
  return fileName
    .replace(/\.(jpg|jpeg|png|webp|avif)$/i, '')
    .replace(/-[A-Za-z0-9_-]{6,}$/, '');
};

const ASSET_BY_STEM: Record<string, string> = Object.values(ASSETS).reduce<
  Record<string, string>
>((acc, url) => {
  const stem = extractAssetStem(url);
  if (stem) acc[stem] = url;
  return acc;
}, {});

export function resolveAssetUrl(
  rawUrl: string | undefined,
  fallback: string
): string {
  if (!rawUrl || typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;
  const stem = extractAssetStem(trimmed);
  if (stem && ASSET_BY_STEM[stem]) {
    return ASSET_BY_STEM[stem];
  }
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('./')
  ) {
    return trimmed;
  }
  return fallback;
}

export function resolveCaseExamImage(
  rawUrl: string | undefined,
  examTitle: string | undefined,
  modality?: Modality
): string {
  const matchedExam = examTitle
    ? EXAMS.find((e) => e.titleEn === examTitle || e.titleAr === examTitle)
    : undefined;
  const fallback =
    matchedExam?.imagePath ??
    (modality === 'CT'
      ? CT_SCAN_IMAGE
      : modality === 'MRI'
        ? MRI_SCAN_IMAGE
        : modality === 'ULTRASOUND'
          ? ASSETS.usRenalNormalImg
          : REGION_SCAN_IMAGES.chest);
  return resolveAssetUrl(rawUrl, fallback);
}

export function getRadiographImage({
  region,
  modality,
  projection,
  posture,
  side,
  hasFracture = false,
}: {
  region: BodyRegion;
  modality: Modality;
  projection: ProjectionType;
  posture?: PatientPosture;
  side?: BodySide;
  hasFracture?: boolean;
}): {src: string; mirrorX: boolean; usesNativeFractureImage?: boolean} {
  if (modality === 'ULTRASOUND') {
    if (region === 'pregnancy_abdomen') {
      return {src: ASSETS.usPregnancyAbdomenImg, mirrorX: false};
    }
    if (region === 'liver_gallbladder') {
      return {src: ASSETS.usLiverGallbladderImg, mirrorX: false};
    }
    if (region === 'cardiac_echo') {
      return {src: ASSETS.usCardiacEchoImg, mirrorX: false};
    }
    if (region === 'pelvis_bladder') {
      return {src: ASSETS.usPelvisBladderImg, mirrorX: false};
    }
    if (hasFracture) {
      return {
        src: ASSETS.usRenalStoneImg,
        mirrorX: false,
        usesNativeFractureImage: true,
      };
    }
    return {src: ASSETS.usRenalNormalImg, mirrorX: false};
  }

  if (modality === 'CT') {
    return {
      src:
        region === 'head' || region === 'facial_bones' || region === 'nasal_bones'
          ? ASSETS.ctHeadAxialImg
          : ASSETS.ctChestImg,
      mirrorX: false,
    };
  }

  if (modality === 'MRI') {
    if (
      region === 'head' ||
      region === 'facial_bones' ||
      region === 'nasal_bones'
    ) {
      return {src: ASSETS.mriBrainSagittalImg, mirrorX: false};
    }
    if (
      region === 'knee' ||
      region === 'hip' ||
      region === 'femur' ||
      region === 'tibia_fibula' ||
      region === 'ankle' ||
      region === 'foot' ||
      region === 'toes'
    ) {
      return {
        src: ASSETS.mriKneeSagittalImg,
        mirrorX: side === 'RIGHT',
      };
    }
    return {src: ASSETS.mriLumbarImg, mirrorX: false};
  }

  const isPostureRight =
    posture === 'ERECT_RIGHT_LAT' ||
    posture === 'TABLE_RIGHT_LAT' ||
    posture === 'ERECT_LAO' ||
    posture === 'TABLE_LPO';
  const mirrorRightToLeft =
    isBilateralRegion(region) && side !== undefined && side !== 'NONE'
      ? side === 'LEFT'
      : isPostureRight;
  const mirrorLeftToRight =
    isBilateralRegion(region) && side !== undefined && side !== 'NONE'
      ? side === 'RIGHT'
      : isPostureRight;

  switch (region) {
    case 'head':
      if (projection === 'LATERAL') {
        return {src: ASSETS.xraySkullLatImg, mirrorX: isPostureRight};
      }
      if (projection === 'OBLIQUE') {
        return {src: ASSETS.xraySkullObliqueImg, mirrorX: isPostureRight};
      }
      return {src: ASSETS.xraySkullImg, mirrorX: false};

    case 'facial_bones':
      if (projection === 'LATERAL') {
        return {src: ASSETS.xraySkullLatImg, mirrorX: isPostureRight};
      }
      if (projection === 'OBLIQUE') {
        return {src: ASSETS.xraySkullObliqueImg, mirrorX: isPostureRight};
      }
      return {src: ASSETS.xrayFacialBonesImg, mirrorX: false};

    case 'nasal_bones':
      if (projection === 'AP' || projection === 'PA') {
        return {src: ASSETS.xrayFacialBonesImg, mirrorX: false};
      }
      if (projection === 'OBLIQUE') {
        return {src: ASSETS.xraySkullObliqueImg, mirrorX: isPostureRight};
      }
      return {src: ASSETS.xrayNasalBonesImg, mirrorX: isPostureRight};

    case 'soft_tissue_neck':
      if (projection === 'AP' || projection === 'PA') {
        return {src: ASSETS.xrayCervicalApImg, mirrorX: false};
      }
      if (projection === 'OBLIQUE') {
        return {src: ASSETS.xrayCervicalObliqueImg, mirrorX: isPostureRight};
      }
      return {src: ASSETS.xrayNeckAirwayImg, mirrorX: isPostureRight};

    case 'cervical':
      if (projection === 'LATERAL') {
        return {src: ASSETS.xrayCervicalImg, mirrorX: isPostureRight};
      }
      if (projection === 'OBLIQUE') {
        return {src: ASSETS.xrayCervicalObliqueImg, mirrorX: isPostureRight};
      }
      return {src: ASSETS.xrayCervicalApImg, mirrorX: false};

    case 'thoracic':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {src: ASSETS.xrayThoracicLatImg, mirrorX: isPostureRight};
      }
      return {src: ASSETS.xrayThoracicApImg, mirrorX: false};

    case 'lumbar':
      if (projection === 'LATERAL') {
        return {src: ASSETS.xrayLumbarLatImg, mirrorX: isPostureRight};
      }
      if (projection === 'OBLIQUE') {
        return {src: ASSETS.xrayLumbarObliqueImg, mirrorX: isPostureRight};
      }
      return {src: ASSETS.xrayLumbarImg, mirrorX: false};

    case 'chest':
      if (projection === 'LATERAL') {
        return {src: ASSETS.xrayChestLatImg, mirrorX: isPostureRight};
      }
      if (projection === 'OBLIQUE') {
        return {src: ASSETS.xrayChestObliqueImg, mirrorX: isPostureRight};
      }
      return {src: ASSETS.xrayChestImg, mirrorX: false};

    case 'ribs':
      if (projection === 'LATERAL') {
        return {src: ASSETS.xrayChestLatImg, mirrorX: isPostureRight};
      }
      if (projection === 'OBLIQUE') {
        return {src: ASSETS.xrayChestObliqueImg, mirrorX: isPostureRight};
      }
      return {src: ASSETS.xrayRibsApImg, mirrorX: mirrorLeftToRight};

    case 'abdomen':
      if (projection === 'LATERAL') {
        return {src: ASSETS.xrayLumbarLatImg, mirrorX: isPostureRight};
      }
      if (projection === 'OBLIQUE') {
        return {src: ASSETS.xrayLumbarObliqueImg, mirrorX: isPostureRight};
      }
      return {src: ASSETS.xrayAbdomenKubImg, mirrorX: false};

    case 'shoulder':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {src: ASSETS.xrayShoulderLatImg, mirrorX: mirrorRightToLeft};
      }
      return {src: ASSETS.xrayShoulderApImg, mirrorX: mirrorRightToLeft};

    case 'clavicle':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {src: ASSETS.xrayShoulderLatImg, mirrorX: mirrorLeftToRight};
      }
      if (hasFracture) {
        return {
          src: ASSETS.xrayClavicleFxImg,
          mirrorX: mirrorLeftToRight,
          usesNativeFractureImage: true,
        };
      }
      return {src: ASSETS.xrayClavicleApImg, mirrorX: mirrorLeftToRight};

    case 'humerus':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {src: ASSETS.xrayHumerusLatImg, mirrorX: mirrorRightToLeft};
      }
      if (hasFracture) {
        return {
          src: ASSETS.xrayHumerusFxImg,
          mirrorX: mirrorRightToLeft,
          usesNativeFractureImage: true,
        };
      }
      return {src: ASSETS.xrayHumerusApImg, mirrorX: mirrorRightToLeft};

    case 'elbow':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {src: ASSETS.xrayElbowLatImg, mirrorX: mirrorLeftToRight};
      }
      return {src: ASSETS.xrayElbowApImg, mirrorX: mirrorRightToLeft};

    case 'forearm':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {src: ASSETS.xrayForearmLatImg, mirrorX: mirrorLeftToRight};
      }
      if (hasFracture) {
        return {
          src: ASSETS.xrayForearmFxImg,
          mirrorX: mirrorRightToLeft,
          usesNativeFractureImage: true,
        };
      }
      return {src: ASSETS.xrayForearmApImg, mirrorX: mirrorRightToLeft};

    case 'wrist':
      if (projection === 'LATERAL') {
        return {src: ASSETS.xrayHandLatImg, mirrorX: mirrorLeftToRight};
      }
      if (projection === 'OBLIQUE') {
        return {src: ASSETS.xrayHandObliqueImg, mirrorX: mirrorLeftToRight};
      }
      return {src: ASSETS.xrayWristPaImg, mirrorX: mirrorRightToLeft};

    case 'hand':
      if (projection === 'LATERAL') {
        return {src: ASSETS.xrayHandLatImg, mirrorX: mirrorLeftToRight};
      }
      if (projection === 'OBLIQUE') {
        return {src: ASSETS.xrayHandObliqueImg, mirrorX: mirrorLeftToRight};
      }
      return {src: ASSETS.xrayHandImg, mirrorX: mirrorLeftToRight};

    case 'pelvis':
      if (projection === 'LATERAL') {
        return {src: ASSETS.xraySacrumLatImg, mirrorX: isPostureRight};
      }
      if (projection === 'OBLIQUE') {
        return {src: ASSETS.xrayPelvisObliqueImg, mirrorX: isPostureRight};
      }
      return {src: ASSETS.xrayPelvisImg, mirrorX: false};

    case 'sacrum_coccyx':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {src: ASSETS.xraySacrumLatImg, mirrorX: isPostureRight};
      }
      return {src: ASSETS.xraySacrumCoccyxImg, mirrorX: false};

    case 'hip':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {src: ASSETS.xrayPelvisObliqueImg, mirrorX: mirrorLeftToRight};
      }
      return {src: ASSETS.xrayHipApImg, mirrorX: mirrorLeftToRight};

    case 'femur':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {src: ASSETS.xrayFemurLatImg, mirrorX: mirrorLeftToRight};
      }
      if (hasFracture) {
        return {
          src: ASSETS.xrayFemurFxImg,
          mirrorX: mirrorRightToLeft,
          usesNativeFractureImage: true,
        };
      }
      return {src: ASSETS.xrayFemurApImg, mirrorX: mirrorLeftToRight};

    case 'knee':
      if (projection === 'LATERAL') {
        return {src: ASSETS.xrayKneeLatImg, mirrorX: mirrorLeftToRight};
      }
      if (projection === 'OBLIQUE') {
        return {src: ASSETS.xrayKneeObliqueImg, mirrorX: mirrorLeftToRight};
      }
      return {src: ASSETS.xrayKneeImg, mirrorX: mirrorLeftToRight};

    case 'tibia_fibula':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {src: ASSETS.xrayTibiaLatImg, mirrorX: mirrorLeftToRight};
      }
      if (hasFracture) {
        return {
          src: ASSETS.xrayTibiaFxImg,
          mirrorX: mirrorRightToLeft,
          usesNativeFractureImage: true,
        };
      }
      return {src: ASSETS.xrayTibiaFibulaImg, mirrorX: mirrorRightToLeft};

    case 'ankle':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {src: ASSETS.xrayAnkleLatImg, mirrorX: mirrorLeftToRight};
      }
      if (hasFracture) {
        return {
          src: ASSETS.xrayAnkleFxImg,
          mirrorX: mirrorRightToLeft,
          usesNativeFractureImage: true,
        };
      }
      return {src: ASSETS.xrayAnkleApImg, mirrorX: mirrorLeftToRight};

    case 'foot':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {src: ASSETS.xrayFootLatImg, mirrorX: mirrorLeftToRight};
      }
      return {src: ASSETS.xrayFootApImg, mirrorX: mirrorRightToLeft};

    case 'toes':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {src: ASSETS.xrayFootLatImg, mirrorX: mirrorLeftToRight};
      }
      return {src: ASSETS.xrayToesApImg, mirrorX: mirrorRightToLeft};

    case 'kidney':
      return {
        src: hasFracture ? ASSETS.usRenalStoneImg : ASSETS.usRenalNormalImg,
        mirrorX: false,
        usesNativeFractureImage: hasFracture,
      };

    case 'pregnancy_abdomen':
      return {src: ASSETS.usPregnancyAbdomenImg, mirrorX: false};

    case 'liver_gallbladder':
      return {src: ASSETS.usLiverGallbladderImg, mirrorX: false};

    case 'cardiac_echo':
      return {src: ASSETS.usCardiacEchoImg, mirrorX: false};

    case 'pelvis_bladder':
      return {src: ASSETS.usPelvisBladderImg, mirrorX: false};
  }
}

export const MINI_PACK_SIZE = 10;
export const MINI_PACK_COST = 100;
export const FILM_CARTON_SIZE = 20;
export const FILM_CARTON_COST = 170;
export const BULK_CARTON_SIZE = 100;
export const BULK_CARTON_COST = 670;
export const MEGA_CRATE_SIZE = 200;
export const MEGA_CRATE_COST = 1220;
export const EMERGENCY_LOAN_DEBT = 95;
export const GEL_BOTTLE_USES = 7;
export const GEL_BOTTLE_COST = 50;

export const REGION_LABELS_AR: Record<BodyRegion, string> = {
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
};

export const PROJECTION_LABELS_AR: Record<ProjectionType, string> = {
  PA: 'خلفي-أمامي (PA)',
  AP: 'أمامي-خلفي (AP)',
  LATERAL: 'جانبي (Lateral)',
  OBLIQUE: 'مائل (Oblique 45°)',
  AXIAL: 'مقطعي محوري (Axial)',
  SAGITTAL: 'رنين سهمي (Sagittal)',
  SONOGRAM: 'سونار بالموجات فوق الصوتية (B-Mode)',
};

export const POSTURE_LABELS_AR: Record<PatientPosture, string> = {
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
};

export const POSTURE_SHORT_AR: Record<PatientPosture, string> = {
  SUPINE: 'Supine',
  PRONE: 'Prone',
  TABLE_LEFT_LAT: 'Table Left Lateral',
  TABLE_RIGHT_LAT: 'Table Right Lateral',
  TABLE_RPO: 'Table RPO',
  TABLE_LPO: 'Table LPO',
  ERECT_PA: 'Erect PA',
  ERECT_AP: 'Erect AP',
  ERECT_LEFT_LAT: 'Erect Left Lateral',
  ERECT_RIGHT_LAT: 'Erect Right Lateral',
  ERECT_RAO: 'Erect RAO',
  ERECT_LAO: 'Erect LAO',
};

export const EXAMS: ExamProtocol[] = [
  // ================= HEAD, FACE & NECK =================
  {
    id: 'skull_ap',
    titleAr: 'الجمجمة (Skull AP/PA)',
    titleEn: 'Skull AP/PA',
    region: 'head',
    regionLabelAr: 'الجمجمة',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'ERECT_AP',
    postureLabelAr: 'واقف (Erect) · AP',
    kvpRange: [70, 80],
    masRange: [16, 25],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.head,
    clinicalTipAr:
      'تصوير الجمجمة AP/PA يتطلب 70–80 kVp و 16–25 mAs لإظهار عظام القحف والجيوب الأنفية بدقة.',
  },
  {
    id: 'skull_supine',
    titleAr: 'الجمجمة للطوارئ (مستلقٍ AP)',
    titleEn: 'Trauma Skull (Supine AP)',
    region: 'head',
    regionLabelAr: 'الجمجمة',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [70, 80],
    masRange: [16, 25],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.head,
    clinicalTipAr:
      'لحالات الرضوض التي يتعذر وقوفها: 70–80 kVp و 16–25 mAs بوضعية الاستلقاء على الظهر.',
  },
  {
    id: 'skull_lat',
    titleAr: 'الجمجمة الجانبية (Skull Lateral)',
    titleEn: 'Skull Lateral',
    region: 'head',
    regionLabelAr: 'الجمجمة',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'LATERAL',
    projectionLabelAr: 'جانبي (Lateral)',
    recommendedPosture: 'ERECT_RIGHT_LAT',
    postureLabelAr: 'واقف (Erect) · جانبي أيمن',
    kvpRange: [65, 75],
    masRange: [10, 16],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.head,
    clinicalTipAr:
      'الإسقاط الجانبي للجمجمة يحتاج طاقة أقل: 65–75 kVp و 10–16 mAs لإبراز السرج التركي والقحف الجانبي.',
  },
  {
    id: 'facial_bones_pa',
    titleAr: 'عظام الوجه (Facial bones)',
    titleEn: 'Facial Bones (Waters PA)',
    region: 'facial_bones',
    regionLabelAr: 'عظام الوجه',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'PA',
    projectionLabelAr: 'خلفي-أمامي (PA)',
    recommendedPosture: 'ERECT_PA',
    postureLabelAr: 'واقف (Erect) · PA',
    kvpRange: [65, 75],
    masRange: [8, 16],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.facial_bones,
    clinicalTipAr:
      'لتقييم عظام الوجنة والحجاج والجيوب الفكية: يُستخدم 65–75 kVp و 8–16 mAs بوضعية Erect PA.',
  },
  {
    id: 'nasal_bones_lat',
    titleAr: 'الأنف (Nasal bones)',
    titleEn: 'Nasal Bones (Lateral)',
    region: 'nasal_bones',
    regionLabelAr: 'الأنف',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'LATERAL',
    projectionLabelAr: 'جانبي (Lateral)',
    recommendedPosture: 'ERECT_RIGHT_LAT',
    postureLabelAr: 'واقف (Erect) · جانبي أيمن',
    kvpRange: [55, 65],
    masRange: [3, 6],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.nasal_bones,
    clinicalTipAr:
      'عظام الأنف الرقيقة تتطلب جرعة منخفضة: 55–65 kVp و 3–6 mAs حتى لا تحترق التفاصيل الدقيقة.',
  },
  {
    id: 'soft_tissue_neck_lat',
    titleAr: 'العنق — الأنسجة الرخوة (Soft tissue neck)',
    titleEn: 'Soft Tissue Neck (Lateral)',
    region: 'soft_tissue_neck',
    regionLabelAr: 'العنق (الأنسجة الرخوة)',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'LATERAL',
    projectionLabelAr: 'جانبي (Lateral)',
    recommendedPosture: 'ERECT_RIGHT_LAT',
    postureLabelAr: 'واقف (Erect) · جانبي أيمن',
    kvpRange: [65, 75],
    masRange: [8, 16],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.soft_tissue_neck,
    clinicalTipAr:
      'لتقييم مجرى الهواء العلوي ولسان المزمار والحنجرة: 65–75 kVp و 8–16 mAs بوضع جانبي قائم.',
  },
  {
    id: 'cervical_ap',
    titleAr: 'الفقرات العنقية (C-spine AP)',
    titleEn: 'Cervical Spine AP',
    region: 'cervical',
    regionLabelAr: 'الفقرات العنقية',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'ERECT_AP',
    postureLabelAr: 'واقف (Erect) · AP',
    kvpRange: [70, 80],
    masRange: [8, 16],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.cervical,
    clinicalTipAr:
      'الفقرات العنقية AP تحتاج 70–80 kVp و 8–16 mAs لإبراز أجسام الفقرات C3–C7 بوضوح.',
  },
  {
    id: 'cervical_lat',
    titleAr: 'الفقرات العنقية الجانبية (C-spine Lateral)',
    titleEn: 'Cervical Spine Lateral',
    region: 'cervical',
    regionLabelAr: 'الفقرات العنقية',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'LATERAL',
    projectionLabelAr: 'جانبي (Lateral)',
    recommendedPosture: 'ERECT_RIGHT_LAT',
    postureLabelAr: 'واقف (Erect) · جانبي أيمن',
    kvpRange: [70, 80],
    masRange: [12, 20],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.cervical,
    clinicalTipAr:
      'الوضع الجانبي للفقرات العنقية C1–C7 يستخدم 70–80 kVp و 12–20 mAs مع خفض الكتفين.',
  },
  {
    id: 'cervical_oblique_lao',
    titleAr: 'الثقوب العصبية العنقية (C-spine Oblique)',
    titleEn: 'Cervical Spine Oblique (LAO)',
    region: 'cervical',
    regionLabelAr: 'الفقرات العنقية',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'OBLIQUE',
    projectionLabelAr: 'مائل (Oblique 45°)',
    recommendedPosture: 'ERECT_LAO',
    postureLabelAr: 'واقف مائل أيسر LAO',
    kvpRange: [70, 80],
    masRange: [10, 18],
    baseFee: 18,
    imagePath: REGION_SCAN_IMAGES.cervical,
    clinicalTipAr:
      'تدوير المريض 45 درجة (LAO) يفتح الثقوب بين الفقرات العنقية عند 70–80 kVp و 10–18 mAs.',
  },

  // ================= THORAX, SPINE & ABDOMEN =================
  {
    id: 'thoracic_ap',
    titleAr: 'الفقرات الصدرية (T-spine AP)',
    titleEn: 'Thoracic Spine AP',
    region: 'thoracic',
    regionLabelAr: 'الفقرات الصدرية',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [75, 85],
    masRange: [20, 40],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.thoracic,
    clinicalTipAr:
      'تصوير الفقرات الصدرية T1–T12 الأمامي يتطلب 75–85 kVp و 20–40 mAs بوضع الاستلقاء على الظهر.',
  },
  {
    id: 'thoracic_lat',
    titleAr: 'الفقرات الصدرية الجانبية (T-spine Lateral)',
    titleEn: 'Thoracic Spine Lateral',
    region: 'thoracic',
    regionLabelAr: 'الفقرات الصدرية',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'LATERAL',
    projectionLabelAr: 'جانبي (Lateral)',
    recommendedPosture: 'TABLE_LEFT_LAT',
    postureLabelAr: 'نائم جانبياً · يسار (Left Lat)',
    kvpRange: [80, 90],
    masRange: [40, 80],
    baseFee: 18,
    imagePath: REGION_SCAN_IMAGES.thoracic,
    clinicalTipAr:
      'اختراق الكتفين والقفص الصدري جانبياً يتطلب 80–90 kVp و 40–80 mAs على طاولة الأشعة.',
  },
  {
    id: 'lumbar_ap',
    titleAr: 'الفقرات القطنية (L-spine AP)',
    titleEn: 'Lumbar Spine AP',
    region: 'lumbar',
    regionLabelAr: 'الفقرات القطنية',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [75, 85],
    masRange: [20, 40],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.lumbar,
    clinicalTipAr:
      'الفقرات القطنية L1–L5 بوضع Supine AP تحتاج 75–85 kVp و 20–40 mAs لإبراز التفاصيل العظمية.',
  },
  {
    id: 'lumbar_lat_left',
    titleAr: 'الفقرات القطنية الجانبية (L-spine Lateral)',
    titleEn: 'Lumbar Spine Lateral (Left)',
    region: 'lumbar',
    regionLabelAr: 'الفقرات القطنية',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'LATERAL',
    projectionLabelAr: 'جانبي (Lateral)',
    recommendedPosture: 'TABLE_LEFT_LAT',
    postureLabelAr: 'نائم جانبياً · يسار (Left Lat)',
    kvpRange: [85, 95],
    masRange: [40, 80],
    baseFee: 18,
    imagePath: REGION_SCAN_IMAGES.lumbar,
    clinicalTipAr:
      'السُمك الجانبي لمنطقة البطن والقطنية يتطلب طاقة عالية: 85–95 kVp و 40–80 mAs.',
  },
  {
    id: 'lumbar_lat_right',
    titleAr: 'الفقرات القطنية الجانبية يمين (L-spine Lateral R)',
    titleEn: 'Lumbar Spine Lateral (Right)',
    region: 'lumbar',
    regionLabelAr: 'الفقرات القطنية',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'LATERAL',
    projectionLabelAr: 'جانبي (Lateral)',
    recommendedPosture: 'TABLE_RIGHT_LAT',
    postureLabelAr: 'نائم جانبياً · يمين (Right Lat)',
    kvpRange: [85, 95],
    masRange: [40, 80],
    baseFee: 18,
    imagePath: REGION_SCAN_IMAGES.lumbar,
    clinicalTipAr:
      'الإسقاط الجانبي الأيمن للفقرات القطنية L1–S1 يلتزم بـ 85–95 kVp و 40–80 mAs.',
  },
  {
    id: 'lumbar_erect_pa',
    titleAr: 'تقوس العمود الفقري (Scoliosis Erect PA)',
    titleEn: 'Upright Lumbar / Scoliosis PA',
    region: 'lumbar',
    regionLabelAr: 'الفقرات القطنية',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'PA',
    projectionLabelAr: 'خلفي-أمامي (PA)',
    recommendedPosture: 'ERECT_PA',
    postureLabelAr: 'واقف (Erect) · PA',
    kvpRange: [75, 85],
    masRange: [20, 40],
    baseFee: 18,
    imagePath: REGION_SCAN_IMAGES.lumbar,
    clinicalTipAr:
      'تُجرى بوضعية الوقوف Erect PA عند 75–85 kVp و 20–40 mAs لتقييم الجنف تحت وزن الجسم.',
  },
  {
    id: 'lumbar_oblique_rpo',
    titleAr: 'الفقرات القطنية المائلة (L-spine RPO)',
    titleEn: 'Lumbar Spine Oblique (RPO)',
    region: 'lumbar',
    regionLabelAr: 'الفقرات القطنية',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'OBLIQUE',
    projectionLabelAr: 'مائل (Oblique 45°)',
    recommendedPosture: 'TABLE_RPO',
    postureLabelAr: 'طاولة مائل خلفي يمين RPO',
    kvpRange: [75, 85],
    masRange: [20, 40],
    baseFee: 18,
    imagePath: REGION_SCAN_IMAGES.lumbar,
    clinicalTipAr:
      'إمالة المريض 45 درجة RPO تظهر البرزخ الفقري عند 75–85 kVp و 20–40 mAs.',
  },
  {
    id: 'chest_pa',
    titleAr: 'الصدر (Chest PA)',
    titleEn: 'Chest PA (Erect)',
    region: 'chest',
    regionLabelAr: 'الصدر',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'PA',
    projectionLabelAr: 'خلفي-أمامي (PA)',
    recommendedPosture: 'ERECT_PA',
    postureLabelAr: 'واقف (Erect) · PA',
    kvpRange: [110, 125],
    masRange: [1.5, 4],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.chest,
    clinicalTipAr:
      'أشعة الصدر PA القياسية للبالغين: 110–125 kVp مع كمية منخفضة جداً 1.5–4 mAs وكتم النفس.',
  },
  {
    id: 'chest_ap_supine',
    titleAr: 'الصدر للطوارئ (Chest Supine AP)',
    titleEn: 'Chest AP (Supine)',
    region: 'chest',
    regionLabelAr: 'الصدر',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [110, 125],
    masRange: [1.5, 4],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.chest,
    clinicalTipAr:
      'للمرضى غير القادرين على الوقوف: 110–125 kVp و 1.5–4 mAs بوضعية الاستلقاء Supine AP.',
  },
  {
    id: 'chest_ap_erect',
    titleAr: 'الصدر الواقف (Chest Erect AP)',
    titleEn: 'Chest AP (Erect)',
    region: 'chest',
    regionLabelAr: 'الصدر',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'ERECT_AP',
    postureLabelAr: 'واقف (Erect) · AP',
    kvpRange: [110, 125],
    masRange: [1.5, 4],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.chest,
    clinicalTipAr:
      'إسقاط Erect AP للصدر بجهد 110–125 kVp و 1.5–4 mAs مع كتم الشهيق.',
  },
  {
    id: 'chest_lat_left',
    titleAr: 'الصدر الجانبي (Chest Lateral يسار)',
    titleEn: 'Chest Lateral (Left Erect)',
    region: 'chest',
    regionLabelAr: 'الصدر',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'LATERAL',
    projectionLabelAr: 'جانبي (Lateral)',
    recommendedPosture: 'ERECT_LEFT_LAT',
    postureLabelAr: 'واقف (Erect) · جانبي أيسر',
    kvpRange: [110, 125],
    masRange: [4, 8],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.chest,
    clinicalTipAr:
      'الصدر الجانبي يحتاج ضعف mAs الصدر الأمامي: 110–125 kVp و 4–8 mAs مع رفع الذراعين.',
  },
  {
    id: 'chest_lat_right',
    titleAr: 'الصدر الجانبي (Chest Lateral يمين)',
    titleEn: 'Chest Lateral (Right Erect)',
    region: 'chest',
    regionLabelAr: 'الصدر',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'LATERAL',
    projectionLabelAr: 'جانبي (Lateral)',
    recommendedPosture: 'ERECT_RIGHT_LAT',
    postureLabelAr: 'واقف (Erect) · جانبي أيمن',
    kvpRange: [110, 125],
    masRange: [4, 8],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.chest,
    clinicalTipAr:
      'الجانب الأيمن ملاصق للحامل الجداري مع كتم النفس بجهد 110–125 kVp و 4–8 mAs.',
  },
  {
    id: 'ribs_ap',
    titleAr: 'الأضلاع (Ribs)',
    titleEn: 'Ribs (AP / Oblique)',
    region: 'ribs',
    regionLabelAr: 'الأضلاع',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'ERECT_AP',
    postureLabelAr: 'واقف (Erect) · AP',
    kvpRange: [65, 75],
    masRange: [12, 25],
    baseFee: 17,
    imagePath: REGION_SCAN_IMAGES.ribs,
    clinicalTipAr:
      'عظام الأضلاع تتطلب kVp أقل من الصدر لإظهار العظم بدل الرئة: 65–75 kVp و 12–25 mAs مع تحديد الجهة (يمين أو يسار).',
  },
  {
    id: 'abdomen_ap',
    titleAr: 'البطن (Abdomen AP)',
    titleEn: 'Abdomen AP (KUB)',
    region: 'abdomen',
    regionLabelAr: 'البطن',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [75, 85],
    masRange: [15, 30],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.abdomen,
    clinicalTipAr:
      'أشعة البطن KUB بوضعية Supine AP عند 75–85 kVp و 15–30 mAs لإظهار الغازات والحصوات الكلوية.',
  },

  // ================= UPPER LIMB (BILATERAL R/L) =================
  {
    id: 'shoulder_ap',
    titleAr: 'الكتف (Shoulder AP)',
    titleEn: 'Shoulder AP',
    region: 'shoulder',
    regionLabelAr: 'الكتف',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'ERECT_AP',
    postureLabelAr: 'واقف (Erect) · AP',
    kvpRange: [65, 75],
    masRange: [8, 16],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.shoulder,
    clinicalTipAr:
      'الكتف AP يتطلب 65–75 kVp و 8–16 mAs مع تحديد الكتف المطلوب (الأيمن أو الأيسر).',
  },
  {
    id: 'clavicle_ap',
    titleAr: 'الترقوة (Clavicle)',
    titleEn: 'Clavicle AP',
    region: 'clavicle',
    regionLabelAr: 'الترقوة',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'ERECT_AP',
    postureLabelAr: 'واقف (Erect) · AP',
    kvpRange: [65, 75],
    masRange: [8, 16],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.clavicle,
    clinicalTipAr:
      'تصوير عظمة الترقوة عند 65–75 kVp و 8–16 mAs مع تحديد الطرف المصاب (يمين/يسار).',
  },
  {
    id: 'humerus_ap',
    titleAr: 'عظمة العضد (Humerus)',
    titleEn: 'Humerus AP',
    region: 'humerus',
    regionLabelAr: 'عظمة العضد',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [60, 70],
    masRange: [5, 10],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.humerus,
    clinicalTipAr:
      'عظمة العضد تشمل مفصلي الكتف والكوع عند 60–70 kVp و 5–10 mAs مع تحديد الذراع اليمين أو اليسار.',
  },
  {
    id: 'elbow_ap',
    titleAr: 'مفصل الكوع (Elbow)',
    titleEn: 'Elbow Joint AP',
    region: 'elbow',
    regionLabelAr: 'مفصل الكوع',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [55, 65],
    masRange: [3, 6],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.elbow,
    clinicalTipAr:
      'مفصل الكوع يتطلب 55–65 kVp و 3–6 mAs بسط كامل للذراع وتحديد الجهة اليمنى أو اليسرى.',
  },
  {
    id: 'forearm_ap',
    titleAr: 'عظمة الساعد (Forearm)',
    titleEn: 'Forearm AP (Radius & Ulna)',
    region: 'forearm',
    regionLabelAr: 'عظمة الساعد',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [55, 65],
    masRange: [3, 6],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.forearm,
    clinicalTipAr:
      'الكعبرة والزند تتطلب 55–65 kVp و 3–6 mAs مع شمول مفصلي الكوع والرسغ وتحديد الجهة.',
  },
  {
    id: 'wrist_pa',
    titleAr: 'مفصل الرسغ (Wrist)',
    titleEn: 'Wrist Joint PA',
    region: 'wrist',
    regionLabelAr: 'مفصل الرسغ',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'PA',
    projectionLabelAr: 'خلفي-أمامي (PA)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [50, 60],
    masRange: [2, 4],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.wrist,
    clinicalTipAr:
      'الرسغ وعظامه الدقيقة تحتاج 50–60 kVp و 2–4 mAs مع تحديد الرسغ الأيمن أو الأيسر.',
  },
  {
    id: 'hand_pa',
    titleAr: 'اليد (Hand PA)',
    titleEn: 'Hand PA',
    region: 'hand',
    regionLabelAr: 'اليد',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'PA',
    projectionLabelAr: 'خلفي-أمامي (PA)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [50, 60],
    masRange: [2, 4],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.hand,
    clinicalTipAr:
      'تصوير اليد PA يتطلب 50–60 kVp و 2–4 mAs مع تفريق الأصابع وتحديد اليد اليمين أو اليسار.',
  },
  {
    id: 'hand_oblique',
    titleAr: 'اليد المائلة (Hand Oblique)',
    titleEn: 'Hand Oblique (45°)',
    region: 'hand',
    regionLabelAr: 'اليد',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'OBLIQUE',
    projectionLabelAr: 'مائل (Oblique 45°)',
    recommendedPosture: 'TABLE_LPO',
    postureLabelAr: 'مائل 45° (LPO)',
    kvpRange: [50, 60],
    masRange: [2, 4],
    baseFee: 17,
    imagePath: REGION_SCAN_IMAGES.hand,
    clinicalTipAr:
      'الإسقاط المائل لليد يفصل عظام المشط والزورقي عند 50–60 kVp و 2–4 mAs مع تحديد الطرف.',
  },

  // ================= PELVIS, SACRUM & LOWER LIMB =================
  {
    id: 'pelvis_ap',
    titleAr: 'الحوض (Pelvis AP)',
    titleEn: 'Pelvis AP',
    region: 'pelvis',
    regionLabelAr: 'الحوض',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [75, 85],
    masRange: [15, 30],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.pelvis,
    clinicalTipAr:
      'الحوض AP بوضعية Supine يتطلب 75–85 kVp و 15–30 mAs مع تدوير القدمين 15° للداخل.',
  },
  {
    id: 'sacrum_coccyx_ap',
    titleAr: 'العجز والعصعص (Sacrum/Coccyx)',
    titleEn: 'Sacrum & Coccyx AP',
    region: 'sacrum_coccyx',
    regionLabelAr: 'العجز والعصعص',
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [75, 85],
    masRange: [15, 30],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.sacrum_coccyx,
    clinicalTipAr:
      'تصوير العجز والعصعص يتطلب 75–85 kVp و 15–30 mAs مع إفراغ المثانة قبل الفحص.',
  },
  {
    id: 'hip_ap',
    titleAr: 'مفصل الورك (Hip)',
    titleEn: 'Hip Joint AP',
    region: 'hip',
    regionLabelAr: 'مفصل الورك',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [75, 85],
    masRange: [15, 30],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.hip,
    clinicalTipAr:
      'مفصل الورك يحتاج 75–85 kVp و 15–30 mAs مع تحديد الورك المطلوب (الأيمن أو الأيسر).',
  },
  {
    id: 'femur_ap',
    titleAr: 'عظمة الفخذ (Femur)',
    titleEn: 'Femur AP',
    region: 'femur',
    regionLabelAr: 'عظمة الفخذ',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [70, 80],
    masRange: [10, 20],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.femur,
    clinicalTipAr:
      'تصوير عظمة الفخذ القوية يتطلب 70–80 kVp و 10–20 mAs مع تحديد الفخذ اليمين أو اليسار.',
  },
  {
    id: 'knee_ap',
    titleAr: 'مفصل الركبة (Knee AP)',
    titleEn: 'Knee Joint AP',
    region: 'knee',
    regionLabelAr: 'مفصل الركبة',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [60, 70],
    masRange: [5, 10],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.knee,
    clinicalTipAr:
      'مفصل الركبة يلتزم بـ 60–70 kVp و 5–10 mAs مع التأكد من تحديد الركبة اليمنى أو اليسرى.',
  },
  {
    id: 'knee_lat_left',
    titleAr: 'مفصل الركبة الجانبي (Knee Lateral)',
    titleEn: 'Knee Joint Lateral',
    region: 'knee',
    regionLabelAr: 'مفصل الركبة',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'LATERAL',
    projectionLabelAr: 'جانبي (Lateral)',
    recommendedPosture: 'TABLE_LEFT_LAT',
    postureLabelAr: 'نائم جانبياً · يسار',
    kvpRange: [60, 70],
    masRange: [5, 10],
    baseFee: 16,
    imagePath: REGION_SCAN_IMAGES.knee,
    clinicalTipAr:
      'الوضع الجانبي للركبة مع ثني خفيف عند 60–70 kVp و 5–10 mAs مع تحديد الركبة المطلوبة.',
  },
  {
    id: 'tibia_fibula_ap',
    titleAr: 'عظمة الساق (Tibia/Fibula)',
    titleEn: 'Tibia & Fibula AP',
    region: 'tibia_fibula',
    regionLabelAr: 'عظمة الساق',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [60, 70],
    masRange: [5, 10],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.tibia_fibula,
    clinicalTipAr:
      'تصوير عظمي الساق (الظنبوب والشظية) عند 60–70 kVp و 5–10 mAs مع تحديد الساق اليمين أو اليسار.',
  },
  {
    id: 'ankle_ap',
    titleAr: 'مفصل الكاحل (Ankle)',
    titleEn: 'Ankle Joint AP',
    region: 'ankle',
    regionLabelAr: 'مفصل الكاحل',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [55, 65],
    masRange: [3, 6],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.ankle,
    clinicalTipAr:
      'الكاحل يتطلب 55–65 kVp و 3–6 mAs لإبراز الكعبين ومفصل الكاحل مع تحديد الجهة.',
  },
  {
    id: 'foot_ap',
    titleAr: 'القدم (Foot)',
    titleEn: 'Foot AP / Dorsoplantar',
    region: 'foot',
    regionLabelAr: 'القدم',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [50, 60],
    masRange: [2, 4],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.foot,
    clinicalTipAr:
      'عظام مشط القدم والرصغ تحتاج جرعة لطيفة: 50–60 kVp و 2–4 mAs مع تحديد القدم المطلوبة.',
  },
  {
    id: 'toes_ap',
    titleAr: 'أصابع القدم (Toes)',
    titleEn: 'Toes AP',
    region: 'toes',
    regionLabelAr: 'أصابع القدم',
    sideRequired: true,
    modality: 'XRAY',
    modalityLabelAr: 'أشعة سينية',
    recommendedProjection: 'AP',
    projectionLabelAr: 'أمامي-خلفي (AP)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [50, 55],
    masRange: [2, 3],
    baseFee: 15,
    imagePath: REGION_SCAN_IMAGES.toes,
    clinicalTipAr:
      'سلاميات أصابع القدم رفيعة جداً وتحتاج أقل جرعة: 50–55 kVp و 2–3 mAs مع تحديد القدم (يمين/يسار).',
  },

  // ================= CT & MRI (SHOP UPGRADES) =================
  {
    id: 'ct_chest',
    titleAr: 'أشعة مقطعية للصدر (CT Chest)',
    titleEn: 'Chest CT Scan',
    region: 'chest',
    regionLabelAr: 'الصدر',
    modality: 'CT',
    modalityLabelAr: 'أشعة مقطعية CT',
    recommendedProjection: 'AXIAL',
    projectionLabelAr: 'مقطعي محوري (Axial)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [115, 130],
    masRange: [30, 48],
    baseFee: 85,
    imagePath: CT_SCAN_IMAGE,
    clinicalTipAr:
      'التصوير المقطعي المحوري يعطي شرائح دقيقة ثلاثية الأبعاد للرئة والأوعية الدموية بوضع Supine مع كتم النفس.',
  },
  {
    id: 'ct_head',
    titleAr: 'أشعة مقطعية للدماغ والجمجمة (CT Brain)',
    titleEn: 'Head / Brain CT Scan',
    region: 'head',
    regionLabelAr: 'الجمجمة',
    modality: 'CT',
    modalityLabelAr: 'أشعة مقطعية CT',
    recommendedProjection: 'AXIAL',
    projectionLabelAr: 'مقطعي محوري (Axial)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [115, 130],
    masRange: [32, 48],
    baseFee: 90,
    imagePath: CT_SCAN_IMAGE,
    clinicalTipAr:
      'فحص طارئ وسريع لاستبعاد النزيف الدماغي والجلطات والكسور القحفية الدقيقة.',
  },
  {
    id: 'ct_pelvis',
    titleAr: 'أشعة مقطعية للحوض والبطن (CT Pelvis)',
    titleEn: 'Pelvis & Abdomen CT',
    region: 'pelvis',
    regionLabelAr: 'الحوض',
    modality: 'CT',
    modalityLabelAr: 'أشعة مقطعية CT',
    recommendedProjection: 'AXIAL',
    projectionLabelAr: 'مقطعي محوري (Axial)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [118, 130],
    masRange: [34, 50],
    baseFee: 95,
    imagePath: CT_SCAN_IMAGE,
    clinicalTipAr:
      'يوفر مقاطع عرضية فائقة الدقة لعظام الحوض والأحشاء دون تداخل الأنسجة.',
  },
  {
    id: 'ct_cervical',
    titleAr: 'أشعة مقطعية للفقرات العنقية (CT Cervical)',
    titleEn: 'Cervical Spine CT',
    region: 'cervical',
    regionLabelAr: 'الفقرات العنقية',
    modality: 'CT',
    modalityLabelAr: 'أشعة مقطعية CT',
    recommendedProjection: 'AXIAL',
    projectionLabelAr: 'مقطعي محوري (Axial)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [115, 128],
    masRange: [28, 44],
    baseFee: 90,
    imagePath: CT_SCAN_IMAGE,
    clinicalTipAr:
      'يعيد بناء الفقرات العنقية بثلاثة أبعاد لرصد الكسور الشعرية في الفقرات C1–C7.',
  },
  {
    id: 'mri_lumbar',
    titleAr: 'رنين مغناطيسي للعمود الفقري (MRI Lumbar)',
    titleEn: 'Lumbar Spine MRI',
    region: 'lumbar',
    regionLabelAr: 'الفقرات القطنية',
    modality: 'MRI',
    modalityLabelAr: 'رنين مغناطيسي MRI',
    recommendedProjection: 'SAGITTAL',
    projectionLabelAr: 'رنين سهمي (Sagittal)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [0, 0],
    masRange: [0, 0],
    rfFrequencyMhz: 63.9,
    magneticFieldTesla: 1.5,
    rfSequence: 'T1 / T2 / STIR RF',
    baseFee: 150,
    imagePath: MRI_SCAN_IMAGE,
    clinicalTipAr:
      'يعتمد جهاز الرنين المغناطيسي على الموجات الراديوية (63.9 MHz RF) والمجال المغناطيسي (1.5T) ولا يستخدم kVp أو mAs أو إشعاعاً مؤيناً لتصوير الغضاريف والأعصاب.',
  },
  {
    id: 'mri_knee',
    titleAr: 'رنين مغناطيسي لمفصل الركبة (MRI Knee)',
    titleEn: 'Knee Ligaments & Meniscus MRI',
    region: 'knee',
    regionLabelAr: 'مفصل الركبة',
    sideRequired: true,
    modality: 'MRI',
    modalityLabelAr: 'رنين مغناطيسي MRI',
    recommendedProjection: 'SAGITTAL',
    projectionLabelAr: 'رنين سهمي (Sagittal)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [0, 0],
    masRange: [0, 0],
    rfFrequencyMhz: 63.9,
    magneticFieldTesla: 1.5,
    rfSequence: 'PD / T2 Fat-Sat RF',
    baseFee: 155,
    imagePath: MRI_SCAN_IMAGE,
    clinicalTipAr:
      'يستخدم نبضات الموجات الراديوية (RF 63.9 MHz) داخل مجال مغناطيسي 1.5T دون kVp أو mAs لتقييم الرباط الصليبي والغضاريف الهلالية بدقة.',
  },
  {
    id: 'mri_head',
    titleAr: 'رنين مغناطيسي للدماغ (MRI Brain)',
    titleEn: 'Brain MRI Protocol',
    region: 'head',
    regionLabelAr: 'الجمجمة',
    modality: 'MRI',
    modalityLabelAr: 'رنين مغناطيسي MRI',
    recommendedProjection: 'SAGITTAL',
    projectionLabelAr: 'رنين سهمي (Sagittal)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [0, 0],
    masRange: [0, 0],
    rfFrequencyMhz: 63.9,
    magneticFieldTesla: 1.5,
    rfSequence: 'T1 / T2 / FLAIR RF',
    baseFee: 165,
    imagePath: MRI_SCAN_IMAGE,
    clinicalTipAr:
      'يعتمد على رنين الموجات الراديوية (RF) والمجال المغناطيسي 1.5T دون إشعاع سيني أو قيم kVp/mAs لكشف تباين أنسجة الدماغ والأعصاب القحفية.',
  },
  {
    id: 'mri_cervical',
    titleAr: 'رنين مغناطيسي للفقرات العنقية (MRI Cervical)',
    titleEn: 'Cervical Spine MRI',
    region: 'cervical',
    regionLabelAr: 'الفقرات العنقية',
    modality: 'MRI',
    modalityLabelAr: 'رنين مغناطيسي MRI',
    recommendedProjection: 'SAGITTAL',
    projectionLabelAr: 'رنين سهمي (Sagittal)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'على الظهر (Supine)',
    kvpRange: [0, 0],
    masRange: [0, 0],
    rfFrequencyMhz: 63.9,
    magneticFieldTesla: 1.5,
    rfSequence: 'T1 / T2 Sagittal RF',
    baseFee: 155,
    imagePath: MRI_SCAN_IMAGE,
    clinicalTipAr:
      'يعمل بالموجات الراديوية (63.9 MHz RF) والمجال المغناطيسي 1.5T دون kVp أو mAs لتقييم الحبل الشوكي العنقي والانزلاق الغضروفي.',
  },
  // =========================================================================
  // ULTRASOUND SUITE EXAMS ($15 EACH — 6 SPECIALIZED SONOGRAPHY PROTOCOLS)
  // =========================================================================
  {
    id: 'us_renal',
    titleAr: 'سونار الكلى (Renal Ultrasound)',
    titleEn: 'Renal Ultrasound (Kidneys)',
    region: 'kidney',
    regionLabelAr: 'الكلى',
    modality: 'ULTRASOUND',
    modalityLabelAr: 'جهاز السونار (US)',
    recommendedProjection: 'SONOGRAM',
    projectionLabelAr: 'سونار بالموجات فوق الصوتية (Convex · Color Doppler)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'استلقاء على سرير السونار (Supine)',
    kvpRange: [0, 0],
    masRange: [0, 0],
    frequencyRangeMhz: [3.5, 4.5],
    depthRangeCm: [12, 15],
    probeType: 'Convex 3.5–4.5 MHz',
    baseFee: 15,
    imagePath: ASSETS.usRenalNormalImg,
    clinicalTipAr:
      'بروتوكول الكلى: ضع الجل على منطقة الخاصرة، ثم خذ البروب وحركه فوق علامة الكلية، اختر المسبار المحدب (Convex)، واضبط التردد (3.5–4.5 MHz للبالغين أو 4.5–5.5 للأطفال) والعمق (12–15 cm أو 9–12 للأطفال).',
  },
  {
    id: 'us_ob_abdomen',
    titleAr: 'سونار البطن للحوامل (Obstetric Ultrasound)',
    titleEn: 'Obstetric Abdomen Ultrasound (Pregnancy)',
    region: 'pregnancy_abdomen',
    regionLabelAr: 'البطن للحوامل',
    modality: 'ULTRASOUND',
    modalityLabelAr: 'جهاز السونار (US)',
    recommendedProjection: 'SONOGRAM',
    projectionLabelAr: 'سونار بالموجات فوق الصوتية (Convex)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'استلقاء على سرير السونار (Supine)',
    kvpRange: [0, 0],
    masRange: [0, 0],
    frequencyRangeMhz: [3.0, 4.0],
    depthRangeCm: [15, 19],
    probeType: 'Convex 3.0–4.0 MHz',
    baseFee: 15,
    imagePath: ASSETS.usPregnancyAbdomenImg,
    clinicalTipAr:
      'بروتوكول الحمل: ضع الجل في منتصف البطن، ثم حرك البروب فوق علامة الرحم، اختر المسبار المحدب (Convex)، واضبط التردد (3.0–4.0 MHz) والعمق (15–19 cm).',
  },
  {
    id: 'us_liver_gb',
    titleAr: 'سونار الكبد والمرارة (Liver & Gallbladder US)',
    titleEn: 'Liver & Gallbladder Ultrasound',
    region: 'liver_gallbladder',
    regionLabelAr: 'الكبد والمرارة',
    modality: 'ULTRASOUND',
    modalityLabelAr: 'جهاز السونار (US)',
    recommendedProjection: 'SONOGRAM',
    projectionLabelAr: 'سونار بالموجات فوق الصوتية (Convex)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'استلقاء على سرير السونار (Supine)',
    kvpRange: [0, 0],
    masRange: [0, 0],
    frequencyRangeMhz: [3.0, 4.5],
    depthRangeCm: [13, 17],
    probeType: 'Convex 3.0–4.5 MHz',
    baseFee: 15,
    imagePath: ASSETS.usLiverGallbladderImg,
    clinicalTipAr:
      'بروتوكول الكبد والمرارة: ضع الجل أعلى يمين البطن، وحرك البروب فوق العلامة، اختر المسبار المحدب (Convex)، واضبط التردد (3.0–4.5 MHz للبالغين أو 4.0–5.0 للأطفال) والعمق (13–17 cm أو 10–13 للأطفال).',
  },
  {
    id: 'us_cardiac_echo',
    titleAr: 'إيكو القلب (Cardiac Echocardiogram)',
    titleEn: 'Transthoracic Cardiac Echo',
    region: 'cardiac_echo',
    regionLabelAr: 'القلب (إيكو)',
    modality: 'ULTRASOUND',
    modalityLabelAr: 'جهاز السونار (US)',
    recommendedProjection: 'SONOGRAM',
    projectionLabelAr: 'إيكو قلبي (Phased Array)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'استلقاء على سرير السونار (Supine)',
    kvpRange: [0, 0],
    masRange: [0, 0],
    frequencyRangeMhz: [2.5, 3.5],
    depthRangeCm: [14, 18],
    probeType: 'Phased Array 2.5–3.5 MHz',
    baseFee: 15,
    imagePath: ASSETS.usCardiacEchoImg,
    clinicalTipAr:
      'بروتوكول إيكو القلب: ضع الجل يسار الصدر، وحرك البروب فوق علامة القلب، اختر المسبار القلبي (Phased Array)، واضبط التردد (2.5–3.5 MHz للبالغين أو 3.5–4.5 للأطفال) والعمق (14–18 cm أو 11–14 للأطفال).',
  },
  {
    id: 'us_pelvis_bladder',
    titleAr: 'سونار الحوض والمثانة (Pelvis & Bladder US)',
    titleEn: 'Pelvis & Urinary Bladder Ultrasound',
    region: 'pelvis_bladder',
    regionLabelAr: 'الحوض والمثانة',
    modality: 'ULTRASOUND',
    modalityLabelAr: 'جهاز السونار (US)',
    recommendedProjection: 'SONOGRAM',
    projectionLabelAr: 'سونار حوضي (Convex)',
    recommendedPosture: 'SUPINE',
    postureLabelAr: 'استلقاء على سرير السونار (Supine)',
    kvpRange: [0, 0],
    masRange: [0, 0],
    frequencyRangeMhz: [3.5, 5.0],
    depthRangeCm: [12, 16],
    probeType: 'Convex 3.5–5.0 MHz',
    baseFee: 15,
    imagePath: ASSETS.usPelvisBladderImg,
    clinicalTipAr:
      'بروتوكول الحوض والمثانة: ضع الجل أسفل البطن فوق المثانة، وحرك البروب فوق العلامة، اختر المسبار المحدب (Convex)، واضبط التردد (3.5–5.0 MHz للبالغين أو 4.5–5.5 للأطفال) والعمق (12–16 cm أو 9–12 للأطفال).',
  },
];

export const UPGRADES: UpgradeItem[] = [
  {
    id: 'lead_shield',
    titleAr: 'درع رصاصي للحماية الإشعاعية',
    subtitleAr: 'Lead Apron & Gonadal Shield',
    descriptionAr:
      'توفير دروع الرصاص الواقية للمرضى أثناء التصوير يرفع التقييم الطبي ويضيف $1 مكافأة أمان لكل فحص + $60 منحة تركيب فورية.',
    cost: 3600,
    installReward: 60,
    category: 'safety',
    benefitSummaryAr: '+$1 مكافأة أمان لكل فحص · منحة $60',
    imagePath: ASSETS.shopLeadApronImg,
  },
  {
    id: 'area_radiation_monitor',
    titleAr: 'جهاز رصد وإنذار الإشعاع الجداري',
    subtitleAr: 'Wall Radiation Area Monitor',
    descriptionAr:
      'كاشف رقمي يراقب مستوى الإشعاع في الغرفة باستمرار ويرفع التزام السلامة المهنية بمكافأة $1 لكل فحص + $85 مكافأة شراء.',
    cost: 5200,
    installReward: 85,
    category: 'safety',
    benefitSummaryAr: 'مراقبة مستمرة + $1 لكل فحص · منحة $85',
    imagePath: ASSETS.shopAreaMonitorImg,
  },
  {
    id: 'dosimeter_badge',
    titleAr: 'مقياس الجرعة الشخصي الذكي',
    subtitleAr: 'Digital Personal Dosimeter',
    descriptionAr:
      'يعرض لك مؤشر توافق الجرعة الفوري في لوحة التحكم قبل إطلاق الأشعة لتجنب تلف الأفلام ويضيف $1 أمان لكل فحص + $100 مكافأة شراء.',
    cost: 6400,
    installReward: 100,
    category: 'safety',
    benefitSummaryAr: 'مؤشر kVp/mAs + $1 لكل فحص · منحة $100',
    imagePath: ASSETS.shopDosimeterBadgeImg,
  },
  {
    id: 'thyroid_collar',
    titleAr: 'طوق الغدة الدرقية ونظارة الرصاص',
    subtitleAr: 'Thyroid Collar & Lead Eyewear',
    descriptionAr:
      'حماية تخصصية إضافية للرقبة والعينين من الإشعاع المشتت ترفع معايير السلامة وتضيف $1 لكل فحص + $130 مكافأة تركيب.',
    cost: 8400,
    installReward: 130,
    category: 'safety',
    benefitSummaryAr: '+$1 مكافأة سلامة لكل فحص · منحة $130',
    imagePath: ASSETS.shopDosimeterBadgeImg,
  },
  {
    id: 'lead_glass_barrier',
    titleAr: 'زجاج رصاصي مُعزّز لغرفة التحكم',
    subtitleAr: 'Heavy Lead-Glass Control Shield',
    descriptionAr:
      'نافذة مراقبة سميكة مُطعّمة بالرصاص تعزل غرفة التحكم تماماً عن التشتت الإشعاعي وتضيف $2 أمان لكل فحص + $160 مكافأة تركيب.',
    cost: 10400,
    installReward: 160,
    category: 'safety',
    benefitSummaryAr: '+$2 مكافأة عزل لكل فحص · منحة $160',
    imagePath: ASSETS.shopLeadGlassImg,
  },
  {
    id: 'auto_processor',
    titleAr: 'ماكينة تحميض أفلام آلية',
    subtitleAr: 'Automatic Film Processor',
    descriptionAr:
      'يسرّع قراءة الكاسيت في جهاز CR ويحسن التباين التشخيصي مع إضافة $1 مكافأة دقة لكل فحص + $180 مكافأة شراء.',
    cost: 11000,
    installReward: 180,
    category: 'efficiency',
    benefitSummaryAr: 'قراءة أسرع + $1 لكل فحص · منحة $180',
    imagePath: ASSETS.shopAutoProcessorImg,
  },
  {
    id: 'immobilization_kit',
    titleAr: 'طقم وسائد وأحزمة تثبيت المريض',
    subtitleAr: 'Positioning Wedges & Pads',
    descriptionAr:
      'يمنع اهتزاز المريض ويوسّع هامش التسامح في قيم kVp و mAs لتقليل إعادة التصوير مع $1 جودة لكل فحص + $210 مكافأة شراء.',
    cost: 13600,
    installReward: 210,
    category: 'efficiency',
    benefitSummaryAr: 'توسيع هامش الجرعة + $1 لكل فحص · منحة $210',
    imagePath: ASSETS.shopImmobilizationKitImg,
  },
  {
    id: 'bucky_grid',
    titleAr: 'شبكة تقليل التشتت الإشعاعي (Bucky Grid)',
    subtitleAr: 'Anti-Scatter Carbon Bucky Grid',
    descriptionAr:
      'شبكة دقيقة من ألياف الكربون تمتص الأشعة المشتتة لإبراز تفاصيل العظام بوضوح وتوسيع هامش التعريض مع $1 جودة لكل فحص + $230 مكافأة.',
    cost: 14800,
    installReward: 230,
    category: 'efficiency',
    benefitSummaryAr: 'تباين أدق + $1 لكل فحص · منحة $230',
    imagePath: ASSETS.shopBuckyGridImg,
  },
  {
    id: 'collimator_laser',
    titleAr: 'موجّه الليزر والمُحدِّد الدقيق',
    subtitleAr: 'Precision Laser Collimator',
    descriptionAr:
      'تحديد ليزري متقاطع لحقل الأشعة يقلل التشتت الإشعاعي ويرفع التقييم التشخيصي بمقدار $1 لكل فحص + $260 مكافأة تركيب.',
    cost: 16400,
    installReward: 260,
    category: 'efficiency',
    benefitSummaryAr: 'تحديد ليزري + $1 لكل فحص · منحة $260',
    imagePath: ASSETS.shopLaserCollimatorImg,
  },
  {
    id: 'protocol_assist',
    titleAr: 'مساعد البروتوكول الذكي',
    subtitleAr: 'Protocol Auto-Calibration',
    descriptionAr:
      'يُضيف زر ضبط تلقائي للأشعة والسونار بنقرة واحدة لمنع هدر الأفلام والأخطاء مع $1 مكافأة دقة لكل فحص + $300 مكافأة تركيب.',
    cost: 19000,
    installReward: 300,
    category: 'efficiency',
    benefitSummaryAr: 'ضبط تلقائي + $1 لكل فحص · منحة $300',
    imagePath: ASSETS.shopDrSystemImg,
  },
  {
    id: 'aec_sensor',
    titleAr: 'مستشعر التعريض التلقائي (AEC)',
    subtitleAr: 'Automatic Exposure Control (AEC)',
    descriptionAr:
      'غرفة تأين ثلاثية الحقول تضبط التعريض تلقائياً لمنع احتراق أو بهتان الأفلام وتضيف $2 مكافأة دقة لكل فحص + $350 مكافأة تركيب.',
    cost: 22000,
    installReward: 350,
    category: 'efficiency',
    benefitSummaryAr: 'حماية AEC ذكية + $2 لكل فحص · منحة $350',
    imagePath: ASSETS.shopAecSensorImg,
  },
  {
    id: 'waiting_room',
    titleAr: 'توسعة صالة استقبال المرضى',
    subtitleAr: 'Waiting Room Expansion',
    descriptionAr:
      'زيادة سعة صالة الانتظار إلى 6 مرضى مع رفع عدد المراجعين اليومي للعيادة إلى 20–25 مريضاً + $400 مكافأة توسعة فورية.',
    cost: 24000,
    installReward: 400,
    category: 'efficiency',
    benefitSummaryAr: '20–25 مريضاً يومياً · منحة $400',
    imagePath: ASSETS.clinicReceptionImg,
  },
  {
    id: 'ergonomic_table_pad',
    titleAr: 'مرتبة طبية مريحة لطاولة الأشعة',
    subtitleAr: 'Radiolucent Memory-Foam Table Pad',
    descriptionAr:
      'حشوة طبية شفافة للأشعة تثبّت العمود الفقري والحوض براحة للمريض وتضيف $2 مكافأة راحة وجودة لكل فحص + $420 مكافأة تركيب.',
    cost: 27000,
    installReward: 420,
    category: 'efficiency',
    benefitSummaryAr: 'ثبات وراحة + $2 لكل فحص · منحة $420',
    imagePath: ASSETS.shopTablePadImg,
  },
  {
    id: 'tube_cooler',
    titleAr: 'نظام تبريد أنبوب الأشعة الفائق',
    subtitleAr: 'High-Capacity Tube Cooling',
    descriptionAr:
      'يخفض حرارة أنبوب الأشعة ويسرّع دورة التعريض وقراءة CR بنسبة 40% مع $2 كفاءة لكل فحص + $460 مكافأة تركيب.',
    cost: 29000,
    installReward: 460,
    category: 'efficiency',
    benefitSummaryAr: 'سرعة مضاعفة + $2 لكل فحص · منحة $460',
    imagePath: ASSETS.shopLaserCollimatorImg,
  },
  {
    id: 'hepa_sterilizer',
    titleAr: 'منظومة تعقيم وتنقية الهواء الطبي (HEPA)',
    subtitleAr: 'Medical HEPA & UV-C Air Sterilizer',
    descriptionAr:
      'جهاز تنقية وتعقيم متطور بالهواء النقي والأشعة فوق البنفسجية يرفع تصنيف النظافة للأشعة والسونار بمقدار $2 لكل فحص + $520 مكافأة.',
    cost: 33000,
    installReward: 520,
    category: 'staff',
    benefitSummaryAr: '+$2 تعقيم وجودة لكل فحص · منحة $520',
    imagePath: ASSETS.shopHepaSterilizerImg,
  },
  {
    id: 'dry_laser_printer',
    titleAr: 'طابعة أفلام ليزرية جافة (DryView)',
    subtitleAr: 'Dry Laser Medical Imager',
    descriptionAr:
      'طباعة طبية فائقة التباين للنتائج والأقراص للمرضى ترفع عائد كل فحص أشعة وسونار بمقدار $2 لكل فحص + $600 مكافأة تركيب.',
    cost: 37000,
    installReward: 600,
    category: 'efficiency',
    benefitSummaryAr: '+$2 رسوم طباعة لكل فحص · منحة $600',
    imagePath: ASSETS.shopDryPrinterImg,
  },
  {
    id: 'ai_pacs',
    titleAr: 'منظومة PACS الذكية لتحليل الصور',
    subtitleAr: 'Dual-Monitor AI PACS Suite',
    descriptionAr:
      'محطة قراءة طبية مزدوجة تساعدك على ضبط التباين والتشخيص بدقة عالية وتضيف $2 لكل فحص + $780 مكافأة تركيب.',
    cost: 48000,
    installReward: 780,
    category: 'efficiency',
    benefitSummaryAr: '+$2 دقة تشخيصية لكل فحص · منحة $780',
    imagePath: ASSETS.shopAiPacsImg,
  },
  {
    id: 'teleradiology_link',
    titleAr: 'نظام استشارات الأشعة عن بُعد (Teleradiology)',
    subtitleAr: 'Encrypted Teleradiology Hub',
    descriptionAr:
      'ربط مباشر ومشفّر مع استشاريي الأشعة لإصدار تقارير فورية متخصصة، يضيف $2 عائد استشارة لكل فحص + $920 مكافأة تركيب.',
    cost: 57000,
    installReward: 920,
    category: 'modality',
    benefitSummaryAr: '+$2 تقرير استشاري لكل فحص · منحة $920',
    imagePath: ASSETS.shopTeleradiologyImg,
  },
  {
    id: 'digital_dr',
    titleAr: 'جهاز الأشعة الرقمي (DR)',
    subtitleAr: 'Digital Radiography Flat-Panel',
    descriptionAr:
      'التحول من نظام CR إلى التصوير الرقمي المباشر DR! بدون استهلاك أفلام أو قارئ CR، مع مكافأة +$2 لكل فحص أشعة + $1,050 مكافأة تركيب!',
    cost: 64000,
    installReward: 1050,
    category: 'modality',
    benefitSummaryAr: 'تصوير فوري بدون أفلام · +$2/فحص · منحة $1,050',
    imagePath: ASSETS.shopDrSystemImg,
  },
  {
    id: 'vip_lounge',
    titleAr: 'جناح وصالة انتظار VIP الفاخرة',
    subtitleAr: 'VIP Patient Comfort Lounge',
    descriptionAr:
      'تجهيز صالة راحة فاخرة للمراجعين بإضاءة هادئة وضيافة طبية ترفع دخل العيادة بمقدار $2 لكل فحص + $1,250 مكافأة افتتاح!',
    cost: 76000,
    installReward: 1250,
    category: 'modality',
    benefitSummaryAr: '+$2 عائد VIP لكل فحص · منحة $1,250',
    imagePath: ASSETS.shopVipLoungeImg,
  },
  {
    id: 'wireless_footswitch',
    titleAr: 'دواسة تحكم لاسلكية مزدوجة',
    subtitleAr: 'Dual-Pedal Wireless Footswitch',
    descriptionAr:
      'دواسة قدم لاسلكية للتحضير وإطلاق التعريض تسرّع وتيرة العمل وتضيف $1 جودة لكل فحص أشعة أو سونار + $75 مكافأة تركيب.',
    cost: 4600,
    installReward: 75,
    category: 'efficiency',
    benefitSummaryAr: '+$1 كفاءة لكل فحص · منحة $75',
    imagePath: ASSETS.shopLaserCollimatorImg,
  },
  {
    id: 'rolling_lead_barrier',
    titleAr: 'حاجز رصاصي متنقل بعجلات',
    subtitleAr: 'Mobile Rolling Lead Barrier',
    descriptionAr:
      'حاجز وقاية متحرك بسماكة مكافئة 2 ملم رصاص يحمي الطاقم في الحالات الطارئة ويضيف $1 أمان لكل فحص أشعة + $80 مكافأة تركيب.',
    cost: 4800,
    installReward: 80,
    category: 'safety',
    benefitSummaryAr: '+$1 أمان لكل فحص أشعة · منحة $80',
    imagePath: ASSETS.shopLeadApronImg,
  },
  {
    id: 'pediatric_gonadal_set',
    titleAr: 'طقم حماية إشعاعية للأطفال',
    subtitleAr: 'Pediatric Protective Shield Set',
    descriptionAr:
      'واقيات رصاصية مخصصة لمقاسات الأطفال لحماية الأعضاء الحساسة، تضيف $1 أمان لكل فحص أشعة + $100 مكافأة تركيب.',
    cost: 6200,
    installReward: 100,
    category: 'safety',
    benefitSummaryAr: '+$1 أمان للأطفال · منحة $100',
    imagePath: ASSETS.shopDosimeterBadgeImg,
  },
  {
    id: 'digital_angle_caliper',
    titleAr: 'مقياس زوايا أنبوب الأشعة الرقمي',
    subtitleAr: 'Digital Beam Angle Caliper',
    descriptionAr:
      'مقياس ميل إلكتروني دقيق لضبط زوايا أنبوب الأشعة بدقة متناهية، يضيف $1 جودة لكل فحص أشعة + $120 مكافأة تركيب.',
    cost: 7200,
    installReward: 120,
    category: 'efficiency',
    benefitSummaryAr: '+$1 دقة زوايا لكل فحص · منحة $120',
    imagePath: ASSETS.shopImmobilizationKitImg,
  },
  {
    id: 'door_interlock_beacon',
    titleAr: 'قفل أمان ومصباح تحذير الباب',
    subtitleAr: 'Door Interlock & X-Ray Beacon',
    descriptionAr:
      'نظام ربط آلي لباب غرفة الأشعة مع إشارة ضوئية تحذيرية أثناء التعريض، يضيف $1 أمان لكل فحص أشعة + $130 مكافأة تركيب.',
    cost: 7800,
    installReward: 130,
    category: 'safety',
    benefitSummaryAr: '+$1 أمان غرفة الأشعة · منحة $130',
    imagePath: ASSETS.shopAreaMonitorImg,
  },
  {
    id: 'triage_coordinator',
    titleAr: 'منسق استقبال وفرز المراجعين',
    subtitleAr: 'Patient Triage Coordinator',
    descriptionAr:
      'موظف استقبال مختص ينظّم ملفات المرضى ويتحقق من التحضيرات قبل الدخول، يضيف $1 جودة لكل فحص + $150 مكافأة.',
    cost: 9200,
    installReward: 150,
    category: 'staff',
    benefitSummaryAr: '+$1 تنظيم لكل فحص · منحة $150',
    imagePath: ASSETS.clinicReceptionImg,
  },
  {
    id: 'heated_gel_warmer',
    titleAr: 'جهاز تدفئة جل السونار المزدوج',
    subtitleAr: 'Dual-Bay Ultrasound Gel Warmer',
    descriptionAr:
      'يحافظ على حرارة الجل الصوتي بدرجة الجسم لراحة المريض ونقاء الموجات فوق الصوتية، يضيف $2 لكل فحص سونار + $160 مكافأة.',
    cost: 9600,
    installReward: 160,
    category: 'efficiency',
    benefitSummaryAr: '+$2 جودة سونار · منحة $160',
    imagePath: ASSETS.shopUltrasoundGelImg,
  },
  {
    id: 'barium_wall_lining',
    titleAr: 'عزل الجدران بطبقة الباريوم',
    subtitleAr: 'Barium Plaster Wall Shielding',
    descriptionAr:
      'تكسية طبية عالية الكثافة بكبريتات الباريوم تمنع تسرب الإشعاع عبر الجدران وتضيف $2 أمان لكل فحص أشعة + $200 مكافأة.',
    cost: 12200,
    installReward: 200,
    category: 'safety',
    benefitSummaryAr: '+$2 أمان إنشائي لكل فحص · منحة $200',
    imagePath: ASSETS.shopLeadGlassImg,
  },
  {
    id: 'probe_sanitizer_uv',
    titleAr: 'وحدة تعقيم مجسات السونار بالأشعة',
    subtitleAr: 'UV-C Ultrasound Probe Chamber',
    descriptionAr:
      'خزانة تعقيم متطورة بالأشعة فوق البنفسجية لمجسات السونار، ترفع معايير الأمان وتضيف $2 لكل فحص سونار + $220 مكافأة.',
    cost: 13500,
    installReward: 220,
    category: 'modality',
    benefitSummaryAr: '+$2 تعقيم مجسات سونار · منحة $220',
    imagePath: ASSETS.shopHepaSterilizerImg,
  },
  {
    id: 'carbon_floating_table',
    titleAr: 'طاولة فحص كربونية عائمة',
    subtitleAr: 'Motorized Carbon Floating Table',
    descriptionAr:
      'طاولة أشعة من ألياف الكربون قليلة الامتصاص تتحرك آلياً بـ 4 اتجاهات، تضيف $2 جودة لكل فحص أشعة + $240 مكافأة.',
    cost: 14200,
    installReward: 240,
    category: 'efficiency',
    benefitSummaryAr: '+$2 وضوح لكل فحص أشعة · منحة $240',
    imagePath: ASSETS.shopTablePadImg,
  },
  {
    id: 'digital_dap_meter',
    titleAr: 'مقياس مساحة الجرعة الرقمي (DAP)',
    subtitleAr: 'Digital DAP Dose Area Meter',
    descriptionAr:
      'حساس مثبت على المحدد يقيس الجرعة الإشعاعية بدقة لكل مريض ويضيف $2 أمان لكل فحص أشعة + $250 مكافأة تركيب.',
    cost: 15400,
    installReward: 250,
    category: 'safety',
    benefitSummaryAr: '+$2 توثيق الجرعة · منحة $250',
    imagePath: ASSETS.shopAreaMonitorImg,
  },
  {
    id: 'infection_ctrl_nurse',
    titleAr: 'أخصائي مكافحة العدوى والتعقيم',
    subtitleAr: 'Infection Control Specialist',
    descriptionAr:
      'كادر تمريضي مختص بتعقيم الغرف والأسطح بين كل مريض وآخر، يضيف $2 أمان لكل فحص أشعة وسونار + $275 مكافأة.',
    cost: 16800,
    installReward: 275,
    category: 'staff',
    benefitSummaryAr: '+$2 أمان ومكافحة عدوى · منحة $275',
    imagePath: ASSETS.shopHepaSterilizerImg,
  },
  {
    id: 'dual_track_suspension',
    titleAr: 'ذراع تعليق سقفي مزدوج المسار',
    subtitleAr: 'Ceiling Tube Suspension Servo',
    descriptionAr:
      'نظام سكك سقفية متوازن يسهّل توجيه الأنبوب نحو الطاولة أو البكي الجداري، يضيف $2 جودة لكل فحص أشعة + $300 مكافأة.',
    cost: 18500,
    installReward: 300,
    category: 'efficiency',
    benefitSummaryAr: '+$2 سرعة توجيه الأنبوب · منحة $300',
    imagePath: ASSETS.shopLaserCollimatorImg,
  },
  {
    id: 'wireless_scatter_pod',
    titleAr: 'حساس لاسلكي لقياس التشتت الإشعاعي',
    subtitleAr: 'Wireless Scatter Telemetry Pod',
    descriptionAr:
      'شبكة مجسات لاسلكية تنبّه التقني فوراً عند ارتفاع التشتت الإشعاعي وتضيف $2 أمان لكل فحص أشعة + $320 مكافأة.',
    cost: 19600,
    installReward: 320,
    category: 'safety',
    benefitSummaryAr: '+$2 رصد تشتت لاسلكي · منحة $320',
    imagePath: ASSETS.shopDosimeterBadgeImg,
  },
  {
    id: 'panel_battery_dock',
    titleAr: 'محطة شحن سريع للوحات التصوير',
    subtitleAr: 'Rapid Panel Charging Dock',
    descriptionAr:
      'شاحن فائق السرعة لبطاريات لوحات التصوير الرقمية يمنع أي توقف ويزيد العائد $2 لكل فحص أشعة + $370 مكافأة.',
    cost: 22800,
    installReward: 370,
    category: 'efficiency',
    benefitSummaryAr: '+$2 جاهزية مستمرة · منحة $370',
    imagePath: ASSETS.shopDrSystemImg,
  },
  {
    id: 'ceiling_acrylic_shield',
    titleAr: 'حاجز أكريليك رصاصي معلّق',
    subtitleAr: 'Suspended Lead-Acrylic Shield',
    descriptionAr:
      'واقي زجاجي رصاصي شفاف معلّق بذراع مفصلية يحمي الجزء العلوي دون حجب الرؤية، يضيف $2 أمان لكل فحص أشعة + $410 مكافأة.',
    cost: 25000,
    installReward: 410,
    category: 'safety',
    benefitSummaryAr: '+$2 درع شفاف لكل فحص · منحة $410',
    imagePath: ASSETS.shopLeadGlassImg,
  },
  {
    id: 'cassette_barcode_hub',
    titleAr: 'نظام تتبع الكاسيت بالباركود (RFID)',
    subtitleAr: 'RFID Cassette Barcode Tracker',
    descriptionAr:
      'ربط تلقائي ذكي بين ملف المريض والكاسيت بالباركود لمنع أي خطأ إداري مع $2 جودة لكل فحص أشعة + $430 مكافأة.',
    cost: 26400,
    installReward: 430,
    category: 'efficiency',
    benefitSummaryAr: '+$2 أتمتة الكاسيت · منحة $430',
    imagePath: ASSETS.shopAutoProcessorImg,
  },
  {
    id: 'biomed_calib_eng',
    titleAr: 'مهندس معايرة وصيانة الأجهزة الطبية',
    subtitleAr: 'Biomedical Calibration Engineer',
    descriptionAr:
      'مهندس أجهزة طبية مقيم يضبط دقة أنابيب الأشعة ومجسات السونار يومياً ويضيف $2 جودة لكل فحص + $450 مكافأة.',
    cost: 27500,
    installReward: 450,
    category: 'staff',
    benefitSummaryAr: '+$2 معايرة يومية لكل فحص · منحة $450',
    imagePath: ASSETS.shopAecSensorImg,
  },
  {
    id: 'cardiac_phased_probe',
    titleAr: 'مسبار إيكو قلبي عالي النطاق (Phased)',
    subtitleAr: 'Wideband Cardiac Phased Probe',
    descriptionAr:
      'مسبار بلوري أحادي واسع النطاق يُظهر صمامات القلب وتروية الأعضاء بدقة عالية، يضيف $3 جودة لكل فحص سونار + $490 مكافأة.',
    cost: 29500,
    installReward: 490,
    category: 'modality',
    benefitSummaryAr: '+$3 دقة إيكو وسونار · منحة $490',
    imagePath: ASSETS.usCardiacEchoImg,
  },
  {
    id: 'motorized_wall_bucky',
    titleAr: 'حامل بكي جداري آلي الحركة',
    subtitleAr: 'Motorized Wall Bucky Stand',
    descriptionAr:
      'ستاند بكي عمودي بمحرك كهربائي يسهّل تصوير الصدر والعمود الفقري وقوفاً ويضيف $2 جودة لكل فحص أشعة + $510 مكافأة.',
    cost: 31000,
    installReward: 510,
    category: 'efficiency',
    benefitSummaryAr: '+$2 تصوير وقوف أسرع · منحة $510',
    imagePath: ASSETS.shopBuckyGridImg,
  },
  {
    id: 'dose_audit_logger',
    titleAr: 'نظام تدقيق وتوثيق الجرعات التلقائي',
    subtitleAr: 'Automated Radiation Audit System',
    descriptionAr:
      'منظومة أرشفة ومراقبة آلية لجرعات الإشعاع حسب المعايير الدولية، تضيف $3 أمان لكل فحص أشعة + $530 مكافأة.',
    cost: 32500,
    installReward: 530,
    category: 'safety',
    benefitSummaryAr: '+$3 تدقيق أمان لكل فحص · منحة $530',
    imagePath: ASSETS.shopAiPacsImg,
  },
  {
    id: 'pediatric_comfort_aid',
    titleAr: 'أخصائي تهيئة وراحة الأطفال',
    subtitleAr: 'Pediatric Comfort Specialist',
    descriptionAr:
      'أخصائي تعامل نفسي مع الأطفال يهدئ المرضى الصغار لمنع الحركة أثناء التصوير ويضيف $3 جودة لكل فحص + $580 مكافأة.',
    cost: 35000,
    installReward: 580,
    category: 'staff',
    benefitSummaryAr: '+$3 عناية بالأطفال لكل فحص · منحة $580',
    imagePath: ASSETS.patientChildBoyImg,
  },
  {
    id: 'hf_inverter_generator',
    titleAr: 'مولّد أشعة عالي التردد (80kW)',
    subtitleAr: 'High-Frequency X-Ray Generator',
    descriptionAr:
      'مولّد عاكس عالي التردد يضمن ثبات الجهد وتقليل زمن التعريض للحصول على أوضح صورة، يضيف $3 جودة لكل فحص أشعة + $630 مكافأة.',
    cost: 38500,
    installReward: 630,
    category: 'efficiency',
    benefitSummaryAr: '+$3 ثبات تعريض لكل فحص · منحة $630',
    imagePath: ASSETS.shopAecSensorImg,
  },
  {
    id: 'portable_ward_xray',
    titleAr: 'جهاز أشعة متنقل للأجنحة والطوارئ',
    subtitleAr: 'Mobile Ward X-Ray Cart',
    descriptionAr:
      'وحدة أشعة متنقلة ببطارية قوية لخدمة الحالات الحرجة وغير القادرة على الحركة، تضيف $3 جودة لكل فحص أشعة + $680 مكافأة.',
    cost: 41000,
    installReward: 680,
    category: 'modality',
    benefitSummaryAr: '+$3 تصوير متنقل لكل فحص · منحة $680',
    imagePath: ASSETS.shopDrSystemImg,
  },
  {
    id: 'negative_pressure_lock',
    titleAr: 'بوابة عزل وتعقيم بالضغط السلبي',
    subtitleAr: 'Negative-Pressure Isolation Lock',
    descriptionAr:
      'غرفة عزل وتوازن هوائي تمنع انتقال العدوى داخل أقسام الأشعة والسونار وتضيف $3 أمان لكل فحص + $720 مكافأة.',
    cost: 44000,
    installReward: 720,
    category: 'safety',
    benefitSummaryAr: '+$3 أمان وعزل لكل فحص · منحة $720',
    imagePath: ASSETS.shopHepaSterilizerImg,
  },
  {
    id: 'ergonomic_dual_console',
    titleAr: 'مكتب تحكم طبي ثنائي الشاشات',
    subtitleAr: 'Ergonomic Dual-Screen Console',
    descriptionAr:
      'منصة تحكم مريحة قابلة لتعديل الارتفاع بشاشات مزدوجة لرفع سرعة ودقة الفحص بمقدار $3 لكل فحص + $760 مكافأة.',
    cost: 46000,
    installReward: 760,
    category: 'efficiency',
    benefitSummaryAr: '+$3 كفاءة تحكم لكل فحص · منحة $760',
    imagePath: ASSETS.shopAiPacsImg,
  },
  {
    id: 'mammography_addon',
    titleAr: 'وحدة تصوير الثدي عالية الدقة',
    subtitleAr: 'Micro-Focus Mammography Suite',
    descriptionAr:
      'تجهيز تخصصي ببؤرة مجهرية عالية الدقة لفحوصات الأنسجة الرخوة يرفع العائد $3 لكل فحص أشعة + $840 مكافأة تركيب.',
    cost: 51000,
    installReward: 840,
    category: 'modality',
    benefitSummaryAr: '+$3 تصوير دقيق لكل فحص · منحة $840',
    imagePath: ASSETS.shopBuckyGridImg,
  },
  {
    id: 'acoustic_room_panels',
    titleAr: 'ألواح عزل صوتي لغرف الفحص',
    subtitleAr: 'Acoustic Noise-Damping Panels',
    descriptionAr:
      'تكسية صوتية طبية تمتص الضجيج وتوفّر هدوءاً تاماً للمريض والتقني، تضيف $3 جودة لكل فحص أشعة أو سونار + $890 مكافأة.',
    cost: 54000,
    installReward: 890,
    category: 'efficiency',
    benefitSummaryAr: '+$3 هدوء وجودة لكل فحص · منحة $890',
    imagePath: ASSETS.shopTablePadImg,
  },
  {
    id: 'rad_decon_station',
    titleAr: 'محطة طوارئ وسلامة إشعاعية متكاملة',
    subtitleAr: 'Radiation Safety & Decon Kit',
    descriptionAr:
      'تجهيز أمان متقدم للطوارئ الإشعاعية والمراقبة المستمرة يرفع اعتماد السلامة بمقدار $4 لكل فحص أشعة + $950 مكافأة.',
    cost: 58000,
    installReward: 950,
    category: 'safety',
    benefitSummaryAr: '+$4 أمان متقدم لكل فحص · منحة $950',
    imagePath: ASSETS.shopAreaMonitorImg,
  },
  {
    id: 'qa_calibration_phantom',
    titleAr: 'طقم معايرة وفحص الجودة الهندسي (QA)',
    subtitleAr: 'Automated QA Calibration Kit',
    descriptionAr:
      'فانتوم اختبار دقة الخطوط والتباين الرمادي يضمن أعلى جودة تشخيصية ويضيف $3 لكل فحص + $1,040 مكافأة تركيب.',
    cost: 63000,
    installReward: 1040,
    category: 'efficiency',
    benefitSummaryAr: '+$3 ضمان جودة لكل فحص · منحة $1,040',
    imagePath: ASSETS.shopAecSensorImg,
  },
  {
    id: 'consultant_radiologist',
    titleAr: 'استشاري أشعة مناوب للتقارير',
    subtitleAr: 'On-Call Consultant Radiologist',
    descriptionAr:
      'تعاقد مع استشاري أشعة معتمد لمراجعة الحالات وإصدار تقارير فورية موثّقة، يضيف $4 جودة لكل فحص + $1,100 مكافأة.',
    cost: 66000,
    installReward: 1100,
    category: 'staff',
    benefitSummaryAr: '+$4 تقرير استشاري لكل فحص · منحة $1,100',
    imagePath: ASSETS.shopTeleradiologyImg,
  },
  {
    id: 'c_arm_fluoroscopy',
    titleAr: 'جهاز التنظير الفلوري المتنقل (C-Arm)',
    subtitleAr: 'Mobile C-Arm Fluoroscopy Unit',
    descriptionAr:
      'منظومة تصوير حي متحركة لتوجيه الكسور والعمليات الدقيقة، ترفع القيمة التشخيصية للعيادة بمقدار $4 لكل فحص أشعة + $1,140 مكافأة.',
    cost: 69000,
    installReward: 1140,
    category: 'modality',
    benefitSummaryAr: '+$4 تنظير فلوري لكل فحص · منحة $1,140',
    imagePath: ASSETS.shopCtScannerImg,
  },
  {
    id: 'dexa_bone_scanner',
    titleAr: 'جهاز قياس هشاشة العظام (DEXA)',
    subtitleAr: 'Dual-Energy DEXA Bone Suite',
    descriptionAr:
      'وحدة قياس كثافة المعادن بالعظام ثنائية الطاقة توسّع خدمات العيادة التخصصية وتضيف $4 لكل فحص أشعة + $1,240 مكافأة.',
    cost: 75000,
    installReward: 1240,
    category: 'modality',
    benefitSummaryAr: '+$4 فحص DEXA لكل فحص · منحة $1,240',
    imagePath: ASSETS.shopTablePadImg,
  },
  {
    id: 'dicom_fiber_archive',
    titleAr: 'خادم أرشفة DICOM بالألياف الضوئية',
    subtitleAr: '10Gbps DICOM Fiber Archive',
    descriptionAr:
      'خادم أرشفة فائق السرعة 10 جيجابت/ثانية لحفظ صور الأشعة والسونار دون فقدان دقة، يضيف $4 جودة لكل فحص + $1,350 مكافأة.',
    cost: 81000,
    installReward: 1350,
    category: 'efficiency',
    benefitSummaryAr: '+$4 أرشفة فورية لكل فحص · منحة $1,350',
    imagePath: ASSETS.shopTeleradiologyImg,
  },
  {
    id: 'dental_opg_ceph',
    titleAr: 'جهاز أشعة الأسنان البانورامي (OPG)',
    subtitleAr: 'Panoramic Dental OPG Rig',
    descriptionAr:
      'جناح متكامل لتصوير الفكين والأسنان والجمجمة الجانبية يضيف $4 عائد تخصصي لكل فحص أشعة + $1,390 مكافأة.',
    cost: 84000,
    installReward: 1390,
    category: 'modality',
    benefitSummaryAr: '+$4 عائد OPG لكل فحص · منحة $1,390',
    imagePath: ASSETS.xrayFacialBonesImg,
  },
  {
    id: 'hospital_faraday_vault',
    titleAr: 'درع غرف متكامل ضد الإشعاع والتشويش',
    subtitleAr: 'Full-Room Lead & RF Vault',
    descriptionAr:
      'تغليف هندسي كامل للجدران والأبواب بعزل رصاصي وكهرومغناطيسي بمعايير المستشفيات الكبرى، يضيف $4 أمان لكل فحص + $1,450 مكافأة.',
    cost: 86000,
    installReward: 1450,
    category: 'safety',
    benefitSummaryAr: '+$4 عزل شامل لكل فحص · منحة $1,450',
    imagePath: ASSETS.shopLeadGlassImg,
  },
  {
    id: 'color_doppler_4d',
    titleAr: 'محرك دوبلر ملون رباعي الأبعاد (4D)',
    subtitleAr: '4D Color Doppler Ultrasound',
    descriptionAr:
      'تقنية دوبلر ملون وتجسيم رباعي الأبعاد فائق الوضوح للأجنة والأوعية الدموية، يضيف $4 جودة لكل فحص سونار + $1,500 مكافأة.',
    cost: 91000,
    installReward: 1500,
    category: 'modality',
    benefitSummaryAr: '+$4 دوبلر 4D لكل سونار · منحة $1,500',
    imagePath: ASSETS.usPregnancyAbdomenImg,
  },
  {
    id: 'night_shift_support',
    titleAr: 'طاقم دعم سريري للمناوبة الليلية',
    subtitleAr: 'Night-Shift Clinical Support',
    descriptionAr:
      'فريق تمريض ومساعدة سريري يغطي فترات الذروة والمناوبات الليلية بكفاءة عالية، يضيف $4 جودة لكل فحص + $1,550 مكافأة.',
    cost: 94000,
    installReward: 1550,
    category: 'staff',
    benefitSummaryAr: '+$4 تشغيل مستمر لكل فحص · منحة $1,550',
    imagePath: ASSETS.shopAssistantTechImg,
  },
  {
    id: 'oled_diagnostic_bank',
    titleAr: 'شاشات تشخيص طبية فائقة التباين (12MP)',
    subtitleAr: '12MP Medical OLED Display Array',
    descriptionAr:
      'مصفوفة شاشات طبية معايرة بمعيار DICOM بدقة 12 ميجابكسل تكشف أدق الشروخ العظمية وتضيف $4 لكل فحص + $1,580 مكافأة.',
    cost: 96000,
    installReward: 1580,
    category: 'modality',
    benefitSummaryAr: '+$4 شاشات 12MP لكل فحص · منحة $1,580',
    imagePath: ASSETS.shopAiPacsImg,
  },
  {
    id: 'robotic_tube_stand',
    titleAr: 'حامل أنبوب روبوتي ذاتي التوجيه',
    subtitleAr: 'Robotic Auto-Tracking Tube Arm',
    descriptionAr:
      'ذراع أشعة روبوتي يضبط المسافة والزاوية ويتمركز آلياً مع الكاشف الرقمي ليضيف $4 جودة لكل فحص أشعة + $1,650 مكافأة.',
    cost: 98000,
    installReward: 1650,
    category: 'efficiency',
    benefitSummaryAr: '+$4 توجيه روبوتي لكل فحص · منحة $1,650',
    imagePath: ASSETS.shopDrSystemImg,
  },
  {
    id: 'cbct_orthopedic_3d',
    titleAr: 'منظومة تصوير عظام ثلاثي الأبعاد (CBCT)',
    subtitleAr: 'Cone-Beam 3D Orthopedic Suite',
    descriptionAr:
      'تقنية الأشعة المخروطية ثلاثية الأبعاد للمفاصل والعمود الفقري بأدق تفاصيل، تضيف $5 جودة لكل فحص أشعة + $1,800 مكافأة.',
    cost: 108000,
    installReward: 1800,
    category: 'modality',
    benefitSummaryAr: '+$5 تصوير 3D لكل فحص · منحة $1,800',
    imagePath: ASSETS.xrayKneeImg,
  },
  {
    id: 'angio_workstation',
    titleAr: 'محطة قسطرة وتصوير وعائي متقدم',
    subtitleAr: 'Interventional Angio Console',
    descriptionAr:
      'محطة عمل متقدمة لتحليل الأوعية الدموية وطرح الخلفية العظمية رقمياً، تضيف $5 جودة لكل فحص + $2,050 مكافأة.',
    cost: 122000,
    installReward: 2050,
    category: 'modality',
    benefitSummaryAr: '+$5 تصوير وعائي لكل فحص · منحة $2,050',
    imagePath: ASSETS.shopTeleradiologyImg,
  },
  {
    id: 'qa_accreditation_dir',
    titleAr: 'مدير الجودة والاعتماد الطبي الدولي',
    subtitleAr: 'Clinical QA Accreditation Lead',
    descriptionAr:
      'قيادة طبية عليا تشرف على الاعتماد الدولي لمعايير الجودة والأشعة، ترفع عائد كل فحص بمقدار $5 + $2,200 مكافأة.',
    cost: 130000,
    installReward: 2200,
    category: 'staff',
    benefitSummaryAr: '+$5 اعتماد دولي لكل فحص · منحة $2,200',
    imagePath: ASSETS.shopVipLoungeImg,
  },
  {
    id: 'pacs_cloud_cluster',
    titleAr: 'عنقود خوادم PACS سحابي فائق الأمان',
    subtitleAr: 'Redundant AI Cloud PACS Cluster',
    descriptionAr:
      'بنية خوادم سحابية احتياطية مدمجة بفرز الذكاء الاصطناعي للكسور والأورام، تضيف $5 جودة لكل فحص + $2,250 مكافأة.',
    cost: 134000,
    installReward: 2250,
    category: 'modality',
    benefitSummaryAr: '+$5 ذكاء PACS لكل فحص · منحة $2,250',
    imagePath: ASSETS.shopAiPacsImg,
  },
  {
    id: 'contrast_power_pump',
    titleAr: 'مضخة صبغة آلية ثنائية الرؤوس',
    subtitleAr: 'Dual-Head Contrast Injector',
    descriptionAr:
      'حاقن صبغة مبرمج بدقة الضغط والتدفق للفحوصات التشخيصية المتقدمة، يضيف $5 جودة لكل فحص أشعة + $2,450 مكافأة.',
    cost: 146000,
    installReward: 2450,
    category: 'modality',
    benefitSummaryAr: '+$5 حقن صبغة لكل فحص · منحة $2,450',
    imagePath: ASSETS.shopAutoProcessorImg,
  },
  {
    id: 'trauma_resus_bay',
    titleAr: 'وحدة تصوير إصابات الطوارئ السريعة',
    subtitleAr: 'Rapid Trauma Imaging Bay',
    descriptionAr:
      'غرفة طوارئ متكاملة بسقف معلق وأجهزة مسح فوري لحالات الإصابات الحرجة، تضيف $6 جودة لكل فحص أشعة وسونار + $2,850 مكافأة!',
    cost: 168000,
    installReward: 2850,
    category: 'modality',
    benefitSummaryAr: '+$6 وحدة طوارئ لكل فحص · منحة $2,850',
    imagePath: ASSETS.clinicRoomImg,
  },
  {
    id: 'ct_scanner',
    titleAr: 'جهاز الأشعة المقطعية (المفراس CT)',
    subtitleAr: '64-Slice CT Scanner Suite',
    descriptionAr:
      'جهاز التصوير المقطعي الحلزوني (64 شريحة) لغرفة السيتي — هذا الجهاز غير متوفر للشراء حالياً وسيتوفر قريباً.',
    cost: 50000,
    installReward: 5000,
    category: 'modality',
    benefitSummaryAr: 'غير متوفر حالياً — سيتوفر قريباً',
    imagePath: ASSETS.shopCtScannerImg,
    comingSoon: true,
  },
  {
    id: 'mri_suite',
    titleAr: 'وحدة الرنين المغناطيسي (MRI)',
    subtitleAr: '1.5T MRI Imaging Suite',
    descriptionAr:
      'منظومة الرنين المغناطيسي لغرفة الـ MRI — هذا الجهاز غير متوفر للشراء حالياً وسيتوفر قريباً.',
    cost: 150000,
    installReward: 15000,
    category: 'modality',
    benefitSummaryAr: 'غير متوفر حالياً — سيتوفر قريباً',
    imagePath: ASSETS.shopMriSuiteImg,
    comingSoon: true,
  },
  {
    id: 'assistant_tech',
    titleAr: 'توظيف تقني أشعة مساعد',
    subtitleAr: 'Assistant Radiographer',
    descriptionAr:
      'خيار توظيف تقني أشعة مساعد لإدارة حالات إضافية — هذا الخيار غير متوفر للشراء حالياً وسيتوفر قريباً.',
    cost: 9000,
    installReward: 1000,
    category: 'staff',
    benefitSummaryAr: 'غير متوفر حالياً — قريباً',
    imagePath: ASSETS.shopAssistantTechImg,
    comingSoon: true,
  },
];

const EXTRA_UPGRADE_EXAM_BONUSES: Partial<
  Record<
    UpgradeId,
    {xraySafety?: number; xrayQuality?: number; usQuality?: number}
  >
> = {
  rolling_lead_barrier: {xraySafety: 1},
  pediatric_gonadal_set: {xraySafety: 1},
  door_interlock_beacon: {xraySafety: 1},
  barium_wall_lining: {xraySafety: 2},
  digital_dap_meter: {xraySafety: 2},
  wireless_scatter_pod: {xraySafety: 2},
  ceiling_acrylic_shield: {xraySafety: 2},
  dose_audit_logger: {xraySafety: 3},
  negative_pressure_lock: {xraySafety: 3, usQuality: 3},
  rad_decon_station: {xraySafety: 4},
  hospital_faraday_vault: {xraySafety: 4, usQuality: 4},
  wireless_footswitch: {xrayQuality: 1, usQuality: 1},
  digital_angle_caliper: {xrayQuality: 1},
  heated_gel_warmer: {usQuality: 2},
  carbon_floating_table: {xrayQuality: 2},
  dual_track_suspension: {xrayQuality: 2},
  panel_battery_dock: {xrayQuality: 2},
  cassette_barcode_hub: {xrayQuality: 2},
  motorized_wall_bucky: {xrayQuality: 2},
  hf_inverter_generator: {xrayQuality: 3},
  ergonomic_dual_console: {xrayQuality: 3, usQuality: 3},
  acoustic_room_panels: {xrayQuality: 3, usQuality: 3},
  qa_calibration_phantom: {xrayQuality: 3, usQuality: 3},
  dicom_fiber_archive: {xrayQuality: 4, usQuality: 4},
  robotic_tube_stand: {xrayQuality: 4},
  probe_sanitizer_uv: {usQuality: 2},
  cardiac_phased_probe: {usQuality: 3},
  portable_ward_xray: {xrayQuality: 3},
  mammography_addon: {xrayQuality: 3},
  c_arm_fluoroscopy: {xrayQuality: 4},
  dexa_bone_scanner: {xrayQuality: 4},
  dental_opg_ceph: {xrayQuality: 4},
  color_doppler_4d: {usQuality: 4},
  oled_diagnostic_bank: {xrayQuality: 4, usQuality: 4},
  cbct_orthopedic_3d: {xrayQuality: 5},
  angio_workstation: {xrayQuality: 5, usQuality: 5},
  pacs_cloud_cluster: {xrayQuality: 5, usQuality: 5},
  contrast_power_pump: {xrayQuality: 5},
  trauma_resus_bay: {xrayQuality: 6, usQuality: 6},
  triage_coordinator: {xrayQuality: 1, usQuality: 1},
  infection_ctrl_nurse: {xraySafety: 2, usQuality: 2},
  biomed_calib_eng: {xrayQuality: 2, usQuality: 2},
  pediatric_comfort_aid: {xrayQuality: 3, usQuality: 3},
  consultant_radiologist: {xrayQuality: 4, usQuality: 4},
  night_shift_support: {xrayQuality: 4, usQuality: 4},
  qa_accreditation_dir: {xrayQuality: 5, usQuality: 5},
};

export const CLINIC_RANKS: ClinicRank[] = [
  {
    id: 'starter',
    titleAr: 'عيادة أشعة ناشئة',
    minRevenue: 0,
    subtitleAr: 'جهاز تقليدي واحد وبداية المشوار المهني',
  },
  {
    id: 'neighborhood',
    titleAr: 'عيادة حي معتمدة',
    minRevenue: 300,
    subtitleAr: 'سمعة طيبة وإقبال متزايد من المرضى',
  },
  {
    id: 'specialized',
    titleAr: 'مركز الأشعة التخصصي',
    minRevenue: 1500,
    subtitleAr: 'تجهيزات متطورة وكفاءة تشخيصية عالية',
  },
  {
    id: 'diagnostic_hub',
    titleAr: 'مجمع التصوير الطبي المتكامل',
    minRevenue: 5000,
    subtitleAr: 'وجهة رئيسية لفحوصات الأشعة المقطعية والرقمية',
  },
  {
    id: 'medical_empire',
    titleAr: 'صرح التصوير التشخيصي الرائد',
    minRevenue: 12000,
    subtitleAr: 'إيرادات ضخمة وتجهيزات طبية من الطراز الأول',
  },
];

const MALE_NAMES = [
  'أحمد محمود',
  'كريم العلي',
  'يوسف حسن',
  'مصطفى كريم',
  'طارق السالم',
  'عمر خالد',
  'حسام الدين',
  'سعد الجبوري',
  'وليد المنصور',
  'ماجد الفهد',
  'باسل النجار',
  'زياد راشد',
];

const FEMALE_NAMES = [
  'سارة عبد الله',
  'نور الهدى',
  'مريم إبراهيم',
  'ليلى الشمري',
  'دينا عادل',
  'فاطمة الزهراء',
  'هدى السعيد',
  'رنا الحسن',
  'سمية طارق',
  'أمل القحطاني',
  'سلمى ناصر',
  'نجلاء فؤاد',
];

const PEDIATRIC_MALE_NAMES = [
  'الطفل آدم علي',
  'الطفل زين حسن',
  'الطفل تيم خالد',
  'الطفل حمزة طارق',
  'الطفل أنس محمود',
  'الطفل ريان سعد',
];

const PEDIATRIC_FEMALE_NAMES = [
  'الطفلة جود أحمد',
  'الطفلة لينا عمر',
  'الطفلة شام إبراهيم',
  'الطفلة تالا ناصر',
  'الطفلة ملك عادل',
  'الطفلة غزل فؤاد',
];

interface ExamScenarioPool {
  complaints: string[];
  normalFindings: string[];
  fractureFindings: string[];
  supportsFracture?: boolean;
}

const EXAM_SCENARIOS: Record<string, ExamScenarioPool> = {
  skull_ap: {
    complaints: [
      'صداع جبهي متكرر واحتقان في الجيوب الأنفية',
      'ضربة على الرأس بعد سقوط تستدعي فحص عظام القحف',
    ],
    normalFindings: [
      'عظام القحف سليمة وخالية من الشروخ أو الكسور',
      'تهوية طبيعية للجيوب الأنفية وعدم وجود انخساف قحفي',
    ],
    fractureFindings: [
      'كسر خطي غير مزاح في العظم الجداري لقحف الجمجمة',
      'شرخ قحفي واضح في العظم الجبهي يستدعي متابعة عصبية فورية',
    ],
    supportsFracture: true,
  },
  skull_supine: {
    complaints: [
      'مريض مصاب بدوار بعد سقوط ويتعذر وقوفه لتصوير الرأس',
      'فحص جمجمة طارئ بوضع الاستلقاء على الظهر',
    ],
    normalFindings: [
      'لا توجد كسور خطية أو منخسفة في عظام القحف',
      'سلامة العظام الجبهية والجدارية بالكامل',
    ],
    fractureFindings: [
      'كسر خطي واضح في العظم الجداري للجمجمة ناتج عن ارتطام مباشر',
      'شرخ قحفي مستقر في العظم الصدغي يتطلب مراقبة طبية',
    ],
    supportsFracture: true,
  },
  skull_lat: {
    complaints: [
      'تقييم الجيب الوتدي والسرج التركي بسبب صداع مزمن',
      'فحص جانبي للجمجمة بعد رضّة جانبية مباشرة',
    ],
    normalFindings: [
      'جدران القحف منتظمة والسرج التركي ضمن الحجم الطبيعي دون كسور',
      'تهوية طبيعية للجيوب الوتدية وخلايا الخشاء وسلامة القحف',
    ],
    fractureFindings: [
      'كسر خطي جانبي في العظم الجداري للقحف يظهر بوضوح جانبياً',
      'شرخ عظمي قحفي في الصدغ يتطلب متابعة جراحة الأعصاب',
    ],
    supportsFracture: true,
  },
  facial_bones_pa: {
    complaints: [
      'تورم في الوجنة وألم تحت العين بعد ارتطام مباشر',
      'اشتباه بكسر في عظم الوجنة أو الجيب الفكي',
    ],
    normalFindings: [
      'عظام الوجنة والحجاج سليمة ومتناظرة دون كسور مزاحة',
      'سلامة القوس الوجنية وعظام الفك دون شروخ',
    ],
    fractureFindings: [
      'كسر في القوس الوجنية وعظم الوجنة مع عتامة خفيفة بالجيب الفكي',
      'كسر غير مزاح في الحافة السفلية لعظم الحجاج',
    ],
    supportsFracture: true,
  },
  nasal_bones_lat: {
    complaints: [
      'تورم ونزيف أنفي بعد اصطدام مباشر بالأنف',
      'اشتباه بشرخ في عظم الأنف مع اعوجاج ظاهري خفيف',
    ],
    normalFindings: [
      'سلامة العظم الأنفي بالكامل دون شروخ أو كسور مزاحة',
      'انتظام القوس الأنفية وعدم وجود انكسار قشري',
    ],
    fractureFindings: [
      'كسر خطي واضح في الطرف البعيد لعظم الأنف',
      'كسر مزاح بسيط في جسر عظم الأنف يتطلب تقويماً',
    ],
    supportsFracture: true,
  },
  soft_tissue_neck_lat: {
    complaints: [
      'صعوبة بلع وبحة مفاجئة مع شعور بغصة في الحلق',
      'تقييم مجرى الهواء العلوي وتورم الأنسجة الرخوة للعنق',
    ],
    normalFindings: [
      'مجرى الهواء الرغامي سالك ومنتظم مع سلامة لسان المزمار',
      'أنسجة العنق الرخوة طبيعية دون تضخم أو أجسام غريبة',
    ],
    fractureFindings: [
      'تضخم واضح في النسيج اللمفي خلف البلعوم مع تضيق نسبي بمجرى الهواء',
      'وذمة في الأنسجة الرخوة أمام الفقرات العنقية تستدعي المتابعة',
    ],
    supportsFracture: false,
  },
  cervical_ap: {
    complaints: [
      'آلام حادة في الرقبة مع محدودية الالتفات يميناً ويساراً',
      'فحص أمامي للفقرات العنقية بعد حادث سقوط أو تصادم',
    ],
    normalFindings: [
      'اصطفاف سليم لأجسام الفقرات العنقية والمفاصل الوجيهية دون كسور',
      'سلامة المسافات بين الفقرات العنقية والمحور الرقبي',
    ],
    fractureFindings: [
      'كسر خطي مستقر في جسم الفقرة العنقية C5 يتطلب طوق تثبيت',
      'كسر في الناتئ الشوكي للفقرة العنقية السادسة (Clay-shoveler fracture)',
    ],
    supportsFracture: true,
  },
  cervical_lat: {
    complaints: [
      'تيبس وألم في الرقبة يمتد إلى الكتف بعد ارتطام',
      'تنميل في الأصابع بعد حادث سير يستدعي فحص الفقرات جانبياً',
    ],
    normalFindings: [
      'استقامة طبيعية للفقرات العنقية C1-C7 دون كسور أو انزلاق',
      'ارتفاع سليم لأجسام الفقرات العنقية وسلامة القناة الشوكية',
    ],
    fractureFindings: [
      'كسر انضغاطي أمامي بسيط في الفقرة العنقية C5 مع تشنج عضلي',
      'كسر خطي غير مزاح في قوس الفقرة العنقية C2 يتطلب تثبيتاً فورياً',
    ],
    supportsFracture: true,
  },
  cervical_oblique_lao: {
    complaints: [
      'تنميل وخدر في الذراع يشتبه معه بتضيق أو شرخ الثقوب العنقية',
      'فحص مائل 45° لتقييم مخارج الأعصاب والفقرات في الرقبة',
    ],
    normalFindings: [
      'الثقوب بين الفقرات العنقية مفتوحة ومنتظمة دون كسور',
      'سلامة السويقات والأقواس الخلفية للفقرات العنقية',
    ],
    fractureFindings: [
      'شرخ في الصفيحة الخلفية للفقرة C5 مع تضيق نسبي بالثقب العصبي',
      'كسر شعري في الوجه المفصلي للفقرة العنقية C6',
    ],
    supportsFracture: true,
  },
  thoracic_ap: {
    complaints: [
      'ألم بين لوحي الكتف يزداد مع التنفس العميق والحركة',
      'فحص أمامي للفقرات الصدرية T1–T12 بعد سقوط على الظهر',
    ],
    normalFindings: [
      'أجسام الفقرات الصدرية متناظرة وسليمة الارتفاع دون كسور أو انضغاط',
      'اصطفاف صدري مستقيم وسلامة السويقات الفقرية بالكامل',
    ],
    fractureFindings: [
      'كسر انضغاطي في جسم الفقرة الصدرية T8 مع نقص ارتفاع الفقرة',
      'شرخ مستقر في الحافة الجانبية للفقرة الصدرية السابعة T7',
    ],
    supportsFracture: true,
  },
  thoracic_lat: {
    complaints: [
      'تحدب وألم متزايد في منتصف الظهر يستدعي تصويراً جانبياً للفقرات الصدرية',
      'اشتباه بكسر انضغاطي أمامي في إحدى الفقرات الصدرية الوسطى',
    ],
    normalFindings: [
      'انتظام ارتفاع أجسام الفقرات الصدرية والمسافات الغضروفية جانبياً دون كسور',
      'سلامة الجدار الأمامي والخلفي لجميع الفقرات الصدرية',
    ],
    fractureFindings: [
      'كسر انضغاطي إسفيني واضح في جسم الفقرة الصدرية T8',
      'كسر انخسافي في الصفيحة العلوية للفقرة الصدرية T9',
    ],
    supportsFracture: true,
  },
  lumbar_ap: {
    complaints: [
      'ألم شديد أسفل الظهر بعد سقوط أو رفع جسم ثقيل',
      'ألم قطني حاد يستدعي استبعاد كسور النواتئ المستعرضة أو الفقرات',
    ],
    normalFindings: [
      'الفقرات القطنية L1-L5 سليمة ومنتظمة الاصطفاف دون كسور',
      'سلامة أجسام الفقرات القطنية والنواتئ المستعرضة بالكامل',
    ],
    fractureFindings: [
      'كسر خطي مستقر في جسم الفقرة القطنية L3',
      'كسر غير مزاح في الناتئ المستعرض الأيمن للفقرة القطنية L2',
    ],
    supportsFracture: true,
  },
  lumbar_lat_left: {
    complaints: [
      'ألم حاد أسفل الظهر بعد سقوط من ارتفاع يتطلب تصويراً جانبياً',
      'تقييم سلامة الفقرات القطنية والمسافات الغضروفية جانبياً',
    ],
    normalFindings: [
      'استقامة طبيعية للمسافات الغضروفية وأجسام الفقرات القطنية دون كسور',
      'ارتفاع سليم للفقرات L1-S1 دون انضغاط أو تزحزح',
    ],
    fractureFindings: [
      'كسر انضغاطي أمامي في جسم الفقرة القطنية L1 يتطلب حزام ظهر طبي',
      'انضغاط عظمي واضح في الفقرة القطنية الثالثة L3 مع انخفاض أمامي',
    ],
    supportsFracture: true,
  },
  lumbar_lat_right: {
    complaints: [
      'ألم أسفل الظهر يشتد في الجانب الأيسر مما يستدعي الاستلقاء يميناً',
      'تقييم كسور الانضغاط أو التزحزح بالفقرات القطنية بوضع الجانب الأيمن',
    ],
    normalFindings: [
      'ثبات الفقرات القطنية وسلامة أجسامها والمسافات الغضروفية دون كسور',
      'انتظام المحور القطني الخلفي وعدم وجود تزحزح أو كسر',
    ],
    fractureFindings: [
      'كسر انضغاطي مستقر في الحافة الأمامية للفقرة القطنية L2',
      'كسر إجهادي في البرزخ الفقري L5 مع انزلاق طفيف',
    ],
    supportsFracture: true,
  },
  lumbar_erect_pa: {
    complaints: [
      'مراجعة تقييم الجنف وانحناء العمود الفقري أثناء الوقوف',
      'عدم تساوي الكتفين وآلام ظهر مزمنة',
    ],
    normalFindings: [
      'استقامة متزنة للمحور الفقري أثناء التحميل القائم دون كسور',
      'سلامة الفقرات القطنية وعدم وجود انحراف مرضي',
    ],
    fractureFindings: [
      'انحناء جانبي جنفي مع انضغاط عظمي قديم مستقر في الفقرة L2',
      'ميلان قطني ملحوظ مع شرخ التئامي في الناتئ الجانبي L3',
    ],
    supportsFracture: true,
  },
  lumbar_oblique_rpo: {
    complaints: [
      'ألم أسفل الظهر يزداد عند الميل للخلف مع اشتباه بانحلال أو كسر البرزخ الفقري',
      'فحص مائل RPO لتقييم البرزخ الفقري القطني',
    ],
    normalFindings: [
      'سلامة البرزخ الفقري (علامة الكلب الأسكتلندي طبيعية وسليمة)',
      'عدم وجود كسور إجهادية في الأقواس الفقرية القطنية',
    ],
    fractureFindings: [
      'كسر إجهادي واضح في البرزخ الفقري L5 (انحلال الفقار Pars Fracture)',
      'شرخ في العنق الفقري للفقرة القطنية الرابعة يستدعي الراحة',
    ],
    supportsFracture: true,
  },
  chest_pa: {
    complaints: [
      'سعال مستمر وضيق خفيف بالتنفس منذ أسبوع',
      'فحص صدر روتيني قبل العمل أو المدرسة',
    ],
    normalFindings: [
      'الرئتان صافيتان وحجم القلب وعظام القفص الصدري سليمة بالكامل',
      'الحقول الرئوية نظيفة والزاويتان الحجابيتان حادتان دون ارتشاح',
    ],
    fractureFindings: [
      'ارتشاح والتهاب شعبي محدود في الفص السفلي يستدعي العلاج الدوائي',
      'احتقان وعائي بسيط مع تكثف التهابي في قاعدة الرئة',
    ],
    supportsFracture: false,
  },
  chest_ap_supine: {
    complaints: [
      'ألم صدري مع دوار شديد يتعذر معه الوقوف',
      'فحص صدر طارئ بوضع الاستلقاء على الظهر',
    ],
    normalFindings: [
      'صفاء الحقول الرئوية وظل القلب طبيعي ضمن إسقاط AP دون ارتشاح',
      'سلامة الرئتين والأضلاع الظاهرة دون استرواح صدري',
    ],
    fractureFindings: [
      'انصباب جنبي طفيف في القاعدة مع تكثف رئوي محدود',
      'التهاب شعبي ثنائي الجانب يستدعي المتابعة السريرية',
    ],
    supportsFracture: false,
  },
  chest_ap_erect: {
    complaints: [
      'فحص صدر واقف بمواجهة الأنبوب (Erect AP) لضيق النفس',
      'ألم صدري مع تفضيل الوقوف المستند للخلف',
    ],
    normalFindings: [
      'الحقول الرئوية نظيفة والزاويتان الحجابيتان حادتان دون ارتشاح',
      'سلامة النسيج الرئوي وحجم القلب طبيعي',
    ],
    fractureFindings: [
      'احتقان شعبي وبؤرة التهابية في الفص الأيمن السفلي',
      'تكثف التهابي رئوي خفيف يستدعي مضاداً حيوياً ومتابعة',
    ],
    supportsFracture: false,
  },
  chest_lat_left: {
    complaints: [
      'متابعة التهاب رئوي في الفص السفلي يتطلب تصويراً جانبياً',
      'فحص تكميلي للصدر بالوضع الواقف الجانبي الأيسر',
    ],
    normalFindings: [
      'الزاوية الضلعية الحجابية الخلفية صافية وخالية من الارتشاح',
      'الرئتان صافيتان في المقطع الجانبي الأيسر وسلامة القص',
    ],
    fractureFindings: [
      'عتامة التهابية محدودة في الفص السفلي الخلفي تستدعي العلاج',
      'ارتشاح قاعدي بسيط خلف القلب دون استرواح صدري',
    ],
    supportsFracture: false,
  },
  chest_lat_right: {
    complaints: [
      'ألم جانبي بالجهة اليمنى من الصدر مع سعال جاف',
      'متابعة التهاب الفص الأيمن للرئة بالوضع الجانبي الأيمن',
    ],
    normalFindings: [
      'صفاء الفصوص الرئوية اليمنى وسلامة الحجاب الحاجز الأيمن',
      'غياب أي تكثفات التهابية أو انصباب في الصدر الجانبي',
    ],
    fractureFindings: [
      'تكثف التهابي محدود في الفص الأوسط الأيمن يستدعي المتابعة',
      'عتامة التهابية خفيفة في قاعدة الرئة اليمنى',
    ],
    supportsFracture: false,
  },
  ribs_ap: {
    complaints: [
      'ألم موضعي حاد في القفص الصدري يزداد عند التنفس أو السعال بعد ارتطام',
      'اشتباه بكسر ضلعي بعد سقوط على جانب القفص الصدري',
    ],
    normalFindings: [
      'الأقواس الضلعية سليمة بالكامل دون كسور أو استرواح صدري',
      'انتظام حواف جميع الأضلاع وخلوها من الشروخ',
    ],
    fractureFindings: [
      'كسر واضح في الضلع السادس مع انقطاع قشري مستقر',
      'كسر خطي غير مزاح في الضلع السابع يتطلب مسكنات وراحة تامة',
    ],
    supportsFracture: true,
  },
  abdomen_ap: {
    complaints: [
      'مغص بطني حاد وانتفاخ مع ألم بالخاصرة',
      'أشعة KUB للبطن لاستبعاد الحصوات البولية أو انسداد الأمعاء',
    ],
    normalFindings: [
      'توزع طبيعي للغازات المعوية دون سويات سائلة هوائية أو حصوات ظليلة',
      'صورة بطن طبيعية وسلامة المسالك البولية من الحصوات الظليلة',
    ],
    fractureFindings: [
      'حصوة كلوية ظليلة للأشعة في الحالب تستدعي متابعة المسالك البولية',
      'انتفاخ معوي مع سويات غازية محدودة تستدعي التقييم الجراحي',
    ],
    supportsFracture: false,
  },
  shoulder_ap: {
    complaints: [
      'ألم شديد وعدم القدرة على رفع الذراع بعد سقوط على الكتف',
      'اشتباه بكسر في عنق العضد أو خلع بمفصل الكتف',
    ],
    normalFindings: [
      'رأس العضد متموضع بشكل طبيعي داخل الجوف الحقاني للكتف دون كسور',
      'مفصل الكتف سليم وعظام العضد والترقوة متصلة بانتظام',
    ],
    fractureFindings: [
      'كسر في العنق الجراحي لعظمة العضد عند مفصل الكتف',
      'كسر خطي في الحدبة الكبرى لرأس عظمة العضد يتطلب تثبيتاً بالحمالة',
    ],
    supportsFracture: true,
  },
  clavicle_ap: {
    complaints: [
      'ألم وتورم فوق عظمة الترقوة بعد سقوط مباشر على الكتف',
      'اشتباه بكسر في منتصف الترقوة مع صعوبة تحريك الذراع',
    ],
    normalFindings: [
      'سلامة عظمة الترقوة بالكامل والمفصلين الأخرمي والقصي الترقوي دون كسور',
      'استقامة طبيعية لقشرة عظمة الترقوة وخلوها من الشروخ',
    ],
    fractureFindings: [
      'كسر مزاح واضح في الثلث الأوسط لعظمة الترقوة يتطلب حمالة وتثبيتاً',
      'كسر كامل في منتصف الترقوة مع تراكب طفيف للأجزاء العظمية',
    ],
    supportsFracture: true,
  },
  humerus_ap: {
    complaints: [
      'ألم شديد وتورم وتشوه في منتصف العضد بعد رضّ أو سقوط قوي',
      'فحص عظمة العضد لاستبعاد كسر في جسم العظمة',
    ],
    normalFindings: [
      'استقامة سليمة لعظمة العضد وخلوها التام من الكسور والشروخ',
      'تجانس القشرة العظمية لعظمة العضد وسلامة المفصلين',
    ],
    fractureFindings: [
      'كسر كامل مزاح في منتصف جسم عظمة العضد يتطلب تثبيتاً تقويمياً عاجلاً',
      'كسر مائل في منتصف عظمة العضد مع انقطاع واضح في القشرة العظمية',
    ],
    supportsFracture: true,
  },
  elbow_ap: {
    complaints: [
      'ألم حاد وتحدد حركة مفصل الكوع بعد ارتطام مباشر',
      'تورم شديد حول المرفق بعد السقوط على الذراع',
    ],
    normalFindings: [
      'انتظام رأس الكعبرة ولقمتي العضد دون كسور أو انصباب مفصلي',
      'مفصل الكوع سليم بالكامل والعظام متراصة بشكل طبيعي',
    ],
    fractureFindings: [
      'كسر فوق اللقمتين (Supracondylar Fracture) في أسفل العضد عند الكوع',
      'كسر واضح في رأس وعنق عظمة الكعبرة داخل مفصل الكوع',
    ],
    supportsFracture: true,
  },
  forearm_ap: {
    complaints: [
      'ألم حاد وتورم وتشوه في الساعد بعد السقوط على اليد الممدودة',
      'فحص عظمي الساعد (الكعبرة والزند) لاستبعاد كسر في منتصف الساعد',
    ],
    normalFindings: [
      'عظمتا الكعبرة والزند سليمتان ومستقيمتان بالكامل دون كسور',
      'خلو عظمي الساعد من أي شروخ قشرية وسلامة مفصلي الكوع والرسغ',
    ],
    fractureFindings: [
      'كسر واضح مزاح في منتصف عظمي الساعد (الكعبرة والزند) يتطلب رداً وتجبيساً',
      'كسر كامل مزدوج في جسم عظمة الكعبرة وعظمة الزند',
    ],
    supportsFracture: true,
  },
  wrist_pa: {
    complaints: [
      'ألم حاد وتورم في مفصل الرسغ بعد السقوط على راحة اليد',
      'اشتباه بكسر في نهاية عظمة الكعبرة (كسر كوليس) أو العظام الرسغية',
    ],
    normalFindings: [
      'صفوف العظام الرسغية ونهاية الكعبرة والزند سليمة وخالية من الكسور',
      'مسافات مفصلية طبيعية للرسغ دون شروخ عظمية',
    ],
    fractureFindings: [
      'كسر كوليس (Colles Fracture) واضح في النهاية البعيدة لعظمة الكعبرة بالرسغ',
      'كسر خطي غير مزاح في العظم الزورقي ونهاية الكعبرة يتطلب جبيرة',
    ],
    supportsFracture: true,
  },
  hand_pa: {
    complaints: [
      'تورم وألم شديد في اليد والأصابع بعد ضربة أو سقوط مباشر',
      'اشتباه بكسر في عظام المشط أو سلاميات الأصابع',
    ],
    normalFindings: [
      'عظام مشط اليد والسلاميات سليمة ومستقيمة دون كسور',
      'انتظام جميع المفاصل السلامية والمشطية دون شروخ',
    ],
    fractureFindings: [
      'كسر واضح في جسم عظمة المشط الرابع لليد يتطلب جبيرة تثبيت',
      'كسر عنق المشط الخامس (Boxer Fracture) يستدعي متابعة العظام',
    ],
    supportsFracture: true,
  },
  hand_oblique: {
    complaints: [
      'ألم في العظم الزورقي وعظام المشط بعد التواء أو ضربة لليد',
      'تورم في ظاهر اليد يستدعي تصويراً مائلاً 45° لاستبعاد الكسور الخفية',
    ],
    normalFindings: [
      'سلامة العظم الزورقي وعظام المشط بالكامل دون شروخ خفية',
      'أقواس عظام اليد سليمة ومتجانسة الكثافة',
    ],
    fractureFindings: [
      'كسر مائل واضح في جسم عظمة المشط الرابع في الوضع المائل',
      'كسر في رأس المشط الخامس يظهر جلياً بالإسقاط المائل 45°',
    ],
    supportsFracture: true,
  },
  pelvis_ap: {
    complaints: [
      'ألم واسع في عظام الحوض بعد تعثر أو سقوط قوي',
      'تقييم سلامة حلقة الحوض والشعبتين العانيتين بعد حادث',
    ],
    normalFindings: [
      'حلقة الحوض سليمة ومتناظرة بالكامل دون كسور في الشعبتين العانيتين',
      'انتظام ارتفاق العانة والمفصلين الحرقفيين العجزيين',
    ],
    fractureFindings: [
      'كسر غير مزاح في الشعبة العانية العلوية والسفلية للحوض',
      'شرخ واضح في الجناح الحرقفي للحوض يتطلب راحة تامة وتقييماً عظمياً',
    ],
    supportsFracture: true,
  },
  sacrum_coccyx_ap: {
    complaints: [
      'ألم حاد أسفل العصعص بعد الجلوس القوي أو السقوط على المؤخرة',
      'تقييم فقرات العجز والعصعص بعد صدمة مباشرة',
    ],
    normalFindings: [
      'استقامة عظم العجز والعصعص دون كسور أو انخلاع أمامي',
      'سلامة الفقرات العجزية بالكامل وخلوها من الشروخ',
    ],
    fractureFindings: [
      'كسر عرضي غير مزاح في العظم العجزي السفلي وبداية العصعص',
      'كسر وانزياح خفيف في القطعة الأولى من عظم العصعص',
    ],
    supportsFracture: true,
  },
  hip_ap: {
    complaints: [
      'ألم شديد في مفصل الورك وعدم القدرة على الوقوف بعد سقوط',
      'اشتباه بكسر في عنق عظم الفخذ عند مفصل الورك',
    ],
    normalFindings: [
      'رأس وعنق عظم الفخذ سليمان دون كسور مع مسافة مفصلية طبيعية للورك',
      'انتظام القوس السدادي واستمرارية قشرة عنق الفخذ',
    ],
    fractureFindings: [
      'كسر واضح في عنق عظم الفخذ (Femoral Neck Fracture) يتطلب تدخلاً جراحياً',
      'كسر بين المدورين (Intertrochanteric Fracture) في مفصل الورك',
    ],
    supportsFracture: true,
  },
  femur_ap: {
    complaints: [
      'ألم مبرح وتشوه في الفخذ بعد حادث أو سقوط عنيف',
      'فحص عظمة الفخذ لتأكيد أو نفي وجود كسر في جسم الفخذ',
    ],
    normalFindings: [
      'جسم عظمة الفخذ سليم ومتجانس الكثافة وخالٍ تماماً من الكسور',
      'استقامة القشرة العظمية لعظمة الفخذ من الورك وحتى الركبة',
    ],
    fractureFindings: [
      'كسر كامل مائل ومزاح في منتصف جسم عظمة الفخذ يتطلب تثبيتاً جراحياً عاجلاً',
      'كسر مستعرض واضح في الثلث الأوسط لعظمة الفخذ',
    ],
    supportsFracture: true,
  },
  knee_ap: {
    complaints: [
      'ألم حاد وتورم في مفصل الركبة بعد سقوط أو التواء قوي',
      'اشتباه بكسر في الطبق الظنبوبي أو الرضفة بعد رضّ مباشر',
    ],
    normalFindings: [
      'المسافة المفصلية للركبة متناسقة وسليمة دون أي كسور عظمية',
      'سلامة لقمتي الفخذ والظنبوب العلوي والرضفة',
    ],
    fractureFindings: [
      'كسر واضح في الطبق الظنبوبي الوحشي لمفصل الركبة (Tibial Plateau Fracture)',
      'كسر خطي غير مزاح في عظم الرضفة مع ارتشاح مفصلي',
    ],
    supportsFracture: true,
  },
  knee_lat_left: {
    complaints: [
      'تورم وألم شديد في صابونة الركبة بعد سقوط مباشر على الركبة',
      'اشتباه بكسر عرضي في الرضفة عند ثني المفصل',
    ],
    normalFindings: [
      'سلامة الرضفة ومفصل الركبة جانبياً دون كسور أو شظايا عظمية',
      'اصطفاف سليم للمفصل الفخذي الظنبوبي في الوضع الجانبي',
    ],
    fractureFindings: [
      'كسر عرضي واضح في عظم الرضفة (Patellar Fracture) بالوضع الجانبي',
      'كسر غير مزاح في القطب السفلي لصابونة الركبة',
    ],
    supportsFracture: true,
  },
  tibia_fibula_ap: {
    complaints: [
      'ألم شديد وتورم واضح في الساق بعد ارتطام مباشر أو سقوط رياضي',
      'فحص عظمي الساق (الظنبوب والشظية) لاستبعاد الكسور أو الشروخ',
    ],
    normalFindings: [
      'عظمتا الساق (الظنبوب والشظية) سليمتان ومستقيمتان بالكامل دون كسور',
      'خلو عظمي الساق من أي كسور أو شروخ إجهادية',
    ],
    fractureFindings: [
      'كسر مائل مزاح واضح في منتصف عظمي الساق (الظنبوب والشظية)',
      'كسر كامل في الثلث الأوسط من عظمة الظنبوب مع كسر مرافق في الشظية',
    ],
    supportsFracture: true,
  },
  ankle_ap: {
    complaints: [
      'التواء شديد في الكاحل مع تورم حول الكعبين وعجز عن المشي',
      'اشتباه بكسر في الكعب الإنسي أو الوحشي لمفصل الكاحل',
    ],
    normalFindings: [
      'نقرة الكاحل منتظمة وسلامة الكعبين الإنسي والوحشي دون كسور',
      'مفصل الكاحل سليم بالكامل مع غياب أي انقطاع قشري',
    ],
    fractureFindings: [
      'كسر ثنائي الكعبين في مفصل الكاحل (كسر أسفل الشظية والكعب الإنسي للظنبوب)',
      'كسر واضح في الكعب الوحشي لعظمة الشظية عند مفصل الكاحل',
    ],
    supportsFracture: true,
  },
  foot_ap: {
    complaints: [
      'ألم حاد في منتصف وحافة القدم بعد سقوط جسم ثقيل أو التواء قوي',
      'تورم في ظهر القدم وصعوبة الوقوف على القدم',
    ],
    normalFindings: [
      'عظام مشط القدم والرصغ سليمة ومنتظمة التمفصل دون كسور',
      'سلامة الأقواس العظمية للقدم وخلوها من الشروخ',
    ],
    fractureFindings: [
      'كسر واضح في قاعدة عظمة المشط الخامس للقدم (كسر جونز / قاعدة المشط)',
      'كسر خطي غير مزاح في جسم عظمة المشط الثالث للقدم',
    ],
    supportsFracture: true,
  },
  toes_ap: {
    complaints: [
      'ارتطام مباشر لأصابع القدم مع تورم وألم حاد في الإبهام أو السلاميات',
      'اشتباه بكسر في سلاميات أصابع القدم',
    ],
    normalFindings: [
      'سلاميات أصابع القدم سليمة ومصطفة بشكل طبيعي دون كسور',
      'انتظام المفاصل بين السلاميات وسلامة عظام الأصابع',
    ],
    fractureFindings: [
      'كسر عرضي واضح في السلامية القريبة لإصبع القدم الكبير (الإبهام)',
      'كسر خطي في السلامية القريبة للإصبع الثاني يتطلب تثبيتاً طبياً',
    ],
    supportsFracture: true,
  },
  ct_chest: {
    complaints: [
      'متابعة دقيقة لعقيدة رئوية بالمسح المقطعي',
      'ضيق نفس حاد يتطلب تصوير مقطعي عالي الدقة',
    ],
    normalFindings: [
      'مقاطع الصدر طبيعية مع تروية وعائية سليمة ورئتين صافيتين',
    ],
    fractureFindings: [
      'بؤرة التهابية محدودة في الفص السفلي تستدعي المتابعة الدوائية',
    ],
    supportsFracture: false,
  },
  ct_head: {
    complaints: [
      'صداع مفاجئ حاد مع غثيان يستدعي مسحاً مقطعياً للدماغ',
      'تقييم طارئ بعد ارتطام بالرأس لاستبعاد النزف',
    ],
    normalFindings: [
      'نسيج الدماغ سليم دون نزيف داخل القحف أو انحراف في الخط الناصف',
    ],
    fractureFindings: [
      'بطينات الدماغ طبيعية مع تجمع سطحي بسيط يستدعي المراقبة',
    ],
    supportsFracture: false,
  },
  ct_pelvis: {
    complaints: [
      'ألم حوضي عميق يشتبه معه بحصوة حالبية أو إصابة مفصلية دقيقة',
      'تقييم مقطعي للحوض بعد حادث مروري',
    ],
    normalFindings: [
      'حلقة الحوض سليمة تماماً دون شروخ خفية في الحق الوركي',
    ],
    fractureFindings: [
      'شرخ شعري دقيق في الجدار الخلفي للحُق الوركي يظهر بالمقاطع المقطعية',
    ],
    supportsFracture: false,
  },
  ct_cervical: {
    complaints: [
      'ألم رقبي حاد بعد حادث سيارة يتطلب مسحاً مقطعياً ثلاثي الأبعاد',
      'اشتباه بكسر دقيق في الفقرة العنقية الثانية',
    ],
    normalFindings: [
      'الفقرات العنقية C1-C7 سليمة بالكامل مع ثبات القنوات العصبية',
    ],
    fractureFindings: [
      'كسر دقيق مستقر في الناتئ السني للفقرة C2 يظهر في إعادة البناء المقطعي',
    ],
    supportsFracture: false,
  },
  mri_lumbar: {
    complaints: [
      'عرق نسا مستمر وتقييم انزلاق غضروفي بالرنين المغناطيسي',
      'ألم ظهر مزمن يتطلب فحص الأعصاب والأقراص بالموجات الراديوية',
    ],
    normalFindings: [
      'الأقراص الغضروفية مرطبة وبنية القناة العصبية سليمة دون انضغاط',
    ],
    fractureFindings: [
      'بروز غضروفي بسيط في L4-L5 مع تهيّج خفيف بجذر العصب',
    ],
    supportsFracture: false,
  },
  mri_knee: {
    complaints: [
      'اشتباه تمزق في الرباط الصليبي الأمامي أو الغضروف الهلالي',
      'عدم ثبات في مفصل الركبة بعد إصابة رياضية',
    ],
    normalFindings: [
      'سلامة الرباط الصليبي الأمامي والخلفي والغضروفين الهلاليين بالكامل',
    ],
    fractureFindings: [
      'تمزق جزئي في القرن الخلفي للغضروف الهلالي الأنسي مع وذمة نخاعية',
    ],
    supportsFracture: false,
  },
  mri_head: {
    complaints: [
      'صداع نصفي متكرر مع طنين يتطلب رنيناً مغناطيسياً للدماغ',
      'فحص تفصيلي للأعصاب القحفية والأنسجة الدماغية',
    ],
    normalFindings: [
      'تروية ونسيج الدماغ طبيعيان دون آفات أو أورام أو نزف',
    ],
    fractureFindings: [
      'سلامة جذع الدماغ مع احتقان التهابي بسيط بالجيوب الأنفية',
    ],
    supportsFracture: false,
  },
  mri_cervical: {
    complaints: [
      'تنميل متكرر وضعف في الذراع يشتبه بانضغاط عصبي عنقي',
      'تقييم الحبل الشوكي والغضاريف العنقية بالرنين المغناطيسي',
    ],
    normalFindings: [
      'الحبل الشوكي العنقي سليم بإشارة طبيعية دون اعتلال نخاعي',
    ],
    fractureFindings: [
      'بروز غضروفي طفيف عند C5-C6 دون ضغط حرج على القناة الشوكية',
    ],
    supportsFracture: false,
  },
  us_renal: {
    complaints: [
      'ألم حاد في الخاصرة يمتد إلى أسفل البطن مع اشتباه بحصوة في الكلى',
      'فحص سونار روتيني للاطمئنان على سلامة الكليتين والمسالك البولية',
      'حرقة عند التبول وألم جانبي يتطلب تقييم الكلى بجهاز السونار',
    ],
    normalFindings: [
      'الكليتان بحجم وشكل وسماكة قشرية طبيعية، دون حصوات أو توسع في حوض الكلى (No Hydronephrosis)',
      'نسيج الكلى متجانس والحدود القشرية اللبية واضحة وسليمة تماماً',
    ],
    fractureFindings: [
      'حصوة كلوية واضحة بقطر 6 ملم داخل حوض الكلية مع ظل صوتي خلفي (Acoustic Shadow)',
      'حصوة كلوية عاكسة للموجات (Renal Calculus) مع توسع خفيف في الكؤيسات الكلوية',
    ],
    supportsFracture: true,
  },
  us_ob_abdomen: {
    complaints: [
      'متابعة حمل روتينية بالسونار للاطمئنان على نبض الجنين ونموه',
      'فحص سونار البطن للحامل في الثلث الثاني لتقييم السائل الأمنيوسي وحركة الجنين',
      'مراجعة دورية للحمل للتأكد من سلامة الجنين وموضع المشيمة بالسونار',
    ],
    normalFindings: [
      'جنين واحد حي داخل الرحم بنبض قلب منتظم (146 نبضة/دقيقة)، السائل الأمنيوسي طبيعي، والمشيمة بموضع سليم',
      'قياسات نمو الجنين متوافقة مع عمر الحمل مع حركة نشطة ونبض سليم وسائل أمنيوسي كافٍ',
    ],
    fractureFindings: [],
    supportsFracture: false,
  },
  us_liver_gb: {
    complaints: [
      'ألم متكرر في الربع العلوي الأيمن للبطن بعد الوجبات مع اشتباه بحصوات المرارة',
      'فحص سونار للكبد والمرارة لتقييم إنزيمات الكبد ونسيج الكبد الدهني',
      'غثيان ومغص مراري يتطلب تقييم القنوات الصفراوية والمرارة بالسونار',
    ],
    normalFindings: [
      'الكبد بحجم طبيعي ونسيج متجانس دون بؤر مرضية، والمرارة رقيقة الجدار وخالية من الحصوات',
      'القنوات الصفراوية داخل وخارج الكبد غير متوسعة مع سلامة الوريد البابي',
    ],
    fractureFindings: [
      'حصوة مرارية واضحة داخل المرارة مع ظل صوتي خلفي (Cholelithiasis) دون تسمك حاد بالجدار',
      'تراكم دهني متوسط في نسيج الكبد (Fatty Liver) مع زيادة خفيفة في الصدوية الصوتية',
    ],
    supportsFracture: false,
  },
  us_cardiac_echo: {
    complaints: [
      'خفقان وضيق نفس خفيف عند المجهود يتطلب تقييم صمامات وكفاءة ضخ القلب بالإيكو',
      'فحص إيكو دوري للقلب للاطمئنان على البطين الأيسر وحركة الجدران القلبية',
      'تقييم نفخة قلبية مسموعة بالسماعة باستخدام المسبار القلبي ووضع M-Mode',
    ],
    normalFindings: [
      'حجرات القلب الأربع بأبعاد طبيعية وكفاءة ضخ البطين الأيسر ممتازة (EF 62%) دون ارتجاع صمامي مهم',
      'حركة الصمام التاجي والأبهري منتظمة في وضع M-Mode ولا يوجد انصباب حول التامور',
    ],
    fractureFindings: [
      'ارتجاع بسيط في الصمام التاجي (Mild Mitral Regurgitation) مع احتفاظ البطين الأيسر بكفاءة جيدة',
      'تسمك طفيف في جدار البطين الأيسر متوافق مع ارتفاع ضغط الدم المزمن',
    ],
    supportsFracture: false,
  },
  us_pelvis_bladder: {
    complaints: [
      'تكرار التبول وشعور بعدم إفراغ المثانة بالكامل يتطلب فحص الحوض والمثانة بالسونار',
      'ألم في أسفل البطن والحوض لتقييم جدار المثانة وحجم البول المتبقي',
      'متابعة روتينية بالسونار لسلامة المثانة البولية وأعضاء الحوض',
    ],
    normalFindings: [
      'المثانة البولية ممتلئة بانتظام، جدارها رقيق وأملس وخالية من الحصوات أو الكتل الداخلية',
      'لا يوجد تجمع سوائل حرة في الحوض وحجم البول المتبقي بعد التبول ضمن الحد الطبيعي',
    ],
    fractureFindings: [
      'تسمك خفيف في جدار المثانة متوافق مع التهاب مزمن مع زيادة طفيفة في البول المتبقي',
      'رسوبيات خفيفة داخل المثانة البولية تستدعي الإكثار من السوائل والمتابعة',
    ],
    supportsFracture: false,
  },
};

export function isPediatricPatientAge(age?: number): boolean {
  return typeof age === 'number' && age > 0 && age < 14;
}

const roundHalfMas = (val: number): number =>
  Math.max(0.5, Math.round(val * 2) / 2);

/**
 * Exact pediatric clinical kVp & mAs protocol lookup matching reference tables.
 */
export const PEDIATRIC_EXAM_RANGES: Record<
  string,
  {kvpRange: [number, number]; masRange: [number, number]}
> = {
  skull_ap: {kvpRange: [60, 70], masRange: [1, 3]},
  skull_supine: {kvpRange: [60, 70], masRange: [1, 3]},
  skull_lat: {kvpRange: [55, 65], masRange: [1, 2]},
  facial_bones_pa: {kvpRange: [55, 65], masRange: [1, 2]},
  nasal_bones_lat: {kvpRange: [50, 55], masRange: [0.5, 1]},
  soft_tissue_neck_lat: {kvpRange: [55, 65], masRange: [1, 3]},
  cervical_ap: {kvpRange: [55, 65], masRange: [1, 3]},
  cervical_lat: {kvpRange: [55, 65], masRange: [1, 3]},
  cervical_oblique_lao: {kvpRange: [55, 65], masRange: [1, 3]},
  thoracic_ap: {kvpRange: [60, 70], masRange: [2, 4]},
  thoracic_lat: {kvpRange: [65, 75], masRange: [3, 6]},
  lumbar_ap: {kvpRange: [60, 70], masRange: [2, 5]},
  lumbar_erect_pa: {kvpRange: [60, 70], masRange: [2, 5]},
  lumbar_oblique_rpo: {kvpRange: [60, 70], masRange: [2, 5]},
  lumbar_lat_left: {kvpRange: [65, 75], masRange: [3, 7]},
  lumbar_lat_right: {kvpRange: [65, 75], masRange: [3, 7]},
  chest_pa: {kvpRange: [60, 80], masRange: [0.5, 2]},
  chest_ap_supine: {kvpRange: [55, 75], masRange: [0.5, 2]},
  chest_ap_erect: {kvpRange: [55, 75], masRange: [0.5, 2]},
  chest_lat_left: {kvpRange: [65, 85], masRange: [1, 3]},
  chest_lat_right: {kvpRange: [65, 85], masRange: [1, 3]},
  ribs_ap: {kvpRange: [55, 65], masRange: [1, 3]},
  abdomen_ap: {kvpRange: [55, 70], masRange: [1, 4]},
  shoulder_ap: {kvpRange: [55, 65], masRange: [1, 3]},
  clavicle_ap: {kvpRange: [55, 65], masRange: [1, 3]},
  humerus_ap: {kvpRange: [50, 65], masRange: [1, 3]},
  elbow_ap: {kvpRange: [45, 60], masRange: [0.5, 2]},
  forearm_ap: {kvpRange: [45, 60], masRange: [0.5, 2]},
  wrist_pa: {kvpRange: [45, 55], masRange: [0.5, 1.5]},
  hand_pa: {kvpRange: [45, 55], masRange: [0.5, 1.5]},
  hand_oblique: {kvpRange: [45, 55], masRange: [0.5, 1.5]},
  pelvis_ap: {kvpRange: [60, 70], masRange: [1, 4]},
  sacrum_coccyx_ap: {kvpRange: [60, 70], masRange: [2, 4]},
  hip_ap: {kvpRange: [60, 70], masRange: [1, 4]},
  femur_ap: {kvpRange: [55, 70], masRange: [1, 4]},
  knee_ap: {kvpRange: [50, 65], masRange: [1, 3]},
  knee_lat_left: {kvpRange: [50, 65], masRange: [1, 3]},
  tibia_fibula_ap: {kvpRange: [50, 65], masRange: [1, 3]},
  ankle_ap: {kvpRange: [45, 60], masRange: [0.5, 2]},
  foot_ap: {kvpRange: [45, 55], masRange: [0.5, 1.5]},
  toes_ap: {kvpRange: [45, 55], masRange: [0.5, 1]},
};

/**
 * Returns calibrated exposure ranges based on patient age group:
 * Adults (>=14 yrs): exact adult protocol table ranges.
 * Pediatrics (<14 yrs): exact pediatric protocol table ranges.
 */
export function getEffectiveExamRanges(
  exam: ExamProtocol,
  patientAge?: number
): {
  kvpRange: [number, number];
  masRange: [number, number];
  isPediatric: boolean;
} {
  if (exam.modality === 'MRI' || exam.modality === 'ULTRASOUND') {
    return {
      kvpRange: [0, 0],
      masRange: [0, 0],
      isPediatric: isPediatricPatientAge(patientAge),
    };
  }

  if (!isPediatricPatientAge(patientAge)) {
    return {
      kvpRange: exam.kvpRange,
      masRange: exam.masRange,
      isPediatric: false,
    };
  }

  const exactPediatric = PEDIATRIC_EXAM_RANGES[exam.id];
  if (exactPediatric) {
    return {
      kvpRange: exactPediatric.kvpRange,
      masRange: exactPediatric.masRange,
      isPediatric: true,
    };
  }

  const [minK, maxK] = exam.kvpRange;
  const [minM, maxM] = exam.masRange;

  if (exam.modality !== 'XRAY') {
    const pMinM = roundHalfMas(minM * 0.55);
    const pMaxM = Math.max(pMinM + 2, roundHalfMas(maxM * 0.55));
    return {
      kvpRange: [Math.max(55, minK - 15), Math.max(65, maxK - 15)],
      masRange: [pMinM, pMaxM],
      isPediatric: true,
    };
  }

  const kvpDrop = maxK >= 75 ? 12 : maxK >= 65 ? 8 : 5;
  const pMinK = Math.max(45, minK - kvpDrop);
  const pMaxK = Math.max(pMinK + 5, maxK - kvpDrop);
  const pMinM = roundHalfMas(minM * 0.45);
  const pMaxM = Math.max(pMinM + 0.5, roundHalfMas(maxM * 0.45));

  return {
    kvpRange: [pMinK, pMaxK],
    masRange: [pMinM, pMaxM],
    isPediatric: true,
  };
}

export function getClinicRank(totalRevenue: number): ClinicRank {
  let current = CLINIC_RANKS[0];
  for (const rank of CLINIC_RANKS) {
    if (totalRevenue >= rank.minRevenue) {
      current = rank;
    }
  }
  return current;
}

export function getNextClinicRank(totalRevenue: number): ClinicRank | null {
  for (const rank of CLINIC_RANKS) {
    if (totalRevenue < rank.minRevenue) {
      return rank;
    }
  }
  return null;
}

export function getExamById(id: string): ExamProtocol {
  return EXAMS.find((e) => e.id === id) || EXAMS[0];
}

export function pickAvatarForPatient(
  gender: 'M' | 'F',
  age: number
): string {
  if (age < 14) {
    return gender === 'F' ? PATIENT_AVATARS.childGirl : PATIENT_AVATARS.childBoy;
  }
  if (gender === 'F') {
    return age >= 42 ? PATIENT_AVATARS.womanSenior : PATIENT_AVATARS.womanYoung;
  }
  return age >= 42 ? PATIENT_AVATARS.manSenior : PATIENT_AVATARS.manYoung;
}

export function generatePatient(
  ownedUpgrades: UpgradeId[],
  options?: {
    forcedExamId?: string;
    forcePediatric?: boolean;
    modalityGroup?: 'ULTRASOUND' | 'RADIOLOGY';
  }
): PatientCase {
  const availableExams = EXAMS.filter((exam) => {
    if (exam.modality === 'CT') return ownedUpgrades.includes('ct_scanner');
    if (exam.modality === 'MRI') return ownedUpgrades.includes('mri_suite');
    return true;
  });

  const forcedExam = options?.forcedExamId
    ? availableExams.find((e) => e.id === options.forcedExamId)
    : undefined;

  let exam: ExamProtocol;
  if (forcedExam) {
    exam = forcedExam;
  } else {
    const usExams = availableExams.filter((e) => e.modality === 'ULTRASOUND');
    const nonUsExams = availableExams.filter(
      (e) => e.modality !== 'ULTRASOUND'
    );
    if (options?.modalityGroup === 'ULTRASOUND' && usExams.length > 0) {
      exam = usExams[Math.floor(Math.random() * usExams.length)];
    } else if (
      options?.modalityGroup === 'RADIOLOGY' &&
      nonUsExams.length > 0
    ) {
      exam = nonUsExams[Math.floor(Math.random() * nonUsExams.length)];
    } else if (usExams.length > 0 && Math.random() < 0.5) {
      exam = usExams[Math.floor(Math.random() * usExams.length)];
    } else {
      const pool = nonUsExams.length > 0 ? nonUsExams : availableExams;
      exam = pool[Math.floor(Math.random() * pool.length)];
    }
  }

  const isObstetricExam = exam.id === 'us_ob_abdomen';
  const isFemale = isObstetricExam ? true : Math.random() < 0.48;
  const isPediatric = isObstetricExam
    ? false
    : typeof options?.forcePediatric === 'boolean'
      ? options.forcePediatric
      : Math.random() < 0.28;
  const namesPool = isPediatric
    ? isFemale
      ? PEDIATRIC_FEMALE_NAMES
      : PEDIATRIC_MALE_NAMES
    : isFemale
      ? FEMALE_NAMES
      : MALE_NAMES;
  const nameAr = namesPool[Math.floor(Math.random() * namesPool.length)];
  const age = isObstetricExam
    ? Math.floor(Math.random() * 17) + 22 // 22 to 38 years
    : isPediatric
      ? Math.floor(Math.random() * 9) + 4 // 4 to 12 years
      : Math.floor(Math.random() * 48) + 19; // 19 to 66 years
  const avatarPath = pickAvatarForPatient(isFemale ? 'F' : 'M', age);
  const scenario = EXAM_SCENARIOS[exam.id] || EXAM_SCENARIOS.chest_pa;
  const complaintAr =
    scenario.complaints[
      Math.floor(Math.random() * scenario.complaints.length)
    ];

  const isFractureExam = Boolean(scenario.supportsFracture);
  // Roughly 55% fracture / 45% normal across bone/trauma studies; 50/50 normal/abnormal otherwise
  const isPathological =
    scenario.fractureFindings.length > 0 &&
    Math.random() < (isFractureExam ? 0.55 : 0.45);
  const hasFracture = isFractureExam && isPathological;
  const findingsPool =
    isPathological && scenario.fractureFindings.length > 0
      ? scenario.fractureFindings
      : scenario.normalFindings;
  const findingAr =
    findingsPool[Math.floor(Math.random() * findingsPool.length)];

  const needsSide = Boolean(exam.sideRequired || isBilateralRegion(exam.region));
  const requestedSide: BodySide = needsSide
    ? Math.random() < 0.5
      ? 'RIGHT'
      : 'LEFT'
    : 'NONE';

  return {
    id: `pt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    nameAr,
    age,
    isPediatric,
    isPregnant: isObstetricExam,
    gender: isFemale ? 'F' : 'M',
    avatarPath,
    complaintAr,
    examId: exam.id,
    requestedSide,
    hasFracture,
    findingAr,
    isUrgent: !isObstetricExam && (hasFracture || Math.random() < 0.22),
    arrivedAt: Date.now(),
  };
}

export const XRAY_CENTER_TOLERANCE_M = 0.055;
export const XRAY_CENTER_MAX_OFFSET_M = 0.24;

export function getRecommendedSidCm(
  exam: ExamProtocol,
  posture: PatientPosture
): XraySidCm {
  if (exam.modality !== 'XRAY') return 100;
  if (!posture.startsWith('ERECT_')) return 100;
  if (exam.region === 'chest') return 180;
  if (
    (exam.region === 'cervical' || exam.region === 'soft_tissue_neck') &&
    posture !== 'ERECT_AP'
  ) {
    return 180;
  }
  return 100;
}

export function getXrayCollimatorFieldSize(region: BodyRegion): {
  width: number;
  height: number;
} {
  switch (region) {
    case 'chest':
    case 'abdomen':
    case 'pelvis':
    case 'ribs':
      return {width: 0.39, height: 0.43};
    case 'thoracic':
    case 'lumbar':
    case 'femur':
    case 'tibia_fibula':
    case 'humerus':
    case 'forearm':
      return {width: 0.24, height: 0.40};
    case 'head':
    case 'facial_bones':
    case 'cervical':
    case 'soft_tissue_neck':
    case 'shoulder':
    case 'clavicle':
    case 'hip':
    case 'sacrum_coccyx':
    case 'knee':
      return {width: 0.26, height: 0.28};
    case 'nasal_bones':
    case 'elbow':
    case 'wrist':
    case 'hand':
    case 'ankle':
    case 'foot':
    case 'toes':
    default:
      return {width: 0.18, height: 0.22};
  }
}

export function getXrayCenterMetrics(
  offset: XrayCenterOffset,
  hasLaserCollimator = false
): {
  distanceM: number;
  distanceCm: number;
  toleranceM: number;
  accuracyPct: number;
  aligned: boolean;
} {
  const distanceM = Math.hypot(offset.long, offset.trans);
  const distanceCm = Math.round(distanceM * 100);
  const toleranceM = hasLaserCollimator ? 0.07 : XRAY_CENTER_TOLERANCE_M;
  const aligned = distanceM <= toleranceM;
  const accuracyPct =
    distanceM <= 0.015
      ? 100
      : Math.round(
          Math.max(
            0,
            Math.min(100, (1 - Math.max(0, distanceM - 0.015) / 0.24) * 100)
          )
        );
  return {
    distanceM,
    distanceCm,
    toleranceM,
    accuracyPct,
    aligned,
  };
}

export function getInitialXrayCenterOffset(seedId: string): XrayCenterOffset {
  let hash = 0;
  for (let i = 0; i < seedId.length; i++) {
    hash = (hash * 31 + seedId.charCodeAt(i)) | 0;
  }
  const signLong = hash % 2 === 0 ? 1 : -1;
  const signTrans = (hash >> 2) % 2 === 0 ? 1 : -1;
  const longMag = 0.1 + (Math.abs(hash % 5) * 0.01);
  const transMag = 0.06 + (Math.abs((hash >> 3) % 4) * 0.01);
  return {
    long: Number((signLong * longMag).toFixed(3)),
    trans: Number((signTrans * transMag).toFixed(3)),
  };
}

export function evaluateExposure(params: {
  exam: ExamProtocol;
  selectedRegion: BodyRegion;
  selectedSide?: BodySide;
  requestedSide?: BodySide;
  patientAge?: number;
  selectedProjection: ProjectionType;
  selectedPosture: PatientPosture;
  xrayCenterOffset?: XrayCenterOffset;
  xraySidCm?: XraySidCm;
  kvp: number;
  mas: number;
  shieldUsed: boolean;
  patientPrepped: boolean;
  isUrgent?: boolean;
  ownedUpgrades: UpgradeId[];
}): ScanEvaluation {
  const {
    exam,
    selectedRegion,
    selectedSide = 'NONE',
    requestedSide = 'NONE',
    patientAge,
    selectedProjection,
    selectedPosture,
    xrayCenterOffset,
    xraySidCm,
    kvp,
    mas,
    shieldUsed,
    patientPrepped,
    isUrgent = false,
    ownedUpgrades,
  } = params;

  const hasDR = ownedUpgrades.includes('digital_dr');
  const hasAutoProc = ownedUpgrades.includes('auto_processor');
  const hasShieldUpgrade = ownedUpgrades.includes('lead_shield');
  const hasAreaMonitor = ownedUpgrades.includes('area_radiation_monitor');
  const hasDosimeter = ownedUpgrades.includes('dosimeter_badge');
  const hasThyroidCollar = ownedUpgrades.includes('thyroid_collar');
  const hasLeadGlass = ownedUpgrades.includes('lead_glass_barrier');
  const hasImmobilization = ownedUpgrades.includes('immobilization_kit');
  const hasBuckyGrid = ownedUpgrades.includes('bucky_grid');
  const hasLaserCollimator = ownedUpgrades.includes('collimator_laser');
  const hasAecSensor = ownedUpgrades.includes('aec_sensor');
  const hasTablePad = ownedUpgrades.includes('ergonomic_table_pad');
  const hasTubeCooler = ownedUpgrades.includes('tube_cooler');
  const hasHepaSterilizer = ownedUpgrades.includes('hepa_sterilizer');
  const hasDryPrinter = ownedUpgrades.includes('dry_laser_printer');
  const hasAiPacs = ownedUpgrades.includes('ai_pacs');
  const hasTeleradiology = ownedUpgrades.includes('teleradiology_link');
  const hasVipLounge = ownedUpgrades.includes('vip_lounge');

  const filmConsumed = exam.modality === 'XRAY' && !hasDR ? 1 : 0;

  if (selectedRegion !== exam.region) {
    return {
      success: false,
      reasonCode: 'WRONG_REGION',
      titleAr: 'تصوير منطقة خاطئة!',
      feedbackAr: `المريض طلب ${exam.titleEn} (${formatRegionWithSide(exam.region, requestedSide, 'ar', true)})، لكنك وجّهت جهاز الأشعة إلى ${REGION_LABELS_AR[selectedRegion]}. تم استهلاك الفيلم وتحتاج لإعادة التصوير.`,
      targetRegionScanned: selectedRegion,
      targetSideScanned: selectedSide,
      exposureDelta: 0,
      baseEarned: 0,
      safetyBonus: 0,
      qualityBonus: 0,
      totalEarned: 0,
      filmConsumed,
    };
  }

  if (
    isBilateralRegion(exam.region) &&
    requestedSide !== 'NONE' &&
    selectedSide !== requestedSide
  ) {
    const reqSideLabel = SIDE_SHORT_I18N.ar[requestedSide];
    const selSideLabel =
      selectedSide !== 'NONE' ? SIDE_SHORT_I18N.ar[selectedSide] : 'غير محدد';
    return {
      success: false,
      reasonCode: 'WRONG_SIDE',
      titleAr: 'تحديد طرف خاطئ (يمين / يسار)!',
      feedbackAr: `الطلب السريري هو «${formatRegionWithSide(exam.region, requestedSide, 'ar', true)}» (${reqSideLabel})، لكنك حددت ${selSideLabel}. اختر الجهة الصحيحة على جسم المريض أو من زر الجهة وأعد التصوير.`,
      targetRegionScanned: selectedRegion,
      targetSideScanned: selectedSide,
      exposureDelta: 0,
      baseEarned: 0,
      safetyBonus: 0,
      qualityBonus: 0,
      totalEarned: 0,
      filmConsumed,
    };
  }

  if (selectedPosture !== exam.recommendedPosture) {
    return {
      success: false,
      reasonCode: 'WRONG_POSTURE',
      titleAr: 'وضعية المريض غير مطابقة!',
      feedbackAr: `الوضعية المطلوبة لهذا الفحص هي: ${POSTURE_LABELS_AR[exam.recommendedPosture]}، بينما الوضعية الحالية هي ${POSTURE_LABELS_AR[selectedPosture]}. عدّل وضعية المريض في المشهد ثلاثي الأبعاد وأعد التصوير.`,
      targetRegionScanned: selectedRegion,
      targetSideScanned: selectedSide,
      exposureDelta: 0,
      baseEarned: 0,
      safetyBonus: 0,
      qualityBonus: 0,
      totalEarned: 0,
      filmConsumed,
    };
  }

  if (selectedProjection !== exam.recommendedProjection) {
    return {
      success: false,
      reasonCode: 'WRONG_PROJECTION',
      titleAr: 'وضعية إسقاط غير مطابقة',
      feedbackAr: `البروتوكول المطلوب هو ${exam.projectionLabelAr}. يُرجى تعديل وضعية التصوير وإعادة المحاولة.`,
      targetRegionScanned: selectedRegion,
      targetSideScanned: selectedSide,
      exposureDelta: 0,
      baseEarned: 0,
      safetyBonus: 0,
      qualityBonus: 0,
      totalEarned: 0,
      filmConsumed,
    };
  }

  if (exam.modality === 'XRAY' && xraySidCm !== undefined) {
    const recommendedSid = getRecommendedSidCm(exam, selectedPosture);
    if (xraySidCm !== recommendedSid) {
      return {
        success: false,
        reasonCode: 'WRONG_SID',
        titleAr: 'مسافة الأنبوب (SID) غير مطابقة للبروتوكول!',
        feedbackAr:
          recommendedSid === 180
            ? `فحص ${exam.titleAr} في وضعية الوقوف يتطلب إبعاد الأنبوب لمسافة SID = 180 cm لتقليل التكبير القلبي والعنقي (المضبوط حالياً: ${xraySidCm} cm).`
            : `هذا الفحص يتطلب مسافة SID = 100 cm القياسية (المضبوط حالياً: ${xraySidCm} cm). عدّل المسافة في غرفة الأشعة وأعد التصوير.`,
        targetRegionScanned: selectedRegion,
        targetSideScanned: selectedSide,
        exposureDelta: 0,
        baseEarned: 0,
        safetyBonus: 0,
        qualityBonus: 0,
        totalEarned: 0,
        filmConsumed,
      };
    }
  }

  if (exam.modality === 'XRAY' && xrayCenterOffset) {
    const centerMetrics = getXrayCenterMetrics(
      xrayCenterOffset,
      hasLaserCollimator
    );
    if (!centerMetrics.aligned) {
      return {
        success: false,
        reasonCode: 'WRONG_CENTERING',
        titleAr: 'السنتر (Central Ray) منزاح عن المنطقة!',
        feedbackAr: `صليب ليزر الأشعة منزاح بمقدار ${centerMetrics.distanceCm} سم عن مركز ${formatRegionWithSide(selectedRegion, selectedSide, 'ar', true)} (الدقة ${centerMetrics.accuracyPct}%). وجّه السنتر إلى المنتصف حتى يصبح أخضر وأعد التصوير.`,
        targetRegionScanned: selectedRegion,
        targetSideScanned: selectedSide,
        exposureDelta: 0,
        baseEarned: 0,
        safetyBonus: 0,
        qualityBonus: 0,
        totalEarned: 0,
        filmConsumed,
      };
    }
  }

  const {
    kvpRange: [minKvp, maxKvp],
    masRange: [minMas, maxMas],
    isPediatric,
  } = getEffectiveExamRanges(exam, patientAge);

  if (exam.modality !== 'MRI') {
    const scaleFactor = Math.min(1, Math.max(0.24, maxMas / 12));
    const kvpMargin =
      (maxKvp - minKvp <= 6 ? 4 : 6) +
      (hasImmobilization ? 2 : 0) +
      (hasBuckyGrid ? 1 : 0) +
      (hasAecSensor ? 2 : 0);
    const masLowMargin = Math.max(
      0.5,
      Number(
        ((3 + (hasImmobilization ? 1.5 : 0) + (hasAecSensor ? 1 : 0)) * scaleFactor).toFixed(1)
      )
    );
    const masHighMargin = Math.max(
      1.0,
      Number(
        (
          (5 +
            (hasImmobilization ? 2 : 0) +
            (hasBuckyGrid ? 1 : 0) +
            (hasAecSensor ? 1.5 : 0)) *
          scaleFactor
        ).toFixed(1)
      )
    );

    const kvpTooLow = kvp < minKvp - kvpMargin;
    const kvpTooHigh = kvp > maxKvp + kvpMargin;
    const masTooLow = mas < Math.max(0.25, minMas - masLowMargin);
    const masTooHigh = mas > maxMas + masHighMargin;

    const rangeHintAr = isPediatric
      ? `(نطاق الأطفال: ${minKvp}–${maxKvp} kVp و ${minMas}–${maxMas} mAs)`
      : `(${minKvp}–${maxKvp} kVp و ${minMas}–${maxMas} mAs)`;

    if (kvpTooLow || masTooLow) {
      return {
        success: false,
        reasonCode: 'UNDEREXPOSED',
        titleAr: 'تعريض ضعيف (صورة باهتة)',
        feedbackAr: `قيم التعريض (${kvp} kVp · ${mas} mAs) أقل من اللازم؛ لم تخترق الأشعة الأنسجة بشكل كافٍ. ارفع الإعدادات إلى النطاق الموصى به ${rangeHintAr}.`,
        targetRegionScanned: selectedRegion,
        targetSideScanned: selectedSide,
        exposureDelta: -1,
        baseEarned: 0,
        safetyBonus: 0,
        qualityBonus: 0,
        totalEarned: 0,
        filmConsumed,
      };
    }

    if (kvpTooHigh || masTooHigh) {
      return {
        success: false,
        reasonCode: 'OVEREXPOSED',
        titleAr: isPediatric
          ? 'جرعة عالية على طفل (فيلم محترق)!'
          : 'تعريض زائد (فيلم محترق)',
        feedbackAr: isPediatric
          ? `انتبه! المريض طفل (${patientAge} سنة) ويتطلب جرعة منخفضة، بينما القيم المستخدمة (${kvp} kVp · ${mas} mAs) مرتفعة جداً. التزم بنطاق ${rangeHintAr}.`
          : `قيم التعريض (${kvp} kVp · ${mas} mAs) مرتفعة جداً مما أدى لاسوداد الفيلم وفقدان التفاصيل. التزم بنطاق ${rangeHintAr}.`,
        targetRegionScanned: selectedRegion,
        targetSideScanned: selectedSide,
        exposureDelta: 1,
        baseEarned: 0,
        safetyBonus: 0,
        qualityBonus: 0,
        totalEarned: 0,
        filmConsumed,
      };
    }
  }

  const hasProtocolAssist = ownedUpgrades.includes('protocol_assist');
  let extraSafetyBonus = 0;
  let extraQualityBonus = 0;
  for (const upId of ownedUpgrades) {
    const bonus = EXTRA_UPGRADE_EXAM_BONUSES[upId];
    if (bonus) {
      extraSafetyBonus += bonus.xraySafety ?? 0;
      extraQualityBonus += bonus.xrayQuality ?? 0;
    }
  }
  const baseEarned =
    exam.modality === 'XRAY' && hasDR ? exam.baseFee + 2 : exam.baseFee;
  const safetyBonus =
    (hasShieldUpgrade && shieldUsed ? 1 : 0) +
    (hasAreaMonitor ? 1 : 0) +
    (hasDosimeter ? 1 : 0) +
    (hasThyroidCollar ? 1 : 0) +
    (hasLeadGlass ? 2 : 0) +
    extraSafetyBonus;
  const qualityBonus =
    (hasAutoProc ? 1 : 0) +
    (patientPrepped ? 2 : 0) +
    (hasImmobilization ? 1 : 0) +
    (hasBuckyGrid ? 1 : 0) +
    (hasLaserCollimator ? 1 : 0) +
    (hasProtocolAssist ? 1 : 0) +
    (hasAecSensor ? 2 : 0) +
    (hasTablePad ? 2 : 0) +
    (hasTubeCooler ? 2 : 0) +
    (hasHepaSterilizer ? 2 : 0) +
    (hasDryPrinter ? 2 : 0) +
    (hasAiPacs ? 2 : 0) +
    (hasTeleradiology ? 2 : 0) +
    (hasVipLounge ? 2 : 0) +
    extraQualityBonus;
  const totalEarned = baseEarned + safetyBonus + qualityBonus;

  return {
    success: true,
    reasonCode: 'OPTIMAL',
    titleAr: 'صورة أشعة واضحة ومعتمدة',
    feedbackAr: patientPrepped
      ? 'تباين العظام والأنسجة مثالي بفضل كتم النفس وتحسينات العيادة الفعالة.'
      : 'تباين العظام والأنسجة مثالي للتشخيص الطبي. يمكنك الآن اعتماد النتيجة وتحصيل الرسوم.',
    targetRegionScanned: selectedRegion,
    targetSideScanned: selectedSide,
    exposureDelta: 0,
    baseEarned,
    safetyBonus,
    qualityBonus,
    totalEarned,
    filmConsumed,
  };
}

export function getEffectiveUltrasoundProtocol(
  exam: ExamProtocol,
  patientAge?: number
): {
  requiredProbe: 'CONVEX' | 'LINEAR' | 'PHASED';
  requiredPlane: 'LONGITUDINAL' | 'TRANSVERSE' | 'OBLIQUE';
  requiredMode: 'B_MODE' | 'COLOR_DOPPLER' | 'M_MODE';
  frequencyRangeMhz: [number, number];
  depthRangeCm: [number, number];
  focusRangeCm: [number, number];
  gainRangePct: [number, number];
  isPediatric: boolean;
} {
  const isPediatric = isPediatricPatientAge(patientAge);
  switch (exam.region) {
    case 'pregnancy_abdomen':
      return {
        requiredProbe: 'CONVEX',
        requiredPlane: 'TRANSVERSE',
        requiredMode: 'M_MODE',
        frequencyRangeMhz: [3.0, 4.0],
        depthRangeCm: [15, 19],
        focusRangeCm: [9, 14],
        gainRangePct: [50, 72],
        isPediatric: false,
      };
    case 'liver_gallbladder':
      return isPediatric
        ? {
            requiredProbe: 'CONVEX',
            requiredPlane: 'OBLIQUE',
            requiredMode: 'B_MODE',
            frequencyRangeMhz: [4.0, 5.0],
            depthRangeCm: [10, 13],
            focusRangeCm: [6, 9],
            gainRangePct: [50, 72],
            isPediatric: true,
          }
        : {
            requiredProbe: 'CONVEX',
            requiredPlane: 'OBLIQUE',
            requiredMode: 'B_MODE',
            frequencyRangeMhz: [3.0, 4.5],
            depthRangeCm: [13, 17],
            focusRangeCm: [8, 12],
            gainRangePct: [50, 72],
            isPediatric: false,
          };
    case 'cardiac_echo':
      return isPediatric
        ? {
            requiredProbe: 'PHASED',
            requiredPlane: 'OBLIQUE',
            requiredMode: 'M_MODE',
            frequencyRangeMhz: [3.5, 4.5],
            depthRangeCm: [11, 14],
            focusRangeCm: [6, 9],
            gainRangePct: [50, 72],
            isPediatric: true,
          }
        : {
            requiredProbe: 'PHASED',
            requiredPlane: 'OBLIQUE',
            requiredMode: 'M_MODE',
            frequencyRangeMhz: [2.5, 3.5],
            depthRangeCm: [14, 18],
            focusRangeCm: [8, 12],
            gainRangePct: [50, 72],
            isPediatric: false,
          };
    case 'pelvis_bladder':
      return isPediatric
        ? {
            requiredProbe: 'CONVEX',
            requiredPlane: 'LONGITUDINAL',
            requiredMode: 'B_MODE',
            frequencyRangeMhz: [4.5, 5.5],
            depthRangeCm: [9, 12],
            focusRangeCm: [5, 8],
            gainRangePct: [50, 72],
            isPediatric: true,
          }
        : {
            requiredProbe: 'CONVEX',
            requiredPlane: 'LONGITUDINAL',
            requiredMode: 'B_MODE',
            frequencyRangeMhz: [3.5, 5.0],
            depthRangeCm: [12, 16],
            focusRangeCm: [7, 11],
            gainRangePct: [50, 72],
            isPediatric: false,
          };
    case 'kidney':
    default:
      if (isPediatric) {
        return {
          requiredProbe: 'CONVEX',
          requiredPlane: 'LONGITUDINAL',
          requiredMode: 'COLOR_DOPPLER',
          frequencyRangeMhz: [4.5, 5.5],
          depthRangeCm: [9, 12],
          focusRangeCm: [5, 9],
          gainRangePct: [50, 72],
          isPediatric: true,
        };
      }
      return {
        requiredProbe: 'CONVEX',
        requiredPlane: 'LONGITUDINAL',
        requiredMode: 'COLOR_DOPPLER',
        frequencyRangeMhz: [3.5, 4.5],
        depthRangeCm: [12, 15],
        focusRangeCm: [7, 11],
        gainRangePct: [50, 72],
        isPediatric: false,
      };
  }
}

export const ULTRASOUND_TARGET_SPOTS: Record<
  | 'kidney'
  | 'pregnancy_abdomen'
  | 'liver_gallbladder'
  | 'cardiac_echo'
  | 'pelvis_bladder',
  {x: number; y: number; zoneAr: string; zoneEn: string}
> = {
  kidney: {
    x: 0.65,
    y: -0.26,
    zoneAr: 'الخاصرة (منطقة الكلية)',
    zoneEn: 'Flank (Renal Area)',
  },
  pregnancy_abdomen: {
    x: 0.0,
    y: -0.34,
    zoneAr: 'منتصف البطن (الرحم)',
    zoneEn: 'Mid Belly (Obstetric)',
  },
  liver_gallbladder: {
    x: -0.58,
    y: -0.02,
    zoneAr: 'أعلى يمين البطن (الكبد والمرارة)',
    zoneEn: 'Upper-Right Belly (Liver & GB)',
  },
  cardiac_echo: {
    x: 0.42,
    y: 0.36,
    zoneAr: 'يسار الصدر (فوق القلب)',
    zoneEn: 'Left Chest (Cardiac Apex)',
  },
  pelvis_bladder: {
    x: 0.0,
    y: -0.68,
    zoneAr: 'أسفل البطن (فوق المثانة)',
    zoneEn: 'Lower Abdomen (Bladder)',
  },
};

export const ULTRASOUND_ALIGN_RADIUS = 0.14;

export function getUltrasoundProbeMetrics(
  probePos: {x: number; y: number},
  region: keyof typeof ULTRASOUND_TARGET_SPOTS
): {
  distance: number;
  accuracyPct: number;
  aligned: boolean;
  dx: number;
  dy: number;
} {
  const spot = ULTRASOUND_TARGET_SPOTS[region];
  const dx = spot.x - probePos.x;
  const dy = spot.y - probePos.y;
  const distance = Math.hypot(dx, dy);
  const accuracyPct =
    distance <= 0.035
      ? 100
      : Math.round(
          Math.max(
            0,
            Math.min(100, (1 - Math.max(0, distance - 0.03) / 0.72) * 100)
          )
        );
  return {
    distance,
    accuracyPct,
    aligned: distance <= ULTRASOUND_ALIGN_RADIUS,
    dx,
    dy,
  };
}

export function isUltrasoundProbeAligned(
  probePos: {x: number; y: number},
  region: keyof typeof ULTRASOUND_TARGET_SPOTS
): boolean {
  return getUltrasoundProbeMetrics(probePos, region).aligned;
}

export function evaluateUltrasoundScan(params: {
  exam: ExamProtocol;
  selectedTarget:
    | 'kidney'
    | 'pregnancy_abdomen'
    | 'liver_gallbladder'
    | 'cardiac_echo'
    | 'pelvis_bladder';
  probeType: 'CONVEX' | 'LINEAR' | 'PHASED';
  frequencyMhz: number;
  depthCm: number;
  gelApplied: boolean;
  probePlaced: boolean;
  probeAligned: boolean;
  probeAccuracyPct?: number;
  patientAge?: number;
  isUrgent?: boolean;
  ownedUpgrades: UpgradeId[];
}): ScanEvaluation {
  const {
    exam,
    selectedTarget,
    probeType,
    frequencyMhz,
    depthCm,
    gelApplied,
    probePlaced,
    probeAligned,
    probeAccuracyPct,
    patientAge,
    isUrgent = false,
    ownedUpgrades,
  } = params;

  if (selectedTarget !== exam.region) {
    return {
      success: false,
      reasonCode: 'WRONG_REGION',
      titleAr: 'اختيار فحص سونار خاطئ!',
      feedbackAr: `المريض يطلب ${exam.titleAr}، لكنك ضبطت جهاز السونار على ${REGION_LABELS_AR[selectedTarget]}. اختر الفحص المطابق في لوحة السونار وأعد المسح.`,
      targetRegionScanned: selectedTarget,
      targetSideScanned: 'NONE',
      exposureDelta: 0,
      baseEarned: 0,
      safetyBonus: 0,
      qualityBonus: 0,
      totalEarned: 0,
      filmConsumed: 0,
    };
  }

  const targetSpot = ULTRASOUND_TARGET_SPOTS[selectedTarget];

  if (!gelApplied) {
    return {
      success: false,
      reasonCode: 'WRONG_POSTURE',
      titleAr: 'لم يتم وضع جل السونار!',
      feedbackAr: `امسك علبة الجل أولاً وضع الجل الصوتي على ${targetSpot.zoneAr} ثم أعد المسح.`,
      targetRegionScanned: selectedTarget,
      targetSideScanned: 'NONE',
      exposureDelta: -1,
      baseEarned: 0,
      safetyBonus: 0,
      qualityBonus: 0,
      totalEarned: 0,
      filmConsumed: 0,
    };
  }

  if (!probePlaced || !probeAligned) {
    const accLabel =
      typeof probeAccuracyPct === 'number'
        ? ` (الدقة الحالية ${probeAccuracyPct}% — المطلوب 85% فأكثر)`
        : '';
    return {
      success: false,
      reasonCode: 'WRONG_POSTURE',
      titleAr: !probePlaced
        ? 'لم يتم مسك البروب ووضعه على المريض!'
        : 'موضع البروب يحتاج تحديداً أدق!',
      feedbackAr: !probePlaced
        ? `أمسك بروب السونار بيدك ثم وجّهه وضعه بدقة على ${targetSpot.zoneAr} قبل بدء المسح.`
        : `حرّك البروب بيدك فوق جسم المريض أو من اللوحة حتى يتركز داخل الدائرة الخضراء عند ${targetSpot.zoneAr}${accLabel}.`,
      targetRegionScanned: selectedTarget,
      targetSideScanned: 'NONE',
      exposureDelta: 0,
      baseEarned: 0,
      safetyBonus: 0,
      qualityBonus: 0,
      totalEarned: 0,
      filmConsumed: 0,
    };
  }

  const proto = getEffectiveUltrasoundProtocol(exam, patientAge);

  const probeLabelsAr: Record<'CONVEX' | 'LINEAR' | 'PHASED', string> = {
    CONVEX: 'المسبار المحدب (Convex)',
    LINEAR: 'المسبار الخطي السطحي (Linear)',
    PHASED: 'المسبار القلبي (Phased Array)',
  };

  if (probeType !== proto.requiredProbe) {
    return {
      success: false,
      reasonCode: 'WRONG_PROJECTION',
      titleAr: 'نوع المسبار غير مناسب للفحص!',
      feedbackAr: `استخدمت ${probeLabelsAr[probeType]}، بينما فحص ${exam.regionLabelAr} يتطلب ${probeLabelsAr[proto.requiredProbe]}.`,
      targetRegionScanned: selectedTarget,
      targetSideScanned: 'NONE',
      exposureDelta: 0,
      baseEarned: 0,
      safetyBonus: 0,
      qualityBonus: 0,
      totalEarned: 0,
      filmConsumed: 0,
    };
  }

  const [minFreq, maxFreq] = proto.frequencyRangeMhz;
  const [minDepth, maxDepth] = proto.depthRangeCm;

  if (frequencyMhz < minFreq - 0.8 || frequencyMhz > maxFreq + 0.8) {
    const tooHigh = frequencyMhz > maxFreq + 0.8;
    return {
      success: false,
      reasonCode: tooHigh ? 'UNDEREXPOSED' : 'OVEREXPOSED',
      titleAr: tooHigh
        ? 'تردد المسبار مرتفع جداً (اختراق ضعيف)'
        : 'تردد المسبار منخفض جداً (تشويش التفاصيل)',
      feedbackAr: proto.isPediatric
        ? `المريض طفل ويتطلب تردداً مناسباً (${minFreq.toFixed(1)}–${maxFreq.toFixed(1)} MHz)، بينما القيمة الحالية ${frequencyMhz.toFixed(1)} MHz.`
        : `التردد المستخدم (${frequencyMhz.toFixed(1)} MHz) خارج النطاق المناسب (${minFreq.toFixed(1)}–${maxFreq.toFixed(1)} MHz). عدّل التردد وأعد المسح.`,
      targetRegionScanned: selectedTarget,
      targetSideScanned: 'NONE',
      exposureDelta: tooHigh ? -1 : 1,
      baseEarned: 0,
      safetyBonus: 0,
      qualityBonus: 0,
      totalEarned: 0,
      filmConsumed: 0,
    };
  }

  if (depthCm < minDepth - 2 || depthCm > maxDepth + 2) {
    const tooShallow = depthCm < minDepth - 2;
    return {
      success: false,
      reasonCode: tooShallow ? 'UNDEREXPOSED' : 'OVEREXPOSED',
      titleAr: tooShallow
        ? 'عمق التصوير سطحي جداً (العضو مقصوص)'
        : 'عمق التصوير مبالغ فيه (تفاصيل صغيرة)',
      feedbackAr: `عمق التصوير (${depthCm} cm) خارج النطاق المناسب (${minDepth}–${maxDepth} cm${proto.isPediatric ? ' للأطفال' : ''}). اضبط العمق لاحتواء العضو بالكامل.`,
      targetRegionScanned: selectedTarget,
      targetSideScanned: 'NONE',
      exposureDelta: tooShallow ? -1 : 1,
      baseEarned: 0,
      safetyBonus: 0,
      qualityBonus: 0,
      totalEarned: 0,
      filmConsumed: 0,
    };
  }

  const baseEarned = exam.baseFee; // $15 per Ultrasound exam
  const hasProtocolAssist = ownedUpgrades.includes('protocol_assist');
  const hasHepaSterilizer = ownedUpgrades.includes('hepa_sterilizer');
  const hasDryPrinter = ownedUpgrades.includes('dry_laser_printer');
  const hasAiPacs = ownedUpgrades.includes('ai_pacs');
  const hasTeleradiology = ownedUpgrades.includes('teleradiology_link');
  const hasVipLounge = ownedUpgrades.includes('vip_lounge');

  let extraUsBonus = 0;
  for (const upId of ownedUpgrades) {
    const bonus = EXTRA_UPGRADE_EXAM_BONUSES[upId];
    if (bonus?.usQuality) {
      extraUsBonus += bonus.usQuality;
    }
  }

  const qualityBonus =
    (hasProtocolAssist ? 1 : 0) +
    (hasHepaSterilizer ? 2 : 0) +
    (hasDryPrinter ? 2 : 0) +
    (hasAiPacs ? 2 : 0) +
    (hasTeleradiology ? 2 : 0) +
    (hasVipLounge ? 2 : 0) +
    extraUsBonus;

  const successFeedbackMap: Record<string, string> = {
    us_ob_abdomen:
      'تموضع ممتاز للجل والبروب على منتصف البطن — نبض الجنين والسائل الأمنيوسي واضحان بدقة عالية.',
    us_liver_gb:
      'تموضع دقيق للبروب أعلى يمين البطن — نسيج الكبد والمرارة واضحان بدقة ممتازة.',
    us_cardiac_echo:
      'إيكو قلبي متقن بالمسبار القلبي يسار الصدر — حجرات القلب وحركة الصمامات ظاهرة بوضوح.',
    us_pelvis_bladder:
      'مسح واضح للحوض والمثانة أسفل البطن — جدار المثانة والتفاصيل الداخلية واضحة تماماً.',
    us_renal:
      'تموضع مثالي للجل والبروب على منطقة الخاصرة — تروية الكلى والأنسجة واضحة بدقة تشخيصية ممتازة.',
  };

  return {
    success: true,
    reasonCode: 'OPTIMAL',
    titleAr: 'صورة سونار واضحة ومعتمدة',
    feedbackAr: `${successFeedbackMap[exam.id] || successFeedbackMap.us_renal} يمكنك الآن اعتماد النتيجة وتحصيل الرسوم.`,
    targetRegionScanned: selectedTarget,
    targetSideScanned: 'NONE',
    exposureDelta: 0,
    baseEarned,
    safetyBonus: 0,
    qualityBonus,
    totalEarned: baseEarned + qualityBonus,
    filmConsumed: 0,
  };
}
