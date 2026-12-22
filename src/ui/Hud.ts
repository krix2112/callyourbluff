import Phaser from 'phaser';
import { gameState } from '../state/gameState';

export class Hud {
  private graphics: Phaser.GameObjects.Graphics;
  private text: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics().setDepth(20);
    this.text = scene.add.text(0, 2, '', { fontFamily: 'monospace', fontSize: '7px', color: '#ffffff' }).setDepth(21);
    this.update();
  }

  update(): void {
    const progress = Phaser.Math.Clamp(gameState.progress, 0, 100);
    const energy = Phaser.Math.Clamp(gameState.energy, 0, 100);
    const morale = Phaser.Math.Clamp(gameState.morale, 0, 100);
    const bars = [
      { label: 'P', value: progress, x: 18, color: 0x72d6a0 },
      { label: 'E', value: energy, x: 77, color: 0xf5c45e },
      { label: 'M', value: morale, x: 136, color: 0x8bd3ff },
    ];
    this.graphics.clear().fillStyle(0x111827).fillRect(0, 0, 320, 16);
    for (const bar of bars) {
      this.graphics.fillStyle(0x465366).fillRect(bar.x, 4, 42, 7);
      this.graphics.fillStyle(bar.color).fillRect(bar.x, 4, Math.round(42 * bar.value / 100), 7);
    }
    const totalMinutes = 360;
    const minute = (11 * 60 + 45 + Math.floor(gameState.clock / 240 * totalMinutes)) % (24 * 60);
    const clock = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
    this.text.setText(`P ${progress}   E ${energy}   M ${morale}   BUGS ${gameState.bugs}      ${clock}`);
    // Small labels are kept separate from the filled bars for clarity at 320px.
    this.text.setPosition(3, 2);
  }
}
