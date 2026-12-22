import type { PickupKind } from '../data/content';
import type { StationId } from './MinigameOverlay';

export interface QaCheatActions {
  fillStats(): void;
  setSecretReady(): void;
  spawnPickup(kind: PickupKind): void;
  triggerMinigame(station: StationId): void;
  jumpToBoss(): void;
  triggerEvent(): void;
  triggerLunch(): void;
  triggerMentor(): void;
}

/** Debug-only (requires ?debug=1) F10 QA cheat panel for rapid verification. */
export class QaCheatOverlay {
  private readonly overlay: HTMLDivElement;
  private readonly keyHandler: (event: KeyboardEvent) => void;

  constructor(actions: QaCheatActions, private readonly onClose: () => void) {
    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;background:#080d16cc;z-index:1200;font-family:"Press Start 2P",monospace;color:#f4f4f4;';

    const card = document.createElement('section');
    card.style.cssText = 'box-sizing:border-box;width:min(760px,94%);max-height:92%;overflow:auto;padding:20px;border:5px solid #a7f070;background:#1a1c2c;box-shadow:6px 6px #080d16;';

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;';
    const title = document.createElement('h2');
    title.textContent = 'QA CHEAT MENU [F10] (DEBUG)';
    title.style.cssText = 'font-size:14px;color:#a7f070;margin:0;';
    const closeBtn = this.makeBtn('CLOSE', () => this.close(), '#ef7d57');
    header.append(title, closeBtn);

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;';

    const run = (fn: () => void): void => { this.close(); fn(); };
    grid.append(
      this.makeBtn('FILL STATS (100/0B)', () => run(actions.fillStats), '#a7f070'),
      this.makeBtn('SECRET READY (98/0B)', () => run(actions.setSecretReady), '#ffcd75'),
      this.makeBtn('JUMP TO BOSS', () => run(actions.jumpToBoss), '#41a6f6'),
      this.makeBtn('TRIGGER CRISIS', () => run(actions.triggerEvent), '#ef7d57'),
      this.makeBtn('TRIGGER LUNCH', () => run(actions.triggerLunch), '#73eff7'),
      this.makeBtn('TRIGGER MENTOR', () => run(actions.triggerMentor), '#73eff7'),
      ...(['energy', 'duck', 'pizza', 'stack', 'wifi'] as PickupKind[]).map((k) =>
        this.makeBtn(`SPAWN ${k.toUpperCase()}`, () => run(() => actions.spawnPickup(k)), '#ffcd75')),
      ...(['desk', 'coffee', 'teammate', 'whiteboard', 'terminal'] as StationId[]).map((s) =>
        this.makeBtn(`GAME: ${s.toUpperCase()}`, () => run(() => actions.triggerMinigame(s)), '#94b0c2')),
    );

    card.append(header, grid);
    this.overlay.append(card);
    document.querySelector('#app')?.append(this.overlay);

    this.keyHandler = (event) => {
      if (event.key === 'Escape' || event.key === 'F10') {
        event.preventDefault();
        event.stopPropagation();
        this.close();
      }
    };
    window.addEventListener('keydown', this.keyHandler, true);
  }

  private makeBtn(label: string, onClick: () => void, border: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.style.cssText = `font:9px "Press Start 2P",monospace;padding:10px;background:#25394b;color:#f4f4f4;border:2px solid ${border};cursor:pointer;line-height:1.4;`;
    btn.addEventListener('click', onClick);
    return btn;
  }

  private close(): void {
    this.destroy();
    this.onClose();
  }

  destroy(): void {
    window.removeEventListener('keydown', this.keyHandler, true);
    this.overlay.remove();
  }
}
