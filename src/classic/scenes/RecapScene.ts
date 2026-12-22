import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { DEBUG } from '../data/balance';
import { gameState, type HistoryEntry } from '../state/gameState';
import { generateRecap, type ApiSource, type RecapCopy } from '../systems/aiClient';
import { attachCrtHotkey } from '../systems/juice';
import { sfx } from '../systems/sfx';
import { saveHighScore, saveUnlockedAchievement } from '../systems/storage';
import { downloadShareCard } from '../ui/ShareCard';

interface RecapState {
  playerName: string; progress: number; energy: number; morale: number; bugs: number; clock: number;
  cutFeatures: string[]; history: HistoryEntry[];
  score?: number; maxCombo?: number; modifierName?: string; dailySeed?: string | null;
}
interface RecapData { rank?: { rank: string; title: string }; impression?: number; confidence?: number; state?: RecapState; secretEnding?: boolean }

const font = 'font-family:"Press Start 2P",monospace;';
const ink = '#1a1c2c';
const silver = '#94b0c2';

export class RecapScene extends Phaser.Scene {
  private sourceTag?: HTMLSpanElement;
  private recapBody!: HTMLParagraphElement;
  private tipText!: HTMLParagraphElement;
  private copyButton!: HTMLButtonElement;
  private shareLine = '';
  private currentHeadline = 'One More Commit';
  private overlay?: HTMLDivElement;
  private lifecycleToken = 0;

  constructor() { super('RecapScene'); }

