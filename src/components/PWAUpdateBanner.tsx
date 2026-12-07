import React, { useState } from 'react';
import { AlertTriangle, RefreshCw, X } from 'lucide-react';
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
    isUpdating,
    remoteVersion,
    applyUpdate,
    dismissBanner,
  } = usePWAUpdate();
  const [confirmActiveMatch, setConfirmActiveMatch] = useState(false);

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
            <RefreshCw
              className={`w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5 sm:mt-0 ${
                isUpdating ? 'animate-spin' : ''
              }`}
              aria-hidden="true"
            />
            <p className="text-zinc-100 leading-snug">
              <strong className="font-semibold text-white">
                Update available
                {remoteVersion ? ` (v${remoteVersion.version})` : ''}:
              </strong>{' '}
              A newer version of XO Saga is deployed. Reloading applies it while
              keeping your saved progress.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
                  Update after your active match?
                </h2>
                <p className="mt-1.5 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  Applying this update reloads XO Saga to load the new release.
                  Your saved Campaign levels, Career points, and Leaderboard
                  stay intact, while the current active board will reset.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmActiveMatch(false)}
                className="rounded-xl border border-[#2D3548] bg-[#1A202E] px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-200 hover:bg-[#232B3D] min-h-[42px]"
              >
                Finish Match First
              </button>
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => {
                  setConfirmActiveMatch(false);
                  void applyUpdate();
                }}
                className="rounded-xl bg-[#38BDF8] px-4 py-2.5 text-xs sm:text-sm font-bold text-zinc-950 hover:brightness-110 disabled:opacity-60 min-h-[42px]"
              >
                {isUpdating ? 'Updating...' : 'Update & Reload Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
