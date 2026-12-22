import Phaser from 'phaser';
import { PALETTE } from '../config/palette';
import { audio } from './audio';

/** Lightweight object-pooled pixel particle system for steady 60fps. */
export class ParticlePool {
  private readonly pool: Phaser.GameObjects.Rectangle[] = [];
  private active = new Set<Phaser.GameObjects.Rectangle>();

  constructor(private readonly scene: Phaser.Scene, size = 48) {
    for (let i = 0; i < size; i++) {
      const r = scene.add.rectangle(-100, -100, 2, 2, PALETTE.gold).setVisible(false).setDepth(45);
      this.pool.push(r);
    }
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  burst(x: number, y: number, colors: number[], count = 10, spread = 22, duration = 420): void {
    if (audio.getSettings().reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const r = this.acquire();
      if (!r) return;
      const color = colors[i % colors.length] ?? PALETTE.gold;
      r.setPosition(Math.round(x), Math.round(y)).setFillStyle(color).setAlpha(1).setSize(2, 2).setVisible(true);
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = spread * (0.4 + Math.random() * 0.7);
      this.scene.tweens.add({
        targets: r,
        x: Math.round(x + Math.cos(angle) * dist),
        y: Math.round(y + Math.sin(angle) * dist),
        alpha: 0,
        duration: duration + Math.floor(Math.random() * 140),
        onComplete: () => this.release(r),
      });
    }
  }

  private acquire(): Phaser.GameObjects.Rectangle | undefined {
    const r = this.pool.pop();
    if (!r) return undefined;
    this.active.add(r);
    return r;
  }

  private release(r: Phaser.GameObjects.Rectangle): void {
    if (!r.active) return;
    r.setVisible(false);
    this.active.delete(r);
    this.pool.push(r);
  }

  destroy(): void {
    for (const r of this.pool) r.destroy();
    for (const r of this.active) r.destroy();
    this.pool.length = 0;
    this.active.clear();
  }
}

export function fxShake(scene: Phaser.Scene, intensity = 0.004, duration = 120): void {
  if (audio.getSettings().reducedMotion) return;
  scene.cameras.main.shake(duration, intensity);
}

export function fxHitStop(scene: Phaser.Scene, ms = 55): void {
  if (audio.getSettings().reducedMotion) return;
  const prev = scene.time.timeScale || 1;
  scene.time.timeScale = 0.05;
  window.setTimeout(() => {
    if (scene.scene.isActive()) scene.time.timeScale = prev;
  }, ms);
}

export function fxFloatText(scene: Phaser.Scene, x: number, y: number, label: string, color = '#a7f070', depth = 60): void {
  const txt = scene.add.text(Math.round(x), Math.round(y), label, {
    fontFamily: 'Press Start 2P', fontSize: '8px', color, stroke: '#0f1019', strokeThickness: 2,
  }).setOrigin(0.5).setDepth(depth);
  scene.tweens.add({
    targets: txt,
    y: Math.round(y - 16),
    alpha: 0,
    duration: 780,
    onComplete: () => txt.destroy(),
  });
}

export function wipeSceneTo(scene: Phaser.Scene, target: string, data?: object): void {
  const cam = scene.cameras.main;
  const cx = cam.scrollX + cam.width / (2 * cam.zoom);
  const cy = cam.scrollY + cam.height / (2 * cam.zoom);
  if (audio.getSettings().reducedMotion) {
    scene.scene.start(target, data);
    return;
  }
  const rect = scene.add.rectangle(cx, cy, 340, 0, PALETTE.outline).setDepth(500);
  scene.tweens.add({
    targets: rect,
    height: 200,
    displayHeight: 200,
    duration: 210,
    onComplete: () => scene.scene.start(target, data),
  });
}

let crtNode: HTMLDivElement | undefined;

export function syncCrtOverlay(): void {
  const enabled = audio.getSettings().crtScanlines;
  if (!crtNode || !document.body.contains(crtNode)) {
    const el = document.createElement('div');
    el.id = 'cc-crt-overlay';
    el.style.cssText = [
      'position:fixed;inset:0;pointer-events:none;z-index:2500;',
      'background:repeating-linear-gradient(0deg,rgba(12,14,22,0.22) 0px,rgba(12,14,22,0.22) 2px,transparent 2px,transparent 4px),',
      'radial-gradient(ellipse at center,rgba(0,0,0,0) 60%,rgba(10,12,20,0.45) 100%);',
    ].join('');
    document.body.append(el);
    crtNode = el;
  }
  crtNode.style.display = enabled ? 'block' : 'none';
}
