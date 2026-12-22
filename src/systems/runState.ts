import { CREW_BALANCE, type DifficultyId, type GameModeId } from '../data/balance';
import type { AccessoryId, CrewRoleId, DeskType, HatId, JudgeProfile } from '../content/roster';
import { JUDGES } from '../content/roster';
import { PROBLEM_POOL } from '../content/problems';
import type { ProblemStatement } from './aiClient';
import type { AvatarAppearance } from './art';
import { CrewAISystem } from './CrewAI';
import { EventDirector } from './EventDirector';
import { MistakeLog } from './MistakeLog';
import { createSeededRng, getTodaySeed, type SeededRng } from './rng';
import { computeRubric, computeStars, getRankForRubric, type RubricScores } from './Scoring';
import { TaskManager } from './TaskManager';

export interface TaskStatRow {
  desk: DeskType;
  title: string;
  success: boolean;
  quality: number;
  points: number;
  mistakes: number;
}

export interface RunConfig {
  playerName: string;
  role: CrewRoleId;
  appearance: AvatarAppearance;
  mode: GameModeId;
  difficulty: DifficultyId;
  dailySeed: boolean;
  seed: string;
}

export interface ActiveRunState {
  config: RunConfig;
  rng: SeededRng;
  problem: ProblemStatement;
  targetPoints: number;
  durationSec: number;
  elapsedSec: number;
  points: number;
  combo: number;
  maxCombo: number;
  tasks: TaskManager;
  crew: CrewAISystem;
  events: EventDirector;
  mistakes: MistakeLog;
  taskStats: TaskStatRow[];
  mlQualities: number[];
  pitchScore: number;
  deploySucceeded: boolean;
  judgeVerdictPoints: number;
  judgeVisitsDone: number;
  meetingsUsed: number;
  standupReadyAtSec: number;
  slackerCaught: boolean | null;
  slackerOutcomeText: string;
  bugsSquashed: number;
  assistsDone: number;
  bonusCompleted: number;
  playerTile: { x: number; y: number };
  lastRoomName: string;
  activeJudge?: JudgeProfile;
  judgeVisitCallouts: string[];
  finalRubric?: RubricScores;
  finalStars?: 0 | 1 | 2 | 3;
  finalRank?: { rank: string; title: string; secret: boolean };
}

export const defaultRunConfig: RunConfig = {
  playerName: 'CODER',
  role: 'backend',
  appearance: { colorIndex: 0, skinIndex: 1, hat: 'headphones', accessory: 'glasses' },
  mode: 'sprint',
  difficulty: 'standard',
  dailySeed: false,
  seed: getTodaySeed(),
};

let currentRun: ActiveRunState | undefined;

export function getActiveRun(): ActiveRunState {
  if (!currentRun) {
    currentRun = createRun(defaultRunConfig);
  }
  return currentRun;
}

export function setActiveRun(run: ActiveRunState): void {
  currentRun = run;
}

export function createRun(cfg: RunConfig): ActiveRunState {
  const seed = cfg.dailySeed ? `daily-${getTodaySeed()}-${cfg.mode}` : `${cfg.seed || Date.now()}-${Math.floor(Math.random() * 99999)}`;
  const rng = createSeededRng(seed);
  const modeCfg = CREW_BALANCE.modes[cfg.mode];
  const diffCfg = CREW_BALANCE.difficulty[cfg.difficulty];
  const targetPoints = Math.round(modeCfg.targetPoints * diffCfg.targetMult);
  const baseProblem = rng.pick(PROBLEM_POOL);

  const crew = new CrewAISystem(rng, diffCfg.botSkillBonus);
  const run: ActiveRunState = {
    config: { ...cfg, seed },
    rng,
    problem: { ...baseProblem, requiredPoints: targetPoints, source: 'error' },
    targetPoints,
    durationSec: modeCfg.durationSec,
    elapsedSec: 0,
    points: 0,
    combo: 1,
    maxCombo: 1,
    tasks: new TaskManager(rng, cfg.mode),
    crew,
    events: new EventDirector(rng, diffCfg.eventIntervalMult),
    mistakes: new MistakeLog(),
    taskStats: [],
    mlQualities: [],
    pitchScore: 0,
    deploySucceeded: false,
    judgeVerdictPoints: 0,
    judgeVisitsDone: 0,
    meetingsUsed: 0,
    standupReadyAtSec: 0,
    slackerCaught: null,
    slackerOutcomeText: crew.slackerId ? 'the slacker slipped away unnoticed' : 'a clean sprint with no slacker',
    bugsSquashed: 0,
    assistsDone: 0,
    bonusCompleted: 0,
    playerTile: { x: 32, y: 12 },
    lastRoomName: 'Main Hall',
    activeJudge: JUDGES[0],
    judgeVisitCallouts: [],
  };
  currentRun = run;
  return run;
}

export function finalizeRunScore(run: ActiveRunState): { rubric: RubricScores; stars: 0 | 1 | 2 | 3; rank: { rank: string; title: string; secret: boolean } } {
  const mlAvg = run.mlQualities.length > 0 ? run.mlQualities.reduce((a, b) => a + b, 0) / run.mlQualities.length : 0.45;
  const unfixedBugs = run.tasks.getBrokenCount();
  const rubric = computeRubric({
    teamPoints: run.points,
    targetPoints: run.targetPoints,
    tasksCompleted: run.tasks.getCompletedCount(),
    tasksTotal: run.tasks.getTotalTargetCount(),
    deploySucceeded: run.deploySucceeded,
    unfixedBugs,
    mlQualityAvg: mlAvg,
    pitchScore: run.pitchScore || 45,
    judgeVerdictPoints: run.judgeVerdictPoints,
    mistakesCount: run.mistakes.count(),
    slackerCaught: run.slackerCaught === true,
  });
  const stars = computeStars(run.points, run.targetPoints);
  const rank = getRankForRubric(rubric, stars, unfixedBugs, run.deploySucceeded);
  run.finalRubric = rubric;
  run.finalStars = stars;
  run.finalRank = rank;
  return { rubric, stars, rank };
}

export function setAppearanceProp(cfg: RunConfig, partial: Partial<AvatarAppearance> & { hat?: HatId; accessory?: AccessoryId }): RunConfig {
  return { ...cfg, appearance: { ...cfg.appearance, ...partial } };
}
