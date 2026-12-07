import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { registerSW } from 'virtual:pwa-register';

export type UpdateCheckStatus =
  | 'idle'
  | 'checking'
  | 'up_to_date'
  | 'update_available'
  | 'error';

export interface DeployedVersionInfo {
  version: string;
  buildId: string;
  builtAt: string;
}

interface PWAContextValue {
  currentVersion: string;
  currentBuildId: string;
  currentBuiltAt: string;
  remoteVersion: DeployedVersionInfo | null;
  needRefresh: boolean;
  bannerDismissed: boolean;
  deferredUntilMatchEnds: boolean;
  offlineReady: boolean;
  isUpdating: boolean;
  swRegistered: boolean;
  checkStatus: UpdateCheckStatus;
  checkMessage: string;
  lastCheckedAt: number | null;
  checkForUpdates: () => Promise<UpdateCheckStatus>;
  applyUpdate: () => Promise<void>;
  scheduleUpdateAfterMatch: () => void;
  cancelDeferredUpdate: () => void;
  dismissBanner: () => void;
}

const PWAContext = createContext<PWAContextValue | null>(null);

const CURRENT_VERSION = import.meta.env.VITE_APP_VERSION || '1.2.0';
const CURRENT_BUILD_ID = import.meta.env.VITE_APP_BUILD_ID || 'dev';
const CURRENT_BUILT_AT = import.meta.env.VITE_APP_BUILT_AT || '';

async function fetchDeployedVersion(): Promise<DeployedVersionInfo> {
  const candidates = ['/api/version', '/version.json'];
  let lastError: unknown = null;

  for (const base of candidates) {
    try {
      const url = `${base}?t=${Date.now()}`;
      const res = await fetch(url, {
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache',
        },
      });
      if (!res.ok) {
        lastError = new Error(`HTTP ${res.status}`);
        continue;
      }
      const contentType = res.headers.get('content-type') || '';
      if (
        !contentType.includes('application/json') &&
        !contentType.includes('text/json')
      ) {
        lastError = new Error('Unexpected response format');
        continue;
      }
      const data = (await res.json()) as Partial<DeployedVersionInfo>;
      if (typeof data.buildId === 'string' && data.buildId.length > 0) {
        return {
          version:
            typeof data.version === 'string' && data.version.length > 0
              ? data.version
              : CURRENT_VERSION,
          buildId: data.buildId,
          builtAt: typeof data.builtAt === 'string' ? data.builtAt : '',
        };
      }
      lastError = new Error('Missing buildId');
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError ?? new Error('Unable to reach version endpoint');
}

async function clearStaticAssetCachesSafely(): Promise<void> {
  // Only removes HTTP/CacheStorage asset caches; never touches localStorage or IndexedDB (progress/auth).
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
  } catch {
    // Ignore CacheStorage cleanup errors
  }
}

