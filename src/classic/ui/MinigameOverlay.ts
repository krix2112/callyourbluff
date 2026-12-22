import { BALANCE } from '../data/balance';
import { CODE_SNIPPETS, PEP_TALK_SCENARIOS, WHITEBOARD_FEATURES, type FeatureSpec } from '../data/content';
import { sfx } from '../systems/sfx';

export type StationId = 'desk' | 'coffee' | 'teammate' | 'whiteboard' | 'terminal';
export type MinigameGrade = 'perfect' | 'good' | 'average' | 'miss';

export interface MinigameOutcome {
  station: StationId;
  grade: MinigameGrade;
  skipped: boolean;
  progress: number;
  energy: number;
  morale: number;
  bugs: number;
  message: string;
  cutFeature?: string;
}

export interface MinigameContext {
  energy: number;
  bugs: number;
  cutFeatures: string[];
  random?: () => number;
  onComplete: (outcome: MinigameOutcome) => void;
}

type ArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
const ARROWS: readonly ArrowKey[] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const ARROW_GLYPH: Record<ArrowKey, string> = {
  ArrowUp: '▲',
  ArrowDown: '▼',
  ArrowLeft: '◀',
  ArrowRight: '▶',
};

const PANEL_CSS = [
  'position:absolute;inset:0;display:grid;place-items:center;',
  'background:#080d16b8;z-index:950;font-family:"Press Start 2P",monospace;color:#f4f4f4;',
].join('');

const CARD_CSS = [
  'position:relative;box-sizing:border-box;width:min(760px,92%);padding:24px;',
  'border:6px solid #94b0c2;outline:3px solid #1a1c2c;background:#1a1c2c;',
  'box-shadow:6px 6px #080d16;image-rendering:pixelated;',
].join('');

export class MinigameOverlay {
  private readonly overlay: HTMLDivElement;
  private readonly card: HTMLElement;
  private readonly timerFill: HTMLDivElement;
  private readonly hintText: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly rand: () => number;
  private rafId?: number;
  private closeTimeout?: number;
  private startAt = 0;
  private durationMs = 5000;
  private finished = false;
  private destroyed = false;
  private keyListener?: (event: KeyboardEvent) => void;

  constructor(private readonly station: StationId, private readonly ctx: MinigameContext) {
    this.rand = ctx.random ?? Math.random;
    this.overlay = document.createElement('div');
    this.overlay.style.cssText = PANEL_CSS;

    this.card = document.createElement('section');
    this.card.style.cssText = CARD_CSS;

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;';
    const title = document.createElement('h2');
    title.style.cssText = 'font-size:18px;margin:0;color:#ffcd75;line-height:1.4;';
    title.textContent = stationTitle(station);
    const skip = document.createElement('span');
    skip.style.cssText = 'font-size:10px;color:#94b0c2;white-space:nowrap;';
    skip.textContent = 'ESC: SKIP';
    header.append(title, skip);

    const timerTrack = document.createElement('div');
    timerTrack.style.cssText = 'width:100%;height:10px;background:#333c57;border:2px solid #566c86;margin-bottom:16px;overflow:hidden;';
    this.timerFill = document.createElement('div');
    this.timerFill.style.cssText = 'height:100%;width:100%;background:#41a6f6;';
    timerTrack.append(this.timerFill);

    this.body = document.createElement('div');
    this.hintText = document.createElement('div');
    this.hintText.style.cssText = 'font-size:10px;color:#94b0c2;margin-top:16px;line-height:1.5;';

    this.card.append(header, timerTrack, this.body, this.hintText);
    this.overlay.append(this.card);
    document.querySelector('#app')?.append(this.overlay);

    this.startMiniGame();
  }

  private startMiniGame(): void {
    switch (this.station) {
      case 'desk':
        this.runCodeSprint();
        break;
      case 'coffee':
        this.runPerfectBrew();
        break;
      case 'teammate':
        this.runPepTalk();
        break;
      case 'whiteboard':
        this.runScopeCut();
        break;
      case 'terminal':
        this.runDeploy();
        break;
    }
  }

