import Phaser from 'phaser';
import { BALANCE } from '../data/balance';
import { gameState } from '../state/gameState';

interface BarParts {
  fill: Phaser.GameObjects.Rectangle;
  width: number;
  value: Phaser.GameObjects.Text;
  color: number;
}

export class Hud {
  private readonly scene: Phaser.Scene;
  private readonly bars: BarParts[];
  private readonly bugText: Phaser.GameObjects.Text;
  private readonly clockText: Phaser.GameObjects.Text;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly bugIcon: Phaser.GameObjects.Graphics;
  private previous?: [number, number, number, number];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    scene.add.rectangle(160, 8, 320, 16, 0x101827).setDepth(20);
    this.bars = [
      this.makeBar(scene, 'PR', 2, 20, 22, 44, 0x72d6a0),
      this.makeBar(scene, 'EN', 58, 76, 22, 100, 0xf5c45e),
      this.makeBar(scene, 'MO', 114, 132, 22, 156, 0x8bd3ff),
    ];
    this.bugIcon = scene.add.graphics().setDepth(23);
    this.bugIcon.fillStyle(0xe86a78).fillRect(178, 6, 5, 4).fillRect(179, 4, 3, 2);
    this.bugIcon.lineStyle(1, 0xe86a78).lineBetween(177, 5, 175, 4).lineBetween(177, 8, 175, 9).lineBetween(184, 5, 186, 4).lineBetween(184, 8, 186, 9);
    this.bugText = scene.add.text(188, 5, '', { fontFamily: 'Press Start 2P', fontSize: '4px', color: '#ff9a9a' }).setDepth(22);
    this.nameText = scene.add.text(211, 5, '', { fontFamily: 'Press Start 2P', fontSize: '3px', color: '#9fb0c3' }).setDepth(22);
    this.clockText = scene.add.text(318, 5, '', { fontFamily: 'Press Start 2P', fontSize: '4px', color: '#e8eef7' }).setOrigin(1, 0).setDepth(22);
    this.update();
  }

  update(): void {
    const stats: [number, number, number, number] = [
      Phaser.Math.Clamp(gameState.progress, 0, 100),
      Phaser.Math.Clamp(gameState.energy, 0, 100),
      Phaser.Math.Clamp(gameState.morale, 0, 100),
      Phaser.Math.Clamp(gameState.bugs, 0, 100),
    ];
    this.bars.forEach((bar, index) => {
      const value = stats[index]!;
      bar.value.setText(String(value));
      bar.fill.setSize(bar.width * value / 100, 4);
      if (this.previous && this.previous[index] !== value) this.flash(bar.fill);
    });
    this.bugText.setText(`B:${stats[3]}`);
    this.nameText.setText(gameState.playerName.slice(0, 10).toUpperCase());
    if (this.previous && this.previous[3] !== stats[3]) this.flash(this.bugText);
    this.previous = stats;

    const durationSeconds = BALANCE.roundDurationMs / 1000;
    const elapsedRatio = Phaser.Math.Clamp(gameState.clock / durationSeconds, 0, 1);
    const inGameMinutes = BALANCE.clockStartMinutes + Math.floor((BALANCE.clockEndMinutes - BALANCE.clockStartMinutes) * elapsedRatio);
    const hour = Math.floor(inGameMinutes / 60) % 24;
    const minute = inGameMinutes % 60;
    const remaining = durationSeconds - gameState.clock;
    if (remaining <= 30) {
      this.clockText.setText('30S LEFT!').setColor('#ff626e');
      this.clockText.setAlpha(Math.floor(this.scene.time.now / 250) % 2 ? 0.5 : 1);
    } else {
      this.clockText.setText(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`).setColor('#e8eef7').setAlpha(1);
    }
    const energyFill = this.bars[1]!.fill;
    if (stats[1] < 25) {
      energyFill.setFillStyle(0xff5365).setAlpha(Math.floor(this.scene.time.now / 250) % 2 ? 0.45 : 1);
    } else energyFill.setFillStyle(this.bars[1]!.color).setAlpha(1);
  }

  private makeBar(scene: Phaser.Scene, label: string, labelX: number, barX: number, width: number, valueX: number, color: number): BarParts {
    scene.add.text(labelX, 5, label, { fontFamily: 'Press Start 2P', fontSize: '3px', color: '#9fb0c3' }).setDepth(22);
    scene.add.rectangle(barX, 8, width, 6, 0x3b4858).setOrigin(0, 0.5).setDepth(21);
    const fill = scene.add.rectangle(barX, 8, width, 4, color).setOrigin(0, 0.5).setDepth(22);
    const value = scene.add.text(valueX, 5, '0', { fontFamily: 'Press Start 2P', fontSize: '3px', color: '#ffffff' }).setDepth(22);
    return { fill, width, value, color };
  }

  private flash(target: Phaser.GameObjects.GameObject): void {
    this.scene.tweens.add({ targets: target, alpha: 0.35, duration: 90, yoyo: true });
  }
}
