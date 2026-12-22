import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { CREW_ACHIEVEMENTS } from '../content/roster';
import { audio } from '../systems/audio';
import { ensureAvatarTextures, ensureWorldTextures } from '../systems/art';
import { syncCrtOverlay, wipeSceneTo } from '../systems/fx';
import { getTodaySeed } from '../systems/rng';
import { defaultRunConfig } from '../systems/runState';
import { loadAchievements, loadLeaderboard, loadRunHistory } from '../systems/save';
import { SettingsModal } from '../ui/kit/SettingsModal';
import { makeButton, makePanel, makeTabs, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';

export class TitleScene extends Phaser.Scene {
  private modal?: HTMLDivElement | SettingsModal;
  private leaving = false;

  constructor() { super('TitleScene'); }

  create(): void {
    configurePixelScene(this);
    syncCrtOverlay();
    this.leaving = false;
    this.cameras.main.setBackgroundColor('#121626');
    audio.setMusicMood('title');

    const cb = audio.getSettings().colorblindPalette;
    ensureWorldTextures(this, cb);

    // Original animated hackathon hall backdrop
    const bg = this.add.graphics();
    bg.fillStyle(0x1a1c2c).fillRect(0, 0, 320, 180);
    bg.fillStyle(0x262d42).fillRect(0, 108, 320, 72);
    for (let x = 0; x < 320; x += 16) bg.lineStyle(1, 0x364059, 0.55).lineBetween(x, 108, x, 180);
    for (let y = 108; y < 180; y += 16) bg.lineStyle(1, 0x364059, 0.55).lineBetween(0, y, 320, y);

    // 4 original dev silhouettes positioned clearly below PLAY button
    const previews = [
      { x: 42, c: 0, h: 'headphones' as const, a: 'glasses' as const },
      { x: 96, c: 1, h: 'cap' as const, a: 'badge' as const },
      { x: 224, c: 3, h: 'beanie' as const, a: 'scarf' as const },
      { x: 278, c: 5, h: 'visor' as const, a: 'mug' as const },
    ];
    previews.forEach((p, idx) => {
      const prefix = `cc-title-${idx}`;
      ensureAvatarTextures(this, prefix, { colorIndex: p.c, skinIndex: idx % 3, hat: p.h, accessory: p.a }, cb);
      const sp = this.add.sprite(p.x, 102, `${prefix}-down-0`).setScale(2).setDepth(3);
      this.tweens.add({ targets: sp, y: 99, duration: 580 + idx * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });

    // Crisp title logo
    this.add.text(161, 25, 'CODE CREW', { fontFamily: 'Press Start 2P', fontSize: '16px', color: '#0f1019' }).setOrigin(0.5).setDepth(4);
    this.add.text(160, 23, 'CODE CREW', { fontFamily: 'Press Start 2P', fontSize: '16px', color: '#ffcd5a' }).setOrigin(0.5).setDepth(5);
    this.add.text(160, 42, 'Build fast. Spot the slacker. Face the Judges.', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#73eff7' }).setOrigin(0.5).setScale(0.75).setDepth(5);

    const startBtn = this.add.text(160, 68, 'PLAY [SPACE]', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#0f1019', backgroundColor: '#ffcd5a', padding: { x: 8, y: 5 },
    }).setOrigin(0.5).setDepth(6).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: startBtn, alpha: 0.65, duration: 600, yoyo: true, repeat: -1 });
    startBtn.on('pointerdown', () => this.goPlay());

    // Featured new arcade platformer mode pill cleanly centered between the middle heroes
    const runBtn = this.add.text(160, 96, 'STACK RUN [B]', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#0f1019', backgroundColor: '#a7f070', padding: { x: 5, y: 3 },
    }).setOrigin(0.5).setScale(0.75).setDepth(6).setInteractive({ useHandCursor: true });
    runBtn.on('pointerdown', () => this.goStackRun());

    // Main Menu strip (CAMPAIGN, ENDLESS, SHOP, SCORES, BADGES, SET) scaled cleanly to prevent any overlap
    const items: Array<{ label: string; x: number; y: number; color: string; action: () => void }> = [
      { label: 'CAMPAIGN', x: 38, y: 140, color: '#ffcd5a', action: () => { this.leaving = true; wipeSceneTo(this, 'LevelSelectScene'); } },
      { label: 'ENDLESS', x: 96, y: 140, color: '#e67eb5', action: () => { this.leaving = true; wipeSceneTo(this, 'LevelSelectScene'); } },
      { label: 'SHOP', x: 148, y: 140, color: '#73eff7', action: () => { this.leaving = true; wipeSceneTo(this, 'ShopScene'); } },
      { label: 'SCORES', x: 196, y: 140, color: '#a7f070', action: () => this.openLeaderboard() },
      { label: 'BADGES', x: 248, y: 140, color: '#f29f3d', action: () => this.openAchievements() },
      { label: 'SET', x: 294, y: 140, color: '#94b0c2', action: () => this.openSettings() },
    ];
    items.forEach((it) => {
      const b = this.add.text(it.x, it.y, it.label, {
        fontFamily: 'Press Start 2P', fontSize: '8px', color: it.color, backgroundColor: '#1a1c2c', padding: { x: 4, y: 3 },
      }).setOrigin(0.5).setScale(0.75).setDepth(6).setInteractive({ useHandCursor: true });
      b.on('pointerdown', () => { audio.unlock(); audio.play('click'); it.action(); });
    });

    const dailyTxt = this.add.text(160, 120, this.dailyText(), {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: defaultRunConfig.dailySeed ? '#a7f070' : '#94b0c2', backgroundColor: '#1a1c2c', padding: { x: 4, y: 2 },
    }).setOrigin(0.5).setDepth(6).setInteractive({ useHandCursor: true });
    dailyTxt.on('pointerdown', () => {
      defaultRunConfig.dailySeed = !defaultRunConfig.dailySeed;
      dailyTxt.setText(this.dailyText()).setColor(defaultRunConfig.dailySeed ? '#a7f070' : '#94b0c2');
      audio.unlock(); audio.play('click');
    });

    const classic = this.add.text(160, 162, 'CLASSIC MODE (?classic=1)', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#94b0c2',
    }).setOrigin(0.5).setDepth(6).setInteractive({ useHandCursor: true });
    classic.on('pointerdown', () => { window.location.search = '?classic=1'; });

    const kb = this.input.keyboard;
    const onSpace = (): void => { if (!this.modal) this.goPlay(); };
    const onRun = (): void => { if (!this.modal) this.goStackRun(); };
    const onMute = (): void => { audio.unlock(); audio.toggleMute(); };
    kb?.on('keydown-SPACE', onSpace);
    kb?.on('keydown-ENTER', onSpace);
    kb?.on('keydown-B', onRun);
    kb?.on('keydown-M', onMute);
    this.events.once('shutdown', () => {
      kb?.off('keydown-SPACE', onSpace);
      kb?.off('keydown-ENTER', onSpace);
      kb?.off('keydown-B', onRun);
      kb?.off('keydown-M', onMute);
      this.closeModal();
    });
  }

  private goStackRun(): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.unlock();
    audio.play('confirm');
    wipeSceneTo(this, 'StackRunScene');
  }

  private dailyText(): string {
    return defaultRunConfig.dailySeed ? `DAILY SEED: ON (${getTodaySeed()})` : 'DAILY SEED: OFF';
  }

  private goPlay(): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.unlock();
    audio.play('confirm');
    wipeSceneTo(this, 'NameScene');
  }

  private closeModal(): void {
    if (!this.modal) return;
    if (this.modal instanceof SettingsModal) this.modal.destroy();
    else this.modal.remove();
    this.modal = undefined;
  }

  private openSettings(): void {
    this.closeModal();
    this.modal = new SettingsModal(() => { this.modal = undefined; });
  }

  private openLeaderboard(mode: 'sprint' | 'full' = 'sprint'): void {
    this.closeModal();
    const c = pal();
    const ov = openOverlay(1700);
    const panel = makePanel(18, c.lime);
    panel.style.width = 'min(740px, 94%)';
    panel.style.maxHeight = '92%';
    panel.style.overflow = 'auto';

    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;';
    const h = document.createElement('h2');
    h.textContent = 'LEADERBOARD (TOP 10)';
    h.style.cssText = `font-size:13px;color:${c.gold};margin:0;`;
    hdr.append(h, makeButton({ label: 'CLOSE', fontSize: 8, padding: '5px 8px', onClick: () => this.closeModal() }));

    const tabs = makeTabs([{ id: 'sprint', label: 'SPRINT (3m)' }, { id: 'full', label: 'FULL (8m)' }], mode, (id) => this.openLeaderboard(id as 'sprint' | 'full'));
    tabs.append(makeButton({ label: 'HISTORY', fontSize: 8, padding: '6px 9px', onClick: () => this.openHistory() }));
    const rows = loadLeaderboard(mode);
    const list = document.createElement('div');
    list.style.cssText = `display:grid;gap:6px;font-family:${UI_FONT};font-size:9px;`;
    if (rows.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'No runs saved for this mode yet.';
      empty.style.color = c.silver;
      list.append(empty);
    } else {
      rows.forEach((r, i) => {
        const line = document.createElement('div');
        line.style.cssText = `display:grid;grid-template-columns:30px 1fr 80px 60px 60px;gap:8px;padding:6px;background:${i === 0 ? '#25394b' : c.slateDark};color:${i === 0 ? c.lime : c.paper};`;
        line.textContent = '';
        const cells = [`#${i + 1}`, r.name, `${r.points}p`, `${r.stars}★`, `${r.rank}`];
        cells.forEach((t) => { const s = document.createElement('span'); s.textContent = t; line.append(s); });
        list.append(line);
      });
    }
    panel.append(hdr, tabs, list);
    ov.append(panel);
    this.modal = ov;
  }

  private openAchievements(): void {
    this.closeModal();
    const c = pal();
    const unlocked = loadAchievements();
    const ov = openOverlay(1700);
    const panel = makePanel(18, c.gold);
    panel.style.width = 'min(820px, 95%)';
    panel.style.maxHeight = '92%';
    panel.style.overflow = 'auto';
    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;';
    const h = document.createElement('h2');
    h.textContent = `ACHIEVEMENTS (${unlocked.size}/${CREW_ACHIEVEMENTS.length})`;
    h.style.cssText = `font-size:12px;color:${c.gold};margin:0;`;
    hdr.append(h, makeButton({ label: 'CLOSE', fontSize: 8, padding: '5px 8px', onClick: () => this.closeModal() }));
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;';
    for (const a of CREW_ACHIEVEMENTS) {
      const ok = unlocked.has(a.id);
      const card = document.createElement('div');
      card.style.cssText = `padding:9px;border:2px solid ${ok ? c.lime : c.slate};background:${ok ? '#203b31' : c.slateDark};`;
      const t = document.createElement('div');
      t.textContent = `[${a.icon}] ${a.title}`;
      t.style.cssText = `font-size:9px;color:${ok ? c.gold : c.silver};margin-bottom:5px;`;
      const d = document.createElement('div');
      d.textContent = a.desc;
      d.style.cssText = `font-size:8px;color:${ok ? c.paper : c.slate};line-height:1.4;`;
      card.append(t, d);
      grid.append(card);
    }
    panel.append(hdr, grid);
    ov.append(panel);
    this.modal = ov;
  }

  private openHistory(): void {
    this.closeModal();
    const c = pal();
    const hist = loadRunHistory();
    const ov = openOverlay(1700);
    const panel = makePanel(18, c.sky);
    panel.style.width = 'min(760px, 94%)';
    panel.style.maxHeight = '92%';
    panel.style.overflow = 'auto';
    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;';
    const h = document.createElement('h2');
    h.textContent = 'RECENT RUN HISTORY';
    h.style.cssText = `font-size:12px;color:${c.gold};margin:0;`;
    hdr.append(h, makeButton({ label: 'CLOSE', fontSize: 8, padding: '5px 8px', onClick: () => this.closeModal() }));
    const list = document.createElement('div');
    list.style.cssText = `display:grid;gap:7px;font-family:${UI_FONT};font-size:8px;`;
    if (hist.length === 0) {
      const e = document.createElement('div');
      e.textContent = 'No completed runs recorded yet.';
      e.style.color = c.silver;
      list.append(e);
    } else {
      hist.forEach((r) => {
        const row = document.createElement('div');
        row.style.cssText = `padding:8px;background:${c.slateDark};border:2px solid ${c.slate};color:${c.paper};line-height:1.5;`;
        row.textContent = `${r.date} | ${r.mode.toUpperCase()} | ${r.problemTitle} | ${r.points}p ${r.stars}★ (${r.rank}) | Mistakes: ${r.mistakesCount}`;
        list.append(row);
      });
    }
    panel.append(hdr, list);
    ov.append(panel);
    this.modal = ov;
  }
}
