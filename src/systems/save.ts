import type { GameModeId } from '../data/balance';

export interface GameSettings {
  volume: number; // 0..1
  musicEnabled: boolean;
  muted: boolean;
  crtScanlines: boolean;
  visionRadius: boolean;
  reducedMotion: boolean;
  colorblindPalette: boolean;
  uiScale: number; // 0.9 | 1 | 1.15
  keybinds: { interact: string; standup: string; assist: string; rewind: string; map: string; notes: string };
}

export interface GearLoadout {
  keyboard: string | null;
  headset: string | null;
  chair: string | null;
}

export interface GhostSample {
  t: number;
  x: number;
  y: number;
}

export interface CampaignProgress {
  version: number;
  unlockedLevels: string[];
  levelStars: Record<string, number>;
  levelBestScores: Record<string, number>;
  totalXp: number;
  playerLevel: number; // 1..30
  coins: number;
  ownedUpgrades: Record<string, number>;
  ownedCosmetics: string[];
  equippedGear: GearLoadout;
  ghostRuns: Record<string, GhostSample[]>;
}

const DEFAULT_KEYBINDS = { interact: 'E', standup: 'R', assist: 'F', rewind: 'Z', map: 'M', notes: 'N' };

export interface LeaderboardEntry {
  name: string;
  mode: GameModeId;
  points: number;
  target: number;
  stars: number;
  rubricTotal: number;
  rank: string;
  role: string;
  seed: string;
  date: string;
}

export interface RunHistoryEntry {
  date: string;
  mode: GameModeId;
  problemTitle: string;
  role: string;
  points: number;
  stars: number;
  rubricTotal: number;
  rank: string;
  slackerCaught: boolean | null;
  mistakesCount: number;
}

const KEYS = {
  settings: 'code-crew-settings-v1',
  playerName: 'code-crew-player-name-v1',
  achievements: 'code-crew-achievements-v1',
  history: 'code-crew-history-v1',
  tutorialDone: 'code-crew-tutorial-done-v1',
  leaderboardPrefix: 'code-crew-lb-v1-',
  campaign: 'code-crew-campaign-v1',
  stackRun: 'code-crew-stackrun-v1',
} as const;

export interface StackRunProgress {
  unlockedStages: string[];
  stageStars: Record<string, number>;
  stageBestScores: Record<string, number>;
  stageBestTimesSec: Record<string, number>;
  endlessBestScore: number;
  endlessBestWave: number;
}

const DEFAULT_STACK_RUN: StackRunProgress = {
  unlockedStages: ['sr-1'],
  stageStars: {},
  stageBestScores: {},
  stageBestTimesSec: {},
  endlessBestScore: 0,
  endlessBestWave: 0,
};

export const DEFAULT_SETTINGS: GameSettings = {
  volume: 0.7,
  musicEnabled: true,
  muted: false,
  crtScanlines: false,
  visionRadius: true,
  reducedMotion: false,
  colorblindPalette: false,
  uiScale: 1,
  keybinds: { ...DEFAULT_KEYBINDS },
};

export const DEFAULT_CAMPAIGN: CampaignProgress = {
  version: 1,
  unlockedLevels: ['1-1'],
  levelStars: {},
  levelBestScores: {},
  totalXp: 0,
  playerLevel: 1,
  coins: 120,
  ownedUpgrades: {},
  ownedCosmetics: [],
  equippedGear: { keyboard: null, headset: null, chair: null },
  ghostRuns: {},
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* Safe fallback when storage is unavailable or full. */ }
}

export function loadSettings(): GameSettings {
  const saved = readJson<Partial<GameSettings>>(KEYS.settings, {});
  return {
    volume: typeof saved.volume === 'number' && Number.isFinite(saved.volume) ? Math.max(0, Math.min(1, saved.volume)) : DEFAULT_SETTINGS.volume,
    musicEnabled: typeof saved.musicEnabled === 'boolean' ? saved.musicEnabled : DEFAULT_SETTINGS.musicEnabled,
    muted: typeof saved.muted === 'boolean' ? saved.muted : DEFAULT_SETTINGS.muted,
    crtScanlines: typeof saved.crtScanlines === 'boolean' ? saved.crtScanlines : DEFAULT_SETTINGS.crtScanlines,
    visionRadius: typeof saved.visionRadius === 'boolean' ? saved.visionRadius : DEFAULT_SETTINGS.visionRadius,
    reducedMotion: typeof saved.reducedMotion === 'boolean' ? saved.reducedMotion : DEFAULT_SETTINGS.reducedMotion,
    colorblindPalette: typeof saved.colorblindPalette === 'boolean' ? saved.colorblindPalette : DEFAULT_SETTINGS.colorblindPalette,
    uiScale: typeof saved.uiScale === 'number' && saved.uiScale >= 0.85 && saved.uiScale <= 1.25 ? saved.uiScale : 1,
    keybinds: saved.keybinds && typeof saved.keybinds === 'object' ? { ...DEFAULT_KEYBINDS, ...saved.keybinds } : { ...DEFAULT_KEYBINDS },
  };
}

