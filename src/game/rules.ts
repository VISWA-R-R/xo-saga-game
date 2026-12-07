export type PlayerMark = 'X' | 'O';
export type CellValue = PlayerMark | null;
export type BoardState = [
  CellValue, CellValue, CellValue,
  CellValue, CellValue, CellValue,
  CellValue, CellValue, CellValue
];

export type StarterPreference = 'X' | 'O' | 'alternate';

export type ChallengeRule =
  | 'standard'
  | 'corner_opening'
  | 'edge_opening'
  | 'center_bypass_turn1';

export interface WinResult {
  winner: PlayerMark;
  line: [number, number, number];
  lineIndex: number;
}

export type RoundOutcome =
  | { status: 'playing' }
  | { status: 'won'; winner: PlayerMark; line: [number, number, number]; lineIndex: number }
  | { status: 'draw' };

export const WINNING_LINES: ReadonlyArray<[number, number, number]> = [
  [0, 1, 2], // Top row
  [3, 4, 5], // Middle row
  [6, 7, 8], // Bottom row
  [0, 3, 6], // Left column
  [1, 4, 7], // Middle column
  [2, 5, 8], // Right column
  [0, 4, 8], // Main diagonal
  [2, 4, 6], // Anti-diagonal
];

export const CORNER_INDICES = [0, 2, 6, 8] as const;
export const EDGE_INDICES = [1, 3, 5, 7] as const;
export const CENTER_INDEX = 4;

export function createEmptyBoard(): BoardState {
  return [null, null, null, null, null, null, null, null, null];
}

export function isValidCellIndex(index: unknown): index is number {
  return typeof index === 'number' && Number.isInteger(index) && index >= 0 && index <= 8;
}

export function isValidPlayerMark(mark: unknown): mark is PlayerMark {
  return mark === 'X' || mark === 'O';
}

export function getOpponentMark(mark: PlayerMark): PlayerMark {
  return mark === 'X' ? 'O' : 'X';
}

export function checkWinner(board: ReadonlyArray<CellValue>): WinResult | null {
  for (let i = 0; i < WINNING_LINES.length; i++) {
    const line = WINNING_LINES[i];
    const [a, b, c] = line;
    const first = board[a];
    if (first !== null && first === board[b] && first === board[c]) {
      return {
        winner: first,
        line,
        lineIndex: i,
      };
    }
  }
  return null;
}

export function isBoardFull(board: ReadonlyArray<CellValue>): boolean {
  for (let i = 0; i < 9; i++) {
    if (board[i] === null) return false;
  }
  return true;
}

export function evaluateBoard(board: ReadonlyArray<CellValue>): RoundOutcome {
  const win = checkWinner(board);
  if (win) {
    return {
      status: 'won',
      winner: win.winner,
      line: win.line,
      lineIndex: win.lineIndex,
    };
  }
  if (isBoardFull(board)) {
    return { status: 'draw' };
  }
  return { status: 'playing' };
}

export function countMoves(board: ReadonlyArray<CellValue>): number {
  let count = 0;
  for (let i = 0; i < 9; i++) {
    if (board[i] !== null) count++;
  }
  return count;
}

export function isCellAllowedOnMove(
  board: ReadonlyArray<CellValue>,
  cellIndex: number,
  challengeRule: ChallengeRule = 'standard'
): { allowed: boolean; reason?: string } {
  if (challengeRule === 'standard' || countMoves(board) > 0) {
    return { allowed: true };
  }

  if (challengeRule === 'corner_opening') {
    if (!(CORNER_INDICES as ReadonlyArray<number>).includes(cellIndex)) {
      return {
        allowed: false,
        reason: 'Corner Opening rule: Turn 1 must be played on a corner square (1, 3, 7, or 9).',
      };
    }
  } else if (challengeRule === 'edge_opening') {
    if (!(EDGE_INDICES as ReadonlyArray<number>).includes(cellIndex)) {
      return {
        allowed: false,
        reason: 'Edge Opening rule: Turn 1 must be played on an edge square (2, 4, 6, or 8).',
      };
    }
  } else if (challengeRule === 'center_bypass_turn1') {
    if (cellIndex === CENTER_INDEX) {
      return {
        allowed: false,
        reason: 'Center Bypass rule: Square 5 is restricted on Turn 1.',
      };
    }
  }

  return { allowed: true };
}

