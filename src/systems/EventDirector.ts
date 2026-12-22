import { CREW_BALANCE } from '../data/balance';
import type { DeskType } from '../content/roster';
import type { SeededRng } from './rng';

export type ChaosType = 'wifi_outage' | 'coffee_spill' | 'power_flicker' | 'mentor_creep' | 'bug_storm' | 'merge_conflict';

export interface ActiveChaos {
  id: string;
  type: ChaosType;
  title: string;
  counterHint: string;
  endsAtSec: number;
  lockedDesks: DeskType[];
  spillRoomId?: string;
}

const CHAOS_POOL: readonly ChaosType[] = [
  'wifi_outage', 'coffee_spill', 'power_flicker', 'mentor_creep', 'bug_storm', 'merge_conflict',
];

export class EventDirector {
  public active?: ActiveChaos;
  private nextEventAtSec: number;
  private seq = 0;

  constructor(private readonly rng: SeededRng, private readonly intervalMult = 1) {
    this.nextEventAtSec = CREW_BALANCE.chaos.firstEventDelaySec * intervalMult;
  }

  update(
    elapsedSec: number,
    durationSec: number,
    onStart: (ev: ActiveChaos) => void,
    onEnd: (ev: ActiveChaos) => void,
  ): void {
    if (this.active && elapsedSec >= this.active.endsAtSec) {
      const ended = this.active;
      this.active = undefined;
      onEnd(ended);
    }

    if (!this.active && elapsedSec >= this.nextEventAtSec && durationSec - elapsedSec > 18) {
      const type = this.rng.pick(CHAOS_POOL);
      const ev = this.spawn(type, elapsedSec);
      onStart(ev);
      const progress = Math.min(1, elapsedSec / Math.max(1, durationSec));
      const base = CREW_BALANCE.chaos.baseIntervalSec - (CREW_BALANCE.chaos.baseIntervalSec - CREW_BALANCE.chaos.minIntervalSec) * progress;
      this.nextEventAtSec = elapsedSec + base * this.intervalMult;
    }
  }

  spawn(type: ChaosType, elapsedSec: number): ActiveChaos {
    this.seq += 1;
    let ev: ActiveChaos;
    switch (type) {
      case 'wifi_outage':
        ev = {
          id: `c-${this.seq}`, type, title: 'WIFI OUTAGE!',
          counterHint: 'API & Deploy locked — reset the Server Room router [E]!',
          endsAtSec: elapsedSec + CREW_BALANCE.chaos.wifiOutageSec,
          lockedDesks: ['api', 'deploy'],
        };
        break;
      case 'coffee_spill': {
        const room = this.rng.pick(['code', 'ml', 'main', 'design']);
        ev = {
          id: `c-${this.seq}`, type, title: 'COFFEE SPILL!',
          counterHint: `Sticky puddle slowing ${room.toUpperCase()} — clean or wait!`,
          endsAtSec: elapsedSec + CREW_BALANCE.chaos.coffeeSpillSec,
          lockedDesks: [], spillRoomId: room,
        };
        break;
      }
      case 'power_flicker':
        ev = {
          id: `c-${this.seq}`, type, title: 'POWER FLICKER!',
          counterHint: 'Lights dimmed — vision radius shrunk briefly!',
          endsAtSec: elapsedSec + CREW_BALANCE.chaos.powerFlickerSec,
          lockedDesks: [],
        };
        break;
      case 'mentor_creep':
        ev = {
          id: `c-${this.seq}`, type, title: 'MENTOR SCOPE CREEP!',
          counterHint: 'Risky bonus task spawned for big points!',
          endsAtSec: elapsedSec + 14,
          lockedDesks: [],
        };
        break;
      case 'bug_storm':
        ev = {
          id: `c-${this.seq}`, type, title: 'BUG STORM!',
          counterHint: 'Roaming bugs escaped! Walk over or click them for points!',
          endsAtSec: elapsedSec + CREW_BALANCE.chaos.bugStormSec,
          lockedDesks: [],
        };
        break;
      case 'merge_conflict':
        ev = {
          id: `c-${this.seq}`, type, title: 'MERGE CONFLICT!',
          counterHint: 'Debug & Algo desks locked until resolved at Main Board!',
          endsAtSec: elapsedSec + CREW_BALANCE.chaos.mergeConflictSec,
          lockedDesks: ['debug', 'algo'],
        };
        break;
    }
    this.active = ev;
    return ev;
  }

  resolveActive(): ActiveChaos | undefined {
    const prev = this.active;
    this.active = undefined;
    return prev;
  }

  isDeskLocked(desk: DeskType): boolean {
    return Boolean(this.active?.lockedDesks.includes(desk));
  }
}
