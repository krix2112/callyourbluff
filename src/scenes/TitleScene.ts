import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { gameState } from '../state/gameState';
import { attachCrtHotkey } from '../systems/juice';
import { createPlaceholderTextures, TEXTURES } from '../systems/placeholderArt';
import { getTodaySeed } from '../systems/rng';
import { sfx } from '../systems/sfx';
import { loadHighScores } from '../systems/storage';
import { AchievementsOverlay } from '../ui/AchievementsOverlay';

export class TitleScene extends Phaser.Scene {
  private achOverlay?: AchievementsOverlay;
  private dailyOn = false;

  constructor() { super('TitleScene'); }

  create(): void {
    configurePixelScene(this);
    attachCrtHotkey(this);
    this.cameras.main.setBackgroundColor('#0d1220');
    this.dailyOn = gameState.dailySeed !== null;
    sfx.attach(this, 310, 4);
    createPlaceholderTextures(this);

    const art = this.add.graphics();
    art.fillStyle(0x17202c).fillRect(0, 0, 320, 180);
    art.fillStyle(0x1f2c3e).fillRect(0, 113, 320, 67);
    for (let x = 0; x < 320; x += 16) art.lineStyle(1, 0x2d4055, 0.65).lineBetween(x, 113, x, 180);
    for (let y = 113; y < 180; y += 16) art.lineStyle(1, 0x2d4055, 0.65).lineBetween(0, y, 320, y);
    art.fillStyle(0x394d63).fillRect(25, 113, 74, 5).fillRect(221, 113, 74, 5);
    const player = this.add.image(42, 104, TEXTURES.player).setDepth(2).setScale(2);
    this.tweens.add({ targets: player, y: 99, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    for (let index = 0; index < 4; index++) {
      const bug = this.add.graphics().setPosition(118 + index * 25, 102 - (index % 2) * 12).setDepth(3);
      bug.fillStyle(0xff6977).fillRect(-3, -2, 6, 4).fillRect(-5, -1, 2, 1).fillRect(3, -1, 2, 1);
      this.tweens.add({ targets: bug, y: bug.y - 7, alpha: 0.25, duration: 800 + index * 110, yoyo: true, repeat: -1 });
    }

    this.add.text(162, 24, 'HACKATHON PANIC SIM', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#1a1c2c' }).setOrigin(0.5).setDepth(3);
    this.add.text(160, 22, 'HACKATHON PANIC SIM', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffcd75' }).setOrigin(0.5).setDepth(4);
    this.add.text(160, 38, '6 hours. 1 demo. Zero chill.', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#c2d2e3' }).setOrigin(0.5);

    const start = this.add.text(160, 58, 'SPACE / CLICK TO START', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#1a1c2c', backgroundColor: '#ffcd75', padding: { x: 5, y: 3 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true }).setDepth(4);
    this.tweens.add({ targets: start, alpha: 0.55, duration: 650, yoyo: true, repeat: -1 });
    start.on('pointerdown', () => this.startEntry());

    const dailyText = this.add.text(160, 76, this.dailyLabel(), {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: this.dailyOn ? '#a7f070' : '#73eff7', backgroundColor: '#25394b', padding: { x: 3, y: 2 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true }).setDepth(4);
    dailyText.on('pointerdown', () => {
      this.dailyOn = !this.dailyOn;
      gameState.dailySeed = this.dailyOn ? getTodaySeed() : null;
      dailyText.setText(this.dailyLabel()).setColor(this.dailyOn ? '#a7f070' : '#73eff7');
      sfx.play('menu');
    });

    // Top 5 local High Scores panel
    const scores = loadHighScores();
    this.add.rectangle(160, 118, 228, 52, 0x1a1c2c, 0.92).setStrokeStyle(1, 0x566c86).setDepth(3);
    this.add.text(160, 96, 'TOP 5 HIGH SCORES', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffcd75' }).setOrigin(0.5).setDepth(4);
    if (scores.length === 0) {
      this.add.text(160, 119, 'NO RUNS YET — PLAY!', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#94b0c2' }).setOrigin(0.5).setDepth(4);
    } else {
      scores.slice(0, 5).forEach((entry, i) => {
        const line = `${i + 1}.${entry.name.slice(0, 7).padEnd(7)} ${String(entry.score).padStart(5)} ${entry.rank}`;
        this.add.text(160, 107 + i * 8, line, {
          fontFamily: 'Press Start 2P', fontSize: '8px', color: i === 0 ? '#a7f070' : '#d6e1ef',
        }).setOrigin(0.5).setDepth(4);
      });
    }

    this.add.text(160, 152, 'LARPATHON 2026 | Team TeenTitans', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#91a3b8',
    }).setOrigin(0.5);
    this.add.text(160, 166, 'H:GUIDE  A:BADGES  C:CRT  M:MUTE', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#a9d7ff' }).setOrigin(0.5);

    const onToggleDaily = (): void => {
      if (this.achOverlay) return;
      this.dailyOn = !this.dailyOn;
      gameState.dailySeed = this.dailyOn ? getTodaySeed() : null;
      dailyText.setText(this.dailyLabel()).setColor(this.dailyOn ? '#a7f070' : '#73eff7');
      sfx.play('menu');
    };
    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-SPACE', this.startEntry, this);
    keyboard?.on('keydown-H', this.openHowToPlay, this);
    keyboard?.on('keydown-A', this.openAchievements, this);
    keyboard?.on('keydown-D', onToggleDaily);
    this.events.once('shutdown', () => {
      keyboard?.off('keydown-SPACE', this.startEntry, this);
      keyboard?.off('keydown-H', this.openHowToPlay, this);
      keyboard?.off('keydown-A', this.openAchievements, this);
      keyboard?.off('keydown-D', onToggleDaily);
      this.achOverlay?.destroy();
      this.achOverlay = undefined;
    });
  }

  private dailyLabel(): string {
    return this.dailyOn ? `[D] DAILY SEED: ON (${getTodaySeed()})` : '[D] DAILY SEED: OFF';
  }

  private startEntry(): void {
    if (this.achOverlay) return;
    sfx.play('confirm');
    this.scene.start('NameEntryScene');
  }

  private openHowToPlay(): void {
    if (this.achOverlay) return;
    sfx.play('menu');
    this.scene.start('HowToPlayScene');
  }

  private openAchievements(): void {
    if (this.achOverlay) return;
    sfx.play('menu');
    this.achOverlay = new AchievementsOverlay(() => {
      this.achOverlay = undefined;
    });
  }
}
