import Phaser from 'phaser';
import { PALETTE } from '../config/palette';
import { loadCrtEnabled, saveCrtEnabled } from './storage';

export type ShakePreset = 'light' | 'medium' | 'heavy' | 'boss';

const SHAKE_MAP: Record<ShakePreset, { duration: number; intensity: number }> = {
  light: { duration: 75, intensity: 0.0025 },
  medium: { duration: 130, intensity: 0.005 },
  heavy: { duration: 220, intensity: 0.009 },
  boss: { duration: 180, intensity: 0.007 },
};

export function shakeCamera(scene: Phaser.Scene, preset: ShakePreset): void {
  const cfg = SHAKE_MAP[preset];
  scene.cameras.main.shake(cfg.duration, cfg.intensity);
}

/** Brief 60ms hit-stop for punchy impact on big events. */
export function hitStop(scene: Phaser.Scene, durationMs = 60): void {
  const prev = scene.time.timeScale;
  scene.time.timeScale = 0.05;
  window.setTimeout(() => {
    if (scene.scene.isActive()) scene.time.timeScale = prev || 1;
  }, durationMs);
}

/** Crisp integer-aligned pixel burst particles using the shared palette. */
export function spawnBurst(
  scene: Phaser.Scene,
  x: number,
  y: number,
  colors: number[],
  count = 10,
  spread = 22,
  duration = 420,
  size = 2,
): void {
  for (let i = 0; i < count; i++) {
    const color = colors[i % colors.length] ?? PALETTE.gold;
    const dot = scene.add.rectangle(Math.round(x), Math.round(y), size, size, color).setDepth(35);
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const dist = spread * (0.45 + Math.random() * 0.75);
    scene.tweens.add({
      targets: dot,
      x: Math.round(x + Math.cos(angle) * dist),
      y: Math.round(y + Math.sin(angle) * dist),
      alpha: 0,
      duration: duration + Math.floor(Math.random() * 140),
      ease: 'Quad.easeOut',
      onComplete: () => dot.destroy(),
    });
  }
}

export function spawnSparkles(scene: Phaser.Scene, x: number, y: number): void {
  spawnBurst(scene, x, y, [PALETTE.gold, PALETTE.aqua, PALETTE.lime, PALETTE.paper], 12, 20, 440, 2);
}

export function spawnBugSplat(scene: Phaser.Scene, x: number, y: number): void {
  spawnBurst(scene, x, y, [PALETTE.rose, PALETTE.coral, PALETTE.ink], 8, 16, 300, 2);
}

export function spawnConfetti(scene: Phaser.Scene, x: number, y: number, count = 20): void {
  const colors = [PALETTE.gold, PALETTE.coral, PALETTE.lime, PALETTE.sky, PALETTE.aqua, PALETTE.rose];
  for (let i = 0; i < count; i++) {
    const c = colors[i % colors.length]!;
    const p = scene.add.rectangle(Math.round(x + (Math.random() - 0.5) * 40), Math.round(y), 2, 2, c).setDepth(40);
    scene.tweens.add({
      targets: p,
      x: Math.round(p.x + (Math.random() - 0.5) * 60),
      y: Math.round(p.y + 18 + Math.random() * 44),
      alpha: 0,
      duration: 650 + Math.floor(Math.random() * 350),
      ease: 'Sine.easeIn',
      onComplete: () => p.destroy(),
    });
  }
}

export function floatingText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  color = '#a7f070',
  depth = 36,
): void {
  const label = scene.add.text(Math.round(x), Math.round(y), text, {
    fontFamily: 'Press Start 2P',
    fontSize: '8px',
    color,
    stroke: '#1a1c2c',
    strokeThickness: 2,
  }).setOrigin(0.5).setDepth(depth);
  scene.tweens.add({
    targets: label,
    y: Math.round(y - 16),
    alpha: 0,
    duration: 750,
    onComplete: () => label.destroy(),
  });
}

/** Crisp pixel wipe transition between scenes. */
export function wipeToScene(scene: Phaser.Scene, target: string, data?: object): void {
  const overlay = scene.add.rectangle(160, 90, 320, 0, PALETTE.ink).setDepth(120);
  scene.tweens.add({
    targets: overlay,
    height: 184,
    displayHeight: 184,
    duration: 240,
    ease: 'Stepped',
    onComplete: () => scene.scene.start(target, data),
  });
}

let crtEl: HTMLDivElement | undefined;
let crtEnabled = loadCrtEnabled();

function ensureCrtElement(): HTMLDivElement {
  if (crtEl && document.body.contains(crtEl)) return crtEl;
  const el = document.createElement('div');
  el.id = 'crt-overlay';
  el.style.cssText = [
    'position:fixed;inset:0;pointer-events:none;z-index:2000;',
    'background:repeating-linear-gradient(0deg,rgba(10,12,20,0.22) 0px,rgba(10,12,20,0.22) 2px,transparent 2px,transparent 4px),',
    'radial-gradient(ellipse at center,rgba(0,0,0,0) 58%,rgba(10,12,20,0.48) 100%);',
    'display:none;',
  ].join('');
  document.body.append(el);
  crtEl = el;
  return el;
}

export function applyCrtState(): void {
  const el = ensureCrtElement();
  el.style.display = crtEnabled ? 'block' : 'none';
}

export function isCrtEnabled(): boolean {
  return crtEnabled;
}

export function toggleCrt(): boolean {
  crtEnabled = !crtEnabled;
  saveCrtEnabled(crtEnabled);
  applyCrtState();
  return crtEnabled;
}

export function attachCrtHotkey(scene: Phaser.Scene): void {
  applyCrtState();
  const handler = (event: KeyboardEvent): void => {
    if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) return;
    if (event.key === 'c' || event.key === 'C') {
      toggleCrt();
    }
  };
  window.addEventListener('keydown', handler);
  scene.events.once('shutdown', () => window.removeEventListener('keydown', handler));
}
