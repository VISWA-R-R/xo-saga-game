import { BotDifficulty } from './bot';
import { ChallengeRule, PlayerMark } from './rules';

export type CampaignTier = 'core' | 'extended';

export interface CampaignLevel {
  level: number;
  tier: CampaignTier;
  title: string;
  objective: string;
  briefing: string;
  totalMatches: number;
  matchDifficulties: BotDifficulty[];
  starterPattern: 'human_first' | 'bot_first' | 'alternate';
  challengeRule: ChallengeRule;
  challengeSummary: string | null;
  minPoints: number;
  minWins: number;
  maxLosses: number;
}

export interface StageProgressStats {
  matchesPlayed: number;
  points: number;
  wins: number;
  draws: number;
  losses: number;
}

export type StageEvaluation = 'in_progress' | 'passed' | 'failed';

export const CAMPAIGN_LEVELS: ReadonlyArray<CampaignLevel> = [
  // Core 10-Level Championship
  {
    level: 1,
    tier: 'core',
    title: 'First Steps',
    objective: 'Score at least 2 points across 2 matches (win at least 1).',
    briefing: 'Face the Easy bot as X Team. Wins and draws each earn 1 point.',
    totalMatches: 2,
    matchDifficulties: ['easy', 'easy'],
    starterPattern: 'human_first',
    challengeRule: 'standard',
    challengeSummary: null,
    minPoints: 2,
    minWins: 1,
    maxLosses: 1,
  },
  {
    level: 2,
    tier: 'core',
    title: 'Second Seat',
    objective: 'Score at least 2 points across 2 matches while playing second.',
    briefing: 'You play as O Team while the Easy bot opens first. Defend and counter.',
    totalMatches: 2,
    matchDifficulties: ['easy', 'easy'],
    starterPattern: 'bot_first',
    challengeRule: 'standard',
    challengeSummary: 'Bot moves first in both matches.',
    minPoints: 2,
    minWins: 1,
    maxLosses: 1,
  },
  {
    level: 3,
    tier: 'core',
    title: 'Alternating Tempo',
    objective: 'Win at least 2 of 3 matches with alternating first moves.',
    briefing: 'First move alternates each match against the Easy bot.',
    totalMatches: 3,
    matchDifficulties: ['easy', 'easy', 'easy'],
    starterPattern: 'alternate',
    challengeRule: 'standard',
    challengeSummary: null,
    minPoints: 2,
    minWins: 2,
    maxLosses: 1,
  },
  {
    level: 4,
    tier: 'core',
    title: 'Tactical Guard',
    objective: 'Score at least 2 points across 2 matches against Medium AI.',
    briefing: 'Medium AI spots immediate wins and blocks threats. Stay sharp.',
    totalMatches: 2,
    matchDifficulties: ['medium', 'medium'],
    starterPattern: 'human_first',
    challengeRule: 'standard',
    challengeSummary: null,
    minPoints: 2,
    minWins: 1,
    maxLosses: 1,
  },
  {
    level: 5,
    tier: 'core',
    title: 'Under Pressure',
    objective: 'Score at least 2 points with at most 1 loss across 3 matches.',
    briefing: 'Play second (O Team) against Medium AI in a 3-match stage.',
    totalMatches: 3,
    matchDifficulties: ['medium', 'medium', 'medium'],
    starterPattern: 'bot_first',
    challengeRule: 'standard',
    challengeSummary: 'Bot opens every match as X Team.',
    minPoints: 2,
    minWins: 0,
    maxLosses: 1,
  },
  {
    level: 6,
    tier: 'core',
    title: 'Cornerstone',
    objective: 'Score at least 2 points across 2 matches using Corner Openings.',
    briefing: 'Fair Rule: Turn 1 of every match must be played on a corner square (1, 3, 7, or 9).',
    totalMatches: 2,
    matchDifficulties: ['medium', 'medium'],
    starterPattern: 'human_first',
    challengeRule: 'corner_opening',
    challengeSummary: 'Turn 1 must be a corner square (1, 3, 7, or 9).',
    minPoints: 2,
    minWins: 1,
    maxLosses: 1,
  },
  {
    level: 7,
    tier: 'core',
    title: 'Center Bypass',
    objective: 'Win at least 1 match and score 2+ points across 3 matches.',
    briefing: 'Fair Rule: Square 5 (center) is sealed on Turn 1 for whichever player moves first.',
    totalMatches: 3,
    matchDifficulties: ['medium', 'medium', 'medium'],
    starterPattern: 'alternate',
    challengeRule: 'center_bypass_turn1',
    challengeSummary: 'Center square (5) is locked on Turn 1 for both teams.',
    minPoints: 2,
    minWins: 1,
    maxLosses: 1,
  },
  {
    level: 8,
    tier: 'core',
    title: 'Unbeaten Run',
    objective: 'Complete all 3 matches against Medium AI with 0 losses.',
    briefing: 'Win or draw all 3 alternating matches. Any loss resets the stage.',
    totalMatches: 3,
    matchDifficulties: ['medium', 'medium', 'medium'],
    starterPattern: 'alternate',
    challengeRule: 'standard',
    challengeSummary: 'Zero losses permitted.',
    minPoints: 3,
    minWins: 1,
    maxLosses: 0,
  },
  {
    level: 9,
    tier: 'core',
    title: 'Optimal Contact',
    objective: 'Score 2 points with 0 losses against Hard (Optimal) AI.',
    briefing: 'Hard AI plays optimal minimax. Since draws award 1 point, hold both matches unbeaten.',
    totalMatches: 2,
    matchDifficulties: ['hard', 'hard'],
    starterPattern: 'human_first',
    challengeRule: 'standard',
    challengeSummary: 'Hard AI never loses; hold for draws to earn 2 points.',
    minPoints: 2,
    minWins: 0,
    maxLosses: 0,
  },
  {
    level: 10,
    tier: 'core',
    title: 'Championship Crown',
    objective: 'Complete 3 alternating matches vs Hard AI with 0 losses.',
    briefing: 'Clear Level 10 to win the Core Championship and unlock Extended Challenge Levels 11–20.',
    totalMatches: 3,
    matchDifficulties: ['hard', 'hard', 'hard'],
    starterPattern: 'alternate',
    challengeRule: 'standard',
    challengeSummary: 'Zero losses across 3 alternating matches vs Optimal AI.',
    minPoints: 3,
    minWins: 0,
    maxLosses: 0,
  },

  // Extended 11–20 Grandmaster Challenge (Unlocked after Level 10)
  {
    level: 11,
    tier: 'extended',
    title: 'Extended Warmup',
    objective: 'Win at least 2 of 3 matches playing second vs Medium AI.',
    briefing: 'Extended Challenge begins! Bot opens first in all 3 matches.',
    totalMatches: 3,
    matchDifficulties: ['medium', 'medium', 'medium'],
    starterPattern: 'bot_first',
    challengeRule: 'standard',
    challengeSummary: 'Play second as O Team in all 3 matches.',
    minPoints: 2,
    minWins: 2,
    maxLosses: 1,
  },
  {
    level: 12,
    tier: 'extended',
    title: 'Edge Gambit',
    objective: 'Score 2+ points (at least 1 win) with Edge Openings.',
    briefing: 'Fair Rule: Turn 1 must be played on an edge square (2, 4, 6, or 8).',
    totalMatches: 3,
    matchDifficulties: ['medium', 'medium', 'medium'],
    starterPattern: 'alternate',
    challengeRule: 'edge_opening',
    challengeSummary: 'Turn 1 must be an edge square (2, 4, 6, or 8).',
    minPoints: 2,
    minWins: 1,
    maxLosses: 1,
  },
  {
    level: 13,
    tier: 'extended',
    title: 'Iron Defense',
    objective: 'Hold Hard AI unbeaten across 3 matches while playing second.',
    briefing: 'Hard AI moves first in every match. Defend cleanly with 0 losses.',
    totalMatches: 3,
    matchDifficulties: ['hard', 'hard', 'hard'],
    starterPattern: 'bot_first',
    challengeRule: 'standard',
    challengeSummary: 'Bot opens all 3 matches; 0 losses allowed.',
    minPoints: 3,
    minWins: 0,
    maxLosses: 0,
  },
  {
    level: 14,
    tier: 'extended',
    title: 'Dual Front',
    objective: 'Win at least 1 match and finish 4 matches with 0 losses.',
    briefing: 'Matches 1–2 face Medium AI; Matches 3–4 escalate to Hard AI.',
    totalMatches: 4,
    matchDifficulties: ['medium', 'medium', 'hard', 'hard'],
    starterPattern: 'alternate',
    challengeRule: 'standard',
    challengeSummary: 'Mixed AI escalation (Medium -> Hard), 0 losses.',
    minPoints: 4,
    minWins: 1,
    maxLosses: 0,
  },
  {
    level: 15,
    tier: 'extended',
    title: 'Corner Siege',
    objective: 'Finish 3 Corner Opening matches vs Hard AI with 0 losses.',
    briefing: 'Turn 1 must be a corner square against Optimal Hard AI.',
    totalMatches: 3,
    matchDifficulties: ['hard', 'hard', 'hard'],
    starterPattern: 'human_first',
    challengeRule: 'corner_opening',
    challengeSummary: 'Corner Opening on Turn 1; 0 losses allowed.',
    minPoints: 3,
    minWins: 0,
    maxLosses: 0,
  },
  {
    level: 16,
    tier: 'extended',
    title: 'Alternating Gauntlet',
    objective: 'Finish 4 alternating matches vs Hard AI with 0 losses.',
    briefing: 'Switch between X Team and O Team across 4 rounds vs Optimal AI.',
    totalMatches: 4,
    matchDifficulties: ['hard', 'hard', 'hard', 'hard'],
    starterPattern: 'alternate',
    challengeRule: 'standard',
    challengeSummary: '4-match alternating gauntlet, 0 losses.',
    minPoints: 4,
    minWins: 0,
    maxLosses: 0,
  },
  {
    level: 17,
    tier: 'extended',
    title: 'Edge Fortress',
    objective: 'Survive 3 Edge Opening matches vs Hard AI with 0 losses.',
    briefing: 'Hard AI moves first on an edge square (2, 4, 6, or 8). Hold every board.',
    totalMatches: 3,
    matchDifficulties: ['hard', 'hard', 'hard'],
    starterPattern: 'bot_first',
    challengeRule: 'edge_opening',
    challengeSummary: 'Bot opens on edge; 0 losses allowed.',
    minPoints: 3,
    minWins: 0,
    maxLosses: 0,
  },
  {
    level: 18,
    tier: 'extended',
    title: 'Five-Match Endurance',
    objective: 'Win at least 2 matches and finish 5 matches with 0 losses.',
    briefing: 'Matches 1–2 vs Medium AI, Matches 3–5 vs Hard AI with Center Bypass on Turn 1.',
    totalMatches: 5,
    matchDifficulties: ['medium', 'medium', 'hard', 'hard', 'hard'],
    starterPattern: 'alternate',
    challengeRule: 'center_bypass_turn1',
    challengeSummary: 'Center Bypass Turn 1 + Medium-to-Hard endurance (0 losses).',
    minPoints: 5,
    minWins: 2,
    maxLosses: 0,
  },
  {
    level: 19,
    tier: 'extended',
    title: 'Shadow Trial',
    objective: 'Hold Hard AI unbeaten across 4 matches playing second.',
    briefing: 'Play as O Team all 4 matches against Optimal AI with zero mistakes.',
    totalMatches: 4,
    matchDifficulties: ['hard', 'hard', 'hard', 'hard'],
    starterPattern: 'bot_first',
    challengeRule: 'standard',
    challengeSummary: 'Second-seat defense for 4 matches, 0 losses.',
    minPoints: 4,
    minWins: 0,
    maxLosses: 0,
  },
  {
    level: 20,
    tier: 'extended',
    title: 'XO Saga Grandmaster',
    objective: 'Complete all 5 alternating matches vs Hard AI with 0 losses.',
    briefing: 'The final stage of XO Saga. Prove total mastery across 5 optimal matches.',
    totalMatches: 5,
    matchDifficulties: ['hard', 'hard', 'hard', 'hard', 'hard'],
    starterPattern: 'alternate',
    challengeRule: 'standard',
    challengeSummary: '5 alternating matches vs Hard AI, 0 losses.',
    minPoints: 5,
    minWins: 0,
    maxLosses: 0,
  },
];

