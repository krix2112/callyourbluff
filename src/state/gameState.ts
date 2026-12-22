export interface GameStats {
  progress: number;
  energy: number;
  morale: number;
  bugs: number;
  clock: number;
}

export type StatDelta = Partial<GameStats>;
export interface HistoryEntry { eventTitle: string; action: string; story: string }

export interface GameState extends GameStats {
  playerName: string;
  cutFeatures: string[];
  history: HistoryEntry[];
  reset(): void;
  applyDelta(delta: StatDelta): void;
}

const initialStats: GameStats = { progress: 0, energy: 100, morale: 100, bugs: 0, clock: 0 };

export const gameState: GameState = {
  ...initialStats,
  playerName: 'HACKER',
  cutFeatures: [],
  history: [],
  reset() {
    const playerName = this.playerName;
    Object.assign(this, initialStats);
    this.playerName = playerName;
    this.cutFeatures = [];
    this.history = [];
  },
  applyDelta(delta) {
    this.progress = clamp(this.progress + (delta.progress ?? 0));
    this.energy = clamp(this.energy + (delta.energy ?? 0));
    this.morale = clamp(this.morale + (delta.morale ?? 0));
    this.bugs = clamp(this.bugs + (delta.bugs ?? 0));
    this.clock = Math.max(0, this.clock + (delta.clock ?? 0));
  },
};

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}
