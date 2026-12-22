import Phaser from 'phaser';

import { PALETTE } from '../config/palette';

/** All temporary pixel art is generated here so it can be replaced in one place. */
export const TEXTURES = {
  floorA: 'floor-a', floorB: 'floor-b', wall: 'wall', player: 'player', playerWalkA: 'player-walk-a', playerWalkB: 'player-walk-b', desk: 'desk',
  playerUpA: 'player-up-a', playerUpB: 'player-up-b', playerDownA: 'player-down-a', playerDownB: 'player-down-b',
  playerLeftA: 'player-left-a', playerLeftB: 'player-left-b', playerRightA: 'player-right-a', playerRightB: 'player-right-b',
  coffee: 'coffee', teammate: 'teammate', whiteboard: 'whiteboard', terminal: 'terminal',
  judge: 'judge', vcJudge: 'vc-judge', playerBack: 'player-back', poster: 'poster', window: 'window', rug: 'rug', steam: 'steam',
  teammateIdleA: 'teammate-idle-a', teammateIdleB: 'teammate-idle-b',
  mentor: 'mentor', floorBug: 'floor-bug',
  pickupEnergy: 'pickup-energy', pickupDuck: 'pickup-duck', pickupPizza: 'pickup-pizza', pickupStack: 'pickup-stack', pickupWifi: 'pickup-wifi',
  lavaLampA: 'lava-lamp-a', lavaLampB: 'lava-lamp-b', serverRackA: 'server-rack-a', serverRackB: 'server-rack-b',
  whiteboardStates: ['whiteboard-0', 'whiteboard-1', 'whiteboard-2', 'whiteboard-3'],
} as const;

