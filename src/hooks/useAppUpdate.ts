import {useCallback, useEffect, useRef, useState} from 'react';

interface RemoteVersionPayload {
  version?: string;
  builtAt?: string;
}

interface AutoReloadGuardPayload {
  from: string;
  to: string;
  at: number;
}

export type UpdateCheckOutcome = 'update' | 'up-to-date' | 'error';

export interface UseAppUpdateOptions {
  onBeforeApply?: () => Promise<void> | void;
}

export interface AppUpdateState {
  currentVersion: string;
  currentBuiltAt: string;
  remoteVersion: string | null;
  remoteBuiltAt: string | null;
  updateAvailable: boolean;
  isBannerVisible: boolean;
  autoUpdating: boolean;
  startupCheckDone: boolean;
  autoUpdateBlocked: boolean;
  checking: boolean;
  lastCheckedAt: number | null;
  lastOutcome: UpdateCheckOutcome | null;
  checkForUpdates: (manual?: boolean) => Promise<UpdateCheckOutcome>;
  applyUpdate: (force?: boolean, explicitTargetVer?: string) => Promise<void>;
  dismissBanner: () => void;
}

const CHECK_INTERVAL_MS = 15_000;
const MIN_FOCUS_INTERVAL_MS = 3_000;
const STARTUP_GATE_MAX_WAIT_MS = 2_500;
const AUTO_RELOAD_GUARD_KEY = 'radiology_auto_reloaded_transition';
const GUARD_COOLDOWN_MS = 120_000;

