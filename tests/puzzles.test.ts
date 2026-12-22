import { describe, expect, it } from 'vitest';
import { PROBLEM_POOL } from '../src/content/problems';
import { DEBUG_SNIPPETS } from '../src/content/debugSnippets';
import { ALGO_PUZZLES } from '../src/content/algoPuzzles';
import { ML_CONFIGS } from '../src/content/mlConfigs';
import { API_BOARDS } from '../src/content/apiBoards';
import { DESIGN_LAYOUTS } from '../src/content/designLayouts';
import { CREW_ACHIEVEMENTS, CREW_ROSTER, JUDGES } from '../src/content/roster';
import { evaluateAlgoFill, evaluateAlgoParsons, evaluateDebugAnswer, evaluateDesignSnap, evaluateMlAttempt, isDeployUnlocked } from '../src/minigames/evaluators';

describe('Content pools completeness', () => {
  it('meets all required minimum pool sizes', () => {
    expect(PROBLEM_POOL.length).toBeGreaterThanOrEqual(15);
    expect(DEBUG_SNIPPETS.length).toBeGreaterThanOrEqual(30);
    expect(ALGO_PUZZLES.length).toBeGreaterThanOrEqual(20);
    expect(ML_CONFIGS.length).toBeGreaterThanOrEqual(12);
    expect(API_BOARDS.length).toBeGreaterThanOrEqual(10);
    expect(DESIGN_LAYOUTS.length).toBeGreaterThanOrEqual(10);
    expect(CREW_ACHIEVEMENTS.length).toBe(15);
    expect(CREW_ROSTER.length).toBeGreaterThanOrEqual(4);
    expect(JUDGES.length).toBe(3);
  });

  it('has valid debug line indices and options', () => {
    for (const s of DEBUG_SNIPPETS) {
      expect(s.bugLineIndex).toBeGreaterThanOrEqual(0);
      expect(s.bugLineIndex).toBeLessThan(s.lines.length);
      expect(s.options).toHaveLength(3);
      expect(s.explanation.length).toBeGreaterThan(10);
    }
  });
});

describe('Deterministic puzzle evaluators', () => {
  it('evaluates Debug Hunt line and fix accurately', () => {
    const snip = DEBUG_SNIPPETS[0]!;
    expect(evaluateDebugAnswer(snip, snip.bugLineIndex, snip.correctOptionIndex).fixCorrect).toBe(true);
    expect(evaluateDebugAnswer(snip, snip.bugLineIndex, 1).lineCorrect).toBe(true);
    expect(evaluateDebugAnswer(snip, snip.bugLineIndex, 1).fixCorrect).toBe(false);
    expect(evaluateDebugAnswer(snip, 0, snip.correctOptionIndex).fixCorrect).toBe(false);
  });

  it('evaluates Algorithm Arena fill & Parsons verdicts deterministically', () => {
    const fillPuzzle = ALGO_PUZZLES.find((p) => p.mode === 'fill')!;
    const acIdx = fillPuzzle.options!.findIndex((o) => o.verdict === 'AC');
    const badIdx = fillPuzzle.options!.findIndex((o) => o.verdict !== 'AC');
    expect(evaluateAlgoFill(fillPuzzle, acIdx).verdict).toBe('AC');
    expect(evaluateAlgoFill(fillPuzzle, badIdx).results.some((r) => r.status !== 'OK')).toBe(true);

    const parsons = ALGO_PUZZLES.find((p) => p.mode === 'parsons')!;
    expect(evaluateAlgoParsons(parsons, parsons.parsonsLines!).verdict).toBe('AC');
    const broken = [...parsons.parsonsLines!].reverse();
    expect(evaluateAlgoParsons(parsons, broken).verdict).toBe('WA');
  });

  it('evaluates ML Tuning sweet spot, overfit, and underfit', () => {
    const cfg = ML_CONFIGS[0]!;
    const hit = evaluateMlAttempt(cfg, { lr: cfg.sweetLr, depth: cfg.sweetDepth, dropout: cfg.sweetDropout, epochs: cfg.sweetEpochs });
    expect(hit.hitTarget).toBe(true);
    expect(hit.diagnosis).toBe('good');

    const over = evaluateMlAttempt(cfg, { lr: cfg.sweetLr, depth: 12, dropout: 0, epochs: 60 });
    expect(over.diagnosis).toBe('overfit');

    const under = evaluateMlAttempt(cfg, { lr: cfg.sweetLr, depth: 1, dropout: 65, epochs: 5 });
    expect(under.diagnosis).toBe('underfit');
  });

  it('evaluates Design snap tolerances and Deploy unlock gate', () => {
    const layout = DESIGN_LAYOUTS[0]!;
    const perfectMap = Object.fromEntries(layout.blocks.map((b) => [b.id, { x: b.targetX, y: b.targetY }]));
    expect(evaluateDesignSnap(layout, perfectMap).accuracy).toBe(1);
    expect(isDeployUnlocked(0.5, 0).unlocked).toBe(false);
    expect(isDeployUnlocked(0.8, 4).unlocked).toBe(false);
    expect(isDeployUnlocked(0.6, 3).unlocked).toBe(true);
  });
});
