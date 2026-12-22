import type { TaskDifficulty } from '../systems/Scoring';

export interface RegexDuelItem {
  id: string;
  title: string;
  difficulty: TaskDifficulty;
  match: readonly string[];
  avoid: readonly string[];
  options: readonly [string, string, string];
  answerIdx: 0 | 1 | 2;
  explanation: string;
}

export const REGEX_DUELS: readonly RegexDuelItem[] = [
  { id: 'rx-1', title: 'Digits only', difficulty: 'easy', match: ['42', '007', '9000'], avoid: ['4a', 'abc', ''], options: ['^\\d+$', '\\d', '^[a-z]+$'], answerIdx: 0, explanation: 'Anchors ^ and $ force the entire string to be digits.' },
  { id: 'rx-2', title: 'Lower hex color', difficulty: 'easy', match: ['#fff', '#09af', '#a1b2c3'], avoid: ['fff', '#zzz', '#12'], options: ['^#[0-9a-f]{3,6}$', '#\\w+', '^[0-9]+$'], answerIdx: 0, explanation: 'Matches # followed by 3 to 6 hex chars.' },
  { id: 'rx-3', title: 'Semantic version', difficulty: 'medium', match: ['1.0.0', '2.14.3'], avoid: ['1.0', 'v1.0.0', '1.a.0'], options: ['^\\d+\\.\\d+\\.\\d+$', '\\d.\\d.\\d', '^v\\d+$'], answerIdx: 0, explanation: 'Escaped dots match literal periods between digits.' },
  { id: 'rx-4', title: 'EDU email', difficulty: 'easy', match: ['a@mit.edu', 'bob@uni.edu'], avoid: ['a@mit.com', '@uni.edu'], options: ['^[^@\\s]+@[^@\\s]+\\.edu$', '.+@.+.com', '^\\w+@edu$'], answerIdx: 0, explanation: 'Requires non-empty local and domain ending with .edu.' },
  { id: 'rx-5', title: 'ISO date', difficulty: 'medium', match: ['2026-12-22', '2025-01-09'], avoid: ['26-12-22', '2026/12/22'], options: ['^\\d{4}-\\d{2}-\\d{2}$', '^\\d+-\\d+$', '\\d{2}/\\d{2}'], answerIdx: 0, explanation: 'Exact quantifier lengths enforce YYYY-MM-DD.' },
  { id: 'rx-6', title: 'JS comment', difficulty: 'easy', match: ['// hi', '//TODO'], avoid: ['/ hi', 'http://a'], options: ['^//.*$', '//', '^/\\*'], answerIdx: 0, explanation: 'Anchoring at start rejects URLs containing //.' },
  { id: 'rx-7', title: 'Snake case', difficulty: 'medium', match: ['my_var', 'user_id_2'], avoid: ['MyVar', 'a-b', '_lead'], options: ['^[a-z][a-z0-9_]*$', '^[A-Z_]+$', '\\w+'], answerIdx: 0, explanation: 'Must start lowercase and use only lowercase/digits/_.' },
  { id: 'rx-8', title: 'HTTP(S) URL', difficulty: 'easy', match: ['http://a.io', 'https://x.dev'], avoid: ['ftp://a.io', 'http:/a'], options: ['^https?://.+', '^http://', '://'], answerIdx: 0, explanation: 'Optional s? accepts both http and https.' },
  { id: 'rx-9', title: 'IPv4 octet-like', difficulty: 'hard', match: ['127.0.0.1', '10.0.0.5'], avoid: ['127.0.1', '1.2.3.4.5', 'a.b.c.d'], options: ['^(\\d{1,3}\\.){3}\\d{1,3}$', '^\\d+\\.\\d+$', '\\d{1,3}'], answerIdx: 0, explanation: 'Three dotted digit groups plus a fourth.' },
  { id: 'rx-10', title: 'Even length a/b', difficulty: 'hard', match: ['ab', 'aabb', ''], avoid: ['a', 'aba', 'abc'], options: ['^([ab]{2})*$', '^[ab]+$', '^[ab]{2}$'], answerIdx: 0, explanation: 'Repeating pairs guarantees even length.' },
  { id: 'rx-11', title: 'HTML tag open', difficulty: 'medium', match: ['<div>', '<h1>'], avoid: ['</div>', '< >', 'div'], options: ['^<[a-z0-9]+>$', '^<.*>$', '</[a-z]+>'], answerIdx: 0, explanation: 'Excludes closing slash and whitespace.' },
  { id: 'rx-12', title: 'Zip 5 digits', difficulty: 'easy', match: ['94107', '10001'], avoid: ['9410', '941078', '94a07'], options: ['^\\d{5}$', '^\\d{5}', '\\d+'], answerIdx: 0, explanation: 'Both ^ and $ prevent matching 6-digit strings.' },
  { id: 'rx-13', title: 'Hashtag word', difficulty: 'medium', match: ['#ship', '#dev_26'], avoid: ['#', 'ship', '#a b'], options: ['^#\\w+$', '^#.*$', '\\w+'], answerIdx: 0, explanation: 'Requires # followed by 1+ word chars with no spaces.' },
  { id: 'rx-14', title: 'Binary byte', difficulty: 'hard', match: ['01011010', '11110000'], avoid: ['0101', '01011012'], options: ['^[01]{8}$', '^[01]+$', '^\\d{8}$'], answerIdx: 0, explanation: 'Character class [01] rejects digits 2-9.' },
  { id: 'rx-15', title: 'Git feat commit', difficulty: 'medium', match: ['feat: login', 'feat(ui): btn'], avoid: ['fix: bug', 'feat login'], options: ['^feat(\\([^)]+\\))?: .+', '^feat.*', '^fix: .+'], answerIdx: 0, explanation: 'Conventional commit allows optional scope before colon.' },
];

