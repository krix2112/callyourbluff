import Phaser from 'phaser';

export class TitleScene extends Phaser.Scene {
  constructor() { super('TitleScene'); }

  create(): void {
    this.add.text(160, 72, 'TITLE SCENE', { fontFamily: 'monospace', fontSize: '16px', color: '#f6d365' }).setOrigin(0.5);
    this.add.text(160, 108, 'PRESS SPACE TO START', { fontFamily: 'monospace', fontSize: '9px', color: '#ffffff' }).setOrigin(0.5);
    this.input.keyboard?.once('keydown-SPACE', () => this.scene.start('GameScene'));
  }
}
