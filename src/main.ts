import Phaser from 'phaser';
import '@fontsource/press-start-2p/latin-400.css';
import './style.css';
import { GAME_HEIGHT, GAME_WIDTH, isClassicMode } from './config/render';
import { launchClassicGame } from './classic/launchClassic';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { NameScene } from './scenes/NameScene';
import { LobbyScene } from './scenes/LobbyScene';
import { LevelSelectScene } from './scenes/LevelSelectScene';
import { ShopScene } from './scenes/ShopScene';
import { PerkDraftScene } from './scenes/PerkDraftScene';
import { BriefingScene } from './scenes/BriefingScene';
import { HallScene } from './scenes/HallScene';
import { InterviewScene } from './scenes/InterviewScene';
import { MeetingScene } from './scenes/MeetingScene';
import { DemoDayScene } from './scenes/DemoDayScene';
import { RecapScene } from './scenes/RecapScene';
import { StackRunScene } from './scenes/StackRunScene';

window.addEventListener('keydown', (event) => {
  if (event.key.startsWith('Arrow')) event.preventDefault();
}, { passive: false });

const launch = (): void => {
  if (isClassicMode()) {
    launchClassicGame();
    return;
  }
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'app',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#0f1019',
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
    scene: [
      BootScene,
      TitleScene,
      NameScene,
      LobbyScene,
      LevelSelectScene,
      ShopScene,
      PerkDraftScene,
      BriefingScene,
      HallScene,
      InterviewScene,
      MeetingScene,
      DemoDayScene,
      RecapScene,
      StackRunScene,
    ],
  });
};

void Promise.all([
  document.fonts.load('8px "Press Start 2P"'),
  document.fonts.load('16px "Press Start 2P"'),
  document.fonts.load('24px "Press Start 2P"'),
  document.fonts.load('32px "Press Start 2P"'),
  document.fonts.load('64px "Press Start 2P"'),
]).then(launch, launch);

window.addEventListener('error', (event) => {
  console.error('[Game runtime error]', event.message);
});
window.addEventListener('unhandledrejection', (event) => {
  console.error('[Game async error]', event.reason);
});
