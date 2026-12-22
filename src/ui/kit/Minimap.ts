import { hexPalette } from '../../config/palette';
import { audio } from '../../systems/audio';
import { makeButton, makePanel, openOverlay, UI_FONT } from './uiKit';

export interface MinimapRoom {
  name: string;
  x: number; // tile coords
  y: number;
  w: number;
  h: number;
  color: number;
}

export interface MinimapState {
  cols: number;
  rows: number;
  rooms: readonly MinimapRoom[];
  playerTile: { x: number; y: number };
  taskTiles: Array<{ x: number; y: number; label: string }>;
  judgeTiles: Array<{ x: number; y: number; name: string }>;
  chaosTile?: { x: number; y: number; label: string };
}

export class MinimapOverlay {
  private readonly overlay: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly keyHandler: (e: KeyboardEvent) => void;

  constructor(state: MinimapState, private readonly onClose: () => void) {
    const c = hexPalette(audio.getSettings().colorblindPalette);
    this.overlay = openOverlay(1400);
    const panel = makePanel(16, c.silver);
    panel.style.width = 'min(720px, 94%)';

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;';
    const title = document.createElement('h2');
    title.textContent = 'HALL MAP [M / TAB]';
    title.style.cssText = `font-size:12px;color:${c.gold};margin:0;`;
    header.append(title, makeButton({ label: 'CLOSE', fontSize: 8, padding: '5px 8px', onClick: () => this.close() }));

    this.canvas = document.createElement('canvas');
    this.canvas.width = state.cols * 9;
    this.canvas.height = state.rows * 9;
    this.canvas.style.cssText = 'width:100%;height:auto;image-rendering:pixelated;border:3px solid #566c86;background:#0f1019;display:block;';
    this.draw(state);

    const legend = document.createElement('div');
    legend.textContent = 'GREEN: YOU   GOLD !: TASK   PINK: JUDGE   RED: CHAOS';
    legend.style.cssText = `font-family:${UI_FONT};font-size:8px;color:${c.silver};margin-top:10px;line-height:1.5;`;

    panel.append(header, this.canvas, legend);
    this.overlay.append(panel);

    this.keyHandler = (e) => {
      if (e.key === 'Escape' || e.key === 'm' || e.key === 'M' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
    };
    window.addEventListener('keydown', this.keyHandler, true);
  }

  private draw(state: MinimapState): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const s = 9;
    ctx.fillStyle = '#0f1019';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Corridors wash
    ctx.fillStyle = '#262d42';
    ctx.fillRect(4 * s, 16 * s, 56 * s, 4 * s);
    ctx.fillRect(30 * s, 4 * s, 4 * s, 28 * s);

    for (const r of state.rooms) {
      ctx.fillStyle = `#${r.color.toString(16).padStart(6, '0')}`;
      ctx.fillRect(r.x * s, r.y * s, r.w * s, r.h * s);
      ctx.strokeStyle = '#94b0c2';
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x * s, r.y * s, r.w * s, r.h * s);

      ctx.fillStyle = '#f4f5f0';
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(r.name.toUpperCase(), (r.x + r.w / 2) * s, (r.y + 1.8) * s);
    }

    // Yellow task markers
    for (const t of state.taskTiles) {
      ctx.fillStyle = '#ffcd5a';
      ctx.fillRect(Math.round(t.x * s - 4), Math.round(t.y * s - 4), 8, 8);
      ctx.fillStyle = '#0f1019';
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('!', Math.round(t.x * s), Math.round(t.y * s + 3));
    }

    // Chaos alert
    if (state.chaosTile) {
      ctx.fillStyle = '#b8374b';
      ctx.fillRect(Math.round(state.chaosTile.x * s - 5), Math.round(state.chaosTile.y * s - 5), 10, 10);
    }

    // Judges
    for (const j of state.judgeTiles) {
      ctx.fillStyle = '#e67eb5';
      ctx.fillRect(Math.round(j.x * s - 4), Math.round(j.y * s - 4), 8, 8);
    }

    // Player pin
    ctx.fillStyle = '#a7f070';
    ctx.fillRect(Math.round(state.playerTile.x * s - 5), Math.round(state.playerTile.y * s - 5), 10, 10);
    ctx.strokeStyle = '#0f1019';
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.round(state.playerTile.x * s - 5), Math.round(state.playerTile.y * s - 5), 10, 10);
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
