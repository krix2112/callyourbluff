import { hexPalette } from '../../config/palette';
import { audio } from '../../systems/audio';

export const UI_FONT = '"Press Start 2P", monospace';

export function pal(): ReturnType<typeof hexPalette> {
  return hexPalette(audio.getSettings().colorblindPalette);
}

/** Bevelled pixel panel with dark outline and integer drop shadow. */
export function makePanel(padding = 16, borderColor?: string): HTMLDivElement {
  const c = pal();
  const el = document.createElement('div');
  el.style.cssText = [
    `box-sizing:border-box;padding:${padding}px;`,
    `background:${c.ink};color:${c.paper};`,
    `border:4px solid ${borderColor ?? c.silver};`,
    `outline:2px solid ${c.outline};`,
    `box-shadow:5px 5px 0 ${c.outline};`,
    `font-family:${UI_FONT};`,
    'overflow-wrap:anywhere;',
  ].join('');
  return el;
}

export interface ButtonOpts {
  label: string;
  onClick: () => void;
  bg?: string;
  fg?: string;
  border?: string;
  fontSize?: number;
  padding?: string;
  disabled?: boolean;
}

/** Crisp pixel button with hover/press/focus states and SFX click. */
export function makeButton(opts: ButtonOpts): HTMLButtonElement {
  const c = pal();
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = opts.label;
  btn.disabled = Boolean(opts.disabled);
  const bg = opts.bg ?? c.charcoal;
  const fg = opts.fg ?? c.paper;
  const border = opts.border ?? c.silver;
  btn.style.cssText = [
    `font-family:${UI_FONT};font-size:${opts.fontSize ?? 10}px;line-height:1.3;`,
    `padding:${opts.padding ?? '9px 12px'};`,
    `background:${bg};color:${fg};`,
    `border:3px solid ${border};outline:2px solid ${c.outline};`,
    `box-shadow:3px 3px 0 ${c.outline};`,
    `cursor:${btn.disabled ? 'not-allowed' : 'pointer'};`,
    `opacity:${btn.disabled ? '0.5' : '1'};`,
    'transition:transform 60ms;',
  ].join('');

  btn.addEventListener('mouseenter', () => {
    if (btn.disabled) return;
    btn.style.borderColor = c.gold;
    btn.style.transform = 'translateY(-1px)';
  });
  btn.addEventListener('mouseleave', () => {
    btn.style.borderColor = border;
    btn.style.transform = 'translateY(0)';
  });
  btn.addEventListener('mousedown', () => {
    if (btn.disabled) return;
    btn.style.transform = 'translateY(2px)';
  });
  btn.addEventListener('mouseup', () => {
    btn.style.transform = 'translateY(-1px)';
  });
  btn.addEventListener('focus', () => {
    btn.style.borderColor = c.mint;
  });
  btn.addEventListener('blur', () => {
    btn.style.borderColor = border;
  });
  btn.addEventListener('click', () => {
    if (btn.disabled) return;
    audio.unlock();
    audio.play('click');
    opts.onClick();
  });
  return btn;
}

export interface ProgressBarHandle {
  root: HTMLDivElement;
  setValue(ratio: number, color?: string): void;
}

