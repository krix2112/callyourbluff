import Phaser from 'phaser';
import { BALANCE } from '../data/balance';
import type { SprintQuestDef } from '../data/content';
import { gameState } from '../state/gameState';

interface BarParts {
  fill: Phaser.GameObjects.Rectangle;
  width: number;
  value: Phaser.GameObjects.Text;
  color: number;
  displayed: number;
}

export class Hud {
  private readonly scene: Phaser.Scene;
  private readonly bars: BarParts[];
  private readonly bugText: Phaser.GameObjects.Text;
  private readonly clockText: Phaser.GameObjects.Text;
  private readonly scoreText: Phaser.GameObjects.Text;
  private readonly comboText: Phaser.GameObjects.Text;
  private readonly modText: Phaser.GameObjects.Text;
  private readonly questBg: Phaser.GameObjects.Rectangle;
  private readonly questText: Phaser.GameObjects.Text;
  private readonly panicText: Phaser.GameObjects.Text;
  private previous?: [number, number, number, number];
  private toastContainer?: HTMLDivElement;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    // Top bar (320x16 on design grid, crisp outline)
    scene.add.rectangle(160, 8, 320, 16, 0x1a1c2c).setStrokeStyle(1, 0x94b0c2).setDepth(20);
    this.bars = [
      this.makeBar(scene, 'P', 2, 12, 18, 32, 0x38b764),
      this.makeBar(scene, 'E', 58, 68, 18, 88, 0xffcd75),
      this.makeBar(scene, 'M', 114, 124, 18, 144, 0x41a6f6),
    ];

    const bugIcon = scene.add.graphics().setDepth(23);
    bugIcon.fillStyle(0xb13e53).fillRect(172, 6, 5, 4).fillRect(173, 4, 3, 2);
    bugIcon.lineStyle(1, 0xb13e53).lineBetween(171, 5, 169, 4).lineBetween(171, 8, 169, 9).lineBetween(178, 5, 180, 4).lineBetween(178, 8, 180, 9);
    this.bugText = scene.add.text(182, 4, '0', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ef7d57' }).setDepth(22);

    this.scoreText = scene.add.text(206, 4, '0', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#a7f070' }).setDepth(22);
    this.comboText = scene.add.text(258, 4, 'x1', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffcd75' }).setDepth(22);
    this.clockText = scene.add.text(318, 4, '', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f4f4f4' }).setOrigin(1, 0).setDepth(22);

    // Compact secondary strip tucked cleanly in bottom-left / bottom-right inside wall edge
    this.questBg = scene.add.rectangle(4, 166, 178, 12, 0x1a1c2c, 0.92).setOrigin(0, 0.5).setStrokeStyle(1, 0x566c86).setDepth(20);
    this.questText = scene.add.text(8, 162, '', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#73eff7' }).setDepth(22);

    this.modText = scene.add.text(188, 162, '', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffcd75', backgroundColor: '#1a1c2c', padding: { x: 2, y: 1 },
    }).setDepth(22);
    this.panicText = scene.add.text(316, 162, '[P] PANIC', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ef7d57', backgroundColor: '#1a1c2c', padding: { x: 2, y: 1 },
    }).setOrigin(1, 0).setDepth(22);

    scene.events.once('shutdown', () => {
      this.toastContainer?.remove();
      this.toastContainer = undefined;
    });
    this.update();
  }

  update(quest?: SprintQuestDef, questProg = 0, panicCooldownSec = 0): void {
    const stats: [number, number, number, number] = [
      Phaser.Math.Clamp(gameState.progress, 0, 100),
      Phaser.Math.Clamp(gameState.energy, 0, 100),
      Phaser.Math.Clamp(gameState.morale, 0, 100),
      Phaser.Math.Clamp(gameState.bugs, 0, 100),
    ];
    this.bars.forEach((bar, index) => {
      const value = stats[index]!;
      bar.displayed = Phaser.Math.Linear(bar.displayed, value, 0.25);
      bar.value.setText(String(value));
      bar.fill.setSize(Math.round(bar.width * Math.round(bar.displayed) / 100), 4);
      if (this.previous && this.previous[index] !== value) this.flash(bar.fill);
    });
    this.bugText.setText(`${stats[3]}`);
    this.scoreText.setText(`${gameState.score}`);
    this.comboText.setText(`x${gameState.combo}`).setColor(gameState.combo >= 4 ? '#a7f070' : gameState.combo >= 2 ? '#ffcd75' : '#94b0c2');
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

    if (quest) {
      this.questBg.setVisible(true);
      const short = quest.title.slice(0, 12);
      this.questText.setText(`Q:${short} ${questProg}/${quest.goal}`);
    } else {
      this.questBg.setVisible(false);
      this.questText.setText('');
    }

    const shield = gameState.wifiShield ? ' [S]' : '';
    this.modText.setText(`${gameState.modifier.short}${shield}`);
    this.panicText.setText(panicCooldownSec > 0 ? `[P] ${panicCooldownSec}s` : '[P] PANIC');
    this.panicText.setColor(panicCooldownSec > 0 ? '#566c86' : '#ef7d57');
  }

  showToast(title: string, subtitle: string, accent = '#a7f070'): void {
    if (!this.toastContainer) {
      this.toastContainer = document.createElement('div');
      this.toastContainer.style.cssText = 'position:absolute;top:52px;right:18px;z-index:900;display:flex;flex-direction:column;gap:8px;pointer-events:none;font-family:"Press Start 2P",monospace;';
      document.querySelector('#app')?.append(this.toastContainer);
    }
    const toast = document.createElement('div');
    toast.style.cssText = `background:#1a1c2cee;border:3px solid ${accent};box-shadow:4px 4px #080d16;padding:10px 14px;color:#f4f4f4;max-width:300px;transition:opacity 0.25s,transform 0.25s;`;
    const heading = document.createElement('div');
    heading.textContent = title;
    heading.style.cssText = `font-size:10px;color:${accent};margin-bottom:4px;`;
    const sub = document.createElement('div');
    sub.textContent = subtitle;
    sub.style.cssText = 'font-size:8px;color:#d6e1ef;line-height:1.4;';
    toast.append(heading, sub);
    this.toastContainer.append(toast);
    window.setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(12px)';
      window.setTimeout(() => toast.remove(), 260);
    }, 2800);
  }

  private makeBar(scene: Phaser.Scene, label: string, labelX: number, barX: number, width: number, valueX: number, color: number): BarParts {
    scene.add.text(labelX, 4, label, { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#94b0c2' }).setDepth(22);
    scene.add.rectangle(barX, 8, width, 6, 0x333c57).setOrigin(0, 0.5).setStrokeStyle(1, 0x1a1c2c).setDepth(21);
    const fill = scene.add.rectangle(barX, 8, width, 4, color).setOrigin(0, 0.5).setDepth(22);
    const value = scene.add.text(valueX, 4, '0', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f4f4f4' }).setDepth(22);
    return { fill, width, value, color, displayed: 100 };
  }

  private flash(target: Phaser.GameObjects.GameObject): void {
    this.scene.tweens.add({ targets: target, alpha: 0.35, duration: 90, yoyo: true });
  }
}
