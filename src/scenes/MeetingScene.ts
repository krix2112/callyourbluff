import Phaser from 'phaser';
import { configurePixelScene, isDebugMode } from '../config/render';
import { CREW_BALANCE } from '../data/balance';
import { fetchCrewBanter } from '../systems/aiClient';
import { renderPortraitDataUrl } from '../systems/art';
import { audio } from '../systems/audio';
import { wipeSceneTo } from '../systems/fx';
import { getActiveRun } from '../systems/runState';
import { unlockAchievement } from '../systems/save';
import { makeButton, makePanel, makePortraitFrame, openOverlay, pal, showToast } from '../ui/kit/uiKit';

export class MeetingScene extends Phaser.Scene {
  private overlay?: HTMLDivElement;

  constructor() { super('MeetingScene'); }

  create(): void {
    configurePixelScene(this);
    this.cameras.main.setBackgroundColor('#191124');
    audio.setMusicMood('meeting');
    audio.play('meeting');

    const run = getActiveRun();
    const c = pal();
    const cb = audio.getSettings().colorblindPalette;
    const ov = openOverlay(600);
    ov.style.background = 'transparent';
    this.overlay = ov;

    const panel = makePanel(18, c.coral);
    panel.style.width = 'min(880px, 95%)';
    panel.style.maxHeight = '94%';
    panel.style.overflow = 'auto';

    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;';
    const title = document.createElement('h2');
    title.textContent = 'EMERGENCY STANDUP — WHO IS SLACKING?';
    title.style.cssText = `font-size:12px;color:${c.gold};margin:0;`;
    const dbgTag = document.createElement('span');
    dbgTag.style.cssText = `font-size:8px;color:${c.silver};`;
    hdr.append(title, dbgTag);

    const crewGrid = document.createElement('div');
    crewGrid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-bottom:10px;';

    const banterBox = document.createElement('div');
    banterBox.style.cssText = `background:${c.outline};border:2px solid ${c.slate};padding:9px;margin-bottom:10px;font-size:8px;line-height:1.6;color:${c.paper};white-space:pre-wrap;`;
    banterBox.textContent = 'Crewmates are joining the standup...';

    const cluesBox = document.createElement('div');
    cluesBox.style.cssText = `background:${c.slateDark};border:2px solid ${c.mint};padding:9px;margin-bottom:10px;font-size:8px;line-height:1.6;color:${c.mint};white-space:pre-wrap;`;
    cluesBox.textContent = run.crew.clues.length
      ? `EVIDENCE NOTEBOOK:\n${run.crew.clues.slice(-5).map((cl) => `• [${cl.timeSec}s] ${cl.summary}`).join('\n')}`
      : 'EVIDENCE NOTEBOOK: No hard clues gathered yet! Watch the Cafeteria & Team Board.';

    const asked = new Set<string>();
    let voted = false;

    const handleVote = (targetId: string | 'skip'): void => {
      if (voted) return;
      voted = true;
      const res = run.crew.resolveVote(targetId);
      let msg = '';
      if (res.outcome === 'caught') {
        run.points += CREW_BALANCE.slacker.catchBonusPoints;
        run.slackerCaught = true;
        run.slackerOutcomeText = `caught ${res.revealName} slacking`;
        unlockAchievement('slacker-busted');
        showToast('CASE CLOSED!', `Caught ${res.revealName}! +${CREW_BALANCE.slacker.catchBonusPoints} pts`, c.lime);
        audio.play('perfect');
        msg = `GOTCHA! ${res.revealName} WAS the hidden slacker! +${CREW_BALANCE.slacker.catchBonusPoints} PTS.`;
      } else if (res.outcome === 'wrong') {
        run.points = Math.max(0, run.points - CREW_BALANCE.slacker.wrongVotePenalty);
        run.mistakes.record('wrong_vote', 'Standup Vote', run.elapsedSec, `Wrongly accused innocent teammate`);
        audio.play('error');
        msg = `OUCH! That crewmate was innocent. -${CREW_BALANCE.slacker.wrongVotePenalty} PTS.`;
      } else if (res.outcome === 'no_slacker') {
        run.points = Math.max(0, run.points - CREW_BALANCE.slacker.noSlackerAccusePenalty);
        run.mistakes.record('wrong_vote', 'Standup Vote', run.elapsedSec, 'Accused crewmate when there was no slacker');
        audio.play('error');
        msg = `PLOT TWIST! Nobody was slacking — it was just a messy sprint! -${CREW_BALANCE.slacker.noSlackerAccusePenalty} PTS.`;
      } else {
        audio.play('click');
        msg = 'Vote skipped. Crew gets back to shipping!';
      }

      banterBox.style.color = res.outcome === 'caught' ? c.lime : res.outcome === 'skip' ? c.gold : c.coral;
      banterBox.textContent = msg;
      crewGrid.querySelectorAll('button').forEach((b) => { (b as HTMLButtonElement).disabled = true; });
      const backRow = document.createElement('div');
      backRow.style.marginTop = '10px';
      backRow.append(makeButton({
        label: 'RETURN TO HALL >>', bg: c.forest, border: c.lime, fontSize: 10,
        onClick: () => { this.overlay?.remove(); this.overlay = undefined; wipeSceneTo(this, 'HallScene'); },
      }));
      panel.append(backRow);
    };

    for (const bot of run.crew.bots) {
      const card = makePanel(10, c.silver);
      card.style.display = 'grid';
      card.style.gap = '7px';
      const top = document.createElement('div');
      top.style.cssText = 'display:flex;align-items:center;gap:10px;';
      top.append(makePortraitFrame(renderPortraitDataUrl({
        colorIndex: bot.profile.colorIndex,
        skinIndex: bot.profile.skinIndex,
        hat: bot.profile.hat,
        accessory: bot.profile.accessory,
      }, 48, cb), undefined, c.silver, 48));
      const info = document.createElement('div');
      const nm = document.createElement('div');
      nm.textContent = `${bot.profile.name} (${bot.profile.role.toUpperCase()})`;
      nm.style.cssText = `font-size:9px;color:${c.gold};margin-bottom:4px;`;
      const stat = document.createElement('div');
      stat.textContent = `Board: ${bot.reportedRoom}\nCommits: ${bot.isSlacker ? bot.fakeCommits * 2 : bot.commits}`;
      stat.style.cssText = `font-size:8px;color:${c.silver};line-height:1.4;white-space:pre-wrap;`;
      info.append(nm, stat);
      top.append(info);

      const askBtn = makeButton({
        label: 'ASK 1 QUESTION', fontSize: 8, padding: '6px 8px',
        onClick: () => {
          if (asked.has(bot.profile.id) || voted) return;
          asked.add(bot.profile.id);
          askBtn.disabled = true;
          const reply = bot.isSlacker
            ? `"I was totally in ${bot.reportedRoom}... ignore the espresso cup."`
            : `"${run.rng.pick(bot.profile.lines)}"`;
          banterBox.textContent = `${bot.profile.name}: ${reply}\n\n${banterBox.textContent}`;
          if (bot.isSlacker && bot.reportedRoom !== bot.actualRoom) {
            run.crew.addClue(run.elapsedSec, bot.profile.id, bot.profile.name, `${bot.profile.name} claimed ${bot.reportedRoom} while spotted in ${bot.actualRoom}!`, 'comment');
          }
        },
      });
      const voteBtn = makeButton({
        label: `VOTE ${bot.profile.name.toUpperCase()}`, bg: c.crimson, border: c.coral, fontSize: 8, padding: '6px 8px',
        onClick: () => handleVote(bot.profile.id),
      });
      card.append(top, askBtn, voteBtn);
      crewGrid.append(card);
    }

    const skipRow = document.createElement('div');
    skipRow.append(makeButton({ label: 'SKIP VOTE (PLAY SAFE)', bg: c.charcoal, border: c.gold, fontSize: 9, onClick: () => handleVote('skip') }));

    panel.append(hdr, crewGrid, banterBox, cluesBox, skipRow);
    ov.append(panel);

    const fallbackBanter = run.crew.bots.map((b) => ({
      speaker: b.profile.name,
      line: b.isSlacker ? 'Look, commits look busy! Maybe check the server?' : run.rng.pick(b.profile.lines),
    }));
    const crewPayload = run.crew.bots.map((b) => ({
      name: b.profile.name,
      role: b.profile.role,
      suspected: run.crew.clues.some((cl) => cl.suspectId === b.profile.id),
      clueCount: run.crew.clues.filter((cl) => cl.suspectId === b.profile.id).length,
    }));

    void fetchCrewBanter(crewPayload, fallbackBanter, `${run.config.seed}-m${run.meetingsUsed}`).then((res) => {
      if (!this.scene.isActive() || !this.overlay || voted) return;
      if (isDebugMode()) dbgTag.textContent = res.source === 'ai' ? '[AI]' : '[FALLBACK]';
      banterBox.textContent = res.lines.map((l) => `${l.speaker}: "${l.line}"`).join('\n');
    });

    this.events.once('shutdown', () => {
      this.overlay?.remove();
      this.overlay = undefined;
    });
  }
}
