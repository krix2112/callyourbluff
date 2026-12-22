import type { RunModifier } from '../data/content';

export interface GameStats {
  progress: number;
  energy: number;
  morale: number;
  bugs: number;
  clock: number;
}

export type StatDelta = Partial<GameStats>;
export interface HistoryEntry { eventTitle: string; action: string; story: string }

export const NORMAL_MODIFIER: RunModifier = {
  id: 'normal',
  name: 'Standard Run',
  short: 'STD',
  desc: 'Classic 6-hour chaos',
  scoreMult: 1,
};

export interface GameState extends GameStats {
  playerName: string;
  cutFeatures: string[];
  history: HistoryEntry[];
  score: number;
  combo: number;
  maxCombo: number;
  modifier: RunModifier;
  dailySeed: string | null;
  wifiShield: boolean;
  totalBrews: number;
  perfectBrews: number;
  perfectCodeSprints: number;
  deploys: number;
  bugsFixed: number;
  squashedBugs: number;
  pickupsCollected: number;
  crisesCleared: number;
  completedQuests: number;
  hitZeroEnergy: boolean;
  recoveredFromZero: boolean;
  aiPraised: boolean;
  pizzaEaten: number;
  mentorAccepted: boolean;
  panicUses: number;
  secretEnding: boolean;
  rainbowTrail: boolean;
  reset(): void;
  applyDelta(delta: StatDelta): void;
  addScore(points: number): number;
  bumpCombo(): number;
  resetCombo(): void;
}

const initialStats: GameStats = { progress: 0, energy: 100, morale: 100, bugs: 0, clock: 0 };

function loadLifetimeBrews(): number {
  try { return Number(localStorage.getItem('hackathon-panic-sim-brews') ?? '0') || 0; }
  catch { return 0; }
}

export function saveLifetimeBrews(count: number): void {
  try { localStorage.setItem('hackathon-panic-sim-brews', String(count)); }
  catch { /* Ignore storage errors. */ }
}

export const gameState: GameState = {
  ...initialStats,
  playerName: 'HACKER',
  cutFeatures: [],
  history: [],
  score: 0,
  combo: 1,
  maxCombo: 1,
  modifier: NORMAL_MODIFIER,
  dailySeed: null,
  wifiShield: false,
  totalBrews: loadLifetimeBrews(),
  perfectBrews: 0,
  perfectCodeSprints: 0,
  deploys: 0,
  bugsFixed: 0,
  squashedBugs: 0,
  pickupsCollected: 0,
  crisesCleared: 0,
  completedQuests: 0,
  hitZeroEnergy: false,
  recoveredFromZero: false,
  aiPraised: false,
  pizzaEaten: 0,
  mentorAccepted: false,
  panicUses: 0,
  secretEnding: false,
  rainbowTrail: false,
  reset() {
    const playerName = this.playerName;
    const totalBrews = this.totalBrews;
    const rainbowTrail = this.rainbowTrail;
    const dailySeed = this.dailySeed;
    Object.assign(this, initialStats);
    this.playerName = playerName;
    this.totalBrews = totalBrews;
    this.rainbowTrail = rainbowTrail;
    this.dailySeed = dailySeed;
    this.cutFeatures = [];
    this.history = [];
    this.score = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.modifier = NORMAL_MODIFIER;
    this.wifiShield = false;
    this.perfectBrews = 0;
    this.perfectCodeSprints = 0;
    this.deploys = 0;
    this.bugsFixed = 0;
    this.squashedBugs = 0;
    this.pickupsCollected = 0;
    this.crisesCleared = 0;
    this.completedQuests = 0;
    this.hitZeroEnergy = false;
    this.recoveredFromZero = false;
    this.aiPraised = false;
    this.pizzaEaten = 0;
    this.mentorAccepted = false;
    this.panicUses = 0;
    this.secretEnding = false;
  },
  applyDelta(delta) {
    this.progress = clamp(this.progress + (delta.progress ?? 0));
    this.energy = clamp(this.energy + (delta.energy ?? 0));
    this.morale = clamp(this.morale + (delta.morale ?? 0));
    this.bugs = clamp(this.bugs + (delta.bugs ?? 0));
    this.clock = Math.max(0, this.clock + (delta.clock ?? 0));
  },
  addScore(points) {
    const gained = Math.round(Math.max(0, points) * this.combo * this.modifier.scoreMult);
    this.score += gained;
    return gained;
  },
  bumpCombo() {
    this.combo = Math.min(5, this.combo + 1);
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    return this.combo;
  },
  resetCombo() {
    this.combo = 1;
  },
};

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}
