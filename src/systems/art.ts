import Phaser from 'phaser';
import { getPalette, hex, PALETTE } from '../config/palette';
import { AVATAR_COLORS, SKIN_TONES, type AccessoryId, type DeskType, type HatId, type JudgeProfile } from '../content/roster';

export interface AvatarAppearance {
  colorIndex: number;
  skinIndex: number;
  hat: HatId;
  accessory: AccessoryId;
}

export type Facing = 'down' | 'up' | 'left' | 'right';

export const WORLD_TEX = {
  floorMain: 'cc-floor-main',
  floorCode: 'cc-floor-code',
  floorMl: 'cc-floor-ml',
  floorBackend: 'cc-floor-backend',
  floorDesign: 'cc-floor-design',
  floorServer: 'cc-floor-server',
  floorCafe: 'cc-floor-cafe',
  floorJudges: 'cc-floor-judges',
  floorCorridor: 'cc-floor-corridor',
  wallTop: 'cc-wall-top',
  wallFace: 'cc-wall-face',
  standupTable: 'cc-standup-table',
  teamBoard: 'cc-team-board',
  router: 'cc-router',
  espresso: 'cc-espresso',
  couch: 'cc-couch',
  plant: 'cc-plant',
  rackA: 'cc-rack-a',
  rackB: 'cc-rack-b',
  spill: 'cc-spill',
  bugA: 'cc-bug-a',
  bugB: 'cc-bug-b',
  deskDebug: 'cc-desk-debug',
  deskAlgo: 'cc-desk-algo',
  deskMl: 'cc-desk-ml',
  deskApi: 'cc-desk-api',
  deskDesign: 'cc-desk-design',
  deskDeploy: 'cc-desk-deploy',
  deskPitch: 'cc-desk-pitch',
  pixel: 'cc-pixel',
} as const;

export const DESK_TEXTURE: Record<DeskType, string> = {
  debug: WORLD_TEX.deskDebug,
  algo: WORLD_TEX.deskAlgo,
  ml: WORLD_TEX.deskMl,
  api: WORLD_TEX.deskApi,
  design: WORLD_TEX.deskDesign,
  deploy: WORLD_TEX.deskDeploy,
  pitch: WORLD_TEX.deskPitch,
};

function makeTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 });
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