export interface SqlPuzzle {
  id: string;
  title: string;
  difficulty: TaskDifficulty;
  schema: string;
  goal: string;
  targetPreview: string;
  options: readonly [string, string, string];
  answerIdx: 0 | 1 | 2;
  explanation: string;
}

export const SQL_PUZZLES: readonly SqlPuzzle[] = [
  { id: 'sq-1', title: 'Active users', difficulty: 'easy', schema: 'users(id, name, active)', goal: 'List names of active users.', targetPreview: 'name: Anaya, Toby', options: ['SELECT name FROM users WHERE active = 1;', 'SELECT * FROM users;', 'DELETE FROM users WHERE active = 0;'], answerIdx: 0, explanation: 'Filter with WHERE and project only name.' },
  { id: 'sq-2', title: 'Top 3 scores', difficulty: 'easy', schema: 'scores(team, pts)', goal: 'Highest 3 teams by pts.', targetPreview: '1. Crew 980  2. Bits 860 ...', options: ['SELECT team, pts FROM scores ORDER BY pts DESC LIMIT 3;', 'SELECT team, pts FROM scores ORDER BY pts ASC LIMIT 3;', 'SELECT COUNT(*) FROM scores;'], answerIdx: 0, explanation: 'DESC sorts highest first; LIMIT 3 keeps top 3.' },
  { id: 'sq-3', title: 'Open bugs count', difficulty: 'easy', schema: 'bugs(id, status)', goal: 'Count rows where status is open.', targetPreview: 'count: 4', options: ["SELECT COUNT(*) FROM bugs WHERE status = 'open';", 'SELECT SUM(id) FROM bugs;', 'SELECT status FROM bugs;'], answerIdx: 0, explanation: 'COUNT(*) aggregates matching rows.' },
  { id: 'sq-4', title: 'Tasks per room', difficulty: 'medium', schema: 'tasks(id, room)', goal: 'Total tasks grouped by room.', targetPreview: 'Code Lab: 5 | ML Lab: 3', options: ['SELECT room, COUNT(*) FROM tasks GROUP BY room;', 'SELECT room FROM tasks ORDER BY id;', 'SELECT COUNT(room) FROM tasks;'], answerIdx: 0, explanation: 'GROUP BY buckets counts per room.' },
  { id: 'sq-5', title: 'Distinct roles', difficulty: 'easy', schema: 'crew(id, role)', goal: 'Unique roles without duplicates.', targetPreview: 'backend, frontend, ml', options: ['SELECT DISTINCT role FROM crew;', 'SELECT role FROM crew LIMIT 1;', 'SELECT ALL role FROM crew;'], answerIdx: 0, explanation: 'DISTINCT deduplicates values.' },
  { id: 'sq-6', title: 'Inner join orders', difficulty: 'medium', schema: 'users(id,name), orders(id,user_id,amt)', goal: 'Names with order amounts.', targetPreview: 'Mina: 45 | Devon: 20', options: ['SELECT u.name, o.amt FROM users u JOIN orders o ON u.id = o.user_id;', 'SELECT name, amt FROM users;', 'SELECT * FROM orders GROUP BY amt;'], answerIdx: 0, explanation: 'JOIN matches foreign key user_id to users.id.' },
  { id: 'sq-7', title: 'Rooms with >2 bugs', difficulty: 'hard', schema: 'bugs(id, room)', goal: 'Rooms having more than 2 bugs.', targetPreview: 'Server Room: 4', options: ['SELECT room, COUNT(*) FROM bugs GROUP BY room HAVING COUNT(*) > 2;', 'SELECT room FROM bugs WHERE COUNT(*) > 2;', 'SELECT room FROM bugs LIMIT 2;'], answerIdx: 0, explanation: 'Use HAVING (not WHERE) to filter aggregates.' },
  { id: 'sq-8', title: 'Missing emails', difficulty: 'easy', schema: 'leads(id, email)', goal: 'Rows where email is NULL.', targetPreview: 'id: 7, 12', options: ['SELECT id FROM leads WHERE email IS NULL;', 'SELECT id FROM leads WHERE email = NULL;', 'SELECT id FROM leads WHERE email = "";'], answerIdx: 0, explanation: 'SQL NULL comparisons require IS NULL.' },
  { id: 'sq-9', title: 'Average latency', difficulty: 'medium', schema: 'reqs(id, ms, ok)', goal: 'Avg ms of ok=1 requests.', targetPreview: 'avg_ms: 42.5', options: ['SELECT AVG(ms) FROM reqs WHERE ok = 1;', 'SELECT MAX(ms) FROM reqs;', 'SELECT SUM(ms) FROM reqs WHERE ok = 0;'], answerIdx: 0, explanation: 'AVG computes mean over filtered rows.' },
  { id: 'sq-10', title: 'Prefix search', difficulty: 'medium', schema: 'items(id, title)', goal: 'Titles starting with "API".', targetPreview: 'API Gateway, API Docs', options: ["SELECT title FROM items WHERE title LIKE 'API%';", "SELECT title FROM items WHERE title = 'API';", "SELECT title FROM items WHERE title LIKE '%API';"], answerIdx: 0, explanation: 'Trailing % matches any suffix after API.' },
  { id: 'sq-11', title: 'Update status', difficulty: 'easy', schema: 'deploys(id, state)', goal: 'Mark deploy #9 as live.', targetPreview: 'Row 9 -> live', options: ["UPDATE deploys SET state = 'live' WHERE id = 9;", "UPDATE deploys SET state = 'live';", "INSERT INTO deploys VALUES (9, 'live');"], answerIdx: 0, explanation: 'Always include WHERE so you do not overwrite every row!' },
  { id: 'sq-12', title: 'Price range', difficulty: 'easy', schema: 'shop(name, cost)', goal: 'Items costing 50 to 150.', targetPreview: 'Flask 100 | Hat 120', options: ['SELECT name FROM shop WHERE cost BETWEEN 50 AND 150;', 'SELECT name FROM shop WHERE cost > 150;', 'SELECT name FROM shop WHERE cost < 50;'], answerIdx: 0, explanation: 'BETWEEN is inclusive on both ends.' },
  { id: 'sq-13', title: 'Unassigned tasks', difficulty: 'hard', schema: 'tasks(id, title), runs(task_id)', goal: 'Tasks with no matching run.', targetPreview: 'Deploy Staging', options: ['SELECT t.title FROM tasks t LEFT JOIN runs r ON t.id = r.task_id WHERE r.task_id IS NULL;', 'SELECT t.title FROM tasks t JOIN runs r ON t.id = r.task_id;', 'SELECT title FROM tasks LIMIT 0;'], answerIdx: 0, explanation: 'LEFT JOIN + IS NULL finds orphan rows.' },
  { id: 'sq-14', title: 'Role whitelist', difficulty: 'medium', schema: 'crew(name, role)', goal: 'Only ml or ops members.', targetPreview: 'Mina, Devon', options: ["SELECT name FROM crew WHERE role IN ('ml', 'ops');", "SELECT name FROM crew WHERE role = 'ml' AND role = 'ops';", "SELECT name FROM crew WHERE role != 'ml';"], answerIdx: 0, explanation: 'A single row cannot equal both ml AND ops.' },
  { id: 'sq-15', title: 'Second page', difficulty: 'hard', schema: 'logs(id, msg)', goal: 'Rows 11..20 newest first.', targetPreview: '10 rows skipped 10', options: ['SELECT msg FROM logs ORDER BY id DESC LIMIT 10 OFFSET 10;', 'SELECT msg FROM logs LIMIT 10;', 'SELECT msg FROM logs ORDER BY id ASC OFFSET 20;'], answerIdx: 0, explanation: 'OFFSET 10 skips the first page of 10 rows.' },
];

