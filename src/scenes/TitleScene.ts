import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { createPlaceholderTextures, TEXTURES } from '../systems/placeholderArt';
import { sfx } from '../systems/sfx';

export class TitleScene extends Phaser.Scene {
  constructor() { super('TitleScene'); }

  create(): void {
    configurePixelScene(this);
    this.cameras.main.setBackgroundColor('#0d1220');
    sfx.attach(this, 310, 4);
    createPlaceholderTextures(this);
    const art = this.add.graphics();
    art.fillStyle(0x17202c).fillRect(0, 0, 320, 180);
    art.fillStyle(0x1f2c3e).fillRect(0, 113, 320, 67);
    for (let x = 0; x < 320; x += 16) art.lineStyle(1, 0x2d4055, 0.65).lineBetween(x, 113, x, 180);
    for (let y = 113; y < 180; y += 16) art.lineStyle(1, 0x2d4055, 0.65).lineBetween(0, y, 320, y);
    art.fillStyle(0x394d63).fillRect(25, 113, 74, 5).fillRect(221, 113, 74, 5);
    const player = this.add.image(54, 106, TEXTURES.player).setDepth(2).setScale(2);
    this.tweens.add({ targets: player, y: 101, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    for (let index = 0; index < 4; index++) {
      const bug = this.add.graphics().setPosition(118 + index * 25, 102 - (index % 2) * 12).setDepth(3);
      bug.fillStyle(0xff6977).fillRect(-3, -2, 6, 4).fillRect(-5, -1, 2, 1).fillRect(3, -1, 2, 1);
      this.tweens.add({ targets: bug, y: bug.y - 7, alpha: 0.25, duration: 800 + index * 110, yoyo: true, repeat: -1 });
    }

    this.add.text(162, 42, 'HACKATHON PANIC SIM', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#1a1c2c' }).setOrigin(0.5).setDepth(3);
    this.add.text(160, 40, 'HACKATHON PANIC SIM', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffcd75' }).setOrigin(0.5).setDepth(4);
    this.add.text(160, 62, '6 hours. 1 demo. Zero chill.', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#c2d2e3' }).setOrigin(0.5);
    const start = this.add.text(160, 88, 'PRESS SPACE / CLICK TO START', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffffff', backgroundColor: '#26374a', padding: { x: 4, y: 3 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: start, alpha: 0.25, duration: 650, yoyo: true, repeat: -1 });
    start.on('pointerdown', () => this.startEntry());
    this.add.text(160, 128, 'Based on the real chaos of every student hackathon.', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#b3c1d2',
    }).setOrigin(0.5);
    this.add.text(160, 139, 'Built for LARPATHON 2026 | Team TeenTitans', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#91a3b8',
    }).setOrigin(0.5);
    this.add.text(160, 154, 'H: HOW TO PLAY      M: MUTE', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#a9d7ff' }).setOrigin(0.5);

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-SPACE', this.startEntry, this);
    keyboard?.on('keydown-H', this.openHowToPlay, this);
    this.events.once('shutdown', () => {
      keyboard?.off('keydown-SPACE', this.startEntry, this);
      keyboard?.off('keydown-H', this.openHowToPlay, this);
    });
  }

  private startEntry(): void {
    sfx.play('confirm');
    this.scene.start('NameEntryScene');
  }

  private openHowToPlay(): void {
    sfx.play('menu');
    this.scene.start('HowToPlayScene');
  }
}
