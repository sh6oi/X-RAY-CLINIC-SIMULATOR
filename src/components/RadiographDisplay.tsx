import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Contrast,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Maximize2,
  RotateCcw,
  RotateCw,
  Scan,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  BodyRegion,
  BodySide,
  ExamProtocol,
  PatientCase,
  PatientPosture,
  ProjectionType,
  ScanEvaluation,
} from '../types/radiology';
import {
  FILM_CARTON_COST,
  PATIENT_AVATARS,
  REGION_SCAN_IMAGES,
  getRadiographImage,
  isPediatricPatientAge,
  resolveAssetUrl,
} from '../data/radiologyData';
import {
  MODALITY_LABELS_I18N,
  POSTURE_SHORT_I18N,
  PROJECTION_LABELS_I18N,
  REGION_LABELS_I18N,
  formatRegionWithSide,
  isBilateralRegion,
  useLanguage,
} from '../i18n/translations';

interface RadiographDisplayProps {
  patient: PatientCase;
  requestedExam: ExamProtocol;
  evaluation: ScanEvaluation;
  actualPosture?: PatientPosture;
  actualProjection?: ProjectionType;
  actualSide?: BodySide;
  kvp: number;
  mas: number;
  usFrequencyMhz?: number;
  usDepthCm?: number;
  filmsRemaining: number;
  hasDR: boolean;
  onApproveAndCollect: () => void;
  onRetake: () => void;
  onGoToShop: () => void;
}

type ViewPresetId = 'STANDARD' | 'LUNG' | 'BONE' | 'SOFT';

const VIEW_PRESETS: {
  id: ViewPresetId;
  labelAr: string;
  labelEn: string;
  brightness: number;
  contrast: number;
}[] = [
  {
    id: 'STANDARD',
    labelAr: 'قياسي (View)',
    labelEn: 'Standard',
    brightness: 108,
    contrast: 112,
  },
  {
    id: 'LUNG',
    labelAr: 'نافذة الرئة',
    labelEn: 'Lung Window',
    brightness: 122,
    contrast: 132,
  },
  {
    id: 'BONE',
    labelAr: 'نافذة العظام',
    labelEn: 'Bone Window',
    brightness: 94,
    contrast: 158,
  },
  {
    id: 'SOFT',
    labelAr: 'أنسجة رخوة',
    labelEn: 'Soft Tissue',
    brightness: 114,
    contrast: 96,
  },
];

