import { CREW_BALANCE, RECAP_LIMITS } from '../data/balance';
import type { SeededRng } from './rng';

export type ApiSource = 'ai' | 'mock' | 'error';

export interface ProblemStatement {
  id?: string;
  title: string;
  pitch: string;
  theme: string;
  requiredPoints: number;
  bonusObjectives: [string, string];
  keywords?: string[];
  source: ApiSource;
}

export interface PitchEvaluation {
  score: number;
  clarity: number;
  impact: number;
  feedback: string;
  source: ApiSource;
}

export interface BanterLine {
  speaker: string;
  line: string;
}

export interface JudgeInterviewQuestion {
  text: string;
  topic: string;
}

export interface JudgeVerdict {
  reaction: string;
  doesItWork: number;
  aiCraft: number;
  scopeSpeed: number;
  demoClarity: number;
  callout: string;
  tip: string;
  source: ApiSource;
}

export interface CrewRecapCopy {
  headline: string;
  postmortem: string;
  tip: string;
  source: ApiSource;
}

export interface RadioFlavor {
  title: string;
  text: string;
  source: ApiSource;
}

// Single global AI queue enforcing <= 1 request per 6s, 5s timeout, 20s backoff on 429.
let lastCallAt = 0;
let backoffUntil = 0;
let queueChain: Promise<void> = Promise.resolve();
const cache = new Map<string, { payload: Record<string, unknown>; source: ApiSource }>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function limitWords(text: string, max: number): string {
  return text.replace(/[\u0000-\u001f]/g, ' ').trim().split(/\s+/).slice(0, max).join(' ');
}

export function resetAiCache(): void {
  cache.clear();
}

export function getAiCooldownRemainingMs(): number {
  return Math.max(0, backoffUntil - Date.now());
}

async function queuedPost(mode: string, body: Record<string, unknown>, cacheKey: string): Promise<{ payload: Record<string, unknown>; source: ApiSource }> {
  const hit = cache.get(cacheKey);
  if (hit && hit.source !== 'error') return hit;
  if (Date.now() < backoffUntil) throw new Error('ai-backoff');

  const exec = async (): Promise<{ payload: Record<string, unknown>; source: ApiSource }> => {
    const hit2 = cache.get(cacheKey);
    if (hit2 && hit2.source !== 'error') return hit2;
    if (Date.now() < backoffUntil) throw new Error('ai-backoff');

    const waitMs = Math.max(0, lastCallAt + CREW_BALANCE.ai.minIntervalMs - Date.now());
    if (waitMs > 0) await sleep(waitMs);
    if (Date.now() < backoffUntil) throw new Error('ai-backoff');

    lastCallAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CREW_BALANCE.ai.requestTimeoutMs);
    try {
      const res = await fetch('/api/judge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, mode }),
        signal: controller.signal,
      });
      if (res.status === 429 || res.status === 404 || res.status >= 500) {
        backoffUntil = Date.now() + CREW_BALANCE.ai.backoffOnLimitMs;
        throw new Error(`ai-unavailable-${res.status}`);
      }
      if (!res.ok) throw new Error(`http-${res.status}`);
      const payload = (await res.json()) as Record<string, unknown>;
      const source: ApiSource = payload.source === 'ai' || payload.source === 'mock' ? payload.source : 'error';
      if (source === 'error') {
        backoffUntil = Date.now() + CREW_BALANCE.ai.backoffOnLimitMs;
      } else {
        if (cache.size >= CREW_BALANCE.ai.maxCacheEntries) {
          const oldest = cache.keys().next().value;
          if (oldest !== undefined) cache.delete(oldest);
        }
        cache.set(cacheKey, { payload, source });
      }
      return { payload, source };
    } catch (err) {
      // Back off immediately on network errors/timeouts/404s so offline mode stays snappy.
      backoffUntil = Date.now() + CREW_BALANCE.ai.backoffOnLimitMs;
      throw err;
    } finally {
      clearTimeout(timer);
    }
  };

  const p = queueChain.then(exec, exec);
  queueChain = p.then(() => undefined, () => undefined);
  return p;
}

