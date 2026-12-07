import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Loader2,
  Play,
  RotateCcw,
  ShieldAlert,
  Trophy,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { BotDifficulty, chooseBotMove } from '../game/bot';
import {
  CAMPAIGN_CHAPTERS,
  CampaignLevel,
  StageEvaluation,
  StageProgressStats,
  TOTAL_CAMPAIGN_LEVELS,
  evaluateStageStatus,
  getCampaignLevel,
  getStageMatchConfig,
} from '../game/campaign';
import {
  BoardState,
  ChallengeRule,
  PlayerMark,
  RoundOutcome,
  StarterPreference,
  applyMove,
  countMoves,
  createEmptyBoard,
  getOpponentMark,
  getRoundResultDetails,
  resolveStarter,
  validateMove,
} from '../game/rules';
import { useAuth } from '../context/AuthContext';
import { OnlineClientSnapshot, OnlineGameClient } from '../network/onlineClient';
import { SessionScores } from '../network/protocol';
import { soundEngine } from '../utils/sound';
import { Board } from './Board';
import { MarkGlyph } from './MarkGlyph';
import { Scoreboard } from './Scoreboard';

export type GameModeConfig =
  | { kind: 'local' }
  | { kind: 'bot'; difficulty: BotDifficulty }
  | { kind: 'online' }
  | { kind: 'campaign'; level: CampaignLevel };

interface GameViewProps {
  mode: GameModeConfig;
  onlineClient: OnlineGameClient;
  onlineSnapshot: OnlineClientSnapshot;
  isOnline: boolean;
  onReturnToMenu: () => void;
  onStartNewOnlineRoom: () => void;
  onBackToCampaign?: () => void;
  onAdvanceCampaignLevel?: (nextLevel: CampaignLevel) => void;
  onActiveMatchChange?: (hasActiveMatch: boolean) => void;
}

type ConfirmAction =
  | { kind: 'restart_round' }
  | { kind: 'reset_scores' }
  | { kind: 'restart_stage' };

