import { BIGO_ITEMS, REGEX_DUELS, SECURITY_CASES, SQL_PUZZLES, UNITTEST_CASES } from './codingChallenges';
import { DEBUG_SNIPPETS } from './debugSnippets';
import { createSeededRng } from '../systems/rng';
import type { TaskDifficulty } from '../systems/Scoring';

export type StackPowerUpType = 'espresso' | 'star' | 'magnet' | 'hint' | 'boots' | 'heart';
export type StackEnemyKind = 'bug' | 'leak' | 'drone';
export type StackThemeId = 'campus' | 'cloud' | 'orbital';

export interface StackTestCase {
  input: string;
  expected: string;
}

export interface StackQuestion {
  id: string;
  category: 'OUTPUT' | 'BUG FIX' | 'REGEX' | 'SQL' | 'BIG-O' | 'SECURITY' | 'TEST CASE';
  title: string;
  prompt: string;
  code?: string;
  testCases: readonly StackTestCase[];
  options: readonly [string, string, string];
  answerIdx: 0 | 1 | 2;
  wrongActuals: readonly [string, string, string];
  hint: string;
  explanation: string;
  difficulty: TaskDifficulty;
}

export interface StackTestResult {
  input: string;
  expected: string;
  actual: string;
  pass: boolean;
  status: 'PASS' | 'FAIL' | 'TLE';
}

export interface StackGroundSeg {
  x: number;
  w: number;
}

export interface StackPlatform {
  x: number;
  y: number;
  w: number;
  kind?: 'brick' | 'moving' | 'spring' | 'cloud';
  moveDx?: number;
  moveDy?: number;
  speed?: number;
}

export interface StackBlock {
  x: number;
  y: number;
  reward: StackPowerUpType | 'coins';
}

export interface StackGate {
  id: string;
  x: number;
  y: number; // bottom on ground/platform
  h: number;
  bossHp?: number; // >1 means multi-question Boss Firewall!
  difficulty: TaskDifficulty;
  label: string;
}

export interface StackEnemy {
  kind: StackEnemyKind;
  x: number;
  y: number;
  minX: number;
  maxX: number;
  speed: number;
}

export interface StackCoin {
  x: number;
  y: number;
  isHint?: boolean;
}

export interface StackPipe {
  x: number;
  y: number; // top of ground where pipe rests
  exitX: number;
  vaultLabel: string;
}

export interface StackStageDef {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  theme: StackThemeId;
  worldWidth: number;
  groundY: number;
  gravity: number;
  jumpVel: number;
  moveSpeed: number;
  timeLimitSec: number;
  targetScore: number;
  startHints: number;
  isEndless?: boolean;
  ground: StackGroundSeg[];
  platforms: StackPlatform[];
  blocks: StackBlock[];
  gates: StackGate[];
  enemies: StackEnemy[];
  coins: StackCoin[];
  checkpoints: number[];
  pipe: StackPipe;
  flagX: number;
}

