import { ML_CONFIGS, type MlConfig } from '../content/mlConfigs';
import { audio } from '../systems/audio';
import { makeButton, makePanel, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';
import { evaluateMlAttempt } from './evaluators';
import type { MinigameContext, MinigameMistakeRecord, MinigameResult, MinigameRunner, MinigameTask } from './types';

export class MlMinigame implements MinigameRunner {
  private overlay?: HTMLDivElement;
  private keyHandler?: (e: KeyboardEvent) => void;
  private done = false;

  start(task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal();
      const startAt = performance.now();
      const mistakes: MinigameMistakeRecord[] = [];
      const match = ML_CONFIGS.filter((m) => m.difficulty === task.difficulty);
      const cfg: MlConfig = (task.puzzleId ? ML_CONFIGS.find((m) => m.id === task.puzzleId) : undefined)
        ?? (match.length ? ctx.rng.pick(match) : ctx.rng.pick(ML_CONFIGS));

      const ov = openOverlay(1500);
      this.overlay = ov;
      const panel = makePanel(18, c.mint);
      panel.style.width = 'min(820px, 95%)';
      panel.style.maxHeight = '94%';
      panel.style.overflow = 'auto';

      let bestAcc = 0;
      let attempts = 0;
      const maxAttempts = 4;

      const finish = (success: boolean, quality: number): void => {
        if (this.done) return;
        this.done = true;
        this.destroy();
        resolve({ success, quality, mlQuality: quality, timeMs: Math.round(performance.now() - startAt), mistakes, detail: `${cfg.title} (${Math.round(bestAcc * 100)}%)` });
      };

      const header = document.createElement('div');
      header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px;flex-wrap:wrap;';
      const title = document.createElement('h2');
      title.textContent = `ML LAB — ${cfg.title} (TARGET ${Math.round(cfg.targetAcc * 100)}%)`;
      title.style.cssText = `font-size:11px;color:${c.gold};margin:0;`;
      header.append(title, makeButton({ label: 'SKIP', fontSize: 8, padding: '5px 8px', onClick: () => finish(false, Math.max(0.3, bestAcc * 0.6)) }));

      const sub = document.createElement('div');
      sub.style.cssText = `font-size:8px;color:${c.mint};margin-bottom:10px;line-height:1.5;`;
      sub.textContent = `Dataset: ${cfg.dataset}  |  Hint: ${cfg.hint}`;

      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;align-items:start;';

      const slidersBox = document.createElement('div');
      slidersBox.style.cssText = 'display:grid;gap:10px;';

      const makeSlider = (label: string, min: number, max: number, init: number, fmt: (v: number) => string): { input: HTMLInputElement; wrap: HTMLDivElement } => {
        const wrap = document.createElement('div');
        const txt = document.createElement('div');
        txt.style.cssText = `font-family:${UI_FONT};font-size:9px;color:${c.paper};margin-bottom:4px;`;
        txt.textContent = `${label}: ${fmt(init)}`;
        const input = document.createElement('input');
        input.type = 'range';
        input.min = String(min);
        input.max = String(max);
        input.value = String(init);
        input.style.width = '100%';
        input.addEventListener('input', () => { txt.textContent = `${label}: ${fmt(Number(input.value))}`; });
        wrap.append(txt, input);
        return { input, wrap };
      };

      const lr = makeSlider('LEARNING RATE', 1, 100, 60, (v) => (0.0001 * Math.pow(10, v / 33)).toFixed(4));
      const depth = makeSlider('TREE/NET DEPTH', 1, 12, 8, (v) => String(v));
      const dropout = makeSlider('DROPOUT %', 0, 70, 10, (v) => `${v}%`);
      const epochs = makeSlider('EPOCHS', 5, 60, 45, (v) => String(v));
      slidersBox.append(lr.wrap, depth.wrap, dropout.wrap, epochs.wrap);

      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 170;
      canvas.style.cssText = `width:100%;height:auto;background:${c.outline};border:3px solid ${c.slate};display:block;image-rendering:pixelated;`;

      const feedback = document.createElement('div');
      feedback.style.cssText = `font-size:9px;color:${c.paper};margin-top:8px;line-height:1.5;min-height:36px;`;
      feedback.textContent = `Attempts left: ${maxAttempts}. Tune sliders & hit TRAIN!`;

      const drawCurves = (train: number[], val: number[], acc: number): void => {
        const ctx2 = canvas.getContext('2d');
        if (!ctx2) return;
        ctx2.fillStyle = c.outline;
        ctx2.fillRect(0, 0, canvas.width, canvas.height);
        ctx2.strokeStyle = c.charcoal;
        ctx2.lineWidth = 1;
        for (let y = 20; y < 150; y += 26) {
          ctx2.beginPath(); ctx2.moveTo(20, y); ctx2.lineTo(300, y); ctx2.stroke();
        }
        const plot = (vals: number[], color: string): void => {
          ctx2.strokeStyle = color;
          ctx2.lineWidth = 3;
          ctx2.beginPath();
          vals.forEach((v, i) => {
            const x = 20 + (i / (vals.length - 1)) * 280;
            const y = 148 - Math.min(1.6, v) * 76;
            if (i === 0) ctx2.moveTo(x, y); else ctx2.lineTo(x, y);
          });
          ctx2.stroke();
        };
        plot(train, c.sky);
        plot(val, c.coral);
        ctx2.fillStyle = c.paper;
        ctx2.font = '10px "Press Start 2P", monospace';
        ctx2.fillText(`ACC ${Math.round(acc * 100)}%`, 20, 18);
        ctx2.fillStyle = c.sky;
        ctx2.fillText('TRAIN', 170, 18);
        ctx2.fillStyle = c.coral;
        ctx2.fillText('VAL', 255, 18);
      };
      drawCurves([1.2, 1.0, 0.9], [1.25, 1.1, 1.0], 0);

      const trainBtn = makeButton({
        label: 'TRAIN MODEL (1/4)',
        bg: c.navy, border: c.mint, fontSize: 10,
        onClick: () => {
          if (this.done) return;
          attempts += 1;
          const res = evaluateMlAttempt(cfg, {
            lr: Number(lr.input.value),
            depth: Number(depth.input.value),
            dropout: Number(dropout.input.value),
            epochs: Number(epochs.input.value),
          });
          bestAcc = Math.max(bestAcc, res.accuracy);
          drawCurves(res.trainLoss, res.valLoss, res.accuracy);

          if (res.hitTarget) {
            audio.play('perfect');
            feedback.style.color = c.lime;
            feedback.textContent = `HIT ${Math.round(res.accuracy * 100)}%! ${res.feedback}`;
            trainBtn.disabled = true;
            window.setTimeout(() => finish(true, Math.min(1, res.accuracy / cfg.targetAcc)), 900);
          } else {
            audio.play('error');
            if (res.diagnosis === 'overfit' || res.diagnosis === 'underfit') {
              const m: MinigameMistakeRecord = { type: res.diagnosis === 'overfit' ? 'ml_overfit' : 'ml_underfit', detail: `${cfg.title}: ${res.diagnosis} (${Math.round(res.accuracy * 100)}%)` };
              mistakes.push(m);
              ctx.onMistake?.(m);
            }
            feedback.style.color = c.coral;
            feedback.textContent = `${Math.round(res.accuracy * 100)}% vs ${Math.round(cfg.targetAcc * 100)}% target. ${res.feedback} (${maxAttempts - attempts} left)`;
            trainBtn.textContent = `TRAIN MODEL (${Math.min(maxAttempts, attempts + 1)}/${maxAttempts})`;
            if (attempts >= maxAttempts) {
              trainBtn.disabled = true;
              const ok = bestAcc >= cfg.targetAcc - 0.08;
              window.setTimeout(() => finish(ok, Math.max(0.35, bestAcc)), 1000);
            }
          }
        },
      });

      const rightCol = document.createElement('div');
      rightCol.append(canvas, feedback);
      slidersBox.append(trainBtn);
      grid.append(slidersBox, rightCol);

      panel.append(header, sub, grid);
      ov.append(panel);

      this.keyHandler = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false, Math.max(0.3, bestAcc * 0.6)); }
      };
      window.addEventListener('keydown', this.keyHandler, true);
    });
  }

  destroy(): void {
    if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler, true);
    this.overlay?.remove();
    this.overlay = undefined;
  }
}
