import { PALETTE } from '../config/palette';
import type { DeskType } from './roster';
import type { ChaosType } from '../systems/EventDirector';
import type { MusicMood } from '../systems/audio';

export type DifficultyTierId = 'intern' | 'junior' | 'senior' | 'staff' | 'cto';

export interface DifficultyTierSpec {
  id: DifficultyTierId;
  label: string;
  rank: number; // 1..5 monotonic check
  desc: string;
  targetMult: number;
  timeMult: number;
  slackerProbFloor: number;
  chaosMult: number; // lower = faster chaos
  mistakeMult: number;
  judgeStrictness: number; // 0.6 forgiving -> 1.5 hostile
  hintsEnabled: boolean;
  hintCostPoints: number;
  autoExplain: boolean;
  tasksExpire: boolean;
  fogVision: boolean;
  rivalTeams: boolean;
  midRunPivot: boolean;
  oneLifeDeploy: boolean;
  dualHazards: boolean;
}

export const DIFFICULTY_TIERS: readonly DifficultyTierSpec[] = [
  {
    id: 'intern', label: 'INTERN', rank: 1,
    desc: '3 task types, big hints, no slacker, forgiving judge',
    targetMult: 0.72, timeMult: 1.25, slackerProbFloor: 0, chaosMult: 1.65,
    mistakeMult: 0.5, judgeStrictness: 0.65, hintsEnabled: true, hintCostPoints: 0,
    autoExplain: true, tasksExpire: false, fogVision: false, rivalTeams: false,
    midRunPivot: false, oneLifeDeploy: false, dualHazards: false,
  },
  {
    id: 'junior', label: 'JUNIOR', rank: 2,
    desc: 'Core desks, 50% slacker, normal chaos, 1 judge',
    targetMult: 1.0, timeMult: 1.0, slackerProbFloor: 0.5, chaosMult: 1.0,
    mistakeMult: 1.0, judgeStrictness: 1.0, hintsEnabled: true, hintCostPoints: 0,
    autoExplain: true, tasksExpire: true, fogVision: false, rivalTeams: false,
    midRunPivot: false, oneLifeDeploy: false, dualHazards: false,
  },
  {
    id: 'senior', label: 'SENIOR', rank: 3,
    desc: 'Faster crises, dual hazards, 80% slacker, 2x penalties',
    targetMult: 1.25, timeMult: 0.92, slackerProbFloor: 0.8, chaosMult: 0.78,
    mistakeMult: 2.0, judgeStrictness: 1.2, hintsEnabled: true, hintCostPoints: 25,
    autoExplain: false, tasksExpire: true, fogVision: false, rivalTeams: false,
    midRunPivot: false, oneLifeDeploy: false, dualHazards: true,
  },
  {
    id: 'staff', label: 'STAFF', rank: 4,
    desc: 'Fog vision, active saboteur, hostile judges',
    targetMult: 1.48, timeMult: 0.85, slackerProbFloor: 0.9, chaosMult: 0.64,
    mistakeMult: 2.25, judgeStrictness: 1.38, hintsEnabled: true, hintCostPoints: 45,
    autoExplain: false, tasksExpire: true, fogVision: true, rivalTeams: false,
    midRunPivot: false, oneLifeDeploy: false, dualHazards: true,
  },
  {
    id: 'cto', label: 'CTO', rank: 5,
    desc: 'Rivals, mid-run Pivot, no hints, 1-life deploy, boss judge',
    targetMult: 1.72, timeMult: 0.8, slackerProbFloor: 1.0, chaosMult: 0.55,
    mistakeMult: 2.6, judgeStrictness: 1.55, hintsEnabled: false, hintCostPoints: 0,
    autoExplain: false, tasksExpire: true, fogVision: true, rivalTeams: true,
    midRunPivot: true, oneLifeDeploy: true, dualHazards: true,
  },
];

export type ExtendedDeskType =
  | DeskType
  | 'regex' | 'sql' | 'merge' | 'bigo' | 'security' | 'unittest' | 'circuit'
  | 'branch' | 'pair';

