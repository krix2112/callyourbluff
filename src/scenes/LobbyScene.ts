import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { ACCESSORY_OPTIONS, AVATAR_COLORS, CREW_ROLES, HAT_OPTIONS, SKIN_TONES } from '../content/roster';
import type { DifficultyId, GameModeId } from '../data/balance';
import { renderPortraitDataUrl } from '../systems/art';
import { audio } from '../systems/audio';
import { wipeSceneTo } from '../systems/fx';
import { getTodaySeed } from '../systems/rng';
import { createRun, defaultRunConfig } from '../systems/runState';
import { makeButton, makePanel, makePortraitFrame, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';

export class LobbyScene extends Phaser.Scene {
  private overlay?: HTMLDivElement;

  constructor() { super('LobbyScene'); }

  create(): void {
    configurePixelScene(this);
    this.cameras.main.setBackgroundColor('#121626');
    this.render();
    this.events.once('shutdown', () => {
      this.overlay?.remove();
      this.overlay = undefined;
    });
  }

  private render(): void {
    this.overlay?.remove();
    const c = pal();
    const cb = audio.getSettings().colorblindPalette;
    const ov = openOverlay(500);
    ov.style.background = 'transparent';
    this.overlay = ov;

    const panel = makePanel(18, c.mint);
    panel.style.width = 'min(880px, 95%)';
    panel.style.maxHeight = '94%';
    panel.style.overflow = 'auto';

    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;';
    const title = document.createElement('h2');
    title.textContent = `LOBBY — ${defaultRunConfig.playerName}`;
    title.style.cssText = `font-size:13px;color:${c.gold};margin:0;`;
    hdr.append(title, makeButton({ label: 'BACK', fontSize: 8, padding: '6px 9px', onClick: () => { this.overlay?.remove(); this.overlay = undefined; wipeSceneTo(this, 'NameScene'); } }));

    const layout = document.createElement('div');
    layout.style.cssText = 'display:grid;grid-template-columns:180px 1fr;gap:16px;align-items:start;';

    // Left: live avatar preview + cosmetics
    const left = document.createElement('div');
    left.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:10px;';
    const portrait = makePortraitFrame(renderPortraitDataUrl(defaultRunConfig.appearance, 96, cb), defaultRunConfig.playerName, c.gold, 96);
    left.append(portrait);

    const cycleRow = (label: string, value: string, onStep: (delta: number) => void): HTMLDivElement => {
      const r = document.createElement('div');
      r.style.cssText = `width:100%;display:flex;justify-content:space-between;align-items:center;font-family:${UI_FONT};font-size:8px;color:${c.paper};gap:4px;`;
      const prev = makeButton({ label: '<', fontSize: 8, padding: '4px 6px', onClick: () => { onStep(-1); this.render(); } });
      const mid = document.createElement('span');
      mid.textContent = `${label}:${value}`;
      mid.style.textAlign = 'center';
      const next = makeButton({ label: '>', fontSize: 8, padding: '4px 6px', onClick: () => { onStep(1); this.render(); } });
      r.append(prev, mid, next);
      return r;
    };

    const app = defaultRunConfig.appearance;
    left.append(
      cycleRow('CLR', AVATAR_COLORS[app.colorIndex]!.label.slice(0, 6), (d) => { app.colorIndex = (app.colorIndex + d + AVATAR_COLORS.length) % AVATAR_COLORS.length; }),
      cycleRow('SKN', `#${app.skinIndex + 1}`, (d) => { app.skinIndex = (app.skinIndex + d + SKIN_TONES.length) % SKIN_TONES.length; }),
      cycleRow('HAT', HAT_OPTIONS.find((h) => h.id === app.hat)?.label.slice(0, 6) ?? '', (d) => {
        const i = HAT_OPTIONS.findIndex((h) => h.id === app.hat);
        app.hat = HAT_OPTIONS[(i + d + HAT_OPTIONS.length) % HAT_OPTIONS.length]!.id;
      }),
      cycleRow('ACC', ACCESSORY_OPTIONS.find((a) => a.id === app.accessory)?.label.slice(0, 6) ?? '', (d) => {
        const i = ACCESSORY_OPTIONS.findIndex((a) => a.id === app.accessory);
        app.accessory = ACCESSORY_OPTIONS[(i + d + ACCESSORY_OPTIONS.length) % ACCESSORY_OPTIONS.length]!.id;
      }),
    );

    // Right: Roles + Mode + Difficulty + Daily Seed
    const right = document.createElement('div');
    right.style.cssText = 'display:grid;gap:12px;';

    const roleLbl = document.createElement('div');
    roleLbl.textContent = 'CHOOSE ROLE (+25% MATCHING DESKS)';
    roleLbl.style.cssText = `font-size:9px;color:${c.mint};`;
    const roleGrid = document.createElement('div');
    roleGrid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;';
    CREW_ROLES.forEach((role) => {
      const sel = defaultRunConfig.role === role.id;
      const btn = makeButton({
        label: `${role.label}\n${role.short}`,
        bg: sel ? c.navy : c.charcoal,
        fg: sel ? c.gold : c.paper,
        border: sel ? c.gold : c.slate,
        fontSize: 8,
        padding: '8px',
        onClick: () => { defaultRunConfig.role = role.id; this.render(); },
      });
      btn.title = role.desc;
      roleGrid.append(btn);
    });
    const roleDesc = document.createElement('div');
    roleDesc.textContent = CREW_ROLES.find((r) => r.id === defaultRunConfig.role)?.desc ?? '';
    roleDesc.style.cssText = `font-size:8px;color:${c.silver};`;

    const modeRow = document.createElement('div');
    modeRow.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;';
    const modeLbl = document.createElement('span');
    modeLbl.textContent = 'MODE:';
    modeLbl.style.cssText = `font-size:9px;color:${c.mint};`;
    modeRow.append(modeLbl);
    (['sprint', 'full'] as GameModeId[]).forEach((m) => {
      const sel = defaultRunConfig.mode === m;
      modeRow.append(makeButton({
        label: m === 'sprint' ? 'SPRINT (3m)' : 'FULL (8m)',
        bg: sel ? c.forest : c.charcoal,
        border: sel ? c.lime : c.slate,
        fontSize: 8,
        padding: '7px 10px',
        onClick: () => { defaultRunConfig.mode = m; this.render(); },
      }));
    });

    const diffRow = document.createElement('div');
    diffRow.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;';
    const diffLbl = document.createElement('span');
    diffLbl.textContent = 'DIFF:';
    diffLbl.style.cssText = `font-size:9px;color:${c.mint};`;
    diffRow.append(diffLbl);
    (['chill', 'standard', 'intense'] as DifficultyId[]).forEach((d) => {
      const sel = defaultRunConfig.difficulty === d;
      diffRow.append(makeButton({
        label: d.toUpperCase(),
        bg: sel ? c.plum : c.charcoal,
        border: sel ? c.gold : c.slate,
        fontSize: 8,
        padding: '7px 10px',
        onClick: () => { defaultRunConfig.difficulty = d; this.render(); },
      }));
    });

    const optRow = document.createElement('div');
    optRow.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-top:4px;';
    const dailyBtn = makeButton({
      label: defaultRunConfig.dailySeed ? `DAILY: ON (${getTodaySeed()})` : 'DAILY SEED: OFF',
      bg: defaultRunConfig.dailySeed ? c.forest : c.charcoal,
      border: defaultRunConfig.dailySeed ? c.lime : c.slate,
      fontSize: 8,
      padding: '7px 10px',
      onClick: () => { defaultRunConfig.dailySeed = !defaultRunConfig.dailySeed; this.render(); },
    });

    const mpFlag = import.meta.env.VITE_MULTIPLAYER === '1';
    const mpNote = document.createElement('span');
    mpNote.textContent = mpFlag ? 'ONLINE LOBBY: ENABLED (bots fill seats)' : 'SOLO + 3 AI CREWMATES';
    mpNote.style.cssText = `font-size:8px;color:${mpFlag ? c.lime : c.silver};`;

    const launchBtn = makeButton({
      label: 'START BRIEFING >>',
      bg: c.gold, fg: c.outline, border: c.paper, fontSize: 10, padding: '11px 16px',
      onClick: () => {
        audio.unlock();
        audio.play('confirm');
        createRun({ ...defaultRunConfig, appearance: { ...defaultRunConfig.appearance } });
        this.overlay?.remove();
        this.overlay = undefined;
        wipeSceneTo(this, 'BriefingScene');
      },
    });

    optRow.append(dailyBtn, mpNote, launchBtn);
    right.append(roleLbl, roleGrid, roleDesc, modeRow, diffRow, optRow);
    layout.append(left, right);
    panel.append(hdr, layout);
    ov.append(panel);
  }
}