const OUTPUT_GATES: StackQuestion[] = [
  {
    id: 'out-1', category: 'OUTPUT', title: 'JS Type Coercion',
    prompt: 'What does this function return?',
    code: 'function f(a, b) {\n  return Number(a) + b;\n}',
    testCases: [{ input: 'f("2", 3)', expected: '5' }, { input: 'f("10", 5)', expected: '15' }, { input: 'f("0", 7)', expected: '7' }],
    options: ['5, 15, 7', '"23", "105", "07"', 'NaN, NaN, NaN'],
    answerIdx: 0,
    wrongActuals: ['ok', 'string concat "23"', 'NaN'],
    hint: 'Number("2") converts the string to a numeric 2 before adding b.',
    explanation: 'Explicit Number(a) prevents JavaScript string concatenation.',
    difficulty: 'easy',
  },
  {
    id: 'out-2', category: 'OUTPUT', title: 'Slice Bounds',
    prompt: 'Which result matches nums.slice(1, 3)?',
    code: 'const sub = (arr) => arr.slice(1, 3);',
    testCases: [{ input: 'sub([10,20,30,40])', expected: '[20, 30]' }, { input: 'sub([1,2,3,4,5])', expected: '[2, 3]' }, { input: 'sub(["a","b","c"])', expected: '["b", "c"]' }],
    options: ['[20, 30] — end index exclusive', '[20, 30, 40] — end inclusive', '[10, 20, 30] — starts at 0'],
    answerIdx: 0,
    wrongActuals: ['ok', '[20, 30, 40]', '[10, 20, 30]'],
    hint: 'Array.slice(start, end) includes start and stops BEFORE end.',
    explanation: 'slice(1, 3) returns indices 1 and 2 only without mutating the original array.',
    difficulty: 'easy',
  },
  {
    id: 'out-3', category: 'OUTPUT', title: 'Filter Truthy',
    prompt: 'What remains after filtering evens?',
    code: 'const ev = (a) => a.filter(n => n % 2 === 0);',
    testCases: [{ input: 'ev([1,2,3,4])', expected: '[2, 4]' }, { input: 'ev([0,5,6])', expected: '[0, 6]' }, { input: 'ev([7,9])', expected: '[]' }],
    options: ['[2, 4], [0, 6], []', '[1, 3], [5], [7, 9]', '[2, 4], [6], [7]'],
    answerIdx: 0,
    wrongActuals: ['ok', '[1, 3]', '[2, 4], [6] (dropped 0)'],
    hint: '0 % 2 === 0 is true, so zero IS even.',
    explanation: 'Strict === 0 preserves 0 in the output array while dropping odd numbers.',
    difficulty: 'easy',
  },
  {
    id: 'out-4', category: 'OUTPUT', title: 'Nullish Coalescing',
    prompt: 'Pick the return values using ??',
    code: 'const port = (p) => p ?? 3000;',
    testCases: [{ input: 'port(0)', expected: '0' }, { input: 'port(null)', expected: '3000' }, { input: 'port(undefined)', expected: '3000' }],
    options: ['0, 3000, 3000', '3000, 3000, 3000', '0, null, 3000'],
    answerIdx: 0,
    wrongActuals: ['ok', '3000 on port(0)', 'null'],
    hint: 'Unlike ||, ?? only falls back on null or undefined — NOT 0 or "".',
    explanation: 'Nullish coalescing treats 0 as a valid value.',
    difficulty: 'medium',
  },
  {
    id: 'out-5', category: 'OUTPUT', title: 'Set Dedupe',
    prompt: 'What is [...new Set(arr)].length?',
    code: 'const u = (a) => [...new Set(a)].length;',
    testCases: [{ input: 'u([1,1,2,3])', expected: '3' }, { input: 'u(["a","a"])', expected: '1' }, { input: 'u([])', expected: '0' }],
    options: ['3, 1, 0', '4, 2, 0', '2, 0, 1'],
    answerIdx: 0,
    wrongActuals: ['ok', '4 (duplicates kept)', '2'],
    hint: 'A Set stores only unique values.',
    explanation: 'Converting to Set and back removes duplicate entries in O(n) average time.',
    difficulty: 'easy',
  },
  {
    id: 'out-6', category: 'OUTPUT', title: 'Stack LIFO',
    prompt: 'What does pop order return?',
    code: 's.push(1); s.push(2); s.push(3);\nreturn [s.pop(), s.pop()];',
    testCases: [{ input: 'push 1,2,3 -> pop x2', expected: '[3, 2]' }, { input: 'push 5,9 -> pop x1', expected: '[9]' }, { input: 'empty -> pop', expected: 'undefined' }],
    options: ['[3, 2] (LIFO)', '[1, 2] (FIFO)', '[2, 3]'],
    answerIdx: 0,
    wrongActuals: ['ok', '[1, 2] (wrong end)', '[2, 3]'],
    hint: 'Last In, First Out — the most recently pushed value pops first.',
    explanation: 'Stacks pop from the top, yielding 3 then 2.',
    difficulty: 'easy',
  },
  {
    id: 'out-7', category: 'OUTPUT', title: 'Reduce Sum',
    prompt: 'What does reduce return with init 10?',
    code: 'const go = (a) => a.reduce((s, x) => s + x, 10);',
    testCases: [{ input: 'go([1, 2, 3])', expected: '16' }, { input: 'go([])', expected: '10' }, { input: 'go([-5, 5])', expected: '10' }],
    options: ['16, 10, 10', '6, 0, 0', '16, undefined, 10'],
    answerIdx: 0,
    wrongActuals: ['ok', '6 (ignored init 10)', 'undefined'],
    hint: 'The second argument to reduce is the starting accumulator (10).',
    explanation: 'With initial value 10, even an empty array safely returns 10.',
    difficulty: 'medium',
  },
  {
    id: 'out-8', category: 'OUTPUT', title: 'Closure Counter',
    prompt: 'Two calls to the returned counter produce?',
    code: 'function mk(){ let n=0; return ()=>++n; }\nconst c = mk(); return [c(), c()];',
    testCases: [{ input: 'c(), c()', expected: '[1, 2]' }, { input: 'c() again', expected: '3' }, { input: 'mk()()', expected: '1' }],
    options: ['[1, 2] — prefix ++ increments first', '[0, 1] — postfix behavior', '[1, 1] — n resets each call'],
    answerIdx: 0,
    wrongActuals: ['ok', '[0, 1]', '[1, 1]'],
    hint: 'Closure keeps n alive between calls, and ++n returns the NEW value.',
    explanation: 'Each counter instance closes over its own persistent n variable.',
    difficulty: 'medium',
  },
  {
    id: 'out-9', category: 'OUTPUT', title: 'Short-Circuit AND',
    prompt: 'What does guard(user) evaluate to?',
    code: 'const guard = (u) => Boolean(u && u.ok);',
    testCases: [{ input: 'guard(null)', expected: 'false' }, { input: 'guard({ ok: true })', expected: 'true' }, { input: 'guard({ ok: false })', expected: 'false' }],
    options: ['false, true, false', 'TypeError on null', 'null, true, false'],
    answerIdx: 0,
    wrongActuals: ['ok', 'TypeError', 'null instead of boolean'],
    hint: '&& stops immediately when u is null, and Boolean() casts to true/false.',
    explanation: 'Short-circuit evaluation prevents dereferencing null properties.',
    difficulty: 'medium',
  },
  {
    id: 'out-10', category: 'OUTPUT', title: 'Bitwise Parity',
    prompt: 'What does (n & 1) === 1 check?',
    code: 'const odd = (n) => (n & 1) === 1;',
    testCases: [{ input: 'odd(7)', expected: 'true' }, { input: 'odd(12)', expected: 'false' }, { input: 'odd(-3)', expected: 'true' }],
    options: ['true, false, true (odd check)', 'false, true, false (even)', 'power of two'],
    answerIdx: 0,
    wrongActuals: ['ok', 'inverted parity', 'false on -3'],
    hint: 'The lowest binary bit (bit 0) is 1 for every odd integer.',
    explanation: 'Unlike n % 2 === 1 (which gives -1 for negatives), (n & 1) === 1 works for -3 too!',
    difficulty: 'hard',
  },
  {
    id: 'out-11', category: 'OUTPUT', title: 'Event Loop Order',
    prompt: 'In what order do console logs print?',
    code: 'log("A");\nsetTimeout(() => log("B"), 0);\nPromise.resolve().then(() => log("C"));\nlog("D");',
    testCases: [{ input: 'sync + micro + macro', expected: 'A, D, C, B' }, { input: 'sync finishes first', expected: 'A then D' }, { input: 'micro beats macro', expected: 'C before B' }],
    options: ['A, D, C, B', 'A, B, C, D', 'A, C, D, B'],
    answerIdx: 0,
    wrongActuals: ['ok', 'B ran before C', 'C ran before D'],
    hint: 'Order is: synchronous code -> microtasks (Promises) -> macrotasks (setTimeout).',
    explanation: 'Promise callbacks flush before the next timer macrotask runs.',
    difficulty: 'hard',
  },
  {
    id: 'out-12', category: 'OUTPUT', title: 'Binary Search Mid',
    prompt: 'How to compute midpoint without overflow?',
    code: 'const mid = (lo, hi) => /* ? */;',
    testCases: [{ input: 'mid(2, 10)', expected: '6' }, { input: 'mid(0, 1)', expected: '0' }, { input: 'mid(5, 5)', expected: '5' }],
    options: ['lo + Math.floor((hi - lo) / 2)', 'Math.floor((lo + hi) * 2)', 'hi - lo'],
    answerIdx: 0,
    wrongActuals: ['ok', '24 (multiplied!)', '8 (distance, not mid)'],
    hint: 'Add half the gap (hi - lo) to lo.',
    explanation: 'Avoids 32-bit integer overflow in typed languages while staying exact.',
    difficulty: 'hard',
  },
];