export interface WorldDef {
  id: string;
  index: number; // 1..5
  name: string;
  tagline: string;
  mechanic: string;
  tint: number;
  accentHex: string;
  musicMood: MusicMood;
  lowGravity?: boolean;
  hasRivals?: boolean;
  hasRunway?: boolean;
  hasHallucinatingAi?: boolean;
  hasCodeReviewGates?: boolean;
}

export const CAMPAIGN_WORLDS: readonly WorldDef[] = [
  {
    id: 'campus', index: 1, name: 'Campus Hackathon', tagline: 'Learn every desk one step at a time',
    mechanic: 'Guided mechanics & friendly mentors', tint: PALETTE.sky, accentHex: '#4db8ff', musicMood: 'hall',
  },
  {
    id: 'garage', index: 2, name: 'Startup Garage', tagline: 'Burn rate ticks louder than the clock',
    mechanic: 'Budget & runway meter + investor judges', tint: PALETTE.amber, accentHex: '#f29f3d', musicMood: 'hall', hasRunway: true,
  },
  {
    id: 'bigtech', index: 3, name: 'Big Tech Sprint', tagline: 'PR gates, on-call pagers & AI drift',
    mechanic: 'Hallucinating AI assistant + code review gates', tint: PALETTE.lime, accentHex: '#a7f070', musicMood: 'judge', hasHallucinatingAi: true, hasCodeReviewGates: true,
  },
  {
    id: 'finals', index: 4, name: 'Global Finals', tagline: 'Live stage, roaring crowd & rival crews',
    mechanic: '3 Rival Teams + counter-sabotage + Audience Hype', tint: PALETTE.pink, accentHex: '#e67eb5', musicMood: 'demo', hasRivals: true, hasHallucinatingAi: true,
  },
  {
    id: 'orbital', index: 5, name: 'Orbital Station', tagline: 'Zero-G drifts, O2 ticks & solar flares',
    mechanic: 'Low-gravity momentum + O2/Power meters', tint: PALETTE.mint, accentHex: '#73eff7', musicMood: 'urgent', lowGravity: true, hasRivals: true, hasHallucinatingAi: true,
  },
];

export interface LevelDef {
  id: string;
  worldId: string;
  worldIndex: number; // 1..5
  order: number; // 1..4 (4 = boss)
  name: string;
  defaultTier: DifficultyTierId;
  problemId: string | null; // null = pick from pool
  targetPoints: number;
  timeLimitSec: number;
  openRooms: readonly string[];
  allowedDesks: readonly ExtendedDeskType[];
  difficultyWeights: { easy: number; medium: number; hard: number };
  crewSize: number;
  slackerProb: number;
  chaosSet: readonly ChaosType[];
  chaosIntervalMult: number;
  judgeCount: number;
  judgeStrictness: number;
  specialRule: string;
  newMechanic: string;
  starThresholds: { one: number; two: number; three: number };
  isBoss: boolean;
  bossKind?: 'incident' | 'investor' | 'architect' | 'champion' | 'core';
  unlockReq: string | null; // previous level id
  reward: { coins: number; xp: number; unlockLabel?: string };
}

function makeLevel(def: Omit<LevelDef, 'starThresholds'>): LevelDef {
  return {
    ...def,
    starThresholds: {
      one: def.targetPoints,
      two: Math.round(def.targetPoints * 1.25),
      three: Math.round(def.targetPoints * 1.5),
    },
  };
}

