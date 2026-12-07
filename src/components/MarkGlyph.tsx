import React from 'react';
import { PlayerMark } from '../game/rules';

interface MarkGlyphProps {
  mark: PlayerMark;
  className?: string;
  strokeWidth?: number;
  animate?: boolean;
}

export const MarkGlyph: React.FC<MarkGlyphProps> = ({
  mark,
  className = 'w-12 h-12',
  strokeWidth = 10,
  animate = false,
}) => {
  const animClass = animate ? 'animate-mark-pop' : '';

  if (mark === 'X') {
    return (
      <svg
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
        className={`${className} ${animClass}`}
      >
        <line
          x1="24"
          y1="24"
          x2="76"
          y2="76"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        <line
          x1="76"
          y1="24"
          x2="24"
          y2="76"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className={`${className} ${animClass}`}
    >
      <circle
        cx="50"
        cy="50"
        r="28"
        stroke="currentColor"
        strokeWidth={strokeWidth}
      />
    </svg>
  );
};
