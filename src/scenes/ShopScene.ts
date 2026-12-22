import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { COSMETICS, GEAR_ITEMS, SHOP_UPGRADES } from '../content/perks';
import { audio } from '../systems/audio';
import { wipeSceneTo } from '../systems/fx';
import { loadCampaign, saveCampaign } from '../systems/save';
import { makeButton, makePanel, makeTabs, openOverlay, pal, showToast } from '../ui/kit/uiKit';

export class ShopScene extends Phaser.Scene {
  private overlay?: HTMLDivElement;
  private tab: 'upgrades' | 'gear' | 'cosmetics' = 'upgrades';

  constructor() { super('ShopScene'); }

  create(): void {
    configurePixelScene(this);
    this.cameras.main.setBackgroundColor('#0f1324');
    this.render();
    this.events.once('shutdown', () => {
      this.overlay?.remove();
      this.overlay = undefined;
    });
  }

  private render(): void {
    this.overlay?.remove();
    const c = pal();
    const prog = loadCampaign();
    const ov = openOverlay(500);
    ov.style.background = 'transparent';
    this.overlay = ov;

    const panel = makePanel(18, c.gold);
    panel.style.width = 'min(880px, 95%)';
    panel.style.maxHeight = '94%';
    panel.style.overflow = 'auto';

    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;';
    const title = document.createElement('h2');
    title.textContent = 'CREW SHOP & LOADOUT';
    title.style.cssText = `font-size:13px;color:${c.gold};margin:0;`;
    const balance = document.createElement('div');
    balance.textContent = `${prog.coins}c  |  LVL ${prog.playerLevel}/30`;
    balance.style.cssText = `font-size:10px;color:${c.lime};`;
    hdr.append(title, balance, makeButton({ label: 'BACK', fontSize: 8, padding: '6px 9px', onClick: () => { this.overlay?.remove(); this.overlay = undefined; wipeSceneTo(this, 'TitleScene'); } }));

    const tabs = makeTabs(
      [{ id: 'upgrades', label: 'UPGRADES' }, { id: 'gear', label: 'GEAR LOADOUT' }, { id: 'cosmetics', label: 'COSMETICS' }],
      this.tab,
      (id) => { this.tab = id as typeof this.tab; this.render(); },
    );

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px;';

    if (this.tab === 'upgrades') {
      SHOP_UPGRADES.forEach((u) => {
        const lvl = prog.ownedUpgrades[u.id] ?? 0;
        const cost = u.baseCost * (lvl + 1);
        const maxed = lvl >= u.maxLevel;
        const card = makePanel(12, maxed ? c.lime : c.silver);
        card.style.display = 'grid';
        card.style.gap = '6px';
        card.innerHTML = '';
        const t = document.createElement('div');
        t.textContent = `${u.name} (${lvl}/${u.maxLevel})`;
        t.style.cssText = `font-size:9px;color:${c.gold};`;
        const d = document.createElement('div');
        d.textContent = u.desc;
        d.style.cssText = `font-size:8px;color:${c.paper};line-height:1.4;`;
        const btn = makeButton({
          label: maxed ? 'MAXED' : `BUY ${cost}c`,
          disabled: maxed || prog.coins < cost,
          bg: maxed ? c.forest : c.navy,
          border: maxed ? c.lime : c.gold,
          fontSize: 8,
          onClick: () => {
            if (prog.coins < cost || maxed) return;
            prog.coins -= cost;
            prog.ownedUpgrades[u.id] = lvl + 1;
            saveCampaign(prog);
            audio.play('perfect');
            showToast('UPGRADED!', `${u.name} -> LVL ${lvl + 1}`, c.lime);
            this.render();
          },
        });
        card.append(t, d, btn);
        grid.append(card);
      });
    } else if (this.tab === 'gear') {
      GEAR_ITEMS.forEach((g) => {
        const owned = prog.ownedCosmetics.includes(g.id);
        const equipped = prog.equippedGear[g.slot] === g.id;
        const card = makePanel(12, equipped ? c.lime : owned ? c.sky : c.silver);
        card.style.display = 'grid';
        card.style.gap = '6px';
        const t = document.createElement('div');
        t.textContent = `[${g.slot.toUpperCase()}] ${g.name}`;
        t.style.cssText = `font-size:9px;color:${c.gold};`;
        const d = document.createElement('div');
        d.textContent = g.bonus;
        d.style.cssText = `font-size:8px;color:${c.mint};`;
        const btn = makeButton({
          label: equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `BUY ${g.cost}c`,
          disabled: !owned && prog.coins < g.cost,
          bg: equipped ? c.forest : owned ? c.navy : c.charcoal,
          border: equipped ? c.lime : c.gold,
          fontSize: 8,
          onClick: () => {
            if (!owned) {
              if (prog.coins < g.cost) return;
              prog.coins -= g.cost;
              prog.ownedCosmetics.push(g.id);
              audio.play('perfect');
            }
            prog.equippedGear[g.slot] = g.id;
            saveCampaign(prog);
            this.render();
          },
        });
        card.append(t, d, btn);
        grid.append(card);
      });
    } else {
      COSMETICS.forEach((item) => {
        const owned = prog.ownedCosmetics.includes(item.id);
        const card = makePanel(12, owned ? c.lime : c.silver);
        card.style.display = 'grid';
        card.style.gap = '6px';
        const t = document.createElement('div');
        t.textContent = `[${item.kind.toUpperCase()}] ${item.name}`;
        t.style.cssText = `font-size:9px;color:${c.gold};`;
        const btn = makeButton({
          label: owned ? 'OWNED' : `BUY ${item.cost}c`,
          disabled: owned || prog.coins < item.cost,
          bg: owned ? c.forest : c.navy,
          border: owned ? c.lime : c.gold,
          fontSize: 8,
          onClick: () => {
            if (owned || prog.coins < item.cost) return;
            prog.coins -= item.cost;
            prog.ownedCosmetics.push(item.id);
            saveCampaign(prog);
            audio.play('perfect');
            this.render();
          },
        });
        card.append(t, btn);
        grid.append(card);
      });
    }

    panel.append(hdr, tabs, grid);
    ov.append(panel);
  }
}