function shuffleWithCorrect(
  opts: readonly [string, string, string],
  correctIdx: 0 | 1 | 2,
  seed: string,
): { options: [string, string, string]; answerIdx: 0 | 1 | 2 } {
  const rng = createSeededRng(seed);
  const tagged = opts.map((text, idx) => ({ text, ok: idx === correctIdx }));
  for (let i = tagged.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const tmp = tagged[i]!;
    tagged[i] = tagged[j]!;
    tagged[j] = tmp;
  }
  const ans = tagged.findIndex((x) => x.ok) as 0 | 1 | 2;
  return { options: [tagged[0]!.text, tagged[1]!.text, tagged[2]!.text], answerIdx: ans };
}

let cachedPool: StackQuestion[] | null = null;

export function getStackQuestionPool(): readonly StackQuestion[] {
  if (cachedPool) return cachedPool;
  const pool: StackQuestion[] = [];

  for (const q of OUTPUT_GATES) {
    const s = shuffleWithCorrect(q.options, q.answerIdx, `sr-${q.id}`);
    const wrongActuals: [string, string, string] = ['', '', ''];
    s.options.forEach((opt, i) => {
      const origIdx = q.options.indexOf(opt);
      wrongActuals[i] = q.wrongActuals[origIdx] ?? 'Mismatch';
    });
    pool.push({ ...q, options: s.options, answerIdx: s.answerIdx, wrongActuals });
  }

  // Pull 12 curated Debug Snippets with deterministic test cases
  for (const d of DEBUG_SNIPPETS.slice(0, 12)) {
    const s = shuffleWithCorrect(d.options, d.correctOptionIndex, `sr-${d.id}`);
    pool.push({
      id: `sr-${d.id}`,
      category: 'BUG FIX',
      title: d.title,
      prompt: `Fix line ${d.bugLineIndex + 1} in ${d.lang} so all tests pass:`,
      code: d.lines.slice(0, 6).join('\n'),
      testCases: [
        { input: 'core path', expected: 'returns expected value' },
        { input: 'edge case', expected: 'no crash / NaN / leak' },
        { input: 'strict check', expected: '0 regression alerts' },
      ],
      options: s.options,
      answerIdx: s.answerIdx,
      wrongActuals: s.options.map((_, i) => (i === s.answerIdx ? 'PASS' : 'BUG STILL PRESENT')) as [string, string, string],
      hint: `Inspect line ${d.bugLineIndex + 1}: "${(d.lines[d.bugLineIndex] ?? '').trim()}"`,
      explanation: d.explanation,
      difficulty: d.difficulty,
    });
  }

  // Pull 8 Regex Duels (real match/avoid strings as test cases!)
  for (const r of REGEX_DUELS.slice(0, 8)) {
    const s = shuffleWithCorrect(r.options, r.answerIdx, `sr-${r.id}`);
    pool.push({
      id: `sr-${r.id}`,
      category: 'REGEX',
      title: r.title,
      prompt: 'Pick the regex passing every test case:',
      testCases: [
        { input: `match("${r.match[0]}")`, expected: 'true' },
        { input: `match("${r.match[1] ?? r.match[0]}")`, expected: 'true' },
        { input: `match("${r.avoid[0]}")`, expected: 'false' },
      ],
      options: s.options,
      answerIdx: s.answerIdx,
      wrongActuals: s.options.map((_, i) => (i === s.answerIdx ? 'PASS' : 'false positive / miss')) as [string, string, string],
      hint: r.explanation,
      explanation: r.explanation,
      difficulty: r.difficulty,
    });
  }

  // Pull 6 SQL Puzzles
  for (const sq of SQL_PUZZLES.slice(0, 6)) {
    const s = shuffleWithCorrect(sq.options, sq.answerIdx, `sr-${sq.id}`);
    pool.push({
      id: `sr-${sq.id}`,
      category: 'SQL',
      title: sq.title,
      prompt: `${sq.goal}  [${sq.schema}]`,
      testCases: [
        { input: 'result rows', expected: sq.targetPreview },
        { input: 'safety check', expected: 'read/filter intended rows only' },
      ],
      options: s.options,
      answerIdx: s.answerIdx,
      wrongActuals: s.options.map((_, i) => (i === s.answerIdx ? 'PASS' : 'wrong result set')) as [string, string, string],
      hint: sq.explanation.split('.')[0] ?? 'Check WHERE / GROUP BY / ORDER BY.',
      explanation: sq.explanation,
      difficulty: sq.difficulty,
    });
  }

  // Pull 6 Big-O Rapid Fire items
  for (const bo of BIGO_ITEMS.slice(0, 6)) {
    const choices: readonly TaskBigO[] = ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n^2)'];
    const others = choices.filter((c) => c !== bo.answer);
    const rng = createSeededRng(`sr-${bo.id}`);
    const d1 = others[rng.int(0, others.length - 1)]!;
    const d2 = others.filter((x) => x !== d1)[0]!;
    const s = shuffleWithCorrect([bo.answer, d1, d2], 0, `sr-sh-${bo.id}`);
    pool.push({
      id: `sr-${bo.id}`,
      category: 'BIG-O',
      title: 'Time Complexity',
      prompt: 'Pick the tight Big-O bound for this code:',
      code: bo.snippet,
      testCases: [
        { input: 'n = 1,000', expected: 'passes time budget' },
        { input: 'n = 100,000', expected: `scales as ${bo.answer}` },
      ],
      options: s.options,
      answerIdx: s.answerIdx,
      wrongActuals: s.options.map((_, i) => (i === s.answerIdx ? 'PASS' : 'TLE / wrong bound')) as [string, string, string],
      hint: bo.explanation.split('.')[0] ?? 'Count loop nesting and halving steps.',
      explanation: bo.explanation,
      difficulty: bo.difficulty,
    });
  }

  // Pull 6 Security Patch items
  for (const sc of SECURITY_CASES.slice(0, 6)) {
    const s = shuffleWithCorrect(sc.options, sc.answerIdx, `sr-${sc.id}`);
    pool.push({
      id: `sr-${sc.id}`,
      category: 'SECURITY',
      title: `Patch: ${sc.vulnType}`,
      prompt: `Fix this ${sc.title} vulnerability:`,
      code: sc.snippet,
      testCases: [
        { input: 'normal input', expected: 'works safely' },
        { input: 'malicious payload', expected: 'blocked / escaped' },
      ],
      options: s.options,
      answerIdx: s.answerIdx,
      wrongActuals: s.options.map((_, i) => (i === s.answerIdx ? 'PASS' : 'EXPLOIT SUCCEEDS')) as [string, string, string],
      hint: sc.explanation.split('.')[0] ?? 'Separate untrusted input from code/queries.',
      explanation: sc.explanation,
      difficulty: sc.difficulty,
    });
  }

  // Pull 5 Unit Test Hunter items
  for (const ut of UNITTEST_CASES.slice(0, 5)) {
    const s = shuffleWithCorrect(ut.tests, ut.killerIdx, `sr-${ut.id}`);
    pool.push({
      id: `sr-${ut.id}`,
      category: 'TEST CASE',
      title: `Catch Bug: ${ut.title}`,
      prompt: 'Which test case exposes the bug below?',
      code: ut.fnCode,
      testCases: [
        { input: 'buggy impl', expected: 'must FAIL this test' },
        { input: 'fixed impl', expected: 'must PASS this test' },
      ],
      options: s.options,
      answerIdx: s.answerIdx,
      wrongActuals: s.options.map((_, i) => (i === s.answerIdx ? 'PASS' : 'bug slipped past!')) as [string, string, string],
      hint: `Bug category: ${ut.bugSummary}`,
      explanation: ut.bugSummary,
      difficulty: ut.difficulty,
    });
  }

  cachedPool = pool;
  return pool;
}

