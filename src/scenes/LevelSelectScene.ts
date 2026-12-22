import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { CAMPAIGN_LEVELS, CAMPAIGN_WORLDS, DIFFICULTY_TIERS, getScaledLevelGoal, getWeeklyBossSeed, type DifficultyTierId, type LevelDef } from '../content/levels';
import { audio } from '../systems/audio';
import { wipeSceneTo } from '../systems/fx';
import { formatClock, getTodaySeed } from '../systems/rng';
import { createRun, defaultRunConfig } from '../systems/runState';
import { loadCampaign, resetAllProgress } from '../systems/save';
import { makeButton, makePanel, openDialog, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';

export class LevelSelectScene extends Phaser.Scene {
  private overlay?: HTMLDivElement;
  private selectedTier: DifficultyTierId = 'intern';
  private selectedWorld = 1;

  constructor() { super('LevelSelectScene'); }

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

    const panel = makePanel(16, c.gold);
    panel.style.width = 'min(920px, 96%)';
    panel.style.maxHeight = '95%';
    panel.style.overflow = 'auto';

    // Top header: title, coins, player LVL, back
    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;';
    const title = document.createElement('h2');
    title.textContent = 'CAMPAIGN WORLD MAP';
    title.style.cssText = `font-size:13px;color:${c.gold};margin:0;`;
    const meta = document.createElement('div');
    meta.textContent = `LVL ${prog.playerLevel}/30  |  ${prog.totalXp} XP  |  ${prog.coins}c`;
    meta.style.cssText = `font-size:9px;color:${c.lime};`;
    const hdrBtns = document.createElement('div');
    hdrBtns.style.cssText = 'display:flex;gap:6px;';
    hdrBtns.append(
      makeButton({ label: 'STACK RUN', bg: c.forest, border: c.lime, fontSize: 8, padding: '6px 9px', onClick: () => { this.overlay?.remove(); this.overlay = undefined; wipeSceneTo(this, 'StackRunScene'); } }),
      makeButton({ label: 'SHOP', bg: c.navy, border: c.gold, fontSize: 8, padding: '6px 9px', onClick: () => { this.overlay?.remove(); this.overlay = undefined; wipeSceneTo(this, 'ShopScene'); } }),
      makeButton({ label: 'BACK', fontSize: 8, padding: '6px 9px', onClick: () => { this.overlay?.remove(); this.overlay = undefined; wipeSceneTo(this, 'TitleScene'); } }),
    );
    hdr.append(title, meta, hdrBtns);

    // Difficulty tier dial
    const dialRow = document.createElement('div');
    dialRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px;';
    const dLbl = document.createElement('span');
    dLbl.textContent = 'TIER:';
    dLbl.style.cssText = `font-size:8px;color:${c.mint};`;
    dialRow.append(dLbl);
    DIFFICULTY_TIERS.forEach((tier) => {
      const active = this.selectedTier === tier.id;
      dialRow.append(makeButton({
        label: tier.label,
        bg: active ? c.plum : c.charcoal,
        fg: active ? c.gold : c.paper,
        border: active ? c.gold : c.slate,
        fontSize: 8,
        padding: '5px 8px',
        onClick: () => { this.selectedTier = tier.id; this.render(); },
      }));
    });
    const tierDesc = document.createElement('div');
    tierDesc.textContent = DIFFICULTY_TIERS.find((t) => t.id === this.selectedTier)?.desc ?? '';
    tierDesc.style.cssText = `font-size:8px;color:${c.silver};margin-bottom:10px;`;

    // World tabs
    const wTabs = document.createElement('div');
    wTabs.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;';
    CAMPAIGN_WORLDS.forEach((w) => {
      const active = w.index === this.selectedWorld;
      wTabs.append(makeButton({
        label: `W${w.index} ${w.name.split(' ')[0]!.toUpperCase()}`,
        bg: active ? c.navy : c.slateDark,
        fg: active ? w.accentHex : c.silver,
        border: active ? w.accentHex : c.slate,
        fontSize: 8,
        padding: '6px 9px',
        onClick: () => { this.selectedWorld = w.index; this.render(); },
      }));
    });

    const world = CAMPAIGN_WORLDS.find((w) => w.index === this.selectedWorld)!;
    const banner = document.createElement('div');
    banner.style.cssText = `padding:9px 12px;background:${c.slateDark};border-left:5px solid ${world.accentHex};margin-bottom:10px;font-size:8px;line-height:1.5;color:${c.paper};`;
    banner.textContent = `WORLD ${world.index}: ${world.name.toUpperCase()} — ${world.tagline}  |  Signature: ${world.mechanic}`;

    // Connected pixel level nodes map
    const mapRow = document.createElement('div');
    mapRow.style.cssText = `display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;padding:12px;background:${c.outline};border:3px solid ${world.accentHex};margin-bottom:12px;position:relative;`;

    const worldLevels = CAMPAIGN_LEVELS.filter((l) => l.worldIndex === world.index);
    worldLevels.forEach((lvl) => {
      const unlocked = prog.unlockedLevels.includes(lvl.id) || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1');
      const stars = prog.levelStars[lvl.id] ?? 0;
      const best = prog.levelBestScores[lvl.id];
      const card = document.createElement('div');
      card.style.cssText = [
        `padding:10px;border:3px solid ${!unlocked ? c.charcoal : lvl.isBoss ? c.gold : world.accentHex};`,
        `background:${!unlocked ? '#121521' : lvl.isBoss ? '#312313' : c.slateDark};`,
        `cursor:${unlocked ? 'pointer' : 'not-allowed'};opacity:${unlocked ? '1' : '0.55'};`,
        'display:grid;gap:5px;text-align:center;',
      ].join('');
      const badge = document.createElement('div');
      badge.textContent = `${lvl.isBoss ? 'BOSS ' : ''}${lvl.id}`;
      badge.style.cssText = `font-size:9px;color:${lvl.isBoss ? c.gold : c.mint};`;
      const name = document.createElement('div');
      name.textContent = lvl.name;
      name.style.cssText = `font-size:8px;color:${c.paper};line-height:1.35;`;
      const st = document.createElement('div');
      st.textContent = unlocked ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : 'LOCKED';
      st.style.cssText = `font-size:10px;color:${unlocked ? c.gold : c.slate};`;
      const sc = document.createElement('div');
      sc.textContent = best !== undefined ? `BEST ${best}p` : `GOAL ${getScaledLevelGoal(lvl, this.selectedTier).target}p`;
      sc.style.cssText = `font-size:8px;color:${c.silver};`;
      card.append(badge, name, st, sc);
      if (unlocked) {
        card.addEventListener('click', () => { audio.play('click'); this.openLevelIntro(lvl); });
      }
      mapRow.append(card);
    });

    // Special modes footer
    const foot = document.createElement('div');
    foot.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center;';
    const modes = document.createElement('div');
    modes.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
    modes.append(
      makeButton({ label: 'SPRINT', fontSize: 8, onClick: () => this.launchSpecial('sprint') }),
      makeButton({ label: 'FULL', fontSize: 8, onClick: () => this.launchSpecial('full') }),
      makeButton({ label: 'ENDLESS', bg: c.plum, border: c.pink, fontSize: 8, onClick: () => this.launchSpecial('endless') }),
      makeButton({ label: `DAILY (${getTodaySeed()})`, bg: c.forest, border: c.lime, fontSize: 8, onClick: () => this.launchSpecial('daily') }),
      makeButton({ label: 'WEEKLY BOSS', bg: c.crimson, border: c.gold, fontSize: 8, onClick: () => this.launchSpecial('weekly') }),
    );
    const resetBtn = makeButton({
      label: 'RESET', bg: '#3c1f29', border: c.crimson, fontSize: 8,
      onClick: () => {
        const dlg = openDialog('RESET PROGRESS?', 'Erase all stars, coins, XP, perks, and unlocked levels?', [
          { label: 'CANCEL', onClick: () => dlg.remove() },
          { label: 'ERASE ALL', bg: c.crimson, border: c.gold, onClick: () => { resetAllProgress(); dlg.remove(); this.render(); } },
        ], c.crimson);
      },
    });
    foot.append(modes, resetBtn);

    panel.append(hdr, dialRow, tierDesc, wTabs, banner, mapRow, foot);
    ov.append(panel);
  }

  private openLevelIntro(lvl: LevelDef): void {
    const c = pal();
    const scaled = getScaledLevelGoal(lvl, this.selectedTier);
    const dlg = openDialog(
      `${lvl.isBoss ? 'BOSS: ' : ''}${lvl.id} — ${lvl.name.toUpperCase()}`,
      `Goal: ${scaled.target} pts in ${formatClock(scaled.timeSec)} (${this.selectedTier.toUpperCase()})\n`
      + `New: ${lvl.newMechanic}\nRule: ${lvl.specialRule}\n`
      + `Reward: +${lvl.reward.coins}c  +${lvl.reward.xp} XP${lvl.reward.unlockLabel ? `  |  Unlocks ${lvl.reward.unlockLabel}` : ''}`,
      [
        { label: 'CANCEL', onClick: () => dlg.remove() },
        {
          label: 'PERK DRAFT >>', bg: c.forest, border: c.lime,
          onClick: () => {
            dlg.remove();
            audio.play('confirm');
            const run = createRun({
              ...defaultRunConfig,
              appearance: { ...defaultRunConfig.appearance },
              mode: lvl.timeLimitSec >= 220 ? 'full' : 'sprint',
              seed: `lvl-${lvl.id}-${Date.now()}`,
            });
            run.levelId = lvl.id;
            run.difficultyTier = this.selectedTier;
            run.targetPoints = scaled.target;
            run.durationSec = scaled.timeSec;
            this.overlay?.remove();
            this.overlay = undefined;
            wipeSceneTo(this, 'PerkDraftScene', { nextScene: 'BriefingScene', levelId: lvl.id });
          },
        },
      ],
      lvl.isBoss ? c.gold : c.mint,
    );
    const p = dlg.querySelector('p');
    if (p) {
      p.style.whiteSpace = 'pre-wrap';
      p.style.fontFamily = UI_FONT;
    }
  }

  private launchSpecial(kind: 'sprint' | 'full' | 'endless' | 'daily' | 'weekly'): void {
    audio.play('confirm');
    const daily = kind === 'daily';
    const seed = kind === 'weekly' ? getWeeklyBossSeed() : daily ? getTodaySeed() : `${kind}-${Date.now()}`;
    const run = createRun({
      ...defaultRunConfig,
      appearance: { ...defaultRunConfig.appearance },
      mode: kind === 'full' ? 'full' : 'sprint',
      dailySeed: daily,
      seed,
    });
    if (kind === 'endless') {
      run.specialMode = 'endless';
      run.durationSec = 9999;
      run.targetPoints = 2000;
    } else if (kind === 'weekly') {
      run.specialMode = 'weekly';
      run.levelId = '5-B';
      run.difficultyTier = 'cto';
      run.durationSec = 240;
      run.targetPoints = 1950;
    } else {
      run.difficultyTier = this.selectedTier;
    }
    this.overlay?.remove();
    this.overlay = undefined;
    wipeSceneTo(this, 'BriefingScene');
  }
}
