import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { audio } from '../systems/audio';
import { wipeSceneTo } from '../systems/fx';
import { defaultRunConfig } from '../systems/runState';
import { loadPlayerName, savePlayerName } from '../systems/save';
import { makeButton, makePanel, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';

export class NameScene extends Phaser.Scene {
  private overlay?: HTMLDivElement;

  constructor() { super('NameScene'); }

  create(): void {
    configurePixelScene(this);
    this.cameras.main.setBackgroundColor('#121626');
    const c = pal();
    const ov = openOverlay(500);
    ov.style.background = 'transparent';
    this.overlay = ov;

    const panel = makePanel(24, c.gold);
    panel.style.width = 'min(580px, 92%)';
    panel.style.textAlign = 'center';

    const title = document.createElement('h2');
    title.textContent = "WHAT'S YOUR CALLSIGN?";
    title.style.cssText = `font-size:16px;color:${c.gold};margin:0 0 10px;`;
    const sub = document.createElement('div');
    sub.textContent = '12 chars max (letters, digits, spaces, _ or -)';
    sub.style.cssText = `font-size:8px;color:${c.silver};margin-bottom:18px;`;

    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 12;
    input.value = loadPlayerName() || (defaultRunConfig.playerName === 'CODER' ? '' : defaultRunConfig.playerName);
    input.placeholder = 'CODER';
    input.style.cssText = `box-sizing:border-box;width:100%;padding:14px;text-align:center;background:${c.outline};color:${c.paper};border:3px solid ${c.silver};font:18px ${UI_FONT};margin-bottom:18px;`;

    const submit = (): void => {
      audio.unlock();
      const safe = savePlayerName(input.value || 'CODER');
      defaultRunConfig.playerName = safe;
      audio.play('confirm');
      this.overlay?.remove();
      this.overlay = undefined;
      wipeSceneTo(this, 'LobbyScene');
    };

    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
    });

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:12px;justify-content:center;';
    row.append(
      makeButton({ label: 'BACK', onClick: () => { this.overlay?.remove(); this.overlay = undefined; wipeSceneTo(this, 'TitleScene'); } }),
      makeButton({ label: 'TO LOBBY', bg: c.forest, border: c.lime, onClick: submit }),
    );

    panel.append(title, sub, input, row);
    ov.append(panel);
    window.setTimeout(() => input.focus(), 0);

    this.events.once('shutdown', () => {
      this.overlay?.remove();
      this.overlay = undefined;
    });
  }
}
