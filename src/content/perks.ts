export type PerkRarity = 'common' | 'rare' | 'epic' | 'cursed';

export interface PerkDef {
  id: string;
  name: string;
  rarity: PerkRarity;
  effect: string;
  downside?: string;
  pointsMult?: number;
  mistakeMult?: number;
  extraRewinds?: number;
  extraHint?: number;
  judgeBonus?: number;
  startingCombo?: number;
  blameShifter?: boolean;
  skipStep?: boolean;
  autoFlagBug?: boolean;
  speedBonus?: number;
  botSkillBonus?: number;
  noDrainSec?: number;
}

/** 26 roguelike perks across Common / Rare / Epic / Cursed rarities. */
export const PERKS_POOL: readonly PerkDef[] = [
  { id: 'rubber-duck', name: 'Rubber Duck Familiar', rarity: 'rare', effect: 'Auto-flags 1 buggy line per Debug task', autoFlagBug: true },
  { id: '10x-eng', name: '10x Engineer', rarity: 'cursed', effect: 'Task points x1.8', downside: 'Mistake penalties x1.6', pointsMult: 1.8, mistakeMult: 1.6 },
  { id: 'so-tab', name: 'Stack Overflow Tab', rarity: 'rare', effect: 'Skip 1 puzzle step once per run', skipStep: true },
  { id: 'cold-brew', name: 'Cold Brew IV', rarity: 'common', effect: 'No morale/energy drain for 30s', noDrainSec: 30 },
  { id: 'mentor-bless', name: "Mentor's Blessing", rarity: 'rare', effect: 'Judges start +15 friendlier', judgeBonus: 15 },
  { id: 'blame-shifter', name: 'Blame Shifter', rarity: 'cursed', effect: '1 failed task pinned on slacker', downside: '-10 morale on standup', blameShifter: true },
  { id: 'mechanical-keys', name: 'Linear Switches', rarity: 'common', effect: '+15% task points bonus', pointsMult: 1.15 },
  { id: 'git-wizard', name: 'Git Wizard', rarity: 'epic', effect: '+1 extra Git Rewind [Z] charge', extraRewinds: 1 },
  { id: 'combo-starter', name: 'Warmup Commit', rarity: 'common', effect: 'Start run with combo x2', startingCombo: 2 },
  { id: 'pair-boost', name: 'Pair Energy', rarity: 'common', effect: 'AI crewmates work +15% faster', botSkillBonus: 0.15 },
  { id: 'dark-roast', name: 'Triple Espresso', rarity: 'common', effect: '+18% walk speed across hall', speedBonus: 0.18 },
  { id: 'ci-cache', name: 'Cached CI Pipeline', rarity: 'rare', effect: 'Mistake penalties -35%', mistakeMult: 0.65 },
  { id: 'hint-pack', name: 'Cheatsheet Sticky', rarity: 'common', effect: '+2 free hints for this run', extraHint: 2 },
  { id: 'no-sleep', name: 'All-Nighter Pact', rarity: 'cursed', effect: '+55% points on hard tasks', downside: 'Start with +1 broken bug', pointsMult: 1.55, mistakeMult: 1.25 },
  { id: 'qa-shield', name: 'Strict Linter', rarity: 'rare', effect: 'Mistake penalties -45%', mistakeMult: 0.55 },
  { id: 'stage-charisma', name: 'Stage Charisma', rarity: 'epic', effect: 'Judge scores +25% bonus', judgeBonus: 22 },
  { id: 'pizza-coupon', name: 'Pizza Coupon', rarity: 'common', effect: 'Team morale starts maxed + calmer chaos' },
  { id: 'hotfix-hero', name: 'Hotfix Hero', rarity: 'rare', effect: '+25% speed bonus on clean tasks', pointsMult: 1.25 },
  { id: 'zero-trust', name: 'Zero-Trust Sleuth', rarity: 'rare', effect: 'Start with 1 free slacker board clue' },
  { id: 'overclocked-gpu', name: 'Overclocked GPU', rarity: 'epic', effect: 'ML target -6% + +20% points', pointsMult: 1.2 },
  { id: 'cursed-force-push', name: 'Force Push YOLO', rarity: 'cursed', effect: 'Start at combo x4!', downside: 'First mistake costs double', startingCombo: 4, mistakeMult: 1.5 },
  { id: 'lofi-beats', name: 'Lo-Fi Focus Tape', rarity: 'common', effect: 'Mistake penalties -20%', mistakeMult: 0.8 },
  { id: 'backup-router', name: 'Pocket Hotspot', rarity: 'rare', effect: 'Ignore first WiFi outage penalty' },
  { id: 'golden-rubric', name: 'Golden Rubric', rarity: 'epic', effect: 'Start Demo Day with +12 judge mood', judgeBonus: 12 },
  { id: 'minimal-scope', name: 'Ruthless Scoper', rarity: 'common', effect: '+10% bonus on every completed desk', pointsMult: 1.1 },
  { id: 'chaos-surfer', name: 'Chaos Surfer', rarity: 'cursed', effect: '+40% points during active chaos', downside: 'Chaos triggers 15% faster', pointsMult: 1.4 },
];

