export interface CodeSnippet {
  code: string;
  label: string;
}

export interface PepTalkScenario {
  prompt: string;
  options: [
    { label: string; goodReaction: string; badReaction: string },
    { label: string; goodReaction: string; badReaction: string },
    { label: string; goodReaction: string; badReaction: string },
  ];
}

export interface FeatureSpec {
  id: string;
  name: string;
  progress: number;
  morale: number;
  bugReduction: number;
  desc: string;
}

export const CODE_SNIPPETS: readonly CodeSnippet[] = [
  { code: 'git push --force', label: 'Living dangerously' },
  { code: 'npm run build', label: 'Pray to TypeScript' },
  { code: 'console.log("why")', label: 'Senior debugging' },
  { code: 'rm -rf node_modules', label: 'Fresh start ritual' },
  { code: 'git commit -m "fix"', label: 'Vague history' },
  { code: 'TODO: fix later', label: 'Future you problem' },
  { code: 'if (true) ship()', label: 'Bold architecture' },
  { code: 'try {} catch {}', label: 'Silent optimism' },
  { code: 'await sleep(1000)', label: 'Race condition fix' },
  { code: 'const x: any = 42', label: 'TS escape hatch' },
  { code: 'git stash pop', label: 'Conflict roulette' },
  { code: 'npm i --legacy', label: 'Ignore warnings' },
  { code: 'return mockData', label: 'Demo day magic' },
  { code: 'PORT=3000 npm dev', label: 'It runs locally' },
  { code: 'border: 1px red', label: 'CSS X-ray vision' },
  { code: 'curl localhost/api', label: 'Endpoint check' },
  { code: 'git reset --hard', label: 'Nuclear undo' },
  { code: 'sudo chmod 777 .', label: 'Security later' },
  { code: 'let bugs = 0', label: 'Manifesting peace' },
  { code: '// do not touch', label: 'Load-bearing line' },
  { code: 'npm audit fix', label: 'Risky upgrade' },
  { code: 'JSON.parse(text)', label: 'Fingers crossed' },
  { code: 'z-index: 999999', label: 'CSS supremacy' },
  { code: 'git diff --stat', label: 'Damage report' },
  { code: 'fetch("/api/ai")', label: 'Calling the oracle' },
  { code: 'Math.random() > 0', label: 'Unit test pass' },
  { code: 'while (coffee > 0)', label: 'Core game loop' },
  { code: 'docker compose up', label: 'Fan noise begins' },
  { code: 'throw new Vibes()', label: 'Custom exception' },
  { code: 'echo "ship it!"', label: 'Final words' },
];

export const PEP_TALK_SCENARIOS: readonly PepTalkScenario[] = [
  {
    prompt: 'Teammate: "My component just vanished into the void."',
    options: [
      { label: 'Blame CSS & laugh', goodReaction: 'They crack up: "True, z-index stole it!"', badReaction: 'They sigh: "I wish it were CSS..."' },
      { label: 'Pair-debug 5 mins', goodReaction: 'Eyes light up: "Fresh eyes! Found it!"', badReaction: '"Too fried to share a screen right now."' },
      { label: 'Drink water first', goodReaction: '"Wait, I haven\'t sipped since noon. Thanks."', badReaction: '"Water won\'t restore my git branch."' },
    ],
  },
  {
    prompt: 'Teammate: "Are we actually going to finish this?"',
    options: [
      { label: 'Fake it till demo', goodReaction: '"Honestly? Legendary plan. Let\'s mock it."', badReaction: '"That stresses me out even more!"' },
      { label: 'Show working core', goodReaction: '"Whoa, it actually looks awesome already!"', badReaction: '"Still feels miles away to me..."' },
      { label: 'Hype the trophy', goodReaction: '"YES! We are taking that sticker pack home!"', badReaction: '"Please don\'t mention judging yet."' },
    ],
  },
  {
    prompt: 'Teammate: "I broke main right before lunch."',
    options: [
      { label: 'It builds character', goodReaction: '"Haha okay, reverting now with zero shame."', badReaction: '"Not the time for LinkedIn wisdom!"' },
      { label: 'Revert together', goodReaction: '"Safe again! You saved my sanity."', badReaction: '"Wait, my local changes are mixed in..."' },
      { label: 'Call it a feature', goodReaction: '"Plot twist: chaotic UX! Morale restored."', badReaction: '"The judges definitely won\'t buy that."' },
    ],
  },
  {
    prompt: 'Teammate: "I named every variable temp2."',
    options: [
      { label: 'Ship readable later', goodReaction: '"Bless you. Momentum over perfection!"', badReaction: '"Even I can\'t read temp2_final anymore!"' },
      { label: 'Quick rename sprint', goodReaction: '"So clean! I feel 10x smarter now."', badReaction: '"Now all imports are screaming red."' },
      { label: 'Respect the chaos', goodReaction: '"Art isn\'t meant to be understood. Thanks!"', badReaction: '"Please stop encouraging my bad habits."' },
    ],
  },
];

