import { BIGO_ITEMS, CIRCUIT_PUZZLES, MERGE_CONFLICTS, REGEX_DUELS, SECURITY_CASES, SQL_PUZZLES, UNITTEST_CASES } from '../content/codingChallenges';
import { audio } from '../systems/audio';
import { makeButton, makePanel, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';
import type { MinigameContext, MinigameMistakeRecord, MinigameResult, MinigameRunner, MinigameTask } from './types';

function createBasePanel(titleText: string, borderColor: string, onSkip: () => void): { ov: HTMLDivElement; panel: HTMLDivElement; status: HTMLDivElement } {
  const c = pal();
  const ov = openOverlay(1510);
  const panel = makePanel(18, borderColor);
  panel.style.width = 'min(800px, 95%)';
  panel.style.maxHeight = '94%';
  panel.style.overflow = 'auto';

  const hdr = document.createElement('div');
  hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;';
  const h = document.createElement('h2');
  h.textContent = titleText;
  h.style.cssText = `font-size:12px;color:${c.gold};margin:0;`;
  hdr.append(h, makeButton({ label: 'SKIP', fontSize: 8, padding: '5px 8px', onClick: onSkip }));

  const status = document.createElement('div');
  status.style.cssText = `font-family:${UI_FONT};font-size:8px;color:${c.paper};margin-top:10px;line-height:1.5;min-height:18px;`;
  panel.append(hdr);
  ov.append(panel);
  return { ov, panel, status };
}

export class RegexMinigame implements MinigameRunner {
  private ov?: HTMLDivElement;
  private done = false;
  start(_task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal(); const t0 = performance.now(); const mistakes: MinigameMistakeRecord[] = [];
      const item = ctx.rng.pick(REGEX_DUELS);
      const finish = (ok: boolean, q: number): void => { if (this.done) return; this.done = true; this.destroy(); resolve({ success: ok, quality: q, timeMs: Math.round(performance.now() - t0), mistakes, detail: `${item.title}: ${item.explanation}` }); };
      const { ov, panel, status } = createBasePanel(`REGEX DUEL — ${item.title}`, c.mint, () => finish(false, 0.3));
      this.ov = ov;

      const pills = document.createElement('div');
      pills.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;';
      const greenBox = makePanel(10, c.lime);
      greenBox.textContent = `MATCH:\n${item.match.map((s) => `✓ "${s}"`).join('\n')}`;
      greenBox.style.cssText += `white-space:pre-wrap;font-size:9px;color:${c.lime};`;
      const redBox = makePanel(10, c.coral);
      redBox.textContent = `AVOID:\n${item.avoid.map((s) => `✗ "${s}"`).join('\n')}`;
      redBox.style.cssText += `white-space:pre-wrap;font-size:9px;color:${c.coral};`;
      pills.append(greenBox, redBox);

      const opts = document.createElement('div'); opts.style.cssText = 'display:grid;gap:8px;';
      ctx.rng.shuffle([0, 1, 2]).forEach((idx, pos) => {
        const b = makeButton({
          label: `${pos + 1}. /${item.options[idx]}/`, fontSize: 10, bg: c.charcoal, border: c.silver,
          onClick: () => {
            if (idx === item.answerIdx) { audio.play('perfect'); status.style.color = c.lime; status.textContent = `MATCHED! ${item.explanation}`; window.setTimeout(() => finish(true, Math.max(0.5, 1 - mistakes.length * 0.25)), 650); }
            else { audio.play('error'); const m: MinigameMistakeRecord = { type: 'wrong_fix', detail: `Regex miss: ${item.title}` }; mistakes.push(m); ctx.onMistake?.(m); status.style.color = c.coral; status.textContent = 'Wrong pattern — check anchors & classes!'; }
          },
        });
        opts.append(b);
      });
      panel.append(pills, opts, status);
    });
  }
  destroy(): void { this.ov?.remove(); this.ov = undefined; }
}

