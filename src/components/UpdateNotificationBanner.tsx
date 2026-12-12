import React, {useRef, useState} from 'react';
import {
  AlertTriangle,
  Download,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {useLanguage} from '../i18n/translations';
import {useStageScroll} from '../hooks/useStageScroll';

interface UpdateNotificationBannerProps {
  visible: boolean;
  currentVersion?: string;
  remoteVersion: string | null;
  autoUpdating?: boolean;
  autoUpdateBlocked?: boolean;
  onUpdateNow: () => Promise<void>;
  onDismiss?: () => void;
}

export const UpdateNotificationBanner: React.FC<
  UpdateNotificationBannerProps
> = ({
  visible,
  currentVersion,
  remoteVersion,
  autoUpdating = false,
  autoUpdateBlocked = false,
  onUpdateNow,
}) => {
  const {lang} = useLanguage();
  const isAr = lang === 'ar';
  const {scrollRef, scrollHandlers} = useStageScroll<HTMLDivElement>(visible);
  const [manualTriggering, setManualTriggering] = useState(false);
  const onUpdateNowRef = useRef(onUpdateNow);
  onUpdateNowRef.current = onUpdateNow;

  const isBusy = (autoUpdating && !autoUpdateBlocked) || manualTriggering;

  const runManualRetry = async () => {
    if (manualTriggering) return;
    setManualTriggering(true);
    try {
      await onUpdateNowRef.current();
    } finally {
      window.setTimeout(() => {
        setManualTriggering(false);
      }, 4000);
    }
  };

  if (!visible) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="mandatory-update-title"
      className="fixed inset-0 z-[200] bg-[#040912]/97 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 select-none"
    >
      <div
        ref={scrollRef}
        {...scrollHandlers}
        className="hud-modal-scroll stage-scroll-area w-full max-w-md max-h-[calc(var(--stage-h,100vh)-1rem)] overflow-y-auto rounded-2xl border-2 border-cyan-400/70 bg-gradient-to-b from-[#0C1A2C] to-[#08101C] text-slate-100 shadow-[0_24px_80px_rgba(0,0,0,0.95)] p-4 sm:p-6 text-center space-y-3 sm:space-y-4"
      >
        <div className="flex flex-col items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 text-xs font-extrabold tracking-wide">
            {isBusy ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            )}
            <span>
              {isBusy
                ? isAr
                  ? 'تحديث تلقائي إلى آخر إصدار'
                  : 'AUTO-UPDATING TO LATEST'
                : isAr
                  ? 'بانتظار إكمال التحديث'
                  : 'UPDATE RETRY NEEDED'}
            </span>
          </span>

          <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-2xl bg-cyan-500/20 border border-cyan-400/60 flex items-center justify-center shadow-[0_0_25px_rgba(34,211,238,0.28)]">
            {isBusy ? (
              <RefreshCw className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-300 animate-spin" />
            ) : (
              <Sparkles className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-300" />
            )}
          </div>
        </div>

        <div className="space-y-2">
          <h2
            id="mandatory-update-title"
            className="text-lg sm:text-xl font-display font-bold text-white"
          >
            {isBusy
              ? isAr
                ? 'جاري تحميل آخر إصدار تلقائياً...'
                : 'Installing Latest Version Automatically...'
              : isAr
                ? 'يتوفر إصدار جديد من اللعبة'
                : 'New Game Version Available'}
          </h2>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono-num">
            {currentVersion && (
              <span className="px-2 py-0.5 rounded bg-slate-800/90 border border-slate-700 text-slate-300">
                {isAr ? 'الحالي:' : 'Current:'} v{currentVersion}
              </span>
            )}
            {remoteVersion && (
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 font-bold">
                {isAr ? 'الجديد:' : 'Latest:'} v{remoteVersion}
              </span>
            )}
          </div>

          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed pt-1">
            {isBusy
              ? isAr
                ? 'يتم الآن حفظ تقدّمك وتنظيف النسخة القديمة وتشغيل أحدث إصدار تلقائياً.'
                : 'Saving your progress, clearing old cache, and launching the latest release automatically.'
              : isAr
                ? 'قد تكون شبكة المتصفح ما زالت تحتفظ بنسخة مؤقتة. اضغط لإعادة المحاولة وتحميل آخر إصدار.'
                : 'Your browser network cache may still be refreshing. Tap below to retry loading the latest release.'}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-700/40 bg-emerald-950/25 px-3 py-2 flex items-center justify-center gap-2 text-[11px] sm:text-xs text-emerald-300">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            {isAr
              ? 'تقدّمك ورصيدك ونقاط XR وعيادتك محفوظون بالكامل.'
              : 'Your clinic, cash, XR balance, and progress are safely saved.'}
          </span>
        </div>

        {!isBusy && (
          <button
            type="button"
            disabled={manualTriggering}
            onClick={() => void runManualRetry()}
            className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-75 shadow-[0_0_24px_rgba(34,211,238,0.4)] active:scale-[0.98]"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>
              {isAr ? 'إعادة تحميل آخر إصدار' : 'Reload Latest Version'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