export const PWAProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [deferredUntilMatchEnds, setDeferredUntilMatchEnds] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [swRegistered, setSwRegistered] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState<DeployedVersionInfo | null>(
    null
  );
  const [checkStatus, setCheckStatus] = useState<UpdateCheckStatus>('idle');
  const [checkMessage, setCheckMessage] = useState(
    'Checks against the deployed server on startup and while running.'
  );
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);

  const updateSWRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(
    null
  );
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const swWaitingRef = useRef(false);
  const lastCheckStartRef = useRef(0);
  const inFlightCheckRef = useRef<Promise<UpdateCheckStatus> | null>(null);
  const reloadTriggeredRef = useRef(false);

  const markUpdateDetected = useCallback((remote?: DeployedVersionInfo) => {
    if (remote) {
      setRemoteVersion(remote);
    }
    setNeedRefresh(true);
    setBannerDismissed(false);
    setCheckStatus('update_available');
    setCheckMessage(
      remote
        ? `Update available (v${remote.version} · ${remote.buildId.slice(0, 12)}).`
        : 'Update available: a newer version is ready to activate.'
    );
  }, []);

  const watchInstallingWorker = useCallback(
    (worker: ServiceWorker | null) => {
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (
          worker.state === 'installed' &&
          navigator.serviceWorker.controller
        ) {
          swWaitingRef.current = true;
          markUpdateDetected();
        }
      });
    },
    [markUpdateDetected]
  );

  const checkForUpdates = useCallback(async (): Promise<UpdateCheckStatus> => {
    if (inFlightCheckRef.current) {
      return inFlightCheckRef.current;
    }

    const run = async (): Promise<UpdateCheckStatus> => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const nextStatus: UpdateCheckStatus = swWaitingRef.current
          ? 'update_available'
          : 'error';
        setCheckStatus(nextStatus);
        setCheckMessage(
          swWaitingRef.current
            ? 'Update available and cached locally. Ready to apply.'
            : 'Could not check for updates: you are offline.'
        );
        setLastCheckedAt(Date.now());
        return nextStatus;
      }

      lastCheckStartRef.current = Date.now();
      setCheckStatus('checking');
      setCheckMessage('Checking deployed version...');

      const reg = registrationRef.current;
      if (reg) {
        try {
          await reg.update();
          if (reg.waiting) {
            swWaitingRef.current = true;
          } else if (reg.installing) {
            watchInstallingWorker(reg.installing);
          }
        } catch {
          // Continue with version endpoint check
        }
      }

      try {
        const deployed = await fetchDeployedVersion();
        setRemoteVersion(deployed);
        setLastCheckedAt(Date.now());

        const versionChanged =
          deployed.buildId !== CURRENT_BUILD_ID && CURRENT_BUILD_ID !== 'dev';

        if (swWaitingRef.current || versionChanged) {
          markUpdateDetected(deployed);
          return 'update_available';
        }

        setNeedRefresh(false);
        setDeferredUntilMatchEnds(false);
        setCheckStatus('up_to_date');
        setCheckMessage(
          `You’re up to date (v${CURRENT_VERSION} · ${CURRENT_BUILD_ID}).`
        );
        return 'up_to_date';
      } catch {
        setLastCheckedAt(Date.now());
        if (swWaitingRef.current) {
          markUpdateDetected();
          return 'update_available';
        }
        setCheckStatus('error');
        setCheckMessage(
          'Could not check for updates. Check your connection or try again.'
        );
        return 'error';
      }
    };

    const promise = run().finally(() => {
      inFlightCheckRef.current = null;
    });
    inFlightCheckRef.current = promise;
    return promise;
  }, [markUpdateDetected, watchInstallingWorker]);

  useEffect(() => {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        swWaitingRef.current = true;
        markUpdateDetected();
      },
      onOfflineReady() {
        setOfflineReady(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        registrationRef.current = registration;
        setSwRegistered(true);
        if (registration.waiting) {
          swWaitingRef.current = true;
          markUpdateDetected();
        }
        if (registration.installing) {
          watchInstallingWorker(registration.installing);
        }
        registration.addEventListener('updatefound', () => {
          watchInstallingWorker(registration.installing);
        });
      },
      onRegisterError() {
        setSwRegistered(false);
      },
    });

    updateSWRef.current = updateSW;

    // Startup version check once initial render settles
    const startupTimer = window.setTimeout(() => {
      void checkForUpdates();
    }, 900);

    // Periodic check every 2 minutes while open & visible
    const intervalId = window.setInterval(() => {
      if (
        document.visibilityState === 'visible' &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        void checkForUpdates();
      }
    }, 2 * 60 * 1000);

    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastCheckStartRef.current > 20_000
      ) {
        void checkForUpdates();
      }
    };

    const handleOnline = () => {
      void checkForUpdates();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);

    return () => {
      window.clearTimeout(startupTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
    };
  }, [checkForUpdates, markUpdateDetected, watchInstallingWorker]);

  const applyUpdate = useCallback(async () => {
    if (!needRefresh || isUpdating) return;
    setIsUpdating(true);
    setDeferredUntilMatchEnds(false);

    const safeReloadOnce = () => {
      if (reloadTriggeredRef.current) return;
      reloadTriggeredRef.current = true;
      window.location.reload();
    };

    try {
      const reg = registrationRef.current;
      if (reg && !reg.waiting) {
        await reg.update().catch(() => undefined);
        // Wait briefly if a new worker just started installing
        if (reg.installing) {
          await new Promise<void>((resolve) => {
            const timeout = window.setTimeout(resolve, 1400);
            reg.installing?.addEventListener('statechange', () => {
              if (reg.waiting || reg.installing?.state === 'installed') {
                window.clearTimeout(timeout);
                resolve();
              }
            });
          });
        }
      }

      if (reg?.waiting) {
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.addEventListener(
            'controllerchange',
            safeReloadOnce,
            { once: true }
          );
        }
        // Tell the waiting SW to activate immediately (Workbox runs cleanupOutdatedCaches on activate)
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        void updateSWRef.current?.(true);
        window.setTimeout(safeReloadOnce, 2000);
        return;
      }

      // If no waiting SW exists (e.g. version endpoint changed before SW cache expired),
      // safely purge CacheStorage app-shell caches while keeping localStorage/IndexedDB intact.
      await clearStaticAssetCachesSafely();
      safeReloadOnce();
    } catch {
      await clearStaticAssetCachesSafely();
      safeReloadOnce();
    }
  }, [isUpdating, needRefresh]);

  const scheduleUpdateAfterMatch = useCallback(() => {
    if (!needRefresh) return;
    setDeferredUntilMatchEnds(true);
    setBannerDismissed(false);
  }, [needRefresh]);

  const cancelDeferredUpdate = useCallback(() => {
    setDeferredUntilMatchEnds(false);
  }, []);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
  }, []);

  return (
    <PWAContext.Provider
      value={{
        currentVersion: CURRENT_VERSION,
        currentBuildId: CURRENT_BUILD_ID,
        currentBuiltAt: CURRENT_BUILT_AT,
        remoteVersion,
        needRefresh,
        bannerDismissed,
        deferredUntilMatchEnds,
        offlineReady,
        isUpdating,
        swRegistered,
        checkStatus,
        checkMessage,
        lastCheckedAt,
        checkForUpdates,
        applyUpdate,
        scheduleUpdateAfterMatch,
        cancelDeferredUpdate,
        dismissBanner,
      }}
    >
      {children}
    </PWAContext.Provider>
  );
};

export function usePWAUpdate(): PWAContextValue {
  const ctx = useContext(PWAContext);
  if (!ctx) {
    throw new Error('usePWAUpdate must be used inside a PWAProvider');
  }
  return ctx;
}
