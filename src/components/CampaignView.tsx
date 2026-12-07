import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Play,
  Shield,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  CAMPAIGN_LEVELS,
  CampaignLevel,
  getNextUnlockLevel,
  isLevelUnlocked,
} from '../game/campaign';

interface CampaignViewProps {
  onBackToHub: () => void;
  onStartLevel: (level: CampaignLevel) => void;
}

export const CampaignView: React.FC<CampaignViewProps> = ({
  onBackToHub,
  onStartLevel,
}) => {
  const { activePlayer } = useAuth();
  const completed = activePlayer.completedLevels;
  const extendedUnlocked = completed.includes(10);
  const [activeTab, setActiveTab] = useState<'core' | 'extended'>(
    extendedUnlocked ? 'extended' : 'core'
  );

  const coreCompletedCount = completed.filter((l) => l >= 1 && l <= 10).length;
  const extendedCompletedCount = completed.filter(
    (l) => l >= 11 && l <= 20
  ).length;
  const nextUnlock = getNextUnlockLevel(completed);

  const visibleLevels = CAMPAIGN_LEVELS.filter((l) => l.tier === activeTab);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      {/* Top Back + Title */}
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
            XO Saga Championship
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-zinc-300 max-w-2xl">
            Progress through 10 Championship stages to unlock the 10-stage
            Extended Grandmaster Challenge (Levels 11–20). Each stage spans
            multiple matches with fair tactical rules.
          </p>
        </div>
      </div>

      {/* Progress & Player Stats Overview */}
      <section
        aria-label="Campaign Progress Summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        <div className="rounded-xl border border-[#232936] bg-[#131720] p-4">
          <p className="text-xs font-medium text-zinc-400">Completed Levels</p>
          <p className="mt-1 font-mono-nums text-2xl font-bold text-white">
            {completed.length} / 20
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            Core {coreCompletedCount}/10 · Extended {extendedCompletedCount}/10
          </p>
        </div>

        <div className="rounded-xl border border-[#232936] bg-[#131720] p-4">
          <p className="text-xs font-medium text-zinc-400">Career Points</p>
          <p className="mt-1 font-mono-nums text-2xl font-bold text-white">
            {activePlayer.points}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            1 pt per win or draw
          </p>
        </div>

        <div className="rounded-xl border border-[#232936] bg-[#131720] p-4">
          <p className="text-xs font-medium text-zinc-400">Record (W / D / L)</p>
          <p className="mt-1 font-mono-nums text-xl sm:text-2xl font-bold text-white">
            {activePlayer.wins} / {activePlayer.draws} / {activePlayer.losses}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            {activePlayer.mode === 'signed_in'
              ? 'Synced to Google account'
              : 'Saved on this device'}
          </p>
        </div>

        <div className="rounded-xl border border-[#232936] bg-[#131720] p-4">
          <p className="text-xs font-medium text-zinc-400">Next Stage</p>
          {nextUnlock ? (
            <>
              <p className="mt-1 font-display text-base sm:text-lg font-bold text-[#38BDF8] truncate">
                Lv {nextUnlock.level}: {nextUnlock.title}
              </p>
              <button
                type="button"
                onClick={() => onStartLevel(nextUnlock)}
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-white hover:underline"
              >
                <Play className="w-3 h-3" aria-hidden="true" />
                <span>Play now</span>
              </button>
            </>
          ) : (
            <>
              <p className="mt-1 font-display text-base font-bold text-emerald-400">
                All 20 Cleared!
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                XO Saga Grandmaster
              </p>
            </>
          )}
        </div>
      </section>

      {/* Tier Switcher */}
      <div
        role="tablist"
        aria-label="Campaign Tiers"
        className="inline-flex rounded-xl border border-[#232936] bg-[#131720] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'core'}
          onClick={() => setActiveTab('core')}
          className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'core'
              ? 'bg-white text-zinc-950'
              : 'text-zinc-300 hover:text-white'
          }`}
        >
          Championship (Levels 1–10)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'extended'}
          onClick={() => setActiveTab('extended')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'extended'
              ? 'bg-white text-zinc-950'
              : 'text-zinc-300 hover:text-white'
          }`}
        >
          {!extendedUnlocked && <Lock className="w-3.5 h-3.5" aria-hidden="true" />}
          <span>Extended Challenge (Levels 11–20)</span>
        </button>
      </div>

      {activeTab === 'extended' && !extendedUnlocked && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200"
        >
          <Shield className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-white">
              Extended Challenge Locked
            </p>
            <p className="mt-0.5 text-xs sm:text-sm">
              Complete Level 10 (Championship Crown) in the Core Championship to
              unlock Levels 11–20.
            </p>
          </div>
        </div>
      )}

      {/* Level Cards Grid */}
      <section
        aria-label={
          activeTab === 'core'
            ? 'Core Championship Levels'
            : 'Extended Challenge Levels'
        }
        className="grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        {visibleLevels.map((lvl) => {
          const isDone = completed.includes(lvl.level);
          const unlocked = isLevelUnlocked(lvl.level, completed);
          const isNext = nextUnlock?.level === lvl.level;

          return (
            <article
              key={lvl.level}
              className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                isNext
                  ? 'border-[#38BDF8] bg-[#161D2B]'
                  : isDone
                    ? 'border-emerald-500/40 bg-[#131A22]'
                    : unlocked
                      ? 'border-[#252C3B] bg-[#131720]'
                      : 'border-[#1E232F] bg-[#10131B] opacity-70'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono-nums text-xs font-bold text-zinc-400">
                    Level {lvl.level} · {lvl.totalMatches} Matches
                  </span>
                  {isDone ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Completed</span>
                    </span>
                  ) : unlocked ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#38BDF8]">
                      <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isNext ? 'Up Next' : 'Unlocked'}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Locked</span>
                    </span>
                  )}
                </div>

                <h2 className="mt-2 font-display text-xl font-bold text-white">
                  {lvl.title}
                </h2>
                <p className="mt-1.5 text-sm text-zinc-200 leading-relaxed">
                  {lvl.objective}
                </p>

                <div className="mt-3 space-y-1 text-xs text-zinc-400">
                  <p>
                    AI Progression:{' '}
                    <span className="text-zinc-200 capitalize">
                      {Array.from(new Set(lvl.matchDifficulties)).join(' -> ')}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {lvl.starterPattern === 'human_first'
                        ? 'You play X'
                        : lvl.starterPattern === 'bot_first'
                          ? 'You play O (Bot opens)'
                          : 'Alternating X & O'}
                    </span>
                  </p>
                  {lvl.challengeSummary && (
                    <p className="text-amber-300 font-medium">
                      Stage Rule: {lvl.challengeSummary}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#212735]">
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onStartLevel(lvl)}
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                    unlocked
                      ? isNext
                        ? 'bg-gradient-to-r from-[#FF4D5A] to-[#E11D48] text-white hover:brightness-110'
                        : 'bg-white text-zinc-950 hover:bg-zinc-100'
                      : 'bg-[#191E2A] text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  {unlocked ? (
                    <>
                      <Play className="w-4 h-4" aria-hidden="true" />
                      <span>{isDone ? 'Replay Stage' : 'Play Stage'}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {lvl.level === 11
                          ? 'Complete Level 10 to Unlock'
                          : `Complete Level ${lvl.level - 1} to Unlock`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
};