export function getAvailableMoves(
  board: ReadonlyArray<CellValue>,
  challengeRule: ChallengeRule = 'standard'
): number[] {
  const moves: number[] = [];
  for (let i = 0; i < 9; i++) {
    if (board[i] === null && isCellAllowedOnMove(board, i, challengeRule).allowed) {
      moves.push(i);
    }
  }
  return moves;
}

export type MoveValidationError =
  | 'ROUND_ENDED'
  | 'INVALID_CELL'
  | 'CELL_OCCUPIED'
  | 'NOT_YOUR_TURN'
  | 'CHALLENGE_RULE_VIOLATION';

export type MoveValidationResult =
  | { valid: true }
  | { valid: false; reason: MoveValidationError; message: string };

export function validateMove(
  board: ReadonlyArray<CellValue>,
  cellIndex: unknown,
  currentTurn: PlayerMark,
  actorMark: PlayerMark,
  challengeRule: ChallengeRule = 'standard'
): MoveValidationResult {
  const outcome = evaluateBoard(board);
  if (outcome.status !== 'playing') {
    return {
      valid: false,
      reason: 'ROUND_ENDED',
      message: 'This round has already ended.',
    };
  }

  if (!isValidCellIndex(cellIndex)) {
    return {
      valid: false,
      reason: 'INVALID_CELL',
      message: 'Selected square is out of bounds.',
    };
  }

  if (actorMark !== currentTurn) {
    return {
      valid: false,
      reason: 'NOT_YOUR_TURN',
      message: `It is ${currentTurn} team's turn.`,
    };
  }

  if (board[cellIndex] !== null) {
    return {
      valid: false,
      reason: 'CELL_OCCUPIED',
      message: 'That square is already occupied.',
    };
  }

  const ruleCheck = isCellAllowedOnMove(board, cellIndex, challengeRule);
  if (!ruleCheck.allowed) {
    return {
      valid: false,
      reason: 'CHALLENGE_RULE_VIOLATION',
      message: ruleCheck.reason || 'Opening move restricted by stage rule.',
    };
  }

  return { valid: true };
}

export interface AppliedMove {
  board: BoardState;
  nextTurn: PlayerMark;
  outcome: RoundOutcome;
}

export function applyMove(
  board: ReadonlyArray<CellValue>,
  cellIndex: number,
  currentTurn: PlayerMark,
  challengeRule: ChallengeRule = 'standard'
): AppliedMove {
  const validation = validateMove(
    board,
    cellIndex,
    currentTurn,
    currentTurn,
    challengeRule
  );
  if (!validation.valid) {
    throw new Error(validation.message);
  }
  const nextBoard = [...board] as BoardState;
  nextBoard[cellIndex] = currentTurn;
  const outcome = evaluateBoard(nextBoard);
  return {
    board: nextBoard,
    nextTurn: getOpponentMark(currentTurn),
    outcome,
  };
}

export function resolveStarter(
  preference: StarterPreference,
  roundNumber: number
): PlayerMark {
  if (preference === 'X' || preference === 'O') {
    return preference;
  }
  return roundNumber % 2 === 1 ? 'X' : 'O';
}

export interface RoundPointsBreakdown {
  xPoints: number;
  oPoints: number;
  resultMessage: string;
  pointsMessage: string;
}

export function getRoundResultDetails(outcome: RoundOutcome): RoundPointsBreakdown | null {
  if (outcome.status === 'playing') return null;

  if (outcome.status === 'won') {
    if (outcome.winner === 'X') {
      return {
        xPoints: 1,
        oPoints: 0,
        resultMessage: 'Congratulations! X team wins!',
        pointsMessage: 'Round points: X team +1 pt · O team +0 pts',
      };
    }
    return {
      xPoints: 0,
      oPoints: 1,
      resultMessage: 'Congratulations! O team wins!',
      pointsMessage: 'Round points: O team +1 pt · X team +0 pts',
    };
  }

  return {
    xPoints: 1,
    oPoints: 1,
    resultMessage: 'It’s a draw!',
    pointsMessage: 'Round points: Both X team (+1 pt) and O team (+1 pt) earn 1 point on a draw.',
  };
}
