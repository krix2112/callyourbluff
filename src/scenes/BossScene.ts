import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { BALANCE, DEBUG } from '../data/balance';
import { gameState, type HistoryEntry } from '../state/gameState';
import { bossQuestion, judgeBossAnswer, type ApiSource, type BossQuestion } from '../systems/aiClient';
import { createPlaceholderTextures, TEXTURES } from '../systems/placeholderArt';
import { sfx } from '../systems/sfx';

interface RunState {
  playerName: string;
  progress: number;
  energy: number;
  morale: number;
  bugs: number;
  clock: number;
  cutFeatures: string[];
  history: HistoryEntry[];
}

interface BossSceneData { finalGameState?: RunState }

const MENU_OPTIONS = ['LIVE DEMO', 'EXPLAIN THE AI', 'ANSWER HONESTLY', 'BLAME THE WIFI'];
const RANKS = [
  { minimum: 100, rank: 'S', title: 'Demo God' },
  { minimum: BALANCE.boss.impressionMidRankThreshold, rank: 'A', title: 'Shipped It' },
  { minimum: BALANCE.boss.impressionLowRankThreshold, rank: 'B', title: 'Barely Held' },
  { minimum: 0, rank: 'C', title: 'Crashed and Burned' },
] as const;

export class BossScene extends Phaser.Scene {
  private runState!: RunState;
  private impression = 0;
  private confidence = 0;
  private round = 1;
  private selected = 0;
  private question?: BossQuestion;
  private prefetchedQuestion?: Promise<BossQuestion>;
  private canChoose = false;
  private answerOpen = false;
  private impressionFill!: Phaser.GameObjects.Rectangle;
  private confidenceFill!: Phaser.GameObjects.Rectangle;
  private impressionText!: Phaser.GameObjects.Text;
  private confidenceText!: Phaser.GameObjects.Text;
  private roundText!: Phaser.GameObjects.Text;
  private questionText!: Phaser.GameObjects.Text;
  private menuTexts: Phaser.GameObjects.Text[] = [];
  private debugTag?: Phaser.GameObjects.Text;
  private typeTimer?: Phaser.Time.TimerEvent;
  private typeToken = 0;
  private answerOverlay?: HTMLDivElement;
  private keyHandler!: (event: KeyboardEvent) => void;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private lifecycleToken = 0;

  constructor() { super('BossScene'); }

