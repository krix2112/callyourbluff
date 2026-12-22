/** Tunable station effects, timing, and player movement values. */
export const DEBUG = true;

export const BALANCE = {
  playerSpeed: 72,
  actionDurationMs: 1500,
  coffeeCooldownMs: 5000,
  eventIntervalMs: 30_000,
  roundDurationMs: 240_000,
  clockStartMinutes: 11 * 60 + 45,
  clockEndMinutes: 17 * 60 + 45,
  collapseDurationMs: 4000,
  collapseMoraleLoss: 10,
  collapseEnergyReset: 15,
  desk: { progress: 8, energy: -10, bugChance: 0.4, lowEnergyThreshold: 25, lowEnergyBugChance: 0.5, lowEnergyBugCount: 2 },
  coffee: { energy: 20, jittersChance: 0.2, jittersMorale: -5, jittersBugs: 1 },
  teammate: { morale: 10, energy: -3 },
  whiteboard: { progress: 10, morale: -3, maxCuts: 3, features: ['auth', 'UI polish', 'leaderboard', 'sound', 'extra level'] },
  terminal: { progress: 15, maxBugs: 3, failureEnergy: -15, failureBugs: 1 },
} as const;
