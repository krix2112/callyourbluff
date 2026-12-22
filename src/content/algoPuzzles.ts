import type { TaskDifficulty } from '../systems/Scoring';

export type JudgeVerdictTag = 'AC' | 'WA' | 'TLE' | 'RE';
export interface AlgoTestCase {
  name: string;
  input: string;
  expected: string;
}

export interface AlgoOption {
  code: string;
  verdict: JudgeVerdictTag;
  failTestIndex?: number; // 0-based test that fails if wrong
  runtimeMs: number;
  note: string;
}

export interface AlgoPuzzle {
  id: string;
  title: string;
  topic: 'Arrays' | 'Strings' | 'Hashing' | 'Two Pointers' | 'Binary Search' | 'DP-Lite';
  difficulty: TaskDifficulty;
  mode: 'fill' | 'parsons';
  statement: string;
  sampleIO: string;
  constraints: string;
  complexity: string;
  // For 'fill': template lines with '___' placeholder and 3 options (1 AC, 2 traps)
  template?: readonly string[];
  options?: readonly [AlgoOption, AlgoOption, AlgoOption];
  // For 'parsons': ordered solution lines (shuffled by RNG in UI)
  parsonsLines?: readonly string[];
  tests: readonly AlgoTestCase[];
  rivals: ReadonlyArray<{ name: string; ms: number }>;
}

const stdTests = (a: [string, string], b: [string, string], c: [string, string], d: [string, string]): readonly AlgoTestCase[] => [
  { name: 'Test 1 (basic)', input: a[0], expected: a[1] },
  { name: 'Test 2 (edge)', input: b[0], expected: b[1] },
  { name: 'Test 3 (neg/dup)', input: c[0], expected: c[1] },
  { name: 'Test 4 (scale)', input: d[0], expected: d[1] },
];