export const CAMPAIGN_LEVELS: readonly LevelDef[] = [
  // WORLD 1: Campus Hackathon
  makeLevel({
    id: '1-1', worldId: 'campus', worldIndex: 1, order: 1, name: 'Orientation Night',
    defaultTier: 'intern', problemId: 'lost-found', targetPoints: 320, timeLimitSec: 150,
    openRooms: ['main', 'code', 'design', 'cafe'],
    allowedDesks: ['debug', 'design', 'pitch'],
    difficultyWeights: { easy: 0.85, medium: 0.15, hard: 0 },
    crewSize: 2, slackerProb: 0, chaosSet: ['coffee_spill'], chaosIntervalMult: 1.8,
    judgeCount: 1, judgeStrictness: 0.65, specialRule: 'No slacker — focus on clean combos',
    newMechanic: 'Bug Hunt & Design Studio basics', isBoss: false, unlockReq: null,
    reward: { coins: 60, xp: 100 },
  }),
  makeLevel({
    id: '1-2', worldId: 'campus', worldIndex: 1, order: 2, name: 'Midnight Push',
    defaultTier: 'intern', problemId: 'laundry-queue', targetPoints: 460, timeLimitSec: 170,
    openRooms: ['main', 'code', 'backend', 'design', 'cafe', 'judges'],
    allowedDesks: ['debug', 'algo', 'api', 'design', 'regex'],
    difficultyWeights: { easy: 0.65, medium: 0.35, hard: 0 },
    crewSize: 3, slackerProb: 0.35, chaosSet: ['coffee_spill', 'wifi_outage'], chaosIntervalMult: 1.35,
    judgeCount: 1, judgeStrictness: 0.8, specialRule: 'Watch Cafeteria sightings on the Team Board',
    newMechanic: 'API Wiring & Regex Duel + Slacker clues', isBoss: false, unlockReq: '1-1',
    reward: { coins: 85, xp: 140 },
  }),
  makeLevel({
    id: '1-3', worldId: 'campus', worldIndex: 1, order: 3, name: 'Rehearsal Sprint',
    defaultTier: 'junior', problemId: 'noise-map', targetPoints: 620, timeLimitSec: 185,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'ml', 'api', 'design', 'deploy', 'pitch', 'sql'],
    difficultyWeights: { easy: 0.45, medium: 0.45, hard: 0.1 },
    crewSize: 3, slackerProb: 0.55, chaosSet: ['wifi_outage', 'coffee_spill', 'bug_storm'], chaosIntervalMult: 1.1,
    judgeCount: 1, judgeStrictness: 0.95, specialRule: 'Deploy Desk unlocks at 60% team progress',
    newMechanic: 'ML Lab, SQL Builder & Deploy sequence', isBoss: false, unlockReq: '1-2',
    reward: { coins: 110, xp: 180 },
  }),
  makeLevel({
    id: '1-B', worldId: 'campus', worldIndex: 1, order: 4, name: 'Dean Demo Boss',
    defaultTier: 'junior', problemId: 'exam-buddy', targetPoints: 760, timeLimitSec: 200,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'ml', 'api', 'design', 'deploy', 'pitch', 'unittest'],
    difficultyWeights: { easy: 0.3, medium: 0.55, hard: 0.15 },
    crewSize: 3, slackerProb: 0.6, chaosSet: ['wifi_outage', 'power_flicker', 'bug_storm'], chaosIntervalMult: 0.95,
    judgeCount: 2, judgeStrictness: 1.0, specialRule: 'BOSS: Double Judge grill + Unit Test Hunter',
    newMechanic: 'Campus Boss Finale & Unit Test Hunter', isBoss: true, bossKind: 'investor', unlockReq: '1-3',
    reward: { coins: 180, xp: 260, unlockLabel: 'World 2: Startup Garage' },
  }),

  // WORLD 2: Startup Garage
  makeLevel({
    id: '2-1', worldId: 'garage', worldIndex: 2, order: 1, name: 'Seed Pitch Scramble',
    defaultTier: 'junior', problemId: 'crop-alerts', targetPoints: 700, timeLimitSec: 190,
    openRooms: ['main', 'code', 'backend', 'design', 'cafe', 'judges'],
    allowedDesks: ['debug', 'api', 'design', 'pitch', 'sql', 'pair'],
    difficultyWeights: { easy: 0.35, medium: 0.5, hard: 0.15 },
    crewSize: 3, slackerProb: 0.55, chaosSet: ['wifi_outage', 'mentor_creep'], chaosIntervalMult: 1.0,
    judgeCount: 1, judgeStrictness: 1.05, specialRule: 'Runway meter ticks — mistakes burn cash!',
    newMechanic: 'Budget/Runway & Pair Programming', isBoss: false, unlockReq: '1-B',
    reward: { coins: 130, xp: 200 },
  }),
  makeLevel({
    id: '2-2', worldId: 'garage', worldIndex: 2, order: 2, name: 'Pivot Tuesday',
    defaultTier: 'junior', problemId: 'book-swap', targetPoints: 820, timeLimitSec: 200,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'ml', 'api', 'merge', 'bigo', 'pitch'],
    difficultyWeights: { easy: 0.25, medium: 0.55, hard: 0.2 },
    crewSize: 3, slackerProb: 0.7, chaosSet: ['merge_conflict', 'coffee_spill', 'mentor_creep'], chaosIntervalMult: 0.9,
    judgeCount: 2, judgeStrictness: 1.1, specialRule: 'Mid-run PIVOT reshuffles the problem statement!',
    newMechanic: 'The Pivot & Merge Conflict Resolver', isBoss: false, unlockReq: '2-1',
    reward: { coins: 150, xp: 230 },
  }),
  makeLevel({
    id: '2-3', worldId: 'garage', worldIndex: 2, order: 3, name: 'Demo or Bust',
    defaultTier: 'senior', problemId: 'clinic-queue', targetPoints: 940, timeLimitSec: 205,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'ml', 'api', 'design', 'deploy', 'security', 'regex'],
    difficultyWeights: { easy: 0.2, medium: 0.5, hard: 0.3 },
    crewSize: 3, slackerProb: 0.75, chaosSet: ['wifi_outage', 'merge_conflict', 'power_flicker', 'bug_storm'], chaosIntervalMult: 0.82,
    judgeCount: 2, judgeStrictness: 1.2, specialRule: 'Investor watches runway + Git Rewind [Z] ready',
    newMechanic: 'Security Patch & Git Rewind [Z]', isBoss: false, unlockReq: '2-2',
    reward: { coins: 175, xp: 260 },
  }),
  makeLevel({
    id: '2-B', worldId: 'garage', worldIndex: 2, order: 4, name: 'Production Is Down',
    defaultTier: 'senior', problemId: 'power-cut', targetPoints: 1080, timeLimitSec: 215,
    openRooms: ['main', 'code', 'backend', 'server', 'cafe', 'judges'],
    allowedDesks: ['debug', 'api', 'deploy', 'merge', 'security', 'circuit'],
    difficultyWeights: { easy: 0.1, medium: 0.5, hard: 0.4 },
    crewSize: 3, slackerProb: 0.8, chaosSet: ['wifi_outage', 'power_flicker', 'bug_storm', 'merge_conflict'], chaosIntervalMult: 0.72,
    judgeCount: 2, judgeStrictness: 1.25, specialRule: 'BOSS: War Room Incident Response — customers draining!',
    newMechanic: 'Incident Response War Room Boss', isBoss: true, bossKind: 'incident', unlockReq: '2-3',
    reward: { coins: 240, xp: 340, unlockLabel: 'World 3: Big Tech Sprint' },
  }),

  // WORLD 3: Big Tech Sprint
  makeLevel({
    id: '3-1', worldId: 'bigtech', worldIndex: 3, order: 1, name: 'On-Call Pager',
    defaultTier: 'senior', problemId: 'flood-report', targetPoints: 1020, timeLimitSec: 210,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'sql', 'security', 'bigo', 'branch'],
    difficultyWeights: { easy: 0.15, medium: 0.5, hard: 0.35 },
    crewSize: 3, slackerProb: 0.75, chaosSet: ['bug_storm', 'merge_conflict', 'wifi_outage'], chaosIntervalMult: 0.78,
    judgeCount: 2, judgeStrictness: 1.22, specialRule: 'Hallucinating AI assistant offers risky hints',
    newMechanic: 'Hallucinating AI & Branch Universes', isBoss: false, unlockReq: '2-B',
    reward: { coins: 190, xp: 280 },
  }),
  makeLevel({
    id: '3-2', worldId: 'bigtech', worldIndex: 3, order: 2, name: 'Design Doc Review',
    defaultTier: 'senior', problemId: 'grant-finder', targetPoints: 1120, timeLimitSec: 215,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'ml', 'api', 'design', 'unittest', 'merge', 'regex'],
    difficultyWeights: { easy: 0.1, medium: 0.45, hard: 0.45 },
    crewSize: 3, slackerProb: 0.8, chaosSet: ['mentor_creep', 'merge_conflict', 'power_flicker'], chaosIntervalMult: 0.74,
    judgeCount: 2, judgeStrictness: 1.28, specialRule: 'Cursed high-reward tasks appear!',
    newMechanic: 'Cursed Tasks & Code Review Gates', isBoss: false, unlockReq: '3-1',
    reward: { coins: 210, xp: 310 },
  }),
  makeLevel({
    id: '3-3', worldId: 'bigtech', worldIndex: 3, order: 3, name: 'Scale To 1M',
    defaultTier: 'staff', problemId: 'bus-crowd', targetPoints: 1240, timeLimitSec: 220,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['algo', 'ml', 'sql', 'bigo', 'circuit', 'security', 'deploy'],
    difficultyWeights: { easy: 0.05, medium: 0.45, hard: 0.5 },
    crewSize: 3, slackerProb: 0.85, chaosSet: ['wifi_outage', 'bug_storm', 'power_flicker', 'merge_conflict'], chaosIntervalMult: 0.68,
    judgeCount: 2, judgeStrictness: 1.35, specialRule: 'Fog vision active + Logic Circuit unlocks',
    newMechanic: 'Logic Circuit & Heavy Load', isBoss: false, unlockReq: '3-2',
    reward: { coins: 235, xp: 340 },
  }),
  makeLevel({
    id: '3-B', worldId: 'bigtech', worldIndex: 3, order: 4, name: 'Principal Review',
    defaultTier: 'staff', problemId: 'donor-match', targetPoints: 1380, timeLimitSec: 230,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'ml', 'api', 'security', 'merge', 'deploy', 'branch'],
    difficultyWeights: { easy: 0, medium: 0.4, hard: 0.6 },
    crewSize: 3, slackerProb: 0.85, chaosSet: ['wifi_outage', 'merge_conflict', 'power_flicker', 'bug_storm'], chaosIntervalMult: 0.64,
    judgeCount: 3, judgeStrictness: 1.4, specialRule: 'BOSS: 3-Judge Architect Panel + Pizza Party rescue',
    newMechanic: '3-Judge Principal Boss', isBoss: true, bossKind: 'architect', unlockReq: '3-3',
    reward: { coins: 300, xp: 420, unlockLabel: 'World 4: Global Finals' },
  }),

  // WORLD 4: Global Finals
  makeLevel({
    id: '4-1', worldId: 'finals', worldIndex: 4, order: 1, name: 'Qualifier Stage',
    defaultTier: 'staff', problemId: 'pantry-scan', targetPoints: 1320, timeLimitSec: 220,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'ml', 'api', 'design', 'pitch', 'regex', 'sql'],
    difficultyWeights: { easy: 0.05, medium: 0.4, hard: 0.55 },
    crewSize: 3, slackerProb: 0.85, chaosSet: ['wifi_outage', 'coffee_spill', 'bug_storm'], chaosIntervalMult: 0.66,
    judgeCount: 2, judgeStrictness: 1.38, specialRule: '3 Rival Teams racing on live scoreboard!',
    newMechanic: 'Rival Teams & Sabotage Ammo', isBoss: false, unlockReq: '3-B',
    reward: { coins: 260, xp: 370 },
  }),
  makeLevel({
    id: '4-2', worldId: 'finals', worldIndex: 4, order: 2, name: 'Crowd Favorite',
    defaultTier: 'staff', problemId: 'asl-cards', targetPoints: 1450, timeLimitSec: 225,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'design', 'pitch', 'pair', 'unittest', 'bigo', 'security'],
    difficultyWeights: { easy: 0, medium: 0.4, hard: 0.6 },
    crewSize: 3, slackerProb: 0.9, chaosSet: ['power_flicker', 'mentor_creep', 'merge_conflict', 'bug_storm'], chaosIntervalMult: 0.62,
    judgeCount: 3, judgeStrictness: 1.42, specialRule: 'Audience Hype meter swings Demo Day points',
    newMechanic: 'Audience Hype Emoji Rain', isBoss: false, unlockReq: '4-1',
    reward: { coins: 280, xp: 400 },
  }),
  makeLevel({
    id: '4-3', worldId: 'finals', worldIndex: 4, order: 3, name: 'Midnight Tiebreaker',
    defaultTier: 'cto', problemId: 'canteen-waste', targetPoints: 1580, timeLimitSec: 230,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'ml', 'api', 'design', 'deploy', 'branch', 'circuit'],
    difficultyWeights: { easy: 0, medium: 0.35, hard: 0.65 },
    crewSize: 3, slackerProb: 0.95, chaosSet: ['wifi_outage', 'merge_conflict', 'power_flicker', 'bug_storm'], chaosIntervalMult: 0.58,
    judgeCount: 3, judgeStrictness: 1.48, specialRule: 'Rivals + Pivot + 1-Life Deploy!',
    newMechanic: 'CTO Tiebreaker Gauntlet', isBoss: false, unlockReq: '4-2',
    reward: { coins: 310, xp: 440 },
  }),
  makeLevel({
    id: '4-B', worldId: 'finals', worldIndex: 4, order: 4, name: 'World Champion Stage',
    defaultTier: 'cto', problemId: null, targetPoints: 1750, timeLimitSec: 240,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'ml', 'api', 'design', 'deploy', 'pitch', 'security', 'merge', 'sql', 'regex'],
    difficultyWeights: { easy: 0, medium: 0.3, hard: 0.7 },
    crewSize: 3, slackerProb: 1.0, chaosSet: ['wifi_outage', 'coffee_spill', 'power_flicker', 'bug_storm', 'merge_conflict'], chaosIntervalMult: 0.55,
    judgeCount: 3, judgeStrictness: 1.5, specialRule: 'BOSS: Live Rival Final + Stage Spotlight + Hype Rain',
    newMechanic: 'Global Finals Boss Stage', isBoss: true, bossKind: 'champion', unlockReq: '4-3',
    reward: { coins: 400, xp: 520, unlockLabel: 'World 5: Orbital Station' },
  }),

  // WORLD 5: Orbital Station
  makeLevel({
    id: '5-1', worldId: 'orbital', worldIndex: 5, order: 1, name: 'Docking Bay Alpha',
    defaultTier: 'staff', problemId: null, targetPoints: 1550, timeLimitSec: 230,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'circuit', 'deploy', 'api', 'security'],
    difficultyWeights: { easy: 0, medium: 0.35, hard: 0.65 },
    crewSize: 3, slackerProb: 0.9, chaosSet: ['power_flicker', 'wifi_outage', 'bug_storm'], chaosIntervalMult: 0.62,
    judgeCount: 2, judgeStrictness: 1.45, specialRule: 'LOW GRAVITY momentum + O2/Power meters!',
    newMechanic: 'Low-G Movement & Oxygen Supply', isBoss: false, unlockReq: '4-B',
    reward: { coins: 340, xp: 480 },
  }),
  makeLevel({
    id: '5-2', worldId: 'orbital', worldIndex: 5, order: 2, name: 'Solar Flare Drift',
    defaultTier: 'cto', problemId: null, targetPoints: 1700, timeLimitSec: 235,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['algo', 'ml', 'circuit', 'branch', 'bigo', 'merge', 'unittest'],
    difficultyWeights: { easy: 0, medium: 0.3, hard: 0.7 },
    crewSize: 3, slackerProb: 0.95, chaosSet: ['power_flicker', 'merge_conflict', 'wifi_outage', 'bug_storm'], chaosIntervalMult: 0.56,
    judgeCount: 3, judgeStrictness: 1.5, specialRule: 'Solar flare wipes vision — tasks refill O2!',
    newMechanic: 'Solar Flares & Ceiling Walk Zones', isBoss: false, unlockReq: '5-1',
    reward: { coins: 380, xp: 520 },
  }),
  makeLevel({
    id: '5-3', worldId: 'orbital', worldIndex: 5, order: 3, name: 'Zero-G Ship Check',
    defaultTier: 'cto', problemId: null, targetPoints: 1850, timeLimitSec: 240,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'ml', 'api', 'design', 'deploy', 'pitch', 'circuit', 'security', 'branch'],
    difficultyWeights: { easy: 0, medium: 0.25, hard: 0.75 },
    crewSize: 3, slackerProb: 1.0, chaosSet: ['wifi_outage', 'power_flicker', 'bug_storm', 'merge_conflict', 'coffee_spill'], chaosIntervalMult: 0.54,
    judgeCount: 3, judgeStrictness: 1.52, specialRule: 'Everything active: Low-G, Rivals, Pivot, Cursed Tasks',
    newMechanic: 'Full Orbital Gauntlet', isBoss: false, unlockReq: '5-2',
    reward: { coins: 420, xp: 580 },
  }),
  makeLevel({
    id: '5-B', worldId: 'orbital', worldIndex: 5, order: 4, name: 'Station Core Reboot',
    defaultTier: 'cto', problemId: null, targetPoints: 2100, timeLimitSec: 260,
    openRooms: ['main', 'code', 'ml', 'backend', 'design', 'cafe', 'server', 'judges'],
    allowedDesks: ['debug', 'algo', 'ml', 'api', 'design', 'deploy', 'pitch', 'regex', 'sql', 'merge', 'bigo', 'security', 'unittest', 'circuit', 'branch', 'pair'],
    difficultyWeights: { easy: 0, medium: 0.2, hard: 0.8 },
    crewSize: 3, slackerProb: 1.0, chaosSet: ['wifi_outage', 'power_flicker', 'bug_storm', 'merge_conflict', 'coffee_spill', 'mentor_creep'], chaosIntervalMult: 0.5,
    judgeCount: 3, judgeStrictness: 1.6, specialRule: 'FINAL BOSS: Save Orbital Station before O2 hits 0!',
    newMechanic: 'Ultimate Campaign Finale', isBoss: true, bossKind: 'core', unlockReq: '5-3',
    reward: { coins: 600, xp: 800, unlockLabel: 'Golden Crown Cosmetic' },
  }),
];

export function getDifficultyTier(id: DifficultyTierId): DifficultyTierSpec {
  return DIFFICULTY_TIERS.find((t) => t.id === id) ?? DIFFICULTY_TIERS[1]!;
}

export function getWorldDef(worldIndex: number): WorldDef {
  return CAMPAIGN_WORLDS.find((w) => w.index === worldIndex) ?? CAMPAIGN_WORLDS[0]!;
}

export function getLevelDef(id: string): LevelDef | undefined {
  return CAMPAIGN_LEVELS.find((l) => l.id === id);
}

export function getWeeklyBossSeed(date = new Date()): string {
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const diffDays = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  const week = Math.floor(diffDays / 7) + 1;
  return `weekly-${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function getScaledLevelGoal(level: LevelDef, tierId: DifficultyTierId): { target: number; timeSec: number; stars: { one: number; two: number; three: number } } {
  const tier = getDifficultyTier(tierId);
  const target = Math.round(level.targetPoints * tier.targetMult);
  const timeSec = Math.round(level.timeLimitSec * tier.timeMult);
  return {
    target,
    timeSec,
    stars: { one: target, two: Math.round(target * 1.25), three: Math.round(target * 1.5) },
  };
}
