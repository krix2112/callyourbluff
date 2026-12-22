import { PALETTE } from '../config/palette';

export type CrewRoleId = 'backend' | 'frontend' | 'ml' | 'systems' | 'product';
export type HatId = 'none' | 'cap' | 'beanie' | 'headphones' | 'visor' | 'crown';
export type AccessoryId = 'none' | 'glasses' | 'scarf' | 'badge' | 'mug';

export interface RoleSpec {
  id: CrewRoleId;
  label: string;
  short: string;
  desc: string;
  preferredDesks: readonly DeskType[];
  accentHex: string;
}

export type DeskType = 'debug' | 'algo' | 'ml' | 'api' | 'design' | 'deploy' | 'pitch';

export const CREW_ROLES: readonly RoleSpec[] = [
  { id: 'backend', label: 'Backend Dev', short: 'BE', desc: '+25% API & Debug desks', preferredDesks: ['api', 'debug'], accentHex: '#4db8ff' },
  { id: 'frontend', label: 'UI Engineer', short: 'FE', desc: '+25% Design & Debug desks', preferredDesks: ['design', 'debug'], accentHex: '#e67eb5' },
  { id: 'ml', label: 'ML Tinkerer', short: 'ML', desc: '+25% ML Lab & Algo desks', preferredDesks: ['ml', 'algo'], accentHex: '#a7f070' },
  { id: 'systems', label: 'DevOps Lead', short: 'OPS', desc: '+25% Server & Algo desks', preferredDesks: ['deploy', 'algo'], accentHex: '#73eff7' },
  { id: 'product', label: 'Pitch Lead', short: 'PM', desc: '+25% Pitch & Design desks', preferredDesks: ['pitch', 'design'], accentHex: '#ffcd5a' },
];

export interface AvatarColorOption {
  id: string;
  label: string;
  shirt: number;
  shirtDark: number;
  hex: string;
}

export const AVATAR_COLORS: readonly AvatarColorOption[] = [
  { id: 'cobalt', label: 'Cobalt', shirt: PALETTE.blue, shirtDark: PALETTE.navy, hex: '#3b60d4' },
  { id: 'emerald', label: 'Emerald', shirt: PALETTE.green, shirtDark: PALETTE.forest, hex: '#38b764' },
  { id: 'amber', label: 'Amber', shirt: PALETTE.amber, shirtDark: PALETTE.wood, hex: '#f29f3d' },
  { id: 'coral', label: 'Coral', shirt: PALETTE.coral, shirtDark: PALETTE.crimson, hex: '#ef6f57' },
  { id: 'plum', label: 'Plum', shirt: PALETTE.plum, shirtDark: PALETTE.indigo, hex: '#6d3470' },
  { id: 'teal', label: 'Teal', shirt: PALETTE.teal, shirtDark: PALETTE.slateDark, hex: '#257179' },
];

export const SKIN_TONES: readonly number[] = [PALETTE.cream, PALETTE.sand, PALETTE.wood];

export const HAT_OPTIONS: ReadonlyArray<{ id: HatId; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'cap', label: 'Cap' },
  { id: 'beanie', label: 'Beanie' },
  { id: 'headphones', label: 'Phones' },
  { id: 'visor', label: 'Visor' },
  { id: 'crown', label: 'Crown' },
];

export const ACCESSORY_OPTIONS: ReadonlyArray<{ id: AccessoryId; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'scarf', label: 'Scarf' },
  { id: 'badge', label: 'Lanyard' },
  { id: 'mug', label: 'Mug' },
];

export interface CrewProfile {
  id: string;
  name: string;
  role: CrewRoleId;
  personality: string;
  colorIndex: number;
  skinIndex: number;
  hat: HatId;
  accessory: AccessoryId;
  skill: number; // 0.6..0.95
  lines: readonly string[];
}