export interface MergeConflictItem {
  id: string;
  file: string;
  difficulty: TaskDifficulty;
  requirement: string;
  ours: string;
  theirs: string;
  correct: 'ours' | 'theirs' | 'both';
  explanation: string;
}

export const MERGE_CONFLICTS: readonly MergeConflictItem[] = [
  { id: 'mg-1', file: 'api.ts', difficulty: 'easy', requirement: 'Must keep AbortController timeout', ours: 'fetch(url, { signal: ctrl.signal })', theirs: 'fetch(url)', correct: 'ours', explanation: 'Dropping the signal risks hung requests.' },
  { id: 'mg-2', file: 'auth.ts', difficulty: 'easy', requirement: 'Must hash password before saving', ours: 'save(password)', theirs: 'save(await hash(password))', correct: 'theirs', explanation: 'Never store plaintext passwords.' },
  { id: 'mg-3', file: 'hud.ts', difficulty: 'easy', requirement: 'Keep both score text AND combo badge', ours: 'hud.showScore();', theirs: 'hud.showCombo();', correct: 'both', explanation: 'Both independent UI features belong together.' },
  { id: 'mg-4', file: 'sort.ts', difficulty: 'medium', requirement: 'Sort numbers numerically descending', ours: 'arr.sort()', theirs: 'arr.sort((a,b)=>b-a)', correct: 'theirs', explanation: 'Numeric comparator avoids string order.' },
  { id: 'mg-5', file: 'cache.ts', difficulty: 'medium', requirement: 'Safely parse localStorage JSON', ours: 'try { return JSON.parse(s); } catch { return {}; }', theirs: 'return JSON.parse(s);', correct: 'ours', explanation: 'Uncaught parse errors crash startup.' },
  { id: 'mg-6', file: 'index.css', difficulty: 'easy', requirement: 'Keep pixel art crisp with no blur', ours: 'image-rendering: pixelated;', theirs: 'filter: blur(1px);', correct: 'ours', explanation: 'Pixel rendering needs nearest-neighbor.' },
  { id: 'mg-7', file: 'config.ts', difficulty: 'medium', requirement: 'Read key from env, never hardcode', ours: 'const KEY = "AIzaSy-REAL";', theirs: 'const KEY = process.env.AI_API_KEY;', correct: 'theirs', explanation: 'Never commit secrets into git.' },
  { id: 'mg-8', file: 'routes.ts', difficulty: 'medium', requirement: 'Serve both /health and /metrics', ours: 'app.get("/health", ok);', theirs: 'app.get("/metrics", stats);', correct: 'both', explanation: 'Monitoring needs both endpoints.' },
  { id: 'mg-9', file: 'loop.ts', difficulty: 'hard', requirement: 'Await uploads sequentially without race', ours: 'items.forEach(async x => await up(x));', theirs: 'for (const x of items) await up(x);', correct: 'theirs', explanation: 'forEach ignores returned Promises.' },
  { id: 'mg-10', file: 'db.ts', difficulty: 'hard', requirement: 'Prevent SQL injection on user search', ours: 'db.query("SELECT * FROM u WHERE n=?", [q])', theirs: 'db.query(`SELECT * FROM u WHERE n=${q}`)', correct: 'ours', explanation: 'Parameterized queries block injection.' },
  { id: 'mg-11', file: 'cors.ts', difficulty: 'medium', requirement: 'Restrict CORS to app origin', ours: 'origin: "*"', theirs: 'origin: "https://crew.app"', correct: 'theirs', explanation: 'Avoid wildcard CORS on credentialed APIs.' },
  { id: 'mg-12', file: 'score.ts', difficulty: 'easy', requirement: 'Clamp score >= 0 and log mistake', ours: 'score = Math.max(0, score - p);', theirs: 'mistakeLog.record(err);', correct: 'both', explanation: 'Both clamping and logging are required.' },
  { id: 'mg-13', file: 'state.ts', difficulty: 'hard', requirement: 'Avoid mutating shared React/UI state', ours: 'state.items.push(x);', theirs: 'state = { ...state, items: [...state.items, x] };', correct: 'theirs', explanation: 'Immutable update triggers reliable rerenders.' },
  { id: 'mg-14', file: 'btn.tsx', difficulty: 'easy', requirement: 'Preserve accessible button label', ours: '<button>X</button>', theirs: '<button aria-label="Close">X</button>', correct: 'theirs', explanation: 'Screen readers need descriptive aria-label.' },
  { id: 'mg-15', file: 'retry.ts', difficulty: 'hard', requirement: 'Back off 20s on HTTP 429', ours: 'if (r.status === 429) wait(20000);', theirs: 'while (r.status === 429) retryNow();', correct: 'ours', explanation: 'Tight retry loops amplify outages.' },
];