export const WHITEBOARD_FEATURES: readonly FeatureSpec[] = [
  { id: 'auth', name: 'OAuth Login', progress: 14, morale: -4, bugReduction: 1, desc: 'Skip login, start inside app' },
  { id: 'ui-polish', name: 'UI Animations', progress: 10, morale: -6, bugReduction: 0, desc: 'Ship flat boxes, save hours' },
  { id: 'leaderboard', name: 'Cloud Ranking', progress: 16, morale: -2, bugReduction: 2, desc: 'Use localStorage, zero CORS' },
  { id: 'sound', name: 'Custom OST', progress: 9, morale: -5, bugReduction: 0, desc: 'Keep crisp retro beeps only' },
  { id: 'extra-level', name: 'Bonus Level', progress: 18, morale: -1, bugReduction: 2, desc: 'Focus 100% on Demo Day' },
];

export type PickupKind = 'energy' | 'duck' | 'pizza' | 'stack' | 'wifi';

export interface PickupDef {
  kind: PickupKind;
  label: string;
  color: string;
}

export const PICKUP_DEFS: readonly PickupDef[] = [
  { kind: 'energy', label: 'ENERGY DRINK (+E)', color: '#ffcd75' },
  { kind: 'duck', label: 'RUBBER DUCK (-1 BUG)', color: '#a7f070' },
  { kind: 'pizza', label: 'PIZZA SLICE (+M)', color: '#ef7d57' },
  { kind: 'stack', label: 'STACK OVERFLOW (+P)', color: '#41a6f6' },
  { kind: 'wifi', label: 'WIFI ROUTER (SHIELD)', color: '#73eff7' },
];

export interface RunModifier {
  id: 'normal' | 'coffee-shortage' | 'chatty-teammate' | 'flaky-wifi' | 'bugs-hard' | 'caffeine-rush';
  name: string;
  short: string;
  desc: string;
  scoreMult: number;
}

export const RUN_MODIFIERS: readonly RunModifier[] = [
  { id: 'coffee-shortage', name: 'Coffee Shortage', short: 'NO BEAN', desc: 'Coffee cooldown x2, less energy', scoreMult: 1.25 },
  { id: 'chatty-teammate', name: 'Chatty Teammate', short: 'CHATTY', desc: 'Extra morale, slightly more energy use', scoreMult: 1.15 },
  { id: 'flaky-wifi', name: 'Flaky WiFi', short: 'BAD WIFI', desc: 'Crises happen 18% faster', scoreMult: 1.3 },
  { id: 'bugs-hard', name: 'Hard Mode: Bugs x1.5', short: 'BUG x1.5', desc: 'More bugs spawn, bigger score mult', scoreMult: 1.5 },
  { id: 'caffeine-rush', name: 'Caffeine Rush', short: 'FAST', desc: 'Move 18% faster, +1 bug risk on miss', scoreMult: 1.2 },
];

export interface SprintQuestDef {
  id: string;
  title: string;
  goal: number;
  rewardScore: number;
  rewardMorale?: number;
  rewardEnergy?: number;
  rewardProgress?: number;
  rewardBugs?: number;
}

