import { describe, expect, it } from 'vitest';
import {
  STACK_STAGES,
  generateEndlessStackStage,
  getStackQuestionPool,
  pickGateQuestion,
  pickHintElimination,
  runGateTestCases,
} from '../src/content/stackRunLevels';
import { loadStackRunProgress, saveStackRunStageResult } from '../src/systems/save';

describe('Stack Run content pool & test-case engine', () => {
  it('provides 50+ unique deterministic coding questions with test cases and hints', () => {
    const pool = getStackQuestionPool();
    expect(pool.length).toBeGreaterThanOrEqual(50);
    const ids = new Set<string>();
    for (const q of pool) {
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);
      expect(q.options.length).toBe(3);
      expect([0, 1, 2]).toContain(q.answerIdx);
      expect(q.testCases.length).toBeGreaterThanOrEqual(2);
      expect(q.hint.length).toBeGreaterThan(5);
      expect(q.explanation.length).toBeGreaterThan(5);
    }
  });

  it('evaluates test cases deterministically without eval', () => {
    const q = pickGateQuestion('easy', new Set(), 'unit-seed-1');
    const ok = runGateTestCases(q, q.answerIdx);
    expect(ok.allPass).toBe(true);
    expect(ok.results.every((r) => r.pass && r.status === 'PASS')).toBe(true);

    const wrongIdx = (q.answerIdx + 1) % 3;
    const bad = runGateTestCases(q, wrongIdx);
    expect(bad.allPass).toBe(false);
    expect(bad.results.some((r) => !r.pass)).toBe(true);
  });

  it('eliminates only wrong options on hint requests', () => {
    const q = pickGateQuestion('medium', new Set(), 'hint-seed');
    const eliminated = new Set<number>();
    const drop1 = pickHintElimination(q, eliminated);
    expect(drop1).not.toBeNull();
    expect(drop1).not.toBe(q.answerIdx);
    eliminated.add(drop1!);
    const drop2 = pickHintElimination(q, eliminated);
    expect(drop2).not.toBeNull();
    expect(drop2).not.toBe(q.answerIdx);
    expect(drop2).not.toBe(drop1);
  });
});

describe('Stack Run stages & endless generator', () => {
  it('places every pipe exit, gate, checkpoint, and flagpole over solid ground', () => {
    const onGround = (x: number, segs: Array<{ x: number; w: number }>): boolean =>
      segs.some((s) => x >= s.x && x <= s.x + s.w);

    for (const st of STACK_STAGES) {
      expect(onGround(st.pipe.x, st.ground)).toBe(true);
      expect(onGround(st.pipe.exitX, st.ground)).toBe(true);
      expect(onGround(st.flagX, st.ground)).toBe(true);
      for (const cp of st.checkpoints) expect(onGround(cp, st.ground)).toBe(true);
      for (const g of st.gates) expect(onGround(g.x, st.ground)).toBe(true);
      // Ensure no coin overlaps any 16x16 ?-block
      for (const c of st.coins) {
        for (const b of st.blocks) {
          const overlaps = c.x > b.x - 4 && c.x < b.x + 20 && c.y > b.y - 4 && c.y < b.y + 20;
          expect(overlaps, `Coin (${c.x},${c.y}) overlaps block (${b.x},${b.y}) in ${st.id}`).toBe(false);
        }
      }
      expect(st.gates.length).toBeGreaterThanOrEqual(3);
      expect(st.gates[st.gates.length - 1]!.bossHp).toBeGreaterThanOrEqual(2);
    }
  });

  it('generates deterministic endless waves with scaling targets', () => {
    const a1 = generateEndlessStackStage('daily-sr', 1);
    const a2 = generateEndlessStackStage('daily-sr', 1);
    const w3 = generateEndlessStackStage('daily-sr', 3);
    expect(a1.worldWidth).toBe(a2.worldWidth);
    expect(a1.gates.length).toBe(a2.gates.length);
    expect(w3.targetScore).toBeGreaterThan(a1.targetScore);
    expect(w3.isEndless).toBe(true);
  });

  it('persists stage unlocks and endless bests safely via save.ts', () => {
    const store = new Map<string, string>();
    const prev = (globalThis as { localStorage?: Storage }).localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, v); },
        removeItem: (k: string) => { store.delete(k); },
        clear: () => { store.clear(); },
      },
    });
    try {
      const saved = saveStackRunStageResult({
        stageId: 'sr-1',
        unlockNextId: 'sr-2',
        stars: 3,
        score: 1850,
        timeSec: 52,
      });
      expect(saved.unlockedStages).toContain('sr-2');
      expect(saved.stageStars['sr-1']).toBe(3);
      expect(loadStackRunProgress().stageBestScores['sr-1']).toBe(1850);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: prev });
    }
  });
});