function getEvaluationText(
  evaluation: ScanEvaluation,
  lang: 'ar' | 'en',
  regionLabel: string,
  isUltrasound: boolean
): {title: string; feedback: string} {
  if (lang === 'ar') {
    return {title: evaluation.titleAr, feedback: evaluation.feedbackAr};
  }
  if (isUltrasound) {
    switch (evaluation.reasonCode) {
      case 'OPTIMAL':
        return {
          title: 'Diagnostic B-Mode Sonogram',
          feedback: `Clear acoustic window, accurate probe placement, and sharp sonographic detail for ${regionLabel}.`,
        };
      case 'WRONG_REGION':
        return {
          title: 'Wrong Ultrasound Exam Mode',
          feedback: `You scanned ${regionLabel}, which does not match the requested ultrasound exam.`,
        };
      case 'WRONG_POSTURE':
        return {
          title: 'Gel or Probe Placement Incomplete',
          feedback:
            'Apply acoustic gel on the highlighted exam area first, then place and move the probe onto the glowing target spot.',
        };
      case 'WRONG_PROJECTION':
        return {
          title: 'Wrong Transducer Probe Selected',
          feedback:
            'Choose the matching transducer probe (Convex, Linear, or Phased Array) for this exam.',
        };
      case 'UNDEREXPOSED':
        return {
          title: 'Frequency or Depth Out of Range',
          feedback:
            'Adjust Frequency (MHz) and Depth (cm) to match the exam organ depth and patient age.',
        };
      case 'OVEREXPOSED':
        return {
          title: 'Depth or Frequency Out of Range',
          feedback:
            'Fine-tune Frequency (MHz) and Depth (cm) for crisp diagnostic tissue contrast.',
        };
      default:
        return {
          title: 'Ultrasound Setup Needed',
          feedback:
            'Check gel application, probe placement on the target area, probe type, frequency, and depth, then repeat.',
        };
    }
  }
  switch (evaluation.reasonCode) {
    case 'OPTIMAL':
      return {
        title: 'Diagnostic Quality Image',
        feedback: `Excellent image contrast and anatomical alignment for ${regionLabel}.`,
      };
    case 'WRONG_REGION':
      return {
        title: 'Wrong Anatomical Region',
        feedback: `You imaged ${regionLabel}, but the requested region does not match the patient's exam.`,
      };
    case 'WRONG_SIDE':
      return {
        title: 'Wrong Side (Left / Right)',
        feedback:
          'You imaged the wrong side (Left vs Right) for this bilateral study. Select the requested side and retake.',
      };
    case 'WRONG_POSTURE':
      return {
        title: 'Incorrect Patient Posture',
        feedback:
          'Patient positioning does not match the clinical protocol (Erect vs. Table). Reposition and retake.',
      };
    case 'WRONG_PROJECTION':
      return {
        title: 'Projection Mismatch',
        feedback:
          'The chosen patient posture/projection does not match the requested radiographic view.',
      };
    case 'WRONG_CENTERING':
      return {
        title: 'Off-Center Central Ray (CR)',
        feedback:
          'The collimator crosshair was misaligned from the target anatomical center. Re-center the X-ray beam in the Exam Room and retake.',
      };
    case 'WRONG_SID':
      return {
        title: 'Incorrect Tube Distance (SID)',
        feedback:
          'Adjust Source-to-Image Distance (100 cm for Table / Standard, 180 cm for Erect Chest & Cervical) to avoid magnification distortion.',
      };
    case 'UNDEREXPOSED':
      return {
        title: 'Underexposed Image (Low mAs/kVp)',
        feedback:
          'Insufficient beam penetration caused a faint, noisy image. Increase kVp or mAs and repeat.',
      };
    case 'OVEREXPOSED':
      return {
        title: 'Overexposed Image (Excess Dose)',
        feedback:
          'Excessive exposure darkened the radiograph. Lower kVp or mAs to protect diagnostic detail.',
      };
  }
}

interface FractureOverlayCoords {
  d: string;
  haloD?: string;
}