export const SPRINT_QUESTS: readonly SprintQuestDef[] = [
  { id: 'perfect-coffee-2', title: 'Perfect brew twice', goal: 2, rewardScore: 450, rewardEnergy: 15 },
  { id: 'deploy-1', title: 'Deploy successfully', goal: 1, rewardScore: 400, rewardProgress: 8 },
  { id: 'fix-bugs-3', title: 'Clear/squash 3 bugs', goal: 3, rewardScore: 500, rewardMorale: 10 },
  { id: 'cut-clean', title: 'Cut feature & keep M>=50', goal: 1, rewardScore: 380, rewardProgress: 6 },
  { id: 'collect-2', title: 'Grab 2 floor pickups', goal: 2, rewardScore: 350, rewardEnergy: 10 },
  { id: 'perfect-code-2', title: '2 perfect code sprints', goal: 2, rewardScore: 480, rewardBugs: -1 },
  { id: 'crisis-2', title: 'Survive 2 crises', goal: 2, rewardScore: 420, rewardMorale: 8 },
];

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'zero-bugs-hero', title: 'Zero Bugs Hero', desc: 'Reach Demo Day with 0 bugs', icon: 'Z' },
  { id: 'coffee-addict', title: 'Coffee Addict', desc: 'Brew coffee 10 times across runs', icon: 'C' },
  { id: 'ruthless-pm', title: 'Ruthless PM', desc: 'Cut 3 features in a single run', icon: 'X' },
  { id: 'smooth-talker', title: 'Smooth Talker', desc: 'AI praised a typed crisis move', icon: 'S' },
  { id: 'survivor', title: 'Survivor', desc: 'Hit 0 energy and recover', icon: '!' },
  { id: 'perfect-demo', title: 'Perfect Demo', desc: 'Earn rank S or secret ending', icon: '*' },
  { id: 'combo-king', title: 'Combo King', desc: 'Reach a x5 combo multiplier', icon: '5' },
  { id: 'bug-squasher', title: 'Bug Squasher', desc: 'Squash 5 floor bugs', icon: 'B' },
  { id: 'pizza-party', title: 'Pizza Party', desc: 'Collect a pizza slice', icon: 'P' },
  { id: 'quest-master', title: 'Sprint Champ', desc: 'Complete 3 sprint quests in a run', icon: 'Q' },
  { id: 'mentor-gambler', title: 'Scope Gambler', desc: 'Accept the Mentor Visit gamble', icon: 'M' },
  { id: 'shipped-prod', title: 'Production Ready', desc: 'Unlock the VC cameo secret ending', icon: 'V' },
];

export const PANIC_LINES: readonly string[] = [
  'Ctrl+Z! CTRL+Z! OH THANK GOODNESS!',
  'Blamed DNS and sprinted away!',
  'Hid the red error banner under a modal!',
  'Restarted the laptop and prayed twice!',
  'Turned the bug into a "beta feature"!',
];

export const CLOCK_JOKES: readonly string[] = [
  'Clock: "Deadlines are a social construct."',
  'Clock: "It is always 5 mins before demo."',
  'Clock: "Stop poking me and push to main."',
  'Clock: "Time flies when npm hangs."',
];

export const INTRO_CARDS: ReadonlyArray<{ title: string; line: string; accent: string }> = [
  { title: '11:45 AM — KICKOFF', line: 'Welcome, {NAME}. Six hours until Demo Day. Your team has one laptop, half a plan, and a dream.', accent: '#ffcd75' },
  { title: '01:00 PM — REALITY', line: 'The repo is alive, the coffee machine is loud, and scope creep is already knocking at the door.', accent: '#41a6f6' },
  { title: '03:30 PM — PANIC', line: 'Every station is a skill challenge. Build combos, grab pickups, finish quests, and squash floor bugs.', accent: '#ef7d57' },
  { title: '05:45 PM — SHOWTIME', line: 'Impress The Judge in 3 escalating phases. Hit 95+ progress with 0 bugs for a secret surprise!', accent: '#a7f070' },
];