export interface BigOItem {
  id: string;
  difficulty: TaskDifficulty;
  snippet: string;
  answer: 'O(1)' | 'O(log n)' | 'O(n)' | 'O(n log n)' | 'O(n^2)';
  explanation: string;
}

export const BIGO_ITEMS: readonly BigOItem[] = [
  { id: 'bo-1', difficulty: 'easy', snippet: 'return arr[0] + arr[arr.length - 1];', answer: 'O(1)', explanation: 'Two constant-time array reads.' },
  { id: 'bo-2', difficulty: 'easy', snippet: 'for (let i = 0; i < n; i++) sum += a[i];', answer: 'O(n)', explanation: 'Single linear pass.' },
  { id: 'bo-3', difficulty: 'easy', snippet: 'for (i=0;i<n;i++) for (j=0;j<n;j++) c++;', answer: 'O(n^2)', explanation: 'Nested full loops multiply.' },
  { id: 'bo-4', difficulty: 'easy', snippet: 'while (n > 1) n = Math.floor(n / 2);', answer: 'O(log n)', explanation: 'Halving each step gives log2(n).' },
  { id: 'bo-5', difficulty: 'medium', snippet: 'arr.sort((a, b) => a - b);', answer: 'O(n log n)', explanation: 'Comparison sorting lower bound.' },
  { id: 'bo-6', difficulty: 'medium', snippet: 'map.get(key);', answer: 'O(1)', explanation: 'Average hash-map lookup.' },
  { id: 'bo-7', difficulty: 'medium', snippet: 'for (i=0;i<n;i++) binarySearch(arr, i);', answer: 'O(n log n)', explanation: 'n iterations of log n search.' },
  { id: 'bo-8', difficulty: 'medium', snippet: 'for (i=0;i<n;i++) for (j=i+1;j<n;j++) chk(i,j);', answer: 'O(n^2)', explanation: 'n(n-1)/2 pairs still scale quadratically.' },
  { id: 'bo-9', difficulty: 'easy', snippet: 'for (let i = 0; i < 1000; i++) x++;', answer: 'O(1)', explanation: 'Fixed constant loop independent of n.' },
  { id: 'bo-10', difficulty: 'hard', snippet: 'for (i=1;i<n;i*=2) for (j=0;j<n;j++) c++;', answer: 'O(n log n)', explanation: 'Outer log n times inner n.' },
  { id: 'bo-11', difficulty: 'hard', snippet: 'function f(n){ if(n<=1)return; f(n/2); }', answer: 'O(log n)', explanation: 'Single recursive halving branch.' },
  { id: 'bo-12', difficulty: 'hard', snippet: 'function f(n){ if(n<=1)return; f(n/2); f(n/2); }', answer: 'O(n)', explanation: 'Master theorem: 2 subproblems of size n/2 = n leaves.' },
  { id: 'bo-13', difficulty: 'medium', snippet: 'for (x of a) set.add(x);', answer: 'O(n)', explanation: 'n amortized O(1) insertions.' },
  { id: 'bo-14', difficulty: 'hard', snippet: 'for (i=1;i<n;i*=3) sum += i;', answer: 'O(log n)', explanation: 'Multiplying by 3 grows logarithmically.' },
  { id: 'bo-15', difficulty: 'medium', snippet: 'mergeSort(nums);', answer: 'O(n log n)', explanation: 'Divide and conquer in log n levels of O(n).' },
];

