import type { GameStats } from '../state/gameState';
import { generateEvent, type CrisisEvent } from './aiClient';

/** Owns the single prefetched crisis so a due popup can open without network wait. */
export class EventManager {
  private prefetched?: Promise<CrisisEvent>;

  reset(): void {
    this.prefetched = undefined;
  }

  prefetch(state: GameStats, history: unknown[]): void {
    if (!this.prefetched) this.prefetched = generateEvent({ ...state }, [...history]);
  }

  async nextEvent(state: GameStats, history: unknown[]): Promise<CrisisEvent> {
    const pending = this.prefetched ?? generateEvent({ ...state }, [...history]);
    this.prefetched = undefined;
    return pending;
  }
}
