import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Clock, RefreshCw, X } from 'lucide-react';
import { usePWAUpdate } from '../context/PWAContext';

interface PWAUpdateBannerProps {
  hasActiveMatch: boolean;
}

export const PWAUpdateBanner: React.FC<PWAUpdateBannerProps> = ({
  hasActiveMatch,
}) => {
  const {
    needRefresh,
    bannerDismissed,
    deferredUntilMatchEnds,
    isUpdating,
    remoteVersion,
    applyUpdate,
    scheduleUpdateAfterMatch,
    cancelDeferredUpdate,
    dismissBanner,
  } = usePWAUpdate();
  const [confirmActiveMatch, setConfirmActiveMatch] = useState(false);
  const prevMatchActiveRef = useRef(hasActiveMatch);

  // Automatically apply deferred update as soon as the active match ends
  useEffect(() => {
    const wasActive = prevMatchActiveRef.current;
    prevMatchActiveRef.current = hasActiveMatch;
    if (wasActive && !hasActiveMatch && deferredUntilMatchEnds && needRefresh) {
      void applyUpdate();
    }
  }, [applyUpdate, deferredUntilMatchEnds, hasActiveMatch, needRefresh]);

  // Never show an update banner unless a real newer version or waiting SW is detected
  if (!needRefresh || bannerDismissed) {
    return null;
  }

  const handleUpdateClick = () => {
    if (hasActiveMatch) {
      setConfirmActiveMatch(true);
      return;
    }
    void applyUpdate();
  };

  return (
    <>
      <div
        role="region"
        aria-label="App Update Available"
        className="w-full border-b border-[#38BDF8]/40 bg-[#111B2B] text-white"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-2.5 text-xs sm:text-sm">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
            {deferredUntilMatchEnds && hasActiveMatch ? (
              <Clock
                className="w-4 h-4 text-amber-300 shrink-0 mt-0.5 sm:mt-0"
                aria-hidden="true"
              />
            ) : (
              <RefreshCw
                className={`w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5 sm:mt-0 ${
                  isUpdating ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              />
            )}
            <p className="text-zinc-100 leading-snug">
              {deferredUntilMatchEnds && hasActiveMatch ? (
                <>
                  <strong className="font-semibold text-amber-200">
                    Update queued:
                  </strong>{' '}
                  XO Saga will refresh automatically when this match ends. Saved
                  progress stays intact.
                </>
              ) : (
                <>
                  <strong className="font-semibold text-white">
                    Update available
                    {remoteVersion ? ` (v${remoteVersion.version})` : ''}:
                  </strong>{' '}
                  A newer version of XO Saga is deployed. Reloading updates the
                  app while keeping your saved progress.
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {deferredUntilMatchEnds && hasActiveMatch ? (
              <button
                type="button"
                onClick={cancelDeferredUpdate}
                className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 transition-colors min-h-[36px] whitespace-nowrap"
              >
                Cancel Auto-Update
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={handleUpdateClick}
                  className="rounded-lg bg-[#38BDF8] px-3.5 py-1.5 text-xs font-bold text-zinc-950 hover:brightness-110 disabled:opacity-60 transition-all min-h-[36px] whitespace-nowrap"
                >
                  {isUpdating ? 'Updating...' : 'Update now'}
                </button>
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={dismissBanner}
                  aria-label="Dismiss update banner for now"
                  className="inline-flex items-center justify-center rounded-lg border border-[#2C3B52] bg-[#162235] p-1.5 text-zinc-300 hover:text-white transition-colors min-h-[36px] min-w-[36px]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {confirmActiveMatch && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-update-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#2A3346] bg-[#131720] p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300 shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="pwa-update-confirm-title"
                  className="font-display text-lg font-bold text-white"
                >
                  Update after this match?
                </h2>
                <p className="mt-1.5 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  Updating refreshes XO Saga to load the new release. Your saved
                  scores, account data, and campaign progress are preserved,
                  while the current in-progress board will reset if you reload
                  now.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmActiveMatch(false);
                  scheduleUpdateAfterMatch();
                }}
                className="w-full rounded-xl bg-[#38BDF8] px-4 py-2.5 text-xs sm:text-sm font-bold text-zinc-950 hover:brightness-110 min-h-[42px]"
              >
                Update When Match Ends
              </button>
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => {
                  setConfirmActiveMatch(false);
                  void applyUpdate();
                }}
                className="w-full rounded-xl border border-[#2D3548] bg-[#1A202E] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#232B3D] disabled:opacity-60 min-h-[42px]"
              >
                {isUpdating ? 'Updating...' : 'Update & Reload Now'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmActiveMatch(false)}
                className="w-full rounded-xl px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 min-h-[38px]"
              >
                Decide Later
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
