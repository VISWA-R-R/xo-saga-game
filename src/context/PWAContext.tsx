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
  offlineReady: boolean;
  isUpdating: boolean;
  swRegistered: boolean;
  checkStatus: UpdateCheckStatus;
  checkMessage: string;
  lastCheckedAt: number | null;
  checkForUpdates: () => Promise<UpdateCheckStatus>;
  applyUpdate: () => Promise<void>;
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
      if (!contentType.includes('application/json') && !contentType.includes('text/json')) {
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

export const PWAProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [swRegistered, setSwRegistered] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState<DeployedVersionInfo | null>(
    null
  );
  const [checkStatus, setCheckStatus] = useState<UpdateCheckStatus>('idle');
  const [checkMessage, setCheckMessage] = useState(
    'Checks against the deployed server on startup and periodically.'
  );
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);

  const updateSWRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(
    null
  );
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const swWaitingRef = useRef(false);
  const lastCheckStartRef = useRef(0);
  const inFlightCheckRef = useRef<Promise<UpdateCheckStatus> | null>(null);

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
            ? 'Update available and downloaded locally. Ready to apply.'
            : 'Could not check: you are offline. Connect to the internet to check for updates.'
        );
        setLastCheckedAt(Date.now());
        return nextStatus;
      }

      lastCheckStartRef.current = Date.now();
      setCheckStatus('checking');
      setCheckMessage('Checking deployed version...');

      // Ask the browser's Service Worker to check sw.js if registered
      const reg = registrationRef.current;
      if (reg) {
        try {
          await reg.update();
          if (reg.waiting) {
            swWaitingRef.current = true;
          }
        } catch {
          // Ignore SW update check failure and continue with version endpoint check
        }
      }

      try {
        const deployed = await fetchDeployedVersion();
        setRemoteVersion(deployed);
        setLastCheckedAt(Date.now());

        const versionChanged =
          deployed.buildId !== CURRENT_BUILD_ID &&
          CURRENT_BUILD_ID !== 'dev';

        if (swWaitingRef.current || versionChanged) {
          markUpdateDetected(deployed);
          return 'update_available';
        }

        setNeedRefresh(false);
        setCheckStatus('up_to_date');
        setCheckMessage(
          `No update available — running latest build (v${CURRENT_VERSION}).`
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
          'Could not check for updates right now. Verify your connection and try again.'
        );
        return 'error';
      }
    };

    const promise = run().finally(() => {
      inFlightCheckRef.current = null;
    });
    inFlightCheckRef.current = promise;
    return promise;
  }, [markUpdateDetected]);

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
      },
      onRegisterError() {
        setSwRegistered(false);
      },
    });

    updateSWRef.current = updateSW;

    // Startup version check once initial render settles
    const startupTimer = window.setTimeout(() => {
      void checkForUpdates();
    }, 1200);

    // Periodic check every 5 minutes when online & tab visible
    const intervalId = window.setInterval(() => {
      if (
        document.visibilityState === 'visible' &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        void checkForUpdates();
      }
    }, 5 * 60 * 1000);

    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastCheckStartRef.current > 30_000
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
  }, [checkForUpdates, markUpdateDetected]);

  const applyUpdate = useCallback(async () => {
    if (!needRefresh) return;
    setIsUpdating(true);

    try {
      const reg = registrationRef.current;
      if (reg && !reg.waiting) {
        await reg.update().catch(() => undefined);
        // Give newly found waiting worker a brief moment to install
        await new Promise((resolve) => window.setTimeout(resolve, 450));
      }

      if (reg?.waiting || swWaitingRef.current) {
        if (updateSWRef.current) {
          // Reload fallback in case controllerchange is delayed
          window.setTimeout(() => {
            window.location.reload();
          }, 2200);
          await updateSWRef.current(true);
          return;
        }
      }

      // If no SW waiting (e.g. version endpoint detected newer build before SW cached it),
      // clear Workbox runtime/precache entries if present so fresh HTML/assets load cleanly
      if ('caches' in window) {
        const keys = await caches.keys().catch(() => []);
        await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
      }
      window.location.reload();
    } catch {
      window.location.reload();
    }
  }, [needRefresh]);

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
        offlineReady,
        isUpdating,
        swRegistered,
        checkStatus,
        checkMessage,
        lastCheckedAt,
        checkForUpdates,
        applyUpdate,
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
