import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { PERKS_POOL, type PerkDef } from '../content/perks';
import { audio } from '../systems/audio';
import { wipeSceneTo } from '../systems/fx';
import { getActiveRun } from '../systems/runState';
import { makeButton, makePanel, openOverlay, pal, showToast } from '../ui/kit/uiKit';

interface PerkDraftData {
  nextScene?: string;
}

export class PerkDraftScene extends Phaser.Scene {
  private overlay?: HTMLDivElement;

  constructor() { super('PerkDraftScene'); }

  create(data: PerkDraftData = {}): void {
    configurePixelScene(this);
    this.cameras.main.setBackgroundColor('#121024');
    const run = getActiveRun();
    const c = pal();
    const nextScene = data.nextScene ?? 'BriefingScene';

    const ownedIds = new Set(run.activePerks.map((p) => p.id));
    const pool = PERKS_POOL.filter((p) => !ownedIds.has(p.id));
    const choices: PerkDef[] = run.rng.shuffle(pool).slice(0, 3);

    const ov = openOverlay(600);
    ov.style.background = 'transparent';
    this.overlay = ov;

    const panel = makePanel(20, c.gold);
    panel.style.width = 'min(860px, 95%)';

    const title = document.createElement('h2');
    title.textContent = 'PERK DRAFT — PICK 1 OF 3';
    title.style.cssText = `font-size:14px;color:${c.gold};margin:0 0 8px;text-align:center;`;
    const sub = document.createElement('div');
    sub.textContent = 'Active for this run only. Cursed perks trade risk for huge rewards!';
    sub.style.cssText = `font-size:8px;color:${c.silver};margin:0 0 14px;text-align:center;`;

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;';

    const rarityBorder = (r: PerkDef['rarity']): string =>
      r === 'cursed' ? c.crimson : r === 'epic' ? c.pink : r === 'rare' ? c.sky : c.silver;

    choices.forEach((perk) => {
      const card = makePanel(14, rarityBorder(perk.rarity));
      card.style.display = 'grid';
      card.style.gap = '8px';
      const rar = document.createElement('div');
      rar.textContent = perk.rarity.toUpperCase();
      rar.style.cssText = `font-size:8px;color:${rarityBorder(perk.rarity)};`;
      const name = document.createElement('div');
      name.textContent = perk.name;
      name.style.cssText = `font-size:11px;color:${c.gold};line-height:1.4;`;
      const eff = document.createElement('div');
      eff.textContent = `+ ${perk.effect}`;
      eff.style.cssText = `font-size:8px;color:${c.lime};line-height:1.5;`;
      card.append(rar, name, eff);
      if (perk.downside) {
        const down = document.createElement('div');
        down.textContent = `- ${perk.downside}`;
        down.style.cssText = `font-size:8px;color:${c.coral};line-height:1.5;`;
        card.append(down);
      }
      card.append(makeButton({
        label: 'PICK PERK',
        bg: c.navy,
        border: rarityBorder(perk.rarity),
        fontSize: 9,
        onClick: () => {
          run.activePerks.push(perk);
          if (perk.extraRewinds) run.rewindCharges += perk.extraRewinds;
          if (perk.startingCombo) run.combo = Math.max(run.combo, perk.startingCombo);
          audio.play('perfect');
          showToast('PERK EQUIPPED', perk.name, rarityBorder(perk.rarity));
          this.overlay?.remove();
          this.overlay = undefined;
          wipeSceneTo(this, nextScene);
        },
      }));
      grid.append(card);
    });

    panel.append(title, sub, grid);
    ov.append(panel);

    this.events.once('shutdown', () => {
      this.overlay?.remove();
      this.overlay = undefined;
    });
  }
}
