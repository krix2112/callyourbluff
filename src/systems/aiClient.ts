import fallbackEvents from '../data/fallbackEvents.json';
import type { GameStats } from '../state/gameState';

export type ApiSource = 'ai' | 'mock' | 'error';

export interface ActionResult {
  story: string;
  progress: number;
  energy: number;
  morale: number;
  bugs: number;
  source: ApiSource;
}

export interface CrisisChoice {
  label: string;
  hint: string;
  deltas?: Omit<ActionResult, 'story' | 'source'>;
}

export interface CrisisEvent {
  id: string;
  title: string;
  text: string;
  choices: [CrisisChoice, CrisisChoice, CrisisChoice];
  source: ApiSource;
}

const REQUEST_TIMEOUT_MS = 6000;
type FallbackEvent = { id: string; title: string; text: string; choices: Array<{ text: string; deltas: Omit<ActionResult, 'story' | 'source'> }> };
const fallbackPool = fallbackEvents as FallbackEvent[];

export async function generateEvent(state: GameStats, history: unknown[]): Promise<CrisisEvent> {
  let source: ApiSource = 'error';
  try {
    const response = await post({ mode: 'event', state, history });
    source = response.source;
    const event = validateEvent(response.payload);
    if (event && source !== 'error') {
      console.log(`[AI] source=${source}`);
      return attachFallbackDeltas(event, history, source);
    }
  } catch { /* Use the bundled event pool when the API is unavailable. */ }
  source = 'error';
  console.log(`[AI] source=${source}`);
  return { ...chooseFallback(history), source };
}

export async function judgeAction(
  state: GameStats,
  history: unknown[],
  event: CrisisEvent,
  action: string,
  choiceIndex?: number,
): Promise<ActionResult> {
  let source: ApiSource = 'error';
  try {
    const response = await post({ mode: 'judge', state, history, action: { eventTitle: event.title, eventText: event.text, action } });
    source = response.source;
    const result = validateResult(response.payload);
    if (result && source !== 'error') {
      console.log(`[AI] source=${source}`);
      return { ...result, source };
    }
  } catch { /* Keep the local choice deltas available offline. */ }

  source = 'error';
  console.log(`[AI] source=${source}`);
  const choice = choiceIndex === undefined ? undefined : event.choices[choiceIndex];
  if (choice?.deltas) return { story: `You chose "${choice.label}." The team makes it work, with the usual amount of panic.`, ...choice.deltas, source };
  return {
    story: 'Your improvised move earns a tiny win, a tiny mess, and a suspicious number of open tabs.',
    progress: randomSmallDelta(), energy: randomSmallDelta(), morale: randomSmallDelta(), bugs: Math.random() < 0.5 ? 0 : 1, source,
  };
}

async function post(body: unknown): Promise<{ payload: Record<string, unknown>; source: ApiSource }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch('/api/judge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Judge endpoint returned ${response.status}`);
    const payload = await response.json() as Record<string, unknown>;
    const source: ApiSource = payload.source === 'ai' || payload.source === 'mock' ? payload.source : 'error';
    return { payload, source };
  } finally {
    window.clearTimeout(timer);
  }
}

function validateEvent(value: unknown): Omit<CrisisEvent, 'id' | 'source'> | undefined {
  if (!isRecord(value) || value.error === true || !Array.isArray(value.choices) || value.choices.length !== 3 || typeof value.title !== 'string' || typeof value.text !== 'string') return undefined;
  const choices = value.choices.map((choice) => {
    if (!isRecord(choice) || typeof choice.label !== 'string' || typeof choice.hint !== 'string') return undefined;
    return { label: choice.label, hint: choice.hint };
  });
  if (choices.some((choice) => !choice)) return undefined;
  return { title: value.title, text: value.text, choices: choices as [CrisisChoice, CrisisChoice, CrisisChoice] };
}

function validateResult(value: unknown): Omit<ActionResult, 'source'> | undefined {
  if (!isRecord(value) || value.error === true || typeof value.story !== 'string') return undefined;
  const stats = ['progress', 'energy', 'morale', 'bugs'] as const;
  if (stats.some((key) => typeof value[key] !== 'number' || !Number.isFinite(value[key]))) return undefined;
  return {
    story: value.story,
    progress: clampDelta(value.progress as number), energy: clampDelta(value.energy as number),
    morale: clampDelta(value.morale as number), bugs: clampDelta(value.bugs as number),
  };
}

function attachFallbackDeltas(event: Omit<CrisisEvent, 'id' | 'source'>, history: unknown[], source: ApiSource): CrisisEvent {
  const fallback = chooseFallback(history);
  return {
    ...event,
    source,
    id: `ai-${event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}`,
    choices: event.choices.map((choice, index) => ({ ...choice, deltas: fallback.choices[index]!.deltas })) as CrisisEvent['choices'],
  };
}

function chooseFallback(history: unknown[]): CrisisEvent {
  const titles = new Set(history.flatMap((item) => isRecord(item) && typeof item.eventTitle === 'string' ? [item.eventTitle] : []));
  const available = fallbackPool.filter((event) => !titles.has(event.title));
  const event = (available.length ? available : fallbackPool)[Math.floor(Math.random() * (available.length || fallbackPool.length))]!;
  return {
    id: event.id,
    title: event.title,
    text: event.text,
    source: 'error',
    choices: event.choices.map((choice) => ({ label: choice.text, hint: 'A very hackathon-shaped decision.', deltas: choice.deltas })) as CrisisEvent['choices'],
  };
}

function randomSmallDelta(): number {
  return Math.floor(Math.random() * 5) - 2;
}

function clampDelta(value: number): number {
  return Math.max(-15, Math.min(15, Math.round(value)));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