export const GameView: React.FC<GameViewProps> = ({
  mode,
  onlineClient,
  onlineSnapshot,
  isOnline,
  onReturnToMenu,
  onStartNewOnlineRoom,
  onBackToCampaign,
  onAdvanceCampaignLevel,
  onActiveMatchChange,
}) => {
  const isCampaign = mode.kind === 'campaign';
  const campaignLevel = isCampaign ? mode.level : null;
  const initialStageConfig = campaignLevel
    ? getStageMatchConfig(campaignLevel, 0)
    : null;

  // Offline / Local / Bot / Campaign state
  const [difficulty, setDifficulty] = useState<BotDifficulty>(
    campaignLevel
      ? initialStageConfig!.difficulty
      : mode.kind === 'bot'
        ? mode.difficulty
        : 'medium'
  );
  const [humanMark, setHumanMark] = useState<PlayerMark>(
    campaignLevel ? initialStageConfig!.humanMark : 'X'
  );
  const [starterPref, setStarterPref] = useState<StarterPreference>('X');
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [board, setBoard] = useState<BoardState>(() => createEmptyBoard());
  const [currentTurn, setCurrentTurn] = useState<PlayerMark>(
    campaignLevel ? initialStageConfig!.starterMark : 'X'
  );
  const [outcome, setOutcome] = useState<RoundOutcome>({ status: 'playing' });
  const [scores, setScores] = useState<SessionScores>({ X: 0, O: 0, draws: 0 });
  const [isBotThinking, setIsBotThinking] = useState(false);

  // Campaign stage progression state
  const [showBriefing, setShowBriefing] = useState<boolean>(isCampaign);
  const [stageMatchIndex, setStageMatchIndex] = useState<number>(0);
  const [stageStats, setStageStats] = useState<StageProgressStats>({
    matchesPlayed: 0,
    points: 0,
    wins: 0,
    draws: 0,
    losses: 0,
  });
  const [stageEvaluation, setStageEvaluation] =
    useState<StageEvaluation>('in_progress');

  // Confirmation dialog, feedback, copy & countdown state
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmAction | null>(
    null
  );
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const { recordMatchOutcome, markLevelCompleted } = useAuth();
  const noticeTimerRef = useRef<number | null>(null);
  const botTimerRef = useRef<number | null>(null);
  const prevOnlineOutcomeRef = useRef<string>('playing');
  const prevOnlineMoveCountRef = useRef<number>(0);
  const recordedRoundKeyRef = useRef<string | null>(null);
  const processedCampaignMatchRef = useRef<number>(-1);

  const activeChallengeRule: ChallengeRule = campaignLevel
    ? campaignLevel.challengeRule
    : 'standard';

  const showNotice = (msg: string) => {
    setFeedbackNotice(msg);
    if (noticeTimerRef.current !== null) {
      clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setFeedbackNotice(null);
    }, 2600);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) clearTimeout(noticeTimerRef.current);
      if (botTimerRef.current !== null) clearTimeout(botTimerRef.current);
    };
  }, []);

  // Live countdown ticker when opponent disconnects in online mode
  const onlineRoom = mode.kind === 'online' ? onlineSnapshot.roomState : null;
  const opponentMark =
    mode.kind === 'online' && onlineSnapshot.yourMark
      ? getOpponentMark(onlineSnapshot.yourMark)
      : null;
  const opponentPresence =
    onlineRoom && opponentMark ? onlineRoom.players[opponentMark] : null;
  const opponentDisconnectedMidGame =
    Boolean(opponentPresence?.joined) &&
    !opponentPresence?.connected &&
    onlineRoom?.phase !== 'abandoned';

  useEffect(() => {
    if (!opponentDisconnectedMidGame) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [opponentDisconnectedMidGame]);

  // Play subtle audio cues when online state updates
  useEffect(() => {
    if (mode.kind !== 'online' || !onlineRoom) return;
    const moveCount = countMoves(onlineRoom.board);
    const statusKey =
      onlineRoom.outcome.status === 'won'
        ? `won-${onlineRoom.outcome.winner}-${onlineRoom.roundId}`
        : onlineRoom.outcome.status === 'draw'
          ? `draw-${onlineRoom.roundId}`
          : `playing-${onlineRoom.roundId}`;

    if (moveCount > prevOnlineMoveCountRef.current) {
      const lastMovedMark = getOpponentMark(onlineRoom.currentTurn);
      if (onlineRoom.outcome.status === 'playing') {
        soundEngine.playMove(lastMovedMark);
      }
    }
    prevOnlineMoveCountRef.current = moveCount;

    if (statusKey !== prevOnlineOutcomeRef.current) {
      if (onlineRoom.outcome.status === 'won') {
        soundEngine.playWin();
      } else if (onlineRoom.outcome.status === 'draw') {
        soundEngine.playDraw();
      }
      prevOnlineOutcomeRef.current = statusKey;
    }
  }, [mode.kind, onlineRoom]);

  // Record finished Bot, Campaign, or Online round outcomes to profile & leaderboard
  useEffect(() => {
    if (mode.kind === 'local') return;

    if (mode.kind === 'bot' || mode.kind === 'campaign') {
      if (outcome.status === 'playing') {
        recordedRoundKeyRef.current = null;
        return;
      }
      const key = `${mode.kind}-${campaignLevel?.level ?? 0}-${roundNumber}-${stageMatchIndex}-${outcome.status}-${board.join('')}`;
      if (recordedRoundKeyRef.current === key) return;
      recordedRoundKeyRef.current = key;
      const result =
        outcome.status === 'draw'
          ? 'draw'
          : outcome.winner === humanMark
            ? 'win'
            : 'loss';
      void recordMatchOutcome(result).catch(() => undefined);
    } else if (mode.kind === 'online' && onlineRoom && onlineSnapshot.yourMark) {
      if (onlineRoom.outcome.status === 'playing') return;
      const key = `online-${onlineRoom.roomCode}-${onlineRoom.roundId}`;
      if (recordedRoundKeyRef.current === key) return;
      recordedRoundKeyRef.current = key;
      const result =
        onlineRoom.outcome.status === 'draw'
          ? 'draw'
          : onlineRoom.outcome.winner === onlineSnapshot.yourMark
            ? 'win'
            : 'loss';
      void recordMatchOutcome(result).catch(() => undefined);
    }
  }, [
    board,
    campaignLevel?.level,
    humanMark,
    mode.kind,
    onlineRoom,
    onlineSnapshot.yourMark,
    outcome,
    recordMatchOutcome,
    roundNumber,
    stageMatchIndex,
  ]);

  // Evaluate Campaign stage progress when each stage match concludes
  useEffect(() => {
    if (!campaignLevel) return;
    if (outcome.status === 'playing') return;
    if (processedCampaignMatchRef.current === stageMatchIndex) return;
    processedCampaignMatchRef.current = stageMatchIndex;

    const matchResult =
      outcome.status === 'draw'
        ? 'draw'
        : outcome.winner === humanMark
          ? 'win'
          : 'loss';

    const nextStats: StageProgressStats = {
      matchesPlayed: stageStats.matchesPlayed + 1,
      points: stageStats.points + (matchResult === 'loss' ? 0 : 1),
      wins: stageStats.wins + (matchResult === 'win' ? 1 : 0),
      draws: stageStats.draws + (matchResult === 'draw' ? 1 : 0),
      losses: stageStats.losses + (matchResult === 'loss' ? 1 : 0),
    };
    const nextEval = evaluateStageStatus(campaignLevel, nextStats);
    setStageStats(nextStats);
    setStageEvaluation(nextEval);

    if (nextEval === 'passed') {
      void markLevelCompleted(campaignLevel.level).catch(() => undefined);
    }
  }, [
    campaignLevel,
    humanMark,
    markLevelCompleted,
    outcome,
    stageMatchIndex,
    stageStats,
  ]);

  // Reset local / bot board cleanly
  const startOfflineRound = (
    nextRoundNum: number,
    nextStarterPref: StarterPreference = starterPref
  ) => {
    if (botTimerRef.current !== null) {
      clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
    setIsBotThinking(false);
    setRoundNumber(nextRoundNum);
    setBoard(createEmptyBoard());
    setCurrentTurn(resolveStarter(nextStarterPref, nextRoundNum));
    setOutcome({ status: 'playing' });
    setFeedbackNotice(null);
  };

  // Start or advance Campaign stage match
  const startCampaignMatch = (
    nextMatchIdx: number,
    resetEntireStage: boolean
  ) => {
    if (!campaignLevel) return;
    if (botTimerRef.current !== null) {
      clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
    const cfg = getStageMatchConfig(campaignLevel, nextMatchIdx);
    setIsBotThinking(false);
    setDifficulty(cfg.difficulty);
    setHumanMark(cfg.humanMark);
    setStageMatchIndex(nextMatchIdx);
    setRoundNumber(nextMatchIdx + 1);
    setBoard(createEmptyBoard());
    setCurrentTurn(cfg.starterMark);
    setOutcome({ status: 'playing' });
    setFeedbackNotice(null);

    if (resetEntireStage) {
      processedCampaignMatchRef.current = -1;
      setScores({ X: 0, O: 0, draws: 0 });
      setStageStats({
        matchesPlayed: 0,
        points: 0,
        wins: 0,
        draws: 0,
        losses: 0,
      });
      setStageEvaluation('in_progress');
      setShowBriefing(true);
    }
  };

  // Bot turn automation (Bot & Campaign modes)
  const isAiMode = mode.kind === 'bot' || mode.kind === 'campaign';
  const botMark = getOpponentMark(humanMark);

  useEffect(() => {
    if (!isAiMode) return;
    if (showBriefing) return;
    if (outcome.status !== 'playing') return;
    if (currentTurn !== botMark) return;

    setIsBotThinking(true);
    const delayMs = difficulty === 'hard' ? 360 : difficulty === 'medium' ? 320 : 260;

    botTimerRef.current = window.setTimeout(() => {
      botTimerRef.current = null;
      const moveIdx = chooseBotMove(
        board,
        botMark,
        difficulty,
        activeChallengeRule
      );
      const applied = applyMove(board, moveIdx, botMark, activeChallengeRule);
      setBoard(applied.board);
      setCurrentTurn(applied.nextTurn);
      setOutcome(applied.outcome);
      setIsBotThinking(false);

      if (applied.outcome.status === 'won') {
        const winner = applied.outcome.winner;
        setScores((prev) => ({ ...prev, [winner]: prev[winner] + 1 }));
        soundEngine.playWin();
      } else if (applied.outcome.status === 'draw') {
        // Draw awards 1 point to both X team and O team
        setScores((prev) => ({
          X: prev.X + 1,
          O: prev.O + 1,
          draws: prev.draws + 1,
        }));
        soundEngine.playDraw();
      } else {
        soundEngine.playMove(botMark);
      }
    }, delayMs);

    return () => {
      if (botTimerRef.current !== null) {
        clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [
    activeChallengeRule,
    board,
    botMark,
    currentTurn,
    difficulty,
    isAiMode,
    outcome.status,
    showBriefing,
  ]);

  // Derived active board, turn, outcome, and scores depending on mode
  const activeBoard = onlineRoom ? onlineRoom.board : board;
  const activeTurn = onlineRoom ? onlineRoom.currentTurn : currentTurn;
  const activeOutcome = onlineRoom ? onlineRoom.outcome : outcome;
  const activeScores = onlineRoom ? onlineRoom.scores : scores;
  const activeRoundNumber = onlineRoom ? onlineRoom.roundNumber : roundNumber;

  const hasActiveMatchInProgress =
    mode.kind === 'online'
      ? Boolean(onlineRoom && onlineRoom.phase !== 'abandoned' && (onlineRoom.phase === 'playing' || countMoves(onlineRoom.board) > 0))
      : !showBriefing && activeOutcome.status === 'playing' && countMoves(activeBoard) > 0;

  useEffect(() => {
    onActiveMatchChange?.(hasActiveMatchInProgress);
    return () => {
      onActiveMatchChange?.(false);
    };
  }, [hasActiveMatchInProgress, onActiveMatchChange]);

  const canInteract = useMemo(() => {
    if (showBriefing) return false;
    if (activeOutcome.status !== 'playing') return false;
    if (mode.kind === 'local') return true;
    if (isAiMode) return currentTurn === humanMark && !isBotThinking;
    if (mode.kind === 'online') {
      return (
        Boolean(onlineRoom) &&
        onlineRoom?.phase === 'playing' &&
        onlineSnapshot.yourMark === onlineRoom.currentTurn &&
        onlineSnapshot.transport !== 'reconnecting' &&
        onlineSnapshot.transport !== 'disconnected'
      );
    }
    return false;
  }, [
    activeOutcome.status,
    currentTurn,
    humanMark,
    isAiMode,
    isBotThinking,
    mode.kind,
    onlineRoom,
    onlineSnapshot.transport,
    onlineSnapshot.yourMark,
    showBriefing,
  ]);

  const previewMark: PlayerMark | null = useMemo(() => {
    if (!canInteract) return null;
    if (mode.kind === 'online') return onlineSnapshot.yourMark;
    return activeTurn;
  }, [activeTurn, canInteract, mode.kind, onlineSnapshot.yourMark]);

  const handleCellSelect = (index: number) => {
    if (mode.kind === 'online') {
      const ok = onlineClient.sendMove(index);
      if (!ok) {
        soundEngine.playInvalid();
        showNotice('Wait for your turn or choose an empty square.');
      }
      return;
    }

    const actor = isAiMode ? humanMark : currentTurn;
    const validation = validateMove(
      board,
      index,
      currentTurn,
      actor,
      activeChallengeRule
    );
    if (!validation.valid) {
      soundEngine.playInvalid();
      showNotice(validation.message);
      return;
    }

    const applied = applyMove(board, index, currentTurn, activeChallengeRule);
    setBoard(applied.board);
    setCurrentTurn(applied.nextTurn);
    setOutcome(applied.outcome);
    setFeedbackNotice(null);

    if (applied.outcome.status === 'won') {
      const winner = applied.outcome.winner;
      setScores((prev) => ({ ...prev, [winner]: prev[winner] + 1 }));
      soundEngine.playWin();
    } else if (applied.outcome.status === 'draw') {
      // Draw awards 1 point to both X team and O team
      setScores((prev) => ({
        X: prev.X + 1,
        O: prev.O + 1,
        draws: prev.draws + 1,
      }));
      soundEngine.playDraw();
    } else {
      soundEngine.playMove(currentTurn);
    }
  };

  const handleInvalidAttempt = (
    _idx: number,
    reason: 'occupied' | 'locked' | 'rule',
    ruleMessage?: string
  ) => {
    soundEngine.playInvalid();
    if (reason === 'rule') {
      showNotice(
        ruleMessage || 'That square is restricted on Turn 1 by the stage rule.'
      );
      return;
    }
    if (reason === 'occupied') {
      showNotice('That square is already occupied. Pick an empty square.');
      return;
    }
    if (showBriefing) {
      showNotice('Review the stage briefing and select Start Match to begin.');
    } else if (activeOutcome.status !== 'playing') {
      showNotice('This round has ended. Choose Play Again or Restart Round.');
    } else if (isAiMode && isBotThinking) {
      showNotice('Wait for the bot to finish its move.');
    } else if (mode.kind === 'online') {
      if (onlineRoom?.phase === 'waiting') {
        showNotice('Waiting for O team to join the room.');
      } else if (onlineRoom?.phase === 'abandoned') {
        showNotice('This match has ended.');
      } else if (onlineSnapshot.yourMark !== onlineRoom?.currentTurn) {
        showNotice(`It is ${onlineRoom?.currentTurn} team's turn.`);
      }
    }
  };

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!onlineRoom) return;
    const text =
      kind === 'code'
        ? onlineRoom.roomCode
        : `${window.location.origin}/?room=${onlineRoom.roomCode}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      showNotice(`Share code: ${onlineRoom.roomCode}`);
    }
  };

  // Confirm before resetting an active match (moves already placed on board) or non-zero scores
  const requestRestartRound = () => {
    const hasMovesOnActiveBoard =
      activeOutcome.status === 'playing' && countMoves(activeBoard) > 0;

    if (mode.kind === 'campaign') {
      if (hasMovesOnActiveBoard || stageStats.matchesPlayed > 0) {
        setPendingConfirm({ kind: 'restart_stage' });
        return;
      }
      startCampaignMatch(0, true);
      return;
    }

    if (hasMovesOnActiveBoard) {
      setPendingConfirm({ kind: 'restart_round' });
      return;
    }

    if (mode.kind === 'online') {
      onlineClient.requestRestartRound();
    } else {
      startOfflineRound(roundNumber);
    }
  };

  const requestResetScores = () => {
    const hasScores =
      activeScores.X > 0 || activeScores.O > 0 || activeScores.draws > 0;
    if (!hasScores) return;
    setPendingConfirm({ kind: 'reset_scores' });
  };

  const executeConfirmedAction = () => {
    if (!pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);

    if (action.kind === 'restart_round') {
      if (mode.kind === 'online') {
        onlineClient.requestRestartRound();
      } else {
        startOfflineRound(roundNumber);
        showNotice('Round restarted.');
      }
    } else if (action.kind === 'reset_scores') {
      if (mode.kind === 'online') {
        onlineClient.resetScores();
      } else {
        setScores({ X: 0, O: 0, draws: 0 });
        showNotice('Match scores reset.');
      }
    } else if (action.kind === 'restart_stage') {
      startCampaignMatch(0, true);
    }
  };

  // Consistent X team and O team labels across Scoreboard & Turn UI
  const diffLabel = difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
  const labelX =
    mode.kind === 'local'
      ? 'X team'
      : isAiMode
        ? humanMark === 'X'
          ? 'You (X team)'
          : `Bot · ${diffLabel} (X team)`
        : onlineSnapshot.yourMark === 'X'
          ? 'You (X team)'
          : 'Opponent (X team)';

  const labelO =
    mode.kind === 'local'
      ? 'O team'
      : isAiMode
        ? humanMark === 'O'
          ? 'You (O team)'
          : `Bot · ${diffLabel} (O team)`
        : onlineSnapshot.yourMark === 'O'
          ? 'You (O team)'
          : 'Opponent (O team)';

  const roundResultDetails = useMemo(
    () => getRoundResultDetails(activeOutcome),
    [activeOutcome]
  );

  const statusBanner = useMemo(() => {
    if (mode.kind === 'online' && onlineRoom) {
      if (onlineRoom.phase === 'abandoned') {
        return {
          tone: 'error' as const,
          title: 'Match Abandoned',
          detail:
            onlineRoom.abandonedReason ||
            'A player left the match. Return to Game Hub or start a new room.',
        };
      }
      if (onlineRoom.phase === 'waiting') {
        return {
          tone: 'neutral' as const,
          title: `Waiting for O team to join room ${onlineRoom.roomCode}`,
          detail: 'Share the room code or invite link above to begin.',
        };
      }
      if (opponentDisconnectedMidGame && opponentPresence?.reconnectDeadline) {
        const secsLeft = Math.max(
          0,
          Math.ceil((opponentPresence.reconnectDeadline - nowMs) / 1000)
        );
        return {
          tone: 'warning' as const,
          title: `Opponent (${opponentMark} team) disconnected`,
          detail: `Waiting up to ${secsLeft}s for them to reconnect...`,
        };
      }
      if (
        onlineSnapshot.transport === 'reconnecting' ||
        onlineSnapshot.transport === 'disconnected'
      ) {
        return {
          tone: 'warning' as const,
          title: 'Reconnecting to match...',
          detail: 'Attempting to restore your live room connection.',
        };
      }
    }

    if (roundResultDetails && activeOutcome.status !== 'playing') {
      return {
        tone:
          activeOutcome.status === 'won'
            ? activeOutcome.winner === 'X'
              ? ('x' as const)
              : ('o' as const)
            : ('neutral' as const),
        title: roundResultDetails.resultMessage,
        detail: roundResultDetails.pointsMessage,
      };
    }

    if (isAiMode) {
      if (showBriefing) {
        return {
          tone: 'neutral' as const,
          title: `Stage Briefing — Level ${campaignLevel?.level}`,
          detail: 'Read the stage objective and opening rules below before starting.',
        };
      }
      if (currentTurn === botMark) {
        return {
          tone: 'neutral' as const,
          title: `Bot (${botMark} team) is thinking...`,
          detail: 'Calculating the next move.',
        };
      }
      return {
        tone: humanMark === 'X' ? ('x' as const) : ('o' as const),
        title: `Your Turn — ${humanMark} team`,
        detail:
          activeChallengeRule !== 'standard' && countMoves(board) === 0
            ? campaignLevel?.challengeSummary || 'Select a highlighted opening square.'
            : 'Select an empty square on the board.',
      };
    }

    if (mode.kind === 'online') {
      const isYourTurn = onlineSnapshot.yourMark === activeTurn;
      return {
        tone: activeTurn === 'X' ? ('x' as const) : ('o' as const),
        title: isYourTurn
          ? `Your Turn — ${activeTurn} team`
          : `Opponent's Turn — ${activeTurn} team`,
        detail: isYourTurn
          ? 'Select an empty square to place your mark.'
          : 'Waiting for your opponent to move.',
      };
    }

    return {
      tone: activeTurn === 'X' ? ('x' as const) : ('o' as const),
      title: `${activeTurn} team's Turn`,
      detail: 'Select an empty square to place your mark.',
    };
  }, [
    activeChallengeRule,
    activeOutcome.status,
    activeTurn,
    board,
    botMark,
    campaignLevel?.challengeSummary,
    campaignLevel?.level,
    currentTurn,
    humanMark,
    isAiMode,
    mode.kind,
    nowMs,
    onlineRoom,
    onlineSnapshot.transport,
    onlineSnapshot.yourMark,
    opponentDisconnectedMidGame,
    opponentMark,
    opponentPresence?.reconnectDeadline,
    roundResultDetails,
    showBriefing,
  ]);

  const bannerClasses = {
    x: 'border-[#FF4D5A]/60 bg-[#FF4D5A]/15 text-white',
    o: 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-white',
    neutral: 'border-[#252C3B] bg-[#131720] text-white',
    warning: 'border-amber-500/50 bg-amber-500/15 text-amber-100',
    error: 'border-red-500/50 bg-red-500/15 text-red-100',
  }[statusBanner.tone];

  // Online Rematch & Restart state
  const yourOnlineMark = onlineSnapshot.yourMark;
  const youVotedRematch = Boolean(
    yourOnlineMark && onlineRoom?.rematchVotes.includes(yourOnlineMark)
  );
  const opponentVotedRematch = Boolean(
    opponentMark && onlineRoom?.rematchVotes.includes(opponentMark)
  );
  const youVotedRestart = Boolean(
    yourOnlineMark && onlineRoom?.restartVotes.includes(yourOnlineMark)
  );
  const opponentVotedRestart = Boolean(
    opponentMark && onlineRoom?.restartVotes.includes(opponentMark)
  );

  const modeTitle =
    mode.kind === 'local'
      ? 'Local Two-Player'
      : mode.kind === 'bot'
        ? `Play Against a Bot · ${diffLabel}`
        : mode.kind === 'campaign'
          ? `Level ${mode.level.level}: ${mode.level.title}`
          : `Online Room · ${onlineRoom?.roomCode ?? ''}`;

  const transportLabel =
    onlineSnapshot.transport === 'p2p'
      ? 'Direct P2P'
      : onlineSnapshot.transport === 'relay'
        ? 'Server Relay'
        : onlineSnapshot.transport === 'reconnecting'
          ? 'Reconnecting...'
          : onlineSnapshot.transport === 'connecting'
            ? 'Connecting...'
            : 'Disconnected';

  const nextCampaignLevel = campaignLevel
    ? getCampaignLevel(campaignLevel.level + 1)
    : undefined;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-8">
      {/* Top Action & Mode Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={
              isCampaign && onBackToCampaign ? onBackToCampaign : onReturnToMenu
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#262E3E] bg-[#131720] px-3 py-2 text-xs sm:text-sm font-medium text-zinc-200 hover:bg-[#1B2130] transition-colors min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{isCampaign ? 'Campaign' : 'Game Hub'}</span>
          </button>

          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-lg font-bold text-white truncate">
              {modeTitle}
            </h1>
            <p className="text-xs text-zinc-400">
              {campaignLevel ? (
                <>
                  <span>
                    {CAMPAIGN_CHAPTERS.find((c) => c.id === campaignLevel.chapter)?.title ??
                      'Championship'}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span>
                    Level {campaignLevel.level}/{TOTAL_CAMPAIGN_LEVELS} · Match{' '}
                    {Math.min(stageMatchIndex + 1, campaignLevel.totalMatches)} of{' '}
                    {campaignLevel.totalMatches}
                  </span>
                </>
              ) : (
                <span>Round {activeRoundNumber}</span>
              )}
              {mode.kind !== 'online' && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>{isOnline ? 'Offline-ready' : 'Offline mode'}</span>
                </>
              )}
              {mode.kind === 'online' && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="inline-flex items-center gap-1">
                    {onlineSnapshot.transport === 'p2p' ||
                    onlineSnapshot.transport === 'relay' ? (
                      <Wifi className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <WifiOff className="w-3 h-3 text-amber-400" aria-hidden="true" />
                    )}
                    {transportLabel}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Share Room Code / Link in Online Mode */}
        {mode.kind === 'online' && onlineRoom && onlineRoom.phase !== 'abandoned' && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy('code')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262E3E] bg-[#131720] px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-[#1B2130] min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap"
            >
              {copiedType === 'code' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="font-mono-nums">{onlineRoom.roomCode}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopy('link')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262E3E] bg-[#131720] px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-[#1B2130] min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap"
            >
              {copiedType === 'link' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copiedType === 'link' ? 'Copied Link' : 'Invite Link'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Campaign Stage HUD */}
      {campaignLevel && (
        <section
          aria-label="Campaign Stage Progress"
          className="mb-5 rounded-2xl border border-[#252C3B] bg-[#131720] p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#38BDF8]">
                Stage Objective
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white">
                {campaignLevel.objective}
              </p>
            </div>
            <div className="flex items-center gap-4 font-mono-nums text-xs">
              <div>
                <span className="text-zinc-400">Stage Pts </span>
                <strong className="text-white">
                  {stageStats.points}/{campaignLevel.minPoints}
                </strong>
              </div>
              <div>
                <span className="text-zinc-400">W/D/L </span>
                <strong className="text-white">
                  {stageStats.wins}/{stageStats.draws}/{stageStats.losses}
                </strong>
              </div>
              <div>
                <span className="text-zinc-400">Max Losses </span>
                <strong className="text-white">{campaignLevel.maxLosses}</strong>
              </div>
            </div>
          </div>

          {campaignLevel.challengeSummary && (
            <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200">
              Special Rule: {campaignLevel.challengeSummary}
            </div>
          )}
        </section>
      )}

      {/* Pre-Round Stage Briefing Card (Campaign) */}
      {campaignLevel && showBriefing && (
        <section
          aria-label="Pre-Round Stage Briefing"
          className="mb-5 rounded-2xl border border-[#38BDF8]/50 bg-[#151D2B] p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#38BDF8]/20 text-[#38BDF8] shrink-0">
              <Trophy className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Level {campaignLevel.level}: {campaignLevel.title}
              </h2>
              <p className="mt-1 text-sm text-zinc-200 leading-relaxed">
                {campaignLevel.briefing}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl border border-[#252E42] bg-[#0F141E] p-3">
              <p className="text-zinc-400">Matches in Stage</p>
              <p className="mt-0.5 font-bold text-white">
                {campaignLevel.totalMatches} matches
              </p>
            </div>
            <div className="rounded-xl border border-[#252E42] bg-[#0F141E] p-3">
              <p className="text-zinc-400">Opening Seat</p>
              <p className="mt-0.5 font-bold text-white">
                {humanMark === 'X'
                  ? 'You open as X team'
                  : 'Bot opens X · You play O team'}
              </p>
            </div>
            <div className="rounded-xl border border-[#252E42] bg-[#0F141E] p-3">
              <p className="text-zinc-400">Target to Clear</p>
              <p className="mt-0.5 font-bold text-white">
                {campaignLevel.minPoints} pts · {campaignLevel.minWins}+ wins ·{' '}
                {campaignLevel.maxLosses} max losses
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowBriefing(false)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-zinc-950 hover:bg-zinc-100 transition-colors min-h-[44px]"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Start Match 1</span>
          </button>
        </section>
      )}

      {/* Match Options Bar (Local & Free-Play Bot only) */}
      {(mode.kind === 'local' || mode.kind === 'bot') && (
        <section
          aria-label="Match Settings"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#232936] bg-[#131720] px-3.5 py-2.5"
        >
          {mode.kind === 'bot' && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-zinc-400">Difficulty</span>
              <div className="inline-flex rounded-lg bg-[#0D1017] p-0.5 border border-[#212736]">
                {(['easy', 'medium', 'hard'] as const).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    aria-pressed={difficulty === diff}
                    onClick={() => {
                      setDifficulty(diff);
                      startOfflineRound(1, starterPref);
                    }}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                      difficulty === diff
                        ? 'bg-[#38BDF8] text-zinc-950'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode.kind === 'bot' && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-zinc-400">Your Team</span>
              <div className="inline-flex rounded-lg bg-[#0D1017] p-0.5 border border-[#212736]">
                {(['X', 'O'] as const).map((mark) => (
                  <button
                    key={mark}
                    type="button"
                    aria-pressed={humanMark === mark}
                    onClick={() => {
                      setHumanMark(mark);
                      startOfflineRound(1, starterPref);
                    }}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      humanMark === mark
                        ? 'bg-white text-zinc-950'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {mark} team
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-zinc-400">Starts</span>
            <div className="inline-flex rounded-lg bg-[#0D1017] p-0.5 border border-[#212736]">
              {(
                [
                  { value: 'X', label: 'X team' },
                  { value: 'O', label: 'O team' },
                  { value: 'alternate', label: 'Alternate' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={starterPref === opt.value}
                  onClick={() => {
                    setStarterPref(opt.value);
                    startOfflineRound(1, opt.value);
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    starterPref === opt.value
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Scoreboard */}
      <Scoreboard
        scores={activeScores}
        currentTurn={activeTurn}
        isRoundActive={
          !showBriefing &&
          activeOutcome.status === 'playing' &&
          (mode.kind !== 'online' || onlineRoom?.phase === 'playing')
        }
        labelX={labelX}
        labelO={labelO}
        disableReset={
          isCampaign ||
          (mode.kind === 'online' && onlineRoom?.phase === 'abandoned')
        }
        onResetScores={requestResetScores}
      />

      {/* Turn / Result / Guidance Banner */}
      <div
        role="status"
        aria-live="polite"
        className={`mt-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 transition-colors ${bannerClasses}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {mode.kind === 'online' && onlineRoom?.phase === 'waiting' ? (
            <Loader2 className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
          ) : activeOutcome.status === 'playing' &&
            !showBriefing &&
            (mode.kind !== 'online' || onlineRoom?.phase === 'playing') ? (
            <span
              className={`shrink-0 ${
                activeTurn === 'X' ? 'text-[#FF4D5A]' : 'text-[#38BDF8]'
              }`}
            >
              <MarkGlyph mark={activeTurn} className="w-5 h-5" strokeWidth={12} />
            </span>
          ) : activeOutcome.status === 'won' ? (
            <Trophy className="w-5 h-5 text-amber-300 shrink-0" aria-hidden="true" />
          ) : null}

          <div className="min-w-0">
            <p className="font-display text-sm sm:text-base font-bold leading-snug">
              {statusBanner.title}
            </p>
            <p className="text-xs text-zinc-200 leading-snug mt-0.5">
              {feedbackNotice || statusBanner.detail}
            </p>
          </div>
        </div>
      </div>

      {/* Campaign Stage Completion / Failure Outcome Card */}
      {campaignLevel &&
        activeOutcome.status !== 'playing' &&
        stageEvaluation !== 'in_progress' && (
          <section
            aria-label="Stage Outcome"
            className={`mt-4 rounded-2xl border p-5 ${
              stageEvaluation === 'passed'
                ? 'border-emerald-500/50 bg-emerald-500/10'
                : 'border-red-500/50 bg-red-500/10'
            }`}
          >
            <div className="flex items-start gap-3">
              {stageEvaluation === 'passed' ? (
                <CheckCircle2
                  className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <XCircle
                  className="w-6 h-6 text-red-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  {stageEvaluation === 'passed'
                    ? `Level ${campaignLevel.level} Cleared!`
                    : `Level ${campaignLevel.level} Not Cleared`}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-zinc-200">
                  {stageEvaluation === 'passed'
                    ? campaignLevel.level === TOTAL_CAMPAIGN_LEVELS
                      ? `Congratulations — you completed all ${TOTAL_CAMPAIGN_LEVELS} levels of XO Saga!`
                      : campaignLevel.level % 20 === 0
                        ? `Chapter ${campaignLevel.level / 20} complete! Chapter ${campaignLevel.level / 20 + 1} (Level ${campaignLevel.level + 1}) is now unlocked.`
                        : `Stage passed with ${stageStats.points} pts (${stageStats.wins}W / ${stageStats.draws}D / ${stageStats.losses}L). Level ${campaignLevel.level + 1} unlocked!`
                    : stageStats.losses > campaignLevel.maxLosses
                      ? `Exceeded maximum allowed losses (${campaignLevel.maxLosses}). Retry the stage to advance.`
                      : `Finished with ${stageStats.points} pts and ${stageStats.wins} wins (needed ${campaignLevel.minPoints} pts and ${campaignLevel.minWins}+ wins).`}
                </p>
              </div>
            </div>
          </section>
        )}

      {/* 3x3 Board */}
      <div className="mt-5">
        <Board
          board={activeBoard}
          currentTurn={activeTurn}
          outcome={activeOutcome}
          canInteract={canInteract}
          previewMark={previewMark}
          challengeRule={activeChallengeRule}
          onCellSelect={handleCellSelect}
          onInvalidAttempt={handleInvalidAttempt}
        />
      </div>

      {/* Online error prompt if any */}
      {mode.kind === 'online' && onlineSnapshot.error && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs sm:text-sm text-red-200"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{onlineSnapshot.error.message}</span>
        </div>
      )}

      {/* Round Actions Footer */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {campaignLevel ? (
          <>
            {activeOutcome.status !== 'playing' &&
              stageEvaluation === 'in_progress' && (
                <button
                  type="button"
                  onClick={() => startCampaignMatch(stageMatchIndex + 1, false)}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-zinc-950 hover:bg-zinc-100 transition-colors min-h-[44px]"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Next Match ({stageMatchIndex + 2}/{campaignLevel.totalMatches})
                  </span>
                </button>
              )}

            {stageEvaluation === 'passed' &&
              nextCampaignLevel &&
              onAdvanceCampaignLevel && (
                <button
                  type="button"
                  onClick={() => onAdvanceCampaignLevel(nextCampaignLevel)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF4D5A] to-[#E11D48] px-5 py-3 text-sm font-bold text-white hover:brightness-110 transition-all min-h-[44px]"
                >
                  <span>Next Level (Level {nextCampaignLevel.level})</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

            <button
              type="button"
              onClick={requestRestartRound}
              className="inline-flex items-center gap-2 rounded-xl border border-[#2B3242] bg-[#141822] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1C2230] transition-colors min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>
                {stageEvaluation === 'failed' ? 'Retry Stage' : 'Restart Stage'}
              </span>
            </button>

            <button
              type="button"
              onClick={onReturnToMenu}
              className="inline-flex items-center gap-2 rounded-xl border border-[#2B3242] bg-[#141822] px-4 py-3 text-sm font-medium text-zinc-200 hover:bg-[#1C2230] transition-colors min-h-[44px]"
            >
              <span>Return to Game Hub</span>
            </button>
          </>
        ) : mode.kind !== 'online' ? (
          <>
            {activeOutcome.status !== 'playing' && (
              <button
                type="button"
                onClick={() => startOfflineRound(roundNumber + 1)}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-zinc-950 hover:bg-zinc-100 transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>Play Again</span>
              </button>
            )}

            <button
              type="button"
              onClick={requestRestartRound}
              className="inline-flex items-center gap-2 rounded-xl border border-[#2B3242] bg-[#141822] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1C2230] transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Restart Round</span>
            </button>

            <button
              type="button"
              onClick={onReturnToMenu}
              className="inline-flex items-center gap-2 rounded-xl border border-[#2B3242] bg-[#141822] px-4 py-3 text-sm font-medium text-zinc-200 hover:bg-[#1C2230] transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <span>Return to Game Hub</span>
            </button>
          </>
        ) : onlineRoom?.phase === 'abandoned' ? (
          <>
            <button
              type="button"
              onClick={onStartNewOnlineRoom}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-zinc-950 hover:bg-zinc-100 transition-colors min-h-[44px]"
            >
              <span>Create / Join New Room</span>
            </button>
            <button
              type="button"
              onClick={onReturnToMenu}
              className="inline-flex items-center gap-2 rounded-xl border border-[#2B3242] bg-[#141822] px-4 py-3 text-sm font-medium text-zinc-200 hover:bg-[#1C2230] transition-colors min-h-[44px]"
            >
              <span>Return to Game Hub</span>
            </button>
          </>
        ) : (
          <>
            {onlineRoom?.phase === 'round_end' && (
              <button
                type="button"
                disabled={youVotedRematch}
                onClick={() => onlineClient.requestRematch()}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-zinc-950 hover:bg-zinc-100 disabled:opacity-60 transition-colors min-h-[44px]"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>
                  {youVotedRematch
                    ? 'Rematch Requested (Waiting...)'
                    : opponentVotedRematch
                      ? 'Accept Rematch & Play Again'
                      : 'Play Again'}
                </span>
              </button>
            )}

            {onlineRoom?.phase === 'playing' && (
              <button
                type="button"
                disabled={youVotedRestart}
                onClick={requestRestartRound}
                className="inline-flex items-center gap-2 rounded-xl border border-[#2B3242] bg-[#141822] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1C2230] disabled:opacity-60 transition-colors min-h-[44px]"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>
                  {youVotedRestart
                    ? 'Restart Requested (1/2)'
                    : opponentVotedRestart
                      ? 'Accept Restart Round'
                      : 'Restart Round'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onReturnToMenu}
              className="inline-flex items-center gap-2 rounded-xl border border-[#2B3242] bg-[#141822] px-4 py-3 text-sm font-medium text-zinc-200 hover:bg-[#1C2230] transition-colors min-h-[44px]"
            >
              <span>Return to Game Hub</span>
            </button>
          </>
        )}
      </div>

      {/* Confirmation Modal Before Resetting Active Match / Scores */}
      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-reset-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#2A3346] bg-[#131720] p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300 shrink-0">
                {pendingConfirm.kind === 'reset_scores' ? (
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <h2
                  id="confirm-reset-title"
                  className="font-display text-lg font-bold text-white"
                >
                  {pendingConfirm.kind === 'reset_scores'
                    ? 'Reset match scoreboard?'
                    : pendingConfirm.kind === 'restart_stage'
                      ? 'Restart campaign stage?'
                      : 'Restart active round?'}
                </h2>
                <p className="mt-1.5 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  {pendingConfirm.kind === 'reset_scores'
                    ? 'This will clear X team points, O team points, and draws for the current match.'
                    : pendingConfirm.kind === 'restart_stage'
                      ? 'This will reset the current stage progress back to Match 1.'
                      : 'Moves have already been played in this round. Restarting will clear the board.'}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="rounded-xl border border-[#2D3548] bg-[#1A202E] px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-200 hover:bg-[#232B3D] min-h-[42px]"
              >
                Keep Playing
              </button>
              <button
                type="button"
                onClick={executeConfirmedAction}
                className="rounded-xl bg-[#FF4D5A] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:brightness-110 min-h-[42px]"
              >
                {pendingConfirm.kind === 'reset_scores'
                  ? 'Reset Scores'
                  : 'Confirm Restart'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