type TaskBigO = 'O(1)' | 'O(log n)' | 'O(n)' | 'O(n log n)' | 'O(n^2)';

export function pickGateQuestion(
  difficulty: TaskDifficulty,
  usedIds: Set<string>,
  seed: string,
): StackQuestion {
  const pool = getStackQuestionPool();
  const rng = createSeededRng(seed);
  const matching = pool.filter((q) => q.difficulty === difficulty && !usedIds.has(q.id));
  const anyUnused = pool.filter((q) => !usedIds.has(q.id));
  const list = matching.length > 0 ? matching : (anyUnused.length > 0 ? anyUnused : pool);
  return list[rng.int(0, list.length - 1)]!;
}

/** Deterministic simulated test-case execution (never uses eval). */
export function runGateTestCases(q: StackQuestion, chosenIdx: number): { allPass: boolean; results: StackTestResult[] } {
  const isCorrect = chosenIdx === q.answerIdx;
  const failAt = isCorrect ? -1 : q.testCases.length - 1;
  const results: StackTestResult[] = q.testCases.map((tc, idx) => {
    if (isCorrect || idx < failAt) {
      return { input: tc.input, expected: tc.expected, actual: tc.expected, pass: true, status: 'PASS' };
    }
    const status = q.category === 'BIG-O' ? 'TLE' : 'FAIL';
    return {
      input: tc.input,
      expected: tc.expected,
      actual: q.wrongActuals[chosenIdx] ?? 'Unexpected output',
      pass: false,
      status,
    };
  });
  return { allPass: isCorrect, results };
}

