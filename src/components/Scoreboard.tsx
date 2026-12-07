import React from 'react';
import { RotateCcw } from 'lucide-react';
import { PlayerMark } from '../game/rules';
import { SessionScores } from '../network/protocol';
import { MarkGlyph } from './MarkGlyph';

interface ScoreboardProps {
  scores: SessionScores;
  currentTurn: PlayerMark;
  isRoundActive: boolean;
  labelX: string;
  labelO: string;
  onResetScores: () => void;
  disableReset?: boolean;
}

export const Scoreboard: React.FC<ScoreboardProps> = ({
  scores,
  currentTurn,
  isRoundActive,
  labelX,
  labelO,
  onResetScores,
  disableReset = false,
}) => {
  const xActive = isRoundActive && currentTurn === 'X';
  const oActive = isRoundActive && currentTurn === 'O';
  const hasAnyScore = scores.X > 0 || scores.O > 0 || scores.draws > 0;

  return (
    <section aria-label="Match Scoreboard" className="w-full">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {/* X Team Points */}
        <div
          className={`flex flex-col justify-between rounded-xl border p-2.5 sm:p-3.5 transition-all duration-150 ${
            xActive
              ? 'bg-[#FF4D5A]/15 border-[#FF4D5A] ring-2 ring-[#FF4D5A]/25'
              : 'bg-[#131720] border-[#232936]'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[#FF4D5A] shrink-0">
                <MarkGlyph mark="X" className="w-4 h-4" strokeWidth={13} />
              </span>
              <span className="text-xs sm:text-sm font-semibold text-white truncate">
                {labelX}
              </span>
            </div>
            {xActive && (
              <span className="text-[11px] font-bold text-[#FF8A93] shrink-0">
                Turn
              </span>
            )}
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono-nums text-2xl sm:text-3xl font-bold text-white">
              {scores.X}
            </span>
            <span className="text-[11px] text-zinc-400">
              {scores.X === 1 ? 'pt' : 'pts'}
            </span>
          </div>
        </div>

        {/* Draws Card */}
        <div className="flex flex-col justify-between rounded-xl border bg-[#131720] border-[#232936] p-2.5 sm:p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-semibold text-zinc-200">
              Draws
            </span>
            <button
              type="button"
              onClick={onResetScores}
              disabled={disableReset || !hasAnyScore}
              title="Reset match scores"
              aria-label="Reset match scores"
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-zinc-400 hover:text-white hover:bg-[#1E2432] disabled:opacity-35 disabled:pointer-events-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono-nums text-2xl sm:text-3xl font-bold text-white">
              {scores.draws}
            </span>
            <span className="text-[11px] text-zinc-400">
              {scores.draws === 1 ? 'draw' : 'draws'}
            </span>
          </div>
        </div>

        {/* O Team Points */}
        <div
          className={`flex flex-col justify-between rounded-xl border p-2.5 sm:p-3.5 transition-all duration-150 ${
            oActive
              ? 'bg-[#38BDF8]/15 border-[#38BDF8] ring-2 ring-[#38BDF8]/25'
              : 'bg-[#131720] border-[#232936]'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[#38BDF8] shrink-0">
                <MarkGlyph mark="O" className="w-4 h-4" strokeWidth={13} />
              </span>
              <span className="text-xs sm:text-sm font-semibold text-white truncate">
                {labelO}
              </span>
            </div>
            {oActive && (
              <span className="text-[11px] font-bold text-[#7DD3FC] shrink-0">
                Turn
              </span>
            )}
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono-nums text-2xl sm:text-3xl font-bold text-white">
              {scores.O}
            </span>
            <span className="text-[11px] text-zinc-400">
              {scores.O === 1 ? 'pt' : 'pts'}
            </span>
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-zinc-400">
        Scoring rule: 1 point to the winning team · On a draw, both X team and O
        team earn 1 point.
      </p>
    </section>
  );
};