export const CREW_ROSTER: readonly CrewProfile[] = [
  {
    id: 'anaya',
    name: 'Anaya',
    role: 'backend',
    personality: 'Calm debugger who logs everything',
    colorIndex: 0,
    skinIndex: 2,
    hat: 'headphones',
    accessory: 'glasses',
    skill: 0.84,
    lines: ['Check the API logs before guessing.', 'I was refactoring auth, not slacking!', 'Coffee spilled right as I stepped away.'],
  },
  {
    id: 'toby',
    name: 'Toby',
    role: 'frontend',
    personality: 'Fast builder, slightly allergic to CSS grids',
    colorIndex: 3,
    skinIndex: 0,
    hat: 'beanie',
    accessory: 'scarf',
    skill: 0.78,
    lines: ['Who moved the hero button by 4px?', 'I only went to Cafeteria for one napkin!', 'My commits are loud and proud.'],
  },
  {
    id: 'mina',
    name: 'Mina',
    role: 'ml',
    personality: 'Data nerd obsessed with clean curves',
    colorIndex: 1,
    skinIndex: 1,
    hat: 'cap',
    accessory: 'badge',
    skill: 0.88,
    lines: ['Loss dropped nicely until somebody touched lr.', 'Why did the Main Board show me coding?', 'Let the graphs speak during standup!'],
  },
  {
    id: 'devon',
    name: 'Devon',
    role: 'systems',
    personality: 'Server guardian who fears force pushes',
    colorIndex: 5,
    skinIndex: 2,
    hat: 'visor',
    accessory: 'mug',
    skill: 0.82,
    lines: ['Main branch had a mystery force-push.', 'I guarded the router during the outage!', 'Cafeteria chatter is suspiciously quiet.'],
  },
  {
    id: 'kiki',
    name: 'Kiki',
    role: 'product',
    personality: 'Storyteller keeping scope tight',
    colorIndex: 2,
    skinIndex: 0,
    hat: 'none',
    accessory: 'glasses',
    skill: 0.76,
    lines: ['Judges will ask about that failed deploy.', 'Let us ship the core flow before extra bells.', 'One of us has a suspiciously flat commit bar.'],
  },
  {
    id: 'samar',
    name: 'Samar',
    role: 'backend',
    personality: 'Quiet hacker with sudden 2am ideas',
    colorIndex: 4,
    skinIndex: 1,
    hat: 'beanie',
    accessory: 'badge',
    skill: 0.8,
    lines: ['I ran tests twice. It broke right after.', 'That bug was not there ten minutes ago.', 'Stop accusing me without a board clue!'],
  },
];

export interface JudgeProfile {
  id: 'tech' | 'product' | 'vc';
  name: string;
  roleTitle: string;
  shirt: number;
  accent: number;
  focusDesk: DeskType;
  intro: string;
}

export const JUDGES: readonly JudgeProfile[] = [
  { id: 'tech', name: 'Dr. Nair', roleTitle: 'Tech Judge', shirt: PALETTE.navy, accent: PALETTE.mint, focusDesk: 'algo', intro: 'Show me code that actually survives edge cases.' },
  { id: 'product', name: 'Elena Cho', roleTitle: 'Product Judge', shirt: PALETTE.plum, accent: PALETTE.gold, focusDesk: 'design', intro: 'Convince me a real student uses this on Monday.' },
  { id: 'vc', name: 'Marcus Vale', roleTitle: 'VC Judge', shirt: PALETTE.charcoal, accent: PALETTE.lime, focusDesk: 'pitch', intro: 'Tight scope, real traction, zero fluff. Impress me.' },
];

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
}

export const CREW_ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first-sprint', title: 'First Ship', desc: 'Complete your first CODE CREW run', icon: '1' },
  { id: 'three-stars', title: 'Triple Star', desc: 'Earn 3 stars on any run', icon: '*' },
  { id: 'secret-prod', title: 'Shipped to Prod', desc: 'Unlock the secret S+ ending', icon: 'S' },
  { id: 'slacker-busted', title: 'Case Closed', desc: 'Catch the hidden slacker at standup', icon: '!' },
  { id: 'clean-sweep', title: 'Zero Bugs Ship', desc: 'Finish Demo Day with 0 unfixed bugs', icon: 'Z' },
  { id: 'bug-hunter', title: 'Lint Legend', desc: 'Finish a Bug Hunt with 0 mistakes', icon: 'B' },
  { id: 'algo-ace', title: 'AC First Try', desc: 'Pass all tests in Algorithm Arena', icon: 'A' },
  { id: 'ml-wizard', title: 'Golden Curve', desc: 'Hit ML Lab target accuracy cleanly', icon: 'M' },
  { id: 'wire-pro', title: 'No Red Wires', desc: 'Complete API Wiring with 0 mismatches', icon: 'W' },
  { id: 'pixel-perfect', title: 'Grid Master', desc: 'Get contrast bonus in Design Studio', icon: 'D' },
  { id: 'combo-max', title: 'In The Zone', desc: 'Reach a x5 clean task combo', icon: '5' },
  { id: 'bug-stomper', title: 'Storm Chaser', desc: 'Squash 5 roaming bugs during Bug Storm', icon: 'X' },
  { id: 'helper', title: 'Team Player', desc: 'Assist a stuck crewmate (F)', icon: 'F' },
  { id: 'daily-player', title: 'Daily Crew', desc: 'Finish a Daily Seed run', icon: 'C' },
  { id: 'full-marathon', title: 'Full Shift', desc: 'Complete an 8-minute FULL run', icon: '8' },
];