export function saveSettings(partial: Partial<GameSettings>): GameSettings {
  const next = { ...loadSettings(), ...partial };
  writeJson(KEYS.settings, next);
  return next;
}

export function sanitizeName(value: string): string {
  return value.replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 12).trim() || 'CODER';
}

export function loadPlayerName(): string {
  try {
    const raw = localStorage.getItem(KEYS.playerName) ?? '';
    return raw ? sanitizeName(raw) : '';
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): string {
  const safe = sanitizeName(name);
  try { localStorage.setItem(KEYS.playerName, safe); }
  catch { /* ignore */ }
  return safe;
}

export function loadLeaderboard(mode: GameModeId): LeaderboardEntry[] {
  const rows = readJson<unknown[]>(KEYS.leaderboardPrefix + mode, []);
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r): r is LeaderboardEntry =>
      typeof r === 'object' && r !== null
      && typeof (r as LeaderboardEntry).name === 'string'
      && typeof (r as LeaderboardEntry).points === 'number'
      && Number.isFinite((r as LeaderboardEntry).points))
    .sort((a, b) => b.rubricTotal - a.rubricTotal || b.points - a.points)
    .slice(0, 10);
}

export function saveLeaderboardEntry(entry: LeaderboardEntry): LeaderboardEntry[] {
  const list = [...loadLeaderboard(entry.mode), entry]
    .sort((a, b) => b.rubricTotal - a.rubricTotal || b.points - a.points)
    .slice(0, 10);
  writeJson(KEYS.leaderboardPrefix + entry.mode, list);
  return list;
}

export function loadAchievements(): Set<string> {
  const arr = readJson<unknown[]>(KEYS.achievements, []);
  if (!Array.isArray(arr)) return new Set();
  return new Set(arr.filter((v): v is string => typeof v === 'string'));
}

export function unlockAchievement(id: string): boolean {
  const set = loadAchievements();
  if (set.has(id)) return false;
  set.add(id);
  writeJson(KEYS.achievements, [...set]);
  return true;
}

export function loadRunHistory(): RunHistoryEntry[] {
  const arr = readJson<unknown[]>(KEYS.history, []);
  if (!Array.isArray(arr)) return [];
  return arr.filter((e): e is RunHistoryEntry => typeof e === 'object' && e !== null && typeof (e as RunHistoryEntry).problemTitle === 'string').slice(0, 20);
}

export function appendRunHistory(entry: RunHistoryEntry): RunHistoryEntry[] {
  const list = [entry, ...loadRunHistory()].slice(0, 20);
  writeJson(KEYS.history, list);
  return list;
}

export function isTutorialDone(): boolean {
  try { return localStorage.getItem(KEYS.tutorialDone) === 'yes'; }
  catch { return false; }
}

export function markTutorialDone(): void {
  try { localStorage.setItem(KEYS.tutorialDone, 'yes'); }
  catch { /* ignore */ }
}

/** XP curve for Player Level 1..30. */
export function xpToPlayerLevel(totalXp: number): number {
  const raw = Math.floor(Math.sqrt(Math.max(0, totalXp) / 80)) + 1;
  return Math.max(1, Math.min(30, raw));
}

export function migrateCampaign(raw: unknown): CampaignProgress {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Partial<CampaignProgress>) : {};
  const unlocked = Array.isArray(obj.unlockedLevels)
    ? Array.from(new Set(['1-1', ...obj.unlockedLevels.filter((x): x is string => typeof x === 'string')]))
    : ['1-1'];
  const totalXp = typeof obj.totalXp === 'number' && Number.isFinite(obj.totalXp) ? Math.max(0, Math.round(obj.totalXp)) : 0;
  return {
    version: 1,
    unlockedLevels: unlocked,
    levelStars: obj.levelStars && typeof obj.levelStars === 'object' ? { ...obj.levelStars } : {},
    levelBestScores: obj.levelBestScores && typeof obj.levelBestScores === 'object' ? { ...obj.levelBestScores } : {},
    totalXp,
    playerLevel: xpToPlayerLevel(totalXp),
    coins: typeof obj.coins === 'number' && Number.isFinite(obj.coins) ? Math.max(0, Math.round(obj.coins)) : DEFAULT_CAMPAIGN.coins,
    ownedUpgrades: obj.ownedUpgrades && typeof obj.ownedUpgrades === 'object' ? { ...obj.ownedUpgrades } : {},
    ownedCosmetics: Array.isArray(obj.ownedCosmetics) ? obj.ownedCosmetics.filter((x): x is string => typeof x === 'string') : [],
    equippedGear: obj.equippedGear && typeof obj.equippedGear === 'object'
      ? { keyboard: obj.equippedGear.keyboard ?? null, headset: obj.equippedGear.headset ?? null, chair: obj.equippedGear.chair ?? null }
      : { keyboard: null, headset: null, chair: null },
    ghostRuns: obj.ghostRuns && typeof obj.ghostRuns === 'object' ? { ...obj.ghostRuns } : {},
  };
}

