/**
 * CODE CREW shared procedural pixel-art palette (strictly 28 colors <= 32 max).
 * Every sprite uses `outline` (1 design px = 3 screen px) for crisp figure-ground contrast.
 */
export const PALETTE = {
  // Neutrals & outlines (7)
  outline: 0x0f1019,
  ink: 0x1a1c2c,
  slateDark: 0x262d42,
  charcoal: 0x364059,
  slate: 0x566c86,
  silver: 0x94b0c2,
  paper: 0xf4f5f0,

  // Warm tones & highlights (8)
  cream: 0xf7e7c6,
  sand: 0xd9b382,
  wood: 0x9b6b43,
  woodDark: 0x62402c,
  gold: 0xffcd5a,
  amber: 0xf29f3d,
  coral: 0xef6f57,
  crimson: 0xb8374b,

  // Greens & teals (5)
  lime: 0xa7f070,
  green: 0x38b764,
  forest: 0x236b47,
  mint: 0x73eff7,
  teal: 0x257179,

  // Blues & purples (6)
  sky: 0x4db8ff,
  blue: 0x3b60d4,
  navy: 0x233063,
  indigo: 0x3a2a68,
  plum: 0x6d3470,
  pink: 0xe67eb5,

  // Floors (2)
  floorCool: 0x313a52,
  floorWarm: 0x453e4f,
} as const;

/** Colorblind-safe accent swaps (Okabe-Ito inspired) applied when toggled in Settings. */
export const COLORBLIND_MAP: Partial<Record<keyof typeof PALETTE, number>> = {
  green: 0x009e73,
  lime: 0x56b4e9,
  crimson: 0xd55e00,
  coral: 0xe69f00,
  pink: 0xcc79a7,
  blue: 0x0072b2,
};

export function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

export function getPalette(colorblind = false): Record<keyof typeof PALETTE, number> {
  if (!colorblind) return { ...PALETTE };
  return { ...PALETTE, ...COLORBLIND_MAP };
}

export function hexPalette(colorblind = false): Record<keyof typeof PALETTE, string> {
  const p = getPalette(colorblind);
  const out = {} as Record<keyof typeof PALETTE, string>;
  for (const key of Object.keys(p) as Array<keyof typeof PALETTE>) {
    out[key] = hex(p[key]);
  }
  return out;
}
