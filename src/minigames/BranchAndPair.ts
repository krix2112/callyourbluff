import { audio } from '../systems/audio';
import { makeButton, makePanel, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';
import type { MinigameContext, MinigameResult, MinigameRunner, MinigameTask } from './types';

/** Branch Universes minigame: align two coupled timelines (main vs experimental) to merge cleanly. */
export class BranchMinigame implements MinigameRunner {
  private overlay?: HTMLDivElement;
  private done = false;

  start(task: MinigameTask, _ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal();
      const startAt = performance.now();
      let mainVal = 1; // target: both === 3 (mod 4)
      let expVal = 2;

      const ov = openOverlay(1520);
      this.overlay = ov;
      const panel = makePanel(18, c.mint);
      panel.style.width = 'min(720px, 94%)';

      const finish = (success: boolean, quality: number): void => {
        if (this.done) return;
        this.done = true;
        this.destroy();
        resolve({ success, quality, timeMs: Math.round(performance.now() - startAt), mistakes: [], detail: `${task.title} (branch merge)` });
      };

      const h = document.createElement('h2');
      h.textContent = 'BRANCH UNIVERSES — SYNC BOTH TIMELINES TO [3]';
      h.style.cssText = `font-size:11px;color:${c.gold};margin:0 0 10px;`;

      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;';

      const mainBox = makePanel(12, c.sky);
      const expBox = makePanel(12, c.pink);

      const render = (): void => {
        mainBox.textContent = `MAIN BRANCH\nSTATE: [ ${mainVal} ] / 3`;
        mainBox.style.whiteSpace = 'pre-wrap';
        mainBox.style.textAlign = 'center';
        mainBox.style.color = mainVal === 3 ? c.lime : c.paper;
        expBox.textContent = `EXPERIMENTAL\nSTATE: [ ${expVal} ] / 3`;
        expBox.style.whiteSpace = 'pre-wrap';
        expBox.style.textAlign = 'center';
        expBox.style.color = expVal === 3 ? c.lime : c.paper;
      };
      render();
      row.append(mainBox, expBox);

      const btns = document.createElement('div');
      btns.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
      btns.append(
        makeButton({ label: 'COMMIT MAIN (+1M, +2E)', bg: c.navy, border: c.sky, fontSize: 8, onClick: () => { mainVal = (mainVal + 1) % 4; expVal = (expVal + 2) % 4; audio.play('click'); render(); } }),
        makeButton({ label: 'CHERRY-PICK (+2M, +1E)', bg: c.plum, border: c.pink, fontSize: 8, onClick: () => { mainVal = (mainVal + 2) % 4; expVal = (expVal + 1) % 4; audio.play('click'); render(); } }),
        makeButton({ label: 'MERGE (2x PTS!)', bg: c.forest, border: c.lime, fontSize: 9, onClick: () => {
          if (mainVal === 3 && expVal === 3) { audio.play('perfect'); finish(true, 1); }
          else { audio.play('error'); finish(false, 0.25); }
        } }),
        makeButton({ label: 'SKIP', fontSize: 8, onClick: () => finish(false, 0.3) }),
      );

      panel.append(h, row, btns);
      ov.append(panel);
    });
  }

  destroy(): void {
    this.overlay?.remove();
    this.overlay = undefined;
  }
}

/** Pair Programming minigame: hit synchronized rhythm beats with your crewmate! */
export class PairMinigame implements MinigameRunner {
  private overlay?: HTMLDivElement;
  private raf?: number;
  private keyHandler?: (e: KeyboardEvent) => void;
  private done = false;

  start(task: MinigameTask, _ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal();
      const startAt = performance.now();
      let hits = 0;
      let misses = 0;
      let pos = 0;
      let dir = 1;

      const ov = openOverlay(1520);
      this.overlay = ov;
      const panel = makePanel(18, c.gold);
      panel.style.width = 'min(620px, 94%)';

      const finish = (success: boolean): void => {
        if (this.done) return;
        this.done = true;
        this.destroy();
        resolve({ success, quality: Math.min(1, hits / 3), timeMs: Math.round(performance.now() - startAt), mistakes: [], detail: `${task.title} (pair sync)` });
      };

      const h = document.createElement('h2');
      h.textContent = 'PAIR PROGRAMMING — HIT 3 SYNC BEATS';
      h.style.cssText = `font-size:11px;color:${c.gold};margin:0 0 10px;`;

      const status = document.createElement('div');
      status.style.cssText = `font-family:${UI_FONT};font-size:9px;color:${c.mint};margin-bottom:10px;`;
      status.textContent = 'SYNCED: 0/3  |  SPACE / E / CLICK IN GREEN ZONE';

      const track = document.createElement('div');
      track.style.cssText = `position:relative;width:100%;height:42px;background:${c.charcoal};border:3px solid ${c.silver};cursor:pointer;`;
      const green = document.createElement('div');
      green.style.cssText = `position:absolute;top:0;bottom:0;left:36%;width:28%;background:${c.green}cc;border-left:2px solid ${c.lime};border-right:2px solid ${c.lime};`;
      const marker = document.createElement('div');
      marker.style.cssText = `position:absolute;top:-2px;bottom:-2px;width:10px;background:${c.paper};border:2px solid ${c.outline};transform:translateX(-50%);`;
      track.append(green, marker);

      const tap = (): void => {
        if (this.done) return;
        if (pos >= 0.36 && pos <= 0.64) {
          hits += 1;
          audio.play('assist');
          status.textContent = `SYNCED: ${hits}/3 — GREAT RHYTHM!`;
          if (hits >= 3) { audio.play('perfect'); finish(true); }
        } else {
          misses += 1;
          audio.play('error');
          status.textContent = `OUT OF SYNC! (${misses}/3 misses)`;
          if (misses >= 3) finish(hits >= 2);
        }
      };

      track.addEventListener('click', tap);
      this.keyHandler = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); finish(false); }
        else if (e.key === ' ' || e.key === 'e' || e.key === 'E') { e.preventDefault(); tap(); }
      };
      window.addEventListener('keydown', this.keyHandler, true);

      let last = performance.now();
      const loop = (now: number): void => {
        if (this.done) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        pos += dir * 1.4 * dt;
        if (pos >= 0.98) { pos = 0.98; dir = -1; }
        if (pos <= 0.02) { pos = 0.02; dir = 1; }
        marker.style.left = `${pos * 100}%`;
        this.raf = window.requestAnimationFrame(loop);
      };
      this.raf = window.requestAnimationFrame(loop);

      panel.append(h, status, track);
      ov.append(panel);
    });
  }

  destroy(): void {
    if (this.raf !== undefined) window.cancelAnimationFrame(this.raf);
    if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler, true);
    this.overlay?.remove();
    this.overlay = undefined;
  }
}
