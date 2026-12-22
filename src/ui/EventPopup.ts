import type { CrisisEvent, ActionResult } from '../systems/aiClient';
import { DEBUG } from '../data/balance';

export interface EventPopupCallbacks {
  submit(action: string, choiceIndex?: number, timedOut?: boolean): Promise<ActionResult>;
  complete(): void;
}

/** Small DOM modal rendered above the Phaser canvas for readable choice/input controls. */
export class EventPopup {
  private readonly overlay: HTMLDivElement;
  private readonly card: HTMLElement;
  private readonly sourceTag: HTMLSpanElement;
  private readonly status: HTMLDivElement;
  private readonly input: HTMLInputElement;
  private countdown = 10;
  private intervalId!: number;
  private resultTimeout?: number;
  private finished = false;
  private closed = false;
  private readonly keyHandler: (event: KeyboardEvent) => void;

  constructor(private readonly event: CrisisEvent, private readonly callbacks: EventPopupCallbacks) {
    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;background:#080d16b8;z-index:1000;font-family:"Press Start 2P";color:#f6f4e8;';
    this.card = document.createElement('section');
    this.card.style.cssText = 'position:relative;box-sizing:border-box;width:min(900px,94%);padding:32px;border:9px solid #9fb5ce;background:#17202c;box-shadow:4px 4px #080d16;image-rendering:pixelated;';
    this.sourceTag = document.createElement('span');
    this.sourceTag.style.cssText = 'position:absolute;top:12px;right:18px;font:16px "Press Start 2P";color:#7c8da0;';
    this.updateSourceTag(event.source);
    const heading = document.createElement('h2');
    heading.textContent = event.title;
    heading.style.cssText = 'font-size:32px;margin:0 0 21px;color:#f6d365;';
    const description = document.createElement('p');
    description.textContent = event.text;
    description.style.cssText = 'font-size:24px;line-height:1.5;margin:0 0 24px;';
    this.status = document.createElement('div');
    this.status.textContent = 'Choose quickly: 10s';
    this.status.style.cssText = 'font-size:16px;color:#a9d7ff;margin-bottom:21px;';
    const buttons = document.createElement('div');
    buttons.style.cssText = 'display:grid;gap:12px;';
    event.choices.forEach((choice, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `${index + 1}. ${choice.label} â€” ${choice.hint}`;
      button.style.cssText = 'font:16px "Press Start 2P";text-align:left;color:#fff;background:#2a3b50;border:1px solid #7186a1;padding:15px;cursor:pointer;';
      button.addEventListener('click', () => void this.choose(choice.label, index));
      buttons.append(button);
    });
    this.input = document.createElement('input');
    this.input.type = 'text';
    this.input.maxLength = 80;
    this.input.placeholder = 'or type your own move...';
    this.input.style.cssText = 'box-sizing:border-box;width:100%;margin-top:24px;padding:18px;color:#fff;background:#101722;border:1px solid #7186a1;font:16px "Press Start 2P";';
    this.input.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Enter' && this.input.value.trim()) {
        event.preventDefault();
        void this.choose(this.input.value.trim());
      }
    });
    this.card.append(this.sourceTag, heading, description, this.status, buttons, this.input);
    this.overlay.append(this.card);
    document.querySelector('#app')?.append(this.overlay);
    this.input.focus();
    this.keyHandler = (event) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.key === '1' || event.key === '2' || event.key === '3') {
        event.preventDefault();
        const index = Number(event.key) - 1;
        void this.choose(this.event.choices[index]!.label, index);
      }
    };
    window.addEventListener('keydown', this.keyHandler);
    this.intervalId = window.setInterval(() => {
      this.countdown -= 1;
      if (this.countdown <= 0) void this.panic();
      else this.status.textContent = `Choose quickly: ${this.countdown}s`;
    }, 1000);
  }

  private async choose(action: string, choiceIndex?: number): Promise<void> {
    if (this.finished) return;
    this.finished = true;
    this.stopCountdown();
    this.setBusy(true);
    try {
      this.showResult(await this.callbacks.submit(action, choiceIndex));
    } catch {
      this.showResult({ story: 'The judge service wandered off for coffee. The fallback saves the demo.', progress: 1, energy: -1, morale: 0, bugs: 0, source: 'error' });
    }
  }

  private async panic(): Promise<void> {
    if (this.finished) return;
    this.finished = true;
    this.stopCountdown();
    this.setBusy(true);
    try {
      this.showResult(await this.callbacks.submit('panic button mash', undefined, true));
    } catch {
      this.showResult({ story: 'The timer expired; you mash the nearest button and the laptop looks concerned.', progress: -1, energy: -2, morale: -1, bugs: 0, source: 'error' });
    }
  }

  private setBusy(busy: boolean): void {
    this.input.disabled = busy;
    this.status.textContent = busy ? 'thinking...' : '';
    this.card.querySelectorAll('button').forEach((button) => { (button as HTMLButtonElement).disabled = busy; });
  }

  private showResult(result: ActionResult): void {
    this.updateSourceTag(result.source);
    this.card.replaceChildren();
    this.card.append(this.sourceTag);
    const story = document.createElement('p');
    story.textContent = result.story;
    story.style.cssText = 'font-size:24px;line-height:1.5;margin:0 0 30px;color:#f6d365;';
    const deltas = document.createElement('p');
    deltas.style.cssText = 'font-size:16px;margin:0;';
    deltas.innerHTML = [
      deltaText('progress', result.progress), deltaText('energy', result.energy),
      deltaText('morale', result.morale), deltaText('bugs', result.bugs),
    ].join('   ');
    this.card.append(story, deltas);
    this.resultTimeout = window.setTimeout(() => this.close(), 2500);
  }

  private updateSourceTag(source: CrisisEvent['source'] | ActionResult['source']): void {
    this.sourceTag.hidden = !DEBUG;
    this.sourceTag.textContent = source === 'ai' ? 'AI' : 'FALLBACK';
  }

  private stopCountdown(): void {
    window.clearInterval(this.intervalId);
  }

  private close(): void {
    if (this.closed) return;
    this.closed = true;
    this.destroy();
    this.callbacks.complete();
  }

  destroy(): void {
    this.stopCountdown();
    if (this.resultTimeout) window.clearTimeout(this.resultTimeout);
    window.removeEventListener('keydown', this.keyHandler);
    this.overlay.remove();
  }
}

function deltaText(label: string, value: number): string {
  const color = value > 0 ? '#80e0a8' : value < 0 ? '#ff8585' : '#c6d3e2';
  return `<span style="color:${color}">${label} ${value > 0 ? '+' : ''}${value}</span>`;
}
