import {
  BoardState,
  CellValue,
  ChallengeRule,
  PlayerMark,
  checkWinner,
  countMoves,
  getAvailableMoves,
  getOpponentMark,
  isBoardFull,
} from './rules';

export type BotDifficulty = 'easy' | 'medium' | 'hard';

function findImmediateWinningMove(
  board: ReadonlyArray<CellValue>,
  mark: PlayerMark,
  challengeRule: ChallengeRule
): number | null {
  const available = getAvailableMoves(board, challengeRule);
  for (const idx of available) {
    const copy = [...board];
    copy[idx] = mark;
    if (checkWinner(copy)?.winner === mark) {
      return idx;
    }
  }
  return null;
}

function minimax(
  board: CellValue[],
  depth: number,
  isMaximizing: boolean,
  botMark: PlayerMark,
  humanMark: PlayerMark,
  alpha: number,
  beta: number
): number {
  const win = checkWinner(board);
  if (win) {
    return win.winner === botMark ? 10 - depth : depth - 10;
  }
  if (isBoardFull(board)) {
    return 0;
  }

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = botMark;
        const score = minimax(board, depth + 1, false, botMark, humanMark, alpha, beta);
        board[i] = null;
        if (score > best) best = score;
        if (best > alpha) alpha = best;
        if (beta <= alpha) break;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = humanMark;
        const score = minimax(board, depth + 1, true, botMark, humanMark, alpha, beta);
        board[i] = null;
        if (score < best) best = score;
        if (best < beta) beta = best;
        if (beta <= alpha) break;
      }
    }
    return best;
  }
}

function chooseOptimalMove(
  board: BoardState,
  botMark: PlayerMark,
  challengeRule: ChallengeRule
): number {
  const available = getAvailableMoves(board, challengeRule);
  if (available.length === 0) {
    throw new Error('No available moves for bot.');
  }

  // On completely empty board, pick best allowed opening (center if allowed, else corner/allowed)
  if (countMoves(board) === 0) {
    if (challengeRule === 'standard') {
      const openings = [0, 2, 4, 6, 8];
      return openings[Math.floor(Math.random() * openings.length)];
    }
    return available[Math.floor(Math.random() * available.length)];
  }

  const humanMark = getOpponentMark(botMark);
  const working = [...board];
  let bestScore = -Infinity;
  let bestMoves: number[] = [];

  for (const idx of available) {
    working[idx] = botMark;
    const score = minimax(working, 0, false, botMark, humanMark, -Infinity, Infinity);
    working[idx] = null;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [idx];
    } else if (score === bestScore) {
      bestMoves.push(idx);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function chooseMediumMove(
  board: BoardState,
  botMark: PlayerMark,
  challengeRule: ChallengeRule
): number {
  const available = getAvailableMoves(board, challengeRule);
  if (available.length === 0) {
    throw new Error('No available moves for bot.');
  }

  const winningMove = findImmediateWinningMove(board, botMark, challengeRule);
  if (winningMove !== null) return winningMove;

  const humanMark = getOpponentMark(botMark);
  const blockMove = findImmediateWinningMove(board, humanMark, challengeRule);
  if (blockMove !== null && Math.random() < 0.85) {
    return blockMove;
  }

  if (Math.random() < 0.5) {
    return chooseOptimalMove(board, botMark, challengeRule);
  }

  if (available.includes(4) && Math.random() < 0.7) {
    return 4;
  }

  const corners = [0, 2, 6, 8].filter((c) => available.includes(c));
  if (corners.length > 0 && Math.random() < 0.65) {
    return corners[Math.floor(Math.random() * corners.length)];
  }

  return available[Math.floor(Math.random() * available.length)];
}

function chooseEasyMove(
  board: BoardState,
  botMark: PlayerMark,
  challengeRule: ChallengeRule
): number {
  const available = getAvailableMoves(board, challengeRule);
  if (available.length === 0) {
    throw new Error('No available moves for bot.');
  }

  const winningMove = findImmediateWinningMove(board, botMark, challengeRule);
  if (winningMove !== null && Math.random() < 0.4) {
    return winningMove;
  }

  return available[Math.floor(Math.random() * available.length)];
}

export function chooseBotMove(
  board: BoardState,
  botMark: PlayerMark,
  difficulty: BotDifficulty,
  challengeRule: ChallengeRule = 'standard'
): number {
  switch (difficulty) {
    case 'easy':
      return chooseEasyMove(board, botMark, challengeRule);
    case 'medium':
      return chooseMediumMove(board, botMark, challengeRule);
    case 'hard':
      return chooseOptimalMove(board, botMark, challengeRule);
  }
}
