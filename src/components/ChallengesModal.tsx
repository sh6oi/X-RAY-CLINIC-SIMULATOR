import React from 'react';
import {
  CheckCircle2,
  Clock,
  Coins,
  Play,
  ShieldAlert,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {Challenge100State} from '../types/radiology';
import {useLanguage} from '../i18n/translations';
import {useStageScroll} from '../hooks/useStageScroll';

export const CHALLENGE_100_TARGET = 100;
export const CHALLENGE_100_REWARD = 1000;
export const CHALLENGE_100_DURATION_MS = 24 * 60 * 60 * 1000;

export function formatCountdownHMS(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface ChallengesModalProps {
  isOpen: boolean;
  onClose: () => void;
  challenge: Challenge100State;
  nowMs: number;
  onStartChallenge: () => void;
}

export const ChallengesModal: React.FC<ChallengesModalProps> = ({
  isOpen,
  onClose,
  challenge,
  nowMs,
  onStartChallenge,
}) => {
  const {lang} = useLanguage();
  const isAr = lang === 'ar';
  const {scrollRef, scrollHandlers} = useStageScroll<HTMLDivElement>(isOpen);

  if (!isOpen) return null;

  const remainingMs =
    challenge.status === 'ACTIVE' && challenge.expiresAt
      ? Math.max(0, challenge.expiresAt - nowMs)
      : CHALLENGE_100_DURATION_MS;
  const completedCount = Math.min(
    CHALLENGE_100_TARGET,
    Math.max(0, challenge.patientsCompleted)
  );
  const remainingPatients = Math.max(0, CHALLENGE_100_TARGET - completedCount);
  const progressPct = Math.round((completedCount / CHALLENGE_100_TARGET) * 100);

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        ref={scrollRef}
        {...scrollHandlers}
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? 'rtl' : 'ltr'}
        className="hud-modal-scroll stage-scroll-area w-full max-w-lg max-h-[calc(var(--stage-h,100vh)*0.92)] overflow-y-auto rounded-2xl border border-amber-500/50 bg-[#0A1320] text-slate-100 shadow-2xl p-4 sm:p-5 space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/45 flex items-center justify-center">
              <Trophy className="w-5 h-5 text-amber-300 shrink-0" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-display font-bold text-white">
                {isAr ? 'التحديات' : 'Challenges'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isAr
                  ? 'تحدي خاص لمرة واحدة بمكافأة نقدية فورية'
                  : 'One-time special challenge with instant cash reward'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Challenge Body by Status */}
        {challenge.status === 'EXPIRED' ? (
          <div className="rounded-xl border border-slate-800 bg-[#0E1929] p-6 text-center space-y-2.5">
            <div className="mx-auto w-11 h-11 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-center">
              <Clock className="w-5 h-5 text-slate-400" />
            </div>
            <h3 className="text-sm font-bold text-slate-200">
              {isAr
                ? 'لا توجد تحديات متاحة حالياً'
                : 'No Challenges Available'}
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto">
              {isAr
                ? 'انتهى وقت التحدي ولم يعد متاحاً. هذا التحدي كان صالحاً لمرة واحدة فقط.'
                : 'The one-time challenge has expired and is no longer available.'}
            </p>
          </div>
        ) : challenge.status === 'COMPLETED' ? (
          <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/25 p-5 space-y-3 text-center">
            <div className="mx-auto w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-300" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-emerald-200">
                {isAr
                  ? 'تم إنجاز تحدي الـ 100 مريض بنجاح!'
                  : '100-Patient Challenge Completed!'}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {isAr
                  ? `أكملت ${CHALLENGE_100_TARGET} مريضاً ضمن مهلة الـ 24 ساعة وحصلت على مكافأة $${CHALLENGE_100_REWARD.toLocaleString('en-US')} داخل اللعبة.`
                  : `You completed ${CHALLENGE_100_TARGET} patients within 24 hours and earned $${CHALLENGE_100_REWARD.toLocaleString('en-US')}.`}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-500/35 bg-slate-950/60 px-3 py-2 flex items-center justify-between text-xs">
              <span className="text-slate-300">
                {isAr ? 'المكافأة المستلمة' : 'Reward Claimed'}
              </span>
              <span className="font-mono-num font-extrabold text-emerald-400">
                +${CHALLENGE_100_REWARD.toLocaleString('en-US')}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {isAr
                ? 'هذا التحدي صالح لمرة واحدة فقط ولا يمكن إعادة تشغيله.'
                : 'This was a one-time challenge and cannot be replayed.'}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-amber-500/40 bg-[#0E1929] p-4 space-y-4">
            {/* Title & Reward Row */}
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-bold text-white">
                  {isAr
                    ? 'إكمال 100 مريض خلال 24 ساعة'
                    : 'Complete 100 Patients in 24 Hours'}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isAr
                    ? 'افحص وأكمل 100 مريض قبل انتهاء العداد التنازلي لتحصل فوراً على مكافأة $1,000.'
                    : 'Complete 100 patient exams before the 24-hour countdown ends to earn $1,000 instantly.'}
                </p>
              </div>
              <div className="shrink-0 rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-3 py-2 text-center">
                <div className="flex items-center justify-center gap-1 text-emerald-300 font-mono-num font-extrabold text-base">
                  <Coins className="w-4 h-4 shrink-0" />
                  <span>${CHALLENGE_100_REWARD.toLocaleString('en-US')}</span>
                </div>
                <div className="text-[10px] text-emerald-200/80 font-semibold">
                  {isAr ? 'المكافأة' : 'Reward'}
                </div>
              </div>
            </div>

            {challenge.status === 'ACTIVE' ? (
              <div className="space-y-3">
                {/* Countdown Timer */}
                <div className="rounded-xl border border-amber-400/45 bg-amber-950/30 p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-amber-200 text-xs font-bold">
                    <Clock className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>{isAr ? 'الوقت المتبقي' : 'Time Remaining'}</span>
                  </div>
                  <span
                    dir="ltr"
                    className="font-mono-num text-lg sm:text-xl font-black tracking-wider text-amber-300 tabular-nums"
                  >
                    {formatCountdownHMS(remainingMs)}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                      <Users className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      {isAr ? 'التقدم الحالي' : 'Progress'}
                    </span>
                    <span className="font-mono-num font-bold text-cyan-300">
                      {completedCount} / {CHALLENGE_100_TARGET} ({progressPct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      style={{width: `${progressPct}%`}}
                      className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                    />
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {isAr
                      ? `متبقي ${remainingPatients} مريض لإكمال التحدي والحصول على $1,000.`
                      : `${remainingPatients} patients remaining to claim $1,000.`}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Rules / One-time warning */}
                <div className="rounded-xl border border-slate-700/80 bg-slate-900/75 p-3 space-y-1.5 text-[11.5px] text-slate-300">
                  <div className="flex items-start gap-2">
                    <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      {isAr
                        ? 'عند الضغط على «بدء التحدي» يبدأ عداد تنازلي فوري لمدة 24 ساعة.'
                        : 'Pressing "Start Challenge" immediately begins a live 24-hour countdown.'}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                    <span>
                      {isAr
                        ? 'إذا انتهى الوقت قبل إكمال 100 مريض يختفي التحدي نهائياً. التحدي صالح لمرة واحدة فقط.'
                        : 'If the timer ends before reaching 100 patients, the challenge disappears permanently. One-time only.'}
                    </span>
                  </div>
                </div>

                {/* Start CTA */}
                <button
                  type="button"
                  onClick={onStartChallenge}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>{isAr ? 'بدء التحدي (24 ساعة)' : 'Start Challenge (24h)'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs sm:text-sm cursor-pointer transition-colors"
        >
          {isAr ? 'إغلاق' : 'Close'}
        </button>
      </div>
    </div>
  );
};

interface ChallengeHudWidgetProps {
  challenge: Challenge100State;
  nowMs: number;
  onOpen: () => void;
}

export const ChallengeHudWidget: React.FC<ChallengeHudWidgetProps> = ({
  challenge,
  nowMs,
  onOpen,
}) => {
  const {lang} = useLanguage();
  const isAr = lang === 'ar';

  // Once expired, the challenge disappears completely from screen
  if (challenge.status === 'EXPIRED') return null;

  const remainingMs =
    challenge.status === 'ACTIVE' && challenge.expiresAt
      ? Math.max(0, challenge.expiresAt - nowMs)
      : CHALLENGE_100_DURATION_MS;
  const completedCount = Math.min(
    CHALLENGE_100_TARGET,
    Math.max(0, challenge.patientsCompleted)
  );
  const progressPct = Math.round((completedCount / CHALLENGE_100_TARGET) * 100);

  return (
    <button
      type="button"
      onClick={onOpen}
      dir={isAr ? 'rtl' : 'ltr'}
      className={`hud-challenge-widget pointer-events-auto text-start rounded-xl border px-2.5 sm:px-3 py-1.5 sm:py-2 shadow-xl transition-colors cursor-pointer active:scale-[0.98] w-full sm:w-[248px] ${
        challenge.status === 'COMPLETED'
          ? 'border-emerald-400/55 bg-[#071A15]/95 hover:border-emerald-300'
          : challenge.status === 'ACTIVE'
            ? 'border-amber-400/75 bg-[#12141E]/95 hover:border-amber-300'
            : 'border-amber-400/65 bg-[#0A1320]/95 hover:border-amber-300'
      }`}
    >
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <div
            className={`hud-challenge-icon w-5 h-5 sm:w-6 sm:h-6 rounded-md sm:rounded-lg flex items-center justify-center shrink-0 border ${
              challenge.status === 'COMPLETED'
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : 'bg-amber-500/20 border-amber-400/50 text-amber-300'
            }`}
          >
            {challenge.status === 'COMPLETED' ? (
              <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            ) : (
              <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            )}
          </div>
          <span className="hud-challenge-title text-[10.5px] sm:text-xs font-extrabold text-white truncate">
            {isAr ? 'التحديات' : 'Challenges'}
          </span>
        </div>

        <span className="hud-challenge-reward font-mono-num text-[10px] sm:text-[11px] font-extrabold text-emerald-300 shrink-0 tabular-nums">
          ${CHALLENGE_100_REWARD.toLocaleString('en-US')}
        </span>
      </div>

      {challenge.status === 'ACTIVE' ? (
        <div className="hud-challenge-body mt-1 space-y-1">
          <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px]">
            <span className="font-mono-num font-bold text-cyan-300 tabular-nums truncate">
              {completedCount}/{CHALLENGE_100_TARGET}{' '}
              <span className="text-slate-400 font-normal">
                {isAr ? 'مريض' : 'pts'}
              </span>
            </span>
            <span
              dir="ltr"
              className="flex items-center gap-1 font-mono-num font-extrabold text-amber-300 tabular-nums shrink-0"
            >
              <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
              {formatCountdownHMS(remainingMs)}
            </span>
          </div>
          <div className="h-1 sm:h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              style={{width: `${progressPct}%`}}
              className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
            />
          </div>
        </div>
      ) : challenge.status === 'COMPLETED' ? (
        <div className="hud-challenge-body mt-0.5 text-[10px] sm:text-[10.5px] font-semibold text-emerald-300 truncate">
          {isAr ? 'تم إنجاز 100 مريض بنجاح ✓' : '100-Patient Challenge Done ✓'}
        </div>
      ) : (
        <div className="hud-challenge-body mt-1 space-y-0.5">
          <div className="text-[10px] sm:text-[11px] font-semibold text-slate-200 leading-tight truncate">
            {isAr
              ? 'أكمل 100 مريض خلال 24 ساعة'
              : 'Complete 100 patients in 24h'}
          </div>
          <div className="flex items-center justify-between gap-1 text-[9.5px] sm:text-[10px] font-bold text-amber-300">
            <span className="flex items-center gap-1 truncate">
              <Play className="w-2.5 h-2.5 fill-current shrink-0" />
              {isAr ? 'اضغط لبدء التحدي' : 'Tap to Start'}
            </span>
            <span className="text-slate-400 font-normal shrink-0">
              {isAr ? 'لمرة واحدة' : 'One-time'}
            </span>
          </div>
        </div>
      )}
    </button>
  );
};

interface ChallengeCenterAnnouncementProps {
  isOpen: boolean;
  onStart: () => void;
  onDismiss: () => void;
}

export const ChallengeCenterAnnouncement: React.FC<
  ChallengeCenterAnnouncementProps
> = ({isOpen, onStart, onDismiss}) => {
  const {lang} = useLanguage();
  const isAr = lang === 'ar';
  const {scrollRef, scrollHandlers} = useStageScroll<HTMLDivElement>(isOpen);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/75 flex items-center justify-center p-2.5 sm:p-4"
      onClick={onDismiss}
    >
      <div
        ref={scrollRef}
        {...scrollHandlers}
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? 'rtl' : 'ltr'}
        className="hud-modal-scroll stage-scroll-area w-full max-w-md max-h-[calc(var(--stage-h,100vh)-1rem)] overflow-y-auto rounded-2xl border border-amber-400/70 bg-gradient-to-b from-[#131C2E] to-[#08101C] text-slate-100 shadow-[0_24px_70px_rgba(0,0,0,0.85)] p-3.5 sm:p-5 space-y-3 sm:space-y-4"
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-amber-500/20 border border-amber-400/55 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 sm:w-6 sm:h-6 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] font-bold tracking-wide text-amber-300">
                {isAr ? 'إعلان تحدي العيادة' : 'CLINIC CHALLENGE ALERT'}
              </div>
              <h3 className="text-sm sm:text-lg font-display font-extrabold text-white leading-tight">
                {isAr
                  ? 'اربح $1,000 خلال 24 ساعة!'
                  : 'Win $1,000 in 24 Hours!'}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label={isAr ? 'إغلاق الإعلان' : 'Dismiss'}
            className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl border border-amber-400/35 bg-slate-950/75 p-3 space-y-2">
          <p className="text-[11.5px] sm:text-sm text-slate-200 leading-relaxed">
            {isAr
              ? 'تحدي خاص لمرة واحدة: أكمل فحص 100 مريض خلال 24 ساعة من لحظة البدء لتحصل فوراً على مكافأة نقدية قدرها $1,000 داخل اللعبة.'
              : 'One-time special challenge: complete 100 patient exams within 24 hours from start to instantly earn a $1,000 cash reward.'}
          </p>
          <div className="grid grid-cols-3 gap-2 pt-0.5 text-center">
            <div className="rounded-lg border border-slate-800 bg-slate-900/90 py-1.5 px-1">
              <div className="font-mono-num text-xs sm:text-sm font-black text-cyan-300 tabular-nums">
                100
              </div>
              <div className="text-[9.5px] sm:text-[10px] text-slate-400">
                {isAr ? 'مريض' : 'Patients'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/90 py-1.5 px-1">
              <div className="font-mono-num text-xs sm:text-sm font-black text-amber-300 tabular-nums">
                24h
              </div>
              <div className="text-[9.5px] sm:text-[10px] text-slate-400">
                {isAr ? 'عداد تنازلي' : 'Countdown'}
              </div>
            </div>
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/35 py-1.5 px-1">
              <div className="font-mono-num text-xs sm:text-sm font-black text-emerald-300 tabular-nums">
                $1,000
              </div>
              <div className="text-[9.5px] sm:text-[10px] text-emerald-200/80">
                {isAr ? 'المكافأة' : 'Reward'}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-row gap-2">
          <button
            type="button"
            onClick={onStart}
            className="flex-1 py-2 sm:py-2.5 px-3 sm:px-4 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-lg"
          >
            <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current shrink-0" />
            <span>{isAr ? 'بدء التحدي الآن' : 'Start Challenge Now'}</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="py-2 sm:py-2.5 px-3 sm:px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs sm:text-sm cursor-pointer transition-colors shrink-0"
          >
            {isAr ? 'لاحقاً' : 'Later'}
          </button>
        </div>
      </div>
    </div>
  );
};
