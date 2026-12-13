import React, {useRef} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Crosshair,
  Droplets,
  Hand,
  Minus,
  Move,
  Play,
  Plus,
  Radio,
  ShieldCheck,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import type {
  ExamProtocol,
  UltrasoundBodyPos,
  UltrasoundHandTool,
  UltrasoundProbeType,
  UltrasoundTargetRegion,
} from '../types/radiology';
import {
  GEL_BOTTLE_COST,
  GEL_BOTTLE_USES,
  ULTRASOUND_TARGET_SPOTS,
  getUltrasoundProbeMetrics,
  isPediatricPatientAge,
} from '../data/radiologyData';
import {useLanguage} from '../i18n/translations';
import {useStageScroll} from '../hooks/useStageScroll';

export interface UltrasoundConsolePanelProps {
  selectedTarget: UltrasoundTargetRegion;
  onSelectTarget: (target: UltrasoundTargetRegion) => void;
  probeType: UltrasoundProbeType;
  onSelectProbe: (probe: UltrasoundProbeType) => void;
  handTool: UltrasoundHandTool;
  onPickUpGel: () => void;
  onApplyGel: () => void;
  onPickUpProbe: () => void;
  onPlaceProbe: (initialPos?: UltrasoundBodyPos) => void;
  onMoveProbe: (pos: UltrasoundBodyPos) => void;
  gelApplied: boolean;
  gelUsesRemaining: number;
  probePlaced: boolean;
  probePos: UltrasoundBodyPos;
  onOpenShop: () => void;
  frequencyMhz: number;
  onChangeFrequency: (val: number) => void;
  depthCm: number;
  onChangeDepth: (val: number) => void;
  patientAge?: number;
  requestedExam: ExamProtocol;
  hasProtocolAssist: boolean;
  onAutoCalibrate: () => void;
  onScan: () => void;
  isScanning: boolean;
  caseApproved: boolean;
  joystickPreset?: string;
  onClose: () => void;
}

const PAD_X_SCALE = 36;
const PAD_Y_SCALE = 40;

function toPadPercent(pos: UltrasoundBodyPos): {left: number; top: number} {
  return {
    left: 50 + pos.x * PAD_X_SCALE,
    top: 50 - pos.y * PAD_Y_SCALE,
  };
}