export class SqlMinigame implements MinigameRunner {
  private ov?: HTMLDivElement;
  private done = false;
  start(_task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal(); const t0 = performance.now(); const mistakes: MinigameMistakeRecord[] = [];
      const item = ctx.rng.pick(SQL_PUZZLES);
      const finish = (ok: boolean, q: number): void => { if (this.done) return; this.done = true; this.destroy(); resolve({ success: ok, quality: q, timeMs: Math.round(performance.now() - t0), mistakes, detail: `${item.title}: ${item.explanation}` }); };
      const { ov, panel, status } = createBasePanel(`SQL BUILDER — ${item.title}`, c.sky, () => finish(false, 0.3));
      this.ov = ov;

      const info = makePanel(10, c.slate);
      info.textContent = `SCHEMA: ${item.schema}\nGOAL: ${item.goal}\nTARGET: ${item.targetPreview}`;
      info.style.cssText += `white-space:pre-wrap;font-size:9px;color:${c.paper};margin-bottom:12px;line-height:1.5;`;
      const opts = document.createElement('div'); opts.style.cssText = 'display:grid;gap:8px;';
      ctx.rng.shuffle([0, 1, 2]).forEach((idx, pos) => {
        const b = makeButton({
          label: `${pos + 1}. ${item.options[idx]}`, fontSize: 9,
          onClick: () => {
            if (idx === item.answerIdx) { audio.play('perfect'); status.style.color = c.lime; status.textContent = `OK! ${item.explanation}`; window.setTimeout(() => finish(true, Math.max(0.5, 1 - mistakes.length * 0.25)), 650); }
            else { audio.play('error'); const m: MinigameMistakeRecord = { type: 'api_mismatch', detail: `SQL error: ${item.title}` }; mistakes.push(m); ctx.onMistake?.(m); status.style.color = c.coral; status.textContent = 'Query returned wrong rows!'; }
          },
        });
        b.style.textAlign = 'left'; opts.append(b);
      });
      panel.append(info, opts, status);
    });
  }
  destroy(): void { this.ov?.remove(); this.ov = undefined; }
}

export class MergeMinigame implements MinigameRunner {
  private ov?: HTMLDivElement;
  private done = false;
  start(_task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal(); const t0 = performance.now(); const mistakes: MinigameMistakeRecord[] = [];
      const item = ctx.rng.pick(MERGE_CONFLICTS);
      const finish = (ok: boolean, q: number): void => { if (this.done) return; this.done = true; this.destroy(); resolve({ success: ok, quality: q, timeMs: Math.round(performance.now() - t0), mistakes, detail: `${item.file}: ${item.explanation}` }); };
      const { ov, panel, status } = createBasePanel(`MERGE CONFLICT — ${item.file}`, c.coral, () => finish(false, 0.3));
      this.ov = ov;

      const req = document.createElement('div');
      req.textContent = `REQUIREMENT: ${item.requirement}`;
      req.style.cssText = `font-size:9px;color:${c.mint};margin-bottom:10px;`;
      const split = document.createElement('div'); split.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;';
      const ours = makePanel(10, c.sky); ours.textContent = `<<<<<<< OURS\n${item.ours}`; ours.style.cssText += 'white-space:pre-wrap;font-size:9px;';
      const theirs = makePanel(10, c.pink); theirs.textContent = `>>>>>>> THEIRS\n${item.theirs}`; theirs.style.cssText += 'white-space:pre-wrap;font-size:9px;';
      split.append(ours, theirs);

      const pick = (choice: 'ours' | 'theirs' | 'both'): void => {
        if (choice === item.correct) { audio.play('perfect'); status.style.color = c.lime; status.textContent = `MERGED! ${item.explanation}`; window.setTimeout(() => finish(true, 1), 650); }
        else { audio.play('error'); const m: MinigameMistakeRecord = { type: 'wrong_fix', detail: `Bad merge on ${item.file}` }; mistakes.push(m); ctx.onMistake?.(m); status.style.color = c.coral; status.textContent = 'Tests failed with that hunk! Try again.'; }
      };
      const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
      row.append(
        makeButton({ label: 'ACCEPT OURS', bg: c.navy, border: c.sky, fontSize: 9, onClick: () => pick('ours') }),
        makeButton({ label: 'ACCEPT THEIRS', bg: c.plum, border: c.pink, fontSize: 9, onClick: () => pick('theirs') }),
        makeButton({ label: 'KEEP BOTH', bg: c.forest, border: c.lime, fontSize: 9, onClick: () => pick('both') }),
      );
      panel.append(req, split, row, status);
    });
  }
  destroy(): void { this.ov?.remove(); this.ov = undefined; }
}