function readReloadGuard(): AutoReloadGuardPayload | null {
  try {
    const raw = sessionStorage.getItem(AUTO_RELOAD_GUARD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AutoReloadGuardPayload>;
    if (
      typeof parsed?.from === 'string' &&
      typeof parsed?.to === 'string' &&
      typeof parsed?.at === 'number'
    ) {
      return {from: parsed.from, to: parsed.to, at: parsed.at};
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function isTransitionBlocked(currentVersion: string, targetVersion: string): boolean {
  const guard = readReloadGuard();
  if (!guard) return false;
  if (Date.now() - guard.at > GUARD_COOLDOWN_MS) return false;
  return guard.from === currentVersion && guard.to === targetVersion;
}

export function useAppUpdate(options?: UseAppUpdateOptions): AppUpdateState {
  const currentVersion =
    typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
  const currentBuiltAt =
    typeof __APP_BUILT_AT__ === 'string' ? __APP_BUILT_AT__ : '';

  const [remoteVersion, setRemoteVersion] = useState<string | null>(null);
  const [remoteBuiltAt, setRemoteBuiltAt] = useState<string | null>(null);
  const [startupCheckDone, setStartupCheckDone] = useState<boolean>(false);
  const [checking, setChecking] = useState<boolean>(false);
  const [autoUpdating, setAutoUpdating] = useState<boolean>(false);
  const [autoUpdateBlocked, setAutoUpdateBlocked] = useState<boolean>(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const [lastOutcome, setLastOutcome] = useState<UpdateCheckOutcome | null>(
    null
  );

  const lastFetchTimestampRef = useRef<number>(0);
  const checkingRef = useRef<boolean>(false);
  const applyingRef = useRef<boolean>(false);
  const remoteVersionRef = useRef<string | null>(null);
  remoteVersionRef.current = remoteVersion;

  const onBeforeApplyRef = useRef(options?.onBeforeApply);
  onBeforeApplyRef.current = options?.onBeforeApply;

  // Clean up any cache-busting query parameters (?_v=...&_t=...) after reload
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      let modified = false;
      if (url.searchParams.has('_v')) {
        url.searchParams.delete('_v');
        modified = true;
      }
      if (url.searchParams.has('_t')) {
        url.searchParams.delete('_t');
        modified = true;
      }
      if (modified) {
        window.history.replaceState(null, '', url.toString());
      }
    } catch {
      // Ignore URL cleanup errors
    }
  }, []);

  const applyUpdate = useCallback(
    async (force = false, explicitTargetVer?: string) => {
      if (applyingRef.current && !force) return;
      applyingRef.current = true;
      setAutoUpdating(true);
      if (force) {
        setAutoUpdateBlocked(false);
      }

      const targetVer =
        explicitTargetVer || remoteVersionRef.current || String(Date.now());

      try {
        if (force) {
          sessionStorage.removeItem(AUTO_RELOAD_GUARD_KEY);
        } else {
          const payload: AutoReloadGuardPayload = {
            from: currentVersion,
            to: targetVer,
            at: Date.now(),
          };
          sessionStorage.setItem(AUTO_RELOAD_GUARD_KEY, JSON.stringify(payload));
        }
      } catch {
        // Ignore sessionStorage errors
      }

      try {
        await onBeforeApplyRef.current?.();
      } catch {
        // Never block update if save flush throws
      }

      try {
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(
            regs.map(async (reg) => {
              if (reg.waiting) {
                try {
                  reg.waiting.postMessage({type: 'SKIP_WAITING'});
                } catch {
                  // Ignore message errors
                }
              }
              return reg.unregister();
            })
          );
        }
      } catch {
        // Ignore service worker unregister errors
      }

      try {
        if ('caches' in window) {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((key) => window.caches.delete(key)));
        }
      } catch {
        // Ignore CacheStorage errors
      }

      // Navigate with cache-busting query params to force mobile Safari, Android PWA,
      // and CDN edges to download the latest index.html immediately
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('_v', targetVer);
        url.searchParams.set('_t', String(Date.now()));
        try {
          await fetch(url.toString(), {
            cache: 'reload',
            headers: {
              'Cache-Control': 'no-cache, no-store, must-revalidate',
              Pragma: 'no-cache',
            },
          });
        } catch {
          // Ignore prefetch failure and still navigate
        }
        window.location.replace(url.toString());
      } catch {
        window.location.reload();
      }
    },
    [currentVersion]
  );

  const checkForUpdates = useCallback(
    async (_manual = false): Promise<UpdateCheckOutcome> => {
      if (checkingRef.current) {
        const latest = remoteVersionRef.current;
        return latest && latest !== currentVersion ? 'update' : 'up-to-date';
      }

      checkingRef.current = true;
      setChecking(true);

      try {
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker
            .getRegistrations()
            .then((regs) => Promise.all(regs.map((r) => r.update())))
            .catch(() => {});
        }

        const cacheBust = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const res = await fetch(`./version.json?t=${cacheBust}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
          },
        });

        if (!res.ok) {
          setLastOutcome('error');
          return 'error';
        }

        const data = (await res.json()) as RemoteVersionPayload;
        const serverVer =
          typeof data?.version === 'string' ? data.version.trim() : '';

        if (!serverVer) {
          setLastOutcome('error');
          return 'error';
        }

        const now = Date.now();
        lastFetchTimestampRef.current = now;
        setLastCheckedAt(now);
        setRemoteVersion(serverVer);
        setRemoteBuiltAt(
          typeof data.builtAt === 'string' ? data.builtAt : null
        );

        if (serverVer !== currentVersion) {
          setLastOutcome('update');
          if (isTransitionBlocked(currentVersion, serverVer)) {
            setAutoUpdateBlocked(true);
          } else {
            setAutoUpdateBlocked(false);
            void applyUpdate(false, serverVer);
          }
          return 'update';
        }

        try {
          sessionStorage.removeItem(AUTO_RELOAD_GUARD_KEY);
        } catch {
          // Ignore sessionStorage errors
        }
        setAutoUpdateBlocked(false);
        setLastOutcome('up-to-date');
        return 'up-to-date';
      } catch {
        setLastOutcome('error');
        return 'error';
      } finally {
        checkingRef.current = false;
        setChecking(false);
        setStartupCheckDone(true);
      }
    },
    [currentVersion, applyUpdate]
  );

  const dismissBanner = useCallback(() => {
    // Updates are automatic and mandatory.
  }, []);

  useEffect(() => {
    // Run immediate startup check so old versions update automatically on launch
    void checkForUpdates(true);

    const startupFallbackTimer = window.setTimeout(() => {
      setStartupCheckDone(true);
    }, STARTUP_GATE_MAX_WAIT_MS);

    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkForUpdates(false);
      }
    }, CHECK_INTERVAL_MS);

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastFetchTimestampRef.current >= MIN_FOCUS_INTERVAL_MS) {
        void checkForUpdates(false);
      }
    };

    const hadControllerAtMount =
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      Boolean(navigator.serviceWorker.controller);

    const handleSwUpdateSignal = () => {
      void checkForUpdates(true);
    };

    const handleControllerChange = () => {
      if (hadControllerAtMount) {
        void checkForUpdates(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrOnline);
    window.addEventListener('focus', handleVisibilityOrOnline);
    window.addEventListener('pageshow', handleVisibilityOrOnline);
    window.addEventListener('online', handleVisibilityOrOnline);
    window.addEventListener('radiology-sw-update', handleSwUpdateSignal);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener(
        'controllerchange',
        handleControllerChange
      );
    }

    return () => {
      window.clearTimeout(startupFallbackTimer);
      window.clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', handleVisibilityOrOnline);
      window.removeEventListener('focus', handleVisibilityOrOnline);
      window.removeEventListener('pageshow', handleVisibilityOrOnline);
      window.removeEventListener('online', handleVisibilityOrOnline);
      window.removeEventListener('radiology-sw-update', handleSwUpdateSignal);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener(
          'controllerchange',
          handleControllerChange
        );
      }
    };
  }, [checkForUpdates]);

  const updateAvailable =
    remoteVersion !== null && remoteVersion !== currentVersion;
  const isBannerVisible = updateAvailable || autoUpdating;

  return {
    currentVersion,
    currentBuiltAt,
    remoteVersion,
    remoteBuiltAt,
    updateAvailable,
    isBannerVisible,
    autoUpdating,
    startupCheckDone,
    autoUpdateBlocked,
    checking,
    lastCheckedAt,
    lastOutcome,
    checkForUpdates,
    applyUpdate,
    dismissBanner,
  };
}
