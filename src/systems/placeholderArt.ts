import Phaser from 'phaser';

/** All temporary pixel art is generated here so it can be replaced in one place. */
export const TEXTURES = {
  floorA: 'floor-a', floorB: 'floor-b', wall: 'wall', player: 'player', desk: 'desk',
  coffee: 'coffee', teammate: 'teammate', whiteboard: 'whiteboard', terminal: 'terminal',
  judge: 'judge', playerBack: 'player-back',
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
  make(TEXTURES.player, 12, 14, (g) => { g.fillStyle(0x55d6a6).fillRect(2, 0, 8, 5); g.fillStyle(0x328d7c).fillRect(1, 5, 10, 7); g.fillStyle(0xe2bb89).fillRect(3, 1, 6, 4); g.fillStyle(0x243447).fillRect(3, 12, 2, 2); g.fillRect(8, 12, 2, 2); });
  const block = (key: string, width: number, color: number, accent: number): void => make(key, width, 16, (g) => { g.fillStyle(color).fillRect(0, 2, width, 14); g.fillStyle(accent).fillRect(1, 2, width - 2, 3); g.fillStyle(0x111827).fillRect(0, 14, width, 2); });
  block(TEXTURES.desk, 32, 0x8a5a3c, 0xd89a5b);
  block(TEXTURES.coffee, 16, 0x7b4e9a, 0xc29be0);
  block(TEXTURES.whiteboard, 32, 0x4b8490, 0xa8edf0);
  block(TEXTURES.terminal, 16, 0x397b68, 0x8ef0bd);
  make(TEXTURES.teammate, 12, 16, (g) => { g.fillStyle(0xf0bc78).fillRect(3, 1, 6, 5); g.fillStyle(0x5766a8).fillRect(1, 6, 10, 8); g.fillStyle(0x252f3e).fillRect(2, 14, 3, 2); g.fillRect(7, 14, 3, 2); g.fillStyle(0xffffff).fillRect(4, 3, 1, 1); g.fillRect(7, 3, 1, 1); });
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
