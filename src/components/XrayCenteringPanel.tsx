import React, {useRef, useState} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Ruler,
  Sparkles,
} from 'lucide-react';
import type {
  BodyRegion,
  BodySide,
  ExamProtocol,
  JoystickConfig,
  PatientPosture,
  XrayCenterOffset,
  XraySidCm,
} from '../types/radiology';
import {
  XRAY_CENTER_MAX_OFFSET_M,
  getRecommendedSidCm,
  getXrayCenterMetrics,
} from '../data/radiologyData';
import {formatRegionWithSide, useLanguage} from '../i18n/translations';
import {getElementStageRect, toStagePoint} from '../utils/stageViewport';

interface XrayCenteringPanelProps {
  requestedExam: ExamProtocol;
  selectedRegion: BodyRegion;
  selectedSide: BodySide;
  selectedPosture: PatientPosture;
  centerOffset: XrayCenterOffset;
  onChangeCenter: (offset: XrayCenterOffset) => void;
  sidCm: XraySidCm;
  onChangeSid: (sid: XraySidCm) => void;
  hasLaserCollimator: boolean;
  hasProtocolAssist: boolean;
  onAutoCalibrate: () => void;
  locked?: boolean;
  joystickPreset?: JoystickConfig['preset'];
}

const clampOffset = (val: number): number =>
  Number(
    Math.max(
      -XRAY_CENTER_MAX_OFFSET_M,
      Math.min(XRAY_CENTER_MAX_OFFSET_M, val)
    ).toFixed(3)
  );

