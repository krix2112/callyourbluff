import { describe, expect, it } from 'vitest';
import { createSeededRng, formatClock } from '../src/systems/rng';
import { MistakeLog } from '../src/systems/MistakeLog';
import { computeRubric, computeStars, computeTaskScore, getRankForRubric, getStarThresholds, nextCombo } from '../src/systems/Scoring';
import { PALETTE } from '../src/config/palette';

describe('Seeded RNG determinism', () => {
  it('produces identical sequences for the same seed', () => {
    const a = createSeededRng('2026-12-22');
    const b = createSeededRng('2026-12-22');
    const seqA = Array.from({ length: 12 }, () => a.int(1, 100));
    const seqB = Array.from({ length: 12 }, () => b.int(1, 100));
    expect(seqA).toEqual(seqB);
  });

  it('produces different sequences for different seeds', () => {
    const a = createSeededRng('seed-alpha');
    const b = createSeededRng('seed-beta');
    const seqA = Array.from({ length: 8 }, () => a.next());
    const seqB = Array.from({ length: 8 }, () => b.next());
    expect(seqA).not.toEqual(seqB);
  });

  it('shuffles without losing elements and formats clocks', () => {
    const rng = createSeededRng(42);
    const items = ['a', 'b', 'c', 'd', 'e'];
    expect(rng.shuffle(items).sort()).toEqual(items);
    expect(formatClock(185)).toBe('3:05');
  });
});

describe('Palette constraint', () => {
  it('uses at most 32 colors', () => {
    expect(Object.keys(PALETTE).length).toBeLessThanOrEqual(32);
  });
});

describe('Scoring, combo, stars, and rubric', () => {
  it('calculates combo transitions cleanly', () => {
    expect(nextCombo(1, true, true)).toBe(2);
    expect(nextCombo(5, true, true)).toBe(5);
    expect(nextCombo(4, true, false)).toBe(1);
    expect(nextCombo(4, false, false)).toBe(1);
  });

  it('rewards role match, judge nearby, speed, and combo; penalizes mistakes', () => {
    const clean = computeTaskScore({
      difficulty: 'medium', quality: 1, timeMs: 6000, mistakes: 0,
      roleMatch: true, judgeNearby: true, combo: 3,
    });
    const sloppy = computeTaskScore({
      difficulty: 'medium', quality: 0.6, timeMs: 28000, mistakes: 3,
      roleMatch: false, judgeNearby: false, combo: 1,
    });
    expect(clean.clean).toBe(true);
    expect(clean.roleBonus).toBeGreaterThan(0);
    expect(clean.judgeBonus).toBeGreaterThan(0);
    expect(clean.total).toBeGreaterThan(sloppy.total);
    expect(sloppy.clean).toBe(false);
    expect(sloppy.mistakePenalty).toBeGreaterThan(0);
  });

  it('computes star thresholds accurately', () => {
    expect(getStarThresholds(800)).toEqual({ one: 800, two: 1000, three: 1200 });
    expect(computeStars(799, 800)).toBe(0);
    expect(computeStars(800, 800)).toBe(1);
    expect(computeStars(1000, 800)).toBe(2);
    expect(computeStars(1200, 800)).toBe(3);
  });

  it('computes 40/30/20/10 rubric within bounds and secret ending', () => {
    const perfect = computeRubric({
      teamPoints: 1300, targetPoints: 800, tasksCompleted: 8, tasksTotal: 8,
      deploySucceeded: true, unfixedBugs: 0, mlQualityAvg: 1, pitchScore: 95,
      judgeVerdictPoints: 60, mistakesCount: 0, slackerCaught: true,
    });
    expect(perfect.doesItWork).toBeLessThanOrEqual(40);
    expect(perfect.aiCraft).toBeLessThanOrEqual(30);
    expect(perfect.scopeSpeed).toBeLessThanOrEqual(20);
    expect(perfect.demoClarity).toBeLessThanOrEqual(10);
    expect(perfect.total).toBeGreaterThanOrEqual(92);
    expect(getRankForRubric(perfect, 3, 0, true).secret).toBe(true);
  });
});

describe('MistakeLog', () => {
  it('records, filters, and summarizes mistakes deterministically', () => {
    const log = new MistakeLog();
    log.record('wrong_fix', 'Bug Hunt #1', 42, 'Missed await on fetch');
    log.record('deploy_fail', 'Deploy', 120, 'Bad arrow sequence');
    log.record('wrong_fix', 'Bug Hunt #2', 140, 'Off-by-one loop');
    expect(log.count()).toBe(3);
    expect(log.countByType('wrong_fix')).toBe(2);
    expect(log.getLatest(2)).toHaveLength(2);
    expect(log.summarizeForJudge(1)[0]).toContain('Off-by-one');
    log.reset();
    expect(log.count()).toBe(0);
  });
});
