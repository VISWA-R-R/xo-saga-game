import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  Lock,
  Play,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_LEVELS,
  CampaignChapterId,
  CampaignDifficultyLabel,
  CampaignLevel,
  TOTAL_CAMPAIGN_LEVELS,
  getCampaignLevel,
  getCurrentCampaignLevelNumber,
  getNextUnlockLevel,
  isLevelUnlocked,
} from '../game/campaign';

interface CampaignViewProps {
  onBackToHub: () => void;
  onStartLevel: (level: CampaignLevel) => void;
}

const DIFFICULTY_STYLES: Record<CampaignDifficultyLabel, string> = {
  Easy: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  Medium: 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]',
  Mixed: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
  Hard: 'border-[#FF4D5A]/45 bg-[#FF4D5A]/15 text-[#FF7B85]',
};

export const CampaignView: React.FC<CampaignViewProps> = ({
  onBackToHub,
  onStartLevel,
}) => {
  const { activePlayer } = useAuth();
  const completed = activePlayer.completedLevels;
  const nextPlayable = getNextUnlockLevel(completed);
  const currentLevelNum = getCurrentCampaignLevelNumber(completed);
  const currentLevel = getCampaignLevel(currentLevelNum)!;
  const nextToUnlock =
    nextPlayable && nextPlayable.level < TOTAL_CAMPAIGN_LEVELS
      ? getCampaignLevel(nextPlayable.level + 1)
      : null;

  const [activeChapter, setActiveChapter] = useState<CampaignChapterId>(
    currentLevel.chapter
  );

  const selectedChapter =
    CAMPAIGN_CHAPTERS.find((c) => c.id === activeChapter) ??
    CAMPAIGN_CHAPTERS[0];

  const visibleLevels = CAMPAIGN_LEVELS.filter(
    (l) => l.chapter === activeChapter
  );

  const chapterCompletedCount = visibleLevels.filter((l) =>
    completed.includes(l.level)
  ).length;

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
            XO Saga Campaign ({TOTAL_CAMPAIGN_LEVELS} Levels)
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-zinc-300 max-w-2xl">
            Battle through 5 progressive chapters from Rookie Arena to
            Grandmaster Saga. Clear each stage&apos;s objective to unlock the
            next level.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onStartLevel(currentLevel)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF4D5A] to-[#E11D48] px-5 py-3 text-sm font-bold text-white hover:brightness-110 transition-all min-h-[44px] shrink-0"
        >
          <Play className="w-4 h-4" aria-hidden="true" />
          <span>
            {nextPlayable
              ? `Play Level ${currentLevelNum}`
              : `Replay Level ${TOTAL_CAMPAIGN_LEVELS}`}
          </span>
        </button>
      </div>

      {/* Progress & Player Stats Overview */}
      <section
        aria-label="Campaign Progress Summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        <div className="rounded-xl border border-[#232936] bg-[#131720] p-4">
          <p className="text-xs font-medium text-zinc-400">Completed Levels</p>
          <p className="mt-1 font-mono-nums text-2xl font-bold text-white">
            {completed.length} / {TOTAL_CAMPAIGN_LEVELS}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            {TOTAL_CAMPAIGN_LEVELS - completed.length} remaining
          </p>
        </div>

        <div className="rounded-xl border border-[#232936] bg-[#131720] p-4">
          <p className="text-xs font-medium text-zinc-400">Current Level</p>
          <p className="mt-1 font-display text-base sm:text-lg font-bold text-[#38BDF8] truncate">
            Level {currentLevelNum} of {TOTAL_CAMPAIGN_LEVELS}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-300 truncate">
            {currentLevel.title} ({currentLevel.difficultyLabel})
          </p>
        </div>

        <div className="rounded-xl border border-[#232936] bg-[#131720] p-4">
          <p className="text-xs font-medium text-zinc-400">Next to Unlock</p>
          {nextToUnlock ? (
            <>
              <p className="mt-1 font-display text-base sm:text-lg font-bold text-white truncate">
                Level {nextToUnlock.level}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400 truncate">
                Clear Lv {nextToUnlock.level - 1} · {nextToUnlock.title}
              </p>
            </>
          ) : (
            <>
              <p className="mt-1 font-display text-base sm:text-lg font-bold text-emerald-400">
                {nextPlayable ? 'Final Stage!' : 'All 100 Cleared!'}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                {nextPlayable
                  ? 'Clear Level 100 to finish'
                  : 'XO Saga Grandmaster'}
              </p>
            </>
          )}
        </div>

        <div className="rounded-xl border border-[#232936] bg-[#131720] p-4">
          <p className="text-xs font-medium text-zinc-400">Career Record</p>
          <p className="mt-1 font-mono-nums text-xl sm:text-2xl font-bold text-white">
            {activePlayer.points} pts
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            {activePlayer.wins}W / {activePlayer.draws}D / {activePlayer.losses}L ·{' '}
            {activePlayer.mode === 'signed_in' ? 'Synced' : 'Device'}
          </p>
        </div>
      </section>

      {/* Chapter Tabs + Jump to Current Level */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Campaign Chapters"
          className="flex flex-wrap gap-1.5 rounded-xl border border-[#232936] bg-[#131720] p-1.5"
        >
          {CAMPAIGN_CHAPTERS.map((chap) => {
            const isSelected = activeChapter === chap.id;
            const chapUnlocked = isLevelUnlocked(chap.startLevel, completed);
            const chapDoneCount = CAMPAIGN_LEVELS.filter(
              (l) => l.chapter === chap.id && completed.includes(l.level)
            ).length;

            return (
              <button
                key={chap.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveChapter(chap.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-300 hover:text-white hover:bg-[#1A202E]'
                }`}
              >
                {!chapUnlocked && (
                  <Lock className="w-3 h-3 opacity-70" aria-hidden="true" />
                )}
                <span>
                  Ch {chap.number}: {chap.startLevel}–{chap.endLevel}
                </span>
                <span
                  className={`font-mono-nums text-[11px] ${
                    isSelected ? 'text-zinc-700' : 'text-zinc-400'
                  }`}
                >
                  ({chapDoneCount}/20)
                </span>
              </button>
            );
          })}
        </div>

        {activeChapter !== currentLevel.chapter && (
          <button
            type="button"
            onClick={() => setActiveChapter(currentLevel.chapter)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/10 px-3 py-2 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/20 transition-colors self-start lg:self-auto"
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Jump to Level {currentLevelNum}</span>
          </button>
        )}
      </div>

      {/* Selected Chapter Banner */}
      <section className="rounded-xl border border-[#232936] bg-[#131720] px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base sm:text-lg font-bold text-white">
            Chapter {selectedChapter.number}: {selectedChapter.title} (Levels{' '}
            {selectedChapter.startLevel}–{selectedChapter.endLevel})
          </h2>
          <p className="text-xs sm:text-sm text-zinc-300">
            {selectedChapter.subtitle}
          </p>
        </div>
        <span className="font-mono-nums text-xs font-bold text-[#38BDF8]">
          {chapterCompletedCount} / 20 Completed
        </span>
      </section>

      {/* Level Cards Grid */}
      <section
        aria-label={`Chapter ${selectedChapter.number} Levels`}
        className="grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        {visibleLevels.map((lvl) => {
          const isDone = completed.includes(lvl.level);
          const unlocked = isLevelUnlocked(lvl.level, completed);
          const isCurrent = nextPlayable?.level === lvl.level;
          const isNextUnlockTarget = nextToUnlock?.level === lvl.level;

          return (
            <article
              key={lvl.level}
              className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                isCurrent
                  ? 'border-[#38BDF8] bg-[#161D2B]'
                  : isDone
                    ? 'border-emerald-500/40 bg-[#131A22]'
                    : unlocked
                      ? 'border-[#252C3B] bg-[#131720]'
                      : 'border-[#1E232F] bg-[#10131B] opacity-75'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-nums text-xs font-bold text-zinc-300">
                      Level {lvl.level} of {TOTAL_CAMPAIGN_LEVELS}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                        DIFFICULTY_STYLES[lvl.difficultyLabel]
                      }`}
                    >
                      {lvl.difficultyLabel}
                    </span>
                  </div>

                  {isDone ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Completed</span>
                    </span>
                  ) : isCurrent ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#38BDF8]">
                      <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Current Level</span>
                    </span>
                  ) : unlocked ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-300">
                      <span>Unlocked</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {isNextUnlockTarget ? 'Next to Unlock' : 'Locked'}
                      </span>
                    </span>
                  )}
                </div>

                <h3 className="mt-2 font-display text-xl font-bold text-white">
                  {lvl.title}
                </h3>
                <p className="mt-1.5 text-sm text-zinc-200 leading-relaxed">
                  {lvl.objective}
                </p>

                <div className="mt-3 space-y-1 text-xs text-zinc-400">
                  <p>
                    {lvl.totalMatches} Matches · AI:{' '}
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
                      Rule: {lvl.challengeSummary}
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
                      ? isCurrent
                        ? 'bg-gradient-to-r from-[#FF4D5A] to-[#E11D48] text-white hover:brightness-110'
                        : 'bg-white text-zinc-950 hover:bg-zinc-100'
                      : 'bg-[#191E2A] text-zinc-400 cursor-not-allowed'
                  }`}
                >
                  {unlocked ? (
                    <>
                      <Play className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {isDone ? 'Replay Level' : 'Play Level'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" aria-hidden="true" />
                      <span>
                        Complete Level {lvl.level - 1} to Unlock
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
