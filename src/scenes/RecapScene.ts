import Phaser from 'phaser';
import { CAMPAIGN_LEVELS } from '../content/levels';
import { configurePixelScene, isDebugMode } from '../config/render';
import { fetchCrewRecap } from '../systems/aiClient';
import { audio } from '../systems/audio';
import { wipeSceneTo } from '../systems/fx';
import { getTodaySeed } from '../systems/rng';
import { createRun, defaultRunConfig, finalizeRunScore, getActiveRun } from '../systems/runState';
import { appendRunHistory, recordLevelCompletion, saveLeaderboardEntry, unlockAchievement } from '../systems/save';
import { makeButton, makePanel, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';

function downloadCrewSharePng(opts: {
  name: string; mode: string; problem: string; points: number; stars: number; rank: string; headline: string; secret: boolean;
}): boolean {
  try {
    const cv = document.createElement('canvas');
    cv.width = 960; cv.height = 540;
    const ctx = cv.getContext('2d');
    if (!ctx) return false;
    ctx.fillStyle = opts.secret ? '#241a0d' : '#1a1c2c';
    ctx.fillRect(0, 0, 960, 540);
    ctx.strokeStyle = opts.secret ? '#ffcd5a' : '#73eff7';
    ctx.lineWidth = 10;
    ctx.strokeRect(32, 32, 896, 476);
    ctx.fillStyle = '#ffcd5a';
    ctx.font = '26px "Press Start 2P", monospace';
    ctx.fillText('CODE CREW', 72, 108);
    ctx.fillStyle = '#73eff7';
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.fillText(`${opts.mode.toUpperCase()} MODE`, 680, 104);
    ctx.fillStyle = '#f4f5f0';
    ctx.font = '24px "Press Start 2P", monospace';
    ctx.fillText(`${opts.name.toUpperCase()}  —  ${opts.rank}`, 72, 180);
    ctx.fillStyle = '#a7f070';
    ctx.font = '20px "Press Start 2P", monospace';
    ctx.fillText(`${opts.points} PTS  ${'★'.repeat(opts.stars)}${'☆'.repeat(3 - opts.stars)}`, 72, 232);
    ctx.fillStyle = '#94b0c2';
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.fillText(`PROBLEM: ${opts.problem.toUpperCase().slice(0, 32)}`, 72, 290);
    ctx.fillStyle = '#262d42';
    ctx.fillRect(72, 330, 816, 100);
    ctx.strokeStyle = '#566c86';
    ctx.lineWidth = 4;
    ctx.strokeRect(72, 330, 816, 100);
    ctx.fillStyle = '#ffcd5a';
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.fillText(opts.headline.toUpperCase().slice(0, 40), 96, 386);
    ctx.fillStyle = '#566c86';
    ctx.font = '11px "Press Start 2P", monospace';
    ctx.fillText('LARPATHON 2026 | CODE CREW', 72, 476);

    const a = document.createElement('a');
    a.download = `code-crew-${opts.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'run'}.png`;
    a.href = cv.toDataURL('image/png');
    document.body.append(a);
    a.click();
    a.remove();
    return true;
  } catch {
    return false;
  }
}

export class RecapScene extends Phaser.Scene {
  private overlay?: HTMLDivElement;

  constructor() { super('RecapScene'); }

  create(): void {
    configurePixelScene(this);
    this.cameras.main.setBackgroundColor('#101321');

    const run = getActiveRun();
    const finalized = run.finalRubric && run.finalRank && run.finalStars !== undefined
      ? { rubric: run.finalRubric, stars: run.finalStars, rank: run.finalRank }
      : finalizeRunScore(run);

    // Save achievements, leaderboard & run history
    unlockAchievement('first-sprint');
    if (finalized.stars === 3) unlockAchievement('three-stars');
    if (run.tasks.getBrokenCount() === 0) unlockAchievement('clean-sweep');
    if (run.config.dailySeed) unlockAchievement('daily-player');
    if (run.config.mode === 'full') unlockAchievement('full-marathon');
    if (run.bugsSquashed >= 5) unlockAchievement('bug-stomper');

    // Campaign progression: XP, coins, level unlock, ghost save
    const curLevelIdx = run.levelId ? CAMPAIGN_LEVELS.findIndex((l) => l.id === run.levelId) : -1;
    const curLevel = curLevelIdx >= 0 ? CAMPAIGN_LEVELS[curLevelIdx] : undefined;
    const nextLevel = curLevelIdx >= 0 && curLevelIdx + 1 < CAMPAIGN_LEVELS.length ? CAMPAIGN_LEVELS[curLevelIdx + 1] : undefined;
    const coinsEarned = curLevel ? Math.round(curLevel.reward.coins * (0.4 + finalized.stars * 0.3)) : Math.round(40 + finalized.stars * 30);
    const xpEarned = curLevel ? Math.round(curLevel.reward.xp * (0.4 + finalized.stars * 0.3)) : Math.round(60 + finalized.stars * 40);
    const campRes = recordLevelCompletion({
      levelId: run.levelId ?? 'freeplay',
      unlockNextId: finalized.stars >= 1 ? nextLevel?.id : undefined,
      stars: finalized.stars,
      points: run.points,
      coinsEarned,
      xpEarned,
      ghost: run.ghostSamples,
    });

    const today = getTodaySeed();
    const lb = saveLeaderboardEntry({
      name: run.config.playerName,
      mode: run.config.mode,
      points: run.points,
      target: run.targetPoints,
      stars: finalized.stars,
      rubricTotal: finalized.rubric.total,
      rank: finalized.rank.rank,
      role: run.config.role,
      seed: run.config.seed,
      date: today,
    });
    appendRunHistory({
      date: today,
      mode: run.config.mode,
      problemTitle: run.problem.title,
      role: run.config.role,
      points: run.points,
      stars: finalized.stars,
      rubricTotal: finalized.rubric.total,
      rank: finalized.rank.rank,
      slackerCaught: run.slackerCaught,
      mistakesCount: run.mistakes.count(),
    });

    const slackerName = run.crew.slackerId
      ? (run.crew.bots.find((b) => b.profile.id === run.crew.slackerId)?.profile.name ?? 'Unknown')
      : 'NOBODY (clean sprint!)';

    const c = pal();
    const ov = openOverlay(600);
    ov.style.background = 'transparent';
    this.overlay = ov;

    const panel = makePanel(18, finalized.rank.secret ? c.gold : c.silver);
    panel.style.width = 'min(900px, 96%)';
    panel.style.maxHeight = '95%';
    panel.style.overflow = 'auto';

    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;';
    const title = document.createElement('h1');
    title.textContent = `${run.config.playerName.toUpperCase()} — ${finalized.rank.rank} (${finalized.rank.title})`;
    title.style.cssText = `font-size:14px;color:${c.gold};margin:0;`;
    const sub = document.createElement('span');
    sub.textContent = `${run.points} PTS | ${'★'.repeat(finalized.stars)}${'☆'.repeat(3 - finalized.stars)} | RUBRIC ${finalized.rubric.total}/100`;
    sub.style.cssText = `font-size:9px;color:${c.lime};`;
    hdr.append(title, sub);

    const postBox = document.createElement('div');
    postBox.style.cssText = `background:${c.slateDark};border:2px solid ${c.mint};padding:10px;margin-bottom:10px;font-size:9px;line-height:1.55;color:${c.paper};white-space:pre-wrap;`;
    postBox.textContent = 'Generating AI post-mortem...';

    const reveal = document.createElement('div');
    reveal.style.cssText = `font-size:8px;color:${c.gold};margin-bottom:10px;line-height:1.5;`;
    const lvlUp = campRes.leveledUp ? ` | LEVEL UP -> LVL ${campRes.progress.playerLevel}!` : '';
    const unlk = campRes.unlockedNext && nextLevel ? ` | UNLOCKED ${nextLevel.id}!` : '';
    reveal.textContent = `REWARD: +${coinsEarned}c +${xpEarned} XP${lvlUp}${unlk}\nSLACKER REVEAL: ${slackerName}   |   OUTCOME: ${run.slackerOutcomeText}   |   TASKS: ${run.tasks.getCompletedCount()} DONE / ${run.tasks.getBrokenCount()} BROKEN`;
    reveal.style.whiteSpace = 'pre-wrap';

    // Review the Tape (Mistake Log)
    const tapeBox = document.createElement('div');
    tapeBox.style.cssText = `background:${c.outline};border:2px solid ${c.coral};padding:9px;margin-bottom:10px;font-size:8px;line-height:1.55;color:${c.coral};white-space:pre-wrap;`;
    const allMistakes = run.mistakes.getAll();
    tapeBox.textContent = allMistakes.length
      ? `REVIEW THE TAPE (${allMistakes.length} logged):\n${allMistakes.slice(0, 6).map((m) => `• [${m.timeSec}s ${m.type}] ${m.task}: ${m.detail}`).join('\n')}`
      : 'REVIEW THE TAPE: Flawless! Zero mistakes logged.';
    if (run.reviewExplanations.length > 0) {
      tapeBox.textContent += `\n\nTASK EXPLANATIONS (${run.reviewExplanations.length}):\n${run.reviewExplanations.slice(0, 4).map((x) => `• ${x}`).join('\n')}`;
    }

    // Leaderboard top 10 preview
    const lbBox = document.createElement('div');
    lbBox.style.cssText = `background:${c.outline};border:2px solid ${c.slate};padding:9px;margin-bottom:10px;font-family:${UI_FONT};font-size:8px;line-height:1.6;color:${c.silver};white-space:pre-wrap;`;
    lbBox.textContent = `TOP ${run.config.mode.toUpperCase()} RUNS:\n${lb.slice(0, 5).map((e, i) => `${i + 1}. ${e.name.padEnd(10)} ${String(e.points).padStart(5)}p  ${e.rubricTotal}/100  ${e.rank}`).join('\n')}`;

    let currentHeadline = finalized.rank.title;
    const shareText = `${run.config.playerName} scored ${run.points} pts (${'★'.repeat(finalized.stars)}, ${finalized.rubric.total}/100 ${finalized.rank.rank}) on CODE CREW [${run.problem.title}]`;

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;';
    const pngBtn = makeButton({
      label: 'PNG CARD', bg: c.navy, border: c.mint, fontSize: 9,
      onClick: () => {
        const ok = downloadCrewSharePng({
          name: run.config.playerName, mode: run.config.mode, problem: run.problem.title,
          points: run.points, stars: finalized.stars, rank: finalized.rank.rank,
          headline: currentHeadline, secret: finalized.rank.secret,
        });
        pngBtn.textContent = ok ? 'SAVED!' : 'ERROR';
      },
    });
    const copyBtn = makeButton({
      label: 'COPY TEXT', bg: c.charcoal, border: c.gold, fontSize: 9,
      onClick: () => {
        void navigator.clipboard?.writeText(shareText).catch(() => {});
        copyBtn.textContent = 'COPIED!';
      },
    });
    const playAgain = makeButton({
      label: 'PLAY AGAIN', bg: c.forest, border: c.lime, fontSize: 9,
      onClick: () => {
        audio.play('confirm');
        createRun({ ...defaultRunConfig, appearance: { ...defaultRunConfig.appearance } });
        this.overlay?.remove();
        this.overlay = undefined;
        wipeSceneTo(this, 'BriefingScene');
      },
    });
    const titleBtn = makeButton({
      label: 'TITLE', bg: c.charcoal, border: c.silver, fontSize: 9,
      onClick: () => {
        this.overlay?.remove();
        this.overlay = undefined;
        wipeSceneTo(this, 'TitleScene');
      },
    });
    actions.append(pngBtn, copyBtn, playAgain, titleBtn);
    if (nextLevel && (finalized.stars >= 1 || campRes.progress.unlockedLevels.includes(nextLevel.id))) {
      actions.append(makeButton({
        label: `NEXT: ${nextLevel.id} >>`, bg: c.gold, fg: c.outline, border: c.paper, fontSize: 9,
        onClick: () => {
          const nextRun = createRun({ ...defaultRunConfig, appearance: { ...defaultRunConfig.appearance }, seed: `lvl-${nextLevel.id}-${Date.now()}` });
          nextRun.levelId = nextLevel.id;
          nextRun.difficultyTier = nextLevel.defaultTier;
          nextRun.targetPoints = nextLevel.targetPoints;
          nextRun.durationSec = nextLevel.timeLimitSec;
          this.overlay?.remove();
          this.overlay = undefined;
          wipeSceneTo(this, 'PerkDraftScene', { nextScene: 'BriefingScene' });
        },
      }));
    }

    panel.append(hdr, postBox, reveal, tapeBox, lbBox, actions);
    ov.append(panel);

    void fetchCrewRecap(
      run.config.playerName,
      run.problem.title,
      finalized.rank,
      run.points,
      run.tasks.getBrokenCount(),
      run.slackerOutcomeText,
      run.mistakes.summarizeForJudge(3),
    ).then((copy) => {
      if (!this.scene.isActive() || !this.overlay) return;
      currentHeadline = copy.headline;
      const dbg = isDebugMode() ? ` [${copy.source === 'ai' ? 'AI' : 'FALLBACK'}]` : '';
      postBox.textContent = `${copy.headline.toUpperCase()}${dbg}\n${copy.postmortem}\nTIP: ${copy.tip}`;
    });

    this.events.once('shutdown', () => {
      this.overlay?.remove();
      this.overlay = undefined;
    });
  }
}
