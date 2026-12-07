import React, { useState } from 'react';
import {
  ArrowRight,
  Bot,
  Globe,
  Keyboard,
  Trophy,
  Users,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BotDifficulty } from '../game/bot';
import {
  CAMPAIGN_CHAPTERS,
  TOTAL_CAMPAIGN_LEVELS,
  getCurrentCampaignLevelNumber,
  getNextUnlockLevel,
} from '../game/campaign';

export type SelectedMode =
  | { kind: 'local' }
  | { kind: 'bot'; difficulty: BotDifficulty }
  | { kind: 'online' };

interface HomeMenuProps {
  isOnline: boolean;
  onSelectMode: (mode: SelectedMode) => void;
  onOpenCampaign: () => void;
  onOpenLeaderboard: () => void;
}

const DIFFICULTIES: Array<{ value: BotDifficulty; label: string }> = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

export const HomeMenu: React.FC<HomeMenuProps> = ({
  isOnline,
  onSelectMode,
  onOpenCampaign,
  onOpenLeaderboard,
}) => {
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('medium');
  const { activePlayer } = useAuth();
  const nextLevel = getNextUnlockLevel(activePlayer.completedLevels);
  const currentLevelNum = getCurrentCampaignLevelNumber(
    activePlayer.completedLevels
  );
  const completedCount = activePlayer.completedLevels.length;
  const progressPercent = Math.min(
    100,
    Math.round((completedCount / TOTAL_CAMPAIGN_LEVELS) * 100)
  );
  const currentChapter = nextLevel
    ? CAMPAIGN_CHAPTERS.find((c) => c.id === nextLevel.chapter)
    : CAMPAIGN_CHAPTERS[CAMPAIGN_CHAPTERS.length - 1];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      {/* Bold Game Hub Header + Active Player Record */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white text-balance">
            XO Saga Game Hub
          </h1>
          <p className="mt-2 text-sm sm:text-base text-zinc-300 max-w-2xl">
            Pick a mode to play right now, climb the {TOTAL_CAMPAIGN_LEVELS}
            -level Championship Campaign, or check Local and Global rankings.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-start gap-x-4 gap-y-3 rounded-2xl border border-[#232936] bg-[#131720] px-4 py-3 w-full lg:w-auto shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] text-zinc-400">
              {activePlayer.mode === 'signed_in'
                ? 'Signed in · Cloud Synced'
                : 'Guest · Saved on Device'}
            </p>
            <p className="font-display text-sm font-bold text-white truncate max-w-[160px] sm:max-w-none">
              {activePlayer.displayName}
            </p>
          </div>
          <span aria-hidden="true" className="hidden sm:block h-8 w-px bg-[#242B3B]" />
          <div className="flex items-center gap-4">
            <div className="font-mono-nums">
              <p className="text-[11px] text-zinc-400">Points</p>
              <p className="text-sm font-bold text-white">{activePlayer.points}</p>
            </div>
            <div className="font-mono-nums">
              <p className="text-[11px] text-zinc-400">Levels</p>
              <p className="text-sm font-bold text-[#38BDF8]">
                {completedCount}/{TOTAL_CAMPAIGN_LEVELS}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="rounded-lg border border-[#2D3548] bg-[#1A202E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#222A3C] transition-colors min-h-[38px]"
          >
            Leaderboard
          </button>
        </div>
      </section>

      {/* Featured 100-Level Campaign Banner */}
      <section
        aria-label="Championship Campaign"
        className="rounded-2xl border border-[#2A3346] bg-gradient-to-r from-[#181E2C] via-[#151A26] to-[#131720] p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
      >
        <div className="flex items-start gap-4 flex-1 min-w-0">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300 shrink-0">
            <Trophy className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold text-amber-300">
                100-Level Championship Campaign
              </p>
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span className="font-mono-nums text-xs font-semibold text-[#38BDF8]">
                Level {currentLevelNum} of {TOTAL_CAMPAIGN_LEVELS}
              </span>
              {currentChapter && (
                <>
                  <span aria-hidden="true" className="text-zinc-600">
                    ·
                  </span>
                  <span className="text-xs text-zinc-400">
                    Chapter {currentChapter.number}: {currentChapter.title}
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold text-white">
              {nextLevel
                ? `Level ${nextLevel.level} of ${TOTAL_CAMPAIGN_LEVELS} — ${nextLevel.title}`
                : `All ${TOTAL_CAMPAIGN_LEVELS} Levels Completed — Grandmaster`}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-zinc-300">
              {nextLevel
                ? `${nextLevel.difficultyLabel} · ${nextLevel.objective}`
                : 'Replay any stage across all 5 chapters of XO Saga.'}
            </p>
            <div className="mt-3 max-w-md">
              <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1 font-mono-nums">
                <span>
                  {completedCount} of {TOTAL_CAMPAIGN_LEVELS} completed
                </span>
                <span>{progressPercent}%</span>
              </div>
              <div
                aria-hidden="true"
                className="h-1.5 w-full rounded-full bg-[#0D1017] overflow-hidden border border-[#232936]"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-amber-300 transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenCampaign}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-zinc-950 hover:bg-zinc-100 transition-colors min-h-[44px] shrink-0 whitespace-nowrap"
        >
          <span>Open Campaign</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </section>

      {/* 4 Clearly Labeled Game Mode Cards */}
      <section
        aria-label="Game Modes"
        className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5"
      >
        {/* 1. Local Two-Player */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#232936] bg-[#131720] p-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF4D5A]/15 text-[#FF4D5A]">
                <Users className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-zinc-400">
                Works offline · Same device
              </span>
            </div>

            <h2 className="mt-4 font-display text-xl font-bold text-white">
              Local Two-Player
            </h2>
            <p className="mt-1.5 text-sm text-zinc-300 leading-relaxed">
              X Team and O Team take turns on the same device. Choose who starts,
              track match points, and replay rounds anytime.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-[#1F2533]">
            <button
              type="button"
              onClick={() => onSelectMode({ kind: 'local' })}
              className="w-full rounded-xl bg-gradient-to-r from-[#FF4D5A] to-[#E11D48] px-4 py-3 text-sm font-bold text-white hover:brightness-110 transition-all min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Play Local Two-Player
            </button>
          </div>
        </article>

        {/* 2. Play Against a Bot */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#232936] bg-[#131720] p-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#38BDF8]/15 text-[#38BDF8]">
                <Bot className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-zinc-400">
                Works offline · 3 Difficulties
              </span>
            </div>

            <h2 className="mt-4 font-display text-xl font-bold text-white">
              Play Against a Bot
            </h2>
            <p className="mt-1.5 text-sm text-zinc-300 leading-relaxed">
              Battle an AI opponent solo. Pick Easy for casual play, Medium for
              tactical blocking, or Hard for optimal minimax play.
            </p>

            <div
              role="group"
              aria-label="Bot difficulty"
              className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl bg-[#0D1017] p-1 border border-[#212736]"
            >
              {DIFFICULTIES.map((diff) => {
                const active = botDifficulty === diff.value;
                return (
                  <button
                    key={diff.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBotDifficulty(diff.value)}
                    className={`rounded-lg px-2 py-2 text-xs font-bold transition-colors min-h-[38px] whitespace-nowrap ${
                      active
                        ? 'bg-[#38BDF8] text-zinc-950'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {diff.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-[#1F2533]">
            <button
              type="button"
              onClick={() =>
                onSelectMode({ kind: 'bot', difficulty: botDifficulty })
              }
              className="w-full rounded-xl bg-[#38BDF8] px-4 py-3 text-sm font-bold text-zinc-950 hover:brightness-110 transition-all min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Play vs {DIFFICULTIES.find((d) => d.value === botDifficulty)?.label} Bot
            </button>
          </div>
        </article>

        {/* 3. Online Multiplayer */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#232936] bg-[#131720] p-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Globe className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-zinc-400">
                Requires internet connection
              </span>
            </div>

            <h2 className="mt-4 font-display text-xl font-bold text-white">
              Online Multiplayer
            </h2>
            <p className="mt-1.5 text-sm text-zinc-300 leading-relaxed">
              Create or join a live room with a 6-character code or shareable
              link. Live connection status, P2P + relay sync, and disconnect
              recovery.
            </p>

            {!isOnline && (
              <p
                role="status"
                className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200"
              >
                You are offline. Online Multiplayer requires an active internet
                connection.
              </p>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-[#1F2533]">
            <button
              type="button"
              disabled={!isOnline}
              onClick={() => onSelectMode({ kind: 'online' })}
              className="w-full rounded-xl bg-emerald-400 px-4 py-3 text-sm font-bold text-zinc-950 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {isOnline ? 'Create or Join Online Room' : 'Unavailable Offline'}
            </button>
          </div>
        </article>

        {/* 4. Offline Mode */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#232936] bg-[#131720] p-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-800 text-zinc-200">
                <WifiOff className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-zinc-400">
                {isOnline ? 'Offline-ready' : 'Offline Mode Active'}
              </span>
            </div>

            <h2 className="mt-4 font-display text-xl font-bold text-white">
              Offline Mode
            </h2>
            <p className="mt-1.5 text-sm text-zinc-300 leading-relaxed">
              Local Two-Player, Bot matches, and Campaign stages work without
              internet. Online Multiplayer and Global Leaderboard sync require a
              connection.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-[#1F2533] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onSelectMode({ kind: 'local' })}
              className="rounded-xl border border-[#2D3548] bg-[#1A202E] px-3 py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#222A3C] transition-colors min-h-[44px]"
            >
              Offline Local 2P
            </button>
            <button
              type="button"
              onClick={() =>
                onSelectMode({ kind: 'bot', difficulty: botDifficulty })
              }
              className="rounded-xl border border-[#2D3548] bg-[#1A202E] px-3 py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#222A3C] transition-colors min-h-[44px]"
            >
              Offline vs Bot
            </button>
          </div>
        </article>
      </section>

      {/* Rules & Keyboard Shortcuts */}
      <section
        aria-label="Controls and Scoring Rules"
        className="rounded-2xl border border-[#232936] bg-[#131720] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs sm:text-sm text-zinc-300"
      >
        <div>
          <strong className="text-white">Match Scoring:</strong> Win earns 1
          point for the winning team; Draw awards 1 point to both X team and O
          team.
        </div>
        <div className="flex items-center gap-2 text-zinc-400 shrink-0">
          <Keyboard className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Keys: Arrows + Enter/Space or 1–9</span>
        </div>
      </section>
    </main>
  );
};