/** Pick a deterministic wrong option index to strike out when the player spends a Hint Token. */
export function pickHintElimination(q: StackQuestion, alreadyEliminated: Set<number>): number | null {
  for (let i = 0; i < 3; i++) {
    if (i !== q.answerIdx && !alreadyEliminated.has(i)) return i;
  }
  return null;
}

export const STACK_STAGES: readonly StackStageDef[] = [
  {
    id: 'sr-1',
    index: 1,
    name: 'Campus Rooftop',
    subtitle: 'Jump, bonk ?-blocks, crack 3 Firewall Gates!',
    theme: 'campus',
    worldWidth: 1620,
    groundY: 148,
    gravity: 430,
    jumpVel: -178,
    moveSpeed: 96,
    timeLimitSec: 180,
    targetScore: 1200,
    startHints: 2,
    ground: [
      { x: 0, w: 460 },
      { x: 492, w: 390 },
      { x: 916, w: 410 },
      { x: 1354, w: 266 },
    ],
    platforms: [
      { x: 120, y: 118, w: 48, kind: 'brick' },
      { x: 256, y: 116, w: 48, kind: 'cloud' },
      { x: 460, y: 130, w: 28, kind: 'spring' },
      { x: 560, y: 114, w: 56, kind: 'brick' },
      { x: 710, y: 118, w: 52, kind: 'moving', moveDx: 36, speed: 1.4 },
      { x: 970, y: 118, w: 56, kind: 'brick' },
      { x: 1120, y: 108, w: 56, kind: 'cloud' },
      { x: 1306, y: 136, w: 24, kind: 'spring' },
    ],
    blocks: [
      { x: 136, y: 92, reward: 'espresso' },
      { x: 184, y: 106, reward: 'coins' },
      { x: 582, y: 86, reward: 'hint' },
      { x: 800, y: 108, reward: 'magnet' },
      { x: 1004, y: 90, reward: 'star' },
      { x: 1160, y: 80, reward: 'boots' },
    ],
    gates: [
      { id: 'g1-1', x: 386, y: 148, h: 48, difficulty: 'easy', label: 'GATE 1' },
      { id: 'g1-2', x: 842, y: 148, h: 48, difficulty: 'easy', label: 'GATE 2' },
      { id: 'g1-boss', x: 1420, y: 148, h: 56, bossHp: 2, difficulty: 'medium', label: 'SEGFAULT BOSS' },
    ],
    enemies: [
      { kind: 'bug', x: 220, y: 148, minX: 170, maxX: 330, speed: 24 },
      { kind: 'bug', x: 610, y: 148, minX: 520, maxX: 690, speed: 28 },
      { kind: 'leak', x: 755, y: 122, minX: 700, maxX: 810, speed: 22 },
      { kind: 'bug', x: 1060, y: 148, minX: 960, maxX: 1240, speed: 32 },
    ],
    coins: [
      { x: 88, y: 132 }, { x: 104, y: 126 }, { x: 120, y: 104 }, { x: 164, y: 104 },
      { x: 268, y: 102 }, { x: 284, y: 102 }, { x: 300, y: 102 },
      { x: 472, y: 104 }, { x: 484, y: 94 },
      { x: 568, y: 102 }, { x: 608, y: 102 }, { x: 650, y: 128 }, { x: 668, y: 128, isHint: true },
      { x: 980, y: 104 }, { x: 1030, y: 104 }, { x: 1134, y: 94 }, { x: 1148, y: 94 },
      { x: 1318, y: 106 }, { x: 1336, y: 114 },
    ],
    checkpoints: [640, 1260],
    pipe: { x: 306, y: 148, exitX: 528, vaultLabel: 'DEBUG COIN VAULT' },
    flagX: 1546,
  },
  {
    id: 'sr-2',
    index: 2,
    name: 'Cloud Pipeline',
    subtitle: 'Moving server decks, 404 Drones & 4 Gates!',
    theme: 'cloud',
    worldWidth: 1860,
    groundY: 148,
    gravity: 430,
    jumpVel: -182,
    moveSpeed: 102,
    timeLimitSec: 195,
    targetScore: 1850,
    startHints: 2,
    ground: [
      { x: 0, w: 360 },
      { x: 420, w: 310 },
      { x: 800, w: 340 },
      { x: 1210, w: 320 },
      { x: 1580, w: 280 },
    ],
    platforms: [
      { x: 130, y: 114, w: 50, kind: 'cloud' },
      { x: 366, y: 130, w: 46, kind: 'moving', moveDx: 22, speed: 1.7 },
      { x: 500, y: 114, w: 48, kind: 'brick' },
      { x: 640, y: 108, w: 44, kind: 'moving', moveDy: 24, speed: 1.5 },
      { x: 744, y: 130, w: 44, kind: 'cloud' },
      { x: 920, y: 112, w: 52, kind: 'brick' },
      { x: 1060, y: 104, w: 56, kind: 'cloud' },
      { x: 1154, y: 132, w: 24, kind: 'spring' },
      { x: 1340, y: 112, w: 56, kind: 'moving', moveDx: 40, speed: 1.8 },
      { x: 1536, y: 134, w: 24, kind: 'spring' },
    ],
    blocks: [
      { x: 146, y: 86, reward: 'espresso' },
      { x: 516, y: 86, reward: 'boots' },
      { x: 850, y: 106, reward: 'hint' },
      { x: 942, y: 82, reward: 'star' },
      { x: 1260, y: 104, reward: 'heart' },
      { x: 1430, y: 102, reward: 'magnet' },
    ],
    gates: [
      { id: 'g2-1', x: 320, y: 148, h: 48, difficulty: 'easy', label: 'API GATE' },
      { id: 'g2-2', x: 690, y: 148, h: 48, difficulty: 'medium', label: 'REGEX WALL' },
      { id: 'g2-3', x: 1106, y: 148, h: 48, difficulty: 'medium', label: 'SQL LOCK' },
      { id: 'g2-boss', x: 1650, y: 148, h: 56, bossHp: 2, difficulty: 'medium', label: 'PIPELINE BOSS' },
    ],
    enemies: [
      { kind: 'bug', x: 200, y: 148, minX: 110, maxX: 280, speed: 30 },
      { kind: 'drone', x: 490, y: 92, minX: 430, maxX: 600, speed: 34 },
      { kind: 'leak', x: 870, y: 124, minX: 820, maxX: 1010, speed: 26 },
      { kind: 'drone', x: 1020, y: 88, minX: 960, maxX: 1090, speed: 38 },
      { kind: 'bug', x: 1320, y: 148, minX: 1230, maxX: 1490, speed: 36 },
      { kind: 'drone', x: 1480, y: 96, minX: 1400, maxX: 1560, speed: 34 },
    ],
    coins: [
      { x: 100, y: 130 }, { x: 124, y: 100 }, { x: 174, y: 100 }, { x: 376, y: 112 },
      { x: 502, y: 102 }, { x: 544, y: 102 }, { x: 650, y: 88 }, { x: 760, y: 112 },
      { x: 922, y: 98 }, { x: 968, y: 98 }, { x: 1074, y: 90, isHint: true },
      { x: 1290, y: 130 }, { x: 1356, y: 98 }, { x: 1372, y: 98 }, { x: 1548, y: 106 },
    ],
    checkpoints: [600, 1230],
    pipe: { x: 564, y: 148, exitX: 826, vaultLabel: 'CLOUD CACHE VAULT' },
    flagX: 1782,
  },
  {
    id: 'sr-3',
    index: 3,
    name: 'Orbital Kernel',
    subtitle: 'Low-G leaps, neon drones & 3-phase Kernel Boss!',
    theme: 'orbital',
    worldWidth: 2040,
    groundY: 148,
    gravity: 345, // floatier orbital jump!
    jumpVel: -168,
    moveSpeed: 108,
    timeLimitSec: 210,
    targetScore: 2450,
    startHints: 3,
    ground: [
      { x: 0, w: 320 },
      { x: 390, w: 280 },
      { x: 750, w: 300 },
      { x: 1130, w: 320 },
      { x: 1520, w: 520 },
    ],
    platforms: [
      { x: 140, y: 110, w: 48, kind: 'cloud' },
      { x: 332, y: 132, w: 26, kind: 'spring' },
      { x: 460, y: 108, w: 52, kind: 'moving', moveDy: 28, speed: 1.9 },
      { x: 682, y: 124, w: 48, kind: 'cloud' },
      { x: 840, y: 106, w: 52, kind: 'brick' },
      { x: 960, y: 92, w: 52, kind: 'moving', moveDx: 44, speed: 2.0 },
      { x: 1066, y: 128, w: 24, kind: 'spring' },
      { x: 1240, y: 108, w: 56, kind: 'brick' },
      { x: 1462, y: 130, w: 44, kind: 'cloud' },
      { x: 1620, y: 112, w: 48, kind: 'cloud' },
    ],
    blocks: [
      { x: 156, y: 80, reward: 'espresso' },
      { x: 540, y: 102, reward: 'boots' },
      { x: 856, y: 76, reward: 'star' },
      { x: 900, y: 106, reward: 'hint' },
      { x: 1260, y: 78, reward: 'heart' },
      { x: 1360, y: 104, reward: 'magnet' },
      { x: 1636, y: 82, reward: 'hint' },
    ],
    gates: [
      { id: 'g3-1', x: 274, y: 148, h: 48, difficulty: 'medium', label: 'BIG-O GATE' },
      { id: 'g3-2', x: 622, y: 148, h: 48, difficulty: 'medium', label: 'SEC PATCH' },
      { id: 'g3-3', x: 1004, y: 148, h: 48, difficulty: 'hard', label: 'UNIT TEST' },
      { id: 'g3-4', x: 1412, y: 148, h: 48, difficulty: 'hard', label: 'RACE LOCK' },
      { id: 'g3-boss', x: 1790, y: 148, h: 58, bossHp: 3, difficulty: 'hard', label: 'KERNEL OVERLORD' },
    ],
    enemies: [
      { kind: 'bug', x: 180, y: 148, minX: 110, maxX: 250, speed: 34 },
      { kind: 'drone', x: 460, y: 88, minX: 400, maxX: 590, speed: 40 },
      { kind: 'leak', x: 800, y: 122, minX: 760, maxX: 980, speed: 30 },
      { kind: 'drone', x: 930, y: 78, minX: 840, maxX: 990, speed: 42 },
      { kind: 'bug', x: 1200, y: 148, minX: 1140, maxX: 1380, speed: 38 },
      { kind: 'drone', x: 1350, y: 90, minX: 1200, maxX: 1390, speed: 40 },
      { kind: 'leak', x: 1580, y: 122, minX: 1530, maxX: 1740, speed: 32 },
    ],
    coins: [
      { x: 90, y: 126 }, { x: 136, y: 96 }, { x: 184, y: 96 }, { x: 344, y: 102 },
      { x: 472, y: 86 }, { x: 696, y: 106 }, { x: 834, y: 92 }, { x: 882, y: 92 },
      { x: 1078, y: 98, isHint: true }, { x: 1242, y: 94 }, { x: 1286, y: 94 },
      { x: 1476, y: 110 }, { x: 1618, y: 98 }, { x: 1664, y: 98 },
    ],
    checkpoints: [560, 1170, 1560],
    pipe: { x: 430, y: 148, exitX: 786, vaultLabel: 'QUANTUM COIN VAULT' },
    flagX: 1948,
  },
];

