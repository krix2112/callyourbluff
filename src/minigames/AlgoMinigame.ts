import { ALGO_PUZZLES, type AlgoPuzzle } from '../content/algoPuzzles';
import { audio } from '../systems/audio';
import { makeButton, makePanel, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';
import { evaluateAlgoFill, evaluateAlgoParsons, type AlgoTestRunOutput } from './evaluators';
import type { MinigameContext, MinigameMistakeRecord, MinigameResult, MinigameRunner, MinigameTask } from './types';

export class AlgoMinigame implements MinigameRunner {
  private overlay?: HTMLDivElement;
  private keyHandler?: (e: KeyboardEvent) => void;
  private timer?: number;
  private done = false;

  start(task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal();
      const startAt = performance.now();
      const mistakes: MinigameMistakeRecord[] = [];
      const match = ALGO_PUZZLES.filter((p) => p.difficulty === task.difficulty);
      const puzzle: AlgoPuzzle = (task.puzzleId ? ALGO_PUZZLES.find((p) => p.id === task.puzzleId) : undefined)
        ?? (match.length ? ctx.rng.pick(match) : ctx.rng.pick(ALGO_PUZZLES));

      const ov = openOverlay(1500);
      this.overlay = ov;
      const panel = makePanel(18, c.lime);
      panel.style.width = 'min(860px, 95%)';
      panel.style.maxHeight = '94%';
      panel.style.overflow = 'auto';

      const finish = (success: boolean, quality: number, detail?: string): void => {
        if (this.done) return;
        this.done = true;
        this.destroy();
        resolve({ success, quality, timeMs: Math.round(performance.now() - startAt), mistakes, detail: detail ?? puzzle.title });
      };

      const header = document.createElement('div');
      header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px;flex-wrap:wrap;';
      const title = document.createElement('h2');
      title.textContent = `ALGO ARENA [${puzzle.topic}] — ${puzzle.title}`;
      title.style.cssText = `font-size:12px;color:${c.gold};margin:0;`;
      header.append(title, makeButton({ label: 'SKIP', fontSize: 8, padding: '5px 8px', onClick: () => finish(false, 0.3) }));

      const meta = document.createElement('div');
      meta.style.cssText = `font-size:9px;color:${c.paper};line-height:1.5;margin-bottom:10px;background:${c.slateDark};padding:8px;border:2px solid ${c.slate};`;
      meta.textContent = `${puzzle.statement}  |  Sample: ${puzzle.sampleIO}  |  ${puzzle.constraints}`;

      const workArea = document.createElement('div');
      const judgePanel = document.createElement('div');
      judgePanel.style.cssText = `margin-top:10px;padding:10px;background:${c.outline};border:2px solid ${c.slate};font-size:9px;line-height:1.6;display:none;`;

      const animateJudge = (out: AlgoTestRunOutput): void => {
        judgePanel.style.display = 'block';
        judgePanel.replaceChildren();
        const hdr = document.createElement('div');
        hdr.textContent = 'RUNNING JUDGE TESTS...';
        hdr.style.color = c.mint;
        judgePanel.append(hdr);

        let idx = 0;
        const step = (): void => {
          if (this.done) return;
          if (idx < out.results.length) {
            const t = out.results[idx]!;
            const row = document.createElement('div');
            row.style.color = t.status === 'OK' ? c.lime : c.coral;
            row.textContent = `${t.name}: ${t.status}`;
            judgePanel.append(row);
            idx += 1;
            this.timer = window.setTimeout(step, 190);
            return;
          }
          const summary = document.createElement('div');
          summary.style.cssText = `margin-top:6px;color:${out.verdict === 'AC' ? c.lime : c.coral};`;
          summary.textContent = `VERDICT: ${out.verdict} (${out.runtimeMs}ms) — ${out.note}`;
          judgePanel.append(summary);

          if (out.verdict === 'AC') {
            audio.play('perfect');
            const rivals = [...puzzle.rivals, { name: 'YOU', ms: out.runtimeMs }].sort((a, b) => a.ms - b.ms);
            const rank = rivals.findIndex((r) => r.name === 'YOU') + 1;
            const lb = document.createElement('div');
            lb.style.cssText = `margin-top:6px;color:${c.gold};font-size:8px;`;
            lb.textContent = `RANK #${rank}/${rivals.length}  |  ${puzzle.complexity}`;
            judgePanel.append(lb);
            const q = Math.max(0.45, 1 - mistakes.length * 0.25);
            this.timer = window.setTimeout(() => finish(true, q, `${puzzle.title} (AC #${rank})`), 1150);
          } else {
            audio.play('error');
            const m: MinigameMistakeRecord = { type: 'algo_fail', detail: `${out.verdict} on ${puzzle.title}` };
            mistakes.push(m);
            ctx.onMistake?.(m);
          }
        };
        this.timer = window.setTimeout(step, 140);
      };

      if (puzzle.mode === 'fill' && puzzle.template && puzzle.options) {
        const pre = document.createElement('div');
        pre.style.cssText = `font-family:monospace;font-size:13px;background:${c.outline};border:2px solid ${c.slate};padding:8px;margin-bottom:10px;white-space:pre-wrap;color:${c.paper};`;
        pre.textContent = puzzle.template.join('\n');
        workArea.append(pre);

        const optsWrap = document.createElement('div');
        optsWrap.style.cssText = 'display:grid;gap:7px;';
        const order = ctx.rng.shuffle([0, 1, 2]);
        order.forEach((optIdx, pos) => {
          const opt = puzzle.options![optIdx]!;
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = `${pos + 1}. ${opt.code}`;
          b.style.cssText = `font-family:monospace;font-size:12px;text-align:left;padding:9px;background:${c.charcoal};color:${c.paper};border:3px solid ${c.silver};cursor:pointer;word-break:break-word;`;
          b.addEventListener('click', () => {
            if (this.done) return;
            animateJudge(evaluateAlgoFill(puzzle, optIdx));
          });
          optsWrap.append(b);
        });
        workArea.append(optsWrap);
      } else {
        const lines = ctx.rng.shuffle([...(puzzle.parsonsLines ?? [])]);
        const list = document.createElement('div');
        list.style.cssText = 'display:grid;gap:6px;margin-bottom:10px;';

        const renderLines = (): void => {
          list.replaceChildren();
          lines.forEach((ln, i) => {
            const row = document.createElement('div');
            row.style.cssText = `display:flex;align-items:center;gap:6px;background:${c.charcoal};border:2px solid ${c.silver};padding:6px 8px;`;
            const code = document.createElement('span');
            code.textContent = `${i + 1}. ${ln}`;
            code.style.cssText = `flex:1;font-family:monospace;font-size:13px;color:${c.paper};white-space:pre-wrap;`;
            const up = makeButton({
              label: '▲', fontSize: 8, padding: '3px 6px', disabled: i === 0,
              onClick: () => { [lines[i - 1], lines[i]] = [lines[i]!, lines[i - 1]!]; renderLines(); },
            });
            const dn = makeButton({
              label: '▼', fontSize: 8, padding: '3px 6px', disabled: i === lines.length - 1,
              onClick: () => { [lines[i + 1], lines[i]] = [lines[i]!, lines[i + 1]!]; renderLines(); },
            });
            row.append(code, up, dn);
            list.append(row);
          });
        };
        renderLines();
        workArea.append(list, makeButton({
          label: 'SUBMIT TO JUDGE', bg: c.forest, border: c.lime, fontSize: 10,
          onClick: () => animateJudge(evaluateAlgoParsons(puzzle, lines)),
        }));
      }

      const foot = document.createElement('div');
      foot.textContent = `MODE: ${puzzle.mode.toUpperCase()} | ${puzzle.difficulty.toUpperCase()} | ESC: SKIP`;
      foot.style.cssText = `font-family:${UI_FONT};font-size:8px;color:${c.silver};margin-top:10px;`;

      panel.append(header, meta, workArea, judgePanel, foot);
      ov.append(panel);

      this.keyHandler = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false, 0.3); }
      };
      window.addEventListener('keydown', this.keyHandler, true);
    });
  }

  destroy(): void {
    if (this.timer) window.clearTimeout(this.timer);
    if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler, true);
    this.overlay?.remove();
    this.overlay = undefined;
  }
}