export interface ShopUpgrade {
  id: string;
  name: string;
  desc: string;
  baseCost: number;
  maxLevel: number;
}

export const SHOP_UPGRADES: readonly ShopUpgrade[] = [
  { id: 'hint-budget', name: 'Hint Budget+', desc: '+1 free hint per level', baseCost: 80, maxLevel: 4 },
  { id: 'typing-window', name: 'Typing Buffer', desc: '+15% speed par window', baseCost: 90, maxLevel: 3 },
  { id: 'extra-coffee', name: 'Espresso Flask', desc: '+8% hall move speed', baseCost: 100, maxLevel: 3 },
  { id: 'assist-range', name: 'Assist Range+', desc: '+20px F-assist radius', baseCost: 75, maxLevel: 3 },
  { id: 'start-combo', name: 'Start Combo', desc: 'Start runs at higher combo', baseCost: 140, maxLevel: 2 },
  { id: 'rewind-charge', name: 'Git Rewind+', desc: '+1 extra Z rewind per level', baseCost: 160, maxLevel: 2 },
];

export interface GearItem {
  id: string;
  slot: 'keyboard' | 'headset' | 'chair';
  name: string;
  cost: number;
  bonus: string;
  pointsMult?: number;
  mistakeMult?: number;
  speedBonus?: number;
}

export const GEAR_ITEMS: readonly GearItem[] = [
  { id: 'kb-tactile', slot: 'keyboard', name: 'Tactile 65%', cost: 110, bonus: '+8% task points', pointsMult: 1.08 },
  { id: 'kb-split', slot: 'keyboard', name: 'Split Ergo', cost: 220, bonus: '+15% task points', pointsMult: 1.15 },
  { id: 'hs-studio', slot: 'headset', name: 'Studio Cans', cost: 100, bonus: '-15% mistake penalty', mistakeMult: 0.85 },
  { id: 'hs-anc', slot: 'headset', name: 'ANC Pro', cost: 210, bonus: '-25% mistake penalty', mistakeMult: 0.75 },
  { id: 'ch-mesh', slot: 'chair', name: 'Mesh Task Chair', cost: 120, bonus: '+10% move speed', speedBonus: 0.1 },
  { id: 'ch-zero-g', slot: 'chair', name: 'Zero-G Recliner', cost: 260, bonus: '+18% move speed', speedBonus: 0.18 },
];

export interface CosmeticItem {
  id: string;
  kind: 'hat' | 'trail' | 'desk';
  name: string;
  cost: number;
}

export const COSMETICS: readonly CosmeticItem[] = [
  { id: 'hat-crown', kind: 'hat', name: 'Golden Crown', cost: 180 },
  { id: 'trail-rainbow', kind: 'trail', name: 'Rainbow Trail', cost: 140 },
  { id: 'trail-spark', kind: 'trail', name: 'Pixel Sparkles', cost: 120 },
  { id: 'desk-neon', kind: 'desk', name: 'Neon Desk Trim', cost: 160 },
];

export function computePerkMultipliers(perks: readonly PerkDef[]): {
  pointsMult: number;
  mistakeMult: number;
  extraRewinds: number;
  judgeBonus: number;
  startingCombo: number;
  speedBonus: number;
  botSkillBonus: number;
} {
  let pointsMult = 1;
  let mistakeMult = 1;
  let extraRewinds = 0;
  let judgeBonus = 0;
  let startingCombo = 1;
  let speedBonus = 0;
  let botSkillBonus = 0;
  for (const p of perks) {
    if (p.pointsMult) pointsMult *= p.pointsMult;
    if (p.mistakeMult) mistakeMult *= p.mistakeMult;
    if (p.extraRewinds) extraRewinds += p.extraRewinds;
    if (p.judgeBonus) judgeBonus += p.judgeBonus;
    if (p.startingCombo) startingCombo = Math.max(startingCombo, p.startingCombo);
    if (p.speedBonus) speedBonus += p.speedBonus;
    if (p.botSkillBonus) botSkillBonus += p.botSkillBonus;
  }
  return { pointsMult, mistakeMult, extraRewinds, judgeBonus, startingCombo, speedBonus, botSkillBonus };
}
