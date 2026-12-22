import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { INTRO_CARDS } from '../data/content';
import { gameState } from '../state/gameState';
import { attachCrtHotkey, spawnConfetti, spawnSparkles, wipeToScene } from '../systems/juice';
import { createPlaceholderTextures, TEXTURES } from '../systems/placeholderArt';
import { sfx } from '../systems/sfx';

export interface CutsceneCard {
  title: string;
  line: string;
  accent: string;
}

export interface CutsceneData {
  mode?: 'intro' | 'win' | 'lose' | 'secret';
  cards?: CutsceneCard[];
  nextScene?: string;
  nextData?: object;
}

export class CutsceneScene extends Phaser.Scene {
  private cards: CutsceneCard[] = [];
  private index = 0;
  private nextScene = 'GameScene';
  private nextData?: object;
  private titleText!: Phaser.GameObjects.Text;
  private bodyText!: Phaser.GameObjects.Text;
  private counterText!: Phaser.GameObjects.Text;
  private accentBar!: Phaser.GameObjects.Rectangle;
  private advancing = false;

  constructor() { super('CutsceneScene'); }

  create(data: CutsceneData = {}): void {
    configurePixelScene(this);
    attachCrtHotkey(this);
    createPlaceholderTextures(this);
    sfx.attach(this, 310, 4);
    this.advancing = false;
    this.index = 0;

    const mode = data.mode ?? 'intro';
    this.nextScene = data.nextScene ?? (mode === 'intro' ? 'GameScene' : 'RecapScene');
    this.nextData = data.nextData;

    if (data.cards && data.cards.length > 0) {
      this.cards = data.cards;
    } else if (mode === 'secret') {
      this.cards = [
        { title: 'WAIT... WHO IS THAT?', line: `95+ progress and ZERO bugs! A golden VC walks onto the stage looking right at ${gameState.playerName}.`, accent: '#ffcd75' },
        { title: 'TERM SHEET DROPPED', line: '"This actually runs offline AND has zero bugs. Ship it to production tonight — we\'re wiring the seed round!"', accent: '#a7f070' },
      ];
    } else if (mode === 'win') {
      this.cards = [
        { title: 'STANDING OVATION!', line: `${gameState.playerName} survives the grilling! The Judge puts down the clipboard and smiles.`, accent: '#a7f070' },
        { title: 'DEMO DAY CHAMPION', line: 'Pizza is warm, WiFi held together, and your team is heading to the winner\'s podium!', accent: '#ffcd75' },
      ];
    } else if (mode === 'lose') {
      this.cards = [
        { title: 'SPINNER OF DOOM', line: `The live demo froze right on ${gameState.playerName}'s favorite slide. The room goes painfully quiet.`, accent: '#ef7d57' },
        { title: 'WE LEARNED A LOT!', line: 'Even after a tough pitch, every hackathon run drops hard-won lessons for the next build.', accent: '#41a6f6' },
      ];
    } else {
      this.cards = INTRO_CARDS.map((card) => ({
        title: card.title,
        line: card.line.replaceAll('{NAME}', gameState.playerName),
        accent: card.accent,
      }));
    }

    const bg = mode === 'secret' ? '#241a0d' : mode === 'lose' ? '#1e1118' : mode === 'win' ? '#0f1f1a' : '#0d1220';
    this.cameras.main.setBackgroundColor(bg);

    // Decorative pixel frame
    this.add.rectangle(160, 90, 296, 148, 0x1a1c2c).setStrokeStyle(2, 0x94b0c2).setDepth(2);
    this.accentBar = this.add.rectangle(160, 24, 288, 6, 0xffcd75).setDepth(3);

    const mascot = mode === 'secret' ? TEXTURES.vcJudge
      : mode === 'win' ? TEXTURES.player
        : mode === 'lose' ? TEXTURES.judge
          : TEXTURES.player;
    const sprite = this.add.image(160, 56, mascot).setScale(mode === 'secret' || mode === 'lose' ? 1.5 : 2).setDepth(4);
    this.tweens.add({ targets: sprite, y: 52, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    if (mode === 'win' || mode === 'secret') {
      spawnConfetti(this, 160, 32, 24);
    }

    this.titleText = this.add.text(160, 82, '', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffcd75', align: 'center',
    }).setOrigin(0.5).setDepth(5);

    this.bodyText = this.add.text(160, 110, '', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f4f4f4',
      align: 'center', wordWrap: { width: 268 }, lineSpacing: 4,
    }).setOrigin(0.5).setDepth(5);

    this.counterText = this.add.text(160, 148, '', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#94b0c2',
    }).setOrigin(0.5).setDepth(5);

    this.add.text(160, 170, 'SPACE/CLICK: NEXT    ESC: SKIP', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#73eff7',
    }).setOrigin(0.5).setDepth(5);

    this.renderCard();

    const onNext = (): void => this.nextCard();
    const onSkip = (): void => this.finish();
    this.input.on('pointerdown', onNext);
    const kb = this.input.keyboard;
    kb?.on('keydown-SPACE', onNext);
    kb?.on('keydown-ENTER', onNext);
    kb?.on('keydown-ESC', onSkip);
    this.events.once('shutdown', () => {
      this.input.off('pointerdown', onNext);
      kb?.off('keydown-SPACE', onNext);
      kb?.off('keydown-ENTER', onNext);
      kb?.off('keydown-ESC', onSkip);
    });
  }

  private renderCard(): void {
    const card = this.cards[this.index]!;
    this.titleText.setText(card.title).setColor(card.accent);
    this.bodyText.setText(card.line);
    this.accentBar.setFillStyle(Phaser.Display.Color.HexStringToColor(card.accent).color);
    this.counterText.setText(`${this.index + 1} / ${this.cards.length}`);
    spawnSparkles(this, 160, 82);
  }

  private nextCard(): void {
    if (this.advancing) return;
    sfx.play('menu');
    this.index += 1;
    if (this.index >= this.cards.length) {
      this.finish();
    } else {
      this.renderCard();
    }
  }

  private finish(): void {
    if (this.advancing) return;
    this.advancing = true;
    sfx.play('confirm');
    wipeToScene(this, this.nextScene, this.nextData);
  }
}