  create(data: RecapData = {}): void {
    configurePixelScene(this);
    attachCrtHotkey(this);
    this.lifecycleToken += 1;
    this.cameras.main.setBackgroundColor(ink);
    sfx.attach(this, 310, 18);
    const rank = data.rank ?? { rank: '-', title: 'Run Complete' };
    const run = data.state ?? {
      playerName: gameState.playerName, progress: gameState.progress, energy: gameState.energy, morale: gameState.morale,
      bugs: gameState.bugs, clock: gameState.clock, cutFeatures: [...gameState.cutFeatures], history: [...gameState.history],
      score: gameState.score, maxCombo: gameState.maxCombo, modifierName: gameState.modifier.name, dailySeed: gameState.dailySeed,
    };
    const finalScore = Math.round((run.score ?? gameState.score) + (data.impression ?? 0) * 10);
    if (rank.rank === 'S' || data.secretEnding) saveUnlockedAchievement('perfect-demo');
    if (data.secretEnding) saveUnlockedAchievement('shipped-prod');
    const topScores = saveHighScore({
      name: run.playerName,
      score: finalScore,
      rank: rank.rank,
      modifier: run.modifierName ?? gameState.modifier.name,
      date: run.dailySeed ?? new Date().toISOString().slice(0, 10),
    });
    this.shareLine = `${run.playerName} scored ${finalScore} (rank ${rank.rank} '${rank.title}') in Hackathon Panic Sim`;

    const overlay = document.createElement('div');
    overlay.style.cssText = `position:absolute;inset:0;z-index:100;display:grid;place-items:center;background:#0d1220;font-family:"Press Start 2P",monospace;color:#f4f4f4;`;
    const panel = document.createElement('main');
    const borderCol = data.secretEnding ? '#ffcd75' : silver;
    const panelBg = data.secretEnding ? '#241a0d' : '#1a1c2c';
    panel.style.cssText = `box-sizing:border-box;width:min(920px,96%);max-height:96%;overflow:auto;padding:24px;border:9px solid ${borderCol};outline:3px solid ${ink};background:${panelBg};box-shadow:9px 9px #0d1220;`;
    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:16px;';
    const title = document.createElement('div');
    title.textContent = `${run.playerName.toUpperCase()}'S DEMO DAY RECAP`;
    title.style.cssText = `font-size:24px;color:#41a6f6;line-height:1.5;${font}`;
    header.append(title);
    if (DEBUG) {
      this.sourceTag = document.createElement('span');
      this.sourceTag.textContent = 'FALLBACK';
      this.sourceTag.style.cssText = `font-size:16px;color:#94b0c2;${font}`;
      header.append(this.sourceTag);
    }
    const rankRow = document.createElement('div');
    rankRow.style.cssText = 'display:flex;align-items:center;gap:24px;margin:16px 0 8px;';
    const rankLetter = document.createElement('strong');
    rankLetter.textContent = rank.rank;
    rankLetter.style.cssText = `font-size:64px;line-height:1.1;color:#ffcd75;${font}`;
    const rankTitle = document.createElement('strong');
    rankTitle.textContent = rank.title.toUpperCase();
    rankTitle.style.cssText = `font-size:24px;color:#f4f4f4;line-height:1.5;${font}`;
    rankRow.append(rankLetter, rankTitle);
    const stats = document.createElement('p');
    const seedNote = run.dailySeed ? `  DAILY ${run.dailySeed}` : '';
    stats.textContent = `SCORE ${finalScore}  MAX x${run.maxCombo ?? gameState.maxCombo}  MOD: ${run.modifierName ?? 'Standard'}${seedNote}`;
    stats.style.cssText = `font-size:14px;line-height:1.7;color:#a7f070;margin:6px 0;${font}`;
    const stats2 = document.createElement('p');
    stats2.textContent = `IMP ${data.impression ?? 0}  CONF ${data.confidence ?? 0}  PROG ${run.progress}  ENERGY ${run.energy}  MORALE ${run.morale}  BUGS ${run.bugs}`;
    stats2.style.cssText = `font-size:13px;line-height:1.7;color:#94b0c2;margin:6px 0;${font}`;
    const cuts = document.createElement('p');
    cuts.textContent = `CUT FEATURES: ${run.cutFeatures.length ? run.cutFeatures.join(', ') : 'NONE'}`;
    cuts.style.cssText = `font-size:13px;line-height:1.6;color:#41a6f6;margin:6px 0 12px;${font}`;
    const board = document.createElement('div');
    board.style.cssText = 'padding:12px 16px;border:4px solid #566c86;background:#141824;margin:12px 0;';
    const boardTitle = document.createElement('div');
    boardTitle.textContent = 'LOCAL HIGH SCORES (TOP 5)';
    boardTitle.style.cssText = `font-size:13px;color:#ffcd75;margin-bottom:8px;${font}`;
    board.append(boardTitle);
    topScores.forEach((entry, idx) => {
      const row = document.createElement('div');
      row.textContent = `${idx + 1}. ${entry.name.slice(0, 10).padEnd(10)} ${String(entry.score).padStart(6)}  [${entry.rank}]  ${entry.modifier.slice(0, 12)}`;
      row.style.cssText = `font-size:11px;line-height:1.7;color:${idx === 0 ? '#a7f070' : '#d6e1ef'};${font}`;
      board.append(row);
    });
    const postmortem = document.createElement('section');
    postmortem.style.cssText = 'padding:20px;border:6px solid #566c86;background:#20263b;';
    const postTitle = document.createElement('div');
    postTitle.textContent = 'POST-MORTEM';
    postTitle.style.cssText = `font-size:16px;color:#ffcd75;margin-bottom:12px;${font}`;
    const headline = document.createElement('h2');
    headline.textContent = 'ASSEMBLING THE LESSONS...';
    headline.style.cssText = `font-size:24px;line-height:1.5;color:#f4f4f4;margin:0 0 12px;${font}`;
    this.recapBody = document.createElement('p');
    this.recapBody.textContent = 'The Judge is assembling a post-mortem from your run...';
    this.recapBody.style.cssText = `font-size:16px;line-height:1.7;color:#d6e1ef;margin:0 0 12px;${font}`;
    this.tipText = document.createElement('p');
    this.tipText.style.cssText = `font-size:16px;line-height:1.7;color:#a7f070;margin:0;${font}`;
    postmortem.append(postTitle, headline, this.recapBody, this.tipText);
    const footer = document.createElement('footer');
    footer.style.cssText = 'display:grid;grid-template-columns:1fr auto;gap:10px 16px;align-items:center;margin-top:16px;';
    const shareLabel = document.createElement('div');
    shareLabel.textContent = 'SHARE';
    shareLabel.style.cssText = `font-size:16px;color:#41a6f6;${font}`;
    const share = document.createElement('div');
    share.textContent = this.shareLine;
    share.style.cssText = `font-size:16px;line-height:1.5;color:#f4f4f4;overflow-wrap:anywhere;${font}`;
    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;grid-row:1 / span 2;grid-column:2;justify-content:flex-end;';
    const pngButton = this.makeButton('PNG CARD', () => {
      const ok = downloadShareCard({
        playerName: run.playerName,
        rank: rank.rank,
        rankTitle: rank.title,
        score: finalScore,
        modifierName: run.modifierName ?? gameState.modifier.name,
        headline: this.currentHeadline,
        dailySeed: run.dailySeed,
        secretEnding: data.secretEnding,
      });
      pngButton.textContent = ok ? 'SAVED!' : 'ERROR';
      sfx.play('confirm');
      this.time.delayedCall(1200, () => { if (pngButton.isConnected) pngButton.textContent = 'PNG CARD'; });
    });
    this.copyButton = this.makeButton('COPY TEXT', () => void this.copyShareLine());
    const playAgain = this.makeButton('PLAY AGAIN', () => this.playAgain());
    actions.append(pngButton, this.copyButton, playAgain);
    footer.append(shareLabel, share, actions);
    panel.append(header, rankRow, stats, stats2, cuts, postmortem, board, footer);
    overlay.append(panel);
    document.querySelector('#app')?.append(overlay);
    this.overlay = overlay;

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-ENTER', this.playAgain, this);
    keyboard?.on('keydown-SPACE', this.playAgain, this);
    this.events.once('shutdown', () => {
      keyboard?.off('keydown-ENTER', this.playAgain, this);
      keyboard?.off('keydown-SPACE', this.playAgain, this);
      this.overlay?.remove();
      this.overlay = undefined;
    });
    void this.loadPostMortem(run, rank, headline, this.lifecycleToken);
  }