export function generateEndlessStackStage(seed: string, wave = 1): StackStageDef {
  const rng = createSeededRng(`${seed}-wave-${wave}`);
  const themes: StackThemeId[] = ['campus', 'cloud', 'orbital'];
  const theme = themes[(wave - 1) % 3]!;
  const segments = 5 + Math.min(3, Math.floor(wave / 2));
  const ground: StackGroundSeg[] = [];
  const platforms: StackPlatform[] = [];
  const blocks: StackBlock[] = [];
  const gates: StackGate[] = [];
  const enemies: StackEnemy[] = [];
  const coins: StackCoin[] = [];
  const checkpoints: number[] = [];
  const rewards: Array<StackPowerUpType | 'coins'> = ['espresso', 'hint', 'star', 'magnet', 'boots', 'heart', 'coins'];

  let cursor = 0;
  for (let i = 0; i < segments; i++) {
    const segW = 280 + rng.int(0, 70);
    ground.push({ x: cursor, w: segW });
    platforms.push({
      x: cursor + 80,
      y: 112 - rng.int(0, 10),
      w: 52,
      kind: i % 2 === 0 ? 'brick' : 'moving',
      moveDx: i % 2 === 1 ? 30 : 0,
      speed: 1.5 + wave * 0.15,
    });
    blocks.push({
      x: cursor + 100,
      y: 82,
      reward: rewards[rng.int(0, rewards.length - 1)]!,
    });
    coins.push({ x: cursor + 60, y: 126 }, { x: cursor + 96, y: 98 }, { x: cursor + 114, y: 98, isHint: i === 2 });
    if (i > 0) {
      enemies.push({
        kind: i % 3 === 0 ? 'drone' : i % 2 === 0 ? 'leak' : 'bug',
        x: cursor + 150,
        y: i % 3 === 0 ? 92 : i % 2 === 0 ? 122 : 148,
        minX: cursor + 40,
        maxX: cursor + segW - 70,
        speed: 26 + wave * 4,
      });
    }
    if (i > 0 && i < segments - 1) {
      const diff: TaskDifficulty = wave >= 3 ? 'hard' : (i >= 2 || wave === 2 ? 'medium' : 'easy');
      gates.push({
        id: `end-g-${wave}-${i}`,
        x: cursor + segW - 44,
        y: 148,
        h: 48,
        difficulty: diff,
        label: `W${wave} GATE ${i}`,
      });
    }
    if (i === Math.floor(segments / 2)) checkpoints.push(cursor + 32);
    const gap = i < segments - 1 ? 46 + rng.int(0, 18) : 0;
    if (gap > 52) platforms.push({ x: cursor + segW + 8, y: 132, w: 24, kind: 'spring' });
    cursor += segW + gap;
  }

  gates.push({
    id: `end-boss-${wave}`,
    x: cursor - 150,
    y: 148,
    h: 56,
    bossHp: Math.min(3, 1 + Math.floor((wave + 1) / 2)),
    difficulty: wave >= 2 ? 'hard' : 'medium',
    label: `WAVE ${wave} BOSS`,
  });

  return {
    id: 'sr-endless',
    index: wave,
    name: `Endless Wave ${wave}`,
    subtitle: 'Clear the wave to keep your streak alive!',
    theme,
    worldWidth: cursor + 40,
    groundY: 148,
    gravity: theme === 'orbital' ? 350 : 430,
    jumpVel: theme === 'orbital' ? -168 : -180,
    moveSpeed: 100 + Math.min(20, wave * 3),
    timeLimitSec: 180,
    targetScore: 1000 + wave * 450,
    startHints: 2,
    isEndless: true,
    ground,
    platforms,
    blocks,
    gates,
    enemies,
    coins,
    checkpoints,
    pipe: { x: 180, y: 148, exitX: ground[1] ? ground[1].x + 28 : 340, vaultLabel: 'BONUS CACHE' },
    flagX: cursor - 48,
  };
}