export interface SecurityCase {
  id: string;
  title: string;
  difficulty: TaskDifficulty;
  vulnType: string;
  snippet: string;
  options: readonly [string, string, string];
  answerIdx: 0 | 1 | 2;
  explanation: string;
}

export const SECURITY_CASES: readonly SecurityCase[] = [
  { id: 'sec-1', title: 'SQL Injection', difficulty: 'easy', vulnType: 'SQLi', snippet: 'db.query("SELECT * FROM users WHERE name=\'" + q + "\'")', options: ['Use parameterized query: WHERE name = ?', 'Lowercase q first', 'Use double quotes'], answerIdx: 0, explanation: 'Bound parameters separate code from data.' },
  { id: 'sec-2', title: 'DOM XSS', difficulty: 'easy', vulnType: 'XSS', snippet: 'el.innerHTML = userComment;', options: ['Use el.textContent = userComment;', 'Wrap in <span>', 'Call trim()'], answerIdx: 0, explanation: 'textContent prevents HTML/script execution.' },
  { id: 'sec-3', title: 'Hardcoded Secret', difficulty: 'easy', vulnType: 'Secrets', snippet: 'const API_KEY = "sk-live-98765";', options: ['Move to server env var', 'Base64 encode it', 'Rename variable to foo'], answerIdx: 0, explanation: 'Encoding is reversible; keep secrets server-side.' },
  { id: 'sec-4', title: 'Open CORS', difficulty: 'medium', vulnType: 'CORS', snippet: 'Access-Control-Allow-Origin: * (with credentials)', options: ['Allowlist exact trusted origin', 'Use HTTP instead of HTTPS', 'Ignore preflight'], answerIdx: 0, explanation: 'Never pair wildcard origins with credentials.' },
  { id: 'sec-5', title: 'Eval Execution', difficulty: 'easy', vulnType: 'RCE', snippet: 'return eval(userFormula);', options: ['Use safe data-driven parser', 'Check string length < 20', 'Wrap eval in try/catch'], answerIdx: 0, explanation: 'eval executes arbitrary JS with full privileges.' },
  { id: 'sec-6', title: 'Weak Hash', difficulty: 'medium', vulnType: 'Crypto', snippet: 'const hash = md5(password);', options: ['Use Argon2/bcrypt with salt', 'MD5 twice', 'Store reversed string'], answerIdx: 0, explanation: 'Fast unsalted hashes fall instantly to GPUs.' },
  { id: 'sec-7', title: 'Path Traversal', difficulty: 'hard', vulnType: 'LFI', snippet: 'fs.readFile("/uploads/" + req.query.file)', options: ['Resolve + verify path stays inside /uploads', 'Append .txt', 'Use sync read'], answerIdx: 0, explanation: 'Blocks ../../etc/passwd escapes.' },
  { id: 'sec-8', title: 'Missing Rate Limit', difficulty: 'medium', vulnType: 'DoS', snippet: 'app.post("/api/ai", callGemini);', options: ['Queue + rate limit + 429 backoff', 'Increase server RAM', 'Log full prompts'], answerIdx: 0, explanation: 'Throttling protects quota and stability.' },
  { id: 'sec-9', title: 'Client Price Trust', difficulty: 'medium', vulnType: 'Logic', snippet: 'chargeCard(req.body.totalPrice);', options: ['Recompute total server-side from catalog', 'Validate totalPrice > 0', 'Hide price input'], answerIdx: 0, explanation: 'Attackers can tamper with request payloads.' },
  { id: 'sec-10', title: 'Sensitive Logs', difficulty: 'easy', vulnType: 'Logging', snippet: 'console.log("login", req.body);', options: ['Redact tokens/passwords/PII', 'Log in uppercase', 'Log to localStorage'], answerIdx: 0, explanation: 'Passwords must never appear in logs.' },
  { id: 'sec-11', title: 'ReDoS Pattern', difficulty: 'hard', vulnType: 'ReDoS', snippet: '/^(a+)+$/.test(userInput)', options: ['Simplify to /^a+$/ + cap input length', 'Add /g flag', 'Add /i flag'], answerIdx: 0, explanation: 'Nested quantifiers cause exponential backtracking.' },
  { id: 'sec-12', title: 'Missing Auth Check', difficulty: 'medium', vulnType: 'IDOR', snippet: 'app.delete("/posts/:id", delPost);', options: ['Verify session user owns post :id', 'Use UUID only', 'Hide delete button'], answerIdx: 0, explanation: 'Always enforce ownership on the server.' },
  { id: 'sec-13', title: 'Insecure Cookie', difficulty: 'hard', vulnType: 'Session', snippet: 'res.cookie("sid", id);', options: ['Set HttpOnly, Secure, SameSite=Lax', 'Prefix with _', 'Shorten sid to 4 chars'], answerIdx: 0, explanation: 'Blocks JS theft and cross-site leaks.' },
  { id: 'sec-14', title: 'Command Injection', difficulty: 'hard', vulnType: 'CmdInj', snippet: 'exec("ping " + host);', options: ['Use execFile("ping", [host]) + allowlist', 'Strip spaces only', 'Run as root'], answerIdx: 0, explanation: 'Argument arrays prevent shell metacharacter injection.' },
  { id: 'sec-15', title: 'Prototype Pollution', difficulty: 'hard', vulnType: 'Proto', snippet: 'target[userKey] = userVal;', options: ['Block __proto__/constructor/prototype keys', 'Convert to JSON', 'Use var'], answerIdx: 0, explanation: 'Protects Object.prototype from tampering.' },
];