export function loadCampaign(): CampaignProgress {
  return migrateCampaign(readJson<unknown>(KEYS.campaign, DEFAULT_CAMPAIGN));
}

export function saveCampaign(data: CampaignProgress): CampaignProgress {
  const clean = migrateCampaign(data);
  writeJson(KEYS.campaign, clean);
  return clean;
}

export function recordLevelCompletion(opts: {
  levelId: string;
  unlockNextId?: string;
  stars: number;
  points: number;
  coinsEarned: number;
  xpEarned: number;
  ghost?: GhostSample[];
}): { progress: CampaignProgress; leveledUp: boolean; unlockedNext: boolean } {
  const prev = loadCampaign();
  const prevLvl = prev.playerLevel;
  const unlockedNext = Boolean(opts.unlockNextId && !prev.unlockedLevels.includes(opts.unlockNextId));
  if (opts.unlockNextId && !prev.unlockedLevels.includes(opts.unlockNextId)) {
    prev.unlockedLevels.push(opts.unlockNextId);
  }
  prev.levelStars[opts.levelId] = Math.max(prev.levelStars[opts.levelId] ?? 0, opts.stars);
  if (opts.points > (prev.levelBestScores[opts.levelId] ?? -1)) {
    prev.levelBestScores[opts.levelId] = opts.points;
    if (opts.ghost && opts.ghost.length > 0) prev.ghostRuns[opts.levelId] = opts.ghost.slice(0, 120);
  }
  prev.coins += Math.max(0, Math.round(opts.coinsEarned));
  prev.totalXp += Math.max(0, Math.round(opts.xpEarned));
  prev.playerLevel = xpToPlayerLevel(prev.totalXp);
  const saved = saveCampaign(prev);
  return { progress: saved, leveledUp: saved.playerLevel > prevLvl, unlockedNext };
}

export function resetAllProgress(): CampaignProgress {
  const fresh = migrateCampaign(DEFAULT_CAMPAIGN);
  writeJson(KEYS.campaign, fresh);
  return fresh;
}

export function loadStackRunProgress(): StackRunProgress {
  const raw = readJson<Partial<StackRunProgress>>(KEYS.stackRun, DEFAULT_STACK_RUN);
  return {
    unlockedStages: Array.isArray(raw.unlockedStages)
      ? Array.from(new Set(['sr-1', ...raw.unlockedStages.filter((x): x is string => typeof x === 'string')]))
      : ['sr-1'],
    stageStars: raw.stageStars && typeof raw.stageStars === 'object' ? { ...raw.stageStars } : {},
    stageBestScores: raw.stageBestScores && typeof raw.stageBestScores === 'object' ? { ...raw.stageBestScores } : {},
    stageBestTimesSec: raw.stageBestTimesSec && typeof raw.stageBestTimesSec === 'object' ? { ...raw.stageBestTimesSec } : {},
    endlessBestScore: typeof raw.endlessBestScore === 'number' && Number.isFinite(raw.endlessBestScore) ? Math.max(0, Math.round(raw.endlessBestScore)) : 0,
    endlessBestWave: typeof raw.endlessBestWave === 'number' && Number.isFinite(raw.endlessBestWave) ? Math.max(0, Math.round(raw.endlessBestWave)) : 0,
  };
}

export function saveStackRunStageResult(opts: {
  stageId: string;
  unlockNextId?: string;
  stars: number;
  score: number;
  timeSec: number;
  isEndless?: boolean;
  wave?: number;
}): StackRunProgress {
  const prev = loadStackRunProgress();
  if (opts.unlockNextId && !prev.unlockedStages.includes(opts.unlockNextId)) {
    prev.unlockedStages.push(opts.unlockNextId);
  }
  if (opts.isEndless) {
    prev.endlessBestScore = Math.max(prev.endlessBestScore, Math.round(opts.score));
    prev.endlessBestWave = Math.max(prev.endlessBestWave, opts.wave ?? 1);
  } else {
    prev.stageStars[opts.stageId] = Math.max(prev.stageStars[opts.stageId] ?? 0, opts.stars);
    prev.stageBestScores[opts.stageId] = Math.max(prev.stageBestScores[opts.stageId] ?? 0, Math.round(opts.score));
    if (opts.timeSec > 0 && (prev.stageBestTimesSec[opts.stageId] === undefined || opts.timeSec < prev.stageBestTimesSec[opts.stageId]!)) {
      prev.stageBestTimesSec[opts.stageId] = Math.round(opts.timeSec);
    }
  }
  writeJson(KEYS.stackRun, prev);
  return prev;
}
