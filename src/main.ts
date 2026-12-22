import '@fontsource/press-start-2p/latin-400.css';
import './style.css';
import { launchClassicGame } from './classic/launchClassic';

window.addEventListener('keydown', (event) => {
  if (event.key.startsWith('Arrow')) event.preventDefault();
}, { passive: false });

const launch = (): void => {
  // Default stays on preserved Classic until Tier 5 wires CODE CREW scenes (classic stays at /?classic=1).
  launchClassicGame();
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