export function makeProgressBar(initialRatio = 0, fillColor?: string, height = 10): ProgressBarHandle {
  const c = pal();
  const root = document.createElement('div');
  root.style.cssText = `box-sizing:border-box;width:100%;height:${height}px;background:${c.slateDark};border:2px solid ${c.silver};outline:1px solid ${c.outline};overflow:hidden;position:relative;`;
  const fill = document.createElement('div');
  fill.style.cssText = `height:100%;width:${Math.round(Math.max(0, Math.min(1, initialRatio)) * 100)}%;background:${fillColor ?? c.green};transition:width 140ms;`;
  root.append(fill);
  return {
    root,
    setValue(ratio: number, color?: string) {
      fill.style.width = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`;
      if (color) fill.style.background = color;
    },
  };
}

let toastHost: HTMLDivElement | undefined;

export function showToast(title: string, body: string, accentHex?: string, durationMs = 2800): void {
  const app = document.querySelector('#app') ?? document.body;
  if (!toastHost || !app.contains(toastHost)) {
    toastHost = document.createElement('div');
    toastHost.style.cssText = 'position:absolute;top:56px;right:16px;z-index:2200;display:flex;flex-direction:column;gap:8px;pointer-events:none;max-width:310px;';
    app.append(toastHost);
  }
  const c = pal();
  const accent = accentHex ?? c.lime;
  const card = document.createElement('div');
  card.style.cssText = `background:${c.ink}f0;border:3px solid ${accent};outline:2px solid ${c.outline};box-shadow:4px 4px 0 ${c.outline};padding:9px 12px;font-family:${UI_FONT};color:${c.paper};`;
  const t = document.createElement('div');
  t.textContent = title;
  t.style.cssText = `font-size:9px;color:${accent};margin-bottom:4px;`;
  const b = document.createElement('div');
  b.textContent = body;
  b.style.cssText = `font-size:8px;color:${c.paper};line-height:1.45;overflow-wrap:anywhere;`;
  card.append(t, b);
  toastHost.append(card);
  window.setTimeout(() => {
    card.style.opacity = '0';
    card.style.transition = 'opacity 220ms';
    window.setTimeout(() => card.remove(), 230);
  }, durationMs);
}

export function clearToasts(): void {
  toastHost?.remove();
  toastHost = undefined;
}

export function makePortraitFrame(imgSrc: string, label?: string, borderHex?: string, size = 56): HTMLDivElement {
  const c = pal();
  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;';
  const box = document.createElement('div');
  box.style.cssText = `width:${size}px;height:${size}px;border:3px solid ${borderHex ?? c.silver};outline:2px solid ${c.outline};background:${c.slateDark};display:grid;place-items:center;overflow:hidden;`;
  const img = document.createElement('img');
  img.src = imgSrc;
  img.alt = label ?? 'portrait';
  img.style.cssText = `width:${size}px;height:${size}px;image-rendering:pixelated;display:block;`;
  box.append(img);
  wrap.append(box);
  if (label) {
    const cap = document.createElement('span');
    cap.textContent = label;
    cap.style.cssText = `font-family:${UI_FONT};font-size:8px;color:${c.paper};text-align:center;`;
    wrap.append(cap);
  }
  return wrap;
}

export function makeTooltip(text: string, child: HTMLElement): HTMLSpanElement {
  child.title = text;
  const wrap = document.createElement('span');
  wrap.title = text;
  wrap.style.display = 'inline-block';
  wrap.append(child);
  return wrap;
}

export function makeTabs(tabs: Array<{ id: string; label: string }>, activeId: string, onSelect: (id: string) => void): HTMLDivElement {
  const c = pal();
  const bar = document.createElement('div');
  bar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;';
  tabs.forEach((tab) => {
    const active = tab.id === activeId;
    const btn = makeButton({
      label: tab.label,
      bg: active ? c.navy : c.charcoal,
      fg: active ? c.gold : c.silver,
      border: active ? c.gold : c.slate,
      fontSize: 8,
      padding: '6px 9px',
      onClick: () => onSelect(tab.id),
    });
    bar.append(btn);
  });
  return bar;
}

export function openOverlay(zIndex = 1200): HTMLDivElement {
  const ov = document.createElement('div');
  ov.style.cssText = `position:absolute;inset:0;z-index:${zIndex};display:grid;place-items:center;background:#0a0c16cc;font-family:${UI_FONT};padding:12px;box-sizing:border-box;`;
  (document.querySelector('#app') ?? document.body).append(ov);
  return ov;
}

export function openDialog(title: string, body: string, buttons: ButtonOpts[], borderHex?: string): HTMLDivElement {
  const c = pal();
  const ov = openOverlay(1600);
  const panel = makePanel(20, borderHex ?? c.gold);
  panel.style.width = 'min(640px, 94%)';
  const h = document.createElement('h2');
  h.textContent = title;
  h.style.cssText = `font-size:14px;color:${c.gold};margin:0 0 12px;line-height:1.4;`;
  const p = document.createElement('p');
  p.textContent = body;
  p.style.cssText = `font-size:10px;color:${c.paper};line-height:1.6;margin:0 0 16px;`;
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;';
  for (const b of buttons) row.append(makeButton(b));
  panel.append(h, p, row);
  ov.append(panel);
  return ov;
}
