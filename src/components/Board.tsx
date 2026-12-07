import React, { useEffect, useRef, useState } from 'react';
import {
  BoardState,
  ChallengeRule,
  PlayerMark,
  RoundOutcome,
  isCellAllowedOnMove,
} from '../game/rules';
import { MarkGlyph } from './MarkGlyph';

interface BoardProps {
  board: BoardState;
  currentTurn: PlayerMark;
  outcome: RoundOutcome;
  canInteract: boolean;
  previewMark: PlayerMark | null;
  challengeRule?: ChallengeRule;
  onCellSelect: (index: number) => void;
  onInvalidAttempt?: (
    index: number,
    reason: 'occupied' | 'locked' | 'rule',
    ruleMessage?: string
  ) => void;
}

const WIN_LINE_COORDS: ReadonlyArray<{
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}> = [
  { x1: 22, y1: 50, x2: 278, y2: 50 },
  { x1: 22, y1: 150, x2: 278, y2: 150 },
  { x1: 22, y1: 250, x2: 278, y2: 250 },
  { x1: 50, y1: 22, x2: 50, y2: 278 },
  { x1: 150, y1: 22, x2: 150, y2: 278 },
  { x1: 250, y1: 22, x2: 250, y2: 278 },
  { x1: 26, y1: 26, x2: 274, y2: 274 },
  { x1: 274, y1: 26, x2: 26, y2: 274 },
];