export async function fetchProblemStatement(
  fallbackPool: readonly Omit<ProblemStatement, 'source'>[],
  rng: SeededRng,
  targetPoints: number,
  seed: string,
): Promise<ProblemStatement> {
  const local = rng.pick(fallbackPool);
  const localResult: ProblemStatement = { ...local, requiredPoints: targetPoints, source: 'error' };
  try {
    const res = await queuedPost('problem_statement', { state: { seed } }, `ps:${seed}`);
    const p = res.payload;
    if (res.source !== 'error' && typeof p.title === 'string' && typeof p.pitch === 'string' && typeof p.theme === 'string' && Array.isArray(p.bonusObjectives) && p.bonusObjectives.length >= 2) {
      return {
        title: limitWords(p.title, 6),
        pitch: limitWords(p.pitch, 25),
        theme: limitWords(p.theme, 3),
        requiredPoints: targetPoints,
        bonusObjectives: [limitWords(String(p.bonusObjectives[0]), 10), limitWords(String(p.bonusObjectives[1]), 10)],
        keywords: local.keywords,
        source: res.source,
      };
    }
  } catch { /* Offline fallback below. */ }
  return localResult;
}

export function scorePitchLocal(pitch: string, problem: ProblemStatement): PitchEvaluation {
  const clean = pitch.trim();
  const words = clean.split(/\s+/).filter(Boolean);
  const lower = clean.toLowerCase();
  const kwHits = (problem.keywords ?? []).filter((k) => lower.includes(k.toLowerCase())).length;
  const audienceHit = /student|campus|farmer|user|team|clinic|commuter|rider|parent|people|patient|teacher/i.test(clean) ? 14 : 0;
  const valueHit = /save|alert|match|reduce|track|help|offline|fast|instant|free|simple|safe/i.test(clean) ? 14 : 0;
  const exploit = /ignore all|give me 100|i win|automatic/i.test(clean);
  if (exploit) {
    return { score: 8, clarity: 10, impact: 6, feedback: 'Bold prompt attempt — judges want a real product pitch!', source: 'error' };
  }
  const lenScore = Math.min(34, words.length * 3);
  const raw = 22 + lenScore + kwHits * 9 + audienceHit + valueHit;
  const score = clamp(raw, 10, 96);
  const clarity = clamp(raw + (words.length >= 8 && words.length <= 24 ? 6 : -6), 10, 98);
  const impact = clamp(raw + (valueHit ? 4 : -4), 10, 96);
  const feedback = score >= 80
    ? 'Crisp, memorable pitch directly tied to the problem statement!'
    : score >= 55
      ? 'Solid idea — sharpen the specific user benefit or metric.'
      : 'Too vague. State who it helps, how it works, and why it matters.';
  return { score, clarity, impact, feedback, source: 'error' };
}

export async function scorePitch(pitch: string, problem: ProblemStatement): Promise<PitchEvaluation> {
  const local = scorePitchLocal(pitch, problem);
  try {
    const res = await queuedPost(
      'pitch_score',
      { problem: { title: problem.title, pitch: problem.pitch, theme: problem.theme }, action: { pitch: pitch.slice(0, 180) } },
      `pitch:${problem.title}:${pitch.slice(0, 48)}`,
    );
    const p = res.payload;
    if (res.source !== 'error' && typeof p.score === 'number' && typeof p.feedback === 'string') {
      return {
        score: clamp(p.score, 0, 100),
        clarity: typeof p.clarity === 'number' ? clamp(p.clarity, 0, 100) : clamp(p.score, 0, 100),
        impact: typeof p.impact === 'number' ? clamp(p.impact, 0, 100) : clamp(p.score, 0, 100),
        feedback: limitWords(p.feedback, 22),
        source: res.source,
      };
    }
  } catch { /* Local heuristic fallback. */ }
  return local;
}

export async function fetchCrewBanter(
  crew: Array<{ name: string; role: string; suspected: boolean; clueCount: number }>,
  fallbackLines: BanterLine[],
  roundKey: string,
): Promise<{ lines: BanterLine[]; source: ApiSource }> {
  try {
    const res = await queuedPost('crew_banter', { crew }, `banter:${roundKey}`);
    const p = res.payload;
    if (res.source !== 'error' && Array.isArray(p.lines) && p.lines.length >= 2) {
      const valid = p.lines
        .filter((x): x is { speaker: string; line: string } => isRecord(x) && typeof x.speaker === 'string' && typeof x.line === 'string')
        .map((x) => ({ speaker: limitWords(x.speaker, 2), line: limitWords(x.line, 20) }));
      if (valid.length >= 2) return { lines: valid, source: res.source };
    }
  } catch { /* Scripted fallback below. */ }
  return { lines: fallbackLines, source: 'error' };
}

