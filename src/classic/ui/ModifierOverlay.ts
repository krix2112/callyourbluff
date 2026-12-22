import { RUN_MODIFIERS, type RunModifier } from '../data/content';
import { sfx } from '../systems/sfx';

export class ModifierOverlay {
  private readonly overlay: HTMLDivElement;
  private readonly keyHandler: (event: KeyboardEvent) => void;
  private closed = false;

  constructor(
    private readonly choices: RunModifier[],
    dailySeed: string | null,
    private readonly onPick: (modifier: RunModifier) => void,
  ) {
    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;background:#080d16cc;z-index:960;font-family:"Press Start 2P",monospace;color:#f4f4f4;';

    const card = document.createElement('section');
    card.style.cssText = 'box-sizing:border-box;width:min(780px,94%);padding:24px;border:6px solid #94b0c2;background:#1a1c2c;box-shadow:6px 6px #080d16;';

    const title = document.createElement('h2');
    title.style.cssText = 'font-size:18px;margin:0 0 10px;color:#ffcd75;';
    title.textContent = dailySeed ? `DAILY RUN (${dailySeed})` : 'CHOOSE RUN MODIFIER';

    const sub = document.createElement('p');
    sub.style.cssText = 'font-size:10px;margin:0 0 16px;color:#94b0c2;line-height:1.5;';
    sub.textContent = dailySeed
      ? 'Same daily seed, modifiers, and event order for everyone today.'
      : 'Pick a twist for this run (changes rules & score multiplier):';

    const list = document.createElement('div');
    list.style.cssText = 'display:grid;gap:10px;';

    let selected = 0;
    const buttons: HTMLButtonElement[] = [];

    const render = (): void => {
      buttons.forEach((btn, idx) => {
        const active = idx === selected;
        btn.style.borderColor = active ? '#ffcd75' : '#566c86';
        btn.style.background = active ? '#29366f' : '#333c57';
      });
    };

    choices.forEach((mod, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = 'font-family:"Press Start 2P",monospace;text-align:left;padding:12px 14px;border:3px solid #566c86;cursor:pointer;color:#f4f4f4;';
      btn.innerHTML = `<div style="display:flex;justify-content:space-between;gap:12px;font-size:12px;color:#ffcd75;">`
        + `<span>${idx + 1}. ${mod.name.toUpperCase()}</span><span style="color:#a7f070;">x${mod.scoreMult.toFixed(2)}</span></div>`
        + `<div style="font-size:9px;color:#d6e1ef;margin-top:6px;line-height:1.4;">${mod.desc}</div>`;
      btn.addEventListener('click', () => this.pick(mod));
      btn.addEventListener('mouseenter', () => { selected = idx; render(); });
      buttons.push(btn);
      list.append(btn);
    });

    const footer = document.createElement('div');
    footer.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-top:14px;gap:10px;flex-wrap:wrap;';
    const hint = document.createElement('span');
    hint.style.cssText = 'font-size:9px;color:#94b0c2;';
    hint.textContent = '1/2/3 OR ARROWS + ENTER | R: RANDOM';
    const randomBtn = document.createElement('button');
    randomBtn.type = 'button';
    randomBtn.textContent = 'RANDOM [R]';
    randomBtn.style.cssText = 'font:10px "Press Start 2P",monospace;color:#73eff7;background:#25394b;border:2px solid #73eff7;padding:8px 10px;cursor:pointer;';
    randomBtn.addEventListener('click', () => this.pickRandom());
    footer.append(hint, randomBtn);

    card.append(title, sub, list, footer);
    this.overlay.append(card);
    document.querySelector('#app')?.append(this.overlay);
    render();

    this.keyHandler = (event) => {
      if (this.closed) return;
      if (event.key === '1' || event.key === '2' || event.key === '3') {
        const mod = choices[Number(event.key) - 1];
        if (mod) { event.preventDefault(); event.stopPropagation(); this.pick(mod); }
      } else if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') {
        event.preventDefault(); event.stopPropagation();
        selected = (selected + choices.length - 1) % choices.length; sfx.play('menu'); render();
      } else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') {
        event.preventDefault(); event.stopPropagation();
        selected = (selected + 1) % choices.length; sfx.play('menu'); render();
      } else if (event.key === 'Enter' || event.key === ' ' || event.key === 'e' || event.key === 'E') {
        event.preventDefault(); event.stopPropagation();
        this.pick(choices[selected]!);
      } else if (event.key === 'r' || event.key === 'R') {
        event.preventDefault(); event.stopPropagation();
        this.pickRandom();
      }
    };
    window.addEventListener('keydown', this.keyHandler, true);
  }

  private pickRandom(): void {
    const pool = this.choices.length ? this.choices : [...RUN_MODIFIERS];
    this.pick(pool[Math.floor(Math.random() * pool.length)]!);
  }

  private pick(mod: RunModifier): void {
    if (this.closed) return;
    this.closed = true;
    sfx.play('confirm');
    this.destroy();
    this.onPick(mod);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.keyHandler, true);
    this.overlay.remove();
  }
}
