import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { NameEntryScene } from './scenes/NameEntryScene';
import { HowToPlayScene } from './scenes/HowToPlayScene';
import { CutsceneScene } from './scenes/CutsceneScene';
import { GameScene } from './scenes/GameScene';
import { BossScene } from './scenes/BossScene';
import { RecapScene } from './scenes/RecapScene';
import { GAME_HEIGHT, GAME_WIDTH } from './config/render';

export function launchClassicGame(): void {
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'app',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#101522',
    pixelArt: true,
    antialias: false,
    roundPixels: true,
    render: {
      powerPreference: 'high-performance',
      antialias: false,
      pixelArt: true,
      roundPixels: true,
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      autoRound: true,
    },
    scene: [BootScene, TitleScene, NameEntryScene, HowToPlayScene, CutsceneScene, GameScene, BossScene, RecapScene],
  });
}