export function ensureWorldTextures(scene: Phaser.Scene, colorblind = false): void {
  const p = getPalette(colorblind);

  makeTex(scene, WORLD_TEX.pixel, 2, 2, (g) => {
    g.fillStyle(p.paper).fillRect(0, 0, 2, 2);
  });

  const makeFloor = (key: string, base: number, alt: number, seam: number, speck?: number): void => {
    makeTex(scene, key, 16, 16, (g) => {
      g.fillStyle(base).fillRect(0, 0, 16, 16);
      g.fillStyle(alt).fillRect(1, 1, 14, 14);
      g.fillStyle(seam).fillRect(0, 15, 16, 1).fillRect(15, 0, 1, 16);
      if (speck) g.fillStyle(speck, 0.25).fillRect(3, 4, 2, 1).fillRect(10, 11, 2, 1);
    });
  };

  makeFloor(WORLD_TEX.floorMain, p.floorWarm, p.slateDark, p.ink, p.sand);
  makeFloor(WORLD_TEX.floorCorridor, p.floorCool, p.charcoal, p.ink);
  makeFloor(WORLD_TEX.floorCode, p.navy, p.slateDark, p.outline, p.sky);
  makeFloor(WORLD_TEX.floorMl, p.forest, p.slateDark, p.outline, p.lime);
  makeFloor(WORLD_TEX.floorBackend, p.teal, p.charcoal, p.outline, p.mint);
  makeFloor(WORLD_TEX.floorDesign, p.indigo, p.floorWarm, p.outline, p.pink);
  makeFloor(WORLD_TEX.floorServer, p.ink, p.slateDark, p.outline, p.mint);
  makeFloor(WORLD_TEX.floorCafe, p.woodDark, p.wood, p.outline, p.cream);
  makeFloor(WORLD_TEX.floorJudges, p.plum, p.indigo, p.outline, p.gold);

  makeTex(scene, WORLD_TEX.wallTop, 16, 16, (g) => {
    g.fillStyle(p.outline).fillRect(0, 0, 16, 16);
    g.fillStyle(p.charcoal).fillRect(0, 1, 16, 12);
    g.fillStyle(p.slate).fillRect(1, 2, 14, 3);
    g.fillStyle(p.silver, 0.35).fillRect(1, 2, 14, 1);
    g.fillStyle(p.slateDark).fillRect(0, 13, 16, 3);
  });

  makeTex(scene, WORLD_TEX.wallFace, 16, 16, (g) => {
    g.fillStyle(p.slateDark).fillRect(0, 0, 16, 16);
    g.fillStyle(p.charcoal).fillRect(0, 0, 16, 12);
    g.fillStyle(p.slate).fillRect(0, 10, 16, 2);
    g.fillStyle(p.outline).fillRect(0, 14, 16, 2);
  });

  // Outlined 7 themed desks (32x20 each)
  const makeDesk = (key: string, wood: number, screen: number, accent: number, extra: 'dual' | 'graph' | 'cable' | 'swatch' | 'term' | 'mic'): void => {
    makeTex(scene, key, 32, 20, (g) => {
      // Desk outline + top
      g.fillStyle(p.outline).fillRect(0, 4, 32, 16);
      g.fillStyle(wood).fillRect(1, 5, 30, 11);
      g.fillStyle(p.cream, 0.2).fillRect(2, 5, 28, 2);
      g.fillStyle(p.woodDark).fillRect(1, 16, 30, 3);
      // Monitor(s) with 1px outline
      if (extra === 'dual') {
        g.fillStyle(p.outline).fillRect(2, 0, 13, 9).fillRect(17, 0, 13, 9);
        g.fillStyle(screen).fillRect(3, 1, 11, 7).fillRect(18, 1, 11, 7);
        g.fillStyle(accent).fillRect(4, 2, 6, 1).fillRect(4, 4, 8, 1).fillRect(19, 2, 7, 1).fillRect(19, 5, 5, 1);
      } else if (extra === 'graph') {
        g.fillStyle(p.outline).fillRect(4, 0, 18, 10);
        g.fillStyle(p.ink).fillRect(5, 1, 16, 8);
        g.fillStyle(accent).fillRect(6, 7, 3, 1).fillRect(9, 5, 3, 1).fillRect(12, 3, 4, 1).fillRect(16, 2, 4, 1);
        g.fillStyle(p.gold).fillRect(24, 6, 5, 5);
      } else if (extra === 'cable') {
        g.fillStyle(p.outline).fillRect(4, 1, 16, 9);
        g.fillStyle(screen).fillRect(5, 2, 14, 7);
        g.fillStyle(accent).fillRect(6, 3, 4, 1).fillRect(12, 5, 6, 1);
        g.fillStyle(p.crimson).fillRect(22, 7, 3, 2);
        g.fillStyle(p.lime).fillRect(26, 7, 3, 2);
      } else if (extra === 'swatch') {
        g.fillStyle(p.outline).fillRect(3, 0, 20, 10);
        g.fillStyle(p.paper).fillRect(4, 1, 18, 8);
        g.fillStyle(p.pink).fillRect(5, 2, 6, 3);
        g.fillStyle(p.sky).fillRect(12, 2, 9, 3);
        g.fillStyle(p.gold).fillRect(5, 6, 16, 2);
        g.fillStyle(accent).fillRect(25, 6, 4, 4);
      } else if (extra === 'term') {
        g.fillStyle(p.outline).fillRect(5, 0, 22, 11);
        g.fillStyle(p.ink).fillRect(6, 1, 20, 9);
        g.fillStyle(p.lime).fillRect(8, 3, 8, 1).fillRect(8, 5, 12, 1).fillRect(8, 7, 4, 1);
        g.fillStyle(p.gold).fillRect(22, 7, 2, 2);
      } else {
        g.fillStyle(p.outline).fillRect(8, 1, 16, 9);
        g.fillStyle(screen).fillRect(9, 2, 14, 7);
        g.fillStyle(accent).fillRect(11, 3, 10, 2);
        g.fillStyle(p.silver).fillRect(3, 5, 3, 5);
        g.fillStyle(p.outline).fillRect(2, 3, 5, 3);
      }
      // Keyboard
      g.fillStyle(p.slateDark).fillRect(10, 12, 12, 3);
      g.fillStyle(p.silver, 0.7).fillRect(11, 13, 10, 1);
    });
  };

  makeDesk(WORLD_TEX.deskDebug, p.wood, p.ink, p.coral, 'dual');
  makeDesk(WORLD_TEX.deskAlgo, p.slate, p.navy, p.lime, 'dual');
  makeDesk(WORLD_TEX.deskMl, p.charcoal, p.ink, p.mint, 'graph');
  makeDesk(WORLD_TEX.deskApi, p.wood, p.navy, p.sky, 'cable');
  makeDesk(WORLD_TEX.deskDesign, p.sand, p.paper, p.pink, 'swatch');
  makeDesk(WORLD_TEX.deskDeploy, p.slateDark, p.ink, p.lime, 'term');
  makeDesk(WORLD_TEX.deskPitch, p.wood, p.plum, p.gold, 'mic');

  // Standup circular table (48x32)
  makeTex(scene, WORLD_TEX.standupTable, 48, 32, (g) => {
    g.fillStyle(p.outline).fillRoundedRect(2, 2, 44, 28, 10);
    g.fillStyle(p.wood).fillRoundedRect(4, 4, 40, 24, 9);
    g.fillStyle(p.sand, 0.35).fillRoundedRect(8, 6, 32, 8, 4);
    g.fillStyle(p.gold).fillRect(21, 13, 6, 6);
    g.fillStyle(p.crimson).fillRect(22, 14, 4, 4);
  });

  // Team Board (36x22)
  makeTex(scene, WORLD_TEX.teamBoard, 36, 22, (g) => {
    g.fillStyle(p.outline).fillRect(0, 0, 36, 22);
    g.fillStyle(p.slate).fillRect(1, 1, 34, 18);
    g.fillStyle(p.paper).fillRect(3, 3, 30, 14);
    g.fillStyle(p.blue).fillRect(5, 11, 4, 5);
    g.fillStyle(p.green).fillRect(11, 7, 4, 9);
    g.fillStyle(p.amber).fillRect(17, 13, 4, 3);
    g.fillStyle(p.coral).fillRect(23, 5, 4, 11);
    g.fillStyle(p.woodDark).fillRect(2, 19, 32, 2);
  });

  // WiFi Router (16x16)
  makeTex(scene, WORLD_TEX.router, 16, 16, (g) => {
    g.fillStyle(p.outline).fillRect(1, 7, 14, 8).fillRect(3, 2, 3, 5).fillRect(10, 2, 3, 5);
    g.fillStyle(p.charcoal).fillRect(2, 8, 12, 6);
    g.fillStyle(p.silver).fillRect(4, 3, 1, 4).fillRect(11, 3, 1, 4);
    g.fillStyle(p.lime).fillRect(4, 10, 2, 2).fillRect(8, 10, 2, 2);
    g.fillStyle(p.sky).fillRect(11, 10, 1, 2);
  });

  // Espresso bar (24x18)
  makeTex(scene, WORLD_TEX.espresso, 24, 18, (g) => {
    g.fillStyle(p.outline).fillRect(0, 2, 24, 16);
    g.fillStyle(p.woodDark).fillRect(1, 3, 22, 14);
    g.fillStyle(p.silver).fillRect(3, 3, 10, 9);
    g.fillStyle(p.charcoal).fillRect(5, 6, 6, 5);
    g.fillStyle(p.amber).fillRect(15, 7, 5, 5);
    g.fillStyle(p.cream).fillRect(16, 8, 3, 1);
  });

  // Couch (30x16)
  makeTex(scene, WORLD_TEX.couch, 30, 16, (g) => {
    g.fillStyle(p.outline).fillRect(0, 1, 30, 15);
    g.fillStyle(p.crimson).fillRect(1, 2, 28, 12);
    g.fillStyle(p.coral).fillRect(3, 4, 24, 6);
    g.fillStyle(p.crimson).fillRect(14, 5, 2, 6);
  });

  // Plant (14x18)
  makeTex(scene, WORLD_TEX.plant, 14, 18, (g) => {
    g.fillStyle(p.outline).fillRect(3, 10, 8, 8).fillRect(1, 2, 12, 9);
    g.fillStyle(p.wood).fillRect(4, 11, 6, 6);
    g.fillStyle(p.forest).fillRect(2, 3, 10, 7);
    g.fillStyle(p.green).fillRect(3, 2, 8, 5);
    g.fillStyle(p.lime).fillRect(5, 3, 3, 2);
  });

  // Server racks (16x24)
  for (const [key, alt] of [[WORLD_TEX.rackA, false], [WORLD_TEX.rackB, true]] as const) {
    makeTex(scene, key, 16, 24, (g) => {
      g.fillStyle(p.outline).fillRect(0, 0, 16, 24);
      g.fillStyle(p.charcoal).fillRect(1, 1, 14, 22);
      for (let y = 3; y < 20; y += 5) {
        g.fillStyle(p.slateDark).fillRect(2, y, 12, 3);
        g.fillStyle(alt ? p.lime : p.mint).fillRect(3, y + 1, 2, 1);
        g.fillStyle(alt ? p.coral : p.gold).fillRect(6, y + 1, 2, 1);
      }
    });
  }

  // Coffee spill puddle (22x14)
  makeTex(scene, WORLD_TEX.spill, 22, 14, (g) => {
    g.fillStyle(p.outline).fillEllipse(11, 7, 20, 12);
    g.fillStyle(p.woodDark).fillEllipse(11, 7, 18, 10);
    g.fillStyle(p.wood, 0.7).fillEllipse(9, 6, 8, 4);
  });

  // Roaming bug entities (10x10)
  for (const [key, spread] of [[WORLD_TEX.bugA, 0], [WORLD_TEX.bugB, 1]] as const) {
    makeTex(scene, key, 10, 10, (g) => {
      g.fillStyle(p.outline).fillRect(2, 2, 6, 6);
      g.fillStyle(p.crimson).fillRect(3, 3, 4, 4);
      g.fillStyle(p.coral).fillRect(4, 3, 2, 2);
      g.fillStyle(p.outline).fillRect(0, 2 + spread, 2, 1).fillRect(8, 3 - spread, 2, 1);
      g.fillStyle(p.outline).fillRect(0, 6 - spread, 2, 1).fillRect(8, 5 + spread, 2, 1);
    });
  }
}

