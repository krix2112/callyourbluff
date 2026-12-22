import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { GameScene } from './scenes/GameScene';
import { BossScene } from './scenes/BossScene';
import { RecapScene } from './scenes/RecapScene';
import '@fontsource/press-start-2p/latin-400.css';
import './style.css';

window.addEventListener('keydown', (event) => {
  if (event.key.startsWith('Arrow')) event.preventDefault();
}, { passive: false });

const launchGame = (): void => {
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'app',
    width: 320,
    height: 180,
    backgroundColor: '#101522',
    pixelArt: true,
    antialias: false,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      autoRound: true,
    },
    scene: [BootScene, TitleScene, GameScene, BossScene, RecapScene],
  });
};

void document.fonts.load('8px "Press Start 2P"').then(launchGame, launchGame);