export class BigOMinigame implements MinigameRunner {
  private ov?: HTMLDivElement;
  private done = false;
  start(_task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal(); const t0 = performance.now(); const mistakes: MinigameMistakeRecord[] = [];
      const item = ctx.rng.pick(BIGO_ITEMS);
      const finish = (ok: boolean, q: number): void => { if (this.done) return; this.done = true; this.destroy(); resolve({ success: ok, quality: q, timeMs: Math.round(performance.now() - t0), mistakes, detail: `${item.answer}: ${item.explanation}` }); };
      const { ov, panel, status } = createBasePanel('BIG-O RAPID FIRE', c.gold, () => finish(false, 0.3));
      this.ov = ov;

      const code = makePanel(12, c.silver);
      code.textContent = item.snippet;
      code.style.cssText += 'font-family:monospace;font-size:14px;margin-bottom:12px;';
      const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
      (['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n^2)'] as const).forEach((ans) => {
        row.append(makeButton({
          label: ans, fontSize: 9,
          onClick: () => {
            if (ans === item.answer) { audio.play('perfect'); status.style.color = c.lime; status.textContent = `EXACT! ${item.explanation}`; window.setTimeout(() => finish(true, Math.max(0.5, 1 - mistakes.length * 0.25)), 600); }
            else { audio.play('error'); const m: MinigameMistakeRecord = { type: 'algo_fail', detail: `Big-O wrong (${ans} vs ${item.answer})` }; mistakes.push(m); ctx.onMistake?.(m); status.style.color = c.coral; status.textContent = `Nope — count how work grows with n!`; }
          },
        }));
      });
      panel.append(code, row, status);
    });
  }
  destroy(): void { this.ov?.remove(); this.ov = undefined; }
}

export class SecurityMinigame implements MinigameRunner {
  private ov?: HTMLDivElement;
  private done = false;
  start(_task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal(); const t0 = performance.now(); const mistakes: MinigameMistakeRecord[] = [];
      const item = ctx.rng.pick(SECURITY_CASES);
      const finish = (ok: boolean, q: number): void => { if (this.done) return; this.done = true; this.destroy(); resolve({ success: ok, quality: q, timeMs: Math.round(performance.now() - t0), mistakes, detail: `${item.title}: ${item.explanation}` }); };
      const { ov, panel, status } = createBasePanel(`SECURITY PATCH [${item.vulnType}] — ${item.title}`, c.crimson, () => finish(false, 0.3));
      this.ov = ov;

      const code = makePanel(12, c.coral); code.textContent = item.snippet; code.style.cssText += 'font-family:monospace;font-size:13px;margin-bottom:12px;';
      const opts = document.createElement('div'); opts.style.cssText = 'display:grid;gap:8px;';
      ctx.rng.shuffle([0, 1, 2]).forEach((idx, pos) => {
        const b = makeButton({
          label: `${pos + 1}. ${item.options[idx]}`, fontSize: 9,
          onClick: () => {
            if (idx === item.answerIdx) { audio.play('perfect'); status.style.color = c.lime; status.textContent = `PATCHED! ${item.explanation}`; window.setTimeout(() => finish(true, 1), 650); }
            else { audio.play('error'); const m: MinigameMistakeRecord = { type: 'wrong_fix', detail: `Vuln unpatched: ${item.title}` }; mistakes.push(m); ctx.onMistake?.(m); status.style.color = c.coral; status.textContent = 'Still vulnerable! Pick the root fix.'; }
          },
        });
        b.style.textAlign = 'left'; opts.append(b);
      });
      panel.append(code, opts, status);
    });
  }
  destroy(): void { this.ov?.remove(); this.ov = undefined; }
}