export const Board: React.FC<BoardProps> = ({
  board,
  currentTurn,
  outcome,
  canInteract,
  previewMark,
  challengeRule = 'standard',
  onCellSelect,
  onInvalidAttempt,
}) => {
  const cellRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [nudgedCell, setNudgedCell] = useState<number | null>(null);
  const nudgeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (nudgeTimerRef.current !== null) {
        clearTimeout(nudgeTimerRef.current);
      }
    };
  }, []);

  const triggerNudge = (index: number) => {
    setNudgedCell(index);
    if (nudgeTimerRef.current !== null) {
      clearTimeout(nudgeTimerRef.current);
    }
    nudgeTimerRef.current = window.setTimeout(() => {
      setNudgedCell(null);
    }, 200);
  };

  const handleCellAction = (index: number) => {
    if (outcome.status !== 'playing' || !canInteract) {
      triggerNudge(index);
      onInvalidAttempt?.(index, 'locked');
      return;
    }
    if (board[index] !== null) {
      triggerNudge(index);
      onInvalidAttempt?.(index, 'occupied');
      return;
    }
    const ruleCheck = isCellAllowedOnMove(board, index, challengeRule);
    if (!ruleCheck.allowed) {
      triggerNudge(index);
      onInvalidAttempt?.(index, 'rule', ruleCheck.reason);
      return;
    }
    onCellSelect(index);
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    const row = Math.floor(index / 3);
    const col = index % 3;
    let nextIndex: number | null = null;

    switch (e.key) {
      case 'ArrowRight':
        nextIndex = row * 3 + ((col + 1) % 3);
        break;
      case 'ArrowLeft':
        nextIndex = row * 3 + ((col + 2) % 3);
        break;
      case 'ArrowDown':
        nextIndex = ((row + 1) % 3) * 3 + col;
        break;
      case 'ArrowUp':
        nextIndex = ((row + 2) % 3) * 3 + col;
        break;
      default:
        if (/^[1-9]$/.test(e.key)) {
          const target = Number(e.key) - 1;
          e.preventDefault();
          cellRefs.current[target]?.focus();
          handleCellAction(target);
          return;
        }
        break;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      cellRefs.current[nextIndex]?.focus();
    }
  };

  const winningCells =
    outcome.status === 'won' ? new Set(outcome.line) : new Set<number>();
  const winLine =
    outcome.status === 'won' ? WIN_LINE_COORDS[outcome.lineIndex] : null;
  const winStrokeColor =
    outcome.status === 'won'
      ? outcome.winner === 'X'
        ? '#FF4D5A'
        : '#38BDF8'
      : '#F4F6FA';

  return (
    <div className="relative mx-auto w-full max-w-[360px] sm:max-w-[390px] aspect-square select-none">
      <div
        role="grid"
        aria-label="Tic-Tac-Toe 3 by 3 board"
        className="grid grid-cols-3 grid-rows-3 gap-2.5 sm:gap-3 w-full h-full p-2.5 sm:p-3 rounded-2xl bg-[#161B26] border border-[#283144] shadow-lg"
      >
        {board.map((cell, idx) => {
          const row = Math.floor(idx / 3) + 1;
          const col = (idx % 3) + 1;
          const isWinningCell = winningCells.has(idx);
          const ruleCheck = isCellAllowedOnMove(board, idx, challengeRule);
          const isPlayable =
            outcome.status === 'playing' &&
            canInteract &&
            cell === null &&
            ruleCheck.allowed;
          const isRuleBlocked =
            outcome.status === 'playing' &&
            canInteract &&
            cell === null &&
            !ruleCheck.allowed;
          const isNudged = nudgedCell === idx;

          const statusText =
            cell === null
              ? isRuleBlocked
                ? 'Restricted on Turn 1 by stage challenge rule'
                : isPlayable
                  ? `Empty, select to place ${currentTurn}`
                  : 'Empty'
              : `Occupied by ${cell}`;

          const cellColorClass =
            cell === 'X'
              ? 'text-[#FF4D5A]'
              : cell === 'O'
                ? 'text-[#38BDF8]'
                : 'text-zinc-500';

          const winningBgClass = isWinningCell
            ? outcome.status === 'won' && outcome.winner === 'X'
              ? 'bg-[#FF4D5A]/15 border-[#FF4D5A]/70'
              : 'bg-[#38BDF8]/15 border-[#38BDF8]/70'
            : isRuleBlocked
              ? 'bg-[#10131A]/70 border-[#222836] opacity-55'
              : 'bg-[#1D2331] border-[#2C354A]';

          const hoverClass = isPlayable
            ? 'hover:bg-[#242B3C] hover:border-[#414E6B] cursor-pointer'
            : 'cursor-default';

          return (
            <button
              key={idx}
              ref={(el) => {
                cellRefs.current[idx] = el;
              }}
              type="button"
              role="gridcell"
              aria-label={`Row ${row}, Column ${col} (Key ${idx + 1}): ${statusText}`}
              aria-disabled={!isPlayable}
              onClick={() => handleCellAction(idx)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`group relative flex items-center justify-center rounded-xl border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#161B26] min-h-[44px] min-w-[44px] ${winningBgClass} ${hoverClass} ${cellColorClass} ${
                isNudged ? 'animate-cell-nudge' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1.5 left-2 text-[10px] font-mono-nums text-zinc-500"
              >
                {idx + 1}
              </span>

              {cell !== null ? (
                <MarkGlyph
                  mark={cell}
                  className="w-12 h-12 sm:w-14 sm:h-14"
                  strokeWidth={11}
                  animate
                />
              ) : isPlayable && previewMark ? (
                <span
                  aria-hidden="true"
                  className={`opacity-0 group-hover:opacity-30 group-focus-visible:opacity-30 transition-opacity duration-150 ${
                    previewMark === 'X' ? 'text-[#FF4D5A]' : 'text-[#38BDF8]'
                  }`}
                >
                  <MarkGlyph
                    mark={previewMark}
                    className="w-11 h-11 sm:w-13 sm:h-13"
                    strokeWidth={10}
                  />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {winLine && (
        <svg
          viewBox="0 0 300 300"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full p-2.5 sm:p-3"
        >
          <line
            x1={winLine.x1}
            y1={winLine.y1}
            x2={winLine.x2}
            y2={winLine.y2}
            stroke={winStrokeColor}
            strokeWidth="8"
            strokeLinecap="round"
            className="animate-strike-draw opacity-95"
          />
        </svg>
      )}
    </div>
  );
};