/** Generate original boxy-humanoid 16x18 outlined walk/idle/work textures for any avatar. */
export function ensureAvatarTextures(scene: Phaser.Scene, prefix: string, look: AvatarAppearance, colorblind = false): void {
  const p = getPalette(colorblind);
  const color = AVATAR_COLORS[look.colorIndex % AVATAR_COLORS.length]!;
  const skin = SKIN_TONES[look.skinIndex % SKIN_TONES.length]!;
  const dirs: Facing[] = ['down', 'up', 'left', 'right'];

  for (const dir of dirs) {
    for (let frame = 0; frame < 4; frame++) {
      const key = `${prefix}-${dir}-${frame}`;
      makeTex(scene, key, 16, 18, (g) => drawHumanoid(g, p, color.shirt, color.shirtDark, skin, look.hat, look.accessory, dir, frame, false));
    }
  }
  makeTex(scene, `${prefix}-work-0`, 16, 18, (g) => drawHumanoid(g, p, color.shirt, color.shirtDark, skin, look.hat, look.accessory, 'down', 0, true));
  makeTex(scene, `${prefix}-work-1`, 16, 18, (g) => drawHumanoid(g, p, color.shirt, color.shirtDark, skin, look.hat, look.accessory, 'down', 2, true));
}

function drawHumanoid(
  g: Phaser.GameObjects.Graphics,
  p: Record<keyof typeof PALETTE, number>,
  shirt: number,
  shirtDark: number,
  skin: number,
  hat: HatId,
  acc: AccessoryId,
  dir: Facing,
  frame: number,
  working: boolean,
): void {
  const bob = frame % 2 === 1 ? -1 : 0;
  const legOff = frame === 1 ? -1 : frame === 3 ? 1 : 0;

  // 1px dark outline silhouette (distinct square-shouldered developer, NOT a bean!)
  g.fillStyle(p.outline);
  // Head outline
  g.fillRect(3, 1 + bob, 10, 7);
  // Shoulders/hoodie + side arms outline
  g.fillRect(1, 7 + bob, 14, 7);
  // Legs outline
  g.fillRect(4, 13 + (legOff < 0 ? -1 : 0), 3, 4);
  g.fillRect(9, 13 + (legOff > 0 ? -1 : 0), 3, 4);

  // Legs (pants/shoes)
  g.fillStyle(p.slateDark);
  g.fillRect(5, 13 + (legOff < 0 ? -1 : 0), 2, 3);
  g.fillRect(10, 13 + (legOff > 0 ? -1 : 0), 2, 3);

  // Torso hoodie + sleeves
  g.fillStyle(shirt);
  g.fillRect(3, 8 + bob, 10, 5);
  g.fillStyle(shirtDark);
  g.fillRect(2, 8 + bob, 2, 4);
  g.fillRect(12, 8 + bob, 2, 4);

  // Head skin / hair back
  if (dir === 'up') {
    g.fillStyle(p.woodDark).fillRect(4, 2 + bob, 8, 5);
  } else {
    g.fillStyle(skin).fillRect(4, 2 + bob, 8, 5);
    // Hair fringe
    g.fillStyle(p.woodDark).fillRect(4, 2 + bob, 8, 2);
    // Crisp eyes
    g.fillStyle(p.outline);
    if (dir === 'down') {
      g.fillRect(5, 5 + bob, 1, 1).fillRect(10, 5 + bob, 1, 1);
    } else if (dir === 'left') {
      g.fillRect(5, 5 + bob, 1, 1);
    } else {
      g.fillRect(10, 5 + bob, 1, 1);
    }
  }

  // Accessories
  if (acc === 'glasses' && dir !== 'up') {
    g.fillStyle(p.paper, 0.9).fillRect(5, 4 + bob, 2, 2).fillRect(9, 4 + bob, 2, 2);
    g.fillStyle(p.outline).fillRect(7, 5 + bob, 2, 1);
  } else if (acc === 'scarf') {
    g.fillStyle(p.gold).fillRect(4, 7 + bob, 8, 2);
  } else if (acc === 'badge') {
    g.fillStyle(p.mint).fillRect(7, 9 + bob, 2, 3);
  } else if (acc === 'mug') {
    g.fillStyle(p.paper).fillRect(12, 10 + bob, 3, 3);
    g.fillStyle(p.wood).fillRect(13, 10 + bob, 1, 1);
  }

  // Hats (distinct silhouettes)
  if (hat === 'cap') {
    g.fillStyle(p.outline).fillRect(3, 0 + bob, 10, 3);
    g.fillStyle(p.coral).fillRect(4, 1 + bob, 8, 2);
    if (dir !== 'up') g.fillStyle(p.coral).fillRect(dir === 'left' ? 1 : 9, 2 + bob, 4, 1);
  } else if (hat === 'beanie') {
    g.fillStyle(p.outline).fillRect(3, 0 + bob, 10, 4);
    g.fillStyle(p.gold).fillRect(4, 1 + bob, 8, 2);
    g.fillStyle(p.amber).fillRect(4, 2 + bob, 8, 1);
  } else if (hat === 'headphones') {
    g.fillStyle(p.silver).fillRect(3, 1 + bob, 10, 1);
    g.fillStyle(p.sky).fillRect(2, 3 + bob, 2, 3).fillRect(12, 3 + bob, 2, 3);
  } else if (hat === 'visor') {
    g.fillStyle(p.mint).fillRect(4, 2 + bob, 8, 2);
  } else if (hat === 'crown') {
    g.fillStyle(p.gold).fillRect(4, 0 + bob, 8, 2).fillRect(4, -1 + bob, 2, 1).fillRect(7, -1 + bob, 2, 1).fillRect(10, -1 + bob, 2, 1);
  }

  // Work animation: raised typing hands with tiny laptop glow
  if (working) {
    g.fillStyle(p.mint).fillRect(4, 10 + bob, 8, 2);
    g.fillStyle(skin).fillRect(frame === 0 ? 5 : 6, 9 + bob, 2, 2).fillRect(frame === 0 ? 9 : 8, 9 + bob, 2, 2);
  }
}

