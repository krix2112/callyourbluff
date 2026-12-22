import { audio } from '../systems/audio';
import { makePanel, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';
import type { MinigameContext, MinigameResult, MinigameRunner, MinigameTask } from './types';

/** Quick shared F-Assist minigame: stop the sync bar inside the green zone twice. */
export class AssistMinigame implements MinigameRunner {
  private overlay?: HTMLDivElement;
  private keyHandler?: (e: KeyboardEvent) => void;
  private rafId?: number;
  private done = false;

  start(task: MinigameTask, _ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal();
      const startAt = performance.now();
      let hits = 0;
      let tries = 0;
      let pos = 0.05;
      let dir = 1;
      const targetCenter = 0.5;
      const halfWidth = 0.16;

      const ov = openOverlay(1500);
      this.overlay = ov;
      const panel = makePanel(18, c.mint);
      panel.style.width = 'min(560px, 92%)';

      const finish = (success: boolean): void => {
        if (this.done) return;
        this.done = true;
        this.destroy();
        resolve({ success, quality: hits / 2, timeMs: Math.round(performance.now() - startAt), mistakes: [], detail: task.title });
      };

      const title = document.createElement('h2');
      title.textContent = `ASSIST CREWMATE (${hits}/2)`;
      title.style.cssText = `font-size:12px;color:${c.gold};margin:0 0 12px;`;

      const track = document.createElement('div');
      track.style.cssText = `position:relative;width:100%;height:38px;background:${c.charcoal};border:3px solid ${c.silver};cursor:pointer;`;
      const green = document.createElement('div');
      green.style.cssText = `position:absolute;top:0;bottom:0;left:${(targetCenter - halfWidth) * 100}%;width:${halfWidth * 200}%;background:${c.green}cc;border-left:2px solid ${c.lime};border-right:2px solid ${c.lime};`;
      const marker = document.createElement('div');
      marker.style.cssText = `position:absolute;top:-2px;bottom:-2px;width:10px;background:${c.paper};border:2px solid ${c.outline};transform:translateX(-50%);`;
      track.append(green, marker);

      const hint = document.createElement('div');
      hint.textContent = 'PRESS SPACE / E / CLICK INSIDE GREEN ZONE (ESC: SKIP)';
      hint.style.cssText = `font-family:${UI_FONT};font-size:8px;color:${c.silver};margin-top:10px;line-height:1.4;`;

      const tap = (): void => {
        if (this.done) return;
        tries += 1;
        if (Math.abs(pos - targetCenter) <= halfWidth) {
          hits += 1;
          audio.play('assist');
          title.textContent = `ASSIST CREWMATE (${hits}/2)`;
          if (hits >= 2) {
            audio.play('perfect');
            window.setTimeout(() => finish(true), 220);
            return;
          }
        } else {
          audio.play('error');
        }
        if (tries >= 4 && hits < 2) finish(hits >= 1);
      };

      track.addEventListener('click', tap);
      this.keyHandler = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
        else if (e.key === ' ' || e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
          e.preventDefault(); e.stopPropagation(); tap();
        }
      };
      window.addEventListener('keydown', this.keyHandler, true);

      let last = performance.now();
      const loop = (now: number): void => {
        if (this.done) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        pos += dir * 1.35 * dt;
        if (pos >= 0.96) { pos = 0.96; dir = -1; }
        if (pos <= 0.04) { pos = 0.04; dir = 1; }
        marker.style.left = `${pos * 100}%`;
        this.rafId = window.requestAnimationFrame(loop);
      };
      this.rafId = window.requestAnimationFrame(loop);

      panel.append(title, track, hint);
      ov.append(panel);
    });
  }

  destroy(): void {
    if (this.rafId !== undefined) window.cancelAnimationFrame(this.rafId);
    if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler, true);
    this.overlay?.remove();
    this.overlay = undefined;
  }
}
