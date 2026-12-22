import Phaser from 'phaser';

/** All temporary pixel art is generated here so it can be replaced in one place. */
export const TEXTURES = {
  floorA: 'floor-a', floorB: 'floor-b', wall: 'wall', player: 'player', playerWalkA: 'player-walk-a', playerWalkB: 'player-walk-b', desk: 'desk',
  coffee: 'coffee', teammate: 'teammate', whiteboard: 'whiteboard', terminal: 'terminal',
  judge: 'judge', playerBack: 'player-back', poster: 'poster', window: 'window', rug: 'rug', steam: 'steam',
  teammateIdleA: 'teammate-idle-a', teammateIdleB: 'teammate-idle-b',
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

  make(TEXTURES.floorA, 16, 16, (g) => { g.fillStyle(0x293241).fillRect(0, 0, 16, 16); g.fillStyle(0x303b4d).fillRect(1, 1, 7, 7); g.fillRect(9, 9, 6, 6); });
  make(TEXTURES.floorB, 16, 16, (g) => { g.fillStyle(0x252f3e).fillRect(0, 0, 16, 16); g.fillStyle(0x2c3748).fillRect(1, 1, 7, 7); g.fillRect(9, 9, 6, 6); });
  make(TEXTURES.wall, 16, 16, (g) => { g.fillStyle(0x526174).fillRect(0, 0, 16, 16); g.fillStyle(0x708198).fillRect(1, 1, 14, 2); g.fillStyle(0x3c485a).fillRect(0, 8, 16, 2); });
  const drawPlayer = (g: Phaser.GameObjects.Graphics, step: number): void => {
    g.fillStyle(0x55d6a6).fillRect(2, 0, 8, 5); g.fillStyle(0x328d7c).fillRect(1, 5, 10, 7);
    g.fillStyle(0xe2bb89).fillRect(3, 1, 6, 4); g.fillStyle(0x243447).fillRect(step ? 2 : 3, 12, 2, 2); g.fillRect(step ? 8 : 7, 12, 2, 2);
  };
  make(TEXTURES.player, 12, 14, (g) => drawPlayer(g, 0));
  make(TEXTURES.playerWalkA, 12, 14, (g) => drawPlayer(g, 1));
  make(TEXTURES.playerWalkB, 12, 14, (g) => drawPlayer(g, 0));
  const block = (key: string, width: number, color: number, accent: number): void => make(key, width, 16, (g) => { g.fillStyle(color).fillRect(0, 2, width, 14); g.fillStyle(accent).fillRect(1, 2, width - 2, 3); g.fillStyle(0x111827).fillRect(0, 14, width, 2); });
  make(TEXTURES.desk, 32, 16, (g) => {
    g.fillStyle(0x8a5a3c).fillRect(0, 2, 32, 12); g.fillStyle(0xd89a5b).fillRect(1, 2, 30, 2);
    g.fillStyle(0x233245).fillRect(8, 3, 12, 7); g.fillStyle(0x8bd3ff).fillRect(9, 4, 10, 5);
    g.fillStyle(0x4d3441).fillRect(12, 5, 4, 1); g.fillStyle(0xe2bb89).fillRect(22, 9, 7, 2);
    g.fillStyle(0x3c2925).fillRect(0, 14, 32, 2);
  });
  make(TEXTURES.coffee, 16, 16, (g) => {
    g.fillStyle(0x7b4e9a).fillRect(2, 2, 12, 13); g.fillStyle(0xc29be0).fillRect(3, 2, 10, 3);
    g.fillStyle(0x242d3a).fillRect(4, 6, 8, 5); g.fillStyle(0x8ef0bd).fillRect(6, 7, 4, 2);
    g.fillStyle(0x604077).fillRect(5, 12, 6, 2); g.fillStyle(0x111827).fillRect(0, 14, 16, 2);
  });
  for (let count = 0; count < TEXTURES.whiteboardStates.length; count++) {
    make(TEXTURES.whiteboardStates[count]!, 32, 16, (g) => {
      g.fillStyle(0x3b707c).fillRect(0, 2, 32, 14); g.fillStyle(0xc3f1e9).fillRect(2, 3, 28, 9);
      g.lineStyle(1, 0x337f88).lineBetween(5, 5, 12, 5).lineBetween(5, 8, 10, 8);
      if (count > 0) g.lineStyle(1, 0xe16f80).lineBetween(15, 5, 21, 8);
      if (count > 1) g.lineStyle(1, 0x5274b8).lineBetween(23, 5, 27, 5).lineBetween(23, 8, 27, 8);
      if (count > 2) g.lineStyle(1, 0xd89a5b).lineBetween(13, 9, 20, 9);
      g.fillStyle(0x17202c).fillRect(1, 13, 30, 2);
    });
  }
  block(TEXTURES.whiteboard, 32, 0x4b8490, 0xa8edf0);
  make(TEXTURES.terminal, 16, 16, (g) => {
    g.fillStyle(0x397b68).fillRect(1, 2, 14, 13); g.fillStyle(0x102330).fillRect(3, 4, 10, 7);
    g.fillStyle(0x8ef0bd).fillRect(4, 5, 5, 1).fillRect(4, 7, 7, 1).fillRect(4, 9, 2, 1);
    g.fillStyle(0x111827).fillRect(0, 14, 16, 2);
  });
  make(TEXTURES.teammate, 12, 16, (g) => { g.fillStyle(0xf0bc78).fillRect(3, 1, 6, 5); g.fillStyle(0x5766a8).fillRect(1, 6, 10, 8); g.fillStyle(0x252f3e).fillRect(2, 14, 3, 2); g.fillRect(7, 14, 3, 2); g.fillStyle(0xffffff).fillRect(4, 3, 1, 1); g.fillRect(7, 3, 1, 1); });
  make(TEXTURES.teammateIdleA, 12, 16, (g) => { g.fillStyle(0xf0bc78).fillRect(3, 1, 6, 5); g.fillStyle(0x5766a8).fillRect(1, 6, 10, 8); g.fillStyle(0x252f3e).fillRect(2, 14, 3, 2); g.fillRect(7, 14, 3, 2); g.fillStyle(0xffffff).fillRect(4, 3, 1, 1); g.fillRect(7, 3, 1, 1); });
  make(TEXTURES.teammateIdleB, 12, 16, (g) => { g.fillStyle(0xf0bc78).fillRect(3, 1, 6, 5); g.fillStyle(0x5766a8).fillRect(1, 6, 10, 8); g.fillStyle(0x252f3e).fillRect(2, 14, 3, 2); g.fillRect(7, 14, 3, 2); g.fillStyle(0xffffff).fillRect(4, 3, 1, 1); g.fillRect(7, 3, 1, 1); g.fillStyle(0xffd45e).fillRect(10, 4, 1, 1); });
  make(TEXTURES.rug, 64, 32, (g) => {
    g.fillStyle(0x553b5e).fillRect(0, 0, 64, 32); g.fillStyle(0x80566e).fillRect(2, 2, 60, 28);
    g.fillStyle(0x39526a).fillRect(5, 5, 54, 22); g.fillStyle(0x5a7990).fillRect(10, 9, 44, 14);
  });
  make(TEXTURES.poster, 16, 24, (g) => { g.fillStyle(0xe4c17b).fillRect(0, 0, 16, 24); g.fillStyle(0x3b5265).fillRect(2, 2, 12, 20); g.fillStyle(0x80dfae).fillRect(4, 5, 8, 4); g.fillStyle(0xf5c45e).fillRect(5, 12, 6, 2); g.fillStyle(0x9fb5ce).fillRect(4, 16, 8, 1); });
  make(TEXTURES.window, 32, 24, (g) => { g.fillStyle(0x91a3b8).fillRect(0, 0, 32, 24); g.fillStyle(0x1a3348).fillRect(2, 2, 28, 20); g.fillStyle(0x8bd3ff).fillRect(4, 4, 11, 7); g.fillRect(17, 4, 11, 7); g.fillRect(4, 13, 11, 7); g.fillRect(17, 13, 11, 7); g.fillStyle(0xf6d365).fillRect(22, 5, 3, 3); });
  make(TEXTURES.steam, 4, 8, (g) => { g.fillStyle(0xc8e4ef, 0.85).fillRect(1, 1, 2, 6); });
  make(TEXTURES.judge, 24, 32, (g) => {
    g.fillStyle(0x34283a).fillRect(6, 1, 12, 7);
    g.fillStyle(0xe5b787).fillRect(7, 5, 10, 10);
    g.fillStyle(0x252d3b).fillRect(3, 15, 18, 15);
    g.fillStyle(0xf4f0e7).fillRect(8, 16, 8, 8);
    g.fillStyle(0xbd5261).fillRect(11, 16, 3, 10);
    g.fillStyle(0x171d27).fillRect(8, 9, 3, 2);
    g.fillRect(14, 9, 3, 2);
    g.fillStyle(0x9cbbc7).fillRect(5, 28, 5, 4);
    g.fillRect(14, 28, 5, 4);
  });
  make(TEXTURES.playerBack, 20, 28, (g) => {
    g.fillStyle(0x41313d).fillRect(5, 1, 10, 8);
    g.fillStyle(0x328d7c).fillRect(3, 8, 14, 15);
    g.fillStyle(0x55d6a6).fillRect(4, 8, 12, 3);
    g.fillStyle(0xe2bb89).fillRect(6, 4, 8, 5);
    g.fillStyle(0x283448).fillRect(4, 23, 5, 5);
    g.fillRect(11, 23, 5, 5);
  });
}