export const UltrasoundConsolePanel: React.FC<UltrasoundConsolePanelProps> = ({
  selectedTarget,
  onSelectTarget,
  probeType,
  onSelectProbe,
  handTool,
  onPickUpGel,
  onApplyGel,
  onPickUpProbe,
  onPlaceProbe,
  onMoveProbe,
  gelApplied,
  gelUsesRemaining,
  probePlaced,
  probePos,
  onOpenShop,
  frequencyMhz,
  onChangeFrequency,
  depthCm,
  onChangeDepth,
  patientAge,
  requestedExam,
  hasProtocolAssist,
  onAutoCalibrate,
  onScan,
  isScanning,
  caseApproved,
  joystickPreset,
  onClose,
}) => {
  const {lang} = useLanguage();
  const isAr = lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const {scrollRef, scrollHandlers} = useStageScroll<HTMLDivElement>(true);
  const padRef = useRef<HTMLDivElement | null>(null);
  const draggingPadRef = useRef<boolean>(false);

  const clampFreq = (v: number) =>
    Math.max(2.0, Math.min(7.0, Math.round(v * 2) / 2));
  const clampDepth = (v: number) => Math.max(8, Math.min(24, Math.round(v)));

  const isPediatric = isPediatricPatientAge(patientAge);
  const isCorrectTarget =
    requestedExam.modality === 'ULTRASOUND' &&
    requestedExam.region === selectedTarget;

  const guidedRegion: UltrasoundTargetRegion =
    requestedExam.modality === 'ULTRASOUND'
      ? (requestedExam.region as UltrasoundTargetRegion)
      : selectedTarget;
  const targetSpot = ULTRASOUND_TARGET_SPOTS[guidedRegion];
  const probeMetrics = getUltrasoundProbeMetrics(probePos, guidedRegion);
  const probeAligned = probePlaced && probeMetrics.aligned;

  const targetPadPt = toPadPercent(targetSpot);
  const probePadPt = toPadPercent(probePos);

  const nudgeProbe = (dx: number, dy: number) => {
    if (!gelApplied) return;
    if (!probePlaced && handTool !== 'PROBE') {
      onPickUpProbe();
    }
    const nextPos: UltrasoundBodyPos = {
      x:
        Math.round(
          Math.max(-0.92, Math.min(0.92, probePos.x + dx)) * 100
        ) / 100,
      y:
        Math.round(
          Math.max(-0.92, Math.min(0.92, probePos.y + dy)) * 100
        ) / 100,
    };
    if (!probePlaced) {
      onPlaceProbe(nextPos);
    } else {
      onMoveProbe(nextPos);
    }
  };

  const updateProbeFromClientPoint = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const pctX = ((clientX - rect.left) / rect.width) * 100;
    const pctY = ((clientY - rect.top) / rect.height) * 100;
    const nx = Math.max(-0.92, Math.min(0.92, (pctX - 50) / PAD_X_SCALE));
    const ny = Math.max(-0.92, Math.min(0.92, (50 - pctY) / PAD_Y_SCALE));
    const nextPos: UltrasoundBodyPos = {
      x: Math.round(nx * 100) / 100,
      y: Math.round(ny * 100) / 100,
    };
    if (!probePlaced) {
      onPlaceProbe(nextPos);
    } else {
      onMoveProbe(nextPos);
    }
  };

  const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!gelApplied) return;
    if (!probePlaced && handTool !== 'PROBE') {
      onPickUpProbe();
    }
    draggingPadRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }
    updateProbeFromClientPoint(e.clientX, e.clientY);
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingPadRef.current) return;
    e.stopPropagation();
    updateProbeFromClientPoint(e.clientX, e.clientY);
  };

  const handlePadPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingPadRef.current) return;
    e.stopPropagation();
    draggingPadRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const probes: {
    id: UltrasoundProbeType;
    ar: string;
    en: string;
    subAr: string;
    subEn: string;
  }[] = [
    {
      id: 'CONVEX',
      ar: 'محدب',
      en: 'Convex',
      subAr: 'بطن / كلى / حمل',
      subEn: 'Abdomen / OB',
    },
    {
      id: 'LINEAR',
      ar: 'خطي',
      en: 'Linear',
      subAr: 'سطحي / درقية',
      subEn: 'Thyroid / Shallow',
    },
    {
      id: 'PHASED',
      ar: 'قلبي',
      en: 'Phased',
      subAr: 'إيكو القلب',
      subEn: 'Cardiac Echo',
    },
  ];

  const avoidBottomRight = joystickPreset === 'bottom-right';

  return (
    <div
      ref={scrollRef}
      {...scrollHandlers}
      dir={dir}
      className={`hud-us-console stage-scroll-area pointer-events-auto fixed bottom-16 sm:bottom-20 start-2 sm:start-4 z-30 w-[calc(100vw-1rem)] max-w-[355px] max-h-[calc(var(--stage-h,100vh)-8.5rem)] overflow-y-auto rounded-2xl border border-teal-400/35 bg-slate-950/95 text-slate-100 shadow-[0_20px_50px_rgba(2,6,23,0.82)] ${
        avoidBottomRight ? 'hud-us-console-avoid-bottom' : ''
      }`}
    >
      {/* Header */}
      <div className="hud-us-header flex items-center justify-between gap-2 border-b border-teal-500/20 bg-gradient-to-r from-teal-950/85 via-slate-900/90 to-slate-950/90 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="hud-us-header-icon flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-teal-400/40 bg-teal-500/15 text-teal-300">
            <Waves className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-[11.5px] sm:text-xs font-bold tracking-wide text-teal-100">
                {isAr ? 'لوحة فحص السونار' : 'Ultrasound Console'}
              </h3>
              <span className="font-mono-num text-[10px] font-bold text-emerald-300 shrink-0 tabular-nums">
                ${requestedExam.baseFee}
              </span>
            </div>
            <p className="hud-us-sub truncate text-[9.5px] sm:text-[10px] text-teal-300/80">
              {isPediatric
                ? isAr
                  ? `بروتوكول أطفال (${patientAge}س) · تردد أعلى وعمق أقل`
                  : `Pediatric (${patientAge}y) · Higher MHz, Shallower Depth`
                : isAr
                  ? '1. الجل · 2. البروب · 3. الإعدادات'
                  : '1. Gel · 2. Probe · 3. Settings'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-900/80 text-slate-400 transition hover:border-slate-500 hover:text-white cursor-pointer"
          aria-label={isAr ? 'إغلاق لوحة السونار' : 'Close ultrasound console'}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="hud-us-body space-y-2 p-2.5 sm:p-3">
        {/* STEP 1: Hold Gel Bottle & Apply on Guided Body Area */}
        <div
          className={`hud-us-step space-y-1.5 rounded-xl border p-2 sm:p-2.5 transition ${
            gelApplied
              ? 'border-emerald-500/40 bg-emerald-950/20'
              : 'border-sky-400/45 bg-slate-900/85'
          }`}
        >
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 font-bold text-slate-100">
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-extrabold ${
                  gelApplied
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-sky-400 text-slate-950'
                }`}
              >
                1
              </span>
              {isAr ? 'مسك علبة الجل ووضعه على المريض' : '1. Hold & Apply Gel'}
            </span>
            <span
              className={`font-mono-num text-[10px] font-bold ${
                gelUsesRemaining <= 0
                  ? 'text-rose-400'
                  : gelUsesRemaining <= 2
                    ? 'text-amber-300'
                    : 'text-sky-300'
              }`}
            >
              {isAr
                ? `المتبقي: ${gelUsesRemaining} مرضى`
                : `Stock: ${gelUsesRemaining}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/75 px-2.5 py-1.5 text-[10.5px]">
            <Crosshair className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span className="text-slate-400">
              {isAr ? 'مكان وضع الجل:' : 'Gel spot:'}
            </span>
            <span className="font-bold text-sky-200 truncate">
              {isAr ? targetSpot.zoneAr : targetSpot.zoneEn}
            </span>
          </div>

          {!gelApplied && gelUsesRemaining <= 0 ? (
            <button
              type="button"
              onClick={onOpenShop}
              className="flex w-full items-center justify-between rounded-xl border border-amber-400/70 bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/30 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Droplets className="h-4 w-4 text-amber-300 shrink-0" />
                {isAr
                  ? `نفد الجل — شراء علبة ($${GEL_BOTTLE_COST} / ${GEL_BOTTLE_USES} مرضى)`
                  : `Out of Gel — Buy Bottle ($${GEL_BOTTLE_COST} / ${GEL_BOTTLE_USES} pts)`}
              </span>
              <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold text-slate-950">
                {isAr ? 'المتجر' : 'SHOP'}
              </span>
            </button>
          ) : gelApplied ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 text-[11.5px] font-bold text-emerald-200">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                {isAr
                  ? 'تم وضع الجل على مكان الفحص'
                  : 'Acoustic Gel Applied on Target'}
              </span>
              <span className="font-mono-num text-[10px] text-emerald-300">
                OK
              </span>
            </div>
          ) : handTool === 'GEL_BOTTLE' ? (
            <div className="space-y-1">
              <button
                type="button"
                onClick={onApplyGel}
                className="flex w-full items-center justify-between rounded-xl border border-sky-400 bg-sky-500/25 px-3 py-2 text-xs font-extrabold text-white transition hover:bg-sky-500/35 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Droplets className="h-4 w-4 text-sky-300 shrink-0" />
                  {isAr
                    ? 'وضع الجل على المكان المضيء (-1)'
                    : 'Apply Gel on Highlighted Area (-1)'}
                </span>
                <span className="rounded bg-sky-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                  {isAr ? 'سكب' : 'APPLY'}
                </span>
              </button>
              <p className="text-[10px] text-sky-300/80">
                {isAr
                  ? 'علبة الجل بيدك الآن — اضغط الزر أو انقر مباشرة على الدائرة الزرقاء فوق جسم المريض.'
                  : 'Gel bottle is in your hand — press button or tap the glowing blue ring on the patient.'}
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={onPickUpGel}
              className="flex w-full items-center justify-between rounded-xl border border-sky-400/60 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-100 transition hover:bg-sky-500/25 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Hand className="h-4 w-4 text-sky-300 shrink-0" />
                {isAr
                  ? 'أمسك علبة الجل بيدك أولاً'
                  : 'Pick Up Gel Bottle in Hand'}
              </span>
              <span className="rounded bg-slate-950/70 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                {isAr ? 'مسك' : 'HOLD'}
              </span>
            </button>
          )}
        </div>

        {/* STEP 2: Take Probe in Hand, Place on Belly & Move to Target Spot */}
        <div
          className={`hud-us-step space-y-1.5 rounded-xl border p-2 sm:p-2.5 transition ${
            probeAligned
              ? 'border-emerald-500/40 bg-emerald-950/20'
              : gelApplied
                ? 'border-amber-400/45 bg-slate-900/85'
                : 'border-slate-800 bg-slate-900/55 opacity-85'
          }`}
        >
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 font-bold text-slate-100">
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-extrabold ${
                  probeAligned
                    ? 'bg-emerald-400 text-slate-950'
                    : gelApplied
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-700 text-slate-300'
                }`}
              >
                2
              </span>
              {isAr
                ? 'أخذ البروب وتحريكه للمكان المناسب'
                : '2. Hold Probe & Move to Target'}
            </span>
            {probePlaced && (
              <span
                className={`text-[10px] font-bold ${
                  probeAligned ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {probeAligned
                  ? isAr
                    ? 'متطابق ✓'
                    : 'Aligned ✓'
                  : isAr
                    ? 'حرّك للدائرة'
                    : 'Move to ring'}
              </span>
            )}
          </div>

          {/* Step 2 Action Buttons */}
          {!probePlaced && (
            <div className="grid grid-cols-1 gap-1.5">
              {handTool !== 'PROBE' ? (
                <button
                  type="button"
                  disabled={!gelApplied}
                  onClick={onPickUpProbe}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    gelApplied
                      ? 'border-teal-400/65 bg-teal-500/15 text-teal-100 hover:bg-teal-500/25 cursor-pointer'
                      : 'border-slate-800 bg-slate-950/60 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Radio className="h-4 w-4 shrink-0" />
                    {isAr ? 'أخذ البروب بيدك' : 'Pick Up Probe in Hand'}
                  </span>
                  <span className="rounded bg-slate-950/70 px-1.5 py-0.5 text-[10px]">
                    {isAr ? 'أخذ' : 'TAKE'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onPlaceProbe()}
                  className="flex w-full items-center justify-between rounded-xl border border-amber-400 bg-amber-500/20 px-3 py-2 text-xs font-extrabold text-amber-100 transition hover:bg-amber-500/30 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Move className="h-4 w-4 text-amber-300 shrink-0" />
                    {isAr
                      ? 'وضع البروب على جسم المريض'
                      : 'Place Probe on Patient Belly'}
                  </span>
                  <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                    {isAr ? 'وضع' : 'PLACE'}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Interactive Belly / Torso Touch-and-Drag Probe Positioning Pad */}
          {(probePlaced || handTool === 'PROBE') && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>
                  {isAr
                    ? 'وجّه البروب بيدك فوق المريض 3D أو اسحب بدقة هنا:'
                    : 'Guide probe by hand on 3D patient or drag accurately here:'}
                </span>
              </div>
              <div
                ref={padRef}
                onPointerDown={handlePadPointerDown}
                onPointerMove={handlePadPointerMove}
                onPointerUp={handlePadPointerUp}
                onPointerCancel={handlePadPointerUp}
                className="hud-us-pad relative mx-auto h-36 sm:h-40 w-full select-none touch-none overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 cursor-crosshair"
              >
                {/* Clinical Torso Silhouette SVG */}
                <svg
                  viewBox="0 0 200 160"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  {/* Subtle grid */}
                  <g stroke="rgba(148,163,184,0.12)" strokeWidth="0.8">
                    <line x1="100" y1="0" x2="100" y2="160" strokeDasharray="3 3" />
                    <line x1="0" y1="80" x2="200" y2="80" strokeDasharray="3 3" />
                  </g>
                  {/* Neck */}
                  <rect
                    x="86"
                    y="6"
                    width="28"
                    height="22"
                    rx="10"
                    fill="rgba(226,184,155,0.22)"
                    stroke="rgba(148,163,184,0.35)"
                    strokeWidth="1.2"
                  />
                  {/* Shoulders & Torso */}
                  <path
                    d="M 48 34 Q 100 22 152 34 L 158 76 Q 154 114 148 148 Q 100 156 52 148 Q 46 114 42 76 Z"
                    fill="rgba(226,184,155,0.18)"
                    stroke="rgba(148,163,184,0.42)"
                    strokeWidth="1.4"
                  />
                  {/* Subtle ribcage arch & navel reference */}
                  <path
                    d="M 62 76 Q 100 58 138 76"
                    fill="none"
                    stroke="rgba(148,163,184,0.22)"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                  <circle cx="100" cy="102" r="2.2" fill="rgba(148,163,184,0.38)" />
                </svg>

                {/* Gel layer on target spot */}
                {gelApplied && (
                  <div
                    style={{
                      left: `${targetPadPt.left}%`,
                      top: `${targetPadPt.top}%`,
                    }}
                    className="pointer-events-none absolute h-8 w-8 sm:h-9 sm:w-9 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400/25 blur-[2px]"
                  />
                )}

                {/* Guided Precision Target Spot Circle (matches 0.14 tolerance) */}
                <div
                  style={{
                    left: `${targetPadPt.left}%`,
                    top: `${targetPadPt.top}%`,
                  }}
                  className={`pointer-events-none absolute flex h-6 w-6 sm:h-7 sm:w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-dashed transition-colors ${
                    probeAligned
                      ? 'border-emerald-400 bg-emerald-500/25'
                      : 'border-amber-400 bg-amber-400/15'
                  }`}
                >
                  <div
                    className={`h-1.5 w-1.5 rounded-full ${
                      probeAligned ? 'bg-emerald-300' : 'bg-amber-300'
                    }`}
                  />
                </div>

                {/* Draggable Hand-Held Probe Crosshair Marker */}
                {probePlaced && (
                  <div
                    style={{
                      left: `${probePadPt.left}%`,
                      top: `${probePadPt.top}%`,
                    }}
                    className={`pointer-events-none absolute flex h-6 w-6 sm:h-7 sm:w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 shadow-lg transition-colors ${
                      probeAligned
                        ? 'border-white bg-emerald-500/90 text-slate-950'
                        : probeMetrics.accuracyPct >= 60
                          ? 'border-teal-100 bg-teal-500/90 text-slate-950'
                          : 'border-amber-200 bg-amber-500/90 text-slate-950'
                    }`}
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                  </div>
                )}

                {/* Corner anatomical orientation hints */}
                <span className="pointer-events-none absolute top-1.5 start-2 text-[9px] font-bold text-slate-500">
                  {isAr ? 'العنق / الصدر' : 'Neck / Chest'}
                </span>
                <span className="pointer-events-none absolute bottom-1.5 start-2 text-[9px] font-bold text-slate-500">
                  {isAr ? 'أسفل البطن' : 'Lower Belly'}
                </span>
              </div>

              {/* Precision Alignment Meter + Micro-Adjust Hand Nudge Controls */}
              <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/80 p-2">
                <div className="flex items-center justify-between text-[10.5px] font-bold">
                  <span
                    className={
                      probeAligned
                        ? 'text-emerald-300'
                        : probeMetrics.accuracyPct >= 60
                          ? 'text-teal-300'
                          : 'text-amber-300'
                    }
                  >
                    {probePlaced
                      ? isAr
                        ? `دقة التمركز: ${probeMetrics.accuracyPct}% ${probeAligned ? '✓' : '(المطلوب 85%+)'}`
                        : `Precision: ${probeMetrics.accuracyPct}% ${probeAligned ? '✓' : '(Need 85%+)'}`
                      : isAr
                        ? `المطلوب: ${targetSpot.zoneAr}`
                        : `Target: ${targetSpot.zoneEn}`}
                  </span>
                  {probePlaced && !probeAligned && (
                    <span className="text-[10px] text-amber-200 font-mono-num">
                      {probeMetrics.dy > 0.08 ? '↑ ' : probeMetrics.dy < -0.08 ? '↓ ' : ''}
                      {probeMetrics.dx > 0.08 ? '→' : probeMetrics.dx < -0.08 ? '←' : ''}
                    </span>
                  )}
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    style={{width: `${probePlaced ? probeMetrics.accuracyPct : 0}%`}}
                    className={`h-full transition-all duration-150 ${
                      probeAligned
                        ? 'bg-emerald-400'
                        : probeMetrics.accuracyPct >= 60
                          ? 'bg-teal-400'
                          : 'bg-amber-400'
                    }`}
                  />
                </div>
                <div className="flex items-center justify-between gap-1.5 pt-0.5">
                  <span className="truncate text-[10px] text-slate-400">
                    {probeAligned
                      ? isAr
                        ? `${targetSpot.zoneAr} متطابق تماماً ✓`
                        : `${targetSpot.zoneEn} Locked ✓`
                      : isAr
                        ? 'توجيه يدوي دقيق:'
                        : 'Fine Hand Nudge:'}
                  </span>
                  <div dir="ltr" className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => nudgeProbe(-0.03, 0)}
                      className="flex h-6 w-6 items-center justify-center rounded border border-slate-700 bg-slate-900 text-slate-200 hover:border-teal-400 hover:text-white cursor-pointer"
                      aria-label="Nudge left"
                    >
                      <ArrowLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => nudgeProbe(0, 0.03)}
                      className="flex h-6 w-6 items-center justify-center rounded border border-slate-700 bg-slate-900 text-slate-200 hover:border-teal-400 hover:text-white cursor-pointer"
                      aria-label="Nudge up"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => nudgeProbe(0, -0.03)}
                      className="flex h-6 w-6 items-center justify-center rounded border border-slate-700 bg-slate-900 text-slate-200 hover:border-teal-400 hover:text-white cursor-pointer"
                      aria-label="Nudge down"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => nudgeProbe(0.03, 0)}
                      className="flex h-6 w-6 items-center justify-center rounded border border-slate-700 bg-slate-900 text-slate-200 hover:border-teal-400 hover:text-white cursor-pointer"
                      aria-label="Nudge right"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* STEP 3: Simplified Remaining Ultrasound Settings */}
        <div className="hud-us-step space-y-2 rounded-xl border border-slate-800/90 bg-slate-900/75 p-2 sm:p-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-teal-400 text-[10px] font-extrabold text-slate-950">
                3
              </span>
              {isAr ? 'الإعدادات المتبقية (مبسّطة)' : '3. Simplified Settings'}
            </span>
            {hasProtocolAssist && (
              <button
                type="button"
                onClick={onAutoCalibrate}
                className="flex items-center gap-1 rounded-lg border border-teal-400/40 bg-teal-500/15 px-2 py-0.5 text-[10px] font-bold text-teal-200 transition hover:bg-teal-500/25 cursor-pointer"
              >
                <Sparkles className="h-3 w-3 shrink-0" />
                {isAr ? 'ضبط تلقائي' : 'Auto-Tune'}
              </button>
            )}
          </div>

          {/* Exam Selector (6 exams) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="text-slate-400">
                {isAr ? 'نوع الفحص المطلوب' : 'Ultrasound Exam'}
              </span>
              {requestedExam.modality === 'ULTRASOUND' && (
                <span
                  className={`text-[10px] font-semibold ${
                    isCorrectTarget ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {isCorrectTarget
                    ? isAr
                      ? 'مطابق للطلب ✓'
                      : 'Matches Order ✓'
                    : isAr
                      ? 'راجع الطلب'
                      : 'Check Order'}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  {id: 'kidney', ar: 'فحص الكلى', en: 'Renal US', probe: 'محدب'},
                  {
                    id: 'pregnancy_abdomen',
                    ar: 'البطن للحوامل',
                    en: 'Obstetric US',
                    probe: 'محدب',
                  },
                  {
                    id: 'liver_gallbladder',
                    ar: 'الكبد والمرارة',
                    en: 'Liver & GB',
                    probe: 'محدب',
                  },
                  {
                    id: 'thyroid',
                    ar: 'الغدة الدرقية',
                    en: 'Thyroid US',
                    probe: 'خطي',
                  },
                  {
                    id: 'cardiac_echo',
                    ar: 'إيكو القلب',
                    en: 'Cardiac Echo',
                    probe: 'قلبي',
                  },
                  {
                    id: 'pelvis_bladder',
                    ar: 'الحوض والمثانة',
                    en: 'Pelvis & Bladder',
                    probe: 'محدب',
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTarget(item.id)}
                  className={`flex items-center justify-between rounded-lg border px-2 py-1.5 text-start transition cursor-pointer ${
                    selectedTarget === item.id
                      ? 'border-teal-400 bg-teal-500/20 text-white'
                      : 'border-slate-800 bg-slate-950/75 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="truncate text-[11px] font-bold">
                    {isAr ? item.ar : item.en}
                  </span>
                  <span className="ms-1 shrink-0 text-[9px] text-slate-400">
                    {item.probe}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Transducer Probe Type */}
          <div className="space-y-1">
            <span className="block text-[10.5px] text-slate-400">
              {isAr ? 'نوع البروب (المسبار)' : 'Transducer Probe'}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {probes.map((p) => {
                const active = probeType === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectProbe(p.id)}
                    className={`rounded-lg border px-1.5 py-1.5 text-center transition cursor-pointer ${
                      active
                        ? 'border-teal-400 bg-teal-500/25 text-white'
                        : 'border-slate-800 bg-slate-950/80 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-[11px] font-bold leading-tight">
                      {isAr ? p.ar : p.en}
                    </div>
                    <div className="text-[9px] text-slate-400 mt-0.5 truncate">
                      {isAr ? p.subAr : p.subEn}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Frequency (MHz) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">
                {isAr ? 'التردد (Frequency)' : 'Frequency'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeFrequency(clampFreq(frequencyMhz - 0.5))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-slate-700 bg-slate-950 text-slate-300 hover:border-teal-400 hover:text-white cursor-pointer"
                  aria-label="Decrease frequency"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-16 text-center font-mono-num text-xs font-bold text-teal-300 tabular-nums">
                  {frequencyMhz.toFixed(1)} MHz
                </span>
                <button
                  type="button"
                  onClick={() => onChangeFrequency(clampFreq(frequencyMhz + 0.5))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-slate-700 bg-slate-950 text-slate-300 hover:border-teal-400 hover:text-white cursor-pointer"
                  aria-label="Increase frequency"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
            <input
              type="range"
              min={2.0}
              max={7.0}
              step={0.5}
              value={frequencyMhz}
              onChange={(e) =>
                onChangeFrequency(clampFreq(parseFloat(e.target.value)))
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-teal-400"
            />
          </div>

          {/* Depth (cm) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">
                {isAr ? 'العمق (Depth)' : 'Depth'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeDepth(clampDepth(depthCm - 1))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-slate-700 bg-slate-950 text-slate-300 hover:border-teal-400 hover:text-white cursor-pointer"
                  aria-label="Decrease depth"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-16 text-center font-mono-num text-xs font-bold text-cyan-300 tabular-nums">
                  {depthCm} cm
                </span>
                <button
                  type="button"
                  onClick={() => onChangeDepth(clampDepth(depthCm + 1))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-slate-700 bg-slate-950 text-slate-300 hover:border-teal-400 hover:text-white cursor-pointer"
                  aria-label="Increase depth"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
            <input
              type="range"
              min={8}
              max={24}
              step={1}
              value={depthCm}
              onChange={(e) =>
                onChangeDepth(clampDepth(parseInt(e.target.value, 10)))
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
            />
          </div>
        </div>

        {/* Zero Radiation Note */}
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-950/35 px-2.5 py-1.5 text-[10px] text-emerald-200/90">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>
            {isAr
              ? 'فحص آمن تماماً بالموجات فوق الصوتية (آمن للحوامل · لا يستهلك أفلام أشعة).'
              : 'Safe ultrasound waves (pregnancy-safe · uses 0 X-Ray films).'}
          </span>
        </div>

        {/* Scan CTA */}
        <button
          type="button"
          disabled={isScanning || caseApproved}
          onClick={onScan}
          className={`hud-us-cta flex w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm font-extrabold tracking-wide transition cursor-pointer ${
            isScanning
              ? 'cursor-wait bg-teal-600/80 text-white'
              : caseApproved
                ? 'cursor-not-allowed bg-slate-800 text-slate-500'
                : 'bg-gradient-to-r from-teal-500 to-emerald-500 text-slate-950 shadow-[0_8px_24px_rgba(20,184,166,0.35)] hover:from-teal-400 hover:to-emerald-400 active:scale-[0.99]'
          }`}
        >
          <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-current shrink-0" />
          {isScanning
            ? isAr
              ? 'جارٍ المسح بالموجات فوق الصوتية...'
              : 'Scanning Sonogram...'
            : isAr
              ? 'بدء فحص السونار'
              : 'START ULTRASOUND SCAN'}
        </button>
      </div>
    </div>
  );
};