export const ALGO_PUZZLES: readonly AlgoPuzzle[] = [
  {
    id: 'alg-1', title: 'Two Sum Index', topic: 'Hashing', difficulty: 'easy', mode: 'fill',
    statement: 'Return indices of two numbers adding up to target in O(n).',
    sampleIO: '[2,7,11,15], t=9 -> [0,1]', constraints: 'n <= 1e5', complexity: 'O(n) time, O(n) map',
    template: ['const seen = new Map();', 'for (let i = 0; i < nums.length; i++) {', '  ___', '  seen.set(nums[i], i);', '}'],
    options: [
      { code: 'const need = target - nums[i]; if (seen.has(need)) return [seen.get(need), i];', verdict: 'AC', runtimeMs: 14, note: 'Constant-time lookup finds the pair on one pass.' },
      { code: 'for (let j = 0; j < nums.length; j++) if (nums[i]+nums[j]===target) return [i,j];', verdict: 'TLE', failTestIndex: 3, runtimeMs: 1920, note: 'Nested loop becomes O(n^2) and times out on Test 4.' },
      { code: 'if (seen.has(nums[i])) return [seen.get(nums[i]), i];', verdict: 'WA', failTestIndex: 0, runtimeMs: 12, note: 'Checks duplicates instead of target complement.' },
    ],
    tests: stdTests(['[2,7],9', '[0,1]'], ['[3,3],6', '[0,1]'], ['[-1,4],3', '[0,1]'], ['1e5 elems', 'ok']),
    rivals: [{ name: 'Neha', ms: 18 }, { name: 'Leo', ms: 26 }, { name: 'Aria', ms: 44 }],
  },
  {
    id: 'alg-2', title: 'Valid Palindrome', topic: 'Two Pointers', difficulty: 'easy', mode: 'parsons',
    statement: 'Check if alphanumeric characters read the same forwards and backwards.',
    sampleIO: '"race car" -> true', constraints: 'len <= 1e5', complexity: 'O(n) time, O(1) space',
    parsonsLines: [
      'let l = 0, r = s.length - 1;',
      'while (l < r) {',
      '  if (s[l] !== s[r]) return false;',
      '  l++; r--;',
      '}',
      'return true;',
    ],
    tests: stdTests(['"aba"', 'true'], ['"a"', 'true'], ['"abca"', 'false'], ['1e5 chars', 'true']),
    rivals: [{ name: 'Kian', ms: 11 }, { name: 'Zoe', ms: 19 }, { name: 'Raj', ms: 31 }],
  },
  {
    id: 'alg-3', title: 'Binary Search First >= X', topic: 'Binary Search', difficulty: 'medium', mode: 'fill',
    statement: 'Find the smallest index with arr[i] >= x in sorted array arr.',
    sampleIO: '[1,3,5,7], x=4 -> 2', constraints: 'n <= 2e5', complexity: 'O(log n) time',
    template: ['let l = 0, r = arr.length;', 'while (l < r) {', '  const mid = (l + r) >> 1;', '  ___', '}', 'return l;'],
    options: [
      { code: 'if (arr[mid] < x) l = mid + 1; else r = mid;', verdict: 'AC', runtimeMs: 9, note: 'Preserves lower-bound invariant cleanly.' },
      { code: 'if (arr[mid] <= x) l = mid; else r = mid - 1;', verdict: 'TLE', failTestIndex: 1, runtimeMs: 2000, note: 'mid can equal l, causing an infinite loop!' },
      { code: 'if (arr[mid] > x) l = mid + 1; else r = mid;', verdict: 'WA', failTestIndex: 0, runtimeMs: 10, note: 'Inverted comparison searches the wrong half.' },
    ],
    tests: stdTests(['[1,3,5],4', '2'], ['[2,2],2', '0'], ['[-5,0],-1', '1'], ['2e5 elems', 'ok']),
    rivals: [{ name: 'Maya', ms: 12 }, { name: 'Owen', ms: 21 }, { name: 'Dev', ms: 35 }],
  },
  {
    id: 'alg-4', title: 'Max Subarray (Kadane)', topic: 'DP-Lite', difficulty: 'medium', mode: 'fill',
    statement: 'Find the largest contiguous subarray sum.',
    sampleIO: '[-2,1,-3,4,-1,2,1] -> 6', constraints: 'n <= 1e5', complexity: 'O(n) time, O(1) space',
    template: ['let cur = nums[0], best = nums[0];', 'for (let i = 1; i < nums.length; i++) {', '  ___', '  best = Math.max(best, cur);', '}', 'return best;'],
    options: [
      { code: 'cur = Math.max(nums[i], cur + nums[i]);', verdict: 'AC', runtimeMs: 16, note: 'Restart at nums[i] whenever prefix turns negative.' },
      { code: 'cur = cur + nums[i];', verdict: 'WA', failTestIndex: 0, runtimeMs: 15, note: 'Never drops negative prefixes.' },
      { code: 'cur = Math.max(0, cur + nums[i]);', verdict: 'WA', failTestIndex: 2, runtimeMs: 14, note: 'Fails all-negative arrays by returning 0.' },
    ],
    tests: stdTests(['[-2,1,-3,4,-1,2,1]', '6'], ['[5]', '5'], ['[-4,-2,-9]', '-2'], ['1e5 elems', 'ok']),
    rivals: [{ name: 'Vik', ms: 18 }, { name: 'Sam', ms: 25 }, { name: 'Hana', ms: 38 }],
  },
  {
    id: 'alg-5', title: 'Group Anagrams Key', topic: 'Hashing', difficulty: 'easy', mode: 'fill',
    statement: 'Build a canonical map key so all anagrams collide.',
    sampleIO: '"eat","tea" -> same key', constraints: 'total <= 1e5', complexity: 'O(k log k) per word',
    template: ['const map = new Map();', 'for (const w of words) {', '  ___', '  map.set(key, [...(map.get(key) ?? []), w]);', '}'],
    options: [
      { code: 'const key = w.split("").sort().join("");', verdict: 'AC', runtimeMs: 22, note: 'Sorted characters are identical across anagrams.' },
      { code: 'const key = String(w.length);', verdict: 'WA', failTestIndex: 1, runtimeMs: 13, note: 'Collides unrelated words like "cat" and "dog".' },
      { code: 'const key = new Set(w).size;', verdict: 'WA', failTestIndex: 2, runtimeMs: 15, note: 'Ignores letter identity and frequency.' },
    ],
    tests: stdTests(['["eat","tea"]', '1 group'], ['["cat","dog"]', '2 groups'], ['["aab","abb"]', '2 groups'], ['5e4 words', 'ok']),
    rivals: [{ name: 'Ira', ms: 25 }, { name: 'Ben', ms: 34 }, { name: 'Tia', ms: 50 }],
  },
  {
    id: 'alg-6', title: 'Reverse Words', topic: 'Strings', difficulty: 'easy', mode: 'parsons',
    statement: 'Reverse word order while trimming extra whitespace.',
    sampleIO: '"  hello   world " -> "world hello"', constraints: 'len <= 1e4', complexity: 'O(n) time & space',
    parsonsLines: [
      'const trimmed = s.trim();',
      'const words = trimmed.split(/\\s+/);',
      'words.reverse();',
      'return words.join(" ");',
    ],
    tests: stdTests(['"hello world"', '"world hello"'], ['"  hi  "', '"hi"'], ['"a   b"', '"b a"'], ['1e4 chars', 'ok']),
    rivals: [{ name: 'Asha', ms: 10 }, { name: 'Eli', ms: 17 }, { name: 'Mo', ms: 29 }],
  },
  {
    id: 'alg-7', title: 'Climbing Stairs DP', topic: 'DP-Lite', difficulty: 'easy', mode: 'parsons',
    statement: 'Count ways to reach step n taking 1 or 2 steps at a time.',
    sampleIO: 'n=4 -> 5', constraints: 'n <= 45', complexity: 'O(n) time, O(1) space',
    parsonsLines: [
      'let prev = 1, cur = 1;',
      'for (let i = 2; i <= n; i++) {',
      '  const next = prev + cur;',
      '  prev = cur; cur = next;',
      '}',
      'return cur;',
    ],
    tests: stdTests(['n=2', '2'], ['n=1', '1'], ['n=4', '5'], ['n=45', '1836311903']),
    rivals: [{ name: 'Riya', ms: 6 }, { name: 'Max', ms: 9 }, { name: 'Pia', ms: 16 }],
  },
  {
    id: 'alg-8', title: 'Prefix Sum Range', topic: 'Arrays', difficulty: 'easy', mode: 'fill',
    statement: 'Answer sum(l..r) inclusive in O(1) using prefix array pref (length n+1).',
    sampleIO: 'pref=[0,2,5,9], (1,2) -> 7', constraints: 'q <= 1e5', complexity: 'O(1) per query',
    template: ['// pref[i] = sum of arr[0..i-1]', 'function rangeSum(l, r) {', '  ___', '}'],
    options: [
      { code: 'return pref[r + 1] - pref[l];', verdict: 'AC', runtimeMs: 8, note: 'Cancels everything before l and keeps l..r inclusive.' },
      { code: 'return pref[r] - pref[l];', verdict: 'WA', failTestIndex: 0, runtimeMs: 8, note: 'Excludes element arr[r].' },
      { code: 'return arr.slice(l, r + 1).reduce((a,b)=>a+b,0);', verdict: 'TLE', failTestIndex: 3, runtimeMs: 2100, note: 'Re-sums every query in O(n*q).' },
    ],
    tests: stdTests(['(1,2)', '7'], ['(0,0)', '2'], ['(0,2)', '9'], ['1e5 queries', 'ok']),
    rivals: [{ name: 'Nia', ms: 10 }, { name: 'Ken', ms: 18 }, { name: 'Jo', ms: 24 }],
  },
  {
    id: 'alg-9', title: 'Move Zeroes Right', topic: 'Two Pointers', difficulty: 'easy', mode: 'parsons',
    statement: 'Shift all zeroes to the end in-place keeping relative order.',
    sampleIO: '[0,1,0,3] -> [1,3,0,0]', constraints: 'n <= 1e5', complexity: 'O(n) time, O(1) space',
    parsonsLines: [
      'let write = 0;',
      'for (let i = 0; i < nums.length; i++) {',
      '  if (nums[i] !== 0) nums[write++] = nums[i];',
      '}',
      'while (write < nums.length) nums[write++] = 0;',
    ],
    tests: stdTests(['[0,1,0,3]', '[1,3,0,0]'], ['[0]', '[0]'], ['[2,3]', '[2,3]'], ['1e5 elems', 'ok']),
    rivals: [{ name: 'Sana', ms: 11 }, { name: 'Tim', ms: 19 }, { name: 'Dan', ms: 27 }],
  },
  {
    id: 'alg-10', title: 'Unique Window Len', topic: 'Two Pointers', difficulty: 'medium', mode: 'fill',
    statement: 'Maintain sliding window length with unique characters.',
    sampleIO: '"abcabcbb" -> 3', constraints: 'len <= 1e5', complexity: 'O(n) sliding window',
    template: ['const last = new Map(); let l = 0, best = 0;', 'for (let r = 0; r < s.length; r++) {', '  ___', '  last.set(s[r], r);', '  best = Math.max(best, r - l + 1);', '}'],
    options: [
      { code: 'if (last.has(s[r]) && last.get(s[r]) >= l) l = last.get(s[r]) + 1;', verdict: 'AC', runtimeMs: 17, note: 'Only advances l forward so stale keys never pull l backwards.' },
      { code: 'if (last.has(s[r])) l = last.get(s[r]) + 1;', verdict: 'WA', failTestIndex: 2, runtimeMs: 14, note: 'Stale character before l pulls window left incorrectly.' },
      { code: 'if (last.has(s[r])) l = 0;', verdict: 'WA', failTestIndex: 0, runtimeMs: 12, note: 'Resets whole window and keeps duplicates.' },
    ],
    tests: stdTests(['"abcabcbb"', '3'], ['"bbbbb"', '1'], ['"abba"', '2'], ['1e5 chars', 'ok']),
    rivals: [{ name: 'Tara', ms: 19 }, { name: 'Noah', ms: 28 }, { name: 'Eli', ms: 42 }],
  },
  {
    id: 'alg-11', title: 'First Unique Char', topic: 'Hashing', difficulty: 'easy', mode: 'parsons',
    statement: 'Return index of the first non-repeating character, or -1.',
    sampleIO: '"leetcode" -> 0', constraints: 'len <= 1e5', complexity: 'O(n) two passes',
    parsonsLines: [
      'const freq = new Map();',
      'for (const ch of s) freq.set(ch, (freq.get(ch) ?? 0) + 1);',
      'for (let i = 0; i < s.length; i++) {',
      '  if (freq.get(s[i]) === 1) return i;',
      '}',
      'return -1;',
    ],
    tests: stdTests(['"leetcode"', '0'], ['"aabb"', '-1'], ['"love"', '0'], ['1e5 chars', 'ok']),
    rivals: [{ name: 'Omar', ms: 13 }, { name: 'Eva', ms: 22 }, { name: 'Lin', ms: 31 }],
  },
  {
    id: 'alg-12', title: 'Search Rotated Check', topic: 'Binary Search', difficulty: 'hard', mode: 'fill',
    statement: 'Decide which half is sorted inside a rotated distinct sorted array.',
    sampleIO: '[4,5,6,7,0,1,2], t=0 -> 4', constraints: 'n <= 1e5', complexity: 'O(log n) time',
    template: ['const mid = (l + r) >> 1;', 'if (nums[mid] === target) return mid;', '___'],
    options: [
      { code: 'if (nums[l] <= nums[mid]) { if (nums[l]<=target && target<nums[mid]) r=mid-1; else l=mid+1; } else { if (nums[mid]<target && target<=nums[r]) l=mid+1; else r=mid-1; }', verdict: 'AC', runtimeMs: 11, note: 'One side of mid is guaranteed strictly sorted.' },
      { code: 'if (nums[mid] < target) l = mid + 1; else r = mid - 1;', verdict: 'WA', failTestIndex: 0, runtimeMs: 9, note: 'Ignores rotation pivot completely.' },
      { code: 'return nums.indexOf(target);', verdict: 'TLE', failTestIndex: 3, runtimeMs: 1750, note: 'Linear scan fails logarithmic time limit.' },
    ],
    tests: stdTests(['[4,5,6,0,1],0', '3'], ['[1],1', '0'], ['[3,1],1', '1'], ['1e5 elems', 'ok']),
    rivals: [{ name: 'Arav', ms: 13 }, { name: 'Gia', ms: 22 }, { name: 'Sam', ms: 36 }],
  },
  {
    id: 'alg-13', title: 'House Robber DP', topic: 'DP-Lite', difficulty: 'medium', mode: 'fill',
    statement: 'Maximize sum of non-adjacent elements.',
    sampleIO: '[2,7,9,3,1] -> 12', constraints: 'n <= 1e4', complexity: 'O(n) time, O(1) space',
    template: ['let skip = 0, take = 0;', 'for (const v of nums) {', '  ___', '}', 'return Math.max(skip, take);'],
    options: [
      { code: 'const next = Math.max(skip, take); take = skip + v; skip = next;', verdict: 'AC', runtimeMs: 11, note: 'Tracks best ending with/without current house.' },
      { code: 'take = skip + v; skip = take;', verdict: 'WA', failTestIndex: 0, runtimeMs: 10, note: 'Overwrites skip with new take, allowing adjacent picks.' },
      { code: 'skip += v; take += v;', verdict: 'WA', failTestIndex: 2, runtimeMs: 9, note: 'Sums every house blindly.' },
    ],
    tests: stdTests(['[2,7,9,3,1]', '12'], ['[5]', '5'], ['[1,2,3,1]', '4'], ['1e4 elems', 'ok']),
    rivals: [{ name: 'Zed', ms: 14 }, { name: 'Uma', ms: 21 }, { name: 'Kai', ms: 33 }],
  },
  {
    id: 'alg-14', title: 'Rotate Array 3-Rev', topic: 'Arrays', difficulty: 'medium', mode: 'parsons',
    statement: 'Rotate array right by k steps in-place in O(n).',
    sampleIO: '[1,2,3,4,5], k=2 -> [4,5,1,2,3]', constraints: 'n <= 1e5', complexity: 'O(n) time, O(1) space',
    parsonsLines: [
      'k = k % nums.length;',
      'reverse(nums, 0, nums.length - 1);',
      'reverse(nums, 0, k - 1);',
      'reverse(nums, k, nums.length - 1);',
    ],
    tests: stdTests(['[1,2,3,4],1', '[4,1,2,3]'], ['[1],5', '[1]'], ['[1,2],3', '[2,1]'], ['1e5 elems', 'ok']),
    rivals: [{ name: 'Mina', ms: 12 }, { name: 'Rohan', ms: 20 }, { name: 'Tess', ms: 28 }],
  },
  {
    id: 'alg-15', title: 'Run-Length Encode', topic: 'Strings', difficulty: 'easy', mode: 'fill',
    statement: 'Compress repeated adjacent characters like "aaabb" -> "a3b2".',
    sampleIO: '"aaabb" -> "a3b2"', constraints: 'len <= 1e5', complexity: 'O(n) single pass',
    template: ['let out = "", count = 1;', 'for (let i = 1; i <= s.length; i++) {', '  ___', '}'],
    options: [
      { code: 'if (s[i] === s[i - 1]) count++; else { out += s[i - 1] + count; count = 1; }', verdict: 'AC', runtimeMs: 14, note: 'Flushing at i === s.length emits the final run.' },
      { code: 'if (s[i] === s[i - 1]) count++;', verdict: 'WA', failTestIndex: 0, runtimeMs: 11, note: 'Never appends finished runs to output.' },
      { code: 'out += s[i] + count;', verdict: 'RE', failTestIndex: 1, runtimeMs: 10, note: 'Appends "undefined" on the last step.' },
    ],
    tests: stdTests(['"aaabb"', '"a3b2"'], ['"a"', '"a1"'], ['"abc"', '"a1b1c1"'], ['1e5 chars', 'ok']),
    rivals: [{ name: 'Lina', ms: 16 }, { name: 'Jay', ms: 25 }, { name: 'Ali', ms: 39 }],
  },
  {
    id: 'alg-16', title: 'Contains Duplicate', topic: 'Hashing', difficulty: 'easy', mode: 'parsons',
    statement: 'Return true if any integer appears at least twice.',
    sampleIO: '[1,2,3,1] -> true', constraints: 'n <= 1e5', complexity: 'O(n) time & space',
    parsonsLines: [
      'const seen = new Set();',
      'for (const x of nums) {',
      '  if (seen.has(x)) return true;',
      '  seen.add(x);',
      '}',
      'return false;',
    ],
    tests: stdTests(['[1,2,1]', 'true'], ['[1]', 'false'], ['[4,5,6]', 'false'], ['1e5 elems', 'ok']),
    rivals: [{ name: 'Kavi', ms: 11 }, { name: 'Bea', ms: 19 }, { name: 'Ron', ms: 29 }],
  },
  {
    id: 'alg-17', title: 'Container Most Water', topic: 'Two Pointers', difficulty: 'hard', mode: 'fill',
    statement: 'Shrink two pointers to maximize min(h[l],h[r]) * (r-l).',
    sampleIO: '[1,8,6,2,5,4,8,3,7] -> 49', constraints: 'n <= 1e5', complexity: 'O(n) greedy two pointers',
    template: ['let l = 0, r = h.length - 1, best = 0;', 'while (l < r) {', '  best = Math.max(best, Math.min(h[l], h[r]) * (r - l));', '  ___', '}'],
    options: [
      { code: 'if (h[l] < h[r]) l++; else r--;', verdict: 'AC', runtimeMs: 15, note: 'Only moving the shorter wall can possibly increase min height.' },
      { code: 'if (h[l] > h[r]) l++; else r--;', verdict: 'WA', failTestIndex: 0, runtimeMs: 14, note: 'Discards the tall wall and misses the optimum.' },
      { code: 'l++; r--;', verdict: 'WA', failTestIndex: 2, runtimeMs: 12, note: 'Skips asymmetric optimal pairs.' },
    ],
    tests: stdTests(['[1,8,6,2,5,4,8,3,7]', '49'], ['[1,1]', '1'], ['[4,3,2,1,4]', '16'], ['1e5 walls', 'ok']),
    rivals: [{ name: 'Fay', ms: 16 }, { name: 'Gus', ms: 27 }, { name: 'Noor', ms: 40 }],
  },
  {
    id: 'alg-18', title: 'Square Root BS', topic: 'Binary Search', difficulty: 'medium', mode: 'fill',
    statement: 'Return floor(sqrt(x)) without Math.sqrt.',
    sampleIO: 'x=8 -> 2', constraints: 'x <= 2e9', complexity: 'O(log x) time',
    template: ['let l = 0, r = x, ans = 0;', 'while (l <= r) {', '  const m = Math.floor((l + r) / 2);', '  ___', '}'],
    options: [
      { code: 'if (m * m <= x) { ans = m; l = m + 1; } else r = m - 1;', verdict: 'AC', runtimeMs: 8, note: 'Saves largest feasible m and continues right.' },
      { code: 'if (m * m < x) l = m; else r = m - 1;', verdict: 'TLE', failTestIndex: 0, runtimeMs: 2000, note: 'l = m never progresses when l+1 === r.' },
      { code: 'if (m * m >= x) ans = m; r = m - 1;', verdict: 'WA', failTestIndex: 2, runtimeMs: 7, note: 'Computes ceil instead of floor and drops upper half.' },
    ],
    tests: stdTests(['x=8', '2'], ['x=0', '0'], ['x=9', '3'], ['x=2e9', '44721']),
    rivals: [{ name: 'Yash', ms: 9 }, { name: 'Ada', ms: 14 }, { name: 'Cam', ms: 21 }],
  },
  {
    id: 'alg-19', title: 'Coin Change Min DP', topic: 'DP-Lite', difficulty: 'hard', mode: 'fill',
    statement: 'Find minimum coins to reach amount, or -1 if impossible.',
    sampleIO: '[1,2,5], amt=11 -> 3', constraints: 'amt <= 1e4', complexity: 'O(amt * coins)',
    template: ['const dp = Array(amt + 1).fill(Infinity); dp[0] = 0;', 'for (let a = 1; a <= amt; a++) {', '  for (const c of coins) {', '    ___', '  }', '}'],
    options: [
      { code: 'if (a >= c) dp[a] = Math.min(dp[a], dp[a - c] + 1);', verdict: 'AC', runtimeMs: 28, note: 'Builds each amount from smaller optimal subproblems.' },
      { code: 'if (a >= c) dp[a] = dp[a - c] + 1;', verdict: 'WA', failTestIndex: 0, runtimeMs: 24, note: 'Overwrites better answers from earlier coins.' },
      { code: 'dp[a] = dp[a - c] + 1;', verdict: 'RE', failTestIndex: 1, runtimeMs: 12, note: 'Negative index reads undefined -> NaN.' },
    ],
    tests: stdTests(['[1,2,5],11', '3'], ['[2],3', '-1'], ['[1],0', '0'], ['amt=1e4', 'ok']),
    rivals: [{ name: 'Rina', ms: 31 }, { name: 'Bo', ms: 46 }, { name: 'Toby', ms: 62 }],
  },
  {
    id: 'alg-20', title: 'Missing Number XOR', topic: 'Arrays', difficulty: 'easy', mode: 'fill',
    statement: 'Find the single missing number in 0..n with O(1) extra space.',
    sampleIO: '[3,0,1] -> 2', constraints: 'n <= 1e5', complexity: 'O(n) time, O(1) space',
    template: ['let x = nums.length;', 'for (let i = 0; i < nums.length; i++) {', '  ___', '}', 'return x;'],
    options: [
      { code: 'x ^= i ^ nums[i];', verdict: 'AC', runtimeMs: 7, note: 'Matching indices and values cancel out, leaving the missing value.' },
      { code: 'x += nums[i] - i;', verdict: 'WA', failTestIndex: 0, runtimeMs: 7, note: 'Wrong sign flips the sum delta.' },
      { code: 'x = Math.min(x, nums[i]);', verdict: 'WA', failTestIndex: 1, runtimeMs: 6, note: 'Only finds minimum element.' },
    ],
    tests: stdTests(['[3,0,1]', '2'], ['[0,1]', '2'], ['[1]', '0'], ['1e5 elems', 'ok']),
    rivals: [{ name: 'Dee', ms: 8 }, { name: 'Sol', ms: 13 }, { name: 'Vik', ms: 20 }],
  },
  ...Array.from({ length: 20 }, (_, i): AlgoPuzzle => {
    const num = 21 + i;
    const topics = ['Arrays', 'Strings', 'Hashing', 'Two Pointers', 'Binary Search', 'DP-Lite'] as const;
    const diffs = ['easy', 'medium', 'hard'] as const;
    const base = [
      { title: 'Best Buy/Sell', stmt: 'Track min price so far to maximize single profit.', sample: '[7,1,5,3,6] -> 5', tpl: ['let minP = Infinity, best = 0;', 'for (const p of prices) {', '  ___', '}'], ok: 'minP = Math.min(minP, p); best = Math.max(best, p - minP);', bad1: 'best = Math.max(best, p - prices[0]);', bad2: 'minP = Math.max(minP, p);' },
      { title: 'Valid Parentheses', stmt: 'Use a stack to validate matching brackets.', sample: '"()[]{}" -> true', tpl: ['const st = [];', 'for (const ch of s) {', '  ___', '}'], ok: 'if (open(ch)) st.push(ch); else if (st.pop() !== match(ch)) return false;', bad1: 'if (open(ch)) st.push(ch); else st.shift();', bad2: 'return s.length % 2 === 0;' },
      { title: 'Two-Sum Sorted', stmt: 'Shrink pointers from both ends of sorted array.', sample: '[2,7,11], t=9 -> [0,1]', tpl: ['let l = 0, r = nums.length - 1;', 'while (l < r) {', '  ___', '}'], ok: 'const s = nums[l] + nums[r]; if (s === t) return [l, r]; s < t ? l++ : r--;', bad1: 'l++; r--;', bad2: 'if (nums[l] + nums[r] < t) r--; else l++;' },
      { title: 'Min Steps DP', stmt: 'Find min cost to climb stairs from 0 or 1.', sample: '[10,15,20] -> 15', tpl: ['let a = cost[0], b = cost[1];', 'for (let i = 2; i < cost.length; i++) {', '  ___', '}'], ok: 'const next = cost[i] + Math.min(a, b); a = b; b = next;', bad1: 'a = b; b = cost[i];', bad2: 'b += cost[i];' },
    ][i % 4]!;
    return {
      id: `alg-${num}`,
      title: `${base.title} #${Math.floor(i / 4) + 1}`,
      topic: topics[i % topics.length]!,
      difficulty: diffs[i % diffs.length]!,
      mode: 'fill',
      statement: base.stmt,
      sampleIO: base.sample,
      constraints: 'n <= 1e5',
      complexity: 'O(n) time',
      template: base.tpl,
      options: [
        { code: base.ok, verdict: 'AC', runtimeMs: 12 + (i % 8), note: 'Maintains the optimal loop invariant.' },
        { code: base.bad1, verdict: 'WA', failTestIndex: 1, runtimeMs: 11, note: 'Breaks on edge case order.' },
        { code: base.bad2, verdict: 'TLE', failTestIndex: 3, runtimeMs: 1850, note: 'Wrong update fails scale case.' },
      ],
      tests: stdTests(['sample', 'ok'], ['edge', 'ok'], ['dup', 'ok'], ['1e5', 'ok']),
      rivals: [{ name: 'Asha', ms: 15 }, { name: 'Leo', ms: 24 }, { name: 'Zed', ms: 38 }],
    };
  }),
];
