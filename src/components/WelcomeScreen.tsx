import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  HardDrive,
  Loader2,
  ShieldCheck,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GoogleMark } from './GoogleMark';
import { MarkGlyph } from './MarkGlyph';

interface WelcomeScreenProps {
  isOnline: boolean;
  onAuthComplete: (mode: 'guest' | 'signed_in') => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  isOnline,
  onAuthComplete,
}) => {
  const {
    activePlayer,
    authBusy,
    authError,
    clearAuthError,
    signUpWithGoogle,
    logInWithGoogle,
    continueAsGuest,
  } = useAuth();

  const [guestName, setGuestName] = useState<string>(
    activePlayer.mode === 'guest' ? activePlayer.displayName : 'Guest Player'
  );
  const [guestNameError, setGuestNameError] = useState<string | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);

  const handleSignUp = async () => {
    clearAuthError();
    const ok = await signUpWithGoogle();
    if (ok) onAuthComplete('signed_in');
  };

  const handleLogIn = async () => {
    clearAuthError();
    const ok = await logInWithGoogle();
    if (ok) onAuthComplete('signed_in');
  };

  const handleGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guestName.trim();
    if (!trimmed) {
      setGuestNameError('Enter a player name or keep "Guest Player".');
      return;
    }
    if (trimmed.length > 40) {
      setGuestNameError('Display name must be 40 characters or fewer.');
      return;
    }
    setGuestNameError(null);
    continueAsGuest(trimmed);
    onAuthComplete('guest');
  };

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F4F6FA] flex flex-col justify-center px-4 sm:px-6 py-8 sm:py-12">
      <main className="mx-auto w-full max-w-5xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Column: XO Saga Brand + Hero Visual */}
          <section className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-[#232936] bg-[#131720] p-6 sm:p-8">
            <div>
              <div className="flex items-center justify-between gap-4">
                <span className="font-display text-2xl font-extrabold tracking-tight text-white">
                  XO Saga
                </span>
                <span className="text-xs font-medium text-zinc-400">
                  {isOnline ? 'Online & Offline Ready' : 'Offline Mode Active'}
                </span>
              </div>

              <h1
                className="mt-6 font-display font-extrabold tracking-tight text-white text-balance leading-[1.08]"
                style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)' }}
              >
                Three in a row. Twenty stages to master.
              </h1>

              <p className="mt-3 text-sm sm:text-base text-zinc-300 leading-relaxed">
                Play classic local two-player, battle adaptive bots, climb the
                20-level Championship, or challenge friends online via room
                codes.
              </p>
            </div>

            <div className="mt-6 overflow-hidden rounded-xl border border-[#252C3B] bg-[#0E1117] aspect-[4/3]">
              {!heroImgError ? (
                <img
                  src="/src/assets/images/hero_xo_saga_1796622040024.jpg"
                  alt="Handcrafted 3 by 3 Tic-Tac-Toe board with red X and blue O pieces"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover opacity-95"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6">
                  <div className="grid grid-cols-3 gap-2.5 w-44 aspect-square">
                    {(['X', null, 'O', null, 'X', null, 'O', null, 'X'] as const).map(
                      (mark, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-center rounded-lg bg-[#171C27] border border-[#283042]"
                        >
                          {mark && (
                            <span
                              className={
                                mark === 'X' ? 'text-[#FF4D5A]' : 'text-[#38BDF8]'
                              }
                            >
                              <MarkGlyph mark={mark} className="w-8 h-8" strokeWidth={11} />
                            </span>
                          )}
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Right Column: Sign up / Log in / Continue as Guest */}
          <section
            aria-label="Choose how to enter XO Saga"
            className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-[#232936] bg-[#131720] p-6 sm:p-8"
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Welcome to XO Saga
              </h2>
              <p className="mt-1.5 text-sm text-zinc-300 leading-relaxed">
                Sign in with Google to sync progress and join the Global
                Leaderboard, or jump right in as a Guest.
              </p>

              {/* Google Auth Option */}
              <div className="mt-6 rounded-xl border border-[#262E3E] bg-[#181D29] p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Google Account
                    </h3>
                    <p className="mt-1 text-xs text-zinc-300 leading-relaxed">
                      Signed-in progress syncs across sessions and unlocks the
                      shared Global Leaderboard.
                    </p>
                  </div>
                  <ShieldCheck
                    className="w-5 h-5 text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                </div>

                {!isOnline && (
                  <div
                    role="status"
                    className="mt-3 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
                  >
                    <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      Offline detected. Connect to the internet to Sign up or
                      Log in with Google.
                    </span>
                  </div>
                )}

                {authError && (
                  <div
                    role="alert"
                    className="mt-3 flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{authError}</span>
                  </div>
                )}

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={!isOnline || authBusy}
                    onClick={() => void handleSignUp()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-zinc-950 hover:bg-zinc-100 disabled:opacity-45 disabled:cursor-not-allowed transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap"
                  >
                    {authBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <GoogleMark className="w-4 h-4 shrink-0" />
                    )}
                    <span>Sign up</span>
                  </button>

                  <button
                    type="button"
                    disabled={!isOnline || authBusy}
                    onClick={() => void handleLogIn()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#30394D] bg-[#202736] px-4 py-3 text-sm font-bold text-white hover:bg-[#273042] disabled:opacity-45 disabled:cursor-not-allowed transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap"
                  >
                    {authBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <GoogleMark className="w-4 h-4 shrink-0" />
                    )}
                    <span>Log in</span>
                  </button>
                </div>
              </div>

              {/* Continue as Guest Option */}
              <form
                onSubmit={handleGuestSubmit}
                noValidate
                className="mt-4 rounded-xl border border-[#262E3E] bg-[#181D29] p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Continue as Guest
                    </h3>
                    <p className="mt-1 text-xs text-zinc-300 leading-relaxed">
                      No account needed. Guest progress, levels, and Local
                      Leaderboard scores are saved on this device only.
                    </p>
                  </div>
                  <HardDrive
                    className="w-5 h-5 text-[#38BDF8] shrink-0"
                    aria-hidden="true"
                  />
                </div>

                <div className="mt-4">
                  <label
                    htmlFor="guest-name-input"
                    className="block text-xs font-semibold text-zinc-300"
                  >
                    Guest Display Name
                  </label>
                  <input
                    id="guest-name-input"
                    type="text"
                    maxLength={40}
                    value={guestName}
                    onChange={(e) => {
                      setGuestName(e.target.value);
                      if (guestNameError) setGuestNameError(null);
                    }}
                    placeholder="Guest Player"
                    aria-invalid={Boolean(guestNameError)}
                    aria-describedby={
                      guestNameError ? 'guest-name-error' : undefined
                    }
                    className="mt-1.5 w-full rounded-xl border border-[#2F374A] bg-[#10131A] px-3.5 py-2.5 text-sm font-medium text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                  />
                  {guestNameError && (
                    <p
                      id="guest-name-error"
                      role="alert"
                      className="mt-1.5 text-xs text-[#FF6B75]"
                    >
                      {guestNameError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF4D5A] to-[#E11D48] px-4 py-3 text-sm font-bold text-white hover:brightness-110 transition-all min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
                >
                  <UserCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Continue as Guest</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            </div>

            <p className="mt-5 text-xs text-zinc-400 leading-relaxed">
              Local Two-Player and Bot matches work offline anytime. Online
              Multiplayer and Google Sync require an internet connection.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
};
