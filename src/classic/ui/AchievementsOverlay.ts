import { ACHIEVEMENTS } from '../data/content';
import { loadUnlockedAchievements } from '../systems/storage';
import { sfx } from '../systems/sfx';

export class AchievementsOverlay {
  private readonly overlay: HTMLDivElement;
  private readonly keyHandler: (event: KeyboardEvent) => void;

  constructor(private readonly onClose: () => void) {
    const unlocked = loadUnlockedAchievements();
    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;background:#080d16d8;z-index:1100;font-family:"Press Start 2P",monospace;color:#f4f4f4;';

    const card = document.createElement('section');
    card.style.cssText = 'box-sizing:border-box;width:min(860px,94%);max-height:92%;overflow:auto;padding:22px;border:6px solid #94b0c2;background:#1a1c2c;box-shadow:6px 6px #080d16;';

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:12px;';
    const title = document.createElement('h2');
    title.style.cssText = 'font-size:18px;margin:0;color:#ffcd75;';
    title.textContent = `ACHIEVEMENTS (${unlocked.size}/${ACHIEVEMENTS.length})`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'CLOSE [ESC]';
    closeBtn.style.cssText = 'font:11px "Press Start 2P",monospace;color:#f4f4f4;background:#333c57;border:2px solid #94b0c2;padding:8px 10px;cursor:pointer;';
    closeBtn.addEventListener('click', () => this.close());
    header.append(title, closeBtn);

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;';

    for (const ach of ACHIEVEMENTS) {
      const done = unlocked.has(ach.id);
      const cell = document.createElement('div');
      cell.style.cssText = `padding:10px;border:3px solid ${done ? '#a7f070' : '#333c57'};background:${done ? '#25394b' : '#141824'};`;
      cell.innerHTML = `<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">`
        + `<span style="display:inline-grid;place-items:center;width:22px;height:22px;font-size:11px;background:${done ? '#38b764' : '#333c57'};color:${done ? '#1a1c2c' : '#566c86'};border:2px solid ${done ? '#a7f070' : '#566c86'};">${ach.icon}</span>`
        + `<span style="font-size:10px;color:${done ? '#ffcd75' : '#94b0c2'};line-height:1.3;">${ach.title}</span></div>`
        + `<div style="font-size:8px;color:${done ? '#d6e1ef' : '#566c86'};line-height:1.5;">${ach.desc}</div>`;
      grid.append(cell);
    }

    card.append(header, grid);
    this.overlay.append(card);
    document.querySelector('#app')?.append(this.overlay);

    this.keyHandler = (event) => {
      if (event.key === 'Escape' || event.key === 'a' || event.key === 'A' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        this.close();
      }
    };
    window.addEventListener('keydown', this.keyHandler, true);
  }

  private close(): void {
    sfx.play('menu');
    this.destroy();
    this.onClose();
  }

  destroy(): void {
    window.removeEventListener('keydown', this.keyHandler, true);
    this.overlay.remove();
  }
}
