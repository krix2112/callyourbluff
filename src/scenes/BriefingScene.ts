import Phaser from 'phaser';
import { configurePixelScene, isDebugMode } from '../config/render';
import { PROBLEM_POOL } from '../content/problems';
import { fetchProblemStatement } from '../systems/aiClient';
import { audio } from '../systems/audio';
import { wipeSceneTo } from '../systems/fx';
import { formatClock } from '../systems/rng';
import { getActiveRun } from '../systems/runState';
import { getStarThresholds } from '../systems/Scoring';
import { makeButton, makePanel, openOverlay, pal } from '../ui/kit/uiKit';

export class BriefingScene extends Phaser.Scene {
  private overlay?: HTMLDivElement;

  constructor() { super('BriefingScene'); }

  create(): void {
    configurePixelScene(this);
    this.cameras.main.setBackgroundColor('#121626');
    const run = getActiveRun();
    const c = pal();
    const ov = openOverlay(500);
    ov.style.background = 'transparent';
    this.overlay = ov;

    const panel = makePanel(22, c.gold);
    panel.style.width = 'min(800px, 95%)';
    panel.style.maxHeight = '94%';
    panel.style.overflow = 'auto';

    const topRow = document.createElement('div');
    topRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;';
    const badge = document.createElement('div');
    badge.textContent = `BRIEFING — ${run.config.mode.toUpperCase()} (${formatClock(run.durationSec)})`;
    badge.style.cssText = `font-size:10px;color:${c.mint};`;
    const srcTag = document.createElement('span');
    srcTag.style.cssText = `font-size:8px;color:${c.silver};`;
    srcTag.textContent = isDebugMode() ? 'LOADING...' : '';
    topRow.append(badge, srcTag);

    const title = document.createElement('h1');
    title.textContent = run.problem.title.toUpperCase();
    title.style.cssText = `font-size:18px;color:${c.gold};margin:0 0 8px;line-height:1.35;`;

    const theme = document.createElement('div');
    theme.textContent = `THEME: ${run.problem.theme}`;
    theme.style.cssText = `font-size:9px;color:${c.sky};margin-bottom:10px;`;

    const pitch = document.createElement('p');
    pitch.textContent = run.problem.pitch;
    pitch.style.cssText = `font-size:11px;color:${c.paper};line-height:1.65;margin:0 0 14px;background:${c.slateDark};padding:12px;border:2px solid ${c.slate};`;

    const stars = getStarThresholds(run.targetPoints);
    const goalBox = document.createElement('div');
    goalBox.style.cssText = `font-size:9px;color:${c.lime};margin-bottom:12px;line-height:1.6;`;
    goalBox.textContent = `TARGET: Reach ${run.targetPoints} pts in ${formatClock(run.durationSec)}   |   1★ ${stars.one}  2★ ${stars.two}  3★ ${stars.three}`;

    const bonusBox = document.createElement('div');
    bonusBox.style.cssText = `font-size:8px;color:${c.paper};background:#1f2c3f;border:2px solid ${c.blue};padding:10px;margin-bottom:12px;line-height:1.7;`;
    const renderBonuses = (): void => {
      bonusBox.textContent = `BONUS OBJECTIVES:\n• ${run.problem.bonusObjectives[0]}\n• ${run.problem.bonusObjectives[1]}`;
      bonusBox.style.whiteSpace = 'pre-wrap';
    };
    renderBonuses();

    const rubric = document.createElement('div');
    rubric.style.cssText = `font-size:8px;color:${c.silver};margin-bottom:16px;line-height:1.6;`;
    rubric.textContent = 'JUDGING RUBRIC:  Does It Work 40  |  AI Craft 30  |  Scope & Speed 20  |  Demo Clarity 10';

    const goBtn = makeButton({
      label: 'ENTER THE HALL >>',
      bg: c.forest, fg: c.paper, border: c.lime, fontSize: 11, padding: '12px 18px',
      onClick: () => {
        audio.unlock();
        audio.play('confirm');
        this.overlay?.remove();
        this.overlay = undefined;
        wipeSceneTo(this, 'HallScene');
      },
    });

    panel.append(topRow, title, theme, pitch, goalBox, bonusBox, rubric, goBtn);
    ov.append(panel);

    void fetchProblemStatement(PROBLEM_POOL, run.rng, run.targetPoints, run.config.seed).then((ps) => {
      if (!this.scene.isActive() || !this.overlay) return;
      run.problem = ps;
      title.textContent = ps.title.toUpperCase();
      theme.textContent = `THEME: ${ps.theme}`;
      pitch.textContent = ps.pitch;
      renderBonuses();
      if (isDebugMode()) srcTag.textContent = ps.source === 'ai' ? '[AI]' : '[FALLBACK]';
    });

    this.events.once('shutdown', () => {
      this.overlay?.remove();
      this.overlay = undefined;
    });
  }
}
