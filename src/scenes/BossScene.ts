import Phaser from 'phaser';

export class BossScene extends Phaser.Scene {
  constructor() { super('BossScene'); }

  create(): void {
    this.add.text(160, 78, 'BOSS SCENE', { fontFamily: 'monospace', fontSize: '16px', color: '#ff6b6b' }).setOrigin(0.5);
    this.add.text(160, 108, 'PRESS SPACE TO CONTINUE', { fontFamily: 'monospace', fontSize: '9px', color: '#ffffff' }).setOrigin(0.5);
    this.input.keyboard?.once('keydown-SPACE', () => this.scene.start('RecapScene'));
  }
}