export function ensureJudgeTexture(scene: Phaser.Scene, judge: JudgeProfile, colorblind = false): string {
  const key = `cc-judge-${judge.id}`;
  const p = getPalette(colorblind);
  makeTex(scene, key, 18, 22, (g) => {
    g.fillStyle(p.outline).fillRect(3, 1, 12, 9).fillRect(1, 9, 16, 10).fillRect(4, 18, 4, 4).fillRect(10, 18, 4, 4);
    g.fillStyle(p.sand).fillRect(4, 3, 10, 6);
    g.fillStyle(judge.id === 'vc' ? p.silver : p.woodDark).fillRect(4, 2, 10, 2);
    g.fillStyle(p.outline).fillRect(6, 5, 2, 2).fillRect(11, 5, 2, 2);
    // Blazer
    g.fillStyle(judge.shirt).fillRect(2, 10, 14, 8);
    g.fillStyle(p.paper).fillRect(7, 10, 4, 6);
    g.fillStyle(judge.accent).fillRect(8, 10, 2, 6);
    // Clipboard
    g.fillStyle(p.gold).fillRect(13, 12, 4, 5);
    g.fillStyle(p.outline).fillRect(14, 13, 2, 1).fillRect(14, 15, 2, 1);
    g.fillStyle(p.ink).fillRect(5, 19, 2, 3).fillRect(11, 19, 2, 3);
  });
  return key;
}