export class UnitTestMinigame implements MinigameRunner {
  private ov?: HTMLDivElement;
  private done = false;
  start(_task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal(); const t0 = performance.now(); const mistakes: MinigameMistakeRecord[] = [];
      const item = ctx.rng.pick(UNITTEST_CASES);
      const finish = (ok: boolean, q: number): void => { if (this.done) return; this.done = true; this.destroy(); resolve({ success: ok, quality: q, timeMs: Math.round(performance.now() - t0), mistakes, detail: `${item.title}: ${item.bugSummary}` }); };
      const { ov, panel, status } = createBasePanel(`UNIT TEST HUNTER — ${item.title}`, c.lime, () => finish(false, 0.3));
      this.ov = ov;

      const code = makePanel(12, c.slate); code.textContent = `${item.fnCode}\n(Pick the test that catches the bug!)`; code.style.cssText += 'white-space:pre-wrap;font-family:monospace;font-size:13px;margin-bottom:12px;';
      const opts = document.createElement('div'); opts.style.cssText = 'display:grid;gap:8px;';
      item.tests.forEach((t, idx) => {
        const b = makeButton({
          label: `${idx + 1}. ${t}`, fontSize: 9,
          onClick: () => {
            if (idx === item.killerIdx) { audio.play('perfect'); status.style.color = c.lime; status.textContent = `CAUGHT! ${item.bugSummary}`; window.setTimeout(() => finish(true, 1), 650); }
            else { audio.play('error'); const m: MinigameMistakeRecord = { type: 'wrong_fix', detail: `Weak test on ${item.title}` }; mistakes.push(m); ctx.onMistake?.(m); status.style.color = c.coral; status.textContent = 'That test passes even with the bug!'; }
          },
        });
        b.style.textAlign = 'left'; opts.append(b);
      });
      panel.append(code, opts, status);
    });
  }
  destroy(): void { this.ov?.remove(); this.ov = undefined; }
}

export class CircuitMinigame implements MinigameRunner {
  private ov?: HTMLDivElement;
  private done = false;
  start(_task: MinigameTask, ctx: MinigameContext): Promise<MinigameResult> {
    return new Promise((resolve) => {
      const c = pal(); const t0 = performance.now();
      const item = ctx.rng.pick(CIRCUIT_PUZZLES);
      const vals: Record<string, boolean> = Object.fromEntries(item.inputs.map((k) => [k, false]));
      const finish = (ok: boolean): void => { if (this.done) return; this.done = true; this.destroy(); resolve({ success: ok, quality: ok ? 1 : 0.3, timeMs: Math.round(performance.now() - t0), mistakes: [], detail: `${item.title}: ${item.expr}` }); };
      const { ov, panel, status } = createBasePanel(`LOGIC CIRCUIT — ${item.title}`, c.pink, () => finish(false));
      this.ov = ov;

      const info = makePanel(12, c.silver); info.textContent = `EXPR: ${item.expr}   |   TARGET OUTPUT: [ ${item.target} ]`; info.style.cssText += 'font-size:10px;margin-bottom:12px;';
      const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;';
      const checkOut = (): void => {
        const cur = item.evalFn(vals) ? 1 : 0;
        status.style.color = cur === item.target ? c.lime : c.gold;
        status.textContent = `CURRENT OUTPUT: [ ${cur} ]  (target ${item.target})`;
        if (cur === item.target) { audio.play('perfect'); window.setTimeout(() => finish(true), 600); }
      };
      item.inputs.forEach((k) => {
        const b = makeButton({
          label: `${k}: 0`, bg: c.charcoal, border: c.slate, fontSize: 10,
          onClick: () => {
            vals[k] = !vals[k];
            b.textContent = `${k}: ${vals[k] ? '1' : '0'}`;
            b.style.background = vals[k] ? c.forest : c.charcoal;
            b.style.borderColor = vals[k] ? c.lime : c.slate;
            checkOut();
          },
        });
        row.append(b);
      });
      panel.append(info, row, status);
    });
  }
  destroy(): void { this.ov?.remove(); this.ov = undefined; }
}