  private startTimer(durationMs: number, onTick: (progress: number) => void, onExpire: () => void): void {
    this.durationMs = durationMs;
    this.startAt = performance.now();
    const step = (now: number): void => {
      if (this.finished || this.destroyed) return;
      const ratio = Math.min(1, (now - this.startAt) / this.durationMs);
      const remain = Math.max(0, 1 - ratio);
      this.timerFill.style.width = `${Math.round(remain * 100)}%`;
      this.timerFill.style.background = remain < 0.25 ? '#b13e53' : remain < 0.5 ? '#ef7d57' : '#41a6f6';
      onTick(ratio);
      if (ratio >= 1) {
        onExpire();
        return;
      }
      this.rafId = window.requestAnimationFrame(step);
    };
    this.rafId = window.requestAnimationFrame(step);
  }

  private bindKeys(handler: (event: KeyboardEvent) => void): void {
    this.keyListener = (event) => {
      if (this.finished || this.destroyed) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.resolveAverage();
        return;
      }
      handler(event);
    };
    window.addEventListener('keydown', this.keyListener, true);
  }

  private resolveAverage(): void {
    const b = BALANCE.minigames;
    switch (this.station) {
      case 'desk':
        this.finish({
          station: 'desk', grade: 'average', skipped: true,
          progress: b.desk.avgProgress, energy: b.desk.energyCost, morale: 0,
          bugs: this.rand() < b.desk.avgBugChance ? 1 : 0,
          message: 'AUTO-CODED (AVERAGE)',
        });
        break;
      case 'coffee':
        this.finish({
          station: 'coffee', grade: 'average', skipped: true,
          progress: 0, energy: b.coffee.avgEnergy, morale: 0, bugs: 0,
          message: 'REGULAR DRIP BREW',
        });
        break;
      case 'teammate':
        this.finish({
          station: 'teammate', grade: 'average', skipped: true,
          progress: 0, energy: b.teammate.rightEnergy, morale: b.teammate.avgMorale, bugs: 0,
          message: 'POLITE NOD (+MORALE)',
        });
        break;
      case 'whiteboard': {
        const remaining = WHITEBOARD_FEATURES.filter((f) => !this.ctx.cutFeatures.includes(f.id));
        const pick = remaining[0];
        if (!pick) {
          this.finish({
            station: 'whiteboard', grade: 'average', skipped: true,
            progress: 0, energy: 0, morale: 0, bugs: 0, message: 'NOTHING LEFT TO CUT',
          });
          return;
        }
        this.finish({
          station: 'whiteboard', grade: 'average', skipped: true,
          progress: pick.progress, energy: 0, morale: pick.morale, bugs: -pick.bugReduction,
          cutFeature: pick.id, message: `CUT: ${pick.name.toUpperCase()}`,
        });
        break;
      }
      case 'terminal':
        if (this.ctx.bugs <= BALANCE.terminal.maxBugs) {
          this.finish({
            station: 'terminal', grade: 'average', skipped: true,
            progress: b.terminal.avgProgress, energy: 0, morale: 0, bugs: 0,
            message: 'AUTO-DEPLOYED (OK)',
          });
        } else {
          this.finish({
            station: 'terminal', grade: 'miss', skipped: true,
            progress: 0, energy: b.terminal.failEnergy, morale: -2, bugs: b.terminal.failBugs,
            message: 'AUTO-DEPLOY HIT BUGS',
          });
        }
        break;
    }
  }

  private runCodeSprint(): void {
    const cfg = BALANCE.minigames.desk;
    const snippet = CODE_SNIPPETS[Math.floor(this.rand() * CODE_SNIPPETS.length)]!;
    const sub = document.createElement('div');
    sub.style.cssText = 'font-size:11px;color:#73eff7;margin-bottom:10px;';
    sub.textContent = snippet.label.toUpperCase();

    const targetBox = document.createElement('div');
    targetBox.style.cssText = 'font-size:16px;line-height:1.6;padding:14px;background:#0f1722;border:3px solid #566c86;margin-bottom:14px;letter-spacing:1px;word-break:break-all;';
    const typedDisplay = document.createElement('div');
    typedDisplay.style.cssText = 'font-size:16px;min-height:28px;line-height:1.5;padding:12px;background:#111827;border:3px solid #41a6f6;color:#f4f4f4;word-break:break-all;';
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = snippet.code.length + 10;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = 'type snippet here...';
    input.style.cssText = 'box-sizing:border-box;width:100%;margin-top:10px;padding:12px;background:#0f1722;border:2px solid #94b0c2;color:#f4f4f4;font:14px "Press Start 2P",monospace;outline:none;';

    const renderTarget = (val: string): void => {
      targetBox.replaceChildren();
      for (let i = 0; i < snippet.code.length; i++) {
        const span = document.createElement('span');
        span.textContent = snippet.code[i]!;
        if (i < val.length) {
          span.style.color = val[i] === snippet.code[i] ? '#a7f070' : '#ef7d57';
          span.style.textDecoration = val[i] === snippet.code[i] ? 'none' : 'underline';
        } else {
          span.style.color = i === val.length ? '#ffcd75' : '#94b0c2';
        }
        targetBox.append(span);
      }
      typedDisplay.textContent = val || '_';
    };

    const scoreSprint = (elapsedRatio: number): void => {
      const val = input.value;
      const maxLen = Math.max(snippet.code.length, val.length);
      let matches = 0;
      for (let i = 0; i < Math.min(snippet.code.length, val.length); i++) {
        if (val[i] === snippet.code[i]) matches++;
      }
      const accuracy = maxLen > 0 ? matches / maxLen : 0;
      const speedBonus = elapsedRatio < 0.65 ? 2 : 0;
      const lowEnergyPenalty = this.ctx.energy < cfg.lowEnergyThreshold ? cfg.lowEnergyExtraBugs : 0;

      if (val === snippet.code) {
        this.finish({
          station: 'desk', grade: 'perfect', skipped: false,
          progress: cfg.perfectProgress + speedBonus, energy: cfg.energyCost, morale: 1,
          bugs: lowEnergyPenalty,
          message: speedBonus ? 'PERFECT & FAST! 0 BUGS' : 'CLEAN COMMIT! NO BUG',
        });
      } else if (accuracy >= 0.72) {
        const bug = this.rand() < cfg.goodBugChance ? 1 : 0;
        this.finish({
          station: 'desk', grade: 'good', skipped: false,
          progress: cfg.goodProgress, energy: cfg.energyCost, morale: 0,
          bugs: bug + lowEnergyPenalty,
          message: bug ? 'COMPILED... +1 BUG' : 'GOOD ENOUGH! SHIPPED',
        });
      } else {
        this.finish({
          station: 'desk', grade: 'miss', skipped: false,
          progress: cfg.failProgress, energy: cfg.energyCost, morale: -2,
          bugs: cfg.failBugs + lowEnergyPenalty,
          message: 'SYNTAX PANIC! +BUG',
        });
      }
    };

    input.addEventListener('input', () => {
      renderTarget(input.value);
      if (input.value === snippet.code) {
        const ratio = Math.min(1, (performance.now() - this.startAt) / this.durationMs);
        scoreSprint(ratio);
      }
    });
    input.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        this.resolveAverage();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const ratio = Math.min(1, (performance.now() - this.startAt) / this.durationMs);
        scoreSprint(ratio);
      } else if (event.key.length === 1) {
        sfx.play('click');
      }
    });

    this.body.append(sub, targetBox, typedDisplay, input);
    this.hintText.textContent = 'TYPE EXACTLY (AUTO-SUBMITS ON MATCH) | ENTER SUBMIT | ESC SKIP';
    renderTarget('');
    window.setTimeout(() => { if (!this.destroyed && !this.finished) input.focus(); }, 0);

    this.bindKeys(() => {});
    this.startTimer(cfg.durationMs, () => {}, () => scoreSprint(1));
  }

  private runPerfectBrew(): void {
    const cfg = BALANCE.minigames.coffee;
    const center = 0.25 + this.rand() * 0.5;
    let pos = 0.05;
    let dir = 1;

    const desc = document.createElement('p');
    desc.style.cssText = 'font-size:12px;margin:0 0 18px;color:#d6e1ef;line-height:1.5;';
    desc.textContent = 'Stop the espresso dial inside the GREEN zone!';

    const track = document.createElement('div');
    track.style.cssText = 'position:relative;width:100%;height:44px;background:#333c57;border:4px solid #94b0c2;overflow:hidden;';

    const yellow = document.createElement('div');
    yellow.style.cssText = `position:absolute;top:0;bottom:0;left:${(center - cfg.yellowHalfWidth) * 100}%;width:${cfg.yellowHalfWidth * 200}%;background:#ffcd7566;border-left:2px solid #ffcd75;border-right:2px solid #ffcd75;`;
    const green = document.createElement('div');
    green.style.cssText = `position:absolute;top:0;bottom:0;left:${(center - cfg.greenHalfWidth) * 100}%;width:${cfg.greenHalfWidth * 200}%;background:#38b764cc;border-left:3px solid #a7f070;border-right:3px solid #a7f070;`;
    const marker = document.createElement('div');
    marker.style.cssText = 'position:absolute;top:-2px;bottom:-2px;width:10px;background:#f4f4f4;border:2px solid #1a1c2c;transform:translateX(-50%);';

    track.append(yellow, green, marker);
    this.body.append(desc, track);
    this.hintText.textContent = 'PRESS E OR SPACE (OR CLICK) TO STOP | ESC SKIP';

    let lastNow = performance.now();
    const stopBrew = (): void => {
      const dist = Math.abs(pos - center);
      if (dist <= cfg.greenHalfWidth) {
        this.finish({
          station: 'coffee', grade: 'perfect', skipped: false,
          progress: 0, energy: cfg.perfectEnergy, morale: 3, bugs: 0,
          message: 'PERFECT BREW! ZERO JITTERS',
        });
      } else if (dist <= cfg.yellowHalfWidth) {
        this.finish({
          station: 'coffee', grade: 'good', skipped: false,
          progress: 0, energy: cfg.goodEnergy, morale: 0, bugs: 0,
          message: 'SOLID LATTE! +ENERGY',
        });
      } else {
        const jitters = this.rand() < cfg.missJittersChance;
        this.finish({
          station: 'coffee', grade: 'miss', skipped: false,
          progress: 0, energy: cfg.missEnergy,
          morale: jitters ? cfg.jittersMorale : 0,
          bugs: jitters ? cfg.jittersBugs : 0,
          message: jitters ? 'BURNT SHOT! JITTERS!' : 'WEAK DECAF...',
        });
      }
    };

    track.style.cursor = 'pointer';
    track.addEventListener('click', () => { if (!this.finished) stopBrew(); });
    this.bindKeys((event) => {
      if (event.key === 'e' || event.key === 'E' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        stopBrew();
      }
    });
    this.startTimer(
      cfg.durationMs,
      () => {
        const now = performance.now();
        const dt = Math.min(0.05, (now - lastNow) / 1000);
        lastNow = now;
        pos += dir * cfg.markerSpeed * dt;
        if (pos >= 0.98) { pos = 0.98; dir = -1; }
        if (pos <= 0.02) { pos = 0.02; dir = 1; }
        marker.style.left = `${pos * 100}%`;
      },
      () => stopBrew(),
    );
  }

  private runPepTalk(): void {
    const cfg = BALANCE.minigames.teammate;
    const scenario = PEP_TALK_SCENARIOS[Math.floor(this.rand() * PEP_TALK_SCENARIOS.length)]!;
    const rightIndex = Math.floor(this.rand() * 3);
    let selected = 0;

    const prompt = document.createElement('p');
    prompt.style.cssText = 'font-size:13px;line-height:1.6;margin:0 0 16px;color:#f4f4f4;';
    prompt.textContent = scenario.prompt;

    const list = document.createElement('div');
    list.style.cssText = 'display:grid;gap:10px;';
    const buttons: HTMLButtonElement[] = [];

    const render = (): void => {
      buttons.forEach((btn, i) => {
        const active = i === selected;
        btn.style.borderColor = active ? '#ffcd75' : '#566c86';
        btn.style.background = active ? '#29366f' : '#333c57';
        btn.style.color = active ? '#ffcd75' : '#f4f4f4';
        btn.textContent = `${active ? '>' : ' '} ${i + 1}. ${scenario.options[i]!.label}`;
      });
    };

    const choose = (index: number): void => {
      const opt = scenario.options[index]!;
      if (index === rightIndex) {
        this.finish({
          station: 'teammate', grade: 'perfect', skipped: false,
          progress: 2, energy: cfg.rightEnergy, morale: cfg.rightMorale, bugs: 0,
          message: opt.goodReaction,
        });
      } else {
        this.finish({
          station: 'teammate', grade: 'miss', skipped: false,
          progress: 0, energy: cfg.wrongEnergy, morale: cfg.wrongMorale, bugs: 0,
          message: opt.badReaction,
        });
      }
    };

    scenario.options.forEach((_opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = 'font:12px "Press Start 2P",monospace;text-align:left;padding:12px 14px;border:3px solid #566c86;cursor:pointer;line-height:1.4;';
      btn.addEventListener('click', () => choose(i));
      btn.addEventListener('mouseenter', () => { selected = i; render(); });
      buttons.push(btn);
      list.append(btn);
    });

    this.body.append(prompt, list);
    this.hintText.textContent = 'ARROWS TO MOVE, E/SPACE TO PICK (OR 1/2/3) | ESC SKIP';
    render();

    this.bindKeys((event) => {
      if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') {
        event.preventDefault(); event.stopPropagation();
        selected = (selected + 2) % 3; sfx.play('menu'); render();
      } else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') {
        event.preventDefault(); event.stopPropagation();
        selected = (selected + 1) % 3; sfx.play('menu'); render();
      } else if (event.key === 'e' || event.key === 'E' || event.key === ' ' || event.key === 'Enter') {
        event.preventDefault(); event.stopPropagation();
        choose(selected);
      } else if (event.key === '1' || event.key === '2' || event.key === '3') {
        event.preventDefault(); event.stopPropagation();
        choose(Number(event.key) - 1);
      }
    });
    this.startTimer(cfg.durationMs, () => {}, () => this.resolveAverage());
  }

  private runScopeCut(): void {
    const remaining: FeatureSpec[] = WHITEBOARD_FEATURES.filter((f) => !this.ctx.cutFeatures.includes(f.id));
    if (!remaining.length) {
      this.finish({
        station: 'whiteboard', grade: 'average', skipped: false,
        progress: 0, energy: 0, morale: 0, bugs: 0,
        message: 'ALL OPTIONAL SCOPE ALREADY CUT!',
      });
      return;
    }

    let selected = 0;
    const prompt = document.createElement('p');
    prompt.style.cssText = 'font-size:12px;margin:0 0 12px;color:#d6e1ef;line-height:1.5;';
    prompt.textContent = 'Pick ONE feature to cut from demo scope:';

    const list = document.createElement('div');
    list.style.cssText = 'display:grid;gap:8px;';
    const buttons: HTMLButtonElement[] = [];

    const render = (): void => {
      buttons.forEach((btn, i) => {
        const feat = remaining[i]!;
        const active = i === selected;
        btn.style.borderColor = active ? '#ffcd75' : '#566c86';
        btn.style.background = active ? '#257179' : '#333c57';
        const bugTxt = feat.bugReduction > 0 ? ` -${feat.bugReduction}B` : '';
        btn.innerHTML = `<div style="color:${active ? '#ffcd75' : '#f4f4f4'};font-size:12px;">${active ? '>' : ' '} ${feat.name.toUpperCase()}</div>`
          + `<div style="color:#a7f070;font-size:9px;margin-top:6px;">+${feat.progress}P  <span style="color:#ef7d57">${feat.morale}M</span><span style="color:#73eff7">${bugTxt}</span>  — ${feat.desc}</div>`;
      });
    };

    const choose = (index: number): void => {
      const feat = remaining[index]!;
      const grade: MinigameGrade = feat.bugReduction >= 2 ? 'perfect' : feat.morale >= -3 ? 'good' : 'average';
      this.finish({
        station: 'whiteboard', grade, skipped: false,
        progress: feat.progress, energy: 0, morale: feat.morale, bugs: -feat.bugReduction,
        cutFeature: feat.id,
        message: `CUT ${feat.name.toUpperCase()}!`,
      });
    };

    remaining.forEach((_f, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = 'font-family:"Press Start 2P",monospace;text-align:left;padding:10px 12px;border:3px solid #566c86;cursor:pointer;line-height:1.4;';
      btn.addEventListener('click', () => choose(i));
      btn.addEventListener('mouseenter', () => { selected = i; render(); });
      buttons.push(btn);
      list.append(btn);
    });

    this.body.append(prompt, list);
    this.hintText.textContent = 'ARROWS TO CHOOSE, E/SPACE TO CUT | ESC SKIP';
    render();

    this.bindKeys((event) => {
      if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') {
        event.preventDefault(); event.stopPropagation();
        selected = (selected + remaining.length - 1) % remaining.length; sfx.play('menu'); render();
      } else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') {
        event.preventDefault(); event.stopPropagation();
        selected = (selected + 1) % remaining.length; sfx.play('menu'); render();
      } else if (event.key === 'e' || event.key === 'E' || event.key === ' ' || event.key === 'Enter') {
        event.preventDefault(); event.stopPropagation();
        choose(selected);
      }
    });
    this.startTimer(BALANCE.minigames.whiteboard.durationMs, () => {}, () => this.resolveAverage());
  }

  private runDeploy(): void {
    const cfg = BALANCE.minigames.terminal;
    const len = Math.max(cfg.baseLength, Math.min(cfg.maxLength, cfg.baseLength + this.ctx.bugs));
    const seq: ArrowKey[] = Array.from({ length: len }, () => ARROWS[Math.floor(this.rand() * ARROWS.length)]!);
    let index = 0;

    const desc = document.createElement('p');
    desc.style.cssText = 'font-size:12px;margin:0 0 16px;color:#d6e1ef;line-height:1.5;';
    desc.textContent = `Enter deploy sequence (${len} keys — grows with bugs!):`;

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:center;gap:10px;padding:18px;background:#0f1722;border:3px solid #38b764;';
    const slots = seq.map((key) => {
      const box = document.createElement('div');
      box.textContent = ARROW_GLYPH[key];
      box.style.cssText = 'width:46px;height:46px;display:grid;place-items:center;font-size:20px;border:3px solid #566c86;background:#333c57;color:#f4f4f4;';
      row.append(box);
      return box;
    });

    const render = (): void => {
      slots.forEach((box, i) => {
        if (i < index) {
          box.style.background = '#38b764';
          box.style.borderColor = '#a7f070';
          box.style.color = '#1a1c2c';
        } else if (i === index) {
          box.style.background = '#29366f';
          box.style.borderColor = '#ffcd75';
          box.style.color = '#ffcd75';
        } else {
          box.style.background = '#333c57';
          box.style.borderColor = '#566c86';
          box.style.color = '#f4f4f4';
        }
      });
    };

    const failDeploy = (reason: string): void => {
      this.finish({
        station: 'terminal', grade: 'miss', skipped: false,
        progress: 0, energy: cfg.failEnergy, morale: -3, bugs: cfg.failBugs,
        message: reason,
      });
    };

    this.body.append(desc, row);
    this.hintText.textContent = 'PRESS ARROW KEYS IN ORDER | ESC SKIP';
    render();

    const duration = cfg.baseDurationMs + len * cfg.perKeyDurationMs;
    this.bindKeys((event) => {
      if (!ARROWS.includes(event.key as ArrowKey)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === seq[index]) {
        index += 1;
        sfx.play('tick');
        render();
        if (index >= seq.length) {
          const elapsedRatio = (performance.now() - this.startAt) / this.durationMs;
          if (elapsedRatio < 0.72) {
            this.finish({
              station: 'terminal', grade: 'perfect', skipped: false,
              progress: cfg.perfectProgress, energy: 0, morale: 4, bugs: cfg.perfectBugReduction,
              message: 'FLAWLESS DEPLOY! -1 BUG',
            });
          } else {
            this.finish({
              station: 'terminal', grade: 'good', skipped: false,
              progress: cfg.goodProgress, energy: 0, morale: 2, bugs: 0,
              message: 'DEPLOY SUCCESSFUL!',
            });
          }
        }
      } else {
        failDeploy('WRONG KEY! PROD CRASHED!');
      }
    });
    this.startTimer(duration, () => {}, () => failDeploy('DEPLOY TIMED OUT!'));
  }

  private finish(outcome: MinigameOutcome): void {
    if (this.finished || this.destroyed) return;
    this.finished = true;
    if (this.rafId !== undefined) window.cancelAnimationFrame(this.rafId);
    if (this.keyListener) window.removeEventListener('keydown', this.keyListener, true);

    const color = outcome.grade === 'perfect' ? '#a7f070'
      : outcome.grade === 'good' ? '#73eff7'
        : outcome.grade === 'average' ? '#ffcd75' : '#ef7d57';

    if (outcome.grade === 'perfect') sfx.play('perfect');
    else if (outcome.grade === 'miss') sfx.play('miss');
    else sfx.play('action');

    this.body.replaceChildren();
    const msg = document.createElement('div');
    msg.textContent = outcome.message;
    msg.style.cssText = `font-size:16px;line-height:1.6;color:${color};text-align:center;padding:18px 8px;`;

    const chips = document.createElement('div');
    chips.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:center;gap:14px;font-size:12px;margin-top:8px;';
    const addChip = (label: string, val: number, invert = false): void => {
      if (val === 0) return;
      const positive = invert ? val < 0 : val > 0;
      const span = document.createElement('span');
      span.style.color = positive ? '#a7f070' : '#ef7d57';
      span.textContent = `${label} ${val > 0 ? '+' : ''}${val}`;
      chips.append(span);
    };
    addChip('PROG', outcome.progress);
    addChip('ENRG', outcome.energy);
    addChip('MORL', outcome.morale);
    addChip('BUGS', outcome.bugs, true);

    this.body.append(msg, chips);
    this.hintText.textContent = outcome.skipped ? 'SKIPPED — AVERAGE RESULT' : outcome.grade.toUpperCase();

    this.closeTimeout = window.setTimeout(() => {
      this.destroy();
      this.ctx.onComplete(outcome);
    }, 680);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.rafId !== undefined) window.cancelAnimationFrame(this.rafId);
    if (this.closeTimeout !== undefined) window.clearTimeout(this.closeTimeout);
    if (this.keyListener) window.removeEventListener('keydown', this.keyListener, true);
    this.overlay.remove();
  }
}

function stationTitle(station: StationId): string {
  switch (station) {
    case 'desk': return 'DESK: CODE SPRINT';
    case 'coffee': return 'COFFEE: PERFECT BREW';
    case 'teammate': return 'TEAMMATE: PEP TALK';
    case 'whiteboard': return 'WHITEBOARD: SCOPE CUT';
    case 'terminal': return 'TERMINAL: DEPLOY';
  }
}