export function getCampaignLevel(levelNum: number): CampaignLevel | undefined {
  return CAMPAIGN_LEVELS.find((l) => l.level === levelNum);
}

export function isLevelUnlocked(
  levelNum: number,
  completedLevels: ReadonlyArray<number>
): boolean {
  if (levelNum === 1) return true;
  if (levelNum >= 2 && levelNum <= 10) {
    return completedLevels.includes(levelNum - 1);
  }
  if (levelNum === 11) {
    return completedLevels.includes(10);
  }
  if (levelNum >= 12 && levelNum <= 20) {
    return completedLevels.includes(10) && completedLevels.includes(levelNum - 1);
  }
  return false;
}

export function getNextUnlockLevel(
  completedLevels: ReadonlyArray<number>
): CampaignLevel | null {
  for (const level of CAMPAIGN_LEVELS) {
    if (!completedLevels.includes(level.level)) {
      return level;
    }
  }
  return null;
}

export function getStageMatchConfig(
  level: CampaignLevel,
  matchIndexZeroBased: number
): {
  difficulty: BotDifficulty;
  humanMark: PlayerMark;
  starterMark: PlayerMark;
} {
  const difficulty =
    level.matchDifficulties[
      Math.min(matchIndexZeroBased, level.matchDifficulties.length - 1)
    ];

  // In XO Saga, X always moves first in a standard round; humanMark alternates when starterPattern === 'alternate'
  let humanMark: PlayerMark = 'X';
  if (level.starterPattern === 'bot_first') {
    humanMark = 'O';
  } else if (level.starterPattern === 'alternate') {
    humanMark = matchIndexZeroBased % 2 === 0 ? 'X' : 'O';
  }

  return {
    difficulty,
    humanMark,
    starterMark: 'X',
  };
}

export function evaluateStageStatus(
  level: CampaignLevel,
  stats: StageProgressStats
): StageEvaluation {
  if (stats.losses > level.maxLosses) {
    return 'failed';
  }

  if (stats.matchesPlayed < level.totalMatches) {
    return 'in_progress';
  }

  if (
    stats.points >= level.minPoints &&
    stats.wins >= level.minWins &&
    stats.losses <= level.maxLosses
  ) {
    return 'passed';
  }

  return 'failed';
}
