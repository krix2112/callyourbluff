import { DESIGN_LAYOUTS, type DesignLayout } from '../content/designLayouts';
import { audio } from '../systems/audio';
import { makeButton, makePanel, openOverlay, pal } from '../ui/kit/uiKit';
import { evaluateDesignSnap } from './evaluators';
import type { MinigameContext, MinigameMistakeRecord, MinigameResult, MinigameRunner, MinigameTask } from './types';

export class DesignMinigame implements MinigameRunner {
  private overlay?: HTMLDivElement;
  private keyHandler?: (e: KeyboardEvent) => void;
  private done = false;

  start(task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal();
      const startAt = performance.now();
      const mistakes: MinigameMistakeRecord[] = [];
      const match = DESIGN_LAYOUTS.filter((d) => d.difficulty === task.difficulty);
      const layout: DesignLayout = (task.puzzleId ? DESIGN_LAYOUTS.find((d) => d.id === task.puzzleId) : undefined)
        ?? (match.length ? ctx.rng.pick(match) : ctx.rng.pick(DESIGN_LAYOUTS));

      const ov = openOverlay(1500);
      this.overlay = ov;
      const panel = makePanel(18, c.pink);
      panel.style.width = 'min(820px, 95%)';
      panel.style.maxHeight = '94%';
      panel.style.overflow = 'auto';

      const finish = (success: boolean, quality: number, bonusTag?: string): void => {
        if (this.done) return;
        this.done = true;
        this.destroy();
        resolve({ success, quality, bonusTag, timeMs: Math.round(performance.now() - startAt), mistakes, detail: layout.title });
      };

      const header = document.createElement('div');
      header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:10px;';
      const title = document.createElement('h2');
      title.textContent = `DESIGN STUDIO — ${layout.title}`;
      title.style.cssText = `font-size:12px;color:${c.gold};margin:0;`;
      header.append(title, makeButton({ label: 'SKIP', fontSize: 8, padding: '5px 8px', onClick: () => finish(false, 0.3) }));

      const hint = document.createElement('div');
      hint.textContent = 'Drag each block onto its dashed wireframe slot (or click block, then click slot!).';
      hint.style.cssText = `font-size:8px;color:${c.mint};margin-bottom:10px;line-height:1.4;`;

      const board = document.createElement('div');
      board.style.cssText = `position:relative;width:100%;height:210px;background:${c.outline};border:3px solid ${c.silver};margin-bottom:10px;overflow:hidden;user-select:none;`;

      const placements: Record<string, { x: number; y: number }> = {};
      let contrastOk = false;
      let contrastPicked = false;
      let selectedBlockId = '';

      const blockEls = new Map<string, HTMLDivElement>();
      const slotEls = new Map<string, HTMLDivElement>();

      // Draw target dashed wireframe slots
      for (const spec of layout.blocks) {
        const slot = document.createElement('div');
        slot.style.cssText = `position:absolute;left:${spec.targetX}%;top:${spec.targetY}%;width:${spec.w}%;height:${spec.h}%;border:2px dashed ${c.slate};box-sizing:border-box;display:grid;place-items:center;font-size:8px;color:${c.slate};cursor:pointer;`;
        slot.textContent = spec.label;
        slot.addEventListener('click', () => {
          if (!selectedBlockId || this.done) return;
          const el = blockEls.get(selectedBlockId);
          if (!el) return;
          if (selectedBlockId === spec.id) {
            placements[spec.id] = { x: spec.targetX, y: spec.targetY };
            el.style.left = `${spec.targetX}%`;
            el.style.top = `${spec.targetY}%`;
            el.style.background = c.forest;
            el.style.borderColor = c.lime;
            audio.play('taskDone');
          } else {
            audio.play('error');
            const m: MinigameMistakeRecord = { type: 'design_miss', detail: `${layout.title}: wrong slot for ${selectedBlockId}` };
            mistakes.push(m);
            ctx.onMistake?.(m);
          }
          selectedBlockId = '';
          blockEls.forEach((b, id) => { if (!placements[id]) b.style.borderColor = c.pink; });
        });
        slotEls.set(spec.id, slot);
        board.append(slot);
      }

      // Spawn draggable blocks clustered in bottom-left tray area
      const tray = document.createElement('div');
      tray.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;min-height:36px;';

      layout.blocks.forEach((spec, idx) => {
        const el = document.createElement('div');
        el.textContent = spec.label;
        el.style.cssText = `position:absolute;left:${4 + (idx % 3) * 28}%;top:${12 + Math.floor(idx / 3) * 22}%;width:${spec.w}%;height:${spec.h}%;background:${c.plum};border:3px solid ${c.pink};color:${c.paper};box-sizing:border-box;display:grid;place-items:center;font-size:8px;cursor:grab;z-index:4;`;

        let dragging = false;
        let offsetX = 0;
        let offsetY = 0;

        el.addEventListener('pointerdown', (ev) => {
          if (this.done) return;
          dragging = true;
          selectedBlockId = spec.id;
          blockEls.forEach((b, id) => { if (!placements[id]) b.style.borderColor = id === spec.id ? c.gold : c.pink; });
          const rect = board.getBoundingClientRect();
          const elRect = el.getBoundingClientRect();
          offsetX = ev.clientX - elRect.left;
          offsetY = ev.clientY - elRect.top;
          el.setPointerCapture(ev.pointerId);
          el.style.zIndex = '10';
          el.style.cursor = 'grabbing';
          if (rect.width <= 0) dragging = false;
        });

        el.addEventListener('pointermove', (ev) => {
          if (!dragging || this.done) return;
          const rect = board.getBoundingClientRect();
          const px = Math.max(0, Math.min(100 - spec.w, ((ev.clientX - rect.left - offsetX) / rect.width) * 100));
          const py = Math.max(0, Math.min(100 - spec.h, ((ev.clientY - rect.top - offsetY) / rect.height) * 100));
          el.style.left = `${px}%`;
          el.style.top = `${py}%`;
          placements[spec.id] = { x: px, y: py };
        });

        el.addEventListener('pointerup', () => {
          if (!dragging) return;
          dragging = false;
          el.style.cursor = 'grab';
          el.style.zIndex = '4';
          const p = placements[spec.id];
          if (p && Math.abs(p.x - spec.targetX) <= 12 && Math.abs(p.y - spec.targetY) <= 12) {
            placements[spec.id] = { x: spec.targetX, y: spec.targetY };
            el.style.left = `${spec.targetX}%`;
            el.style.top = `${spec.targetY}%`;
            el.style.background = c.forest;
            el.style.borderColor = c.lime;
            audio.play('click');
          }
        });

        blockEls.set(spec.id, el);
        board.append(el);
      });

      // Contrast/Accessibility bonus question
      const contrastBox = document.createElement('div');
      contrastBox.style.cssText = `padding:8px;background:${c.slateDark};border:2px solid ${c.slate};margin-bottom:10px;`;
      const cp = document.createElement('div');
      cp.textContent = `A11Y BONUS: ${layout.contrastPrompt}`;
      cp.style.cssText = `font-size:8px;color:${c.gold};margin-bottom:6px;`;
      const cRow = document.createElement('div');
      cRow.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
      const shuffled = ctx.rng.shuffle([...layout.contrastOptions]);
      const cBtns: HTMLButtonElement[] = [];
      shuffled.forEach((opt) => {
        const b = makeButton({
          label: opt.label, fontSize: 8, padding: '6px 9px',
          onClick: () => {
            contrastPicked = true;
            contrastOk = opt.accessible;
            cBtns.forEach((x) => { x.style.borderColor = c.slate; x.style.background = c.charcoal; });
            b.style.borderColor = opt.accessible ? c.lime : c.coral;
            b.style.background = opt.accessible ? c.forest : '#3c1f29';
            audio.play(opt.accessible ? 'taskDone' : 'error');
          },
        });
        cBtns.push(b);
        cRow.append(b);
      });
      contrastBox.append(cp, cRow);

      const submitBtn = makeButton({
        label: 'VERIFY LAYOUT', bg: c.navy, border: c.lime, fontSize: 10,
        onClick: () => {
          const snap = evaluateDesignSnap(layout, placements, 14);
          if (snap.accuracy < 0.7) {
            const m: MinigameMistakeRecord = { type: 'design_miss', detail: `${layout.title}: ${snap.snappedCount}/${snap.total} blocks aligned` };
            mistakes.push(m);
            ctx.onMistake?.(m);
            audio.play('error');
            hint.style.color = c.coral;
            hint.textContent = `Only ${snap.snappedCount}/${snap.total} blocks aligned! Snap them inside dashed slots.`;
            return;
          }
          const q = Math.min(1, snap.accuracy * (contrastOk ? 1 : 0.85));
          audio.play('perfect');
          finish(true, q, contrastPicked && contrastOk ? 'a11y-bonus' : undefined);
        },
      });

      panel.append(header, hint, board, tray, contrastBox, submitBtn);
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
