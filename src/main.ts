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
import '@fontsource/press-start-2p/latin-400.css';
import './style.css';

window.addEventListener('keydown', (event) => {
  if (event.key.startsWith('Arrow')) event.preventDefault();
}, { passive: false });

const launchGame = (): void => {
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
};

void Promise.all([
  document.fonts.load('8px "Press Start 2P"'),
  document.fonts.load('16px "Press Start 2P"'),
  document.fonts.load('24px "Press Start 2P"'),
  document.fonts.load('32px "Press Start 2P"'),
  document.fonts.load('64px "Press Start 2P"'),
]).then(launchGame, launchGame);

window.addEventListener('error', (event) => {
  console.error('[Game runtime error]', event.message);
});
window.addEventListener('unhandledrejection', (event) => {
  console.error('[Game async error]', event.reason);
});
