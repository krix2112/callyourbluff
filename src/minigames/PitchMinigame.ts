import { scorePitch } from '../systems/aiClient';
import { audio } from '../systems/audio';
import { isDebugMode } from '../config/render';
import { makeButton, makePanel, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';
import type { MinigameContext, MinigameResult, MinigameRunner, MinigameTask } from './types';

export class PitchMinigame implements MinigameRunner {
  private overlay?: HTMLDivElement;
  private keyHandler?: (e: KeyboardEvent) => void;
  private done = false;

  start(task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal();
      const startAt = performance.now();
      const ov = openOverlay(1500);
      this.overlay = ov;
      const panel = makePanel(20, c.gold);
      panel.style.width = 'min(720px, 94%)';

      const finish = (success: boolean, quality: number, pitchScore: number, detail: string): void => {
        if (this.done) return;
        this.done = true;
        this.destroy();
        resolve({ success, quality, pitchScore, timeMs: Math.round(performance.now() - startAt), mistakes: [], detail });
      };

      const header = document.createElement('div');
      header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:10px;';
      const title = document.createElement('h2');
      title.textContent = `PITCH BOOTH — ${ctx.problem.title.toUpperCase()}`;
      title.style.cssText = `font-size:12px;color:${c.gold};margin:0;`;
      header.append(title, makeButton({ label: 'SKIP', fontSize: 8, padding: '5px 8px', onClick: () => finish(false, 0.35, 35, 'Skipped pitch') }));

      const prompt = document.createElement('p');
      prompt.style.cssText = `font-size:9px;color:${c.paper};line-height:1.6;margin:0 0 12px;`;
      prompt.textContent = `Type ONE killer sentence pitching "${ctx.problem.title}" (${ctx.problem.theme}):`;

      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 140;
      input.placeholder = 'Who it helps, how it works, why it wins...';
      input.style.cssText = `box-sizing:border-box;width:100%;padding:12px;background:${c.outline};border:3px solid ${c.silver};color:${c.paper};font:11px ${UI_FONT};margin-bottom:12px;`;

      const feedback = document.createElement('div');
      feedback.style.cssText = `font-size:9px;color:${c.mint};line-height:1.6;min-height:36px;`;

      const submit = async (): Promise<void> => {
        if (this.done) return;
        const val = input.value.trim();
        if (!val) return;
        input.disabled = true;
        submitBtn.disabled = true;
        feedback.textContent = 'Judges scoring your pitch...';
        const res = await scorePitch(val, ctx.problem);
        if (this.done) return;
        const dbg = isDebugMode() ? ` [${res.source === 'ai' ? 'AI' : 'FALLBACK'}]` : '';
        feedback.style.color = res.score >= 70 ? c.lime : c.gold;
        feedback.textContent = `SCORE ${res.score}/100 (Clarity ${res.clarity}, Impact ${res.impact}) — ${res.feedback}${dbg}`;
        audio.play(res.score >= 70 ? 'perfect' : 'taskDone');
        window.setTimeout(() => finish(res.score >= 40, res.score / 100, res.score, `${task.title} (${res.score}/100)`), 1250);
      };

      const submitBtn = makeButton({ label: 'SCORE PITCH', bg: c.navy, border: c.gold, fontSize: 10, onClick: () => void submit() });
      input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); void submit(); }
        else if (e.key === 'Escape') { e.preventDefault(); finish(false, 0.35, 35, 'Skipped pitch'); }
      });

      panel.append(header, prompt, input, submitBtn, feedback);
      ov.append(panel);
      window.setTimeout(() => { if (!this.done) input.focus(); }, 0);

      this.keyHandler = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false, 0.35, 35, 'Skipped pitch'); }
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