export const XrayCenteringPanel: React.FC<XrayCenteringPanelProps> = ({
  requestedExam,
  selectedRegion,
  selectedSide,
  selectedPosture,
  centerOffset,
  onChangeCenter,
  sidCm,
  onChangeSid,
  hasLaserCollimator,
  hasProtocolAssist,
  onAutoCalibrate,
  locked = false,
  joystickPreset = 'bottom-left',
}) => {
  const {lang} = useLanguage();
  const isAr = lang === 'ar';
  const [collapsed, setCollapsed] = useState(false);
  const padRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const metrics = getXrayCenterMetrics(centerOffset, hasLaserCollimator);
  const recommendedSid = getRecommendedSidCm(requestedExam, selectedPosture);
  const sidMatches = sidCm === recommendedSid;
  const isErect = selectedPosture.startsWith('ERECT_');

  const updateFromClientPos = (clientX: number, clientY: number) => {
    if (locked || !padRef.current) return;
    const rect = getElementStageRect(padRef.current);
    const pt = toStagePoint(clientX, clientY);
    const nx = ((pt.x - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = -(((pt.y - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    onChangeCenter({
      trans: clampOffset(nx * XRAY_CENTER_MAX_OFFSET_M),
      long: clampOffset(ny * XRAY_CENTER_MAX_OFFSET_M),
    });
  };

  const nudge = (dLong: number, dTrans: number) => {
    if (locked) return;
    onChangeCenter({
      long: clampOffset(centerOffset.long + dLong),
      trans: clampOffset(centerOffset.trans + dTrans),
    });
  };

  const cursorPctX =
    50 + (centerOffset.trans / XRAY_CENTER_MAX_OFFSET_M) * 44;
  const cursorPctY =
    50 - (centerOffset.long / XRAY_CENTER_MAX_OFFSET_M) * 44;
  const tolRadiusPct = (metrics.toleranceM / XRAY_CENTER_MAX_OFFSET_M) * 44;

  const sidePositionClass =
    joystickPreset === 'bottom-right'
      ? 'left-2.5 sm:left-5'
      : 'right-2.5 sm:right-5';

  return (
    <aside
      className={`pointer-events-auto fixed ${sidePositionClass} bottom-[58px] sm:bottom-24 z-20 w-[216px] sm:w-[258px] max-h-[calc(var(--stage-h,100vh)-140px)] overflow-y-auto rounded-2xl border border-slate-700/90 bg-[#08101C]/95 shadow-[0_18px_46px_rgba(0,0,0,0.8)] p-2.5 sm:p-3 space-y-2`}
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <div
            className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
              metrics.aligned && sidMatches
                ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/60 text-amber-300'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-bold text-white truncate">
              {isAr ? 'السنتر (CR) والمسافة' : 'CR Centering & SID'}
            </div>
            <div
              className={`text-[10px] font-mono-num font-bold truncate ${
                metrics.aligned ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {metrics.aligned
                ? isAr
                  ? `متمركز ${metrics.accuracyPct}% ✓`
                  : `Aligned ${metrics.accuracyPct}% ✓`
                : isAr
                  ? `منزاح ${metrics.distanceCm} سم (${metrics.accuracyPct}%)`
                  : `Off ${metrics.distanceCm} cm (${metrics.accuracyPct}%)`}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="p-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors shrink-0"
          aria-label={isAr ? 'طي أو فتح لوحة السنتر' : 'Toggle centering panel'}
        >
          {collapsed ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {!collapsed && (
        <>
          <div className="text-[10px] text-slate-300 bg-slate-900/80 border border-slate-800 rounded-lg px-2 py-1 truncate">
            {isAr ? 'نقطة السنتر: ' : 'Target: '}
            <span className="text-cyan-300 font-bold">
              {formatRegionWithSide(selectedRegion, selectedSide, lang, true)}
            </span>
          </div>

          {/* Interactive 2D Collimator Light Alignment Pad */}
          <div className="space-y-1.5">
            <div
              ref={padRef}
              dir="ltr"
              onPointerDown={(e) => {
                if (locked) return;
                draggingRef.current = true;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
                updateFromClientPos(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                updateFromClientPos(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                draggingRef.current = false;
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
              }}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
              className="relative w-full h-24 sm:h-28 rounded-xl border border-slate-700 bg-[#050B14] overflow-hidden touch-none select-none cursor-crosshair shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)]"
            >
              {/* Reference axes */}
              <div className="absolute inset-y-0 left-1/2 w-px bg-slate-700/70" />
              <div className="absolute inset-x-0 top-1/2 h-px bg-slate-700/70" />

              {/* Direction labels */}
              <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-mono-num text-slate-500">
                {isErect ? 'SUP ↑' : 'HEAD ↑'}
              </span>
              <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-mono-num text-slate-500">
                {isErect ? 'INF ↓' : 'FEET ↓'}
              </span>

              {/* Anatomical Target Center Tolerance Ring */}
              <div
                style={{
                  width: `${tolRadiusPct * 2}%`,
                  height: `${tolRadiusPct * 2}%`,
                }}
                className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-lg border border-dashed ${
                  metrics.aligned
                    ? 'border-emerald-400/80 bg-emerald-500/10'
                    : 'border-cyan-400/55 bg-cyan-500/5'
                }`}
              />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 flex items-center justify-center">
                <span className="absolute w-2.5 h-[1.5px] bg-cyan-300/80" />
                <span className="absolute h-2.5 w-[1.5px] bg-cyan-300/80" />
              </div>

              {/* Movable Collimator Field Box & Laser CR Crosshair */}
              <div
                style={{
                  left: `${cursorPctX}%`,
                  top: `${cursorPctY}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-md border-2 transition-colors ${
                  metrics.aligned
                    ? 'border-emerald-400 bg-emerald-400/15 shadow-[0_0_12px_rgba(16,185,129,0.45)]'
                    : 'border-amber-400 bg-amber-400/15 shadow-[0_0_12px_rgba(245,158,11,0.4)]'
                }`}
              >
                <span
                  className={`absolute left-1/2 top-1 bottom-1 w-[1.5px] -translate-x-1/2 ${
                    metrics.aligned ? 'bg-emerald-300' : 'bg-amber-300'
                  }`}
                />
                <span
                  className={`absolute top-1/2 left-1 right-1 h-[1.5px] -translate-y-1/2 ${
                    metrics.aligned ? 'bg-emerald-300' : 'bg-amber-300'
                  }`}
                />
              </div>
            </div>

            {/* Fine Nudge D-Pad Controls */}
            <div dir="ltr" className="grid grid-cols-4 gap-1">
              <button
                type="button"
                disabled={locked}
                onClick={() => nudge(0, -0.02)}
                className="py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 flex items-center justify-center cursor-pointer"
                aria-label="Nudge Left"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={locked}
                onClick={() => nudge(0.02, 0)}
                className="py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 flex items-center justify-center cursor-pointer"
                aria-label="Nudge Superior"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={locked}
                onClick={() => nudge(-0.02, 0)}
                className="py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 flex items-center justify-center cursor-pointer"
                aria-label="Nudge Inferior"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={locked}
                onClick={() => nudge(0, 0.02)}
                className="py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 flex items-center justify-center cursor-pointer"
                aria-label="Nudge Right"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* SID Selector (100 cm Standard vs 180 cm Long-SID Chest/Cervical) */}
          <div className="space-y-1 pt-0.5 border-t border-slate-800/90">
            <div className="flex items-center justify-between text-[10px]">
              <span className="flex items-center gap-1 text-slate-300 font-semibold">
                <Ruler className="w-3 h-3 text-cyan-400" />
                <span>{isAr ? 'مسافة الأنبوب (SID)' : 'Tube SID'}</span>
              </span>
              <span
                className={`font-mono-num font-bold ${
                  sidMatches ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {isAr
                  ? `الموصى: ${recommendedSid} cm`
                  : `Req: ${recommendedSid} cm`}
              </span>
            </div>

            <div dir="ltr" className="grid grid-cols-2 gap-1.5">
              {([100, 180] as const).map((val) => {
                const active = sidCm === val;
                const isRec = recommendedSid === val;
                return (
                  <button
                    key={val}
                    type="button"
                    disabled={locked}
                    onClick={() => onChangeSid(val)}
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-mono-num font-bold cursor-pointer transition-colors flex items-center justify-center gap-1 ${
                      active
                        ? isRec
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    <span>{val} cm</span>
                    {isRec && <span className="text-[9px] text-cyan-300">★</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {hasProtocolAssist && (
            <button
              type="button"
              disabled={locked}
              onClick={onAutoCalibrate}
              className="w-full py-1.5 px-2.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'ضبط السنتر و SID ذكياً' : 'Auto Center & SID'}</span>
            </button>
          )}
        </>
      )}
    </aside>
  );
};
