import type { TaskDifficulty } from '../systems/Scoring';

export interface WireBlockSpec {
  id: string;
  label: string;
  targetX: number; // % inside 0..100 wireframe board
  targetY: number;
  w: number;
  h: number;
}

export interface DesignLayout {
  id: string;
  title: string;
  difficulty: TaskDifficulty;
  blocks: readonly WireBlockSpec[];
  contrastPrompt: string;
  contrastOptions: readonly [{ label: string; accessible: boolean }, { label: string; accessible: boolean }];
}

export const DESIGN_LAYOUTS: readonly DesignLayout[] = [
  {
    id: 'des-1', title: 'Landing Hero', difficulty: 'easy',
    blocks: [
      { id: 'hdr', label: 'HEADER', targetX: 4, targetY: 4, w: 92, h: 18 },
      { id: 'hero', label: 'HERO', targetX: 4, targetY: 28, w: 92, h: 36 },
      { id: 'cta', label: 'CTA', targetX: 30, targetY: 72, w: 40, h: 18 },
    ],
    contrastPrompt: 'Pick accessible CTA palette:',
    contrastOptions: [{ label: 'Cream #F7E7C6 on Navy #233063', accessible: true }, { label: 'Gray #94B0C2 on White #F4F5F0', accessible: false }],
  },
  {
    id: 'des-2', title: 'Dashboard Grid', difficulty: 'easy',
    blocks: [
      { id: 'nav', label: 'SIDE NAV', targetX: 4, targetY: 4, w: 22, h: 90 },
      { id: 'top', label: 'STATS', targetX: 30, targetY: 4, w: 66, h: 24 },
      { id: 'grid', label: 'CARDS', targetX: 30, targetY: 34, w: 66, h: 60 },
    ],
    contrastPrompt: 'Body label contrast check:',
    contrastOptions: [{ label: 'Paper on Ink (15:1)', accessible: true }, { label: 'Slate on Charcoal (2.1:1)', accessible: false }],
  },
  {
    id: 'des-3', title: 'Mobile Search Feed', difficulty: 'medium',
    blocks: [
      { id: 'bar', label: 'SEARCH', targetX: 6, targetY: 4, w: 88, h: 16 },
      { id: 'c1', label: 'CARD A', targetX: 6, targetY: 26, w: 41, h: 42 },
      { id: 'c2', label: 'CARD B', targetX: 53, targetY: 26, w: 41, h: 42 },
      { id: 'cta', label: 'FAB CTA', targetX: 28, targetY: 76, w: 44, h: 18 },
    ],
    contrastPrompt: 'Error badge color pairing:',
    contrastOptions: [{ label: 'Icon + Label + High Contrast', accessible: true }, { label: 'Red dot only (no text)', accessible: false }],
  },
  {
    id: 'des-4', title: 'Live Map Shell', difficulty: 'medium',
    blocks: [
      { id: 'hdr', label: 'TOP BAR', targetX: 4, targetY: 4, w: 92, h: 15 },
      { id: 'map', label: 'MAP', targetX: 4, targetY: 24, w: 60, h: 70 },
      { id: 'list', label: 'RESULTS', targetX: 68, targetY: 24, w: 28, h: 50 },
      { id: 'cta', label: 'REPORT', targetX: 68, targetY: 78, w: 28, h: 16 },
    ],
    contrastPrompt: 'Keyboard focus ring rule:',
    contrastOptions: [{ label: 'Keep visible 2px outline', accessible: true }, { label: 'Remove outline: none', accessible: false }],
  },
  {
    id: 'des-5', title: 'Queue Kiosk', difficulty: 'easy',
    blocks: [
      { id: 'title', label: 'BANNER', targetX: 4, targetY: 6, w: 92, h: 18 },
      { id: 'num', label: 'TICKET #', targetX: 20, targetY: 32, w: 60, h: 34 },
      { id: 'btn', label: 'CLAIM', targetX: 26, targetY: 74, w: 48, h: 18 },
    ],
    contrastPrompt: 'Button sizing for touch:',
    contrastOptions: [{ label: '48px+ tall tap target', accessible: true }, { label: '16px tiny text link', accessible: false }],
  },
  {
    id: 'des-6', title: 'Split Checkout', difficulty: 'medium',
    blocks: [
      { id: 'hdr', label: 'HEADER', targetX: 4, targetY: 4, w: 92, h: 14 },
      { id: 'form', label: 'FORM', targetX: 4, targetY: 24, w: 54, h: 70 },
      { id: 'sum', label: 'SUMMARY', targetX: 62, targetY: 24, w: 34, h: 46 },
      { id: 'cta', label: 'CONFIRM', targetX: 62, targetY: 76, w: 34, h: 18 },
    ],
    contrastPrompt: 'Input placeholder rule:',
    contrastOptions: [{ label: 'Persistent visible labels', accessible: true }, { label: 'Placeholder-only labels', accessible: false }],
  },
  {
    id: 'des-7', title: 'Analytics Console', difficulty: 'hard',
    blocks: [
      { id: 'nav', label: 'NAV', targetX: 4, targetY: 4, w: 18, h: 92 },
      { id: 'chart', label: 'CHART', targetX: 26, targetY: 4, w: 70, h: 42 },
      { id: 'tbl', label: 'TABLE', targetX: 26, targetY: 52, w: 44, h: 44 },
      { id: 'log', label: 'ALERTS', targetX: 74, targetY: 52, w: 22, h: 26 },
      { id: 'cta', label: 'EXPORT', targetX: 74, targetY: 82, w: 22, h: 14 },
    ],
    contrastPrompt: 'Chart series distinction:',
    contrastOptions: [{ label: 'Color + pattern/shape labels', accessible: true }, { label: 'Red vs Green lines only', accessible: false }],
  },
  {
    id: 'des-8', title: 'Article & Sidebar', difficulty: 'easy',
    blocks: [
      { id: 'hdr', label: 'NAVBAR', targetX: 4, targetY: 4, w: 92, h: 16 },
      { id: 'body', label: 'CONTENT', targetX: 4, targetY: 26, w: 62, h: 68 },
      { id: 'side', label: 'SIDEBAR', targetX: 70, targetY: 26, w: 26, h: 68 },
    ],
    contrastPrompt: 'Text scaling preference:',
    contrastOptions: [{ label: 'Relative rem/line-height 1.5+', accessible: true }, { label: 'Fixed tiny 8px packed copy', accessible: false }],
  },
  {
    id: 'des-9', title: 'Alerts Center', difficulty: 'medium',
    blocks: [
      { id: 'top', label: 'FILTERS', targetX: 4, targetY: 4, w: 92, h: 16 },
      { id: 'feed', label: 'ALERTS', targetX: 4, targetY: 26, w: 58, h: 68 },
      { id: 'det', label: 'DETAIL', targetX: 66, targetY: 26, w: 30, h: 46 },
      { id: 'act', label: 'RESOLVE', targetX: 66, targetY: 78, w: 30, h: 16 },
    ],
    contrastPrompt: 'Reduced-motion setting:',
    contrastOptions: [{ label: 'Respect prefers-reduced-motion', accessible: true }, { label: 'Force flashing banners', accessible: false }],
  },
  {
    id: 'des-10', title: 'Demo Portal', difficulty: 'hard',
    blocks: [
      { id: 'hdr', label: 'HEADER', targetX: 4, targetY: 4, w: 92, h: 14 },
      { id: 'hero', label: 'PREVIEW', targetX: 4, targetY: 22, w: 58, h: 42 },
      { id: 'kpi', label: 'METRICS', targetX: 66, targetY: 22, w: 30, h: 42 },
      { id: 'foot', label: 'FOOTER', targetX: 4, targetY: 70, w: 62, h: 24 },
      { id: 'cta', label: 'LAUNCH', targetX: 70, targetY: 70, w: 26, h: 24 },
    ],
    contrastPrompt: 'Image accessibility check:',
    contrastOptions: [{ label: 'Descriptive alt text on icons', accessible: true }, { label: 'Blank alt on meaningful images', accessible: false }],
  },
];
