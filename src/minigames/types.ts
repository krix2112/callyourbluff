import type { DeskType } from '../content/roster';
import type { ProblemStatement } from '../systems/aiClient';
import type { MistakeType } from '../systems/MistakeLog';
import type { SeededRng } from '../systems/rng';
import type { TaskDifficulty } from '../systems/Scoring';

export interface MinigameTask {
  id: string;
  desk: DeskType;
  title: string;
  difficulty: TaskDifficulty;
  puzzleId?: string;
}

export interface MinigameMistakeRecord {
  type: MistakeType;
  detail: string;
}

export interface MinigameContext {
  problem: ProblemStatement;
  rng: SeededRng;
  teamProgressRatio: number; // 0..1
  unfixedBugs: number;
  colorblind: boolean;
  onMistake?: (entry: MinigameMistakeRecord) => void;
}

export interface MinigameResult {
  success: boolean;
  quality: number; // 0..1
  timeMs: number;
  mistakes: MinigameMistakeRecord[];
  detail?: string;
  bonusTag?: string;
  pitchScore?: number;
  mlQuality?: number;
  deploySucceeded?: boolean;
}

export interface MinigameRunner {
  start(task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult>;
  destroy(): void;
}
