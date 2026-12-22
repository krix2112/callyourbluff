import { API_BOARDS, type ApiBoard } from '../content/apiBoards';
import { audio } from '../systems/audio';
import { makeButton, makePanel, openOverlay, pal } from '../ui/kit/uiKit';
import type { MinigameContext, MinigameMistakeRecord, MinigameResult, MinigameRunner, MinigameTask } from './types';

export class ApiMinigame implements MinigameRunner {
  private overlay?: HTMLDivElement;
  private keyHandler?: (e: KeyboardEvent) => void;
  private done = false;

  start(task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal();
      const startAt = performance.now();
      const mistakes: MinigameMistakeRecord[] = [];
      const match = API_BOARDS.filter((b) => b.difficulty === task.difficulty);
      const board: ApiBoard = (task.puzzleId ? API_BOARDS.find((b) => b.id === task.puzzleId) : undefined)
        ?? (match.length ? ctx.rng.pick(match) : ctx.rng.pick(API_BOARDS));

      const ov = openOverlay(1500);
      this.overlay = ov;
      const panel = makePanel(18, c.sky);
      panel.style.width = 'min(800px, 95%)';

      const finish = (success: boolean, quality: number): void => {
        if (this.done) return;
        this.done = true;
        this.destroy();
        resolve({ success, quality, timeMs: Math.round(performance.now() - startAt), mistakes, detail: board.title });
      };

      const header = document.createElement('div');
      header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:10px;';
      const title = document.createElement('h2');
      title.textContent = `API WIRING — ${board.title}`;
      title.style.cssText = `font-size:12px;color:${c.gold};margin:0;`;
      header.append(title, makeButton({ label: 'SKIP', fontSize: 8, padding: '5px 8px', onClick: () => finish(false, 0.3) }));

      const inst = document.createElement('div');
      inst.textContent = 'Select an endpoint on the left, then its matching component/table on the right.';
      inst.style.cssText = `font-size:8px;color:${c.mint};margin-bottom:12px;line-height:1.5;`;

      const cols = document.createElement('div');
      cols.style.cssText = 'position:relative;display:grid;grid-template-columns:1fr 64px 1fr;gap:8px;align-items:stretch;';
      const leftCol = document.createElement('div');
      leftCol.style.cssText = 'display:grid;gap:8px;z-index:2;';
      const midCol = document.createElement('div');
      midCol.style.cssText = 'display:flex;align-items:center;justify-content:center;font-size:14px;color:#566c86;';
      const rightCol = document.createElement('div');
      rightCol.style.cssText = 'display:grid;gap:8px;z-index:2;';

      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;';

      const log = document.createElement('div');
      log.style.cssText = `margin-top:12px;padding:8px;background:${c.outline};border:2px solid ${c.slate};font-size:8px;min-height:22px;color:${c.silver};line-height:1.4;`;
      log.textContent = 'Waiting for wire connections...';

      const rightOrder = ctx.rng.shuffle(board.pairs.map((_, i) => i));
      const matched = new Set<number>();
      let selectedLeft = -1;
      let badLine: { l: number; r: number } | undefined;

      const leftBtns: HTMLButtonElement[] = [];
      const rightBtns: Map<number, HTMLButtonElement> = new Map();

      const drawWires = (): void => {
        svg.replaceChildren();
        const hostRect = cols.getBoundingClientRect();
        if (hostRect.width <= 0) return;
        const wire = (li: number, ri: number, color: string): void => {
          const lb = leftBtns[li];
          const rb = rightBtns.get(ri);
          if (!lb || !rb) return;
          const lr = lb.getBoundingClientRect();
          const rr = rb.getBoundingClientRect();
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          line.setAttribute('x1', String(lr.right - hostRect.left));
          line.setAttribute('y1', String(lr.top + lr.height / 2 - hostRect.top));
          line.setAttribute('x2', String(rr.left - hostRect.left));
          line.setAttribute('y2', String(rr.top + rr.height / 2 - hostRect.top));
          line.setAttribute('stroke', color);
          line.setAttribute('stroke-width', '5');
          svg.append(line);
        };
        for (const idx of matched) wire(idx, idx, c.lime);
        if (badLine) wire(badLine.l, badLine.r, c.crimson);
      };

      board.pairs.forEach((pair, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = pair.endpoint;
        b.style.cssText = `font-family:monospace;font-size:12px;text-align:left;padding:10px;background:${c.charcoal};color:${c.paper};border:3px solid ${c.silver};cursor:pointer;`;
        b.addEventListener('click', () => {
          if (this.done || matched.has(idx)) return;
          selectedLeft = idx;
          audio.play('click');
          leftBtns.forEach((btn, i) => {
            btn.style.borderColor = matched.has(i) ? c.lime : i === idx ? c.gold : c.silver;
          });
        });
        leftBtns.push(b);
        leftCol.append(b);
      });

      rightOrder.forEach((pairIdx) => {
        const pair = board.pairs[pairIdx]!;
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = pair.target;
        b.style.cssText = `font-family:monospace;font-size:12px;text-align:right;padding:10px;background:${c.charcoal};color:${c.paper};border:3px solid ${c.silver};cursor:pointer;`;
        b.addEventListener('click', () => {
          if (this.done || selectedLeft === -1 || matched.has(pairIdx)) return;
          if (selectedLeft === pairIdx) {
            matched.add(pairIdx);
            badLine = undefined;
            b.style.borderColor = c.lime;
            b.style.background = c.forest;
            leftBtns[pairIdx]!.style.borderColor = c.lime;
            leftBtns[pairIdx]!.style.background = c.forest;
            selectedLeft = -1;
            audio.play('taskDone');
            log.style.color = c.lime;
            log.textContent = `200 OK: Wired ${pair.endpoint} -> ${pair.target}`;
            drawWires();
            if (matched.size >= board.pairs.length) {
              const q = Math.max(0.45, 1 - mistakes.length * 0.22);
              window.setTimeout(() => finish(true, q), 700);
            }
          } else {
            badLine = { l: selectedLeft, r: pairIdx };
            drawWires();
            audio.play('error');
            const errMsg = board.pairs[selectedLeft]!.mismatchLog;
            const m: MinigameMistakeRecord = { type: 'api_mismatch', detail: `${board.title}: ${errMsg}` };
            mistakes.push(m);
            ctx.onMistake?.(m);
            log.style.color = c.coral;
            log.textContent = errMsg;
            window.setTimeout(() => { badLine = undefined; drawWires(); }, 450);
          }
        });
        rightBtns.set(pairIdx, b);
        rightCol.append(b);
      });

      cols.append(svg, leftCol, midCol, rightCol);
      panel.append(header, inst, cols, log);
      ov.append(panel);

      this.keyHandler = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false, 0.3); }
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