export interface UnitTestCase {
  id: string;
  title: string;
  difficulty: TaskDifficulty;
  fnCode: string;
  bugSummary: string;
  tests: readonly [string, string, string];
  killerIdx: 0 | 1 | 2;
}

export const UNITTEST_CASES: readonly UnitTestCase[] = [
  { id: 'ut-1', title: 'Max number', difficulty: 'easy', fnCode: 'let best = 0; for (x of a) if (x > best) best = x; return best;', bugSummary: 'Fails all-negative arrays', tests: ['max([1, 5, 2]) === 5', 'max([-9, -2, -5]) === -2', 'max([0, 3]) === 3'], killerIdx: 1 },
  { id: 'ut-2', title: 'Sum loop', difficulty: 'easy', fnCode: 'for (i = 0; i <= a.length; i++) s += a[i];', bugSummary: 'Reads undefined at length', tests: ['sum([]) === 0', 'sum([1, 2])', 'Both catch NaN!'], killerIdx: 2 },
  { id: 'ut-3', title: 'Numeric sort', difficulty: 'easy', fnCode: 'return [...a].sort();', bugSummary: 'Lexicographic sort', tests: ['sort([1, 2, 3])', 'sort([2, 10, 1]) === [1, 2, 10]', 'sort([9])'], killerIdx: 1 },
  { id: 'ut-4', title: 'Adult check', difficulty: 'easy', fnCode: 'return age > 18;', bugSummary: 'Excludes exact boundary 18', tests: ['isAdult(20) === true', 'isAdult(12) === false', 'isAdult(18) === true'], killerIdx: 2 },
  { id: 'ut-5', title: 'Divide zero', difficulty: 'easy', fnCode: 'return a / b;', bugSummary: 'No guard for b === 0', tests: ['div(6, 3) === 2', 'div(5, 0) throws/null', 'div(0, 4) === 0'], killerIdx: 1 },
  { id: 'ut-6', title: 'Palindrome case', difficulty: 'medium', fnCode: 'return s === [...s].reverse().join("");', bugSummary: 'Case sensitive', tests: ['pal("aba") === true', 'pal("abc") === false', 'pal("RaceCar") === true'], killerIdx: 2 },
  { id: 'ut-7', title: 'Email dot check', difficulty: 'medium', fnCode: 'return s.includes("@");', bugSummary: 'Misses missing domain', tests: ['ok("a@b.com") === true', 'ok("a@") === false', 'ok("abc") === false'], killerIdx: 1 },
  { id: 'ut-8', title: 'Leap year', difficulty: 'hard', fnCode: 'return y % 4 === 0;', bugSummary: 'Wrong on centuries', tests: ['leap(2024) === true', 'leap(2023) === false', 'leap(1900) === false'], killerIdx: 2 },
  { id: 'ut-9', title: 'Clamp max', difficulty: 'medium', fnCode: 'return x < 0 ? 0 : x;', bugSummary: 'Missing upper bound', tests: ['clamp(-5,0,10) === 0', 'clamp(5,0,10) === 5', 'clamp(25,0,10) === 10'], killerIdx: 2 },
  { id: 'ut-10', title: 'First word', difficulty: 'medium', fnCode: 'return s.split(" ")[0];', bugSummary: 'Leading spaces return empty', tests: ['first("hi there") === "hi"', 'first("  hi there") === "hi"', 'first("solo") === "solo"'], killerIdx: 1 },
  { id: 'ut-11', title: 'Unique items', difficulty: 'medium', fnCode: 'return a.filter((v,i)=>v!==a[i-1]);', bugSummary: 'Only removes adjacent dupes', tests: ['uniq([1,1,2])', 'uniq([1,2,1]) === [1,2]', 'uniq([3])'], killerIdx: 1 },
  { id: 'ut-12', title: 'Float sum', difficulty: 'hard', fnCode: 'return (a + b) === 0.3;', bugSummary: 'IEEE-754 rounding', tests: ['eq(0.1, 0.2) === true', 'eq(0, 0.3) === true', 'eq(0.5, 0.5) === false'], killerIdx: 0 },
  { id: 'ut-13', title: 'Null name', difficulty: 'easy', fnCode: 'return user.name.trim();', bugSummary: 'Crashes if name is null', tests: ['fmt({name:" Jo "})', 'fmt({name:null})', 'fmt({name:"A"})'], killerIdx: 1 },
  { id: 'ut-14', title: 'Percent cap', difficulty: 'medium', fnCode: 'return Math.round(n / d * 100);', bugSummary: 'NaN when d === 0', tests: ['pct(1,4)===25', 'pct(2,2)===100', 'pct(0,0)===0'], killerIdx: 2 },
  { id: 'ut-15', title: 'Reverse slice', difficulty: 'hard', fnCode: 'return arr.reverse().slice(0,2);', bugSummary: 'Mutates caller array', tests: ['check len===2', 'expect original arr unchanged', 'check arr=[]'], killerIdx: 1 },
];