function getCalibratedFracturePaths(
  region: BodyRegion,
  projection: ProjectionType
): FractureOverlayCoords | null {
  switch (region) {
    case 'wrist':
      if (projection === 'LATERAL') {
        return {d: 'M43,62 L49,64 L54,61 L59,64', haloD: 'M42,61 L60,63'};
      }
      return {d: 'M32,67 L40,65 L47,68 L56,64', haloD: 'M31,66 L57,63'};
    case 'hand':
      if (projection === 'LATERAL') {
        return {d: 'M44,50 L50,53 L56,49', haloD: 'M43,49 L57,49'};
      }
      return {d: 'M55,47 L59,49 L64,46', haloD: 'M54,46 L65,45'};
    case 'elbow':
      if (projection === 'LATERAL') {
        return {d: 'M40,47 L48,44 L55,48', haloD: 'M39,46 L56,47'};
      }
      return {d: 'M38,42 L46,40 L53,43 L61,39', haloD: 'M37,41 L62,38'};
    case 'shoulder':
      return {d: 'M27,51 L34,53 L41,49', haloD: 'M26,50 L42,48'};
    case 'ribs':
      if (projection === 'LATERAL' || projection === 'OBLIQUE') {
        return {d: 'M36,52 L42,50 L48,53', haloD: 'M35,51 L49,52'};
      }
      return {d: 'M15,49 L21,52 L27,48', haloD: 'M14,48 L28,47'};
    case 'foot':
      return {d: 'M58,47 L63,49 L68,46', haloD: 'M57,46 L69,45'};
    case 'toes':
      return {d: 'M26,33 L32,31 L38,34', haloD: 'M25,32 L39,33'};
    case 'hip':
      return {d: 'M46,35 L51,40 L56,44', haloD: 'M45,34 L57,43'};
    case 'pelvis':
      return {d: 'M33,66 L38,69 L44,65', haloD: 'M32,65 L45,64'};
    case 'knee':
      if (projection === 'LATERAL') {
        return {d: 'M29,43 L36,45 L41,42', haloD: 'M28,42 L42,41'};
      }
      return {d: 'M36,57 L43,60 L50,57', haloD: 'M35,56 L51,56'};
    case 'tibia_fibula':
      // Lateral/Oblique fallback when native AP fx photo isn't used
      return {d: 'M41,48 L48,52 L56,47', haloD: 'M40,47 L57,46'};
    case 'forearm':
      return {d: 'M42,47 L49,51 L57,46', haloD: 'M41,46 L58,45'};
    case 'humerus':
      return {d: 'M43,49 L50,52 L57,48', haloD: 'M42,48 L58,47'};
    case 'femur':
      return {d: 'M43,48 L50,52 L57,47', haloD: 'M42,47 L58,46'};
    case 'ankle':
      return {d: 'M42,57 L48,60 L56,56', haloD: 'M41,56 L57,55'};
    case 'clavicle':
      return {d: 'M42,44 L49,47 L56,43', haloD: 'M41,43 L57,42'};
    case 'nasal_bones':
      return {d: 'M28,46 L34,48 L39,45', haloD: 'M27,45 L40,44'};
    case 'thoracic':
      return {d: 'M47,49 L53,51 L59,48', haloD: 'M46,48 L60,47'};
    case 'lumbar':
      return {d: 'M43,47 L50,49 L57,46', haloD: 'M42,46 L58,45'};
    case 'cervical':
      return {d: 'M45,48 L50,50 L56,47', haloD: 'M44,47 L57,46'};
    case 'head':
    case 'facial_bones':
      return {d: 'M32,29 L38,34 L45,31', haloD: 'M31,28 L46,30'};
    case 'sacrum_coccyx':
      return {d: 'M44,55 L50,57 L56,54', haloD: 'M43,54 L57,53'};
    default:
      return null;
  }
}

