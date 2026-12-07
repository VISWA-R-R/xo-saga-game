import { BotDifficulty } from './bot';
import { ChallengeRule, PlayerMark } from './rules';

export const TOTAL_CAMPAIGN_LEVELS = 100;

export type CampaignChapterId =
  | 'chapter_1'
  | 'chapter_2'
  | 'chapter_3'
  | 'chapter_4'
  | 'chapter_5';

export interface CampaignChapterInfo {
  id: CampaignChapterId;
  number: number;
  title: string;
  subtitle: string;
  startLevel: number;
  endLevel: number;
}

export const CAMPAIGN_CHAPTERS: ReadonlyArray<CampaignChapterInfo> = [
  {
    id: 'chapter_1',
    number: 1,
    title: 'Rookie Arena',
    subtitle: 'Foundations, first & second-seat timing, and Easy to Medium tactics',
    startLevel: 1,
    endLevel: 20,
  },
  {
    id: 'chapter_2',
    number: 2,
    title: 'Tactical Circuit',
    subtitle: 'Corner, Edge, and Center-Bypass openings against sharp Medium AI',
    startLevel: 21,
    endLevel: 40,
  },
  {
    id: 'chapter_3',
    number: 3,
    title: 'Fortress Trials',
    subtitle: 'Escalating Medium-to-Hard encounters testing unbeaten consistency',
    startLevel: 41,
    endLevel: 60,
  },
  {
    id: 'chapter_4',
    number: 4,
    title: 'Master Gauntlet',
    subtitle: 'High-stakes multi-match trials against optimal Hard minimax AI',
    startLevel: 61,
    endLevel: 80,
  },
  {
    id: 'chapter_5',
    number: 5,
    title: 'Grandmaster Saga',
    subtitle: 'Endgame championship endurance from Level 81 to Level 100',
    startLevel: 81,
    endLevel: 100,
  },
];

export type CampaignTier = 'core' | 'extended';
export type CampaignDifficultyLabel = 'Easy' | 'Medium' | 'Mixed' | 'Hard';