export interface CircuitPuzzle {
  id: string;
  title: string;
  difficulty: TaskDifficulty;
  expr: string;
  inputs: readonly string[];
  target: 0 | 1;
  evalFn: (v: Record<string, boolean>) => boolean;
}

export const CIRCUIT_PUZZLES: readonly CircuitPuzzle[] = [
  { id: 'cir-1', title: 'Dual Lock', difficulty: 'easy', expr: 'A AND B', inputs: ['A', 'B'], target: 1, evalFn: (v) => Boolean(v.A && v.B) },
  { id: 'cir-2', title: 'Either Alarm', difficulty: 'easy', expr: 'A OR B', inputs: ['A', 'B'], target: 1, evalFn: (v) => Boolean(v.A || v.B) },
  { id: 'cir-3', title: 'Parity Toggle', difficulty: 'easy', expr: 'A XOR B', inputs: ['A', 'B'], target: 1, evalFn: (v) => Boolean(v.A) !== Boolean(v.B) },
  { id: 'cir-4', title: 'Safe Inverter', difficulty: 'easy', expr: 'NOT (A AND B)', inputs: ['A', 'B'], target: 0, evalFn: (v) => !(v.A && v.B) },
  { id: 'cir-5', title: 'Deploy Gate', difficulty: 'medium', expr: '(A OR B) AND C', inputs: ['A', 'B', 'C'], target: 1, evalFn: (v) => Boolean((v.A || v.B) && v.C) },
  { id: 'cir-6', title: 'Alert Filter', difficulty: 'medium', expr: '(A AND B) AND NOT C', inputs: ['A', 'B', 'C'], target: 1, evalFn: (v) => Boolean(v.A && v.B && !v.C) },
  { id: 'cir-7', title: 'Failover Bus', difficulty: 'medium', expr: '(A XOR B) AND C', inputs: ['A', 'B', 'C'], target: 1, evalFn: (v) => (Boolean(v.A) !== Boolean(v.B)) && Boolean(v.C) },
  { id: 'cir-8', title: 'Zero Guard', difficulty: 'medium', expr: 'NOT (A OR B OR C)', inputs: ['A', 'B', 'C'], target: 1, evalFn: (v) => !(v.A || v.B || v.C) },
  { id: 'cir-9', title: 'Majority Vote', difficulty: 'medium', expr: 'at least 2 of (A,B,C)', inputs: ['A', 'B', 'C'], target: 1, evalFn: (v) => [v.A, v.B, v.C].filter(Boolean).length >= 2 },
  { id: 'cir-10', title: 'Parity 3-Bit', difficulty: 'hard', expr: 'A XOR B XOR C', inputs: ['A', 'B', 'C'], target: 1, evalFn: (v) => [v.A, v.B, v.C].filter(Boolean).length % 2 === 1 },
  { id: 'cir-11', title: 'Airlock Seal', difficulty: 'hard', expr: '(A AND B) XOR (C AND D)', inputs: ['A', 'B', 'C', 'D'], target: 1, evalFn: (v) => Boolean(v.A && v.B) !== Boolean(v.C && v.D) },
  { id: 'cir-12', title: 'Power Bus', difficulty: 'hard', expr: '(A OR B) AND (C OR D) AND NOT A', inputs: ['A', 'B', 'C', 'D'], target: 1, evalFn: (v) => Boolean((v.A || v.B) && (v.C || v.D) && !v.A) },
  { id: 'cir-13', title: 'Exact Two', difficulty: 'hard', expr: 'exactly 2 of (A,B,C,D)', inputs: ['A', 'B', 'C', 'D'], target: 1, evalFn: (v) => [v.A, v.B, v.C, v.D].filter(Boolean).length === 2 },
  { id: 'cir-14', title: 'NAND Core', difficulty: 'hard', expr: 'NOT (A AND B AND C AND D)', inputs: ['A', 'B', 'C', 'D'], target: 0, evalFn: (v) => !(v.A && v.B && v.C && v.D) },
  { id: 'cir-15', title: 'Reactor Safe', difficulty: 'hard', expr: 'A AND (B XOR C) AND NOT D', inputs: ['A', 'B', 'C', 'D'], target: 1, evalFn: (v) => Boolean(v.A && (Boolean(v.B) !== Boolean(v.C)) && !v.D) },
];
