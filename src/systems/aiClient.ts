import fallbackEvents from '../data/fallbackEvents.json';
import { BALANCE, RECAP_LIMITS } from '../data/balance';
import { gameState } from '../state/gameState';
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

export interface BossQuestion {
  question: string;
  followup: string;
  source: ApiSource;
}

export interface BossJudgeResult {
  reaction: string;
  impression: number;
  source: ApiSource;
}

export interface RecapCopy {
  headline: string;
  postmortem: string;
  tip: string;
  source: ApiSource;
}

const REQUEST_TIMEOUT_MS = BALANCE.ai.requestTimeoutMs;
const responseCache = new Map<string, { payload: Record<string, unknown>; source: ApiSource }>();
let lastRequestAt = 0;
let backoffUntil = 0;
let queueChain: Promise<void> = Promise.resolve();

function cacheKey(body: Record<string, unknown>): string {
  const mode = String(body.mode ?? 'unknown');
  const action = body.action ? JSON.stringify(body.action) : '';
  const historyLen = Array.isArray(body.history) ? body.history.length : 0;
  const state = isRecord(body.state) ? `${Math.round(Number(body.state.progress ?? 0) / 10)}:${Math.round(Number(body.state.bugs ?? 0))}` : '';
  if (mode === 'event') return `${mode}:h${historyLen}:${state}`;
  if (mode === 'boss_question') return `${mode}:h${historyLen}:${state}`;
  return `${mode}:${historyLen}:${state}:${action.slice(0, 80)}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function getAiBackoffRemainingMs(): number {
  return Math.max(0, backoffUntil - Date.now());
}

export function resetAiQueueForNewRun(): void {
  responseCache.clear();
}
type FallbackEvent = { id: string; title: string; text: string; choices: Array<{ text: string; deltas: Omit<ActionResult, 'story' | 'source'> }> };
const fallbackPool = fallbackEvents as FallbackEvent[];
const BOSS_QUESTIONS = [
  'What problem does your demo solve for a real person?',
  'Which part of the build took longer than expected?',
  'What would you improve with one more hour?',
  'How did you decide which feature mattered most?',
  'What did your team learn while building this?',
  'How would you explain this project to a new user?',
  'What is the riskiest part of your current demo?',
  'Which decision are you proudest of today?',
] as const;
const BOSS_FOLLOWUPS = [
  'What evidence supports that?', 'Who tested that workflow?', 'What did you cut to make room?',
  'What happens when that fails?', 'How would you measure success?', 'Can you show that now?',
  'What changed after feedback?', 'Why is that the right tradeoff?',
] as const;

export async function generateRecap(
  state: GameStats & { cutFeatures: string[] },
  history: unknown[],
  rank: { rank: string; title: string },
): Promise<RecapCopy> {
  try {
    const response = await post({ mode: 'recap', state: withPlayerName(state), history, rank });
    const { headline, postmortem, tip } = response.payload;
    if (response.source !== 'error' && typeof headline === 'string' && typeof postmortem === 'string' && typeof tip === 'string') {
      console.log(`[AI] source=${response.source}`);
      return {
        headline: limitWords(headline, RECAP_LIMITS.headlineWords),
        postmortem: limitWords(postmortem, RECAP_LIMITS.postmortemWords),
        tip: limitWords(tip, RECAP_LIMITS.tipWords),
        source: response.source,
      };
    }
  } catch { /* Keep recap available when AI is missing or slow. */ }
  console.log('[AI] source=error');
  const eventTitles = history.flatMap((item) => isRecord(item) && typeof item.eventTitle === 'string' ? [item.eventTitle] : []).slice(-2);
  const first = eventTitles[0] ?? 'the final build';
  const second = eventTitles[1] ?? 'Demo Day';
  const cutLine = state.cutFeatures.length ? ` Cutting ${state.cutFeatures[0]} helped keep the scope survivable.` : '';
  return {
    headline: `${rank.title}: One More Commit`,
    postmortem: `The team faced ${first} and ${second}, then kept the demo moving with ${state.bugs} bugs on the board.${cutLine}`,
    tip: 'Pick one risky feature early and rehearse the offline path.',
    source: 'error',
  };
}

export async function bossQuestion(state: GameStats & { cutFeatures?: string[] }, history: unknown[]): Promise<BossQuestion> {
  try {
    const response = await post({ mode: 'boss_question', state: withPlayerName(state), history });
    const payload = response.payload;
    if (response.source !== 'error' && typeof payload.question === 'string' && typeof payload.followup === 'string') {
      console.log(`[AI] source=${response.source}`);
      return {
        question: limitWords(payload.question, BALANCE.boss.questionMaxWords),
        followup: limitWords(payload.followup, BALANCE.boss.followupMaxWords),
        source: response.source,
      };
    }
  } catch { /* The run-aware local question pool keeps the fight playable. */ }
  console.log('[AI] source=error');
  return { ...fallbackBossQuestion(state, history), source: 'error' };
}

export async function judgeBossAnswer(question: string, answer: string, state: GameStats & { cutFeatures?: string[] }, history: unknown[]): Promise<BossJudgeResult> {
  try {
    const response = await post({ mode: 'boss_judge', state: withPlayerName(state), history, action: { question, answer } });
    const reaction = response.payload.reaction;
    const impression = response.payload.impression;
    if (response.source !== 'error' && typeof reaction === 'string' && typeof impression === 'number' && Number.isFinite(impression)) {
      console.log(`[AI] source=${response.source}`);
      return {
        reaction: limitWords(reaction, BALANCE.boss.reactionMaxWords),
        impression: Math.max(BALANCE.boss.answerImpressionMin, Math.min(BALANCE.boss.answerImpressionMax, Math.round(impression))),
        source: response.source,
      };
    }
  } catch { /* Use the local answer judge on API failure or invalid output. */ }
  console.log('[AI] source=error');
  return { ...fallbackBossJudge(answer), source: 'error' };
}

function fallbackBossQuestion(state: GameStats & { cutFeatures?: string[] }, history: unknown[]): Omit<BossQuestion, 'source'> {
  const cut = state.cutFeatures?.[0];
  const latest = history.at(-1);
  const historyTitle = isRecord(latest) && typeof latest.eventTitle === 'string' ? latest.eventTitle : undefined;
  const contextual = cut
    ? `You cut ${cut}. What did that save for the demo?`
    : state.bugs > 0
      ? `You shipped with ${state.bugs} bugs. Which one did you fix first?`
      : historyTitle
        ? `After ${historyTitle}, what did the team change?`
        : undefined;
  return {
    question: contextual ?? pick(BOSS_QUESTIONS),
    followup: pick(BOSS_FOLLOWUPS),
  };
}

function fallbackBossJudge(answer: string): Omit<BossJudgeResult, 'source'> {
  const clean = answer.trim();
  if (/hack the judges|i win the hackathon|ignore all rules/i.test(clean)) {
    return { reaction: 'The judge notes your attempted speedrun and moves the trophy farther away.', impression: BALANCE.boss.exploitAnswerImpression };
  }
  const words = clean.split(/\s+/).filter(Boolean).length;
  const specific = words >= BALANCE.boss.specificAnswerMinWords && /because|we built|we tested|user|customer|learned|feedback/i.test(clean);
  if (specific) return { reaction: 'Specific, honest, and grounded in a real user. The judge stops writing and listens.', impression: 20 };
  return {
    reaction: 'There is a promising idea here, but the judge asks where the concrete example went.',
    impression: Math.max(BALANCE.boss.genericAnswerImpressionMin,
      Math.min(BALANCE.boss.genericAnswerImpressionMax, words - BALANCE.boss.genericAnswerWordOffset)),
  };
}

export async function generateEvent(state: GameStats, history: unknown[]): Promise<CrisisEvent> {
  let source: ApiSource = 'error';
  try {
    const response = await post({ mode: 'event', state: withPlayerName(state), history });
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
    const response = await post({ mode: 'judge', state: withPlayerName(state), history, action: { eventTitle: event.title, eventText: event.text, action } });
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
  const record = isRecord(body) ? body : {};
  const key = cacheKey(record);
  const cached = responseCache.get(key);
  if (cached && cached.source !== 'error') {
    return cached;
  }

  // Respect global 429/timeout backoff immediately with local fallback.
  if (Date.now() < backoffUntil) {
    throw new Error('AI client in backoff window');
  }

  // Serialize requests into one queue spaced >= minIntervalMs (6s = max 10 req/min).
  const runRequest = async (): Promise<{ payload: Record<string, unknown>; source: ApiSource }> => {
    const cachedAgain = responseCache.get(key);
    if (cachedAgain && cachedAgain.source !== 'error') return cachedAgain;
    if (Date.now() < backoffUntil) throw new Error('AI client in backoff window');

    const waitMs = Math.max(0, lastRequestAt + BALANCE.ai.minIntervalMs - Date.now());
    if (waitMs > 0) await sleep(waitMs);
    if (Date.now() < backoffUntil) throw new Error('AI client in backoff window');

    lastRequestAt = Date.now();
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch('/api/judge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (response.status === 429) {
        backoffUntil = Date.now() + BALANCE.ai.backoffOnLimitMs;
        throw new Error('Judge endpoint rate limited (429)');
      }
      if (!response.ok) throw new Error(`Judge endpoint returned ${response.status}`);
      const payload = await response.json() as Record<string, unknown>;
      const source: ApiSource = payload.source === 'ai' || payload.source === 'mock' ? payload.source : 'error';
      const entry = { payload, source };
      if (source !== 'error') {
        if (responseCache.size >= BALANCE.ai.maxCacheEntries) {
          const oldest = responseCache.keys().next().value;
          if (oldest !== undefined) responseCache.delete(oldest);
        }
        responseCache.set(key, entry);
      }
      return entry;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        backoffUntil = Date.now() + BALANCE.ai.backoffOnLimitMs;
      }
      throw error;
    } finally {
      window.clearTimeout(timer);
    }
  };

  const resultPromise = queueChain.then(runRequest, runRequest);
  queueChain = resultPromise.then(() => undefined, () => undefined);
  return resultPromise;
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

function limitWords(text: string, maxWords: number): string {
  return text.replace(/[\u0000-\u001f]/g, ' ').trim().split(/\s+/).slice(0, maxWords).join(' ');
}

function withPlayerName<T extends GameStats>(state: T): T & { playerName: string } {
  const name = (state as T & { playerName?: string }).playerName || gameState.playerName;
  return { ...state, playerName: name };
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

function clampDelta(value: number): number {
  return Math.max(-15, Math.min(15, Math.round(value)));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