  private makeButton(label: string, action: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.style.cssText = `font:16px "Press Start 2P",monospace;color:#ffcd75;background:#333c57;border:3px solid #94b0c2;padding:14px 16px;cursor:pointer;`;
    button.addEventListener('click', action);
    return button;
  }

  private async loadPostMortem(run: RecapState, rank: { rank: string; title: string }, headline: HTMLHeadingElement, token: number): Promise<void> {
    const result = await generateRecap(run, run.history, rank);
    if (!this.scene.isActive() || token !== this.lifecycleToken) return;
    this.setSource(result.source);
    this.showPostMortem(result, headline);
  }

  private showPostMortem(copy: RecapCopy, headline: HTMLHeadingElement): void {
    this.currentHeadline = copy.headline;
    headline.textContent = copy.headline.toUpperCase();
    this.recapBody.textContent = copy.postmortem;
    this.tipText.textContent = `TIP: ${copy.tip}`;
  }

  private setSource(source: ApiSource): void {
    if (this.sourceTag) this.sourceTag.textContent = source === 'ai' ? 'AI' : 'FALLBACK';
  }

  private async copyShareLine(): Promise<void> {
    try { await navigator.clipboard.writeText(this.shareLine); }
    catch {
      const helper = document.createElement('textarea');
      helper.value = this.shareLine;
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.append(helper);
      helper.select();
      document.execCommand('copy');
      helper.remove();
    }
    this.copyButton.textContent = 'COPIED!';
    sfx.play('menu');
    this.time.delayedCall(1200, () => { if (this.copyButton.isConnected) this.copyButton.textContent = 'COPY TEXT'; });
  }

  private playAgain(): void {
    sfx.play('menu');
    gameState.reset();
    this.scene.start('GameScene');
  }
}
