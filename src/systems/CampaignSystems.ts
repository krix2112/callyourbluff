import type { SeededRng } from './rng';
import type { RewindSnapshot, RivalTeam } from './runState';
import type { GhostSample } from './save';

/** 1. Git Rewind: push periodic snapshots and rewind ~15s cleanly. */
export function pushRewindSnapshot(buffer: RewindSnapshot[], snap: RewindSnapshot, maxEntries = 25): void {
  const last = buffer[buffer.length - 1];
  if (last && snap.elapsedSec - last.elapsedSec < 1.5) return;
  buffer.push({ ...snap });
  if (buffer.length > maxEntries) buffer.shift();
}

export function findRewindTarget(buffer: RewindSnapshot[], nowSec: number, rewindSec = 15): RewindSnapshot | undefined {
  if (buffer.length === 0) return undefined;
  const targetT = Math.max(0, nowSec - rewindSec);
  let best = buffer[0]!;
  for (const s of buffer) {
    if (s.elapsedSec <= targetT) best = s;
  }
  return best;
}

/** 2. Rival Teams ticking & sabotage triggers. */
export function tickRivals(
  rivals: RivalTeam[],
  dtSec: number,
  rng: SeededRng,
): { sabotage?: 'ddos' | 'coffee_theft' | 'rumor'; by?: string } {
  for (const r of rivals) {
    r.points += (r.speed + rng.range(0, 1.8)) * dtSec * 1.4;
  }
  if (rng.chance(dtSec * 0.032)) {
    const by = rng.pick(rivals).name;
    const sabotage = rng.pick(['ddos', 'coffee_theft', 'rumor'] as const);
    return { sabotage, by };
  }
  return {};
}

export function applyCounterSabotage(rivals: RivalTeam[]): { targetName: string; delta: number } {
  const leader = [...rivals].sort((a, b) => b.points - a.points)[0]!;
  const delta = 110;
  leader.points = Math.max(0, leader.points - delta);
  return { targetName: leader.name, delta };
}

/** 3. Cursed Tasks: pick a dramatic risk/reward curse. */
export type CurseKind = 'reversed_controls' | 'screen_flip' | 'jitter_text';
export const CURSE_LABELS: Record<CurseKind, string> = {
  reversed_controls: 'REVERSED CONTROLS (10s)',
  screen_flip: 'UPSIDE-DOWN VIEW (10s)',
  jitter_text: 'JITTERY TEXT (10s)',
};

export function pickRandomCurse(rng: SeededRng): CurseKind {
  return rng.pick(['reversed_controls', 'screen_flip', 'jitter_text'] as const);
}

/** 4. Ghost Run sample recorder & interpolator. */
export function recordGhostSample(samples: GhostSample[], t: number, x: number, y: number): void {
  const last = samples[samples.length - 1];
  if (last && t - last.t < 0.8) return;
  if (samples.length < 120) samples.push({ t: Math.round(t * 10) / 10, x: Math.round(x), y: Math.round(y) });
}

export function sampleGhostPosition(samples: readonly GhostSample[], t: number): { x: number; y: number } | undefined {
  if (samples.length === 0) return undefined;
  let prev = samples[0]!;
  for (const s of samples) {
    if (s.t >= t) {
      const span = Math.max(0.01, s.t - prev.t);
      const u = Math.max(0, Math.min(1, (t - prev.t) / span));
      return { x: prev.x + (s.x - prev.x) * u, y: prev.y + (s.y - prev.y) * u };
    }
    prev = s;
  }
  return { x: prev.x, y: prev.y };
}

/** 5. Low-Gravity momentum helper (World 5 Orbital Station). */
export function stepLowGravity(
  vx: number,
  vy: number,
  inputX: number,
  inputY: number,
  dtSec: number,
  maxSpeed = 105,
): { vx: number; vy: number } {
  const accel = 260;
  const drag = Math.pow(0.28, dtSec);
  let nvx = vx * drag + inputX * accel * dtSec;
  let nvy = vy * drag + inputY * accel * dtSec;
  const mag = Math.hypot(nvx, nvy);
  if (mag > maxSpeed) {
    nvx = (nvx / mag) * maxSpeed;
    nvy = (nvy / mag) * maxSpeed;
  }
  return { vx: nvx, vy: nvy };
}

/** 6. Audience Hype emoji rain helper. */
export function hypeToEmoji(hype: number): string {
  if (hype >= 80) return '🔥';
  if (hype >= 60) return '👏';
  if (hype >= 40) return '👍';
  return '😐';
}

/** 7. Morale multiplier (low morale slows crewmates). */
export function moraleToSpeedFactor(morale: number): number {
  if (morale >= 60) return 1.0;
  if (morale >= 30) return 0.82;
  return 0.65;
}
