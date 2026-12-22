import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { gameState } from '../state/gameState';
import { sfx } from '../systems/sfx';

const NAME_STORAGE_KEY = 'hackathon-panic-sim-player-name';

export class NameEntryScene extends Phaser.Scene {
  private overlay?: HTMLDivElement;

  constructor() { super('NameEntryScene'); }

  create(): void {
    configurePixelScene(this);
    this.cameras.main.setBackgroundColor('#0d1220');
    sfx.attach(this, 310, 4);
    this.add.rectangle(160, 90, 300, 142, 0x17202c).setStrokeStyle(2, 0x839bb7);
    this.add.text(160, 43, "WHAT'S YOUR NAME, HACKER?", {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f6d365',
    }).setOrigin(0.5);
    this.add.text(160, 64, '12 CHARACTERS MAX', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#92a5ba',
    }).setOrigin(0.5);
    const preview = this.add.text(160, 117, '', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#80dfae' }).setOrigin(0.5);
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:absolute;inset:0;z-index:100;display:grid;place-items:center;font-family:"Press Start 2P";';
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 12;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.value = this.loadStoredName() || (gameState.playerName === 'HACKER' ? '' : gameState.playerName);
    input.style.cssText = 'box-sizing:border-box;width:min(780px,85vw);padding:24px;text-align:center;background:#0f1722;color:#fff;border:2px solid #8299b2;font:24px "Press Start 2P";outline:none;';
    const updatePreview = (): void => {
      input.value = input.value.replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 12);
      preview.setText(`Welcome, ${input.value.trim() || 'HACKER'}!`);
    };
    input.addEventListener('input', updatePreview);
    input.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Enter') {
        event.preventDefault();
        this.confirmName(input.value);
      }
    });
    input.addEventListener('keyup', (event) => event.stopPropagation());
    const confirm = document.createElement('button');
    confirm.type = 'button';
    confirm.textContent = 'CONTINUE';
    confirm.style.cssText = 'margin-top:36px;padding:27px 36px;color:#f6d365;background:#26374a;border:1px solid #839bb7;font:16px "Press Start 2P";cursor:pointer;';
    confirm.addEventListener('click', () => this.confirmName(input.value));
    const panel = document.createElement('div');
    panel.style.cssText = 'display:flex;flex-direction:column;align-items:center;';
    panel.append(input, confirm);
    overlay.append(panel);
    document.querySelector('#app')?.append(overlay);
    this.overlay = overlay;
    updatePreview();
    input.focus();
    this.events.once('shutdown', () => {
      this.overlay?.remove();
      this.overlay = undefined;
    });
  }

  private confirmName(value: string): void {
    const playerName = value.replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 12).trim() || 'HACKER';
    gameState.playerName = playerName;
    try { localStorage.setItem(NAME_STORAGE_KEY, playerName); }
    catch { /* The current run still keeps the entered name in memory. */ }
    sfx.play('confirm');
    this.scene.start('HowToPlayScene');
  }

  private loadStoredName(): string {
    try { return (localStorage.getItem(NAME_STORAGE_KEY) ?? '').replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 12).trim(); }
    catch { return ''; }
  }
}
