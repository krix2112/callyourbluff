import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { gameState } from '../state/gameState';
import { attachCrtHotkey, wipeToScene } from '../systems/juice';
import { sfx } from '../systems/sfx';
import { loadPlayerName, savePlayerName } from '../systems/storage';

export class NameEntryScene extends Phaser.Scene {
  private overlay?: HTMLDivElement;

  constructor() { super('NameEntryScene'); }

  create(): void {
    configurePixelScene(this);
    attachCrtHotkey(this);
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
    confirm.style.cssText = 'margin-top:36px;padding:24px 36px;color:#1a1c2c;background:#ffcd75;border:4px solid #f4f4f4;box-shadow:5px 5px #080d16;font:16px "Press Start 2P";cursor:pointer;transition:transform 0.08s;';
    confirm.addEventListener('mouseenter', () => { confirm.style.background = '#a7f070'; confirm.style.transform = 'translateY(-2px)'; });
    confirm.addEventListener('mouseleave', () => { confirm.style.background = '#ffcd75'; confirm.style.transform = 'translateY(0)'; });
    confirm.addEventListener('mousedown', () => { confirm.style.transform = 'translateY(2px)'; });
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
    savePlayerName(playerName);
    sfx.play('confirm');
    wipeToScene(this, 'HowToPlayScene');
  }

  private loadStoredName(): string {
    return loadPlayerName();
  }
}
