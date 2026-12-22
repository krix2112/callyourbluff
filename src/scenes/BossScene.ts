import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { BALANCE, DEBUG } from '../data/balance';
import { gameState, type HistoryEntry } from '../state/gameState';
import { bossQuestion, judgeBossAnswer, type ApiSource, type BossQuestion } from '../systems/aiClient';
import { attachCrtHotkey, floatingText, hitStop, shakeCamera, spawnBurst, spawnConfetti, spawnSparkles, wipeToScene } from '../systems/juice';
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
  score?: number;
  maxCombo?: number;
  modifierName?: string;
  dailySeed?: string | null;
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
  private phase: 1 | 2 | 3 = 1;
  private isSecretVc = false;
  private question?: BossQuestion;
  private prefetchedQuestion?: Promise<BossQuestion>;
  private canChoose = false;
  private answerOpen = false;
  private impressionFill!: Phaser.GameObjects.Rectangle;
  private confidenceFill!: Phaser.GameObjects.Rectangle;
  private impressionText!: Phaser.GameObjects.Text;
  private confidenceText!: Phaser.GameObjects.Text;
  private roundText!: Phaser.GameObjects.Text;
  private phaseText!: Phaser.GameObjects.Text;
  private questionText!: Phaser.GameObjects.Text;
  private arenaBg!: Phaser.GameObjects.Graphics;
  private judgeSprite!: Phaser.GameObjects.Image;
  private playerSprite!: Phaser.GameObjects.Image;
  private menuTexts: Phaser.GameObjects.Text[] = [];
  private debugTag?: Phaser.GameObjects.Text;
  private typeTimer?: Phaser.Time.TimerEvent;
  private typeToken = 0;
  private answerOverlay?: HTMLDivElement;
  private keyHandler!: (event: KeyboardEvent) => void;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private lifecycleToken = 0;
  private ending = false;

  constructor() { super('BossScene'); }

  create(data: BossSceneData = {}): void {
    configurePixelScene(this);
    attachCrtHotkey(this);
    this.time.timeScale = 1;
    this.lifecycleToken += 1;
    this.ending = false;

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
      score: given.score ?? gameState.score,
      maxCombo: given.maxCombo ?? gameState.maxCombo,
      modifierName: given.modifierName ?? gameState.modifier.name,
      dailySeed: given.dailySeed ?? gameState.dailySeed,
    } : {
      playerName: gameState.playerName,
      progress: gameState.progress,
      energy: gameState.energy,
      morale: gameState.morale,
      bugs: gameState.bugs,
      clock: gameState.clock,
      cutFeatures: [...gameState.cutFeatures],
      history: [...gameState.history],
      score: gameState.score,
      maxCombo: gameState.maxCombo,
      modifierName: gameState.modifier.name,
      dailySeed: gameState.dailySeed,
    };

    // Secret ending trigger: 95+ progress and 0 bugs summons the VC cameo!
    this.isSecretVc = this.runState.progress >= BALANCE.boss.secretProgressThreshold && this.runState.bugs === 0;
    gameState.secretEnding = this.isSecretVc;

    this.impression = Math.min(BALANCE.boss.startingImpressionCap, BALANCE.boss.startingImpression + this.runState.progress * BALANCE.boss.impressionPerProgress);
    this.confidence = Math.min(BALANCE.boss.confidenceCap,
      BALANCE.boss.startingConfidence + this.runState.morale * BALANCE.boss.confidencePerMorale + this.runState.energy * BALANCE.boss.confidencePerEnergy);
    this.round = 1;
    this.selected = 0;
    this.phase = this.computePhase();
    this.question = undefined;
    this.prefetchedQuestion = undefined;
    this.canChoose = false;
    this.answerOpen = false;
    sfx.attach(this, 310, 18);
    sfx.startBossMusic(this.phase);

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
    const onBlur = (): void => sfx.stopBossMusic();
    const onFocus = (): void => { if (this.scene.isActive() && !this.ending) sfx.startBossMusic(this.phase); };
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    window.addEventListener('keydown', this.keyHandler, true);
    this.events.once('shutdown', () => {
      this.time.timeScale = 1;
      if (this.input.keyboard) this.input.keyboard.enabled = true;
      sfx.stopBossMusic();
      this.typeTimer?.remove(false);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('keydown', this.keyHandler, true);
      this.answerOverlay?.remove();
      this.answerOverlay = undefined;
    });

    if (this.isSecretVc) {
      this.playSecretVcIntro();
    } else {
      void this.loadQuestion();
    }
  }

  private playSecretVcIntro(): void {
    sfx.play('secretWin');
    spawnConfetti(this, 160, 26, 30);
    this.typeText(`GOLDEN VC CAMEO: "${this.runState.playerName}, 95+ progress and ZERO bugs?! Forget the demo — pick your valuation!"`, () => {
      this.time.delayedCall(1200, () => this.endBattle(true));
    });
  }

  update(): void {
    if (!this.canChoose || this.answerOpen || this.ending) return;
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

  private computePhase(): 1 | 2 | 3 {
    if (this.impression >= BALANCE.boss.phase3Impression) return 3;
    if (this.impression >= BALANCE.boss.phase2Impression) return 2;
    return 1;
  }

  private paintArenaBackdrop(): void {
    const sky = this.isSecretVc ? 0x3b2c12
      : this.phase === 3 ? 0x3d1926
        : this.phase === 2 ? 0x2d1e3e : 0x1c2c3d;
    const floor = this.isSecretVc ? 0x573f18
      : this.phase === 3 ? 0x522130
        : this.phase === 2 ? 0x3b2752 : 0x25394b;
    const stripe = this.isSecretVc ? 0xffcd75
      : this.phase === 3 ? 0xb13e53
        : this.phase === 2 ? 0x5d275d : 0x334a5f;

    this.arenaBg.clear();
    this.arenaBg.fillStyle(sky).fillRect(0, 0, 320, 114);
    this.arenaBg.fillStyle(floor).fillRect(0, 92, 320, 22);
    this.arenaBg.fillStyle(stripe).fillRect(0, 110, 320, 4);
    for (let x = 0; x < 320; x += 16) {
      this.arenaBg.lineStyle(1, stripe, 0.45).lineBetween(x, 0, x, 110);
    }
    // Visible question card container
    this.arenaBg.fillStyle(0x1a1c2c).fillRect(0, 114, 320, 66);
    this.arenaBg.fillStyle(this.isSecretVc ? 0xffcd75 : 0x94b0c2).fillRect(4, 116, 312, 60);
    this.arenaBg.fillStyle(0x121b27).fillRect(6, 118, 308, 56);
    this.arenaBg.lineStyle(1, 0x566c86).lineBetween(6, 144, 314, 144);
  }

  private drawArena(): void {
    this.cameras.main.setBackgroundColor('#111827');
    this.arenaBg = this.add.graphics().setDepth(0);
    this.paintArenaBackdrop();

    const heading = this.isSecretVc ? 'SECRET: VC CAMEO' : 'DEMO DAY: THE JUDGE';
    this.add.text(160, 2, heading, {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: this.isSecretVc ? '#a7f070' : '#ffcd75',
    }).setOrigin(0.5, 0).setDepth(4);

    this.judgeSprite = this.add.image(258, 62, this.isSecretVc ? TEXTURES.vcJudge : TEXTURES.judge).setDepth(2).setScale(2);
    this.tweens.add({ targets: this.judgeSprite, y: 59, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.text(200, 15, this.isSecretVc ? 'GOLDEN VC' : 'THE JUDGE', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffffff' }).setDepth(4);

    this.playerSprite = this.add.image(56, 72, TEXTURES.playerBack).setDepth(2).setScale(2);
    this.add.text(14, 88, this.runState.playerName.slice(0, 8), { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#a7f070' }).setDepth(4);
  }

  private drawHud(): void {
    this.impressionText = this.add.text(200, 25, '', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffcd75' }).setDepth(4);
    this.add.rectangle(250, 37, 100, 7, 0x0c1320).setStrokeStyle(1, 0x566c86).setDepth(3);
    this.impressionFill = this.add.rectangle(200, 37, 0, 5, 0xffcd75).setOrigin(0, 0.5).setDepth(4);

    this.confidenceText = this.add.text(14, 98, '', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#a7f070' }).setDepth(4);
    this.add.rectangle(62, 108, 96, 7, 0x0c1320).setStrokeStyle(1, 0x566c86).setDepth(3);
    this.confidenceFill = this.add.rectangle(14, 108, 0, 5, 0xa7f070).setOrigin(0, 0.5).setDepth(4);

    this.roundText = this.add.text(10, 13, '', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#73eff7' }).setDepth(4);
    this.phaseText = this.add.text(10, 23, `PHASE ${this.phase}/3`, { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ef7d57' }).setDepth(4);
    this.roundText.setText(`RND ${this.round}/${BALANCE.boss.maxRounds}`);
    if (DEBUG) this.debugTag = this.add.text(308, 5, 'FALLBACK', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#8391a3' }).setOrigin(1, 0).setDepth(8);
    this.updateBars(true);
  }

  private drawMenu(): void {
    this.questionText = this.add.text(11, 121, '', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f4f4f4', wordWrap: { width: 298 }, lineSpacing: 1,
    }).setDepth(5);
    const positions = [
      { x: 10, y: 147 }, { x: 165, y: 147 }, { x: 10, y: 161 }, { x: 165, y: 161 },
    ];
    this.menuTexts = MENU_OPTIONS.map((_option, index) => {
      const position = positions[index]!;
      const text = this.add.text(position.x, position.y, '', {
        fontFamily: 'Press Start 2P', fontSize: '8px', color: '#cbd6e2', backgroundColor: '#1d2b3a', padding: { x: 2, y: 1 },
      }).setDepth(6).setInteractive({ useHandCursor: true });
      text.on('pointerdown', () => { if (this.canChoose && !this.ending) { this.select(index); this.confirm(); } });
      text.on('pointerover', () => { if (this.canChoose && !this.ending) this.select(index); });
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
    if (!this.scene.isActive() || token !== this.lifecycleToken || this.ending) return;
    this.setSource(this.question.source);
    this.typeText(`JUDGE: ${this.runState.playerName}, ${this.question.question}`, () => {
      this.canChoose = true;
      this.refreshMenu();
      this.prefetchedQuestion = bossQuestion(this.runState, this.runState.history);
    });
    this.roundText.setText(`RND ${this.round}/${BALANCE.boss.maxRounds}`);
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
      text.setColor(index === this.selected ? '#ffcd75' : '#94b0c2');
      text.setBackgroundColor(index === this.selected ? '#29366f' : '#1d2b3a');
      text.setAlpha(this.canChoose ? 1 : 0.6);
    }
  }

  private confirm(): void {
    if (!this.canChoose || this.answerOpen || this.ending) return;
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
      this.playDamageOnPlayer();
      this.finishMove(`The live demo crashes. ${this.crashLine()}`, 0);
    } else {
      this.playPlayerAttack();
      this.finishMove('The demo lands cleanly. The Judge gives a slow, approving nod.', BALANCE.boss.liveDemoImpression);
    }
  }

  private explainAi(): void {
    this.canChoose = false;
    const b = BALANCE.boss;
    const variance = Math.floor(Math.random() * (b.explainVariance * 2 + 1)) - b.explainVariance;
    const bonus = this.runState.progress > b.explainHighProgressThreshold ? b.explainHighProgressBonus : 0;
    this.playPlayerAttack();
    this.finishMove('You explain the AI pipeline without claiming it is magic.', b.explainImpression + variance + bonus);
  }

  private openAnswerInput(): void {
    this.canChoose = false;
    this.answerOpen = true;
    if (this.input.keyboard) this.input.keyboard.enabled = false;
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:absolute;inset:0;z-index:1001;display:grid;place-items:center;background:#080d16a8;font-family:"Press Start 2P";';
    const panel = document.createElement('div');
    panel.style.cssText = 'box-sizing:border-box;width:min(860px,94%);padding:26px;border:6px solid #94b0c2;background:#1a1c2c;color:#fff;box-shadow:6px 6px #080d16;';
    const prompt = document.createElement('p');
    prompt.textContent = 'Answer honestly (max 120 chars):';
    prompt.style.cssText = 'font:16px "Press Start 2P";margin:0 0 18px;color:#ffcd75;line-height:1.4;';
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 120;
    input.placeholder = 'Explain what you built and learned...';
    input.style.cssText = 'box-sizing:border-box;width:100%;padding:16px;background:#0f1722;border:2px solid #94b0c2;color:#fff;font:16px "Press Start 2P";';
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
    if (!this.scene.isActive() || token !== this.lifecycleToken || this.ending) return;
    this.setSource(judged.source);
    if (judged.impression > 5) this.playPlayerAttack();
    else this.playDamageOnPlayer();
    this.finishMove(`JUDGE: ${judged.reaction}`, judged.impression);
  }

  private blameWifi(): void {
    this.canChoose = false;
    const b = BALANCE.boss;
    if (Math.random() < b.wifiGoodChance) {
      this.playPlayerAttack();
      this.finishMove('The Judge has seen worse venue WiFi. Somehow, that lands.', b.wifiGoodImpression);
    } else {
      this.confidence = Math.max(0, this.confidence - b.wifiBadConfidence);
      this.playDamageOnPlayer();
      this.finishMove('The Judge points at the router. It is, in fact, working.', b.wifiBadImpression);
    }
  }

  private playPlayerAttack(): void {
    spawnSparkles(this, this.judgeSprite.x, this.judgeSprite.y);
    this.tweens.add({ targets: this.playerSprite, x: 76, duration: 90, yoyo: true });
    this.tweens.add({ targets: this.judgeSprite, x: 266, duration: 75, yoyo: true, repeat: 1 });
    this.judgeSprite.setTintFill(0xf4f4f4);
    this.time.delayedCall(90, () => this.judgeSprite.clearTint());
    hitStop(this, 60);
  }

  private playDamageOnPlayer(): void {
    sfx.play('crash');
    shakeCamera(this, 'heavy');
    this.tweens.add({ targets: this.playerSprite, x: 46, duration: 80, yoyo: true, repeat: 1 });
    this.playerSprite.setTintFill(0xef7d57);
    this.time.delayedCall(140, () => this.playerSprite.clearTint());
  }

  private playJudgeAttack(): void {
    const color = this.phase === 3 ? 0xb13e53 : this.phase === 2 ? 0xef7d57 : 0xffcd75;
    const count = this.phase === 3 ? 18 : this.phase === 2 ? 12 : 8;
    const beam = this.add.rectangle(240, 68, 22, 6, color).setDepth(7);
    this.tweens.add({
      targets: beam,
      x: 60,
      scaleY: this.phase === 3 ? 2.4 : 1.2,
      duration: 240,
      onComplete: () => {
        beam.destroy();
        spawnBurst(this, 58, 70, [color, 0xf4f4f4], count, 22);
      },
    });
  }

  private finishMove(playerLine: string, impressionDelta: number): void {
    sfx.play('bossHit');
    shakeCamera(this, 'light');
    this.impression = Math.max(0, this.impression + impressionDelta);
    if (impressionDelta !== 0) {
      floatingText(this, 250, 42, `${impressionDelta > 0 ? '+' : ''}${impressionDelta} IMP`, impressionDelta > 0 ? '#a7f070' : '#ef7d57');
    }

    const nextPhase = this.computePhase();
    if (nextPhase !== this.phase) {
      this.phase = nextPhase;
      sfx.play('phaseChange');
      sfx.startBossMusic(this.phase);
      this.paintArenaBackdrop();
      this.phaseText.setText(`PHASE ${this.phase}/3`).setColor(this.phase === 3 ? '#b13e53' : '#ffcd75');
      floatingText(this, 160, 56, `PHASE ${this.phase}!`, '#ffcd75', 40);
      spawnBurst(this, 160, 56, [0xffcd75, 0xef7d57, 0xf4f4f4], 16, 40);
      shakeCamera(this, 'boss');
    }

    const b = BALANCE.boss;
    const cost = Math.max(b.counterattackBase,
      b.counterattackBase + this.runState.bugs * b.counterattackPerBug + this.runState.cutFeatures.length * b.counterattackPerCutFeature);
    this.confidence = Math.max(0, this.confidence - cost);
    this.playJudgeAttack();
    floatingText(this, 60, 52, `-${cost} CONF`, '#ef7d57');

    const followup = this.question?.followup ?? 'What would you change with one more hour?';
    this.round += 1;
    this.updateBars(false);
    this.typeText(`${playerLine}\nJUDGE: ${followup}  Conf -${cost}.`, () => {
      if (this.impression >= b.winningImpression) this.endBattle(false);
      else if (this.confidence <= b.losingConfidence) this.endBattle(false);
      else if (this.round > b.maxRounds) this.endBattle(false);
      else void this.loadQuestion();
    });
  }

  private endBattle(secret: boolean): void {
    if (this.ending) return;
    this.ending = true;
    sfx.stopBossMusic();

    const won = secret || this.impression >= BALANCE.boss.impressionMidRankThreshold;
    if (secret) sfx.play('secretWin');
    else if (won) sfx.play('win');
    else sfx.play('lose');

    const rank = secret
      ? { rank: 'S+', title: 'SHIPPED TO PRODUCTION' }
      : RANKS.find((item) => this.impression >= item.minimum)!;

    const recapData = {
      rank: { rank: rank.rank, title: rank.title },
      impression: Math.round(secret ? 100 : this.impression),
      confidence: Math.round(this.confidence),
      secretEnding: secret,
      state: {
        ...this.runState,
        cutFeatures: [...this.runState.cutFeatures],
        history: [...this.runState.history],
      },
    };

    const mode = secret ? 'secret' : won ? 'win' : 'lose';
    wipeToScene(this, 'CutsceneScene', { mode, nextScene: 'RecapScene', nextData: recapData });
  }

  private updateBars(instant: boolean): void {
    this.impressionText.setText(`IMP ${Math.round(this.impression)}/100`);
    this.confidenceText.setText(`CONF ${Math.round(this.confidence)}/100`);
    const impW = 100 * Phaser.Math.Clamp(this.impression / 100, 0, 1);
    const confW = 96 * Phaser.Math.Clamp(this.confidence / 100, 0, 1);
    if (instant) {
      this.impressionFill.setSize(impW, 5);
      this.confidenceFill.setSize(confW, 5);
    } else {
      this.tweens.add({ targets: this.impressionFill, width: impW, displayWidth: impW, duration: 240, ease: 'Quad.easeOut' });
      this.tweens.add({ targets: this.confidenceFill, width: confW, displayWidth: confW, duration: 240, ease: 'Quad.easeOut' });
    }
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
      delay: 16,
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
    sfx.stopBossMusic();
    this.scene.restart({ finalGameState: this.runState });
  }
}
