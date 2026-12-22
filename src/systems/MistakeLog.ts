export type MistakeType =
  | 'wrong_fix'
  | 'algo_fail'
  | 'ml_overfit'
  | 'ml_underfit'
  | 'api_mismatch'
  | 'design_miss'
  | 'deploy_fail'
  | 'wrong_vote'
  | 'ignored_hazard'
  | 'task_expired'
  | 'bug_shipped';

export interface MistakeEntry {
  id: string;
  type: MistakeType;
  task: string;
  timeSec: number;
  detail: string;
}

export class MistakeLog {
  private entries: MistakeEntry[] = [];
  private seq = 0;

  reset(): void {
    this.entries = [];
    this.seq = 0;
  }

  record(type: MistakeType, task: string, timeSec: number, detail: string): MistakeEntry {
    this.seq += 1;
    const entry: MistakeEntry = {
      id: `m-${this.seq}`,
      type,
      task: task.slice(0, 48),
      timeSec: Math.max(0, Math.round(timeSec)),
      detail: detail.slice(0, 120),
    };
    this.entries.push(entry);
    return entry;
  }

  getAll(): MistakeEntry[] {
    return [...this.entries];
  }

  count(): number {
    return this.entries.length;
  }

  countByType(type: MistakeType): number {
    return this.entries.filter((e) => e.type === type).length;
  }

  getLatest(limit = 5): MistakeEntry[] {
    return this.entries.slice(-limit);
  }

  summarizeForJudge(limit = 4): string[] {
    return this.getLatest(limit).map((e) => `[${e.type}] ${e.task}: ${e.detail}`);
  }
}
