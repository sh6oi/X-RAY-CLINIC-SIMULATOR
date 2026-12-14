import React, {useEffect, useRef, useState} from 'react';
import {
  Clock,
  ExternalLink,
  Gift,
  KeyRound,
  Sparkles,
  X,
} from 'lucide-react';
import {useLanguage} from '../i18n/translations';
import {useStageScroll} from '../hooks/useStageScroll';
import {
  getServerNowMs,
  readAccountDailyClaim,
  subscribeServerTimeOffset,
} from '../firebase';

export const DAILY_REWARD_AD_URL = 'https://cuts-url.com/TWgBY';
export const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours

export function formatCountdownHMS(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

/**
 * Validates daily reward code:
 * Any non-empty code is accepted per user request (no conditions).
 */
export function isValidDailyRewardCode(raw: string): boolean {
  if (!raw) return false;
  return raw.trim().length > 0;
}

interface DailyRewardSideButtonProps {
  uid?: string | null;
  lastClaimTimestamp: number;
  nowMs?: number;
  onOpen: () => void;
}

export const DailyRewardSideButton: React.FC<DailyRewardSideButtonProps> = ({
  uid,
  lastClaimTimestamp,
  onOpen,
}) => {
  const {lang} = useLanguage();
  const isAr = lang === 'ar';

  const [liveNowMs, setLiveNowMs] = useState<number>(() => getServerNowMs());
  const effectiveLastClaim = Math.max(
    lastClaimTimestamp || 0,
    readAccountDailyClaim(uid)
  );

  useEffect(() => {
    setLiveNowMs(getServerNowMs());
    const unsubOffset = subscribeServerTimeOffset(() => {
      setLiveNowMs(getServerNowMs());
    });
    if (effectiveLastClaim <= 0) {
      return unsubOffset;
    }
    const interval = window.setInterval(() => {
      setLiveNowMs(getServerNowMs());
    }, 1000);
    return () => {
      unsubOffset();
      window.clearInterval(interval);
    };
  }, [effectiveLastClaim]);

  const timeSinceLastClaim = liveNowMs - effectiveLastClaim;
  const onCooldown =
    effectiveLastClaim > 0 && timeSinceLastClaim < DAILY_COOLDOWN_MS;
  const remainingMs = onCooldown
    ? Math.min(DAILY_COOLDOWN_MS, DAILY_COOLDOWN_MS - timeSinceLastClaim)
    : 0;

  const handleClick = () => {
    const freshNow = getServerNowMs();
    const freshClaim = Math.max(
      lastClaimTimestamp || 0,
      readAccountDailyClaim(uid)
    );
    const freshCooldown =
      freshClaim > 0 && freshNow - freshClaim < DAILY_COOLDOWN_MS;
    if (!freshCooldown) {
      try {
        window.open(DAILY_REWARD_AD_URL, '_blank', 'noopener,noreferrer');
      } catch {
        // Fallback is handled by in-modal button
      }
    }
    onOpen();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      dir={isAr ? 'rtl' : 'ltr'}
      className={`hud-daily-reward-btn pointer-events-auto text-start rounded-xl border px-2.5 sm:px-3 py-1.5 sm:py-2 shadow-xl transition-all cursor-pointer active:scale-[0.98] w-full sm:w-[248px] ${
        onCooldown
          ? 'border-slate-800 bg-[#0B1422]/95 hover:border-slate-700'
          : 'border-emerald-400/80 bg-gradient-to-r from-[#062017]/95 via-[#08291F]/95 to-[#0A1F2C]/95 hover:border-emerald-300 shadow-[0_0_18px_rgba(16,185,129,0.25)]'
      }`}
    >
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <div
            className={`w-5 h-5 sm:w-6 sm:h-6 rounded-md sm:rounded-lg flex items-center justify-center shrink-0 border ${
              onCooldown
                ? 'bg-slate-800/80 border-slate-700 text-slate-400'
                : 'bg-emerald-500/25 border-emerald-400/60 text-emerald-300 animate-pulse'
            }`}
          >
            <Gift className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
          </div>
          <div className="min-w-0">
            <span className="text-[10.5px] sm:text-xs font-extrabold text-white truncate block">
              {isAr ? 'المكافأة اليومية' : 'Daily Reward'}
            </span>
          </div>
        </div>

        <span
          className={`font-mono-num text-[10.5px] sm:text-[11.5px] font-extrabold shrink-0 tabular-nums ${
            onCooldown ? 'text-slate-400' : 'text-emerald-300'
          }`}
        >
          +$100
        </span>
      </div>

      <div className="mt-1 flex items-center justify-between gap-1 text-[9.5px] sm:text-[10.5px]">
        {onCooldown ? (
          <span
            dir="ltr"
            className="flex items-center gap-1 font-mono-num font-bold text-amber-300 tabular-nums"
          >
            <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
            <span>{formatCountdownHMS(remainingMs)}</span>
          </span>
        ) : (
          <span className="text-emerald-300 font-semibold flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5 shrink-0 text-emerald-400" />
            <span>{isAr ? 'جاهزة للاستلام · اضغط هنا' : 'Ready to claim · Tap'}</span>
          </span>
        )}

        <span className="text-slate-400 font-medium">
          {onCooldown
            ? isAr
              ? 'الانتظار 24س'
              : '24h wait'
            : isAr
              ? 'مكافأة فورية'
              : 'Instant $100'}
        </span>
      </div>
    </button>
  );
};

interface DailyRewardModalProps {
  isOpen: boolean;
  uid?: string | null;
  lastClaimTimestamp: number;
  cash: number;
  onRewardGranted: (amount: number) => void;
  onClose: () => void;
}

export const DailyRewardModal: React.FC<DailyRewardModalProps> = ({
  isOpen,
  uid,
  lastClaimTimestamp,
  cash,
  onRewardGranted,
  onClose,
}) => {
  const {lang} = useLanguage();
  const isAr = lang === 'ar';
  const {scrollRef, scrollHandlers} = useStageScroll<HTMLDivElement>(isOpen);

  const [codeValue, setCodeValue] = useState<string>('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => getServerNowMs());
  const claimSubmittingRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setNowMs(getServerNowMs());
    const unsubOffset = subscribeServerTimeOffset(() => {
      setNowMs(getServerNowMs());
    });
    const interval = window.setInterval(() => setNowMs(getServerNowMs()), 1000);
    return () => {
      unsubOffset();
      window.clearInterval(interval);
    };
  }, [isOpen]);

  const effectiveLastClaim = Math.max(
    lastClaimTimestamp || 0,
    readAccountDailyClaim(uid)
  );
  const timeSinceLastClaim = nowMs - effectiveLastClaim;
  const onCooldown =
    effectiveLastClaim > 0 && timeSinceLastClaim < DAILY_COOLDOWN_MS;
  const remainingCooldownMs = onCooldown
    ? Math.min(DAILY_COOLDOWN_MS, DAILY_COOLDOWN_MS - timeSinceLastClaim)
    : 0;

  useEffect(() => {
    if (!isOpen) {
      setCodeValue('');
      setCodeError(null);
      claimSubmittingRef.current = false;
    }
  }, [isOpen]);

  const handleVerifyAndClaim = (e: React.FormEvent) => {
    e.preventDefault();
    if (claimSubmittingRef.current) return;

    const freshNow = getServerNowMs();
    const freshClaim = Math.max(
      lastClaimTimestamp || 0,
      readAccountDailyClaim(uid)
    );
    if (freshClaim > 0 && freshNow - freshClaim < DAILY_COOLDOWN_MS) {
      setNowMs(freshNow);
      return;
    }

    const cleanCode = codeValue.trim();
    if (!cleanCode) {
      setCodeError(
        isAr
          ? 'يرجى إدخال كود المكافأة أولاً.'
          : 'Please enter the reward code first.'
      );
      return;
    }

    claimSubmittingRef.current = true;
    onRewardGranted(100);
    onClose();
  };

  const handleOpenLinkDirectly = () => {
    try {
      window.open(DAILY_REWARD_AD_URL, '_blank', 'noopener,noreferrer');
    } catch {
      // ignore
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-reward-modal-title"
      className="fixed inset-0 z-[160] bg-[#040912]/92 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 select-none"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {onCooldown ? (
        /* 24-HOUR COUNTDOWN SCREEN */
        <div
          ref={scrollRef}
          {...scrollHandlers}
          className="hud-modal-scroll stage-scroll-area w-full max-w-md max-h-[calc(var(--stage-h,100vh)-1rem)] overflow-y-auto rounded-2xl border border-amber-500/40 bg-gradient-to-b from-[#0F1626] via-[#09111E] to-[#070D18] text-slate-100 shadow-[0_24px_80px_rgba(0,0,0,0.92)] p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300">
                <Clock className="w-4 h-4" />
              </div>
              <h2
                id="daily-reward-modal-title"
                className="text-base sm:text-lg font-display font-extrabold text-white"
              >
                {isAr ? 'المكافأة اليومية (24 ساعة)' : 'Daily Reward Cooldown'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-lg border border-slate-700 bg-slate-900 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4 text-center py-2">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center text-amber-300 shadow-[0_0_24px_rgba(245,158,11,0.2)]">
              <Clock className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-amber-200">
                {isAr ? 'تم استلام مكافأة اليوم ($100) بنجاح!' : "Today's $100 reward already claimed!"}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {isAr
                  ? 'يمكنك الحصول على مكافأة يومية جديدة بعد انتهاء العداد التنازلي لمدة 24 ساعة.'
                  : 'You can claim a new daily reward once the 24-hour countdown finishes.'}
              </p>
            </div>

            <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3.5 space-y-1">
              <span className="text-[10px] text-amber-300/80 block uppercase tracking-wider font-bold">
                {isAr ? 'الوقت المتبقي للمكافأة القادمة' : 'Time until next reward'}
              </span>
              <div
                dir="ltr"
                className="font-mono-num text-xl sm:text-2xl font-extrabold text-amber-300 tracking-wider"
              >
                {formatCountdownHMS(remainingCooldownMs)}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs cursor-pointer transition"
            >
              {isAr ? 'الاستمرار باللعب' : 'Continue Playing'}
            </button>
          </div>
        </div>
      ) : (
        /* REWARD CODE INPUT & DIRECT LINK OPENER */
        <div
          ref={scrollRef}
          {...scrollHandlers}
          className="hud-modal-scroll stage-scroll-area w-full max-w-md max-h-[calc(var(--stage-h,100vh)-1rem)] overflow-y-auto rounded-2xl border border-teal-400/50 bg-gradient-to-b from-[#0C1829] via-[#091220] to-[#070E19] text-slate-100 shadow-[0_24px_80px_rgba(0,0,0,0.92)] p-4 sm:p-6 space-y-4"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-teal-500/20 border border-teal-400/50 flex items-center justify-center text-teal-300">
                <Gift className="w-4 h-4" />
              </div>
              <div>
                <h2
                  id="daily-reward-modal-title"
                  className="text-base sm:text-lg font-display font-extrabold text-white"
                >
                  {isAr ? 'المكافأة اليومية (100 دولار)' : 'Daily Reward ($100)'}
                </h2>
                <span className="text-[10.5px] text-emerald-400 font-bold block">
                  {isAr ? 'مكافأة فورية 100$' : 'Instant $100 reward'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-lg border border-slate-700 bg-slate-900 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Open Link Action Button */}
          <button
            type="button"
            onClick={handleOpenLinkDirectly}
            className="w-full py-2.5 sm:py-3 rounded-xl bg-gradient-to-r from-teal-500 via-emerald-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(20,184,166,0.35)] transition cursor-pointer active:scale-98"
          >
            <ExternalLink className="w-4 h-4" />
            <span>
              {isAr
                ? '🌐 فتح الموقع للحصول على الكود (Cuts URL)'
                : '🌐 Open Website to Get Code (Cuts URL)'}
            </span>
          </button>

          {/* Form to enter code and collect $100 */}
          <form onSubmit={handleVerifyAndClaim} className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <label
                htmlFor="daily-reward-code-input"
                className="block text-xs font-bold text-slate-200"
              >
                {isAr ? 'خانة إدخال الكود:' : 'Enter Reward Code:'}
              </label>
              <input
                id="daily-reward-code-input"
                type="text"
                value={codeValue}
                onChange={(e) => {
                  setCodeValue(e.target.value);
                  setCodeError(null);
                }}
                placeholder={isAr ? 'اكتب الكود هنا...' : 'Enter code here...'}
                className="w-full px-3.5 py-3 rounded-xl border border-slate-700 bg-slate-950 text-white font-mono text-center text-lg font-extrabold tracking-wider uppercase focus:border-teal-400 focus:outline-none shadow-inner"
                autoFocus
                maxLength={36}
              />

              {codeError && (
                <p className="text-[11.5px] text-rose-400 text-center font-medium leading-snug">
                  {codeError}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer transition shadow-[0_0_20px_rgba(16,185,129,0.35)] active:scale-95"
            >
              {isAr ? '🎁 تأكيد واستلام $100' : '🎁 Verify & Claim $100'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
