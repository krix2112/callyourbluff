import { DEBUG_SNIPPETS, type DebugSnippet } from '../content/debugSnippets';
import { audio } from '../systems/audio';
import { makeButton, makePanel, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';
import { evaluateDebugAnswer } from './evaluators';
import type { MinigameContext, MinigameMistakeRecord, MinigameResult, MinigameRunner, MinigameTask } from './types';

export class DebugMinigame implements MinigameRunner {
  private overlay?: HTMLDivElement;
  private keyHandler?: (e: KeyboardEvent) => void;
  private done = false;

  start(task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal();
      const startAt = performance.now();
      const mistakes: MinigameMistakeRecord[] = [];
      const matching = DEBUG_SNIPPETS.filter((s) => s.difficulty === task.difficulty);
      const snippet: DebugSnippet = (task.puzzleId ? DEBUG_SNIPPETS.find((s) => s.id === task.puzzleId) : undefined)
        ?? (matching.length ? ctx.rng.pick(matching) : ctx.rng.pick(DEBUG_SNIPPETS));

      const ov = openOverlay(1500);
      this.overlay = ov;
      const panel = makePanel(18, c.coral);
      panel.style.width = 'min(820px, 95%)';
      panel.style.maxHeight = '94%';
      panel.style.overflow = 'auto';

      const header = document.createElement('div');
      header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap;';
      const title = document.createElement('h2');
      title.textContent = `BUG HUNT [${snippet.lang}] — ${snippet.title}`;
      title.style.cssText = `font-size:12px;color:${c.gold};margin:0;`;
      const finish = (success: boolean, quality: number): void => {
        if (this.done) return;
        this.done = true;
        this.destroy();
        resolve({ success, quality, timeMs: Math.round(performance.now() - startAt), mistakes, detail: snippet.title });
      };
      header.append(title, makeButton({ label: 'SKIP', fontSize: 8, padding: '5px 8px', onClick: () => finish(false, 0.3) }));

      const instruction = document.createElement('div');
      instruction.textContent = 'STEP 1: Click the buggy line below.';
      instruction.style.cssText = `font-size:9px;color:${c.mint};margin-bottom:10px;line-height:1.4;`;

      const codeBox = document.createElement('div');
      codeBox.style.cssText = `background:${c.outline};border:3px solid ${c.slate};padding:8px;margin-bottom:12px;display:grid;gap:3px;`;

      const fixZone = document.createElement('div');
      fixZone.style.cssText = 'display:grid;gap:8px;';

      const status = document.createElement('div');
      status.style.cssText = `font-size:9px;color:${c.paper};margin-top:10px;line-height:1.5;`;

      const shuffledOrder = ctx.rng.shuffle([0, 1, 2]);
      let pickedLine = -1;

      const lineBtns: HTMLButtonElement[] = snippet.lines.map((line, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = `${String(idx + 1).padStart(2, ' ')} | ${line || ' '}`;
        btn.style.cssText = `font-family:monospace;font-size:14px;text-align:left;padding:6px 8px;background:${c.slateDark};color:${c.paper};border:2px solid transparent;cursor:pointer;white-space:pre-wrap;word-break:break-word;`;
        btn.addEventListener('click', () => {
          if (this.done) return;
          audio.play('click');
          if (idx !== snippet.bugLineIndex) {
            btn.style.borderColor = c.crimson;
            btn.style.background = '#3c1f29';
            audio.play('error');
            const m: MinigameMistakeRecord = { type: 'wrong_fix', detail: `Wrong line #${idx + 1} on ${snippet.title}` };
            mistakes.push(m);
            ctx.onMistake?.(m);
            status.style.color = c.coral;
            status.textContent = `Line ${idx + 1} looks okay. Try another line!`;
            return;
          }
          pickedLine = idx;
          lineBtns.forEach((b, i) => {
            b.style.borderColor = i === idx ? c.gold : 'transparent';
            b.style.background = i === idx ? c.navy : c.slateDark;
            b.disabled = true;
          });
          instruction.textContent = 'STEP 2: Pick the right fix!';
          status.textContent = '';
          renderFixes();
        });
        codeBox.append(btn);
        return btn;
      });

      const renderFixes = (): void => {
        fixZone.replaceChildren();
        shuffledOrder.forEach((optIdx, pos) => {
          const optText = snippet.options[optIdx]!;
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = `${pos + 1}. ${optText.trim()}`;
          b.style.cssText = `font-family:monospace;font-size:13px;text-align:left;padding:10px;background:${c.charcoal};color:${c.paper};border:3px solid ${c.silver};cursor:pointer;word-break:break-word;`;
          b.addEventListener('click', () => {
            if (this.done) return;
            const res = evaluateDebugAnswer(snippet, pickedLine, optIdx);
            if (res.fixCorrect) {
              b.style.borderColor = c.lime;
              b.style.background = c.forest;
              audio.play('perfect');
              status.style.color = c.lime;
              status.textContent = `FIXED! ${res.explanation}`;
              fixZone.querySelectorAll('button').forEach((x) => { x.disabled = true; });
              const q = Math.max(0.4, 1 - mistakes.length * 0.25);
              window.setTimeout(() => finish(true, q), 950);
            } else {
              b.style.borderColor = c.crimson;
              b.style.background = '#3c1f29';
              b.disabled = true;
              audio.play('error');
              const m: MinigameMistakeRecord = { type: 'wrong_fix', detail: `Wrong patch on ${snippet.title}` };
              mistakes.push(m);
              ctx.onMistake?.(m);
              status.style.color = c.coral;
              status.textContent = 'Not quite — check edge cases and try again!';
            }
          });
          fixZone.append(b);
        });
      };

      const foot = document.createElement('div');
      foot.textContent = `DIFFICULTY: ${snippet.difficulty.toUpperCase()} | ESC: SKIP`;
      foot.style.cssText = `font-family:${UI_FONT};font-size:8px;color:${c.silver};margin-top:12px;`;

      panel.append(header, instruction, codeBox, fixZone, status, foot);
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