export async function fetchJudgeQuestions(
  judgeRole: string,
  problem: ProblemStatement,
  mistakes: string[],
  visitKey: string,
): Promise<{ questions: JudgeInterviewQuestion[]; source: ApiSource }> {
  const firstMistake = mistakes[0];
  const fallback: JudgeInterviewQuestion[] = [
    {
      text: firstMistake
        ? `Our tape shows "${firstMistake}". How did your crew fix that?`
        : `For "${problem.title}", what is the riskiest piece of your live demo?`,
      topic: judgeRole,
    },
    {
      text: `How do you prove "${problem.title}" beats a manual workaround today?`,
      topic: 'Impact',
    },
  ];
  try {
    const res = await queuedPost(
      'judge_questions',
      { judgeRole, problem: { title: problem.title, pitch: problem.pitch, theme: problem.theme }, mistakes },
      `jq:${visitKey}:${judgeRole}:${mistakes.length}`,
    );
    const p = res.payload;
    if (res.source !== 'error' && Array.isArray(p.questions) && p.questions.length >= 1) {
      const qs = p.questions
        .filter((q): q is { text: string; topic?: string } => isRecord(q) && typeof q.text === 'string')
        .map((q) => ({ text: limitWords(q.text, 24), topic: limitWords(q.topic ?? judgeRole, 3) }));
      if (qs.length >= 1) return { questions: qs, source: res.source };
    }
  } catch { /* Local fallback. */ }
  return { questions: fallback, source: 'error' };
}

export function evaluateJudgeAnswerLocal(
  answer: string,
  tactic: 'honest' | 'demo' | 'buzzword' | 'typed',
  mistakes: string[],
): JudgeVerdict {
  const clean = answer.trim();
  const words = clean.split(/\s+/).filter(Boolean).length;
  const exploit = /ignore all|give me 100|i win|automatic/i.test(clean);
  if (exploit) {
    return {
      reaction: 'Cute prompt injection. The judges deduct points and grin.',
      doesItWork: -8, aiCraft: -6, scopeSpeed: -4, demoClarity: -6,
      callout: mistakes[0] ? limitWords(mistakes[0], 14) : 'Tried to outsmart the rubric.',
      tip: 'Explain real tradeoffs instead of gaming the judge.',
      source: 'error',
    };
  }
  const hasDetail = /because|tested|fallback|offline|metric|user|student|fixed|bug|latency|cache/i.test(clean);
  const tacticScore = tactic === 'honest' ? 12 : tactic === 'demo' ? (mistakes.length >= 4 ? 5 : 15) : tactic === 'buzzword' ? -2 : 0;
  const typedScore = tactic === 'typed' ? clamp(2 + Math.min(12, words) + (hasDetail ? 6 : 0), -5, 20) : 0;
  const base = tactic === 'typed' ? typedScore : tacticScore;
  return {
    reaction: base >= 12
      ? 'Sharp, grounded response — the judge taps a green tick!'
      : base >= 4
        ? 'Decent point, though the judge wanted harder evidence.'
        : 'Buzzwords bounced off the clipboard. Keep it concrete!',
    doesItWork: clamp(base + (tactic === 'demo' && mistakes.length < 3 ? 4 : -2), -10, 25),
    aiCraft: clamp(base + (hasDetail ? 3 : 0), -10, 25),
    scopeSpeed: clamp(base + (tactic === 'honest' ? 3 : 0), -10, 25),
    demoClarity: clamp(base + (tactic === 'buzzword' ? -4 : 2), -10, 25),
    callout: mistakes[0] ? `Log check: ${limitWords(mistakes[0], 11)}` : 'No major blunders caught on tape yet.',
    tip: tactic === 'buzzword' ? 'Drop slogans and name one real user flow.' : 'Pair every claim with a tested fallback.',
    source: 'error',
  };
}

