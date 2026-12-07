import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { registerSW } from 'virtual:pwa-register';

interface PWAContextValue {
  needRefresh: boolean;
  offlineReady: boolean;
  isUpdating: boolean;
  applyUpdate: () => Promise<void>;
  dismissUpdate: () => void;
  dismissOfflineReady: () => void;
}

const PWAContext = createContext<PWAContextValue | null>(null);

export const PWAProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const updateSWRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(
    null
  );
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true);
      },
      onOfflineReady() {
        setOfflineReady(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        registrationRef.current = registration;
      },
      onRegisterError() {
        // Ignore service worker registration errors in unsupported contexts
      },
    });

    updateSWRef.current = updateSW;

    // Check for newly deployed builds when user returns to tab or periodically while online
    const checkForUpdate = () => {
      if (
        typeof navigator !== 'undefined' &&
        !navigator.onLine
      ) {
        return;
      }
      const reg = registrationRef.current;
      if (reg) {
        void reg.update().catch(() => undefined);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate();
      }
    };

    const intervalId = window.setInterval(checkForUpdate, 60 * 60 * 1000);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const applyUpdate = useCallback(async () => {
    if (!updateSWRef.current || !needRefresh) return;
    setIsUpdating(true);
    try {
      await updateSWRef.current(true);
    } catch {
      setIsUpdating(false);
    }
  }, [needRefresh]);

  const dismissUpdate = useCallback(() => {
    setNeedRefresh(false);
  }, []);

  const dismissOfflineReady = useCallback(() => {
    setOfflineReady(false);
  }, []);

  return (
    <PWAContext.Provider
      value={{
        needRefresh,
        offlineReady,
        isUpdating,
        applyUpdate,
        dismissUpdate,
        dismissOfflineReady,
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