export function createPlaceholderTextures(scene: Phaser.Scene): void {
  const make = (key: string, width: number, height: number, draw: (g: Phaser.GameObjects.Graphics) => void): void => {
    if (scene.textures.exists(key)) return;
    const graphics = scene.make.graphics({ x: 0, y: 0 });
    draw(graphics);
    graphics.generateTexture(key, width, height);
    graphics.destroy();
  };

  make(TEXTURES.floorA, 16, 16, (g) => { g.fillStyle(PALETTE.coral).fillRect(0, 0, 16, 16); g.fillStyle(PALETTE.gold).fillRect(1, 1, 7, 6); g.fillRect(9, 9, 6, 6); g.fillStyle(PALETTE.ink).fillRect(0, 15, 16, 1).fillRect(15, 0, 1, 16); });
  make(TEXTURES.floorB, 16, 16, (g) => { g.fillStyle(PALETTE.coral).fillRect(0, 0, 16, 16); g.fillStyle(PALETTE.gold).fillRect(1, 1, 6, 6); g.fillRect(9, 9, 7, 6); g.fillStyle(PALETTE.ink).fillRect(0, 0, 16, 1).fillRect(0, 0, 1, 16); });
  make(TEXTURES.wall, 16, 16, (g) => { g.fillStyle(PALETTE.slate).fillRect(0, 0, 16, 16); g.fillStyle(PALETTE.silver).fillRect(1, 1, 14, 2); g.fillStyle(PALETTE.slate).fillRect(0, 8, 16, 2); });
  const drawPlayer = (g: Phaser.GameObjects.Graphics, facing: 'up' | 'down' | 'left' | 'right', step: number): void => {
    g.fillStyle(PALETTE.ink);
    if (facing === 'down' || facing === 'up') {
      g.fillRect(3, 0, 10, 7); g.fillRect(1, 6, 14, 9);
      g.fillStyle(PALETTE.plum).fillRect(4, 1, 8, 3);
      g.fillStyle(facing === 'up' ? PALETTE.plum : PALETTE.gold).fillRect(4, 3, 8, 4);
      g.fillStyle(PALETTE.green).fillRect(2, 7, 12, 7);
      if (facing === 'down') { g.fillStyle(PALETTE.ink).fillRect(5, 5, 1, 1).fillRect(10, 5, 1, 1); }
      else { g.fillStyle(PALETTE.silver).fillRect(5, 8, 6, 1); }
    } else {
      g.fillRect(2, 2, 11, 12); g.fillStyle(PALETTE.plum).fillRect(4, 1, 8, 4);
      g.fillStyle(PALETTE.gold).fillRect(facing === 'left' ? 3 : 9, 4, 4, 4);
      g.fillStyle(PALETTE.green).fillRect(3, 7, 10, 7);
      g.fillStyle(PALETTE.silver).fillRect(facing === 'left' ? 3 : 11, 8, 1, 2);
    }
    g.fillStyle(PALETTE.ink).fillRect(step ? 3 : 4, 14, 4, 2).fillRect(step ? 10 : 9, 14, 4, 2);
  };
  const playerFrames: Array<[string, 'up' | 'down' | 'left' | 'right', number]> = [
    [TEXTURES.playerUpA, 'up', 0], [TEXTURES.playerUpB, 'up', 1], [TEXTURES.playerDownA, 'down', 0], [TEXTURES.playerDownB, 'down', 1],
    [TEXTURES.playerLeftA, 'left', 0], [TEXTURES.playerLeftB, 'left', 1], [TEXTURES.playerRightA, 'right', 0], [TEXTURES.playerRightB, 'right', 1],
  ];
  for (const [texture, facing, step] of playerFrames) make(texture, 16, 16, (g) => drawPlayer(g, facing, step));
  make(TEXTURES.player, 16, 16, (g) => drawPlayer(g, 'down', 0));
  make(TEXTURES.playerWalkA, 16, 16, (g) => drawPlayer(g, 'down', 1));
  make(TEXTURES.playerWalkB, 16, 16, (g) => drawPlayer(g, 'down', 0));
  const block = (key: string, width: number, color: number, accent: number): void => make(key, width, 16, (g) => { g.fillStyle(color).fillRect(0, 2, width, 14); g.fillStyle(accent).fillRect(1, 2, width - 2, 3); g.fillStyle(PALETTE.ink).fillRect(0, 14, width, 2); });
  make(TEXTURES.desk, 32, 16, (g) => {
    g.fillStyle(PALETTE.ink).fillRect(0, 2, 32, 14);
    g.fillStyle(PALETTE.coral).fillRect(1, 3, 30, 10); g.fillStyle(PALETTE.gold).fillRect(2, 3, 28, 2);
    g.fillStyle(PALETTE.ink).fillRect(7, 1, 14, 9); g.fillStyle(PALETTE.sky).fillRect(8, 2, 12, 7);
    g.fillStyle(PALETTE.lime).fillRect(9, 3, 3, 1).fillRect(10, 5, 5, 1).fillRect(9, 7, 4, 1);
    g.fillStyle(PALETTE.gold).fillRect(22, 8, 7, 2); g.fillStyle(PALETTE.paper).fillRect(23, 7, 4, 1);
  });
  make(TEXTURES.coffee, 16, 16, (g) => {
    g.fillStyle(PALETTE.ink).fillRect(1, 1, 14, 15); g.fillStyle(PALETTE.plum).fillRect(2, 2, 12, 13); g.fillStyle(PALETTE.silver).fillRect(3, 2, 10, 3);
    g.fillStyle(PALETTE.charcoal).fillRect(4, 6, 8, 5); g.fillStyle(PALETTE.lime).fillRect(6, 7, 4, 2);
    g.fillStyle(PALETTE.plum).fillRect(5, 12, 6, 2); g.fillStyle(PALETTE.ink).fillRect(0, 14, 16, 2);
  });
  for (let count = 0; count < TEXTURES.whiteboardStates.length; count++) {
    make(TEXTURES.whiteboardStates[count]!, 32, 16, (g) => {
      g.fillStyle(PALETTE.ink).fillRect(0, 1, 32, 15); g.fillStyle(PALETTE.teal).fillRect(1, 2, 30, 12); g.fillStyle(PALETTE.aqua).fillRect(3, 3, 26, 9);
      g.lineStyle(1, PALETTE.teal).lineBetween(5, 5, 12, 5).lineBetween(5, 8, 10, 8);
      if (count > 0) g.lineStyle(1, PALETTE.rose).lineBetween(15, 5, 21, 8);
      if (count > 1) g.lineStyle(1, PALETTE.blue).lineBetween(23, 5, 27, 5).lineBetween(23, 8, 27, 8);
      if (count > 2) g.lineStyle(1, PALETTE.gold).lineBetween(13, 9, 20, 9);
      g.fillStyle(PALETTE.ink).fillRect(1, 13, 30, 2);
    });
  }
  block(TEXTURES.whiteboard, 32, PALETTE.teal, PALETTE.aqua);
  make(TEXTURES.terminal, 16, 16, (g) => {
    g.fillStyle(PALETTE.ink).fillRect(0, 1, 16, 15); g.fillStyle(PALETTE.green).fillRect(1, 2, 14, 12); g.fillStyle(PALETTE.navy).fillRect(3, 4, 10, 7);
    g.fillStyle(PALETTE.lime).fillRect(4, 5, 5, 1).fillRect(4, 7, 7, 1).fillRect(4, 9, 2, 1);
    g.fillStyle(PALETTE.ink).fillRect(0, 14, 16, 2);
  });
  const drawTeammate = (g: Phaser.GameObjects.Graphics, blink: boolean): void => {
    g.fillStyle(PALETTE.ink).fillRect(2, 0, 8, 7).fillRect(0, 6, 12, 9);
    g.fillStyle(PALETTE.plum).fillRect(2, 2, 2, 4).fillRect(8, 2, 2, 4);
    g.fillStyle(PALETTE.gold).fillRect(3, 1, 6, 5);
    g.fillStyle(PALETTE.paper).fillRect(4, 3, 1, blink ? 1 : 2).fillRect(7, 3, 1, blink ? 1 : 2);
    g.fillStyle(PALETTE.blue).fillRect(1, 7, 10, 7);
    g.fillStyle(PALETTE.silver).fillRect(5, 8, 2, 3);
    g.fillStyle(PALETTE.ink).fillRect(2, 14, 3, 2).fillRect(7, 14, 3, 2);
  };
  make(TEXTURES.teammate, 12, 16, (g) => drawTeammate(g, false));
  make(TEXTURES.teammateIdleA, 12, 16, (g) => drawTeammate(g, false));
  make(TEXTURES.teammateIdleB, 12, 16, (g) => drawTeammate(g, true));
  make(TEXTURES.rug, 64, 32, (g) => {
    g.fillStyle(PALETTE.plum).fillRect(0, 0, 64, 32); g.fillStyle(PALETTE.plum).fillRect(2, 2, 60, 28);
    g.fillStyle(PALETTE.navy).fillRect(5, 5, 54, 22); g.fillStyle(PALETTE.slate).fillRect(10, 9, 44, 14);
  });
  make(TEXTURES.poster, 16, 24, (g) => { g.fillStyle(PALETTE.gold).fillRect(0, 0, 16, 24); g.fillStyle(PALETTE.navy).fillRect(2, 2, 12, 20); g.fillStyle(PALETTE.lime).fillRect(4, 5, 8, 4); g.fillStyle(PALETTE.gold).fillRect(5, 12, 6, 2); g.fillStyle(PALETTE.silver).fillRect(4, 16, 8, 1); });
  make(TEXTURES.window, 32, 24, (g) => { g.fillStyle(PALETTE.silver).fillRect(0, 0, 32, 24); g.fillStyle(PALETTE.navy).fillRect(2, 2, 28, 20); g.fillStyle(PALETTE.sky).fillRect(4, 4, 11, 7); g.fillRect(17, 4, 11, 7); g.fillRect(4, 13, 11, 7); g.fillRect(17, 13, 11, 7); g.fillStyle(PALETTE.gold).fillRect(22, 5, 3, 3); });
  make(TEXTURES.steam, 4, 8, (g) => { g.fillStyle(PALETTE.aqua, 0.85).fillRect(1, 1, 2, 6); });
  make(TEXTURES.judge, 24, 32, (g) => {
    g.fillStyle(PALETTE.ink).fillRect(5, 0, 14, 16).fillRect(2, 14, 20, 17);
    g.fillStyle(PALETTE.plum).fillRect(6, 1, 12, 7);
    g.fillStyle(PALETTE.gold).fillRect(7, 5, 10, 10);
    g.fillStyle(PALETTE.charcoal).fillRect(3, 15, 18, 15);
    g.fillStyle(PALETTE.paper).fillRect(8, 16, 8, 8);
    g.fillStyle(PALETTE.rose).fillRect(11, 16, 3, 10);
    g.fillStyle(PALETTE.ink).fillRect(8, 9, 3, 2).fillRect(14, 9, 3, 2);
    g.lineStyle(1, PALETTE.ink).strokeRect(7, 8, 5, 4).strokeRect(13, 8, 5, 4).lineBetween(12, 10, 13, 10);
    g.fillStyle(PALETTE.gold).fillRect(16, 20, 5, 8);
    g.fillStyle(PALETTE.ink).fillRect(17, 21, 3, 1).fillRect(17, 23, 3, 1).fillRect(17, 25, 2, 1);
    g.fillStyle(PALETTE.silver).fillRect(5, 28, 5, 4);
    g.fillRect(14, 28, 5, 4);
  });
  make(TEXTURES.playerBack, 20, 28, (g) => {
    g.fillStyle(PALETTE.plum).fillRect(5, 1, 10, 8);
    g.fillStyle(PALETTE.green).fillRect(3, 8, 14, 15);
    g.fillStyle(PALETTE.green).fillRect(4, 8, 12, 3);
    g.fillStyle(PALETTE.gold).fillRect(6, 4, 8, 5);
    g.fillStyle(PALETTE.charcoal).fillRect(4, 23, 5, 5);
    g.fillRect(11, 23, 5, 5);
  });

  // Mentor NPC (glasses, teal hoodie, clipboard)
  make(TEXTURES.mentor, 12, 16, (g) => {
    g.fillStyle(PALETTE.ink).fillRect(2, 0, 8, 7).fillRect(0, 6, 12, 9);
    g.fillStyle(PALETTE.silver).fillRect(3, 1, 6, 3);
    g.fillStyle(PALETTE.gold).fillRect(3, 3, 6, 3);
    g.fillStyle(PALETTE.ink).fillRect(4, 4, 1, 1).fillRect(7, 4, 1, 1);
    g.fillStyle(PALETTE.teal).fillRect(1, 7, 10, 7);
    g.fillStyle(PALETTE.paper).fillRect(8, 8, 3, 4);
    g.fillStyle(PALETTE.ink).fillRect(2, 14, 3, 2).fillRect(7, 14, 3, 2);
  });

  // Golden VC cameo judge for secret ending
  make(TEXTURES.vcJudge, 24, 32, (g) => {
    g.fillStyle(PALETTE.ink).fillRect(5, 0, 14, 16).fillRect(2, 14, 20, 17);
    g.fillStyle(PALETTE.gold).fillRect(6, 1, 12, 7);
    g.fillStyle(PALETTE.coral).fillRect(7, 5, 10, 10);
    g.fillStyle(PALETTE.gold).fillRect(3, 15, 18, 15);
    g.fillStyle(PALETTE.paper).fillRect(8, 16, 8, 8);
    g.fillStyle(PALETTE.aqua).fillRect(11, 16, 3, 10);
    g.fillStyle(PALETTE.ink).fillRect(7, 8, 5, 3).fillRect(13, 8, 5, 3);
    g.fillStyle(PALETTE.aqua).fillRect(8, 9, 3, 1).fillRect(14, 9, 3, 1);
    g.fillStyle(PALETTE.lime).fillRect(16, 20, 6, 6);
    g.fillStyle(PALETTE.ink).fillRect(17, 22, 4, 1);
    g.fillStyle(PALETTE.charcoal).fillRect(5, 28, 5, 4).fillRect(14, 28, 5, 4);
  });

  // Crawling floor bug sprite
  make(TEXTURES.floorBug, 8, 8, (g) => {
    g.fillStyle(PALETTE.ink).fillRect(1, 2, 6, 4);
    g.fillStyle(PALETTE.rose).fillRect(2, 2, 4, 4);
    g.fillStyle(PALETTE.coral).fillRect(3, 3, 2, 1);
    g.fillStyle(PALETTE.ink).fillRect(0, 2, 1, 1).fillRect(7, 2, 1, 1).fillRect(0, 5, 1, 1).fillRect(7, 5, 1, 1);
  });

  // Random floor pickups (10x10 outlined crisp pixel icons)
  make(TEXTURES.pickupEnergy, 10, 10, (g) => {
    g.fillStyle(PALETTE.ink).fillRect(2, 0, 6, 10);
    g.fillStyle(PALETTE.blue).fillRect(3, 1, 4, 8);
    g.fillStyle(PALETTE.gold).fillRect(4, 2, 2, 2).fillRect(3, 4, 4, 2).fillRect(4, 6, 2, 2);
    g.fillStyle(PALETTE.silver).fillRect(3, 1, 4, 1);
  });
  make(TEXTURES.pickupDuck, 10, 10, (g) => {
    g.fillStyle(PALETTE.ink).fillRect(2, 1, 5, 4).fillRect(1, 4, 8, 5);
    g.fillStyle(PALETTE.gold).fillRect(3, 2, 3, 3).fillRect(2, 5, 6, 3);
    g.fillStyle(PALETTE.coral).fillRect(6, 3, 2, 1);
    g.fillStyle(PALETTE.ink).fillRect(4, 2, 1, 1);
  });
  make(TEXTURES.pickupPizza, 10, 10, (g) => {
    g.fillStyle(PALETTE.ink).fillRect(1, 1, 8, 2).fillRect(2, 3, 6, 3).fillRect(3, 6, 4, 2).fillRect(4, 8, 2, 1);
    g.fillStyle(PALETTE.coral).fillRect(2, 2, 6, 1);
    g.fillStyle(PALETTE.gold).fillRect(3, 3, 4, 3).fillRect(4, 6, 2, 2);
    g.fillStyle(PALETTE.rose).fillRect(3, 4, 1, 1).fillRect(6, 4, 1, 1).fillRect(4, 6, 1, 1);
  });
  make(TEXTURES.pickupStack, 10, 10, (g) => {
    g.fillStyle(PALETTE.ink).fillRect(1, 1, 8, 8);
    g.fillStyle(PALETTE.paper).fillRect(2, 2, 6, 6);
    g.fillStyle(PALETTE.sky).fillRect(2, 2, 6, 2);
    g.fillStyle(PALETTE.coral).fillRect(3, 5, 4, 1).fillRect(3, 6, 3, 1);
  });
  make(TEXTURES.pickupWifi, 10, 10, (g) => {
    g.fillStyle(PALETTE.ink).fillRect(1, 4, 8, 5).fillRect(3, 1, 1, 3).fillRect(6, 1, 1, 3);
    g.fillStyle(PALETTE.charcoal).fillRect(2, 5, 6, 3);
    g.fillStyle(PALETTE.lime).fillRect(3, 6, 1, 1).fillRect(5, 6, 1, 1);
    g.fillStyle(PALETTE.aqua).fillRect(3, 1, 1, 1).fillRect(6, 1, 1, 1);
  });

  // Animated decorative props: lava lamp & blinking server rack
  const drawLava = (g: Phaser.GameObjects.Graphics, shift: number): void => {
    g.fillStyle(PALETTE.ink).fillRect(2, 0, 6, 16);
    g.fillStyle(PALETTE.silver).fillRect(3, 1, 4, 2).fillRect(2, 12, 6, 3);
    g.fillStyle(PALETTE.plum).fillRect(3, 3, 4, 9);
    g.fillStyle(PALETTE.coral).fillRect(3, 4 + shift, 3, 3);
    g.fillStyle(PALETTE.gold).fillRect(4, 9 - shift, 2, 2);
  };
  make(TEXTURES.lavaLampA, 10, 16, (g) => drawLava(g, 0));
  make(TEXTURES.lavaLampB, 10, 16, (g) => drawLava(g, 2));

  const drawRack = (g: Phaser.GameObjects.Graphics, alt: boolean): void => {
    g.fillStyle(PALETTE.ink).fillRect(0, 0, 14, 24);
    g.fillStyle(PALETTE.charcoal).fillRect(1, 1, 12, 22);
    for (let row = 3; row < 20; row += 5) {
      g.fillStyle(PALETTE.slate).fillRect(2, row, 10, 3);
      g.fillStyle(alt ? PALETTE.lime : PALETTE.aqua).fillRect(3, row + 1, 2, 1);
      g.fillStyle(alt ? PALETTE.coral : PALETTE.gold).fillRect(6, row + 1, 1, 1);
      g.fillStyle(PALETTE.navy).fillRect(8, row + 1, 3, 1);
    }
  };
  make(TEXTURES.serverRackA, 14, 24, (g) => drawRack(g, false));
  make(TEXTURES.serverRackB, 14, 24, (g) => drawRack(g, true));
}
