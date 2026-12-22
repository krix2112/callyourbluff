import Phaser from 'phaser';
import { gameState } from '../state/gameState';

export class RecapScene extends Phaser.Scene {
  constructor() { super('RecapScene'); }

  create(): void {
    this.add.text(160, 78, 'RECAP SCENE', { fontFamily: 'monospace', fontSize: '16px', color: '#8bd3ff' }).setOrigin(0.5);
    this.add.text(160, 108, 'PRESS SPACE TO RETURN', { fontFamily: 'monospace', fontSize: '9px', color: '#ffffff' }).setOrigin(0.5);
    this.input.keyboard?.once('keydown-SPACE', () => { gameState.reset(); this.scene.start('TitleScene'); });
  }
}