/** Crisp 48x48 pixel portrait dataURL for DOM UI cards (Lobby, Meeting, Interview, Demo Day). */
export function renderPortraitDataUrl(look: AvatarAppearance, size = 64, colorblind = false): string {
  const p = getPalette(colorblind);
  const color = AVATAR_COLORS[look.colorIndex % AVATAR_COLORS.length]!;
  const skin = SKIN_TONES[look.skinIndex % SKIN_TONES.length]!;
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const fill = (c: number, x: number, y: number, w: number, h: number): void => {
    ctx.fillStyle = hex(c);
    ctx.fillRect(x, y, w, h);
  };

  fill(p.slateDark, 0, 0, 16, 16);
  fill(p.outline, 2, 2, 12, 9);
  fill(p.outline, 1, 10, 14, 6);
  fill(color.shirt, 2, 11, 12, 5);
  fill(skin, 3, 3, 10, 7);
  fill(p.woodDark, 3, 3, 10, 2);
  fill(p.outline, 5, 7, 2, 2);
  fill(p.outline, 9, 7, 2, 2);

  if (look.accessory === 'glasses') {
    fill(p.paper, 4, 6, 3, 3);
    fill(p.paper, 9, 6, 3, 3);
    fill(p.outline, 5, 7, 1, 1);
    fill(p.outline, 10, 7, 1, 1);
    fill(p.outline, 7, 7, 2, 1);
  } else if (look.accessory === 'scarf') {
    fill(p.gold, 3, 10, 10, 2);
  } else if (look.accessory === 'badge') {
    fill(p.mint, 7, 12, 2, 3);
  }

  if (look.hat === 'cap') {
    fill(p.coral, 3, 1, 10, 3);
    fill(p.coral, 9, 3, 5, 1);
  } else if (look.hat === 'beanie') {
    fill(p.gold, 3, 1, 10, 3);
    fill(p.amber, 3, 3, 10, 1);
  } else if (look.hat === 'headphones') {
    fill(p.silver, 2, 1, 12, 1);
    fill(p.sky, 1, 4, 2, 4);
    fill(p.sky, 13, 4, 2, 4);
  } else if (look.hat === 'visor') {
    fill(p.mint, 3, 3, 10, 2);
  } else if (look.hat === 'crown') {
    fill(p.gold, 3, 1, 10, 2);
    fill(p.gold, 3, 0, 2, 1);
    fill(p.gold, 7, 0, 2, 1);
    fill(p.gold, 11, 0, 2, 1);
  }

  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const octx = out.getContext('2d');
  if (!octx) return canvas.toDataURL();
  octx.imageSmoothingEnabled = false;
  octx.drawImage(canvas, 0, 0, size, size);
  return out.toDataURL();
}

export function renderJudgePortraitDataUrl(judge: JudgeProfile, size = 64, colorblind = false): string {
  const p = getPalette(colorblind);
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const fill = (c: number, x: number, y: number, w: number, h: number): void => {
    ctx.fillStyle = hex(c);
    ctx.fillRect(x, y, w, h);
  };
  fill(p.ink, 0, 0, 16, 16);
  fill(p.outline, 2, 1, 12, 10);
  fill(p.sand, 3, 3, 10, 7);
  fill(judge.id === 'vc' ? p.silver : p.woodDark, 3, 2, 10, 2);
  fill(p.outline, 5, 6, 2, 2);
  fill(p.outline, 9, 6, 2, 2);
  fill(judge.shirt, 1, 11, 14, 5);
  fill(p.paper, 6, 11, 4, 5);
  fill(judge.accent, 7, 11, 2, 5);

  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const octx = out.getContext('2d');
  if (!octx) return canvas.toDataURL();
  octx.imageSmoothingEnabled = false;
  octx.drawImage(canvas, 0, 0, size, size);
  return out.toDataURL();
}
