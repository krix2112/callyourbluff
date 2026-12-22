import Phaser from 'phaser';
import { BALANCE } from '../data/balance';
import { gameState } from '../state/gameState';

interface BarParts { fill: Phaser.GameObjects.Rectangle; width: number; value: Phaser.GameObjects.Text; color: number }

export class Hud {
  private readonly scene: Phaser.Scene;
  private readonly bars: BarParts[];
  private readonly bugText: Phaser.GameObjects.Text;
  private readonly clockText: Phaser.GameObjects.Text;
  private readonly nameText: Phaser.GameObjects.Text;
  private previous?: [number, number, number, number];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    scene.add.rectangle(160, 8, 320, 16, 0x1a1c2c).setStrokeStyle(1, 0x94b0c2).setDepth(20);
    this.bars = [
      this.makeBar(scene, 'P', 2, 12, 14, 28, 0x38b764),
      this.makeBar(scene, 'E', 55, 65, 14, 81, 0xffcd75),
      this.makeBar(scene, 'M', 108, 118, 14, 134, 0x41a6f6),
    ];
    const bugIcon = scene.add.graphics().setDepth(23);
    bugIcon.fillStyle(0xb13e53).fillRect(163, 6, 5, 4).fillRect(164, 4, 3, 2);
    bugIcon.lineStyle(1, 0xb13e53).lineBetween(162, 5, 160, 4).lineBetween(162, 8, 160, 9).lineBetween(169, 5, 171, 4).lineBetween(169, 8, 171, 9);
    this.bugText = scene.add.text(174, 4, '', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ef7d57' }).setDepth(22);
    this.nameText = scene.add.text(214, 4, '', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#94b0c2' }).setDepth(22);
    this.clockText = scene.add.text(318, 4, '', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f4f4f4' }).setOrigin(1, 0).setDepth(22);
    this.update();
  }

  update(): void {
    const stats: [number, number, number, number] = [
      Phaser.Math.Clamp(gameState.progress, 0, 100), Phaser.Math.Clamp(gameState.energy, 0, 100),
      Phaser.Math.Clamp(gameState.morale, 0, 100), Phaser.Math.Clamp(gameState.bugs, 0, 100),
    ];
    this.bars.forEach((bar, index) => {
      const value = stats[index]!;
      bar.value.setText(String(value));
      bar.fill.setSize(Math.round(bar.width * value / 100), 4);
      if (this.previous && this.previous[index] !== value) this.flash(bar.fill);
    });
    this.bugText.setText(`B:${stats[3]}`);
    this.nameText.setText(gameState.playerName.slice(0, 8).toUpperCase());
    if (this.previous && this.previous[3] !== stats[3]) this.flash(this.bugText);
    this.previous = stats;
    const durationSeconds = BALANCE.roundDurationMs / 1000;
    const elapsedRatio = Phaser.Math.Clamp(gameState.clock / durationSeconds, 0, 1);
    const inGameMinutes = BALANCE.clockStartMinutes + Math.floor((BALANCE.clockEndMinutes - BALANCE.clockStartMinutes) * elapsedRatio);
    const hour = Math.floor(inGameMinutes / 60) % 24;
    const minute = inGameMinutes % 60;
    if (durationSeconds - gameState.clock <= 30) {
      this.clockText.setText('30S!').setColor('#ef7d57');
      this.clockText.setAlpha(Math.floor(this.scene.time.now / 250) % 2 ? 0.5 : 1);
    } else {
      this.clockText.setText(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`).setColor('#f4f4f4').setAlpha(1);
    }
    const energyFill = this.bars[1]!.fill;
    if (stats[1] < 25) energyFill.setFillStyle(0xb13e53).setAlpha(Math.floor(this.scene.time.now / 250) % 2 ? 0.45 : 1);
    else energyFill.setFillStyle(this.bars[1]!.color).setAlpha(1);
  }

  private makeBar(scene: Phaser.Scene, label: string, labelX: number, barX: number, width: number, valueX: number, color: number): BarParts {
    scene.add.text(labelX, 4, label, { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#94b0c2' }).setDepth(22);
    scene.add.rectangle(barX, 8, width, 6, 0x333c57).setOrigin(0, 0.5).setStrokeStyle(1, 0x1a1c2c).setDepth(21);
    const fill = scene.add.rectangle(barX, 8, width, 4, color).setOrigin(0, 0.5).setDepth(22);
    const value = scene.add.text(valueX, 4, '0', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f4f4f4' }).setDepth(22);
    return { fill, width, value, color };
  }

  private flash(target: Phaser.GameObjects.GameObject): void {
    this.scene.tweens.add({ targets: target, alpha: 0.35, duration: 90, yoyo: true });
  }
}
