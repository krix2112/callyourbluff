import { audio } from '../../systems/audio';
import { syncCrtOverlay } from '../../systems/fx';
import { makeButton, makePanel, openOverlay, pal, UI_FONT } from './uiKit';

export class SettingsModal {
  private readonly overlay: HTMLDivElement;
  private readonly keyHandler: (e: KeyboardEvent) => void;

  constructor(private readonly onClose: () => void, private readonly onChange?: () => void) {
    const c = pal();
    this.overlay = openOverlay(1900);
    const panel = makePanel(20, c.mint);
    panel.style.width = 'min(520px, 94%)';

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:12px;';
    const title = document.createElement('h2');
    title.textContent = 'SETTINGS';
    title.style.cssText = `font-size:14px;color:${c.gold};margin:0;`;
    header.append(title, makeButton({ label: 'CLOSE', fontSize: 8, padding: '6px 9px', onClick: () => this.close() }));

    const list = document.createElement('div');
    list.style.cssText = 'display:grid;gap:10px;';

    const s = audio.getSettings();

    // Volume slider
    const volRow = document.createElement('label');
    volRow.style.cssText = `display:flex;justify-content:space-between;align-items:center;gap:12px;font-family:${UI_FONT};font-size:9px;color:${c.paper};`;
    volRow.textContent = `VOLUME (${Math.round(s.volume * 100)}%)`;
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(Math.round(s.volume * 100));
    slider.addEventListener('input', () => {
      const val = Number(slider.value) / 100;
      audio.updateSettings({ volume: val });
      volRow.childNodes[0]!.textContent = `VOLUME (${Math.round(val * 100)}%)`;
      this.onChange?.();
    });
    volRow.append(slider);
    list.append(volRow);

    const makeToggle = (label: string, get: () => boolean, set: (v: boolean) => void): HTMLDivElement => {
      const row = document.createElement('div');
      row.style.cssText = `display:flex;justify-content:space-between;align-items:center;gap:12px;font-family:${UI_FONT};font-size:9px;color:${c.paper};`;
      const txt = document.createElement('span');
      txt.textContent = label;
      const btn = makeButton({
        label: get() ? 'ON' : 'OFF',
        fontSize: 8,
        padding: '6px 10px',
        bg: get() ? c.forest : c.charcoal,
        border: get() ? c.lime : c.slate,
        onClick: () => {
          const next = !get();
          set(next);
          btn.textContent = next ? 'ON' : 'OFF';
          btn.style.background = next ? c.forest : c.charcoal;
          btn.style.borderColor = next ? c.lime : c.slate;
          syncCrtOverlay();
          this.onChange?.();
        },
      });
      row.append(txt, btn);
      return row;
    };

    list.append(
      makeToggle('MUTED', () => audio.getSettings().muted, (v) => audio.updateSettings({ muted: v })),
      makeToggle('MUSIC', () => audio.getSettings().musicEnabled, (v) => audio.updateSettings({ musicEnabled: v })),
      makeToggle('CRT SCANLINES', () => audio.getSettings().crtScanlines, (v) => audio.updateSettings({ crtScanlines: v })),
      makeToggle('VISION RADIUS (V)', () => audio.getSettings().visionRadius, (v) => audio.updateSettings({ visionRadius: v })),
      makeToggle('REDUCED MOTION', () => audio.getSettings().reducedMotion, (v) => audio.updateSettings({ reducedMotion: v })),
      makeToggle('COLORBLIND PALETTE', () => audio.getSettings().colorblindPalette, (v) => audio.updateSettings({ colorblindPalette: v })),
    );

    // UI text scale accessibility toggle
    const scaleRow = document.createElement('div');
    scaleRow.style.cssText = `display:flex;justify-content:space-between;align-items:center;gap:10px;font-family:${UI_FONT};font-size:9px;color:${c.paper};`;
    const sLbl = document.createElement('span');
    sLbl.textContent = 'UI TEXT SCALE';
    const sBtns = document.createElement('div');
    sBtns.style.cssText = 'display:flex;gap:4px;';
    [0.9, 1, 1.15].forEach((sc) => {
      sBtns.append(makeButton({
        label: `${Math.round(sc * 100)}%`, fontSize: 8, padding: '4px 6px',
        bg: Math.abs(audio.getSettings().uiScale - sc) < 0.02 ? c.navy : c.charcoal,
        onClick: () => {
          audio.updateSettings({ uiScale: sc });
          const app = document.querySelector<HTMLElement>('#app');
          if (app) app.style.fontSize = `${Math.round(16 * sc)}px`;
          this.onChange?.();
        },
      }));
    });
    scaleRow.append(sLbl, sBtns);
    list.append(scaleRow);

    const kbHint = document.createElement('div');
    const kb = audio.getSettings().keybinds;
    kbHint.textContent = `KEYS: USE=${kb.interact}  STANDUP=${kb.standup}  ASSIST=${kb.assist}  REWIND=${kb.rewind}  MAP=${kb.map}  NOTES=${kb.notes}  LAB=X`;
    kbHint.style.cssText = `font-family:${UI_FONT};font-size:8px;color:${c.silver};line-height:1.5;margin-top:6px;`;
    list.append(kbHint);

    panel.append(header, list);
    this.overlay.append(panel);

    this.keyHandler = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
    };
    window.addEventListener('keydown', this.keyHandler, true);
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
