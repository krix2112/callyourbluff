import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { attachCrtHotkey, wipeToScene } from '../systems/juice';
import { createPlaceholderTextures, TEXTURES } from '../systems/placeholderArt';
import { sfx } from '../systems/sfx';

export class HowToPlayScene extends Phaser.Scene {
  constructor() { super('HowToPlayScene'); }

  create(): void {
    configurePixelScene(this);
    attachCrtHotkey(this);
    this.cameras.main.setBackgroundColor('#0d1220');
    sfx.attach(this, 310, 4);
    createPlaceholderTextures(this);
    this.add.rectangle(160, 90, 312, 174, 0x17202c).setStrokeStyle(2, 0x65758b);
    this.add.text(10, 7, 'HOW TO PLAY', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f6d365' });
    this.add.text(10, 20, 'Survive hackathon chaos, then win over the Judge at Demo Day.', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#d5e1ed', wordWrap: { width: 295 },
    });
    this.add.text(10, 39, 'WASD/ARROWS MOVE   E: MINI-GAME', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#a9d7ff' });
    this.add.text(10, 48, 'P: PANIC   C: CRT   M: MUTE', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#a9d7ff' });

    const guides = [
      { texture: TEXTURES.desk, text: 'DESK: code, gain progress, risk bugs' },
      { texture: TEXTURES.coffee, text: 'COFFEE: restore energy' },
      { texture: TEXTURES.teammate, text: 'TEAMMATE: boost morale' },
      { texture: TEXTURES.whiteboard, text: 'WHITEBOARD: cut a feature for progress' },
      { texture: TEXTURES.terminal, text: 'TERMINAL: deploy when bugs are low' },
    ];
    guides.forEach((guide, index) => {
      const y = 59 + index * 9;
      this.add.image(18, y + 2, guide.texture).setScale(1);
      this.add.text(31, y, guide.text, { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffffff' });
    });
    this.add.text(10, 109, 'PROGRESS: BUILD', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#80dfae' });
    this.add.text(165, 109, 'ENERGY: STAMINA', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f5c45e' });
    this.add.text(10, 119, 'MORALE: TEAM SPIRIT', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#8bd3ff' });
    this.add.text(165, 119, 'BUGS: DEMO TROUBLE', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ff8088' });
    this.add.text(10, 135, 'Crises every 30s. Type your own move for AI review.', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#c8d5e3', wordWrap: { width: 296 },
    });
    const start = this.add.text(160, 164, 'PRESS SPACE TO START', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffffff', backgroundColor: '#26374a', padding: { x: 4, y: 3 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: start, alpha: 0.55, duration: 700, yoyo: true, repeat: -1 });
    start.on('pointerdown', () => this.startGame());
    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-SPACE', this.startGame, this);
    this.events.once('shutdown', () => keyboard?.off('keydown-SPACE', this.startGame, this));
  }

  private startGame(): void {
    sfx.play('confirm');
    wipeToScene(this, 'CutsceneScene', { mode: 'intro', nextScene: 'GameScene' });
  }
}
