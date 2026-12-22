import { audio } from '../systems/audio';
import { makeButton, makePanel, makeProgressBar, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';
import { isDeployUnlocked } from './evaluators';
import type { MinigameContext, MinigameMistakeRecord, MinigameResult, MinigameRunner, MinigameTask } from './types';

type ArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
const ARROWS: readonly ArrowKey[] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const GLYPH: Record<ArrowKey, string> = { ArrowUp: '▲', ArrowDown: '▼', ArrowLeft: '◀', ArrowRight: '▶' };

export class DeployMinigame implements MinigameRunner {
  private overlay?: HTMLDivElement;
  private keyHandler?: (e: KeyboardEvent) => void;
  private rafId?: number;
  private done = false;

  start(task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal();
      const startAt = performance.now();
      const mistakes: MinigameMistakeRecord[] = [];
      const gate = isDeployUnlocked(ctx.teamProgressRatio, ctx.unfixedBugs);

      const ov = openOverlay(1500);
      this.overlay = ov;
      const panel = makePanel(20, gate.unlocked ? c.lime : c.coral);
      panel.style.width = 'min(680px, 94%)';

      const finish = (success: boolean, quality: number, deploySucceeded: boolean): void => {
        if (this.done) return;
        this.done = true;
        this.destroy();
        resolve({ success, quality, deploySucceeded, timeMs: Math.round(performance.now() - startAt), mistakes, detail: task.title });
      };

      if (!gate.unlocked) {
        const h = document.createElement('h2');
        h.textContent = 'DEPLOY LOCKED';
        h.style.cssText = `font-size:14px;color:${c.coral};margin:0 0 12px;`;
        const p = document.createElement('p');
        p.textContent = gate.reason;
        p.style.cssText = `font-size:10px;color:${c.paper};line-height:1.6;margin:0 0 16px;`;
        panel.append(h, p, makeButton({ label: 'GOT IT [ESC]', onClick: () => finish(false, 0, false) }));
        ov.append(panel);
        this.keyHandler = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(false, 0, false); } };
        window.addEventListener('keydown', this.keyHandler, true);
        return;
      }

      const len = Math.max(4, Math.min(8, 4 + ctx.unfixedBugs + (task.difficulty === 'hard' ? 1 : 0)));
      const seq: ArrowKey[] = Array.from({ length: len }, () => ctx.rng.pick(ARROWS));
      let idx = 0;

      const h = document.createElement('h2');
      h.textContent = `DEPLOY SEQUENCE (${len} KEYS)`;
      h.style.cssText = `font-size:13px;color:${c.gold};margin:0 0 10px;`;

      const bar = makeProgressBar(1, c.lime, 10);

      const lights = document.createElement('div');
      lights.style.cssText = 'display:flex;gap:8px;justify-content:center;margin:14px 0 8px;';
      const lightDots = ['BUILD', 'LINT', 'TESTS', 'SHIP'].map((lbl) => {
        const d = document.createElement('div');
        d.textContent = lbl;
        d.style.cssText = `font-size:8px;padding:6px 8px;border:2px solid ${c.slate};background:${c.slateDark};color:${c.silver};`;
        lights.append(d);
        return d;
      });

      const row = document.createElement('div');
      row.style.cssText = `display:flex;flex-wrap:wrap;justify-content:center;gap:10px;padding:16px;background:${c.outline};border:3px solid ${c.green};margin:10px 0;`;
      const slots = seq.map((k) => {
        const box = document.createElement('div');
        box.textContent = GLYPH[k];
        box.style.cssText = `width:44px;height:44px;display:grid;place-items:center;font-size:20px;border:3px solid ${c.slate};background:${c.charcoal};color:${c.paper};`;
        row.append(box);
        return box;
      });

      const status = document.createElement('div');
      status.textContent = 'PRESS ARROW KEYS IN ORDER | ESC: ABORT';
      status.style.cssText = `font-family:${UI_FONT};font-size:8px;color:${c.mint};text-align:center;line-height:1.4;`;

      const render = (): void => {
        slots.forEach((b, i) => {
          b.style.background = i < idx ? c.green : i === idx ? c.navy : c.charcoal;
          b.style.borderColor = i < idx ? c.lime : i === idx ? c.gold : c.slate;
          b.style.color = i < idx ? c.outline : i === idx ? c.gold : c.paper;
        });
        const pct = idx / seq.length;
        lightDots.forEach((d, i) => {
          const lit = pct >= (i + 1) / lightDots.length;
          d.style.background = lit ? c.forest : c.slateDark;
          d.style.borderColor = lit ? c.lime : c.slate;
          d.style.color = lit ? c.lime : c.silver;
        });
      };
      render();

      const durationMs = 5200 + len * 700;
      const deadline = performance.now() + durationMs;
      const tick = (now: number): void => {
        if (this.done) return;
        const remain = Math.max(0, (deadline - now) / durationMs);
        bar.setValue(remain, remain < 0.25 ? c.crimson : remain < 0.5 ? c.amber : c.lime);
        if (remain <= 0) {
          audio.play('deployFail');
          const m: MinigameMistakeRecord = { type: 'deploy_fail', detail: 'Deploy health-check timed out' };
          mistakes.push(m);
          ctx.onMistake?.(m);
          finish(false, 0, false);
          return;
        }
        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);

      this.keyHandler = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false, 0, false); return; }
        if (!ARROWS.includes(e.key as ArrowKey)) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.key === seq[idx]) {
          idx += 1;
          audio.play('click');
          render();
          if (idx >= seq.length) {
            audio.play('deployOk');
            status.style.color = c.lime;
            status.textContent = 'DEPLOY SUCCESSFUL! ALL CHECKS GREEN!';
            window.setTimeout(() => finish(true, 1, true), 650);
          }
        } else {
          audio.play('deployFail');
          const m: MinigameMistakeRecord = { type: 'deploy_fail', detail: `Wrong deploy key at step ${idx + 1}` };
          mistakes.push(m);
          ctx.onMistake?.(m);
          status.style.color = c.coral;
          status.textContent = 'DEPLOY FAILED! ROLLBACK TRIGGERED!';
          window.setTimeout(() => finish(false, 0.1, false), 650);
        }
      };
      window.addEventListener('keydown', this.keyHandler, true);

      panel.append(h, bar.root, lights, row, status);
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