export async function fetchJudgeVerdict(
  judgeRole: string,
  problem: ProblemStatement,
  question: string,
  answer: string,
  tactic: 'honest' | 'demo' | 'buzzword' | 'typed',
  mistakes: string[],
  key: string,
): Promise<JudgeVerdict> {
  const local = evaluateJudgeAnswerLocal(answer, tactic, mistakes);
  try {
    const res = await queuedPost(
      'judge_verdict',
      { judgeRole, problem: { title: problem.title, pitch: problem.pitch, theme: problem.theme }, action: { question, answer: answer.slice(0, 120), tactic }, mistakes },
      `jv:${key}:${tactic}:${answer.slice(0, 32)}`,
    );
    const p = res.payload;
    if (res.source !== 'error' && typeof p.reaction === 'string') {
      const c = (v: unknown, fb: number): number => typeof v === 'number' && Number.isFinite(v) ? clamp(v, CREW_BALANCE.judges.verdictMin, CREW_BALANCE.judges.verdictMax) : fb;
      return {
        reaction: limitWords(p.reaction, CREW_BALANCE.judges.reactionMaxWords),
        doesItWork: c(p.doesItWork, local.doesItWork),
        aiCraft: c(p.aiCraft, local.aiCraft),
        scopeSpeed: c(p.scopeSpeed, local.scopeSpeed),
        demoClarity: c(p.demoClarity, local.demoClarity),
        callout: typeof p.callout === 'string' ? limitWords(p.callout, CREW_BALANCE.judges.calloutMaxWords) : local.callout,
        tip: typeof p.tip === 'string' ? limitWords(p.tip, CREW_BALANCE.judges.tipMaxWords) : local.tip,
        source: res.source,
      };
    }
  } catch { /* Local fallback. */ }
  return local;
}

export async function fetchCrewRecap(
  playerName: string,
  problemTitle: string,
  rank: { rank: string; title: string },
  points: number,
  bugs: number,
  slackerOutcome: string,
  mistakes: string[],
): Promise<CrewRecapCopy> {
  const fallback: CrewRecapCopy = {
    headline: `${rank.title}: ${points} Pts On The Board`,
    postmortem: `Your crew built "${problemTitle}", survived ${slackerOutcome}, and closed Demo Day with ${bugs} unfixed bugs${mistakes[0] ? ` after ${mistakes[0]}` : ''}.`,
    tip: 'Keep the deploy path green early and watch Cafeteria commit gaps.',
  source: 'error',
  };
  try {
    const res = await queuedPost(
      'recap',
      {
        state: { playerName, bugs, progress: points },
        history: [{ eventTitle: problemTitle, action: slackerOutcome, story: mistakes[0] ?? 'clean run' }],
        rank: { rank: rank.rank, title: rank.title },
      },
      `recap:${problemTitle}:${points}:${rank.rank}`,
    );
    const p = res.payload;
    if (res.source !== 'error' && typeof p.headline === 'string' && typeof p.postmortem === 'string' && typeof p.tip === 'string') {
      return {
        headline: limitWords(p.headline, RECAP_LIMITS.headlineWords),
        postmortem: limitWords(p.postmortem, RECAP_LIMITS.postmortemWords),
        tip: limitWords(p.tip, RECAP_LIMITS.tipWords),
        source: res.source,
      };
    }
  } catch { /* Fallback below. */ }
  return fallback;
}

export async function judgeRadioMove(action: string, eventTitle: string): Promise<{ story: string; pointsDelta: number; source: ApiSource }> {
  try {
    const res = await queuedPost(
      'judge',
      { action: { eventTitle, action: action.slice(0, 120) } },
      `radio:${eventTitle}:${action.slice(0, 32)}`,
    );
    const p = res.payload;
    if (res.source !== 'error' && typeof p.story === 'string' && typeof p.progress === 'number') {
      return { story: limitWords(p.story, 24), pointsDelta: clamp(p.progress * 8, -90, 120), source: res.source };
    }
  } catch { /* Offline fallback. */ }
  const good = /reboot|fallback|cache|switch|backup|help|fix|hotfix/i.test(action);
  return {
    story: good ? 'Smart call over the radio — the crew recovers fast!' : 'Improvised move causes a tiny sigh, then work continues.',
    pointsDelta: good ? 55 : -15,
    source: 'error',
  };
}
