import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Crown,
  Edit3,
  Globe,
  HardDrive,
  Loader2,
  Lock,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  FriendlyFirestoreError,
  formatUserFacingFirestoreError,
} from '../firebase';
import { TOTAL_CAMPAIGN_LEVELS } from '../game/campaign';
import { LeaderboardEntryRecord } from '../storage/progressStore';

interface LeaderboardViewProps {
  isOnline: boolean;
  onBackToHub: () => void;
  onGoSignIn: () => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  isOnline,
  onBackToHub,
  onGoSignIn,
}) => {
  const {
    authReady,
    sessionMode,
    activePlayer,
    localLeaderboard,
    refreshLocalLeaderboard,
    fetchGlobalLeaderboard,
    updateDisplayName,
  } = useAuth();

  const isSignedIn = sessionMode === 'signed_in' && activePlayer.mode === 'signed_in';

  const [scope, setScope] = useState<'local' | 'global'>(
    isSignedIn && isOnline ? 'global' : 'local'
  );
  const [globalEntries, setGlobalEntries] = useState<LeaderboardEntryRecord[]>(
    []
  );
  const [globalLoading, setGlobalLoading] = useState(false);
  const [globalError, setGlobalError] = useState<FriendlyFirestoreError | null>(
    null
  );

  // Display name editor
  const [nameInput, setNameInput] = useState(activePlayer.displayName);
  const [nameSaved, setNameSaved] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);

  useEffect(() => {
    setNameInput(activePlayer.displayName);
  }, [activePlayer.displayName]);

  const loadGlobal = useCallback(async () => {
    if (!authReady) return;
    if (!isSignedIn) {
      setGlobalEntries([]);
      setGlobalError(null);
      setGlobalLoading(false);
      return;
    }
    if (!isOnline) {
      setGlobalError({
        kind: 'network',
        message:
          'You are offline. Connect to the internet to load the Global Leaderboard.',
      });
      setGlobalLoading(false);
      return;
    }
    setGlobalLoading(true);
    setGlobalError(null);
    try {
      const rows = await fetchGlobalLeaderboard();
      setGlobalEntries(rows);
    } catch (err) {
      setGlobalError(
        formatUserFacingFirestoreError(
          err,
          'Unable to load the Global Leaderboard right now. Please try again.'
        )
      );
    } finally {
      setGlobalLoading(false);
    }
  }, [authReady, fetchGlobalLeaderboard, isOnline, isSignedIn]);

  useEffect(() => {
    if (scope === 'local') {
      refreshLocalLeaderboard();
    } else {
      void loadGlobal();
    }
  }, [loadGlobal, refreshLocalLeaderboard, scope]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameError('Display name cannot be empty.');
      return;
    }
    if (trimmed.length > 40) {
      setNameError('Display name must be 40 characters or fewer.');
      return;
    }
    setNameError(null);
    setSavingName(true);
    try {
      await updateDisplayName(trimmed);
      setNameSaved(true);
      window.setTimeout(() => setNameSaved(false), 1800);
      if (scope === 'global' && isSignedIn && isOnline) {
        void loadGlobal();
      }
    } catch (err) {
      setNameError(
        formatUserFacingFirestoreError(
          err,
          'Could not update display name right now. Please try again.'
        ).message
      );
    } finally {
      setSavingName(false);
    }
  };

  const canShowGlobalTable =
    scope === 'global' && isOnline && isSignedIn && !globalLoading && !globalError;
  const activeEntries =
    scope === 'local'
      ? localLeaderboard
      : canShowGlobalTable
        ? globalEntries
        : [];
  const showRankingsSection =
    scope === 'local' || canShowGlobalTable;
  const champion =
    showRankingsSection && activeEntries.length > 0 ? activeEntries[0] : null;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex items-center gap-2 rounded-lg border border-[#262E3E] bg-[#131720] px-3 py-2 text-xs sm:text-sm font-medium text-zinc-200 hover:bg-[#1B2130] transition-colors min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Game Hub</span>
          </button>
          <h1 className="mt-4 font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Leaderboard
          </h1>
          <p className="mt-1.5 text-sm text-zinc-300">
            Local rankings are saved strictly on this device. Global rankings
            are separate and require a signed-in Google account.
          </p>
        </div>
      </div>

      {/* Display Name Editor */}
      <section
        aria-label="Player Display Name"
        className="rounded-2xl border border-[#232936] bg-[#131720] p-4 sm:p-5"
      >
        <form
          onSubmit={(e) => void handleSaveName(e)}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-3"
        >
          <div className="flex-1 min-w-0">
            <label
              htmlFor="leaderboard-display-name"
              className="flex items-center gap-2 text-xs font-semibold text-zinc-300"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Your Display Name (
                {isSignedIn
                  ? 'Google Account · Global Leaderboard'
                  : 'Guest · Local Device Only'}
                )
              </span>
            </label>
            <input
              id="leaderboard-display-name"
              type="text"
              maxLength={40}
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                if (nameError) setNameError(null);
              }}
              className="mt-1.5 w-full rounded-xl border border-[#2F374A] bg-[#0D1017] px-3.5 py-2.5 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            />
            {nameError && (
              <p role="alert" className="mt-1.5 text-xs text-[#FF6B75]">
                {nameError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={savingName}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-zinc-950 hover:bg-zinc-100 disabled:opacity-50 min-h-[42px] whitespace-nowrap shrink-0"
          >
            {nameSaved ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span>Saved</span>
              </>
            ) : (
              <span>Save Name</span>
            )}
          </button>
        </form>
      </section>

      {/* Scope Tabs: Explicitly Labeled Local vs Global */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Leaderboard Scope"
          className="inline-flex rounded-xl border border-[#232936] bg-[#131720] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'local'}
            onClick={() => setScope('local')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              scope === 'local'
                ? 'bg-white text-zinc-950'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <HardDrive className="w-4 h-4" aria-hidden="true" />
            <span>Local (Device Only)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'global'}
            onClick={() => setScope('global')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              scope === 'global'
                ? 'bg-white text-zinc-950'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Globe className="w-4 h-4" aria-hidden="true" />
            <span>Global (Signed-In)</span>
          </button>
        </div>

        {scope === 'global' && isOnline && isSignedIn && (
          <button
            type="button"
            disabled={globalLoading}
            onClick={() => void loadGlobal()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#262E3E] bg-[#131720] px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-[#1B2130] disabled:opacity-50 min-h-[38px]"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${globalLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        )}
      </div>

      {/* Explicit Scope Clarification Notice */}
      {scope === 'local' ? (
        <div className="rounded-xl border border-[#252C3B] bg-[#131720] px-4 py-3 text-xs sm:text-sm text-zinc-300">
          <strong className="text-white">Local Leaderboard:</strong> Scores
          shown here are stored only on this browser/device and are not globally
          ranked.
        </div>
      ) : (
        <div className="rounded-xl border border-[#252C3B] bg-[#131720] px-4 py-3 text-xs sm:text-sm text-zinc-300">
          <strong className="text-white">Global Leaderboard:</strong> Shared
          online rankings for signed-in Google accounts. Local guest scores are
          never mixed into global rankings.
        </div>
      )}

      {/* Global Signed-Out State (Guest / Unauthenticated) */}
      {scope === 'global' && !isSignedIn && (
        <section
          aria-label="Sign in required for Global Leaderboard"
          className="rounded-2xl border border-[#2A3346] bg-[#131720] p-6 sm:p-8 text-center space-y-4"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#38BDF8]/15 text-[#38BDF8]">
            <Lock className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Sign in with Google to view the Global Leaderboard
            </h2>
            <p className="mt-1.5 text-sm text-zinc-300 max-w-md mx-auto">
              Only signed-in Google accounts can view or submit scores to the
              shared Global Leaderboard. Your device-only scores remain available
              in the Local tab.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onGoSignIn}
              className="rounded-xl bg-white px-5 py-2.5 text-xs sm:text-sm font-bold text-zinc-950 hover:bg-zinc-100 transition-colors min-h-[42px]"
            >
              Sign in with Google
            </button>
            <button
              type="button"
              onClick={() => setScope('local')}
              className="rounded-xl border border-[#2D3548] bg-[#1A202E] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#222A3C] transition-colors min-h-[42px]"
            >
              View Local Leaderboard
            </button>
          </div>
        </section>
      )}

      {/* Global Offline State */}
      {scope === 'global' && isSignedIn && !isOnline && (
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200"
        >
          <div className="flex items-center gap-3">
            <WifiOff className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>
              You are offline. Reconnect to view the Global Leaderboard, or
              switch to the Local (Device Only) tab.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setScope('local')}
            className="text-xs font-bold underline shrink-0 text-left"
          >
            Open Local Tab
          </button>
        </div>
      )}

      {/* Global Permission-Denied / Network / Error State (Never raw JSON) */}
      {scope === 'global' && isSignedIn && isOnline && globalError && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-white">
                {globalError.kind === 'permission-denied'
                  ? 'Global Leaderboard Permission Error'
                  : globalError.kind === 'network'
                    ? 'Connection Error'
                    : 'Unable to Load Global Leaderboard'}
              </p>
              <p className="mt-0.5 text-xs sm:text-sm text-red-200/95">
                {globalError.message}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {globalError.kind === 'auth-required' ? (
              <button
                type="button"
                onClick={onGoSignIn}
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-zinc-100"
              >
                Sign in
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void loadGlobal()}
                className="rounded-lg border border-red-400/50 bg-red-500/20 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500/30"
              >
                Retry
              </button>
            )}
          </div>
        </div>
      )}

      {/* Global Loading State */}
      {scope === 'global' && isSignedIn && isOnline && globalLoading && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#232936] bg-[#131720] p-10 text-sm text-zinc-300">
          <Loader2 className="w-5 h-5 animate-spin text-[#38BDF8]" aria-hidden="true" />
          <span>Loading Global Leaderboard...</span>
        </div>
      )}

      {/* Current Champion Spotlight */}
      {champion && (
        <section
          aria-label="Current Champion"
          className="rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/15 via-[#171C27] to-[#131720] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 shrink-0">
              <Crown className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold text-amber-300">
                {scope === 'local'
                  ? 'Current Local Champion · Rank #1'
                  : 'Current Global Champion · Rank #1'}
              </p>
              <h2 className="font-display text-xl font-extrabold text-white">
                {champion.displayName}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-5 font-mono-nums text-sm">
            <div>
              <p className="text-[11px] text-zinc-400">Points</p>
              <p className="text-lg font-bold text-white">{champion.points}</p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-400">Wins</p>
              <p className="text-lg font-bold text-emerald-400">{champion.wins}</p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-400">Levels</p>
              <p className="text-lg font-bold text-[#38BDF8]">
                {champion.completedLevelsCount}/{TOTAL_CAMPAIGN_LEVELS}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Rankings Table or Empty State */}
      {showRankingsSection && (
        <section
          aria-label={
            scope === 'local' ? 'Local Rankings' : 'Global Rankings'
          }
          className="overflow-hidden rounded-2xl border border-[#232936] bg-[#131720]"
        >
          {activeEntries.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-display text-lg font-bold text-white">
                {scope === 'local'
                  ? 'No local scores recorded yet'
                  : 'No global players ranked yet'}
              </p>
              <p className="mt-1.5 text-sm text-zinc-400 max-w-md mx-auto">
                {scope === 'local'
                  ? 'Play a Bot match, Online match, or Campaign stage to appear on this device’s Local Leaderboard.'
                  : 'Complete a Bot, Online, or Campaign match while signed in to claim Rank #1 on the Global Leaderboard.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#222836] text-xs font-semibold text-zinc-400">
                    <th className="py-3.5 px-4">Rank</th>
                    <th className="py-3.5 px-4">Player</th>
                    <th className="py-3.5 px-4 text-right">Points</th>
                    <th className="py-3.5 px-4 text-right">W / D / L</th>
                    <th className="py-3.5 px-4 text-right">Levels</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2430] text-sm">
                  {activeEntries.map((entry, idx) => {
                    const rank = idx + 1;
                    const isYou = entry.id === activePlayer.id;
                    return (
                      <tr
                        key={entry.id}
                        className={
                          isYou
                            ? 'bg-[#38BDF8]/10 text-white'
                            : 'text-zinc-200 hover:bg-[#181D29]'
                        }
                      >
                        <td className="py-3.5 px-4 font-mono-nums font-bold">
                          {rank === 1 ? (
                            <span className="inline-flex items-center gap-1.5 text-amber-300">
                              <Crown className="w-4 h-4" aria-hidden="true" />
                              <span>#1</span>
                            </span>
                          ) : (
                            <span>#{rank}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-semibold">
                          <span>{entry.displayName}</span>
                          {isYou && (
                            <span className="ml-2 text-xs font-medium text-[#38BDF8]">
                              (You)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-nums font-bold text-white">
                          {entry.points}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-nums text-zinc-300">
                          {entry.wins} / {entry.draws} / {entry.losses}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-nums text-zinc-300">
                          {entry.completedLevelsCount}/{TOTAL_CAMPAIGN_LEVELS}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </main>
  );
};
