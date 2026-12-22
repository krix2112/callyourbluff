import Phaser from 'phaser';
import { DEBUG } from '../data/balance';
import { gameState, type HistoryEntry } from '../state/gameState';
import { generateRecap, type ApiSource, type RecapCopy } from '../systems/aiClient';
import { sfx } from '../systems/sfx';

interface RecapState {
  playerName: string;
  progress: number;
  energy: number;
  morale: number;
  bugs: number;
  clock: number;
  cutFeatures: string[];
  history: HistoryEntry[];
}
interface RecapData {
  rank?: { rank: string; title: string };
  impression?: number;
  confidence?: number;
  state?: RecapState;
}

export class RecapScene extends Phaser.Scene {
  private sourceTag?: Phaser.GameObjects.Text;
  private recapBody!: Phaser.GameObjects.Text;
  private tipText!: Phaser.GameObjects.Text;
  private copyButton!: Phaser.GameObjects.Text;
  private shareLine = '';
  private lifecycleToken = 0;

  constructor() { super('RecapScene'); }

  create(data: RecapData = {}): void {
    this.lifecycleToken += 1;
    this.cameras.main.setBackgroundColor('#101522');
    sfx.attach(this, 310, 18);
    const rank = data.rank ?? { rank: '-', title: 'Run Complete' };
    const run = data.state ?? {
      playerName: gameState.playerName,
      progress: gameState.progress, energy: gameState.energy, morale: gameState.morale, bugs: gameState.bugs,
      clock: gameState.clock, cutFeatures: [...gameState.cutFeatures], history: [...gameState.history],
    };
    this.shareLine = `${run.playerName} got rank ${rank.rank} '${rank.title}' in Hackathon Panic Sim`;
    this.add.rectangle(160, 90, 316, 176, 0x17202c).setStrokeStyle(2, 0x65758b);
    this.add.text(10, 8, `${run.playerName.toUpperCase()}'S DEMO DAY RECAP`, { fontFamily: 'Press Start 2P', fontSize: '5px', color: '#8bd3ff' });
    this.add.text(10, 23, rank.rank, { fontFamily: 'Press Start 2P', fontSize: '16px', color: '#f6d365' });
    this.add.text(43, 28, rank.title.toUpperCase(), { fontFamily: 'Press Start 2P', fontSize: '7px', color: '#ffffff' });
    this.add.text(10, 49, `IMP ${data.impression ?? 0}   CONF ${data.confidence ?? 0}`, {
      fontFamily: 'Press Start 2P', fontSize: '5px', color: '#d6e1ef',
    });
    this.add.text(10, 61, `P ${run.progress}  E ${run.energy}  M ${run.morale}  BUGS ${run.bugs}`, {
      fontFamily: 'Press Start 2P', fontSize: '5px', color: '#a9d7ff',
    });
    this.add.text(10, 72, `CUT: ${run.cutFeatures.length ? run.cutFeatures.join(', ') : 'NOTHING'}`, {
      fontFamily: 'Press Start 2P', fontSize: '4px', color: '#a9d7ff', wordWrap: { width: 298 },
    });
    this.add.rectangle(160, 83, 300, 1, 0x53677e);
    this.add.text(10, 88, 'POST-MORTEM', { fontFamily: 'Press Start 2P', fontSize: '5px', color: '#f6d365' });
    const headline = this.add.text(10, 98, 'ASSEMBLING THE LESSONS...', {
      fontFamily: 'Press Start 2P', fontSize: '5px', color: '#ffffff', wordWrap: { width: 298 },
    });
    this.recapBody = this.add.text(10, 109, '', {
      fontFamily: 'Press Start 2P', fontSize: '4px', color: '#d1dbe7', wordWrap: { width: 298 }, lineSpacing: 3,
    });
    this.tipText = this.add.text(10, 133, '', {
      fontFamily: 'Press Start 2P', fontSize: '4px', color: '#80dfae', wordWrap: { width: 298 },
    });
    this.add.text(10, 145, 'SHARE', { fontFamily: 'Press Start 2P', fontSize: '4px', color: '#a9d7ff' });
    this.add.text(10, 153, this.shareLine, {
      fontFamily: 'Press Start 2P', fontSize: '4px', color: '#ffffff', wordWrap: { width: 260 },
    });
    this.copyButton = this.add.text(300, 161, 'COPY', {
      fontFamily: 'Press Start 2P', fontSize: '4px', color: '#f6d365', backgroundColor: '#26374a', padding: { x: 4, y: 3 },
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    this.copyButton.on('pointerdown', () => void this.copyShareLine());
    const playAgain = this.add.text(10, 164, 'PLAY AGAIN [ENTER]', {
      fontFamily: 'Press Start 2P', fontSize: '4px', color: '#ffffff', backgroundColor: '#26374a', padding: { x: 3, y: 2 },
    }).setInteractive({ useHandCursor: true });
    playAgain.on('pointerdown', () => this.playAgain());
    if (DEBUG) this.sourceTag = this.add.text(305, 8, 'FALLBACK', { fontFamily: 'Press Start 2P', fontSize: '4px', color: '#8193a8' }).setOrigin(1, 0);
    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-ENTER', this.playAgain, this);
    keyboard?.on('keydown-SPACE', this.playAgain, this);
    this.events.once('shutdown', () => {
      keyboard?.off('keydown-ENTER', this.playAgain, this);
      keyboard?.off('keydown-SPACE', this.playAgain, this);
    });
    void this.loadPostMortem(run, rank, headline, this.lifecycleToken);
  }

  private async loadPostMortem(run: RecapState, rank: { rank: string; title: string }, headline: Phaser.GameObjects.Text, token: number): Promise<void> {
    const result = await generateRecap(run, run.history, rank);
    if (!this.scene.isActive() || token !== this.lifecycleToken) return;
    this.setSource(result.source);
    this.showPostMortem(result, headline);
  }

  private showPostMortem(copy: RecapCopy, headline: Phaser.GameObjects.Text): void {
    headline.setText(copy.headline.toUpperCase());
    this.recapBody.setText(copy.postmortem);
    this.tipText.setText(`TIP: ${copy.tip}`);
  }

  private setSource(source: ApiSource): void {
    this.sourceTag?.setText(source === 'ai' ? 'AI' : 'FALLBACK');
  }

  private async copyShareLine(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.shareLine);
    } catch {
      const helper = document.createElement('textarea');
      helper.value = this.shareLine;
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.append(helper);
      helper.select();
      document.execCommand('copy');
      helper.remove();
    }
    this.copyButton.setText('COPIED!');
    sfx.play('menu');
    this.time.delayedCall(1200, () => this.copyButton.setText('COPY'));
  }

  private playAgain(): void {
    sfx.play('menu');
    gameState.reset();
    this.scene.start('GameScene');
  }
}