export const RadiographDisplay: React.FC<RadiographDisplayProps> = ({
  patient,
  requestedExam,
  evaluation,
  actualPosture,
  actualProjection,
  actualSide,
  kvp,
  mas,
  usFrequencyMhz = 4.0,
  usDepthCm = 15,
  filmsRemaining,
  hasDR,
  onApproveAndCollect,
  onRetake,
  onGoToShop,
}) => {
  const {lang} = useLanguage();
  const isAr = lang === 'ar';
  const isChild = isPediatricPatientAge(patient.age);

  // View Controls
  const [viewPreset, setViewPreset] = useState<ViewPresetId>('STANDARD');
  const [brightnessPct, setBrightnessPct] = useState(108);
  const [contrastPct, setContrastPct] = useState(112);
  const [inverted, setInverted] = useState(false);
  const [zoomPct, setZoomPct] = useState(100);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [flippedX, setFlippedX] = useState(false);
  const [imgRatioEntry, setImgRatioEntry] = useState<{
    src: string;
    ratio: number;
  }>({src: '', ratio: 1});

  // Mask Controls (Collimation Shutter Mask + DICOM Annotation Mask)
  const [shutterMaskEnabled, setShutterMaskEnabled] = useState(true);
  const [maskAperturePct, setMaskAperturePct] = useState(88);
  const [overlayMaskEnabled, setOverlayMaskEnabled] = useState(true);

  const effectivePosture: PatientPosture =
    actualPosture ?? requestedExam.recommendedPosture;
  const effectiveProjection: ProjectionType =
    actualProjection ?? requestedExam.recommendedProjection;
  const effectiveSide: BodySide =
    evaluation.targetSideScanned ?? actualSide ?? patient.requestedSide ?? 'NONE';

  const {
    src: imageSrc,
    mirrorX: autoMirrorX,
    usesNativeFractureImage,
  } = useMemo(
    () =>
      getRadiographImage({
        region: evaluation.targetRegionScanned,
        modality: requestedExam.modality,
        projection: effectiveProjection,
        posture: effectivePosture,
        side: effectiveSide,
        hasFracture: Boolean(patient.hasFracture),
      }),
    [
      evaluation.targetRegionScanned,
      requestedExam.modality,
      effectiveProjection,
      effectivePosture,
      effectiveSide,
      patient.hasFracture,
    ]
  );

  const proceduralFracturePaths =
    requestedExam.modality === 'XRAY' &&
    patient.hasFracture &&
    !usesNativeFractureImage
      ? getCalibratedFracturePaths(
          evaluation.targetRegionScanned,
          effectiveProjection
        )
      : null;

  const regionLabel = formatRegionWithSide(
    evaluation.targetRegionScanned,
    effectiveSide,
    lang,
    true
  );
  const regionBaseLabel =
    REGION_LABELS_I18N[lang][evaluation.targetRegionScanned];
  const modalityLabel = MODALITY_LABELS_I18N[lang][requestedExam.modality];
  const postureLabel = POSTURE_SHORT_I18N[lang][effectivePosture];
  const projectionLabel = PROJECTION_LABELS_I18N[lang][effectiveProjection];
  const evalText = getEvaluationText(
    evaluation,
    lang,
    regionBaseLabel,
    requestedExam.modality === 'ULTRASOUND'
  );
  const sideMarker =
    isBilateralRegion(evaluation.targetRegionScanned) &&
    effectiveSide !== 'NONE'
      ? effectiveSide === 'RIGHT'
        ? 'R'
        : 'L'
      : null;

  const handleSelectViewPreset = (preset: (typeof VIEW_PRESETS)[number]) => {
    setViewPreset(preset.id);
    setBrightnessPct(preset.brightness);
    setContrastPct(preset.contrast);
  };

  const handleResetViewAndMask = () => {
    setViewPreset('STANDARD');
    setBrightnessPct(108);
    setContrastPct(112);
    setInverted(false);
    setZoomPct(100);
    setRotationDeg(0);
    setFlippedX(false);
    setShutterMaskEnabled(true);
    setMaskAperturePct(88);
    setOverlayMaskEnabled(true);
  };

  let exposureFilter = `contrast(${contrastPct}%) brightness(${brightnessPct}%)`;
  if (evaluation.exposureDelta < 0) {
    exposureFilter = `brightness(${Math.round(brightnessPct * 1.65)}%) contrast(${Math.round(contrastPct * 0.45)}%) opacity(0.72)`;
  } else if (evaluation.exposureDelta > 0) {
    exposureFilter = `brightness(${Math.round(brightnessPct * 0.35)}%) contrast(${Math.round(contrastPct * 1.4)}%)`;
  }
  if (inverted) {
    exposureFilter = `${exposureFilter} invert(1)`;
  }

  const outOfFilms =
    !hasDR && requestedExam.modality === 'XRAY' && filmsRemaining <= 0;

  const maskInsetPct = shutterMaskEnabled
    ? Math.max(0, (100 - maskAperturePct) / 2)
    : 0;

  return (
    <div className="space-y-4">
      {/* Top Patient & View Preset Strip */}
      <div className="rounded-xl border border-slate-800 bg-[#0D1624] px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={resolveAssetUrl(patient.avatarPath, PATIENT_AVATARS.manYoung)}
            alt={patient.nameAr}
            decoding="async"
            onError={(e) => {
              if (e.currentTarget.src !== PATIENT_AVATARS.manYoung) {
                e.currentTarget.src = PATIENT_AVATARS.manYoung;
              }
            }}
            className="w-10 h-10 rounded-lg object-cover border border-cyan-500/40 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-bold text-white truncate">
              <span className="truncate">
                {patient.nameAr} ·{' '}
                <span dir="ltr" className="text-cyan-200">
                  {requestedExam.titleEn}
                </span>
              </span>
              {isChild && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-bold shrink-0">
                  {isAr ? `طفل (${patient.age}س)` : `Pediatric (${patient.age}y)`}
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {modalityLabel} · {regionLabel} ·{' '}
              <span className="text-cyan-300 font-semibold">{postureLabel}</span> ·{' '}
              {requestedExam.modality === 'MRI'
                ? '1.5T · 63.9 MHz RF'
                : requestedExam.modality === 'ULTRASOUND'
                  ? `${usFrequencyMhz.toFixed(1)} MHz · ${usDepthCm} cm · B-Mode`
                  : `${kvp} kVp · ${mas} mAs`}
            </div>
          </div>
        </div>

        {/* View Presets */}
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
          {VIEW_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectViewPreset(preset)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                viewPreset === preset.id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {isAr ? preset.labelAr : preset.labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Main Two-Column Organized View + Mask Workspace */}
      <div className="hud-radiograph-grid grid grid-cols-1 min-[600px]:grid-cols-12 gap-3 sm:gap-4 items-start">
        {/* LEFT/TOP: Illuminated Radiograph View + Collimation Mask Viewport */}
        <div className="hud-radiograph-viewport min-[600px]:col-span-7 rounded-xl border border-slate-800 bg-[#08101C] p-2.5 sm:p-4 flex flex-col items-center gap-2.5 sm:gap-3">
          <div className="hud-radiograph-box relative w-full max-w-[240px] sm:max-w-[275px] lg:max-w-[380px] aspect-square rounded-xl bg-[#04080F] border-2 border-cyan-900/60 overflow-hidden flex items-center justify-center shadow-[0_0_45px_rgba(34,211,238,0.12)]">
            <div
              className="absolute inset-0 flex items-center justify-center transition-transform duration-200"
              style={{
                filter: exposureFilter,
                transform: `scale(${zoomPct / 100}) rotate(${rotationDeg}deg) scaleX(${(flippedX !== autoMirrorX) ? -1 : 1})`,
              }}
            >
              <div
                className={`relative flex items-center justify-center ${
                  (imgRatioEntry.src === imageSrc ? imgRatioEntry.ratio : 1) >= 1
                    ? 'w-full max-h-full'
                    : 'h-full max-w-full'
                }`}
                style={{
                  aspectRatio: String(
                    imgRatioEntry.src === imageSrc ? imgRatioEntry.ratio : 1
                  ),
                }}
              >
                <img
                  src={resolveAssetUrl(imageSrc, REGION_SCAN_IMAGES.chest)}
                  alt={regionLabel}
                  decoding="async"
                  onLoad={(e) => {
                    const {naturalWidth, naturalHeight} = e.currentTarget;
                    if (naturalWidth && naturalHeight) {
                      setImgRatioEntry({
                        src: imageSrc,
                        ratio: naturalWidth / naturalHeight,
                      });
                    }
                  }}
                  onError={(e) => {
                    if (e.currentTarget.src !== REGION_SCAN_IMAGES.chest) {
                      e.currentTarget.src = REGION_SCAN_IMAGES.chest;
                    }
                  }}
                  className="w-full h-full object-contain block"
                />
                {proceduralFracturePaths && (
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 w-full h-full"
                  >
                    {proceduralFracturePaths.haloD && (
                      <path
                        d={proceduralFracturePaths.haloD}
                        fill="none"
                        stroke="rgba(241, 245, 249, 0.42)"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    <path
                      d={proceduralFracturePaths.d}
                      fill="none"
                      stroke="#04070c"
                      strokeWidth="0.95"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>
            </div>

            {shutterMaskEnabled && (
              <div
                className="pointer-events-none absolute inset-0 transition-all duration-150"
                style={{
                  borderStyle: 'solid',
                  borderColor: 'rgba(3, 7, 13, 0.88)',
                  borderTopWidth: `${maskInsetPct}%`,
                  borderBottomWidth: `${maskInsetPct}%`,
                  borderLeftWidth: `${maskInsetPct}%`,
                  borderRightWidth: `${maskInsetPct}%`,
                }}
              >
                <div className="w-full h-full border border-cyan-400/55 relative">
                  <span className="absolute -top-0.5 -left-0.5 w-3 h-3 border-t-2 border-l-2 border-cyan-300" />
                  <span className="absolute -top-0.5 -right-0.5 w-3 h-3 border-t-2 border-r-2 border-cyan-300" />
                  <span className="absolute -bottom-0.5 -left-0.5 w-3 h-3 border-b-2 border-l-2 border-cyan-300" />
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 border-b-2 border-r-2 border-cyan-300" />
                </div>
              </div>
            )}

            {overlayMaskEnabled && (
              <>
                <div className="pointer-events-none absolute top-2 right-2 z-10 max-w-[46%] text-[9.5px] sm:text-[10.5px] font-mono-num text-cyan-200 text-right leading-snug bg-[#040912]/75 px-1.5 py-0.5 rounded">
                  <div className="truncate">{patient.nameAr}</div>
                  <div className="truncate">{regionLabel} · {postureLabel}</div>
                </div>
                <div className="pointer-events-none absolute top-2 left-2 z-10 max-w-[46%] text-[9.5px] sm:text-[10.5px] font-mono-num text-cyan-200 text-left leading-snug bg-[#040912]/75 px-1.5 py-0.5 rounded">
                  <div className="truncate">
                    {requestedExam.modality === 'MRI'
                      ? '1.5T · 63.9 MHz RF'
                      : requestedExam.modality === 'ULTRASOUND'
                        ? `${usFrequencyMhz.toFixed(1)} MHz · ${usDepthCm} cm`
                        : `${kvp} kVp · ${mas} mAs`}
                  </div>
                  <div className="text-[9px] sm:text-[10px] text-cyan-300 truncate">{projectionLabel}</div>
                </div>
                {sideMarker && (
                  <div className="pointer-events-none absolute bottom-2.5 right-3 z-10 w-6 h-6 rounded border border-cyan-300/70 bg-[#040912]/85 flex items-center justify-center text-xs font-mono-num font-black text-cyan-200">
                    {sideMarker}
                  </div>
                )}
                <div className="pointer-events-none absolute bottom-2.5 left-3 z-10 text-xs font-mono-num font-bold text-cyan-100 bg-[#040912]/70 px-2 py-0.5 rounded">
                  {effectiveProjection} · {zoomPct}%
                </div>
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-25">
                  <div className="w-6 h-px bg-cyan-300" />
                  <div className="h-6 w-px bg-cyan-300 absolute" />
                </div>
              </>
            )}
          </div>

          {/* Quick View Toolbar Under Image */}
          <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.max(100, z - 20))}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                aria-label={isAr ? 'تصغير' : 'Zoom Out'}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono-num text-cyan-300 px-1.5 min-w-[46px] text-center">
                {zoomPct}%
              </span>
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.min(220, z + 20))}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                aria-label={isAr ? 'تكبير' : 'Zoom In'}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRotationDeg((d) => (d + 90) % 360)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>{isAr ? 'تدوير' : 'Rotate'}</span>
              </button>
              <button
                type="button"
                onClick={() => setFlippedX((f) => !f)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg cursor-pointer ${
                  flippedX
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'انعكاس' : 'Flip'}</span>
              </button>
              <button
                type="button"
                onClick={() => setInverted((v) => !v)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg cursor-pointer ${
                  inverted
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                <Contrast className="w-3.5 h-3.5" />
                <span>{isAr ? 'عكس' : 'Invert'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT/BOTTOM: Organized View Controls, Mask Controls, and Approval */}
        <div className="hud-radiograph-controls min-[600px]:col-span-5 space-y-2.5 sm:space-y-3">
          {/* Card 1: View Controls */}
          <section className="rounded-xl border border-slate-800 bg-[#0D1624] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <SlidersHorizontal className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>{isAr ? 'التحكم بالعرض (View)' : 'View Controls'}</span>
              </div>
              <button
                type="button"
                onClick={handleResetViewAndMask}
                className="text-[11px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                {isAr ? 'إعادة ضبط' : 'Reset'}
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="img-brightness" className="text-slate-300">
                  {isAr ? 'السطوع (Brightness)' : 'Brightness'}
                </label>
                <span className="font-mono-num text-cyan-300 font-semibold">
                  {brightnessPct}%
                </span>
              </div>
              <input
                id="img-brightness"
                type="range"
                min={55}
                max={165}
                value={brightnessPct}
                onChange={(e) => setBrightnessPct(Number(e.target.value))}
                className="w-full radiology-slider"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="img-contrast" className="text-slate-300">
                  {isAr ? 'التباين (Contrast)' : 'Contrast'}
                </label>
                <span className="font-mono-num text-cyan-300 font-semibold">
                  {contrastPct}%
                </span>
              </div>
              <input
                id="img-contrast"
                type="range"
                min={65}
                max={185}
                value={contrastPct}
                onChange={(e) => setContrastPct(Number(e.target.value))}
                className="w-full radiology-slider"
              />
            </div>
          </section>

          {/* Card 2: Mask Controls */}
          <section className="rounded-xl border border-slate-800 bg-[#0D1624] p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-white pb-2 border-b border-slate-800/80">
              <Scan className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>{isAr ? 'التحكم بالقناع (Mask)' : 'Collimation Mask'}</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShutterMaskEnabled((v) => !v)}
                className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                  shutterMaskEnabled
                    ? 'bg-cyan-500/20 border-cyan-500/60 text-cyan-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'قناع التحديد' : 'Shutter Mask'}</span>
              </button>

              <button
                type="button"
                onClick={() => setOverlayMaskEnabled((v) => !v)}
                className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                  overlayMaskEnabled
                    ? 'bg-cyan-500/20 border-cyan-500/60 text-cyan-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {overlayMaskEnabled ? (
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{isAr ? 'بيانات القناع' : 'DICOM Overlay'}</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="mask-aperture" className="text-slate-300">
                  {isAr ? 'فتحة قناع الحقل (Mask Aperture)' : 'Mask Aperture'}
                </label>
                <span className="font-mono-num text-cyan-300 font-semibold">
                  {shutterMaskEnabled
                    ? `${maskAperturePct}%`
                    : isAr
                      ? 'مفتوح'
                      : 'Open'}
                </span>
              </div>
              <input
                id="mask-aperture"
                type="range"
                min={50}
                max={100}
                disabled={!shutterMaskEnabled}
                value={maskAperturePct}
                onChange={(e) => setMaskAperturePct(Number(e.target.value))}
                className="w-full radiology-slider disabled:opacity-40"
              />
            </div>
          </section>

          {/* Card 3: Diagnostic Evaluation & Action */}
          <section
            className={`rounded-xl border p-4 space-y-3 ${
              evaluation.success
                ? 'bg-emerald-950/35 border-emerald-700/60'
                : 'bg-amber-950/35 border-amber-700/60'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {evaluation.success ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h4
                    className={`text-sm font-bold ${
                      evaluation.success ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {evalText.title}
                  </h4>
                  {evaluation.filmConsumed > 0 && (
                    <span className="text-[11px] font-mono-num text-slate-400 shrink-0">
                      {isAr ? '-1 فيلم' : '-1 Film'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {evalText.feedback}
                </p>
                {evaluation.success && (
                  <p className="pt-1.5 text-xs text-emerald-200 border-t border-emerald-800/50">
                    <span className="font-bold text-emerald-400">
                      {isAr
                        ? `التشخيص (${formatRegionWithSide(requestedExam.region, patient.requestedSide, 'ar', true)}): `
                        : `Finding (${formatRegionWithSide(requestedExam.region, patient.requestedSide, 'en', true)}): `}
                    </span>
                    {patient.findingAr}
                  </p>
                )}
              </div>
            </div>

            {evaluation.success ? (
              <button
                type="button"
                onClick={onApproveAndCollect}
                className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <span>
                  {isAr ? 'اعتماد الصورة واستلام' : 'Approve & Collect'}
                </span>
                <span className="font-mono-num">
                  ${evaluation.totalEarned}
                </span>
              </button>
            ) : outOfFilms ? (
              <button
                type="button"
                onClick={onGoToShop}
                className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer transition-colors"
              >
                {isAr
                  ? `نفدت الأفلام — اذهب للمتجر لشراء كرتون ($${FILM_CARTON_COST})`
                  : `Out of Films — Go to Shop ($${FILM_CARTON_COST})`}
              </button>
            ) : (
              <button
                type="button"
                onClick={onRetake}
                className="w-full py-3 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>
                  {isAr
                    ? 'تعديل الإعدادات وإعادة التصوير'
                    : 'Adjust Settings & Retake'}
                </span>
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