  create(data: BossSceneData = {}): void {
    configurePixelScene(this);
    this.lifecycleToken += 1;
    const given = data.finalGameState;
    this.runState = given ? {
      playerName: given.playerName,
      progress: given.progress,
      energy: given.energy,
      morale: given.morale,
      bugs: given.bugs,
      clock: given.clock,
      cutFeatures: [...given.cutFeatures],
      history: [...given.history],
    } : {
      playerName: gameState.playerName,
      progress: gameState.progress,
      energy: gameState.energy,
      morale: gameState.morale,
      bugs: gameState.bugs,
      clock: gameState.clock,
      cutFeatures: [...gameState.cutFeatures],
      history: [...gameState.history],
    };
    this.impression = Math.min(BALANCE.boss.startingImpressionCap, BALANCE.boss.startingImpression + this.runState.progress * BALANCE.boss.impressionPerProgress);
    this.confidence = Math.min(BALANCE.boss.confidenceCap,
      BALANCE.boss.startingConfidence + this.runState.morale * BALANCE.boss.confidencePerMorale + this.runState.energy * BALANCE.boss.confidencePerEnergy);
    this.round = 1;
    this.selected = 0;
    this.question = undefined;
    this.prefetchedQuestion = undefined;
    this.canChoose = false;
    this.answerOpen = false;
    sfx.attach(this, 310, 18);

    createPlaceholderTextures(this);
    this.drawArena();
    this.drawHud();
    this.drawMenu();
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = this.input.keyboard!.addKeys({
      w: Phaser.Input.Keyboard.KeyCodes.W,
      s: Phaser.Input.Keyboard.KeyCodes.S,
      e: Phaser.Input.Keyboard.KeyCodes.E,
      one: Phaser.Input.Keyboard.KeyCodes.ONE,
      two: Phaser.Input.Keyboard.KeyCodes.TWO,
      three: Phaser.Input.Keyboard.KeyCodes.THREE,
      four: Phaser.Input.Keyboard.KeyCodes.FOUR,
    }) as Record<string, Phaser.Input.Keyboard.Key>;
    this.keyHandler = (event) => {
      if (event.code === 'F5' && this.scene.isActive() && !this.answerOpen) {
        event.preventDefault();
        event.stopPropagation();
        this.restartFight();
      }
    };
    window.addEventListener('keydown', this.keyHandler, true);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', this.keyHandler, true);
      this.answerOverlay?.remove();
    });
    void this.loadQuestion();
  }

  update(): void {
    if (!this.canChoose || this.answerOpen) return;
    if (Phaser.Input.Keyboard.JustDown(this.cursors.up) || Phaser.Input.Keyboard.JustDown(this.keys.w)) this.select(this.selected - 1);
    if (Phaser.Input.Keyboard.JustDown(this.cursors.down) || Phaser.Input.Keyboard.JustDown(this.keys.s)) this.select(this.selected + 1);
    if (Phaser.Input.Keyboard.JustDown(this.cursors.left)) this.select(this.selected - 1);
    if (Phaser.Input.Keyboard.JustDown(this.cursors.right)) this.select(this.selected + 1);
    if (Phaser.Input.Keyboard.JustDown(this.keys.one)) this.selectAndConfirm(0);
    if (Phaser.Input.Keyboard.JustDown(this.keys.two)) this.selectAndConfirm(1);
    if (Phaser.Input.Keyboard.JustDown(this.keys.three)) this.selectAndConfirm(2);
    if (Phaser.Input.Keyboard.JustDown(this.keys.four)) this.selectAndConfirm(3);
    if (Phaser.Input.Keyboard.JustDown(this.cursors.space) || Phaser.Input.Keyboard.JustDown(this.keys.e)) this.confirm();
  }

  private drawArena(): void {
    this.cameras.main.setBackgroundColor('#111827');
    const graphics = this.add.graphics();
    graphics.fillStyle(0x1c2c3d).fillRect(0, 0, 320, 116);
    graphics.fillStyle(0x25394b).fillRect(0, 96, 320, 20);
    graphics.fillStyle(0x31475b).fillRect(0, 112, 320, 4);
    for (let x = 0; x < 320; x += 16) {
      graphics.lineStyle(1, 0x334a5f, 0.8).lineBetween(x, 0, x, 116);
    }
    graphics.fillStyle(0x202b3a).fillRect(0, 116, 320, 64);
    graphics.fillStyle(0x65758b).fillRect(4, 118, 312, 58);
    graphics.fillStyle(0x121b27).fillRect(7, 121, 306, 52);
    this.add.text(160, 3, 'DEMO DAY: THE JUDGE', { fontFamily: 'Press Start 2P', fontSize: '16px', color: '#f6d365' }).setOrigin(0.5, 0);

    const judge = this.add.image(260, 63, TEXTURES.judge).setDepth(2);
    judge.setScale(2);
    this.add.text(204, 18, 'THE JUDGE', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffffff' });
    this.add.image(56, 73, TEXTURES.playerBack).setDepth(2).setScale(2);
    this.add.text(14, 91, 'YOU', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffffff' });
  }

  private drawHud(): void {
    this.impressionText = this.add.text(204, 28, '', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f5c45e' }).setDepth(4);
    this.add.rectangle(254, 40, 100, 7, 0x0c1320).setDepth(3);
    this.impressionFill = this.add.rectangle(204, 40, 0, 5, 0xf5c45e).setOrigin(0, 0.5).setDepth(4);
    this.confidenceText = this.add.text(14, 101, '', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#80dfae' }).setDepth(4);
    this.add.rectangle(62, 112, 96, 7, 0x0c1320).setDepth(3);
    this.confidenceFill = this.add.rectangle(14, 112, 0, 5, 0x80dfae).setOrigin(0, 0.5).setDepth(4);
    this.roundText = this.add.text(10, 13, '', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#a9d7ff' });
    this.roundText.setText(`ROUND ${this.round} / ${BALANCE.boss.maxRounds}`);
    if (DEBUG) this.debugTag = this.add.text(303, 5, 'FALLBACK', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#8391a3' }).setOrigin(1, 0).setDepth(8);
    this.updateBars();
  }

  private drawMenu(): void {
    this.questionText = this.add.text(11, 123, '', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffffff', wordWrap: { width: 296 }, lineSpacing: 0,
    }).setDepth(5);
    const positions = [
      { x: 10, y: 146 }, { x: 165, y: 146 }, { x: 10, y: 160 }, { x: 165, y: 160 },
    ];
    this.menuTexts = MENU_OPTIONS.map((_option, index) => {
      const position = positions[index]!;
      const text = this.add.text(position.x, position.y, '', {
        fontFamily: 'Press Start 2P', fontSize: '8px', color: '#cbd6e2', backgroundColor: '#1d2b3a', padding: { x: 2, y: 1 },
      }).setDepth(6).setInteractive({ useHandCursor: true });
      text.on('pointerdown', () => { this.select(index); this.confirm(); });
      return text;
    });
    this.refreshMenu();
  }

  private async loadQuestion(): Promise<void> {
    const token = this.lifecycleToken;
    this.canChoose = false;
    this.questionText.setText('Judge is thinking...');
    const next = this.prefetchedQuestion;
    this.prefetchedQuestion = undefined;
    this.question = next ? await next : await bossQuestion(this.runState, this.runState.history);
    if (!this.scene.isActive() || token !== this.lifecycleToken) return;
    this.setSource(this.question.source);
    this.typeText(`JUDGE: ${this.runState.playerName}, ${this.question.question}`, () => {
      this.canChoose = true;
      this.refreshMenu();
      // Ask the next question while the player considers this round's four moves.
      this.prefetchedQuestion = bossQuestion(this.runState, this.runState.history);
    });
    this.roundText.setText(`ROUND ${this.round} / ${BALANCE.boss.maxRounds}`);
  }

  private select(index: number): void {
    const next = (index + MENU_OPTIONS.length) % MENU_OPTIONS.length;
    if (next !== this.selected) sfx.play('menu');
    this.selected = next;
    this.refreshMenu();
  }

  private selectAndConfirm(index: number): void {
    this.select(index);
    this.confirm();
  }

  private refreshMenu(): void {
    for (const [index, text] of this.menuTexts.entries()) {
      text.setText(`${index === this.selected ? '>' : ' '} ${index + 1}. ${MENU_OPTIONS[index]}`);
      text.setColor(index === this.selected ? '#ffe28a' : '#cbd6e2');
      text.setAlpha(this.canChoose ? 1 : 0.65);
    }
  }

  private confirm(): void {
    if (!this.canChoose || this.answerOpen) return;
    if (this.selected === 0) this.liveDemo();
    else if (this.selected === 1) this.explainAi();
    else if (this.selected === 2) this.openAnswerInput();
    else this.blameWifi();
  }

  private liveDemo(): void {
    this.canChoose = false;
    const chance = Math.min(BALANCE.boss.liveDemoCrashChanceCap, this.runState.bugs * BALANCE.boss.liveDemoCrashPercentPerBug);
    if (Math.random() * 100 < chance) {
      this.confidence = Math.max(0, this.confidence - BALANCE.boss.liveDemoCrashConfidenceLoss);
      sfx.play('crash');
      this.cameras.main.shake(180, 0.008);
      this.finishMove(`The live demo crashes. ${this.crashLine()}`, 0);
    } else {
      this.finishMove('The demo lands cleanly. The Judge gives a slow, approving nod.', BALANCE.boss.liveDemoImpression);
    }
  }

  private explainAi(): void {
    this.canChoose = false;
    const b = BALANCE.boss;
    const variance = Math.floor(Math.random() * (b.explainVariance * 2 + 1)) - b.explainVariance;
    const bonus = this.runState.progress > b.explainHighProgressThreshold ? b.explainHighProgressBonus : 0;
    this.finishMove('You explain the AI pipeline without claiming it is magic.', b.explainImpression + variance + bonus);
  }

  private openAnswerInput(): void {
    this.canChoose = false;
    this.answerOpen = true;
    if (this.input.keyboard) this.input.keyboard.enabled = false;
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:absolute;inset:0;z-index:1001;display:grid;place-items:center;background:#080d16a8;font-family:"Press Start 2P";';
    const panel = document.createElement('div');
    panel.style.cssText = 'box-sizing:border-box;width:min(900px,94%);padding:30px;border:9px solid #9fb5ce;background:#17202c;color:#fff;';
    const prompt = document.createElement('p');
    prompt.textContent = 'Answer honestly (max 120 chars):';
    prompt.style.cssText = 'font:24px "Press Start 2P";margin:0 0 24px;color:#f6d365;';
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 120;
    input.placeholder = 'Explain what you built and learned...';
    input.style.cssText = 'box-sizing:border-box;width:100%;padding:21px;background:#0f1722;border:1px solid #8398b0;color:#fff;font:24px "Press Start 2P";';
    input.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Enter' && input.value.trim()) {
        event.preventDefault();
        const answer = input.value.trim();
        overlay.remove();
        this.answerOverlay = undefined;
        this.answerOpen = false;
        if (this.input.keyboard) this.input.keyboard.enabled = true;
        void this.submitHonestAnswer(answer);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        overlay.remove();
        this.answerOverlay = undefined;
        this.answerOpen = false;
        if (this.input.keyboard) this.input.keyboard.enabled = true;
        this.canChoose = true;
      }
    });
    panel.append(prompt, input);
    overlay.append(panel);
    document.querySelector('#app')?.append(overlay);
    this.answerOverlay = overlay;
    input.focus();
  }

  private async submitHonestAnswer(answer: string): Promise<void> {
    const token = this.lifecycleToken;
    this.questionText.setText('JUDGE: considering your answer...');
    const question = this.question?.question ?? '';
    const judged = await judgeBossAnswer(question, answer, this.runState, this.runState.history);
    if (!this.scene.isActive() || token !== this.lifecycleToken) return;
    this.setSource(judged.source);
    this.finishMove(`JUDGE: ${judged.reaction}`, judged.impression);
  }

  private blameWifi(): void {
    this.canChoose = false;
    const b = BALANCE.boss;
    if (Math.random() < b.wifiGoodChance) this.finishMove('The Judge has seen worse venue WiFi. Somehow, that lands.', b.wifiGoodImpression);
    else {
      this.confidence = Math.max(0, this.confidence - b.wifiBadConfidence);
      this.finishMove('The Judge points at the router. It is, in fact, working.', b.wifiBadImpression);
    }
  }

  private finishMove(playerLine: string, impressionDelta: number): void {
    sfx.play('bossHit');
    this.cameras.main.shake(70, 0.002);
    this.impression = Math.max(0, this.impression + impressionDelta);
    const b = BALANCE.boss;
    const cost = Math.max(b.counterattackBase,
      b.counterattackBase + this.runState.bugs * b.counterattackPerBug + this.runState.cutFeatures.length * b.counterattackPerCutFeature);
    this.confidence = Math.max(0, this.confidence - cost);
    const followup = this.question?.followup ?? 'What would you change with one more hour?';
    this.round += 1;
    this.updateBars();
    this.typeText(`${playerLine}\nJUDGE: ${followup}  Confidence -${cost}.`, () => {
      if (this.impression >= b.winningImpression) this.endBattle();
      else if (this.confidence <= b.losingConfidence) this.endBattle();
      else if (this.round > b.maxRounds) this.endBattle();
      else void this.loadQuestion();
    });
  }

  private endBattle(): void {
    if (this.impression >= BALANCE.boss.winningImpression) sfx.play('win');
    const rank = RANKS.find((item) => this.impression >= item.minimum)!;
    this.scene.start('RecapScene', {
      rank: { rank: rank.rank, title: rank.title },
      impression: Math.round(this.impression),
      confidence: Math.round(this.confidence),
      state: {
        ...this.runState,
        cutFeatures: [...this.runState.cutFeatures],
        history: [...this.runState.history],
      },
    });
  }

  private updateBars(): void {
    this.impressionText.setText(`IMPRESSION ${Math.round(this.impression)}/100`);
    this.confidenceText.setText(`CONFIDENCE ${Math.round(this.confidence)}/100`);
    this.impressionFill.setSize(100 * Phaser.Math.Clamp(this.impression / 100, 0, 1), 5);
    this.confidenceFill.setSize(96 * Phaser.Math.Clamp(this.confidence / 100, 0, 1), 5);
  }

  private setSource(source: ApiSource): void {
    this.debugTag?.setText(source === 'ai' ? 'AI' : 'FALLBACK');
  }

  private typeText(message: string, done?: () => void): void {
    this.typeTimer?.remove(false);
    const token = ++this.typeToken;
    this.questionText.setText('');
    let index = 0;
    this.typeTimer = this.time.addEvent({
      delay: 18,
      repeat: Math.max(0, message.length - 1),
      callback: () => {
        if (token !== this.typeToken) return;
        index += 1;
        this.questionText.setText(message.slice(0, index));
        if (index >= message.length) done?.();
      },
    });
  }

  private crashLine(): string {
    const lines = [
      'The loading spinner is now the main character.',
      'A stack trace appears where the product should be.',
      'The demo exits stage left and takes the build with it.',
    ];
    return lines[Math.floor(Math.random() * lines.length)]!;
  }

  private restartFight(): void {
    this.scene.restart({ finalGameState: this.runState });
  }
}
