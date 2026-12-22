import { CREW_BALANCE, type GameModeId } from '../data/balance';
import { CREW_ROLES, type CrewRoleId, type DeskType } from '../content/roster';
import type { SeededRng } from './rng';
import type { TaskDifficulty } from './Scoring';

export interface ActiveTask {
  id: string;
  desk: DeskType;
  title: string;
  difficulty: TaskDifficulty;
  createdAtSec: number;
  expiresAtSec: number | null;
  status: 'open' | 'in_progress' | 'done' | 'broken' | 'expired';
  assignedTo?: string; // crewmate id or 'player'
  completedBy?: string;
  rebrokenBy?: string; // used for slacker evidence
  isBonus?: boolean;
}

const TASK_TITLES: Record<DeskType, readonly string[]> = {
  debug: ['Patch auth race', 'Fix off-by-one', 'Stop null crash', 'Guard JSON parse', 'Fix async loop'],
  algo: ['Speed up search', 'Optimize cache', 'Pass scale test', 'Cut O(n^2) loop', 'Tune DP table'],
  ml: ['Tune classifier', 'Fix overfit curve', 'Boost val score', 'Balance dropout', 'Clean feature net'],
  api: ['Wire endpoints', 'Fix webhook map', 'Bind DB schema', 'Route live feed', 'Link auth token'],
  design: ['Align hero grid', 'Fix mobile feed', 'Raise contrast', 'Snap card layout', 'Polish demo UI'],
  deploy: ['Ship staging', 'Prod release', 'Green pipeline'],
  pitch: ['Refine 1-liner', 'Hook the judges', 'Sharpen demo ask'],
};

const CORE_DESKS: readonly DeskType[] = ['debug', 'algo', 'ml', 'api', 'design', 'pitch'];

export class TaskManager {
  private tasks: ActiveTask[] = [];
  private seq = 0;
  private lastSpawnSec = 0;
  private totalAssignedTarget = 8;

  constructor(private readonly rng: SeededRng, private readonly mode: GameModeId) {
    const m = CREW_BALANCE.modes[mode];
    this.totalAssignedTarget = mode === 'sprint' ? 7 : 13;
    for (let i = 0; i < m.initialTasks; i++) {
      this.spawnTask(0, CORE_DESKS[i % CORE_DESKS.length]);
    }
    this.spawnTask(0, 'deploy');
  }

  getAll(): ActiveTask[] {
    return this.tasks;
  }

  getOpen(): ActiveTask[] {
    return this.tasks.filter((t) => t.status === 'open' || t.status === 'broken');
  }

  getOpenForDesk(desk: DeskType): ActiveTask | undefined {
    return this.tasks.find((t) => t.desk === desk && (t.status === 'open' || t.status === 'broken'));
  }

  getCompletedCount(): number {
    return this.tasks.filter((t) => t.status === 'done').length;
  }

  getBrokenCount(): number {
    return this.tasks.filter((t) => t.status === 'broken').length;
  }

  getTeamProgressRatio(): number {
    return Math.max(0, Math.min(1, this.getCompletedCount() / Math.max(1, this.totalAssignedTarget)));
  }

  getTotalTargetCount(): number {
    return this.totalAssignedTarget;
  }

  isRoleMatch(role: CrewRoleId, desk: DeskType): boolean {
    const spec = CREW_ROLES.find((r) => r.id === role);
    return Boolean(spec?.preferredDesks.includes(desk));
  }

  spawnTask(elapsedSec: number, forcedDesk?: DeskType, isBonus = false): ActiveTask | undefined {
    const cfg = CREW_BALANCE.modes[this.mode];
    if (!isBonus && !forcedDesk && this.getOpen().length >= cfg.maxActiveTasks) return undefined;
    const desk = forcedDesk ?? this.rng.pick(CORE_DESKS);
    const diffRoll = this.rng.next();
    const difficulty: TaskDifficulty = desk === 'deploy'
      ? 'medium'
      : diffRoll < 0.42 ? 'easy' : diffRoll < 0.8 ? 'medium' : 'hard';
    this.seq += 1;
    const task: ActiveTask = {
      id: `t-${this.seq}`,
      desk,
      title: isBonus ? `BONUS: ${this.rng.pick(TASK_TITLES[desk])}` : this.rng.pick(TASK_TITLES[desk]),
      difficulty,
      createdAtSec: elapsedSec,
      expiresAtSec: desk === 'deploy' ? null : elapsedSec + CREW_BALANCE.tasks.expirySec,
      status: 'open',
      isBonus,
    };
    this.tasks.push(task);
    this.lastSpawnSec = elapsedSec;
    return task;
  }

  update(elapsedSec: number, onExpire?: (task: ActiveTask) => void): void {
    const cfg = CREW_BALANCE.modes[this.mode];
    for (const t of this.tasks) {
      if ((t.status === 'open' || t.status === 'broken') && t.expiresAtSec !== null && elapsedSec >= t.expiresAtSec) {
        t.status = 'expired';
        onExpire?.(t);
      }
    }
    if (elapsedSec - this.lastSpawnSec >= cfg.taskSpawnIntervalSec && this.getOpen().length < cfg.maxActiveTasks) {
      this.spawnTask(elapsedSec);
    }
  }

  completeTask(taskId: string, who: string): ActiveTask | undefined {
    const t = this.tasks.find((x) => x.id === taskId);
    if (!t || t.status === 'done') return undefined;
    t.status = 'done';
    t.completedBy = who;
    t.assignedTo = undefined;
    return t;
  }

  rebreakTaskBySlacker(slackerId: string, elapsedSec: number): ActiveTask | undefined {
    const done = this.tasks.filter((t) => t.status === 'done' && t.desk !== 'deploy');
    const target = done.length > 0 ? this.rng.pick(done) : this.tasks.find((t) => t.status === 'open' && t.desk !== 'deploy');
    if (!target) return undefined;
    target.status = 'broken';
    target.rebrokenBy = slackerId;
    target.expiresAtSec = elapsedSec + CREW_BALANCE.tasks.expirySec;
    return target;
  }
}
