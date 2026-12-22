import type { GameModeId } from '../data/balance';

export interface GameSettings {
  volume: number; // 0..1
  musicEnabled: boolean;
  muted: boolean;
  crtScanlines: boolean;
  visionRadius: boolean;
  reducedMotion: boolean;
  colorblindPalette: boolean;
}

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
} as const;

export const DEFAULT_SETTINGS: GameSettings = {
  volume: 0.7,
  musicEnabled: true,
  muted: false,
  crtScanlines: false,
  visionRadius: true,
  reducedMotion: false,
  colorblindPalette: false,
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
