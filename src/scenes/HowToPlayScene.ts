import Phaser from 'phaser';
import { createPlaceholderTextures, TEXTURES } from '../systems/placeholderArt';
import { sfx } from '../systems/sfx';

export class HowToPlayScene extends Phaser.Scene {
  constructor() { super('HowToPlayScene'); }

  create(): void {
    this.cameras.main.setBackgroundColor('#0d1220');
    sfx.attach(this, 310, 4);
    createPlaceholderTextures(this);
    this.add.rectangle(160, 90, 312, 174, 0x17202c).setStrokeStyle(2, 0x65758b);
    this.add.text(10, 7, 'HOW TO PLAY', { fontFamily: 'Press Start 2P', fontSize: '6px', color: '#f6d365' });
    this.add.text(10, 20, 'Survive 6 hours of hackathon chaos, then win over the Judge at Demo Day.', {
      fontFamily: 'Press Start 2P', fontSize: '3px', color: '#d5e1ed', wordWrap: { width: 295 },
    });
    this.add.text(10, 31, 'WASD / ARROWS MOVE   E USE STATION', { fontFamily: 'Press Start 2P', fontSize: '3px', color: '#a9d7ff' });
    this.add.text(10, 38, '1/2/3 OR TYPE TO ANSWER   M MUTE', { fontFamily: 'Press Start 2P', fontSize: '3px', color: '#a9d7ff' });

    const guides = [
      { texture: TEXTURES.desk, text: 'DESK code (+progress, risk bugs)' },
      { texture: TEXTURES.coffee, text: 'COFFEE (+energy)' },
      { texture: TEXTURES.teammate, text: 'TEAMMATE (+morale)' },
      { texture: TEXTURES.whiteboard, text: 'WHITEBOARD cut a feature (+progress, -morale)' },
      { texture: TEXTURES.terminal, text: 'TERMINAL deploy (needs few bugs)' },
    ];
    guides.forEach((guide, index) => {
      const y = 49 + index * 10;
      this.add.image(18, y + 2, guide.texture).setScale(0.65);
      this.add.text(31, y, guide.text, { fontFamily: 'Press Start 2P', fontSize: '3px', color: '#ffffff' });
    });
    this.add.text(10, 102, 'PROGRESS: BUILD COMPLETION', { fontFamily: 'Press Start 2P', fontSize: '3px', color: '#80dfae' });
    this.add.text(10, 109, 'ENERGY: YOUR STAMINA', { fontFamily: 'Press Start 2P', fontSize: '3px', color: '#f5c45e' });
    this.add.text(10, 116, 'MORALE: TEAM SPIRIT', { fontFamily: 'Press Start 2P', fontSize: '3px', color: '#8bd3ff' });
    this.add.text(10, 123, 'BUGS: DEMO-DAY TROUBLE', { fontFamily: 'Press Start 2P', fontSize: '3px', color: '#ff8088' });
    this.add.text(10, 135, 'Crises hit every ~30s. Type your own clever move: the AI judges it.', {
      fontFamily: 'Press Start 2P', fontSize: '3px', color: '#c8d5e3', wordWrap: { width: 296 },
    });
    const start = this.add.text(160, 159, 'PRESS SPACE TO START THE CLOCK', {
      fontFamily: 'Press Start 2P', fontSize: '4px', color: '#ffffff', backgroundColor: '#26374a', padding: { x: 4, y: 3 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: start, alpha: 0.55, duration: 700, yoyo: true, repeat: -1 });
    start.on('pointerdown', () => this.startGame());
    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-SPACE', this.startGame, this);
    this.events.once('shutdown', () => keyboard?.off('keydown-SPACE', this.startGame, this));
  }

  private startGame(): void {
    sfx.play('confirm');
    this.scene.start('GameScene');
  }
}
