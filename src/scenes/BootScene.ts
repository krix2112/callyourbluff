import Phaser from 'phaser';
import { audio } from '../systems/audio';
import { ensureWorldTextures } from '../systems/art';
import { syncCrtOverlay } from '../systems/fx';

export class BootScene extends Phaser.Scene {
  constructor() { super('BootScene'); }

  create(): void {
    syncCrtOverlay();
    ensureWorldTextures(this, audio.getSettings().colorblindPalette);
    this.scene.start('TitleScene');
  }
}
