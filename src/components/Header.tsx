import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  HelpCircle,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePWAUpdate } from '../context/PWAContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

export type HubSection = 'hub' | 'campaign' | 'leaderboard';

interface HeaderProps {
  isOnline: boolean;
  muted: boolean;
  onToggleMute: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  activeNav: HubSection | 'playing';
  hasActiveMatch: boolean;
  onNavigate: (section: HubSection) => void;
  onSwitchAccount: () => void;
}

const NAV_ITEMS: ReadonlyArray<{ id: HubSection; label: string }> = [
  { id: 'hub', label: 'Game Hub' },
  { id: 'campaign', label: 'Campaign' },
  { id: 'leaderboard', label: 'Leaderboard' },
];

export const Header: React.FC<HeaderProps> = ({
  isOnline,
  muted,
  onToggleMute,
  reducedMotion,
  onToggleReducedMotion,
  activeNav,
  hasActiveMatch,
  onNavigate,
  onSwitchAccount,
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    isInIframe,
    install,
  } = usePWAInstall();
  const {
    currentVersion,
    currentBuildId,
    needRefresh,
    deferredUntilMatchEnds,
    isUpdating,
    swRegistered,
    checkStatus,
    checkMessage,
    lastCheckedAt,
    checkForUpdates,
    applyUpdate,
    scheduleUpdateAfterMatch,
  } = usePWAUpdate();
  const { activePlayer, authBusy } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [confirmActiveMatchUpdate, setConfirmActiveMatchUpdate] =
    useState(false);

  // Close mobile drawer when navigating
  const handleSelectNav = (section: HubSection) => {
    setMobileMenuOpen(false);
    onNavigate(section);
  };

  // Close mobile menu on Escape
  useEffect(() => {
    if (!mobileMenuOpen && !showSettings && !showInstallGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setShowSettings(false);
        setShowInstallGuide(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, showInstallGuide, showSettings]);

  const handleInstallAction = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setShowInstallGuide(true);
      }
      return;
    }
    setShowInstallGuide(true);
  };

  const handleTriggerUpdate = () => {
    setMobileMenuOpen(false);
    setShowSettings(false);
    if (hasActiveMatch) {
      setConfirmActiveMatchUpdate(true);
      return;
    }
    void applyUpdate();
  };

  const formattedLastChecked = lastCheckedAt
    ? new Date(lastCheckedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <>
      <header className="w-full border-b border-[#1E2430] bg-[#0E1117]/95 backdrop-blur-sm sticky top-0 z-30">
        {/* Desktop & Tablet Header (>= md) */}
        <div className="hidden md:flex mx-auto max-w-6xl items-center justify-between gap-4 px-5 lg:px-6 py-3">
          {/* Left: Brand + Primary Navigation */}
          <div className="flex items-center gap-5 lg:gap-7 min-w-0">
            <button
              type="button"
              onClick={() => handleSelectNav('hub')}
              className="font-display text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-md px-1 -ml-1"
            >
              XO Saga
            </button>

            <nav
              aria-label="Primary Navigation"
              className="flex items-center gap-4 lg:gap-5 text-sm font-medium"
            >
              {NAV_ITEMS.map((item) => {
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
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

          {/* Right: Connectivity, Install/Installed, Update, Settings, Audio/Motion, Account */}
          <div className="flex items-center gap-2 shrink-0">
            <span
              className="hidden xl:inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-zinc-400 whitespace-nowrap shrink-0"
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

            {needRefresh && (
              <button
                type="button"
                disabled={isUpdating}
                onClick={handleTriggerUpdate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-2 text-xs font-bold text-zinc-950 hover:brightness-110 disabled:opacity-60 transition-all min-h-[38px] whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{isUpdating ? 'Updating...' : 'Update available'}</span>
              </button>
            )}

            {isInstalled ? (
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                title="Running as an installed app"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors min-h-[38px] whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden lg:inline">App installed</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleInstallAction()}
                aria-label={
                  isInstallable
                    ? 'Install App'
                    : 'How to install XO Saga as an app'
                }
                title={
                  isInstallable
                    ? 'Install XO Saga as an app'
                    : 'View install instructions for this browser'
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap shrink-0 ${
                  isInstallable
                    ? 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25'
                    : 'border-[#262E3E] bg-[#141822] text-zinc-200 hover:bg-[#1C2230]'
                }`}
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isInstallable ? 'Install App' : 'Install Guide'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              aria-label="Settings and app updates"
              title="Settings & Check for updates"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262E3E] bg-[#141822] px-2.5 py-2 text-xs font-medium text-zinc-200 hover:bg-[#1C2230] transition-colors min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap shrink-0"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
              <span className="hidden lg:inline">Settings</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={muted}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              title={muted ? 'Sound Off' : 'Sound On'}
              className="inline-flex items-center justify-center rounded-lg border border-[#262E3E] bg-[#141822] p-2 text-zinc-200 hover:bg-[#1C2230] transition-colors min-h-[38px] min-w-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] shrink-0"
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
              className={`inline-flex items-center justify-center rounded-lg border p-2 transition-colors min-h-[38px] min-w-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] shrink-0 ${
                reducedMotion
                  ? 'border-white bg-white text-zinc-950'
                  : 'border-[#262E3E] bg-[#141822] text-zinc-200 hover:bg-[#1C2230]'
              }`}
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Player Summary + Sign Out */}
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
              <div className="hidden xl:block text-left min-w-0 max-w-[110px]">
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#262E3E] bg-[#141822] px-2.5 py-2 text-xs font-medium text-zinc-200 hover:bg-[#1C2230] disabled:opacity-50 transition-colors min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden lg:inline">
                  {activePlayer.mode === 'signed_in' ? 'Sign out' : 'Account'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Header (< md): Zero Overlap, Dedicated Menu Button */}
        <div className="flex md:hidden items-center justify-between gap-2 px-4 py-2.5">
          <button
            type="button"
            onClick={() => handleSelectNav('hub')}
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-md px-1 -ml-1"
          >
            XO Saga
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {!isOnline && (
              <span
                className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-300"
                aria-label="Offline mode"
              >
                <WifiOff className="w-3 h-3" aria-hidden="true" />
                <span>Offline</span>
              </span>
            )}

            {needRefresh && (
              <button
                type="button"
                disabled={isUpdating}
                onClick={handleTriggerUpdate}
                className="inline-flex items-center gap-1 rounded-lg bg-[#38BDF8] px-2.5 py-1.5 text-xs font-bold text-zinc-950 min-h-[38px] whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Update</span>
              </button>
            )}

            {!needRefresh && !isInstalled && isInstallable && (
              <button
                type="button"
                onClick={() => void handleInstallAction()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/60 bg-[#38BDF8]/15 px-2.5 py-1.5 text-xs font-bold text-[#38BDF8] min-h-[38px] whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Install</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              className="inline-flex items-center justify-center rounded-lg border border-[#262E3E] bg-[#141822] p-2 text-white hover:bg-[#1C2230] transition-colors min-h-[42px] min-w-[42px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Slide-Down Drawer */}
        {mobileMenuOpen && (
          <div
            id="mobile-nav-drawer"
            className="md:hidden border-t border-[#1E2430] bg-[#0F131B] px-4 py-4 space-y-4 max-h-[82vh] overflow-y-auto"
          >
            {/* Primary Navigation */}
            <nav aria-label="Mobile Navigation" className="grid grid-cols-1 gap-1.5">
              {NAV_ITEMS.map((item) => {
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-semibold transition-colors min-h-[44px] ${
                      isActive
                        ? 'bg-[#1B2232] text-white border border-[#38BDF8]/50'
                        : 'bg-[#131720] text-zinc-300 border border-[#222836] hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="text-[11px] font-bold text-[#FF4D5A]">
                        Active
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* App Install & Updates */}
            <div className="rounded-xl border border-[#222836] bg-[#131720] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-zinc-300">App &amp; Updates</span>
                <span className="font-mono-nums text-zinc-400">
                  v{currentVersion}
                </span>
              </div>

              {needRefresh && (
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={handleTriggerUpdate}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-xs font-bold text-zinc-950 min-h-[42px]"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${isUpdating ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {isUpdating ? 'Updating...' : 'Update available — Update now'}
                  </span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                {isInstalled ? (
                  <div className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-xs font-semibold text-emerald-300 min-h-[42px]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>App installed</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void handleInstallAction();
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold min-h-[42px] ${
                      isInstallable
                        ? 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-[#38BDF8]'
                        : 'border-[#2A3244] bg-[#181E2B] text-zinc-200'
                    }`}
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{isInstallable ? 'Install App' : 'How to Install'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowSettings(true);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#2A3244] bg-[#181E2B] px-3 py-2.5 text-xs font-semibold text-zinc-200 min-h-[42px]"
                >
                  <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Check Updates</span>
                </button>
              </div>
            </div>

            {/* Sound & Reduced Motion */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                aria-pressed={muted}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#222836] bg-[#131720] px-3 py-2.5 text-xs font-semibold text-zinc-200 min-h-[44px]"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                )}
                <span>{muted ? 'Sound: Off' : 'Sound: On'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleReducedMotion}
                aria-pressed={reducedMotion}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold min-h-[44px] ${
                  reducedMotion
                    ? 'border-white bg-white text-zinc-950'
                    : 'border-[#222836] bg-[#131720] text-zinc-200'
                }`}
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{reducedMotion ? 'Motion: Reduced' : 'Motion: Full'}</span>
              </button>
            </div>

            {/* Account Summary & Sign Out */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#222836] bg-[#131720] p-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {activePlayer.photoURL ? (
                  <img
                    src={activePlayer.photoURL}
                    alt={activePlayer.displayName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border border-[#30394D] shrink-0"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="w-8 h-8 rounded-full bg-[#202736] border border-[#30394D] text-white text-xs font-bold flex items-center justify-center shrink-0"
                  >
                    {activePlayer.displayName.charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">
                    {activePlayer.displayName}
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate">
                    {activePlayer.mode === 'signed_in'
                      ? 'Signed in · Cloud Synced'
                      : 'Guest · Saved on Device'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={authBusy}
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSwitchAccount();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2D3548] bg-[#1A202E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#232B3D] disabled:opacity-50 min-h-[40px] shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {activePlayer.mode === 'signed_in' ? 'Sign out' : 'Account'}
                </span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Settings & App Updates Modal */}
      {showSettings && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#262E3E] bg-[#131720] p-5 sm:p-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3">
              <h2
                id="settings-modal-title"
                className="font-display text-lg font-bold text-white"
              >
                Settings &amp; App Updates
              </h2>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                aria-label="Close settings"
                className="rounded-lg border border-[#262E3E] bg-[#181E2B] p-1.5 text-zinc-300 hover:text-white min-h-[36px] min-w-[36px] flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Deployed Version & Real Update Check */}
            <section className="rounded-xl border border-[#232A3A] bg-[#0D1017] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-white">App Version</p>
                  <p className="font-mono-nums text-[11px] text-zinc-400">
                    v{currentVersion} · {currentBuildId}
                  </p>
                </div>
                {formattedLastChecked && (
                  <span className="text-[11px] text-zinc-400">
                    Checked {formattedLastChecked}
                  </span>
                )}
              </div>

              <div
                role="status"
                aria-live="polite"
                className={`rounded-lg border px-3 py-2.5 text-xs leading-relaxed ${
                  checkStatus === 'update_available' || needRefresh
                    ? 'border-[#38BDF8]/50 bg-[#38BDF8]/10 text-[#BAE6FD]'
                    : checkStatus === 'up_to_date'
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                      : checkStatus === 'error'
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                        : 'border-[#252D3D] bg-[#131720] text-zinc-300'
                }`}
              >
                <p className="font-semibold">
                  {checkStatus === 'checking'
                    ? 'Checking for updates...'
                    : deferredUntilMatchEnds && hasActiveMatch
                      ? 'Update queued for after this match'
                      : needRefresh || checkStatus === 'update_available'
                        ? 'Update available'
                        : checkStatus === 'up_to_date'
                          ? 'You’re up to date'
                          : checkStatus === 'error'
                            ? 'Could not check for updates'
                            : 'Version check ready'}
                </p>
                <p className="mt-0.5 text-[11px] opacity-90">{checkMessage}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={checkStatus === 'checking' || isUpdating}
                  onClick={() => void checkForUpdates()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#2D3548] bg-[#1A202E] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#232B3D] disabled:opacity-50 min-h-[42px]"
                >
                  {checkStatus === 'checking' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>Check for updates</span>
                </button>

                {needRefresh && (
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={handleTriggerUpdate}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#38BDF8] px-3.5 py-2.5 text-xs font-bold text-zinc-950 hover:brightness-110 disabled:opacity-50 min-h-[42px]"
                  >
                    <span>{isUpdating ? 'Updating...' : 'Update now'}</span>
                  </button>
                )}
              </div>

              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Updates appear only after a newer build is deployed to this
                address and your device can reach it.
              </p>
            </section>

            {/* Install Status & Offline Shell */}
            <section className="rounded-xl border border-[#232A3A] bg-[#0D1017] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-white">App Installation</p>
                <span className="text-[11px] text-zinc-400">
                  {swRegistered ? 'Offline cache active' : 'Browser session'}
                </span>
              </div>

              {isInstalled ? (
                <p className="flex items-center gap-2 text-xs text-emerald-300 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    XO Saga is installed and running in standalone app mode.
                  </span>
                </p>
              ) : isInstallable ? (
                <div className="space-y-2">
                  <p className="text-xs text-zinc-300">
                    Your browser supports direct PWA installation for offline
                    Local, Bot, and Campaign play.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettings(false);
                      void handleInstallAction();
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-xs font-bold text-zinc-950 hover:brightness-110 min-h-[42px]"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Install App</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-zinc-300">
                    {isInIframe
                      ? 'Installation is disabled inside an embedded frame. Open the deployed URL in its own browser tab.'
                      : 'Install from your browser menu if no install prompt appears automatically.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettings(false);
                      setShowInstallGuide(true);
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#2D3548] bg-[#1A202E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#232B3D] min-h-[42px]"
                  >
                    <HelpCircle className="w-4 h-4" aria-hidden="true" />
                    <span>View Browser Install Steps</span>
                  </button>
                </div>
              )}
            </section>

            {/* Audio & Motion Toggles */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onToggleMute}
                aria-pressed={muted}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#262E3E] bg-[#0D1017] px-3 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-[#171C28] min-h-[42px]"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                )}
                <span>{muted ? 'Sound: Off' : 'Sound: On'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleReducedMotion}
                aria-pressed={reducedMotion}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#262E3E] bg-[#0D1017] px-3 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-[#171C28] min-h-[42px]"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{reducedMotion ? 'Motion: Reduced' : 'Motion: Full'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Install Guide Modal (accurate per-device browser instructions) */}
      {showInstallGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#262E3E] bg-[#131720] p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h2
              id="pwa-install-guide-title"
              className="font-display text-lg font-bold text-white"
            >
              Install XO Saga as a Web App
            </h2>

            {isInIframe && (
              <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200 leading-relaxed flex items-start gap-2">
                <ExternalLink className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  You are viewing XO Saga inside an embedded preview frame.
                  Browsers block PWA install prompts inside iframes—open the
                  deployed HTTPS URL directly in a browser tab first.
                </span>
              </div>
            )}

            <p className="mt-3 text-xs sm:text-sm text-zinc-300 leading-relaxed">
              When your browser does not expose an automatic install prompt,
              install XO Saga directly from the browser menu so Local, Bot, and
              Campaign modes launch like an app and work offline.
            </p>

            <div className="mt-4 space-y-3 text-xs sm:text-sm text-zinc-200">
              {isIOS ? (
                <div className="rounded-xl border border-[#252E42] bg-[#0D1017] p-3">
                  <p className="font-semibold text-white">iPhone / iPad Safari</p>
                  <p className="mt-1 text-zinc-300">
                    1. Tap the <strong>Share</strong> icon in Safari&apos;s
                    toolbar.
                    <br />
                    2. Scroll down and tap <strong>Add to Home Screen</strong>.
                  </p>
                </div>
              ) : isAndroid ? (
                <div className="rounded-xl border border-[#252E42] bg-[#0D1017] p-3">
                  <p className="font-semibold text-white">
                    Android Chrome / Edge
                  </p>
                  <p className="mt-1 text-zinc-300">
                    1. Tap the <strong>⋮ menu</strong> at the top-right of your
                    browser.
                    <br />
                    2. Choose <strong>Install app</strong> (or{' '}
                    <strong>Add to Home screen</strong>).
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
                      of the address bar, or open the browser{' '}
                      <strong>⋮ / ⋯ menu</strong> →{' '}
                      <strong>Install XO Saga</strong>.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#252E42] bg-[#0D1017] p-3">
                    <p className="font-semibold text-white">
                      Mobile (Android / iOS)
                    </p>
                    <p className="mt-1 text-zinc-300">
                      Android Chrome: <strong>⋮ → Install app</strong> (or{' '}
                      <strong>Add to Home screen</strong>).
                      <br />
                      iOS Safari: <strong>Share → Add to Home Screen</strong>.
                    </p>
                  </div>
                </>
              )}
            </div>

            <p className="mt-3 text-[11px] text-zinc-400 leading-relaxed">
              Note: This installs XO Saga as a Progressive Web App (PWA) from
              your browser; it does not create a Google Play Store listing or
              native Android APK.
            </p>

            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className="mt-5 w-full rounded-xl bg-white py-2.5 text-sm font-bold text-zinc-950 hover:bg-zinc-100 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Active Match Guard Modal if Update clicked from Header/Settings mid-match */}
      {confirmActiveMatchUpdate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="header-update-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#2A3346] bg-[#131720] p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300 shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="header-update-confirm-title"
                  className="font-display text-lg font-bold text-white"
                >
                  Update after your active match?
                </h2>
                <p className="mt-1.5 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  Applying this update reloads XO Saga to load the new release.
                  Your saved Campaign levels, Career points, and Leaderboard
                  stay safe, while the current active board will reset.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmActiveMatchUpdate(false);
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
                  setConfirmActiveMatchUpdate(false);
                  void applyUpdate();
                }}
                className="w-full rounded-xl border border-[#2D3548] bg-[#1A202E] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#232B3D] disabled:opacity-60 min-h-[42px]"
              >
                {isUpdating ? 'Updating...' : 'Update & Reload Now'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmActiveMatchUpdate(false)}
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