export interface CampaignLevel {
  level: number;
  chapter: CampaignChapterId;
  tier: CampaignTier;
  difficultyLabel: CampaignDifficultyLabel;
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

const LEVEL_TITLES: ReadonlyArray<string> = [
  // 1–20: Chapter 1 — Rookie Arena
  'First Steps',
  'Second Seat',
  'Alternating Tempo',
  'Crossroad Opener',
  'Steady Hand',
  'Cornerstone',
  'Line of Three',
  'Center Guard',
  'Diagonal Spark',
  'Arena Qualifier',
  'Tactical Guard',
  'Under Pressure',
  'Edge Watch',
  'Double Threat',
  'Split Focus',
  'Counter Move',
  'Center Bypass',
  'Fork Finder',
  'Unbeaten Run',
  'Rookie Crown',

  // 21–40: Chapter 2 — Tactical Circuit
  'Circuit Kickoff',
  'Corner Gambit',
  'Edge Gambit',
  'Mirror Defense',
  'Shadow Step',
  'Tight Margin',
  'Flank Control',
  'Pinpoint Block',
  'Silent Counter',
  'Mid-Circuit Check',
  'Tempo Shift',
  'Locked Center',
  'Corner Anchor',
  'Edge Pivot',
  'Dual Sequence',
  'Diagonal Trap',
  'Clean Sheet',
  'Iron Perimeter',
  'Optimal Contact',
  'Circuit Champion',

  // 41–60: Chapter 3 — Fortress Trials
  'Fortress Gate',
  'Steel Wall',
  'Escalation One',
  'Corner Siege',
  'Watchtower',
  'Breaking Point',
  'Second-Seat Stand',
  'Crossfire',
  'No Surrender',
  'Mid-Fortress Trial',
  'Dual Front',
  'Edge Fortress',
  'Shield Wall',
  'Gridlock',
  'Blindside Defense',
  'Precision Line',
  'Locked Horizon',
  'Endurance Gate',
  'Iron Defense',
  'Fortress Warden',

  // 61–80: Chapter 4 — Master Gauntlet
  'Gauntlet Entry',
  'Optimal Pulse',
  'Alternating Gauntlet',
  'Zero Margin',
  'Corner Citadel',
  'Edge Citadel',
  'Sealed Core',
  'Razor Edge',
  'Counterweight',
  'Gauntlet Milestone',
  'Minimax Clash',
  'Calculated Risk',
  'Quiet Victory',
  'Symmetry Test',
  'Unbroken Chain',
  'Mirror Trial',
  'Shadow Trial',
  'Apex Defense',
  'Steel Resolve',
  'Master Crown',

  // 81–100: Chapter 5 — Grandmaster Saga
  'Saga Dawn',
  'Relentless Line',
  'Grand Corner',
  'Grand Edge',
  'Core Lockdown',
  'Five-Fold Focus',
  'Silent Storm',
  'Chronicle Gate',
  'High Stakes',
  'Ninety Threshold',
  'Final Ascent',
  'Titan Defense',
  'Tactical Zenith',
  'Sovereign Grid',
  'Obsidian Trial',
  'Last Fortress',
  'Eternal Draw',
  'Crown Contender',
  'Penultimate Trial',
  'XO Saga Grandmaster',
];

function getChapterForLevel(level: number): CampaignChapterId {
  if (level <= 20) return 'chapter_1';
  if (level <= 40) return 'chapter_2';
  if (level <= 60) return 'chapter_3';
  if (level <= 80) return 'chapter_4';
  return 'chapter_5';
}

function getDifficultyLabel(diffs: BotDifficulty[]): CampaignDifficultyLabel {
  const unique = new Set(diffs);
  if (unique.size === 1) {
    const only = diffs[0];
    if (only === 'easy') return 'Easy';
    if (only === 'medium') return 'Medium';
    return 'Hard';
  }
  return 'Mixed';
}

function getChallengeSummary(
  rule: ChallengeRule,
  starterPattern: CampaignLevel['starterPattern']
): string | null {
  const parts: string[] = [];
  if (rule === 'corner_opening') {
    parts.push('Turn 1 must be played on a corner square (1, 3, 7, or 9).');
  } else if (rule === 'edge_opening') {
    parts.push('Turn 1 must be played on an edge square (2, 4, 6, or 8).');
  } else if (rule === 'center_bypass_turn1') {
    parts.push('Center square (5) is sealed on Turn 1 for both teams.');
  }

  if (starterPattern === 'bot_first') {
    parts.push('Bot opens as X team in every match.');
  }
  return parts.length > 0 ? parts.join(' ') : null;
}

function buildCampaignLevel(levelNum: number): CampaignLevel {
  const title = LEVEL_TITLES[levelNum - 1] ?? `Stage ${levelNum}`;
  const chapter = getChapterForLevel(levelNum);
  const tier: CampaignTier = levelNum <= 20 ? 'core' : 'extended';

  // Starter pattern cycles naturally with second-seat emphasis in higher chapters
  const starterCycle: CampaignLevel['starterPattern'][] = [
    'human_first',
    'bot_first',
    'alternate',
    'human_first',
    'alternate',
    'bot_first',
  ];
  const starterPattern: CampaignLevel['starterPattern'] =
    levelNum === 1
      ? 'human_first'
      : levelNum === 2
        ? 'bot_first'
        : levelNum === 100
          ? 'alternate'
          : starterCycle[(levelNum - 1) % starterCycle.length];

  // Challenge rules introduce gradually starting at level 6
  let challengeRule: ChallengeRule = 'standard';
  if (levelNum >= 6) {
    const mod = levelNum % 7;
    if (mod === 6) challengeRule = 'corner_opening';
    else if (mod === 2 && levelNum >= 13) challengeRule = 'edge_opening';
    else if (mod === 3 && levelNum >= 17) challengeRule = 'center_bypass_turn1';
  }
  if (levelNum === 100) {
    challengeRule = 'standard';
  }

  // Match count & difficulty curve across 1..100
  let matchDifficulties: BotDifficulty[];
  let maxLosses = 0;
  let minWins = 0;

  if (levelNum <= 10) {
    // Levels 1-10: Easy foundation -> first Medium encounter at 9-10
    const totalMatches = levelNum <= 2 ? 2 : levelNum <= 8 ? 3 : 3;
    if (levelNum <= 6) {
      matchDifficulties = Array(totalMatches).fill('easy');
      maxLosses = 1;
      minWins = levelNum <= 2 ? 1 : 2;
    } else if (levelNum <= 8) {
      matchDifficulties = ['easy', 'easy', 'medium'];
      maxLosses = 1;
      minWins = 1;
    } else {
      matchDifficulties = ['easy', 'medium', 'medium'];
      maxLosses = 1;
      minWins = 1;
    }
  } else if (levelNum <= 20) {
    // Levels 11-20: Medium mastery, ending Rookie Arena with first Hard preview at 19-20
    if (levelNum <= 15) {
      const total = levelNum % 2 === 0 ? 3 : 2;
      matchDifficulties = Array(total).fill('medium');
      maxLosses = total >= 3 ? 1 : 0;
      minWins = total >= 3 ? 1 : 1;
    } else if (levelNum <= 18) {
      matchDifficulties = ['medium', 'medium', 'medium'];
      maxLosses = 0;
      minWins = levelNum >= 17 ? 2 : 1;
    } else if (levelNum === 19) {
      matchDifficulties = ['medium', 'hard'];
      maxLosses = 0;
      minWins = 1;
    } else {
      matchDifficulties = ['medium', 'medium', 'hard'];
      maxLosses = 0;
      minWins = 1;
    }
  } else if (levelNum <= 40) {
    // Levels 21-40: Tactical Circuit — Medium + escalating Mixed (Medium + Hard)
    const total = levelNum % 5 === 0 ? 4 : levelNum % 2 === 0 ? 3 : 2;
    if (levelNum <= 30) {
      if (levelNum % 4 === 0) {
        matchDifficulties = Array.from({ length: total }, (_, idx) =>
          idx === total - 1 ? 'hard' : 'medium'
        );
        maxLosses = 0;
        minWins = 1;
      } else {
        matchDifficulties = Array(total).fill('medium');
        maxLosses = total >= 3 ? 1 : 0;
        minWins = total >= 3 ? 2 : 1;
      }
    } else {
      // 31-40: frequent Mixed stages leading to Hard-only Level 39 & Mixed boss 40
      if (levelNum === 39) {
        matchDifficulties = ['hard', 'hard'];
        maxLosses = 0;
        minWins = 0;
      } else if (levelNum === 40) {
        matchDifficulties = ['medium', 'hard', 'hard', 'hard'];
        maxLosses = 0;
        minWins = 1;
      } else {
        const hardCount = levelNum % 3 === 0 ? 2 : 1;
        matchDifficulties = Array.from({ length: total }, (_, idx) =>
          idx >= total - hardCount ? 'hard' : 'medium'
        );
        maxLosses = 0;
        minWins = Math.min(total - hardCount, levelNum % 2 === 0 ? 1 : 1);
      }
    }
  } else if (levelNum <= 60) {
    // Levels 41-60: Fortress Trials — Mixed escalation into pure Hard stages
    const total = levelNum % 5 === 0 ? 4 : 3;
    if (levelNum % 3 === 0 || levelNum >= 56) {
      matchDifficulties = Array(total).fill('hard');
      maxLosses = 0;
      minWins = 0;
    } else {
      const mediumCount = levelNum <= 50 ? 2 : 1;
      matchDifficulties = Array.from({ length: total }, (_, idx) =>
        idx < mediumCount ? 'medium' : 'hard'
      );
      maxLosses = 0;
      minWins = mediumCount >= 2 ? 2 : 1;
    }
  } else if (levelNum <= 80) {
    // Levels 61-80: Master Gauntlet — predominantly Hard minimax (3–4 matches, 5 at 80)
    const total = levelNum === 80 ? 5 : levelNum % 4 === 0 ? 4 : 3;
    if (levelNum % 5 === 1 && levelNum < 75) {
      // Occasional mixed tactical gauntlet (1 Medium + rest Hard)
      matchDifficulties = Array.from({ length: total }, (_, idx) =>
        idx === 0 ? 'medium' : 'hard'
      );
      maxLosses = 0;
      minWins = 1;
    } else {
      matchDifficulties = Array(total).fill('hard');
      maxLosses = 0;
      minWins = 0;
    }
  } else {
    // Levels 81-100: Grandmaster Saga — 4 to 5 optimal Hard matches, 0 losses
    const total =
      levelNum === 100 || levelNum % 5 === 0 || levelNum >= 95 ? 5 : 4;
    matchDifficulties = Array(total).fill('hard');
    maxLosses = 0;
    minWins = 0;
  }

  const totalMatches = matchDifficulties.length;
  const nonHardCount = matchDifficulties.filter((d) => d !== 'hard').length;
  // Clamp minWins & minPoints so every stage is mathematically 100% fair and solvable
  minWins = Math.max(0, Math.min(minWins, nonHardCount, totalMatches - maxLosses));
  const minPoints = Math.max(1, totalMatches - maxLosses);

  const difficultyLabel = getDifficultyLabel(matchDifficulties);
  const challengeSummary = getChallengeSummary(challengeRule, starterPattern);

  const objectiveParts: string[] = [];
  if (minWins > 0) {
    objectiveParts.push(
      `Win at least ${minWins} ${minWins === 1 ? 'match' : 'matches'} and score ${minPoints}+ pts`
    );
  } else {
    objectiveParts.push(`Score ${minPoints} pts across ${totalMatches} matches`);
  }
  if (maxLosses === 0) {
    objectiveParts.push('with 0 losses');
  } else {
    objectiveParts.push(`(max ${maxLosses} loss)`);
  }
  if (challengeRule === 'corner_opening') {
    objectiveParts.push('using Corner Openings');
  } else if (challengeRule === 'edge_opening') {
    objectiveParts.push('using Edge Openings');
  } else if (challengeRule === 'center_bypass_turn1') {
    objectiveParts.push('with Center Bypass');
  }

  const objective = `${objectiveParts.join(' ')}.`;

  const chapterInfo = CAMPAIGN_CHAPTERS.find((c) => c.id === chapter)!;
  const briefingLines: string[] = [
    `${chapterInfo.title} · Level ${levelNum} of ${TOTAL_CAMPAIGN_LEVELS}.`,
    difficultyLabel === 'Hard'
      ? 'Face optimal Hard AI across every board. Wins and draws each award 1 point, so unbeaten draws clear the stage.'
      : difficultyLabel === 'Mixed'
        ? 'Beat the earlier boards and hold unbeaten against escalating Hard AI.'
        : `Play ${totalMatches} rounds against ${difficultyLabel} AI. Wins and draws each earn 1 point.`,
  ];
  if (challengeSummary) {
    briefingLines.push(`Fair Rule: ${challengeSummary}`);
  }

  return {
    level: levelNum,
    chapter,
    tier,
    difficultyLabel,
    title,
    objective,
    briefing: briefingLines.join(' '),
    totalMatches,
    matchDifficulties,
    starterPattern,
    challengeRule,
    challengeSummary,
    minPoints,
    minWins,
    maxLosses,
  };
}

export const CAMPAIGN_LEVELS: ReadonlyArray<CampaignLevel> = Array.from(
  { length: TOTAL_CAMPAIGN_LEVELS },
  (_, idx) => buildCampaignLevel(idx + 1)
);

export function getCampaignLevel(levelNum: number): CampaignLevel | undefined {
  return CAMPAIGN_LEVELS.find((l) => l.level === levelNum);
}

export function isLevelUnlocked(
  levelNum: number,
  completedLevels: ReadonlyArray<number>
): boolean {
  if (levelNum === 1) return true;
  if (levelNum >= 2 && levelNum <= TOTAL_CAMPAIGN_LEVELS) {
    return completedLevels.includes(levelNum - 1);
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

export function getCurrentCampaignLevelNumber(
  completedLevels: ReadonlyArray<number>
): number {
  const next = getNextUnlockLevel(completedLevels);
  return next ? next.level : TOTAL_CAMPAIGN_LEVELS;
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
