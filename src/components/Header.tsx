import React, { useState } from 'react';
import {
  Download,
  HelpCircle,
  LogOut,
  Sparkles,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

export type HubSection = 'hub' | 'campaign' | 'leaderboard';

interface HeaderProps {
  isOnline: boolean;
  muted: boolean;
  onToggleMute: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  activeNav: HubSection | 'playing';
  onNavigate: (section: HubSection) => void;
  onSwitchAccount: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isOnline,
  muted,
  onToggleMute,
  reducedMotion,
  onToggleReducedMotion,
  activeNav,
  onNavigate,
  onSwitchAccount,
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } =
    usePWAInstall();
  const { activePlayer, authBusy } = useAuth();
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  return (
    <>
      <header className="w-full border-b border-[#1E2430] bg-[#0E1117]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 sm:gap-6 px-4 sm:px-6 py-3">
          {/* Brand + Primary Navigation */}
          <div className="flex items-center gap-4 sm:gap-7 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('hub')}
              className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-md px-1 -ml-1"
            >
              XO Saga
            </button>

            <nav
              aria-label="Primary Navigation"
              className="flex items-center gap-2 sm:gap-5 text-xs sm:text-sm font-medium"
            >
              {(
                [
                  { id: 'hub', label: 'Game Hub' },
                  { id: 'campaign', label: 'Campaign' },
                  { id: 'leaderboard', label: 'Leaderboard' },
                ] as const
              ).map((item) => {
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className={`whitespace-nowrap shrink-0 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded px-1.5 ${
                      isActive
                        ? 'text-white font-semibold underline decoration-[#FF4D5A] decoration-2 underline-offset-8'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right Controls & Account */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span
              className="hidden lg:inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-zinc-400 whitespace-nowrap shrink-0"
              aria-live="polite"
            >
              {isOnline ? (
                <>
                  <Wifi
                    className="w-3.5 h-3.5 text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>Online</span>
                </>
              ) : (
                <>
                  <WifiOff
                    className="w-3.5 h-3.5 text-amber-400"
                    aria-hidden="true"
                  />
                  <span>Offline</span>
                </>
              )}
            </span>

            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={muted}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              title={muted ? 'Sound Off' : 'Sound On'}
              className="inline-flex items-center justify-center rounded-lg border border-[#262E3E] bg-[#141822] p-2 text-zinc-200 hover:bg-[#1C2230] transition-colors min-h-[40px] min-w-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] shrink-0"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-zinc-500" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleReducedMotion}
              aria-pressed={reducedMotion}
              aria-label={
                reducedMotion
                  ? 'Reduced motion enabled. Click to enable animations'
                  : 'Animations enabled. Click to reduce motion'
              }
              title={reducedMotion ? 'Reduced motion is on' : 'Reduce motion'}
              className={`inline-flex items-center justify-center rounded-lg border p-2 transition-colors min-h-[40px] min-w-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] shrink-0 ${
                reducedMotion
                  ? 'border-white bg-white text-zinc-950'
                  : 'border-[#262E3E] bg-[#141822] text-zinc-200 hover:bg-[#1C2230]'
              }`}
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Show native Install App prompt button ONLY when supported & not already installed */}
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={() => void install()}
                aria-label="Install App"
                title="Install XO Saga as an app"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/60 bg-[#38BDF8]/15 px-2.5 py-2 text-xs font-bold text-[#38BDF8] hover:bg-[#38BDF8]/25 transition-colors min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Install App</span>
              </button>
            )}

            {/* When browser uses manual menu installation instead of beforeinstallprompt, offer a clear guide */}
            {!isInstalled && !isInstallable && (
              <button
                type="button"
                onClick={() => setShowInstallGuide(true)}
                aria-label="How to install XO Saga from browser menu"
                title="How to install XO Saga"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#262E3E] bg-[#141822] px-2.5 py-2 text-xs font-medium text-zinc-200 hover:bg-[#1C2230] transition-colors min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Install Guide</span>
              </button>
            )}

            {/* Player Summary + Switch / Sign Out */}
            <div className="flex items-center gap-2 pl-2 border-l border-[#262E3E] shrink-0">
              {activePlayer.photoURL ? (
                <img
                  src={activePlayer.photoURL}
                  alt={activePlayer.displayName}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-[#30394D] shrink-0"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="w-7 h-7 rounded-full bg-[#202736] border border-[#30394D] text-white text-xs font-bold flex items-center justify-center shrink-0"
                >
                  {activePlayer.displayName.charAt(0).toUpperCase()}
                </span>
              )}
              <div className="hidden md:block text-left min-w-0 max-w-[120px]">
                <p className="text-xs font-semibold text-white truncate">
                  {activePlayer.displayName}
                </p>
                <p className="text-[10px] text-zinc-400 truncate">
                  {activePlayer.mode === 'signed_in' ? 'Synced' : 'Guest · Local'}
                </p>
              </div>
              <button
                type="button"
                disabled={authBusy}
                onClick={onSwitchAccount}
                aria-label={
                  activePlayer.mode === 'signed_in'
                    ? 'Sign out'
                    : 'Switch account or sign in'
                }
                title={
                  activePlayer.mode === 'signed_in'
                    ? 'Sign out'
                    : 'Return to Welcome screen to Sign up or Log in'
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#262E3E] bg-[#141822] px-2.5 py-2 text-xs font-medium text-zinc-200 hover:bg-[#1C2230] disabled:opacity-50 transition-colors min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {activePlayer.mode === 'signed_in' ? 'Sign out' : 'Account'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {showInstallGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#262E3E] bg-[#131720] p-6 shadow-xl">
            <h2
              id="pwa-install-guide-title"
              className="font-display text-lg font-bold text-white"
            >
              Install XO Saga as a Web App
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-zinc-300 leading-relaxed">
              Your browser can install XO Saga from its menu so it opens in its
              own window and runs Local, Bot, and Campaign modes offline.
            </p>

            <div className="mt-4 space-y-3 text-xs sm:text-sm text-zinc-200">
              {isIOS ? (
                <div className="rounded-xl border border-[#252E42] bg-[#0D1017] p-3">
                  <p className="font-semibold text-white">iOS Safari</p>
                  <p className="mt-1 text-zinc-300">
                    Tap the <strong>Share</strong> icon in Safari&apos;s
                    toolbar, then choose <strong>Add to Home Screen</strong>.
                  </p>
                </div>
              ) : isAndroid ? (
                <div className="rounded-xl border border-[#252E42] bg-[#0D1017] p-3">
                  <p className="font-semibold text-white">
                    Android Browser Menu
                  </p>
                  <p className="mt-1 text-zinc-300">
                    Open your browser&apos;s <strong>⋮ menu</strong> and select{' '}
                    <strong>Install app</strong> or{' '}
                    <strong>Add to Home screen</strong>.
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-[#252E42] bg-[#0D1017] p-3">
                    <p className="font-semibold text-white">
                      Desktop (Chrome / Edge)
                    </p>
                    <p className="mt-1 text-zinc-300">
                      Click the <strong>Install</strong> icon on the right side
                      of the address bar, or open the browser menu and select{' '}
                      <strong>Install XO Saga</strong>.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#252E42] bg-[#0D1017] p-3">
                    <p className="font-semibold text-white">
                      Mobile (Android / iOS)
                    </p>
                    <p className="mt-1 text-zinc-300">
                      On Android Chrome tap <strong>⋮ → Install app</strong>. On
                      iPhone/iPad Safari tap{' '}
                      <strong>Share → Add to Home Screen</strong>.
                    </p>
                  </div>
                </>
              )}
            </div>

            <p className="mt-3 text-[11px] text-zinc-400 leading-relaxed">
              Note: This installs XO Saga directly from the web as a
              Progressive Web App (PWA) and does not create a Google Play Store
              listing or native Android APK.
            </p>

            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className="mt-5 w-full rounded-xl bg-white py-2.5 text-sm font-bold text-zinc-950 hover:bg-zinc-100 transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
