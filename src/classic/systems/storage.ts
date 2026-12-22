export interface HighScoreEntry {
  name: string;
  score: number;
  rank: string;
  modifier: string;
  date: string;
}

const KEYS = {
  highScores: 'hackathon-panic-sim-high-scores',
  achievements: 'hackathon-panic-sim-achievements',
  muted: 'hackathon-panic-sim-muted',
  playerName: 'hackathon-panic-sim-player-name',
  crt: 'hackathon-panic-sim-crt',
} as const;

export function loadHighScores(): HighScoreEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.highScores);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e): e is HighScoreEntry =>
        typeof e === 'object' && e !== null
        && typeof (e as HighScoreEntry).name === 'string'
        && typeof (e as HighScoreEntry).score === 'number'
        && Number.isFinite((e as HighScoreEntry).score))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  } catch {
    return [];
  }
}

export function saveHighScore(entry: HighScoreEntry): HighScoreEntry[] {
  const list = [...loadHighScores(), entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  try {
    localStorage.setItem(KEYS.highScores, JSON.stringify(list));
  } catch { /* Ignore storage quota / privacy mode errors. */ }
  return list;
}

export function loadUnlockedAchievements(): Set<string> {
  try {
    const raw = localStorage.getItem(KEYS.achievements);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is string => typeof id === 'string'));
  } catch {
    return new Set();
  }
}

export function saveUnlockedAchievement(id: string): boolean {
  const set = loadUnlockedAchievements();
  if (set.has(id)) return false;
  set.add(id);
  try {
    localStorage.setItem(KEYS.achievements, JSON.stringify([...set]));
  } catch { /* Ignore storage errors. */ }
  return true;
}

export function loadMuted(): boolean {
  try { return localStorage.getItem(KEYS.muted) === 'yes'; }
  catch { return false; }
}

export function saveMuted(muted: boolean): void {
  try { localStorage.setItem(KEYS.muted, muted ? 'yes' : 'no'); }
  catch { /* Ignore storage errors. */ }
}

export function loadPlayerName(): string {
  try {
    return (localStorage.getItem(KEYS.playerName) ?? '')
      .replace(/[^A-Za-z0-9 _-]/g, '')
      .slice(0, 12)
      .trim();
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): void {
  try { localStorage.setItem(KEYS.playerName, name); }
  catch { /* Ignore storage errors. */ }
}

export function loadCrtEnabled(): boolean {
  try { return localStorage.getItem(KEYS.crt) === 'yes'; }
  catch { return false; }
}

export function saveCrtEnabled(enabled: boolean): void {
  try { localStorage.setItem(KEYS.crt, enabled ? 'yes' : 'no'); }
  catch { /* Ignore storage errors. */ }
}
