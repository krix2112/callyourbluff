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
