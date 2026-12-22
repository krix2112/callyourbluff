import Phaser from 'phaser';
import { sfx } from '../systems/sfx';

const HOW_TO_PLAY_KEY = 'hackathon-panic-sim-howto-seen';

export class TitleScene extends Phaser.Scene {
  private howToOverlay?: Phaser.GameObjects.Container;

  constructor() { super('TitleScene'); }

  create(): void {
    this.cameras.main.setBackgroundColor('#101522');
    sfx.attach(this, 310, 4);
    const art = this.add.graphics();
    art.fillStyle(0x233148).fillRect(0, 0, 320, 180);
    art.fillStyle(0x1c2839).fillRect(0, 118, 320, 62);
    for (let x = 0; x < 320; x += 16) art.lineStyle(1, 0x2e4055, 0.7).lineBetween(x, 118, x, 180);
    for (let y = 118; y < 180; y += 16) art.lineStyle(1, 0x2e4055, 0.7).lineBetween(0, y, 320, y);
    art.fillStyle(0xf6d365).fillRect(28, 108, 14, 10).fillRect(278, 94, 12, 24);
    art.fillStyle(0x55d6a6).fillRect(44, 108, 12, 10).fillRect(262, 108, 12, 10);

    this.add.text(160, 39, 'HACKATHON', { fontFamily: 'Press Start 2P', fontSize: '10px', color: '#f6d365' }).setOrigin(0.5);
    this.add.text(160, 56, 'PANIC SIM', { fontFamily: 'Press Start 2P', fontSize: '12px', color: '#ffffff' }).setOrigin(0.5);
    this.add.text(160, 77, '6 hours. 1 demo. Zero chill.', { fontFamily: 'Press Start 2P', fontSize: '5px', color: '#a9d7ff' }).setOrigin(0.5);
    const start = this.add.text(160, 98, 'PRESS SPACE TO START', { fontFamily: 'Press Start 2P', fontSize: '6px', color: '#ffffff' }).setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });
    this.add.text(160, 137, 'Based on the real chaos of every student hackathon.', {
      fontFamily: 'Press Start 2P', fontSize: '4px', color: '#91a3b8', wordWrap: { width: 290 }, align: 'center',
    }).setOrigin(0.5);
    this.add.text(160, 155, 'H: HOW TO PLAY     M: SOUND', { fontFamily: 'Press Start 2P', fontSize: '4px', color: '#a9d7ff' }).setOrigin(0.5);

    if (!this.hasSeenHowToPlay()) this.showHowToPlay();
    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-H', this.toggleHowToPlay, this);
    keyboard?.on('keydown-SPACE', this.startGame, this);
    this.events.once('shutdown', () => {
      keyboard?.off('keydown-H', this.toggleHowToPlay, this);
      keyboard?.off('keydown-SPACE', this.startGame, this);
    });
  }

  private toggleHowToPlay(): void {
    sfx.play('menu');
    if (this.howToOverlay) {
      this.howToOverlay.destroy(true);
      this.howToOverlay = undefined;
      this.markHowToPlaySeen();
    } else this.showHowToPlay();
  }

  private showHowToPlay(): void {
    const panel = this.add.rectangle(160, 91, 276, 116, 0x101722, 0.97).setStrokeStyle(2, 0x8da5c0);
    const title = this.add.text(160, 43, 'HOW TO PLAY', { fontFamily: 'Press Start 2P', fontSize: '7px', color: '#f6d365' }).setOrigin(0.5);
    const lines = this.add.text(37, 61, [
      'WASD move',
      'E use station',
      'Answer crises (1/2/3 or type your own move)',
      'Survive to Demo Day',
    ], { fontFamily: 'Press Start 2P', fontSize: '5px', color: '#ffffff', lineSpacing: 7, wordWrap: { width: 248 } });
    const close = this.add.text(160, 135, 'H OR SPACE TO CLOSE', { fontFamily: 'Press Start 2P', fontSize: '4px', color: '#9fb5ce' }).setOrigin(0.5);
    this.howToOverlay = this.add.container(0, 0, [panel, title, lines, close]).setDepth(20);
  }

  private startGame(): void {
    sfx.play('menu');
    if (this.howToOverlay) {
      this.howToOverlay.destroy(true);
      this.howToOverlay = undefined;
      this.markHowToPlaySeen();
      return;
    }
    this.scene.start('GameScene');
  }

  private hasSeenHowToPlay(): boolean {
    try { return localStorage.getItem(HOW_TO_PLAY_KEY) === 'yes'; }
    catch { return false; }
  }

  private markHowToPlaySeen(): void {
    try { localStorage.setItem(HOW_TO_PLAY_KEY, 'yes'); }
    catch { /* The overlay can still be dismissed without storage. */ }
  }
}
