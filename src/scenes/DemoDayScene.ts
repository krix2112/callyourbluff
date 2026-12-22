import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { JUDGES } from '../content/roster';
import { fetchJudgeVerdict } from '../systems/aiClient';
import { renderJudgePortraitDataUrl } from '../systems/art';
import { audio } from '../systems/audio';
import { hypeToEmoji } from '../systems/CampaignSystems';
import { wipeSceneTo } from '../systems/fx';
import { finalizeRunScore, getActiveRun } from '../systems/runState';
import { unlockAchievement } from '../systems/save';
import { makeButton, makePanel, makePortraitFrame, makeProgressBar, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';

export class DemoDayScene extends Phaser.Scene {
  private overlay?: HTMLDivElement;

  constructor() { super('DemoDayScene'); }

  create(): void {
    configurePixelScene(this);
    this.cameras.main.setBackgroundColor('#121426');
    audio.setMusicMood('demo');

    const run = getActiveRun();
    const { rubric, stars, rank } = finalizeRunScore(run);
    const c = pal();
    const cb = audio.getSettings().colorblindPalette;

    if (rank.secret) {
      audio.play('secret');
      unlockAchievement('secret-prod');
    } else if (stars >= 2) {
      audio.play('win');
    } else {
      audio.play('lose');
    }

    const ov = openOverlay(600);
    ov.style.background = 'transparent';
    this.overlay = ov;

    const panel = makePanel(20, rank.secret ? c.gold : c.mint);
    panel.style.position = 'relative';
    panel.style.zIndex = '1';
    panel.style.width = 'min(840px, 95%)';
    panel.style.maxHeight = '94%';
    panel.style.overflow = 'auto';

    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap;';
    const title = document.createElement('h1');
    title.textContent = rank.secret ? 'DEMO DAY — SECRET S+ ENDING!' : 'DEMO DAY SCORECARD';
    title.style.cssText = `font-size:15px;color:${rank.secret ? c.gold : c.paper};margin:0;`;
    const starTxt = document.createElement('div');
    starTxt.textContent = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}  ${rank.rank} (${rank.title})`;
    starTxt.style.cssText = `font-size:11px;color:${c.gold};`;
    hdr.append(title, starTxt);

    const bars = document.createElement('div');
    bars.style.cssText = 'display:grid;gap:8px;margin-bottom:14px;';
    const addMetric = (label: string, val: number, max: number, color: string): void => {
      const wrap = document.createElement('div');
      const txt = document.createElement('div');
      txt.textContent = `${label}: ${val} / ${max}`;
      txt.style.cssText = `font-size:9px;color:${c.paper};margin-bottom:3px;`;
      const pb = makeProgressBar(val / max, color, 10);
      wrap.append(txt, pb.root);
      bars.append(wrap);
    };
    addMetric('DOES IT WORK', rubric.doesItWork, 40, c.lime);
    addMetric('AI CRAFT', rubric.aiCraft, 30, c.sky);
    addMetric('SCOPE & SPEED', rubric.scopeSpeed, 20, c.gold);
    addMetric('DEMO CLARITY', rubric.demoClarity, 10, c.pink);

    const total = document.createElement('div');
    const crowdEmoji = hypeToEmoji(run.hype);
    total.textContent = `TOTAL RUBRIC: ${rubric.total} / 100   |   PTS: ${run.points}/${run.targetPoints}   |   HYPE ${Math.round(run.hype)}% ${crowdEmoji}`;
    total.style.cssText = `font-size:9px;color:${c.lime};margin-bottom:14px;`;

    // Audience Hype emoji rain framed in the outer margins behind the panel
    if (run.hype >= 50 && !audio.getSettings().reducedMotion) {
      const rain = document.createElement('div');
      rain.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:0;';
      for (let i = 0; i < 10; i++) {
        const em = document.createElement('span');
        em.textContent = crowdEmoji;
        const side = i % 2 === 0 ? `left:${2 + (i % 4) * 2}%` : `right:${2 + (i % 4) * 2}%`;
        em.style.cssText = `position:absolute;top:${10 + Math.floor(i / 2) * 18}%;${side};font-size:20px;opacity:0.7;`;
        rain.append(em);
      }
      ov.append(rain);
    }

    // Final Lead Judge Q&A card
    const lead = JUDGES[2]!;
    const qaBox = document.createElement('div');
    qaBox.style.cssText = `background:${c.slateDark};border:3px solid ${c.silver};padding:12px;margin-bottom:12px;display:grid;gap:10px;`;
    const qaTop = document.createElement('div');
    qaTop.style.cssText = 'display:flex;gap:12px;align-items:center;';
    qaTop.append(makePortraitFrame(renderJudgePortraitDataUrl(lead, 52, cb), undefined, c.gold, 52));
    const qLine = document.createElement('div');
    const firstMistake = run.mistakes.getLatest(1)[0]?.detail;
    qLine.textContent = `LEAD JUDGE (${lead.name}): "One final question on ${run.problem.title} — ${firstMistake ? `how will you prevent '${firstMistake}' in production?` : 'why should we fund this over 20 rival teams?'}"`;
    qLine.style.cssText = `font-size:8px;line-height:1.6;color:${c.paper};`;
    qaTop.append(qLine);

    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 120;
    input.placeholder = 'Your final pitch answer (optional)...';
    input.style.cssText = `box-sizing:border-box;width:100%;padding:9px;background:${c.outline};border:2px solid ${c.silver};color:${c.paper};font:9px ${UI_FONT};`;

    const verdictMsg = document.createElement('div');
    verdictMsg.style.cssText = `font-size:8px;color:${c.mint};line-height:1.5;`;

    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;';

    const answerBtn = makeButton({
      label: 'ANSWER LEAD JUDGE', bg: c.navy, border: c.gold, fontSize: 8,
      onClick: () => {
        answerBtn.disabled = true;
        verdictMsg.textContent = 'Judges tallying final reaction...';
        void fetchJudgeVerdict(lead.roleTitle, run.problem, qLine.textContent ?? '', input.value || 'We shipped a tested core with offline fallbacks.', input.value ? 'typed' : 'honest', run.mistakes.summarizeForJudge(3), `final-${run.config.seed}`).then((v) => {
          if (!this.scene.isActive() || !this.overlay) return;
          run.judgeVerdictPoints += v.doesItWork + v.aiCraft + v.scopeSpeed + v.demoClarity;
          finalizeRunScore(run);
          verdictMsg.style.color = c.lime;
          verdictMsg.textContent = `${v.reaction}  (Tip: ${v.tip})`;
        });
      },
    });
    const toRecap = makeButton({
      label: 'VIEW RECAP & TAPE >>', bg: c.forest, border: c.lime, fontSize: 9,
      onClick: () => {
        this.overlay?.remove();
        this.overlay = undefined;
        wipeSceneTo(this, 'RecapScene');
      },
    });
    btnRow.append(answerBtn, toRecap);
    qaBox.append(qaTop, input, btnRow, verdictMsg);

    panel.append(hdr, bars, total, qaBox);
    ov.append(panel);

    this.events.once('shutdown', () => {
      this.overlay?.remove();
      this.overlay = undefined;
    });
  }
}
