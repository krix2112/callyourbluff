import { describe, expect, it } from 'vitest';
import { CAMPAIGN_LEVELS, CAMPAIGN_WORLDS, DIFFICULTY_TIERS, getScaledLevelGoal } from '../src/content/levels';
import { PERKS_POOL, computePerkMultipliers } from '../src/content/perks';
import { DEBUG_SNIPPETS } from '../src/content/debugSnippets';
import { ALGO_PUZZLES } from '../src/content/algoPuzzles';
import { BIGO_ITEMS, CIRCUIT_PUZZLES, MERGE_CONFLICTS, REGEX_DUELS, SECURITY_CASES, SQL_PUZZLES, UNITTEST_CASES } from '../src/content/codingChallenges';
import { findRewindTarget, pushRewindSnapshot, stepLowGravity } from '../src/systems/CampaignSystems';
import { migrateCampaign, xpToPlayerLevel } from '../src/systems/save';

describe('Campaign levels & monotonic difficulty scaling', () => {
  it('defines 5 worlds x 4 levels (20 total) with valid unlock chain', () => {
    expect(CAMPAIGN_WORLDS).toHaveLength(5);
    expect(CAMPAIGN_LEVELS).toHaveLength(20);
    const ids = new Set(CAMPAIGN_LEVELS.map((l) => l.id));
    for (const lvl of CAMPAIGN_LEVELS) {
      expect(lvl.targetPoints).toBeGreaterThan(0);
      expect(lvl.timeLimitSec).toBeGreaterThanOrEqual(120);
      expect(lvl.starThresholds.one).toBe(lvl.targetPoints);
      expect(lvl.starThresholds.two).toBeGreaterThan(lvl.starThresholds.one);
      expect(lvl.starThresholds.three).toBeGreaterThan(lvl.starThresholds.two);
      if (lvl.unlockReq) expect(ids.has(lvl.unlockReq)).toBe(true);
    }
    expect(CAMPAIGN_LEVELS[0]!.unlockReq).toBeNull();
  });

  it('scales difficulty tiers monotonically', () => {
    for (let i = 1; i < DIFFICULTY_TIERS.length; i++) {
      const prev = DIFFICULTY_TIERS[i - 1]!;
      const cur = DIFFICULTY_TIERS[i]!;
      expect(cur.rank).toBe(prev.rank + 1);
      expect(cur.targetMult).toBeGreaterThan(prev.targetMult);
      expect(cur.timeMult).toBeLessThanOrEqual(prev.timeMult);
      expect(cur.mistakeMult).toBeGreaterThan(prev.mistakeMult);
      expect(cur.judgeStrictness).toBeGreaterThan(prev.judgeStrictness);
    }
    const lvl = CAMPAIGN_LEVELS[0]!;
    expect(getScaledLevelGoal(lvl, 'cto').target).toBeGreaterThan(getScaledLevelGoal(lvl, 'intern').target);
  });
});

describe('Perks, expanded pools & systems', () => {
  it('contains >=24 perks and composes multipliers cleanly', () => {
    expect(PERKS_POOL.length).toBeGreaterThanOrEqual(24);
    expect(PERKS_POOL.some((p) => p.rarity === 'cursed' && Boolean(p.downside))).toBe(true);
    const mults = computePerkMultipliers([
      PERKS_POOL.find((p) => p.id === '10x-eng')!,
      PERKS_POOL.find((p) => p.id === 'git-wizard')!,
    ]);
    expect(mults.pointsMult).toBeCloseTo(1.8, 2);
    expect(mults.extraRewinds).toBe(1);
  });

  it('meets Tier 4 expanded minigame & pool minimums', () => {
    expect(DEBUG_SNIPPETS.length).toBeGreaterThanOrEqual(60);
    expect(ALGO_PUZZLES.length).toBeGreaterThanOrEqual(40);
    expect(REGEX_DUELS.length).toBeGreaterThanOrEqual(15);
    expect(SQL_PUZZLES.length).toBeGreaterThanOrEqual(15);
    expect(MERGE_CONFLICTS.length).toBeGreaterThanOrEqual(15);
    expect(BIGO_ITEMS.length).toBeGreaterThanOrEqual(15);
    expect(SECURITY_CASES.length).toBeGreaterThanOrEqual(15);
    expect(UNITTEST_CASES.length).toBeGreaterThanOrEqual(15);
    expect(CIRCUIT_PUZZLES.length).toBeGreaterThanOrEqual(15);
  });

  it('handles Git Rewind snapshots deterministically and low-gravity momentum', () => {
    const buf: Array<{ elapsedSec: number; points: number; combo: number; playerX: number; playerY: number; morale: number }> = [];
    for (let t = 0; t <= 30; t += 2) {
      pushRewindSnapshot(buf, { elapsedSec: t, points: t * 10, combo: 1, playerX: t, playerY: 10, morale: 100 });
    }
    const target = findRewindTarget(buf, 28, 15)!;
    expect(target.elapsedSec).toBeLessThanOrEqual(14);
    expect(target.points).toBe(target.elapsedSec * 10);

    const mv = stepLowGravity(0, 0, 1, 0, 0.25);
    expect(mv.vx).toBeGreaterThan(0);
    const coast = stepLowGravity(mv.vx, 0, 0, 0, 0.25);
    expect(coast.vx).toBeGreaterThan(0);
    expect(coast.vx).toBeLessThan(mv.vx);
  });

  it('safely migrates corrupted or legacy campaign saves', () => {
    const migrated = migrateCampaign({ unlockedLevels: ['2-1'], totalXp: 320, coins: -50 });
    expect(migrated.unlockedLevels).toContain('1-1');
    expect(migrated.unlockedLevels).toContain('2-1');
    expect(migrated.coins).toBe(0);
    expect(migrated.playerLevel).toBe(xpToPlayerLevel(320));
  });
});
