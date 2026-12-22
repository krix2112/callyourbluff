import { CREW_BALANCE } from '../data/balance';

export type TaskDifficulty = 'easy' | 'medium' | 'hard';

export interface TaskScoreInput {
  difficulty: TaskDifficulty;
  quality: number; // 0..1
  timeMs: number;
  mistakes: number;
  roleMatch: boolean;
  judgeNearby: boolean;
  combo: number;
  mistakePenaltyMult?: number;
}

export interface TaskScoreBreakdown {
  base: number;
  speedBonus: number;
  roleBonus: number;
  judgeBonus: number;
  comboBonus: number;
  mistakePenalty: number;
  total: number;
  clean: boolean;
}

export interface RubricScores {
  doesItWork: number; // 0..40
  aiCraft: number; // 0..30
  scopeSpeed: number; // 0..20
  demoClarity: number; // 0..10
  total: number; // 0..100
}

export interface ScorecardInput {
  teamPoints: number;
  targetPoints: number;
  tasksCompleted: number;
  tasksTotal: number;
  deploySucceeded: boolean;
  unfixedBugs: number;
  mlQualityAvg: number; // 0..1
  pitchScore: number; // 0..100
  judgeVerdictPoints: number; // summed judge deltas
  mistakesCount: number;
  slackerCaught: boolean;
}

export function getStarThresholds(targetPoints: number): { one: number; two: number; three: number } {
  return {
    one: Math.round(targetPoints * CREW_BALANCE.stars.one),
    two: Math.round(targetPoints * CREW_BALANCE.stars.two),
    three: Math.round(targetPoints * CREW_BALANCE.stars.three),
  };
}

export function computeStars(points: number, targetPoints: number): 0 | 1 | 2 | 3 {
  const t = getStarThresholds(targetPoints);
  if (points >= t.three) return 3;
  if (points >= t.two) return 2;
  if (points >= t.one) return 1;
  return 0;
}

export function nextCombo(current: number, success: boolean, clean: boolean): number {
  if (!success || !clean) return 1;
  return Math.min(CREW_BALANCE.tasks.comboMax, Math.max(1, current) + 1);
}

export function computeTaskScore(input: TaskScoreInput): TaskScoreBreakdown {
  const q = Math.max(0, Math.min(1, input.quality));
  const rawBase = CREW_BALANCE.tasks.basePoints[input.difficulty] * CREW_BALANCE.tasks.pointDisplayScale;
  const base = Math.round(rawBase * (0.4 + 0.6 * q));

  const par = CREW_BALANCE.tasks.speedParMs[input.difficulty];
  const speedRatio = Math.max(0, Math.min(1, 1 - input.timeMs / (par * 1.3)));
  const speedBonus = Math.round(base * speedRatio * CREW_BALANCE.tasks.speedBonusMax);

  const roleBonus = input.roleMatch ? Math.round(base * (CREW_BALANCE.tasks.roleMatchBonus - 1)) : 0;
  const judgeBonus = input.judgeNearby ? Math.round(base * (CREW_BALANCE.tasks.judgeNearbyBonus - 1)) : 0;

  const comboLevel = Math.max(1, Math.min(CREW_BALANCE.tasks.comboMax, input.combo));
  const comboBonus = Math.round((base + speedBonus) * ((comboLevel - 1) * 0.12));

  const penaltyMult = input.mistakePenaltyMult ?? 1;
  const mistakePenalty = Math.round(input.mistakes * CREW_BALANCE.tasks.mistakePenaltyPoints * penaltyMult);

  const total = Math.max(0, base + speedBonus + roleBonus + judgeBonus + comboBonus - mistakePenalty);
  return {
    base,
    speedBonus,
    roleBonus,
    judgeBonus,
    comboBonus,
    mistakePenalty,
    total,
    clean: input.mistakes === 0 && q >= 0.75,
  };
}

export function computeRubric(input: ScorecardInput): RubricScores {
  const completionRatio = input.tasksTotal > 0 ? Math.min(1, input.tasksCompleted / input.tasksTotal) : 0;
  const targetRatio = input.targetPoints > 0 ? Math.min(1.3, input.teamPoints / input.targetPoints) : 0;

  const doesItWork = clampInt(
    Math.round(completionRatio * 20 + (input.deploySucceeded ? 16 : 2) - input.unfixedBugs * 4 + input.judgeVerdictPoints * 0.12),
    0,
    CREW_BALANCE.rubric.doesItWorkMax,
  );

  const aiCraft = clampInt(
    Math.round(input.mlQualityAvg * 18 + Math.min(1, input.judgeVerdictPoints / 50 + 0.3) * 10 + (input.slackerCaught ? 4 : 0)),
    0,
    CREW_BALANCE.rubric.aiCraftMax,
  );

  const scopeSpeed = clampInt(
    Math.round(Math.min(1, targetRatio) * 16 + Math.max(0, 4 - input.mistakesCount * 0.45)),
    0,
    CREW_BALANCE.rubric.scopeSpeedMax,
  );

  const demoClarity = clampInt(
    Math.round((input.pitchScore / 100) * 7 + Math.min(3, Math.max(0, input.judgeVerdictPoints * 0.08 + 1.5))),
    0,
    CREW_BALANCE.rubric.demoClarityMax,
  );

  return {
    doesItWork,
    aiCraft,
    scopeSpeed,
    demoClarity,
    total: doesItWork + aiCraft + scopeSpeed + demoClarity,
  };
}

export function getRankForRubric(rubric: RubricScores, stars: number, unfixedBugs: number, deploySucceeded: boolean): { rank: string; title: string; secret: boolean } {
  if (rubric.total >= 92 && stars === 3 && unfixedBugs === 0 && deploySucceeded) {
    return { rank: 'S+', title: 'SHIPPED TO PRODUCTION', secret: true };
  }
  if (rubric.total >= 82) return { rank: 'S', title: 'Hackathon Champions', secret: false };
  if (rubric.total >= 68) return { rank: 'A', title: 'Crowd Favorite', secret: false };
  if (rubric.total >= 50) return { rank: 'B', title: 'Solid Demo', secret: false };
  if (rubric.total >= 32) return { rank: 'C', title: 'Duct-Taped Ship', secret: false };
  return { rank: 'D', title: 'Blame The WiFi', secret: false };
}

function clampInt(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}
