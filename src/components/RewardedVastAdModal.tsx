import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  ExternalLink,
  Gift,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {useLanguage} from '../i18n/translations';
import {useStageScroll} from '../hooks/useStageScroll';
import {
  HILLTOPADS_VAST_URL,
  fireVastUrls,
  loadHilltopVastAds,
  type ParsedVastAd,
} from '../utils/vastClient';

type AdModalStage =
  | 'PROMPT'
  | 'LOADING_AD'
  | 'PLAYING_AD'
  | 'REWARD_SUCCESS'
  | 'AD_UNAVAILABLE';

interface RewardedVastAdModalProps {
  isOpen: boolean;
  sessionId: string | null;
  cash: number;
  patientName?: string | null;
  onRewardConfirmed: (sessionId: string) => boolean;
  onClose: () => void;
}

export const RewardedVastAdModal: React.FC<RewardedVastAdModalProps> = ({
  isOpen,
  sessionId,
  cash,
  patientName,
  onRewardConfirmed,
  onClose,
}) => {
  const {lang} = useLanguage();
  const isAr = lang === 'ar';
  const {scrollRef, scrollHandlers} = useStageScroll<HTMLDivElement>(isOpen);

  const [stage, setStage] = useState<AdModalStage>('PROMPT');
  const [adsQueue, setAdsQueue] = useState<ParsedVastAd[]>([]);
  const [adIndex, setAdIndex] = useState(0);
  const [mediaIndex, setMediaIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);
  const [videoDuration, setVideoDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [watchedSeconds, setWatchedSeconds] = useState(0);
  const [unavailableReason, setUnavailableReason] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const grantedSessionRef = useRef<string | null>(null);
  const autoCloseTimerRef = useRef<number | null>(null);
  const stallTimerRef = useRef<number | null>(null);

  // Strict anti-cheat tracking refs
  const lastTimeRef = useRef(0);
  const maxVerifiedTimeRef = useRef(0);
  const watchedSecondsRef = useRef(0);
  const impressionSentRef = useRef(false);
  const firedQuartilesRef = useRef<{
    start: boolean;
    q1: boolean;
    mid: boolean;
    q3: boolean;
  }>({start: false, q1: false, mid: false, q3: false});

  const activeAd = adsQueue[adIndex] ?? null;
  const activeMedia = activeAd?.mediaFiles[mediaIndex] ?? null;

  const resetPlaybackTrackers = useCallback(() => {
    lastTimeRef.current = 0;
    maxVerifiedTimeRef.current = 0;
    watchedSecondsRef.current = 0;
    impressionSentRef.current = false;
    firedQuartilesRef.current = {start: false, q1: false, mid: false, q3: false};
    setVideoDuration(0);
    setCurrentTime(0);
    setWatchedSeconds(0);
    setNeedsTapToPlay(false);
  }, []);

  // Reset modal whenever opened with a fresh patient reward session
  useEffect(() => {
    if (!isOpen) {
      abortRef.current?.abort();
      abortRef.current = null;
      if (autoCloseTimerRef.current) {
        window.clearTimeout(autoCloseTimerRef.current);
        autoCloseTimerRef.current = null;
      }
      if (stallTimerRef.current) {
        window.clearTimeout(stallTimerRef.current);
        stallTimerRef.current = null;
      }
      return;
    }

    setStage('PROMPT');
    setAdsQueue([]);
    setAdIndex(0);
    setMediaIndex(0);
    setMuted(false);
    setUnavailableReason(null);
    resetPlaybackTrackers();
  }, [isOpen, sessionId, resetPlaybackTrackers]);

  const moveToNextCandidateOrFail = useCallback(
    (reasonAr: string, reasonEn: string) => {
      if (activeAd && mediaIndex + 1 < activeAd.mediaFiles.length) {
        resetPlaybackTrackers();
        setMediaIndex((prev) => prev + 1);
        return;
      }
      if (activeAd) {
        fireVastUrls(activeAd.errors, 400);
      }
      if (adIndex + 1 < adsQueue.length) {
        resetPlaybackTrackers();
        setAdIndex((prev) => prev + 1);
        setMediaIndex(0);
        return;
      }
      setUnavailableReason(isAr ? reasonAr : reasonEn);
      setStage('AD_UNAVAILABLE');
    },
    [activeAd, mediaIndex, adIndex, adsQueue.length, resetPlaybackTrackers, isAr]
  );

  // Guard against hung/stalled media load (>12s before first timeupdate)
  useEffect(() => {
    if (!isOpen || stage !== 'PLAYING_AD') return;
    if (stallTimerRef.current) {
      window.clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
    stallTimerRef.current = window.setTimeout(() => {
      if (watchedSecondsRef.current < 0.2 && !needsTapToPlay) {
        moveToNextCandidateOrFail(
          'تعذر تحميل الفيديو الإعلاني في الوقت المناسب.',
          'Ad video timed out while loading.'
        );
      }
    }, 12_000);
    return () => {
      if (stallTimerRef.current) {
        window.clearTimeout(stallTimerRef.current);
        stallTimerRef.current = null;
      }
    };
  }, [isOpen, stage, adIndex, mediaIndex, needsTapToPlay, moveToNextCandidateOrFail]);

  const handleStartWatchingAd = async () => {
    if (!sessionId || stage !== 'PROMPT') return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    resetPlaybackTrackers();
    setUnavailableReason(null);
    setStage('LOADING_AD');

    try {
      const ads = await loadHilltopVastAds(HILLTOPADS_VAST_URL, controller.signal);
      if (controller.signal.aborted) return;

      if (!ads.length) {
        setUnavailableReason(
          isAr
            ? 'لا يتوفر إعلان متاح حالياً من شبكة الإعلانات.'
            : 'No video ad is currently available from the ad network.'
        );
        setStage('AD_UNAVAILABLE');
        return;
      }

      setAdsQueue(ads);
      setAdIndex(0);
      setMediaIndex(0);
      setStage('PLAYING_AD');
    } catch {
      if (controller.signal.aborted) return;
      setUnavailableReason(
        isAr
          ? 'تعذر الاتصال بخادم الإعلانات حالياً، يمكنك مواصلة اللعب بصورة طبيعية.'
          : 'Could not reach the ad server right now. You can continue playing normally.'
      );
      setStage('AD_UNAVAILABLE');
    }
  };

  const attemptVideoPlay = useCallback(async (el: HTMLVideoElement) => {
    try {
      el.muted = false;
      setMuted(false);
      await el.play();
      setNeedsTapToPlay(false);
    } catch {
      // Mobile browsers (especially iOS Safari) may block unmuted play after async fetch
      try {
        el.muted = true;
        setMuted(true);
        await el.play();
        setNeedsTapToPlay(false);
      } catch {
        setNeedsTapToPlay(true);
      }
    }
  }, []);

  const handleLoadedMetadata = () => {
    const el = videoRef.current;
    if (!el) return;
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setVideoDuration(el.duration);
    } else if (activeAd && activeAd.durationSec > 0) {
      setVideoDuration(activeAd.durationSec);
    }
    void attemptVideoPlay(el);
  };

  const handleVideoPlay = () => {
    setNeedsTapToPlay(false);
    if (!activeAd) return;
    if (!impressionSentRef.current) {
      impressionSentRef.current = true;
      fireVastUrls(activeAd.impressions);
    }
    if (!firedQuartilesRef.current.start) {
      firedQuartilesRef.current.start = true;
      fireVastUrls(activeAd.tracking.start);
    }
  };

  const handleRateChange = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.playbackRate !== 1) {
      el.playbackRate = 1;
    }
  };

  const handleSeeking = () => {
    const el = videoRef.current;
    if (!el) return;
    // Prevent console/UI forward scrubbing exploits
    if (el.currentTime > maxVerifiedTimeRef.current + 0.8) {
      el.currentTime = maxVerifiedTimeRef.current;
    }
  };

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el || !activeAd) return;

    const nowTime = el.currentTime;
    const duration =
      Number.isFinite(el.duration) && el.duration > 0
        ? el.duration
        : activeAd.durationSec;
    if (duration > 0 && videoDuration !== duration) {
      setVideoDuration(duration);
    }

    if (!el.paused && !el.seeking) {
      const delta = nowTime - lastTimeRef.current;
      if (delta > 0 && delta <= 1.5) {
        watchedSecondsRef.current += delta;
        setWatchedSeconds(watchedSecondsRef.current);
      }
      if (nowTime > maxVerifiedTimeRef.current) {
        maxVerifiedTimeRef.current = nowTime;
      }
    }
    lastTimeRef.current = nowTime;
    setCurrentTime(nowTime);

    if (duration > 0) {
      const ratio = nowTime / duration;
      if (ratio >= 0.25 && !firedQuartilesRef.current.q1) {
        firedQuartilesRef.current.q1 = true;
        fireVastUrls(activeAd.tracking.firstQuartile);
      }
      if (ratio >= 0.5 && !firedQuartilesRef.current.mid) {
        firedQuartilesRef.current.mid = true;
        fireVastUrls(activeAd.tracking.midpoint);
      }
      if (ratio >= 0.75 && !firedQuartilesRef.current.q3) {
        firedQuartilesRef.current.q3 = true;
        fireVastUrls(activeAd.tracking.thirdQuartile);
      }
    }
  };

  const handleVideoEnded = () => {
    const el = videoRef.current;
    if (!el || !activeAd || !sessionId) return;

    const duration =
      Number.isFinite(el.duration) && el.duration > 0
        ? el.duration
        : activeAd.durationSec;
    const minRequiredWatch = Math.max(
      2.5,
      Math.min(duration * 0.85, duration - 1.5)
    );
    const genuinelyCompleted =
      duration >= 3 &&
      el.currentTime >= duration - 0.85 &&
      watchedSecondsRef.current >= minRequiredWatch;

    if (!genuinelyCompleted) {
      setUnavailableReason(
        isAr
          ? 'لم يكتمل تشغيل الإعلان بالكامل، لذلك لم يتم احتساب المكافأة.'
          : 'The ad did not finish completely, so no bonus cash reward was granted.'
      );
      setStage('AD_UNAVAILABLE');
      return;
    }

    if (grantedSessionRef.current === sessionId) {
      return;
    }

    const accepted = onRewardConfirmed(sessionId);
    if (!accepted) {
      onClose();
      return;
    }

    grantedSessionRef.current = sessionId;
    fireVastUrls(activeAd.tracking.complete);
    setStage('REWARD_SUCCESS');

    if (autoCloseTimerRef.current) {
      window.clearTimeout(autoCloseTimerRef.current);
    }
    autoCloseTimerRef.current = window.setTimeout(() => {
      onClose();
    }, 2400);
  };

  const handleSkipOrCancelAd = () => {
    if (stage === 'PLAYING_AD' && activeAd) {
      fireVastUrls(activeAd.tracking.skip);
      fireVastUrls(activeAd.tracking.close);
    }
    abortRef.current?.abort();
    onClose();
  };

  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setMuted(el.muted);
  };

  const effectiveDuration =
    videoDuration > 0 ? videoDuration : activeAd?.durationSec || 30;
  const remainingSec = Math.max(
    0,
    Math.ceil(effectiveDuration - currentTime)
  );
  const progressPct = useMemo(() => {
    if (effectiveDuration <= 0) return 0;
    return Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100));
  }, [currentTime, effectiveDuration]);

  if (!isOpen || !sessionId) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cash-reward-ad-title"
      className="fixed inset-0 z-[150] bg-[#040912]/88 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 select-none"
    >
      <div
        ref={scrollRef}
        {...scrollHandlers}
        className="hud-modal-scroll stage-scroll-area w-full max-w-lg max-h-[calc(var(--stage-h,100vh)-1rem)] overflow-y-auto rounded-2xl border border-emerald-500/45 bg-gradient-to-b from-[#0C1829] via-[#091220] to-[#070E19] text-slate-100 shadow-[0_24px_80px_rgba(0,0,0,0.9)] p-4 sm:p-6 space-y-3.5 sm:space-y-4"
      >
        {/* TOP HEADER BAR WITH LIVE CASH BALANCE */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/90">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/50 text-emerald-300 text-xs font-mono-num font-bold">
              <Coins className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                {isAr ? 'رصيدك:' : 'Balance:'} $
                {cash.toLocaleString('en-US')}
              </span>
            </span>
          </div>

          {patientName && stage === 'PROMPT' && (
            <span className="text-[11px] text-emerald-300/90 font-semibold">
              {isAr ? `✓ اكتمل فحص: ${patientName}` : `✓ Completed: ${patientName}`}
            </span>
          )}
        </div>

        {/* STAGE 1: OPTIONAL REWARD PROMPT */}
        {stage === 'PROMPT' && (
          <div className="space-y-3.5 text-center">
            <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-2xl bg-gradient-to-br from-emerald-500/25 to-cyan-500/20 border border-emerald-400/60 flex items-center justify-center shadow-[0_0_24px_rgba(16,185,129,0.25)]">
              <Gift className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-300" />
            </div>

            <div className="space-y-2">
              <h2
                id="cash-reward-ad-title"
                className="text-lg sm:text-xl font-display font-bold text-white"
              >
                {isAr ? '💰 احصل على $10 إضافية!' : '💰 Earn +$10 Bonus Cash!'}
              </h2>

              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {isAr
                  ? 'هل تريد زيادة أرباح الفحص؟ شاهد إعلاناً قصيراً بعد إكمال الفحص واحصل على مكافأة $10 إضافية تُضاف فوراً مع سعر الفحص إلى رصيد عيادتك.'
                  : 'Want extra earnings on this exam? Watch a short ad after completing the exam and receive a +$10 cash bonus added directly to your clinic balance.'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-700/80 bg-slate-900/75 px-3 py-2 text-[11px] sm:text-xs text-slate-300 space-y-1">
              <div className="flex items-center justify-center gap-1.5 font-semibold text-emerald-200">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>
                  {isAr
                    ? 'مكافأة إضافية فورية: +$10 مع سعر الفحص'
                    : 'Instant Extra Bonus: +$10 added with exam fee'}
                </span>
              </div>
              <p className="text-[10.5px] text-slate-400">
                {isAr
                  ? 'تُضاف المكافأة (+$10) إلى رصيد عيادتك فقط بعد اكتمال مشاهدة الإعلان بنجاح.'
                  : 'The +$10 bonus is credited to your clinic cash balance only after the ad finishes.'}
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleStartWatchingAd()}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all shadow-[0_0_22px_rgba(16,185,129,0.35)] active:scale-[0.98]"
              >
                <span>
                  {isAr
                    ? '🎁 مشاهدة الإعلان والحصول على $10'
                    : '🎁 Watch Ad & Get +$10'}
                </span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700 text-slate-200 font-semibold text-xs sm:text-sm cursor-pointer transition-colors"
              >
                {isAr
                  ? 'الاستمرار باللعب دون إعلان'
                  : 'Continue Playing Without Ad'}
              </button>
            </div>
          </div>
        )}

        {/* STAGE 2: LOADING VAST AD */}
        {stage === 'LOADING_AD' && (
          <div className="py-8 flex flex-col items-center justify-center text-center space-y-3">
            <RefreshCw className="w-9 h-9 text-cyan-400 animate-spin" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-white">
                {isAr ? 'جاري تجهيز الإعلان...' : 'Loading Rewarded Ad...'}
              </p>
              <p className="text-xs text-slate-400">
                {isAr
                  ? 'يرجى الانتظار لحظة، ستتم إضافة +$10 بعد اكتمال الإعلان.'
                  : 'Please wait a moment; +$10 will be credited once the ad completes.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSkipOrCancelAd}
              className="mt-2 px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-300 cursor-pointer"
            >
              {isAr ? 'إلغاء ومتابعة اللعب' : 'Cancel & Continue'}
            </button>
          </div>
        )}

        {/* STAGE 3: PLAYING VAST VIDEO AD */}
        {stage === 'PLAYING_AD' && activeMedia && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-emerald-300 font-mono-num font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {isAr
                    ? `متبقي ${remainingSec} ث لإضافة +$10`
                    : `${remainingSec}s left for +$10`}
                </span>
              </div>

              <button
                type="button"
                onClick={handleSkipOrCancelAd}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/95 hover:bg-rose-950/70 border border-slate-700 hover:border-rose-500/60 text-slate-300 hover:text-rose-200 text-[11px] font-semibold cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isAr ? 'تخطي (بدون مكافأة)' : 'Skip (No Reward)'}
                </span>
              </button>
            </div>

            <div className="relative w-full rounded-xl overflow-hidden bg-black border border-slate-800 flex items-center justify-center">
              <video
                ref={videoRef}
                key={activeMedia.url}
                src={activeMedia.url}
                playsInline
                preload="auto"
                disablePictureInPicture
                controls={false}
                controlsList="nodownload noplaybackrate"
                onLoadedMetadata={handleLoadedMetadata}
                onPlay={handleVideoPlay}
                onTimeUpdate={handleTimeUpdate}
                onRateChange={handleRateChange}
                onSeeking={handleSeeking}
                onEnded={handleVideoEnded}
                onError={() =>
                  moveToNextCandidateOrFail(
                    'تعذر تشغيل ملف الإعلان على هذا المتصفح.',
                    'Could not play the ad media on this browser.'
                  )
                }
                className="w-full max-h-[42vh] sm:max-h-[52vh] object-contain bg-black"
              />

              {/* Mute / Unmute Floating Button */}
              <button
                type="button"
                onClick={toggleMute}
                title={muted ? (isAr ? 'تشغيل الصوت' : 'Unmute') : isAr ? 'كتم الصوت' : 'Mute'}
                className="absolute bottom-2.5 start-2.5 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950/80 hover:bg-slate-900 border border-slate-700 text-slate-100 text-[11px] font-semibold cursor-pointer backdrop-blur-sm"
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
                )}
                <span>{muted ? (isAr ? 'تشغيل الصوت' : 'Unmute') : isAr ? 'الصوت' : 'Sound'}</span>
              </button>

              {/* Optional Advertiser ClickThrough Link */}
              {activeAd?.clickThroughUrl && (
                <a
                  href={activeAd.clickThroughUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="absolute bottom-2.5 end-2.5 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950/80 hover:bg-slate-900 border border-slate-700 text-cyan-200 text-[11px] font-semibold backdrop-blur-sm"
                >
                  <span>{isAr ? 'تفاصيل الإعلان' : 'Visit'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}

              {/* Direct Tap Fallback if iOS/Browser Blocked Async Autoplay */}
              {needsTapToPlay && (
                <div className="absolute inset-0 bg-slate-950/75 flex items-center justify-center p-4">
                  <button
                    type="button"
                    onClick={() => {
                      const el = videoRef.current;
                      if (el) void attemptVideoPlay(el);
                    }}
                    className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer shadow-xl"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      {isAr ? 'اضغط لتشغيل الإعلان' : 'Tap to Play Ad'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Verified Watch Progress Bar */}
            <div className="space-y-1">
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-200"
                  style={{width: `${progressPct}%`}}
                />
              </div>
              <div className="flex items-center justify-between text-[10.5px] text-slate-400 font-mono-num">
                <span>
                  {isAr
                    ? `مشاهدة مؤكدة: ${Math.floor(watchedSeconds)} ث`
                    : `Verified watch: ${Math.floor(watchedSeconds)}s`}
                </span>
                <span>{Math.round(progressPct)}%</span>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 4: REWARD GRANTED CELEBRATION */}
        {stage === 'REWARD_SUCCESS' && (
          <div className="py-5 text-center space-y-3.5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/20 border-2 border-emerald-400/70 flex items-center justify-center shadow-[0_0_32px_rgba(16,185,129,0.35)] animate-bounce">
              <CheckCircle2 className="w-9 h-9 text-emerald-300" />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 font-mono-num font-extrabold text-base">
                <Coins className="w-4 h-4 text-emerald-400" />
                <span>+$10</span>
              </div>
              <h3 className="text-lg font-display font-bold text-white">
                {isAr
                  ? 'تمت إضافة المكافأة إلى رصيدك!'
                  : 'Bonus Cash Added to Your Balance!'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300">
                {isAr
                  ? `رصيد عيادتك الحالي الآن: $${cash.toLocaleString('en-US')}`
                  : `Current clinic cash balance: $${cash.toLocaleString('en-US')}`}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer transition-colors"
            >
              {isAr ? 'متابعة استقبال المرضى' : 'Continue Receiving Patients'}
            </button>
          </div>
        )}

        {/* STAGE 5: AD UNAVAILABLE FALLBACK */}
        {stage === 'AD_UNAVAILABLE' && (
          <div className="py-5 text-center space-y-3.5">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-amber-300" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-display font-bold text-white">
                {isAr ? 'لا يتوفر إعلان حالياً' : 'No Ad Available Right Now'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {unavailableReason ||
                  (isAr
                    ? 'لم يتم العثور على إعلان متاح حالياً. يمكنك مواصلة اللعب بصورة طبيعية.'
                    : 'No ad could be loaded right now. You can continue playing normally.')}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm cursor-pointer transition-colors"
            >
              {isAr ? 'مواصلة اللعب' : 'Continue Playing'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
