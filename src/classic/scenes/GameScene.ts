import Phaser from 'phaser';
import { configurePixelScene } from '../config/render';
import { BALANCE, DEBUG } from '../data/balance';
import { ACHIEVEMENTS, CLOCK_JOKES, PANIC_LINES, PICKUP_DEFS, RUN_MODIFIERS, SPRINT_QUESTS, type PickupKind, type RunModifier, type SprintQuestDef } from '../data/content';
import { gameState, saveLifetimeBrews } from '../state/gameState';
import { EventManager } from '../systems/EventManager';
import { judgeAction, resetAiQueueForNewRun, type CrisisEvent } from '../systems/aiClient';
import { attachCrtHotkey, floatingText, hitStop, shakeCamera, spawnBugSplat, spawnConfetti, spawnSparkles, wipeToScene } from '../systems/juice';
import { createPlaceholderTextures, TEXTURES } from '../systems/placeholderArt';
import { createSeededRng } from '../systems/rng';
import { sfx } from '../systems/sfx';
import { saveUnlockedAchievement } from '../systems/storage';
import { EventPopup } from '../ui/EventPopup';
import { Hud } from '../ui/Hud';
import { MinigameOverlay, type MinigameOutcome, type StationId } from '../ui/MinigameOverlay';
import { ModifierOverlay } from '../ui/ModifierOverlay';
import { QaCheatOverlay } from '../ui/QaCheatOverlay';

interface Station {
  id: StationId;
  label: string;
  action: string;
  x: number;
  y: number;
  width: number;
  height: number;
  object: Phaser.GameObjects.Image;
  labelText: Phaser.GameObjects.Text;
  prompt: Phaser.GameObjects.Text;
  icon: string;
  promptY: number;
  promptTween?: Phaser.Tweens.Tween;
  steam?: Phaser.GameObjects.Image;
  terminalCursor?: Phaser.GameObjects.Rectangle;
}

interface ActivePickup {
  kind: PickupKind;
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Ellipse;
  expiresAtMs: number;
}

interface FloorBug {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  turnAtMs: number;
}

const TEAMMATE_WAYPOINTS = [
  { x: 160, y: 48 },
  { x: 196, y: 58 },
  { x: 160, y: 66 },
  { x: 124, y: 58 },
] as const;

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'] as const;
const RAINBOW_COLORS = [0xb13e53, 0xef7d57, 0xffcd75, 0xa7f070, 0x41a6f6, 0x5d275d] as const;

const TEAMMATE_LINES = [
  'It works on my machine. It is my machine.',
  'I fixed one bug and unlocked three more.',
  'The deadline is just a suggestion, right?',
  'I have named this merge conflict Gerald.',
  'Coffee is just bean-shaped debugging.',
  'We are one tiny commit from greatness.',
];

const PICKUP_TEXTURE: Record<PickupKind, string> = {
  energy: TEXTURES.pickupEnergy,
  duck: TEXTURES.pickupDuck,
  pizza: TEXTURES.pickupPizza,
  stack: TEXTURES.pickupStack,
  wifi: TEXTURES.pickupWifi,
};

export class GameScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Sprite;
  private playerNameTag!: Phaser.GameObjects.Text;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private hud!: Hud;
  private stations: Station[] = [];
  private activeStation?: Station;
  private statusText?: Phaser.GameObjects.Text;
  private speechText?: Phaser.GameObjects.Text;
  private coffeeReadyAt = 0;
  private elapsedMs = 0;
  private eventElapsedMs = 0;
  private pickupElapsedMs = 0;
  private lunchCalmUntilMs = 0;
  private lunchDone = false;
  private mentorDone = false;
  private mentorOverlay?: HTMLDivElement;
  private collapsingUntil = 0;
  private collapsed = false;
  private readonly eventManager = new EventManager();
  private eventPopup?: EventPopup;
  private minigame?: MinigameOverlay;
  private modifierOverlay?: ModifierOverlay;
  private qaOverlay?: QaCheatOverlay;
  private eventLoading = false;
  private eventPrefetchStarted = false;
  private tabPaused = false;
  private runToken = 0;
  private ignoreNextDelta = false;
  private transitioning = false;
  private facing: 'up' | 'down' | 'left' | 'right' = 'down';
  private finalWarningShown = false;
  private finalVignette?: Phaser.GameObjects.Graphics;
  private finalBanner?: Phaser.GameObjects.Text;
  private rng: () => number = Math.random;
  private activePickups: ActivePickup[] = [];
  private activeQuest?: SprintQuestDef;
  private questProgress = 0;
  private questPoolIndex = 0;
  private questOrder: SprintQuestDef[] = [];
  private clockHands?: Phaser.GameObjects.Graphics;
  private windowSky?: Phaser.GameObjects.Graphics;
  private roomTint?: Phaser.GameObjects.Rectangle;
  private energyVignette?: Phaser.GameObjects.Graphics;
  private teammateWaypointIdx = 0;
  private teammatePauseUntil = 0;
  private emoteBubble?: Phaser.GameObjects.Text;
  private mentorSprite?: Phaser.GameObjects.Image;
  private floorBugs: FloorBug[] = [];
  private bugSpawnElapsedMs = 0;
  private moraleSparkleMs = 0;
  private propAnimMs = 0;
  private propAlt = false;
  private lavaLamp?: Phaser.GameObjects.Image;
  private lavaGlow?: Phaser.GameObjects.Ellipse;
  private serverRack?: Phaser.GameObjects.Image;
  private panicReadyAtMs = 0;
  private clockClicks = 0;
  private konamiIndex = 0;
  private trailTimerMs = 0;
  private trailColorIdx = 0;
  private konamiListener?: (event: KeyboardEvent) => void;

  constructor() { super('GameScene'); }

  create(): void {
    configurePixelScene(this);
    attachCrtHotkey(this);
    this.time.timeScale = 1;
    gameState.reset();
    resetAiQueueForNewRun();
    this.rng = gameState.dailySeed ? createSeededRng(`run-${gameState.dailySeed}`) : Math.random;
    this.elapsedMs = 0;
    this.eventElapsedMs = 0;
    this.pickupElapsedMs = 6000;
    this.lunchCalmUntilMs = 0;
    this.lunchDone = false;
    this.mentorDone = false;
    this.collapsingUntil = 0;
    this.collapsed = false;
    this.tabPaused = false;
    this.ignoreNextDelta = false;
    this.transitioning = false;
    this.facing = 'down';
    this.finalWarningShown = false;
    this.finalVignette = undefined;
    this.finalBanner = undefined;
    this.activePickups = [];
    this.floorBugs = [];
    this.teammateWaypointIdx = 0;
    this.teammatePauseUntil = 0;
    this.mentorSprite = undefined;
    this.emoteBubble = undefined;
    this.bugSpawnElapsedMs = 0;
    this.moraleSparkleMs = 0;
    this.panicReadyAtMs = 0;
    this.clockClicks = 0;
    this.konamiIndex = 0;
    this.trailTimerMs = 0;
    this.runToken += 1;
    this.eventManager.reset();
    this.initQuests();

    sfx.attach(this, 310, 18);
    createPlaceholderTextures(this);
    this.createAnimations();
    this.drawRoom();
    this.createStations();
    this.playerShadow = this.add.ellipse(40, 50, 14, 5, 0x0a1019, 0.45).setDepth(4);
    this.player = this.add.sprite(40, 42, TEXTURES.player).setDepth(5);
    this.playerNameTag = this.add.text(40, 30, gameState.playerName, {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#d9e8f7', backgroundColor: '#111827', padding: { x: 2, y: 1 },
    }).setOrigin(0.5, 1).setDepth(8);
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,E,P,F2,F3,F4') as Record<string, Phaser.Input.Keyboard.Key>;
    this.hud = new Hud(this);

    this.input.keyboard?.on('keydown-F3', this.jumpToBoss, this);
    this.input.keyboard?.on('keydown-F4', this.triggerEvent, this);
    this.input.keyboard?.on('keydown-F2', this.jumpClockForward, this);
    this.input.keyboard?.on('keydown-P', this.triggerPanicButton, this);
    if (DEBUG) this.input.keyboard?.on('keydown-F10', this.toggleQaCheat, this);
    this.konamiListener = (event) => this.handleKonamiKey(event);
    window.addEventListener('keydown', this.konamiListener);
    window.addEventListener('blur', this.onTabBlur);
    window.addEventListener('focus', this.onTabFocus);
    this.events.once('shutdown', () => {
      this.time.timeScale = 1;
      if (this.input.keyboard) this.input.keyboard.enabled = true;
      this.input.keyboard?.off('keydown-F3', this.jumpToBoss, this);
      this.input.keyboard?.off('keydown-F4', this.triggerEvent, this);
      this.input.keyboard?.off('keydown-F2', this.jumpClockForward, this);
      this.input.keyboard?.off('keydown-P', this.triggerPanicButton, this);
      if (DEBUG) this.input.keyboard?.off('keydown-F10', this.toggleQaCheat, this);
      if (this.konamiListener) window.removeEventListener('keydown', this.konamiListener);
      window.removeEventListener('blur', this.onTabBlur);
      window.removeEventListener('focus', this.onTabFocus);
      this.eventManager.reset();
      this.eventPopup?.destroy();
      this.eventPopup = undefined;
      this.minigame?.destroy();
      this.minigame = undefined;
      this.modifierOverlay?.destroy();
      this.modifierOverlay = undefined;
      this.qaOverlay?.destroy();
      this.qaOverlay = undefined;
      this.mentorOverlay?.remove();
      this.mentorOverlay = undefined;
      this.clearPickups();
      this.clearFloorBugs();
      this.mentorSprite?.destroy();
      this.mentorSprite = undefined;
      this.emoteBubble?.destroy();
      this.emoteBubble = undefined;
    });

    this.openModifierPicker();
  }

  private openModifierPicker(): void {
    const shuffled = [...RUN_MODIFIERS].sort(() => this.rng() - 0.5);
    const choices = shuffled.slice(0, 3);
    if (this.input.keyboard) {
      this.input.keyboard.resetKeys();
      this.input.keyboard.enabled = false;
    }
    this.modifierOverlay = new ModifierOverlay(choices, gameState.dailySeed, (mod: RunModifier) => {
      this.modifierOverlay = undefined;
      gameState.modifier = mod;
      if (this.input.keyboard) {
        this.input.keyboard.enabled = true;
        this.input.keyboard.resetKeys();
      }
      this.hud.showToast('MODIFIER ACTIVE', `${mod.name} (x${mod.scoreMult.toFixed(2)})`, '#ffcd75');
      this.updateHud();
    });
  }

  update(_time: number, delta: number): void {
    if (!this.scene.isActive()) return;
    if (this.tabPaused) return;
    if (this.ignoreNextDelta) { this.ignoreNextDelta = false; delta = 0; }
    const paused = Boolean(this.eventPopup || this.eventLoading || this.minigame || this.modifierOverlay || this.mentorOverlay || this.qaOverlay);
    if (!paused) this.updateClock(delta);
    if (this.elapsedMs >= BALANCE.roundDurationMs) { this.jumpToBoss(); return; }
    this.updateFinalWarning();

    if (paused) { this.updateHud(); return; }

    this.checkMilestones();
    this.updatePickups(delta);
    this.updateLivingWorld(delta);

    if (this.collapsed) {
      if (this.time.now >= this.collapsingUntil) {
        this.collapsed = false;
        gameState.applyDelta({ energy: BALANCE.collapseEnergyReset });
        if (gameState.hitZeroEnergy && !gameState.recoveredFromZero) {
          gameState.recoveredFromZero = true;
          this.unlockAchievement('survivor');
        }
        this.statusText?.destroy();
        this.statusText = undefined;
        floatingText(this, this.player.x, this.player.y - 12, 'RECOVERED!', '#a7f070');
      }
      this.updateHud();
      return;
    }

    const oldX = this.player.x;
    const oldY = this.player.y;
    this.movePlayer(delta);
    const moving = Math.abs(this.player.x - oldX) + Math.abs(this.player.y - oldY) > 0.01;
    if (moving) {
      this.player.play(`player-${this.facing}`, true);
      if (gameState.rainbowTrail) {
        this.trailTimerMs += delta;
        if (this.trailTimerMs >= 55) {
          this.trailTimerMs = 0;
          const color = RAINBOW_COLORS[this.trailColorIdx % RAINBOW_COLORS.length]!;
          this.trailColorIdx += 1;
          const dot = this.add.rectangle(Math.round(this.player.x), Math.round(this.player.y + 6), 4, 3, color, 0.9).setDepth(3);
          this.tweens.add({ targets: dot, alpha: 0, duration: 480, onComplete: () => dot.destroy() });
        }
      }
    } else {
      this.player.anims.stop();
      this.player.setTexture(this.playerTexture(this.facing, 0));
    }
    this.playerShadow.setPosition(this.player.x, this.player.y + 7);
    this.playerNameTag.setPosition(this.player.x, this.player.y - 9);
    this.activeStation = this.findNearbyStation();
    this.updatePrompts();
    if (this.activeStation && Phaser.Input.Keyboard.JustDown(this.keys.E)) this.startAction(this.activeStation);
    this.updateEventSchedule(delta);
    this.updateHud();
  }

  private updateHud(): void {
    const cdSec = Math.max(0, Math.ceil((this.panicReadyAtMs - this.elapsedMs) / 1000));
    this.hud.update(this.activeQuest, this.questProgress, cdSec);
  }

  private triggerPanicButton(): void {
    if (this.eventPopup || this.eventLoading || this.minigame || this.modifierOverlay || this.mentorOverlay || this.qaOverlay) return;
    if (this.elapsedMs < this.panicReadyAtMs) {
      floatingText(this, this.player.x, this.player.y - 16, 'PANIC ON CD!', '#94b0c2');
      return;
    }
    this.panicReadyAtMs = this.elapsedMs + BALANCE.panicButton.cooldownMs;
    this.eventElapsedMs = 0;
    this.eventPrefetchStarted = false;
    gameState.panicUses += 1;
    gameState.applyDelta({ morale: BALANCE.panicButton.moraleCost });
    sfx.play('panic');
    shakeCamera(this, 'medium');
    const line = PANIC_LINES[Math.floor(this.rng() * PANIC_LINES.length)]!;
    this.hud.showToast('PANIC BUTTON!', `${line} (${BALANCE.panicButton.moraleCost}M)`, '#ef7d57');
    this.showStatus('CRISIS TIMER CLEARED!');
  }

  private handleKonamiKey(event: KeyboardEvent): void {
    if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) return;
    const expected = KONAMI[this.konamiIndex]!;
    if (event.key.toLowerCase() === expected.toLowerCase()) {
      this.konamiIndex += 1;
      if (this.konamiIndex >= KONAMI.length) {
        this.konamiIndex = 0;
        gameState.rainbowTrail = !gameState.rainbowTrail;
        sfx.play('secretWin');
        this.hud.showToast('KONAMI CODE!', gameState.rainbowTrail ? 'Rainbow trail ON!' : 'Rainbow trail OFF', '#ffcd75');
      }
    } else {
      this.konamiIndex = event.key.toLowerCase() === KONAMI[0].toLowerCase() ? 1 : 0;
    }
  }

  private currentEventIntervalMs(): number {
    const ratio = Phaser.Math.Clamp(this.elapsedMs / BALANCE.roundDurationMs, 0, 1);
    const base = Phaser.Math.Linear(BALANCE.difficulty.startEventIntervalMs, BALANCE.difficulty.endEventIntervalMs, ratio);
    return gameState.modifier.id === 'flaky-wifi' ? base * BALANCE.modifiers.flakyWifiEventRateScale : base;
  }

  private updateEventSchedule(delta: number, mayOpen = true): void {
    const remainingMs = BALANCE.roundDurationMs - this.elapsedMs;
    if (this.collapsed || remainingMs <= 20_000 || this.elapsedMs < this.lunchCalmUntilMs) return;
    const interval = this.currentEventIntervalMs();
    this.eventElapsedMs += delta;
    if (this.eventElapsedMs >= interval - 8000 && !this.eventPrefetchStarted) {
      this.eventPrefetchStarted = true;
      this.eventManager.prefetch(gameState, gameState.history);
    }
    if (this.eventElapsedMs >= interval && mayOpen) {
      this.eventElapsedMs = 0;
      this.eventPrefetchStarted = false;
      this.openNextEvent();
    }
  }

  private checkMilestones(): void {
    const ratio = this.elapsedMs / BALANCE.roundDurationMs;
    if (!this.lunchDone && ratio >= BALANCE.difficulty.lunchBreakRatio) {
      this.lunchDone = true;
      this.lunchCalmUntilMs = this.elapsedMs + BALANCE.difficulty.lunchCalmMs;
      sfx.play('lunch');
      this.spawnPickup('pizza');
      this.spawnPickup('energy');
      this.hud.showToast('LUNCH BREAK!', '14s calm + bonus pizza & drink!', '#a7f070');
      this.showStatus('LUNCH BREAK!');
    }
    if (!this.mentorDone && ratio >= BALANCE.difficulty.mentorVisitRatio) {
      this.mentorDone = true;
      this.startMentorWalkIn();
    }
  }

  private startMentorWalkIn(): void {
    this.mentorSprite?.destroy();
    this.mentorSprite = this.add.image(160, 158, TEXTURES.mentor).setDepth(6);
    floatingText(this, 160, 146, 'MENTOR!', '#73eff7');
    this.tweens.add({
      targets: this.mentorSprite,
      y: 112,
      duration: 950,
      ease: 'Sine.easeOut',
      onComplete: () => {
        if (this.scene.isActive()) this.openMentorVisit();
      },
    });
  }

  private dismissMentorSprite(): void {
    const sprite = this.mentorSprite;
    if (!sprite) return;
    this.tweens.add({
      targets: sprite,
      y: 162,
      alpha: 0,
      duration: 850,
      onComplete: () => {
        sprite.destroy();
        if (this.mentorSprite === sprite) this.mentorSprite = undefined;
      },
    });
  }

  private openMentorVisit(): void {
    if (this.mentorOverlay) return;
    sfx.play('mentor');
    if (this.input.keyboard) {
      this.input.keyboard.resetKeys();
      this.input.keyboard.enabled = false;
    }
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;background:#080d16c4;z-index:970;font-family:"Press Start 2P",monospace;color:#f4f4f4;';
    const card = document.createElement('section');
    card.style.cssText = 'box-sizing:border-box;width:min(740px,92%);padding:24px;border:6px solid #73eff7;background:#1a1c2c;box-shadow:6px 6px #080d16;';
    card.innerHTML = `<h2 style="font-size:18px;color:#ffcd75;margin:0 0 12px;">MENTOR VISIT!</h2>`
      + `<p style="font-size:12px;line-height:1.6;margin:0 0 18px;color:#d6e1ef;">"Have you considered adding blockchain AI voice mode before Demo Day?"</p>`;
    const btns = document.createElement('div');
    btns.style.cssText = 'display:grid;gap:10px;';

    const close = (cb: () => void): void => {
      overlay.remove();
      this.mentorOverlay = undefined;
      if (this.input.keyboard) {
        this.input.keyboard.enabled = true;
        this.input.keyboard.resetKeys();
      }
      cb();
      this.dismissMentorSprite();
    };

    const accept = document.createElement('button');
    accept.type = 'button';
    accept.textContent = '1. YES! (+25P, +3B, -8M, +500 PTS)';
    accept.style.cssText = 'font:11px "Press Start 2P",monospace;text-align:left;padding:12px;background:#5d275d;border:3px solid #ef7d57;color:#ffcd75;cursor:pointer;';
    accept.addEventListener('click', () => close(() => {
      gameState.mentorAccepted = true;
      gameState.applyDelta({ progress: 25, bugs: 3, morale: -8 });
      const pts = gameState.addScore(500);
      this.unlockAchievement('mentor-gambler');
      shakeCamera(this, 'medium');
      floatingText(this, this.player.x, this.player.y - 12, `+${pts} PTS!`, '#ffcd75');
      this.showStatus('BOLD SCOPE GAMBLE!');
    }));

    const polite = document.createElement('button');
    polite.type = 'button';
    polite.textContent = '2. POLITELY SKIP (+8M, -1B, +200 PTS)';
    polite.style.cssText = 'font:11px "Press Start 2P",monospace;text-align:left;padding:12px;background:#257179;border:3px solid #a7f070;color:#f4f4f4;cursor:pointer;';
    polite.addEventListener('click', () => close(() => {
      if (gameState.bugs > 0) gameState.bugsFixed += 1;
      gameState.applyDelta({ morale: 8, bugs: -1 });
      const pts = gameState.addScore(200);
      floatingText(this, this.player.x, this.player.y - 12, `+${pts} PTS`, '#a7f070');
      this.showStatus('SMART PUSHBACK!');
    }));

    btns.append(accept, polite);
    card.append(btns);
    overlay.append(card);
    document.querySelector('#app')?.append(overlay);
    this.mentorOverlay = overlay;
  }

  private triggerEvent(): void {
    if (this.eventPopup || this.eventLoading || this.minigame || this.modifierOverlay || this.mentorOverlay || this.qaOverlay || this.collapsed || BALANCE.roundDurationMs - this.elapsedMs <= 20_000) return;
    this.eventElapsedMs = 0;
    this.eventPrefetchStarted = false;
    this.openNextEvent();
  }

  private jumpClockForward(): void {
    this.elapsedMs = Math.min(BALANCE.roundDurationMs, this.elapsedMs + 60_000);
  }

  private async openNextEvent(): Promise<void> {
    if (this.eventLoading || this.eventPopup) return;
    this.eventLoading = true;
    const token = this.runToken;
    if (this.input.keyboard) this.input.keyboard.enabled = false;
    try {
      const event = await this.eventManager.nextEvent(gameState, gameState.history);
      if (!this.scene.isActive() || token !== this.runToken) return;
      sfx.play('crisisAlert');
      this.showEventPopup(event);
    } catch (error) {
      console.warn('Could not open crisis event; local fallback will be used.', error);
      this.eventLoading = false;
      if (this.input.keyboard) this.input.keyboard.enabled = true;
    }
  }

  private showEventPopup(event: CrisisEvent): void {
    this.eventLoading = false;
    this.eventPopup = new EventPopup(event, {
      submit: async (action, choiceIndex, timedOut) => {
        const previousBugs = gameState.bugs;
        if (/pizza/i.test(action)) {
          this.spawnPickup('pizza');
          this.hud.showToast('EASTER EGG!', 'A wild pizza appeared on the floor!', '#ef7d57');
        }
        const latePenalty = this.elapsedMs / BALANCE.roundDurationMs >= BALANCE.difficulty.lateBugBonusThreshold ? 1 : 0;
        const result = timedOut
          ? { story: 'The timer expired; you mash the nearest button and the laptop looks concerned.', progress: -1, energy: -2, morale: -1, bugs: latePenalty, source: 'error' as const }
          : await judgeAction(gameState, gameState.history, event, action, choiceIndex);

        if (gameState.wifiShield && (result.progress < 0 || result.energy < 0 || result.morale < 0 || result.bugs > 0)) {
          gameState.wifiShield = false;
          result.progress = Math.max(0, result.progress);
          result.energy = Math.max(0, result.energy);
          result.morale = Math.max(0, result.morale);
          result.bugs = Math.min(0, result.bugs);
          result.story = `WIFI SHIELD BLOCKED THE PENALTY! ${result.story}`;
          this.hud.showToast('WIFI SHIELD!', 'Crisis penalty absorbed!', '#73eff7');
        }

        const bugDelta = this.scaleBugDelta(result.bugs);
        gameState.applyDelta({ progress: result.progress, energy: result.energy, morale: result.morale, bugs: bugDelta });
        if (timedOut) {
          gameState.resetCombo();
        } else {
          gameState.crisesCleared += 1;
          gameState.bumpCombo();
          const pts = gameState.addScore(BALANCE.combo.crisisScore);
          floatingText(this, this.player.x, this.player.y - 16, `+${pts} PTS`, '#ffcd75');
          this.advanceQuest('crisis-2', 1);
          if (choiceIndex === undefined && result.progress >= 3 && result.source === 'ai') {
            gameState.aiPraised = true;
            this.unlockAchievement('smooth-talker');
          }
        }
        if (gameState.bugs > previousBugs) {
          sfx.play('bug');
          shakeCamera(this, 'light');
        }
        if (gameState.bugs < previousBugs) {
          gameState.bugsFixed += previousBugs - gameState.bugs;
          this.advanceQuest('fix-bugs-3', previousBugs - gameState.bugs);
        }
        gameState.history.push({ eventTitle: event.title, action, story: result.story });
        this.updateHud();
        return { ...result, bugs: bugDelta };
      },
      complete: () => {
        this.eventPopup = undefined;
        if (this.input.keyboard) this.input.keyboard.enabled = true;
        this.checkComboAchievement();
        this.checkEnergy();
      },
    });
  }

  private scaleBugDelta(raw: number): number {
    if (raw <= 0) return raw;
    return gameState.modifier.id === 'bugs-hard' ? Math.ceil(raw * BALANCE.modifiers.hardBugsMultiplier) : raw;
  }

  private drawRoom(): void {
    for (let x = 1; x < 19; x++) {
      for (let y = 2; y < 10; y++) this.add.image(x * 16 + 8, y * 16 + 8, (x + y) % 2 ? TEXTURES.floorA : TEXTURES.floorB);
      this.add.image(x * 16 + 8, 24, TEXTURES.wall).setDepth(2);
      this.add.image(x * 16 + 8, 172, TEXTURES.wall).setDepth(2);
    }
    for (let y = 2; y < 10; y++) {
      this.add.image(8, y * 16 + 8, TEXTURES.wall).setDepth(2);
      this.add.image(312, y * 16 + 8, TEXTURES.wall).setDepth(2);
    }
    for (const x of [8, 312]) for (const y of [24, 172]) this.add.image(x, y, TEXTURES.wall).setDepth(2);
    this.add.image(160, 92, TEXTURES.rug).setDepth(1);
    this.add.image(114, 24, TEXTURES.poster).setScale(1).setDepth(3);
    this.add.image(185, 24, TEXTURES.window).setScale(1).setDepth(3);
    this.windowSky = this.add.graphics().setDepth(3);
    this.roomTint = this.add.rectangle(160, 96, 320, 156, 0x29366f, 0).setDepth(17);
    this.energyVignette = this.add.graphics().setDepth(17);

    const light = this.add.graphics().setDepth(1);
    light.fillStyle(0xffcd75, 0.08).fillTriangle(170, 36, 200, 36, 224, 132);
    light.fillStyle(0x1a1c2c, 0.18).fillRect(0, 18, 6, 162).fillRect(314, 18, 6, 162).fillRect(0, 174, 320, 6);
    for (let index = 0; index < 9; index++) {
      const dust = this.add.rectangle(170 + (index * 17) % 45, 43 + (index * 11) % 35, 1, 1, 0xffcd75, 0.2 + (index % 3) * 0.15).setDepth(2);
      this.tweens.add({ targets: dust, alpha: 0.12, duration: 900 + index * 80, yoyo: true, repeat: -1 });
    }
    const clock = this.add.graphics().setDepth(3);
    clock.fillStyle(0xb8c8d7).fillCircle(42, 24, 6).lineStyle(1, 0x27384a).strokeCircle(42, 24, 5);
    const clockHit = this.add.circle(42, 24, 8, 0xffffff, 0).setDepth(19).setInteractive({ useHandCursor: true });
    clockHit.on('pointerdown', () => {
      this.clockClicks += 1;
      sfx.play('click');
      if (this.clockClicks >= 5) {
        this.clockClicks = 0;
        const joke = CLOCK_JOKES[Math.floor(this.rng() * CLOCK_JOKES.length)]!;
        sfx.play('achievement');
        this.hud.showToast('WALL CLOCK', joke, '#73eff7');
        floatingText(this, 48, 34, 'TICK TOCK!', '#73eff7');
      }
    });
    this.clockHands = this.add.graphics().setDepth(4);
    this.updateWallClock();
    this.updateDayNightCycle();

    // Decorative animated props: lava lamp + blinking server rack
    this.lavaGlow = this.add.ellipse(228, 34, 18, 12, 0xef7d57, 0.22).setDepth(2);
    this.lavaLamp = this.add.image(228, 30, TEXTURES.lavaLampA).setDepth(4);
    this.serverRack = this.add.image(294, 36, TEXTURES.serverRackA).setDepth(4);

    const cable = this.add.graphics().setDepth(2);
    cable.lineStyle(1, 0x17202c).lineBetween(20, 33, 20, 45).lineBetween(20, 45, 32, 45);
    cable.lineStyle(1, 0x17202c).lineBetween(284, 34, 284, 46).lineBetween(284, 46, 298, 46);
  }

  private updateLivingWorld(delta: number): void {
    this.updateWallClock();
    this.updateDayNightCycle();
    this.updateEnergyMood();
    this.updateTeammateWander(delta);
    this.updateFloorBugs(delta);

    this.propAnimMs += delta;
    if (this.propAnimMs >= 550) {
      this.propAnimMs = 0;
      this.propAlt = !this.propAlt;
      this.lavaLamp?.setTexture(this.propAlt ? TEXTURES.lavaLampB : TEXTURES.lavaLampA);
      this.lavaGlow?.setAlpha(this.propAlt ? 0.34 : 0.18).setFillStyle(this.propAlt ? 0xffcd75 : 0xef7d57);
      this.serverRack?.setTexture(this.propAlt ? TEXTURES.serverRackB : TEXTURES.serverRackA);
    }

    if (gameState.morale >= 85) {
      this.moraleSparkleMs += delta;
      if (this.moraleSparkleMs >= 2200) {
        this.moraleSparkleMs = 0;
        spawnConfetti(this, 60 + Math.random() * 200, 34, 6);
      }
    }
  }

  private updateWallClock(): void {
    if (!this.clockHands) return;
    const ratio = Phaser.Math.Clamp(this.elapsedMs / BALANCE.roundDurationMs, 0, 1);
    const totalMinutes = BALANCE.clockStartMinutes + (BALANCE.clockEndMinutes - BALANCE.clockStartMinutes) * ratio;
    const hourAngle = (((totalMinutes / 60) % 12) / 12) * Math.PI * 2 - Math.PI / 2;
    const minAngle = ((totalMinutes % 60) / 60) * Math.PI * 2 - Math.PI / 2;
    this.clockHands.clear();
    this.clockHands.lineStyle(1, 0x1a1c2c);
    this.clockHands.lineBetween(42, 24, Math.round(42 + Math.cos(hourAngle) * 3), Math.round(24 + Math.sin(hourAngle) * 3));
    this.clockHands.lineStyle(1, 0xb13e53);
    this.clockHands.lineBetween(42, 24, Math.round(42 + Math.cos(minAngle) * 5), Math.round(24 + Math.sin(minAngle) * 5));
  }

  private updateDayNightCycle(): void {
    if (!this.windowSky || !this.roomTint) return;
    const ratio = Phaser.Math.Clamp(this.elapsedMs / BALANCE.roundDurationMs, 0, 1);
    let sky = 0x41a6f6;
    let tintColor = 0xffcd75;
    let tintAlpha = 0.02;
    if (ratio < 0.35) {
      sky = 0x41a6f6; tintColor = 0xffcd75; tintAlpha = 0.02;
    } else if (ratio < 0.65) {
      sky = 0xffcd75; tintColor = 0xef7d57; tintAlpha = 0.05;
    } else if (ratio < 0.85) {
      sky = 0xef7d57; tintColor = 0x5d275d; tintAlpha = 0.1;
    } else {
      sky = 0x29366f; tintColor = 0x1a1c2c; tintAlpha = 0.17;
    }
    this.windowSky.clear().fillStyle(sky, 0.82);
    this.windowSky.fillRect(173, 16, 11, 7).fillRect(186, 16, 11, 7).fillRect(173, 25, 11, 7).fillRect(186, 25, 11, 7);
    if (ratio >= 0.72) {
      this.windowSky.fillStyle(0xf4f4f4, 0.9).fillRect(176, 18, 1, 1).fillRect(191, 20, 1, 1).fillRect(189, 27, 1, 1);
    }
    this.roomTint.setFillStyle(tintColor, tintAlpha);
  }

  private updateEnergyMood(): void {
    if (!this.energyVignette) return;
    this.energyVignette.clear();
    if (gameState.energy >= 35) return;
    const intensity = Phaser.Math.Clamp((35 - gameState.energy) / 35, 0, 1);
    const alpha = 0.18 + intensity * 0.42;
    this.energyVignette.fillStyle(0x1a1c2c, alpha);
    this.energyVignette.fillRect(0, 16, 320, 16).fillRect(0, 148, 320, 32);
    this.energyVignette.fillRect(0, 32, 24, 116).fillRect(296, 32, 24, 116);
  }

  private updateTeammateWander(delta: number): void {
    const station = this.stations.find((s) => s.id === 'teammate');
    if (!station) return;
    if (this.elapsedMs >= this.teammatePauseUntil) {
      const target = TEAMMATE_WAYPOINTS[this.teammateWaypointIdx]!;
      const dist = Phaser.Math.Distance.Between(station.object.x, station.object.y, target.x, target.y);
      if (dist < 2) {
        this.teammateWaypointIdx = (this.teammateWaypointIdx + 1) % TEAMMATE_WAYPOINTS.length;
        this.teammatePauseUntil = this.elapsedMs + 2200;
      } else {
        const speed = 18 * delta / 1000;
        const nx = station.object.x + ((target.x - station.object.x) / dist) * speed;
        const ny = station.object.y + ((target.y - station.object.y) / dist) * speed;
        station.object.setPosition(nx, ny);
        station.x = nx;
        station.y = ny;
        const bounds = station.object.getBounds();
        station.labelText.setPosition(nx, bounds.top - 1);
        station.promptY = bounds.top - 13;
        station.prompt.setPosition(nx, station.promptY);
      }
    }

    // Reactive emote bubble based on run stats
    const emote = gameState.bugs >= 4 ? '!!' : gameState.energy < 25 ? '...' : gameState.morale >= 85 ? '<3' : '';
    if (emote) {
      if (!this.emoteBubble) {
        this.emoteBubble = this.add.text(station.x + 8, station.y - 12, emote, {
          fontFamily: 'Press Start 2P', fontSize: '8px', color: '#1a1c2c', backgroundColor: '#ffcd75', padding: { x: 1, y: 1 },
        }).setOrigin(0, 1).setDepth(11);
      }
      const bg = gameState.bugs >= 4 ? '#ef7d57' : gameState.morale >= 85 ? '#a7f070' : '#94b0c2';
      this.emoteBubble.setText(emote).setBackgroundColor(bg).setPosition(station.x + 7, station.y - 12).setVisible(true);
    } else if (this.emoteBubble) {
      this.emoteBubble.setVisible(false);
    }
  }

  private updateFloorBugs(delta: number): void {
    const desired = Math.min(5, Math.floor(gameState.bugs / 2));
    this.bugSpawnElapsedMs += delta;
    if (this.floorBugs.length < desired && this.bugSpawnElapsedMs >= 2600) {
      this.bugSpawnElapsedMs = 0;
      const bx = 48 + Math.random() * 224;
      const by = 60 + Math.random() * 82;
      const sprite = this.add.image(bx, by, TEXTURES.floorBug).setDepth(5).setInteractive({ useHandCursor: true });
      const bug: FloorBug = {
        sprite,
        vx: (Math.random() - 0.5) * 28,
        vy: (Math.random() - 0.5) * 24,
        turnAtMs: this.elapsedMs + 1400,
      };
      sprite.on('pointerdown', () => this.squashBug(bug));
      this.floorBugs.push(bug);
    }

    for (let i = this.floorBugs.length - 1; i >= 0; i--) {
      const bug = this.floorBugs[i]!;
      if (!bug.sprite.active) {
        this.floorBugs.splice(i, 1);
        continue;
      }
      if (this.elapsedMs >= bug.turnAtMs) {
        bug.vx = (Math.random() - 0.5) * 30;
        bug.vy = (Math.random() - 0.5) * 24;
        bug.turnAtMs = this.elapsedMs + 1000 + Math.random() * 1400;
      }
      const nx = Phaser.Math.Clamp(bug.sprite.x + bug.vx * delta / 1000, 26, 294);
      const ny = Phaser.Math.Clamp(bug.sprite.y + bug.vy * delta / 1000, 44, 148);
      bug.sprite.setPosition(nx, ny);
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, nx, ny) < 12) {
        this.squashBug(bug);
      }
    }
  }

  private squashBug(bug: FloorBug): void {
    const idx = this.floorBugs.indexOf(bug);
    if (idx === -1) return;
    this.floorBugs.splice(idx, 1);
    const x = bug.sprite.x;
    const y = bug.sprite.y;
    bug.sprite.destroy();
    sfx.play('squash');
    spawnBugSplat(this, x, y);
    gameState.squashedBugs += 1;
    const pts = gameState.addScore(BALANCE.combo.bugSquashScore);
    if (gameState.squashedBugs % 2 === 0 && gameState.bugs > 0) {
      gameState.applyDelta({ bugs: -1 });
      gameState.bugsFixed += 1;
      this.advanceQuest('fix-bugs-3', 1);
      floatingText(this, x, y - 6, `-1B +${pts}`, '#a7f070');
    } else {
      floatingText(this, x, y - 6, `SQUASH! +${pts}`, '#ffcd75');
    }
    if (gameState.squashedBugs >= 5) this.unlockAchievement('bug-squasher');
  }

  private clearFloorBugs(): void {
    for (const bug of this.floorBugs) bug.sprite.destroy();
    this.floorBugs = [];
  }

  private createStations(): void {
    const definitions: Array<{ id: StationId; label: string; icon: string; action: string; x: number; y: number; texture: string }> = [
      { id: 'desk', label: 'DESK', icon: '[D]', action: 'CODE', x: 64, y: 72, texture: TEXTURES.desk },
      { id: 'coffee', label: 'COFFEE', icon: '[C]', action: 'COFFEE', x: 256, y: 72, texture: TEXTURES.coffee },
      { id: 'teammate', label: 'TEAMMATE', icon: '[T]', action: 'CHAT', x: 160, y: 48, texture: TEXTURES.teammateIdleA },
      { id: 'whiteboard', label: 'WHITEBOARD', icon: '[W]', action: 'CUT FEATURE', x: 64, y: 128, texture: TEXTURES.whiteboardStates[0] },
      { id: 'terminal', label: 'TERMINAL', icon: '[>]', action: 'DEPLOY', x: 256, y: 128, texture: TEXTURES.terminal },
    ];
    const monitorGlow = this.add.rectangle(64, 70, 16, 9, 0x41a6f6, 0.16).setDepth(3);
    this.tweens.add({ targets: monitorGlow, alpha: 0.34, duration: 1800, yoyo: true, repeat: -1 });
    for (const definition of definitions) {
      const object = definition.id === 'teammate'
        ? this.add.sprite(definition.x, definition.y, definition.texture).setDepth(4)
        : this.add.image(definition.x, definition.y, definition.texture).setDepth(4);
      const bounds = object.getBounds();
      const label = this.add.text(definition.x, bounds.top - 1, definition.icon, {
        fontFamily: 'Press Start 2P', fontSize: '8px', color: '#d9e8f7', backgroundColor: '#17202c', padding: { x: 2, y: 1 },
      }).setOrigin(0.5, 1).setDepth(7).setAlpha(0.8);
      const promptY = bounds.top - 13;
      const prompt = this.add.text(definition.x, promptY, '', {
        fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffe28a', backgroundColor: '#17202c', padding: { x: 2, y: 1 },
      }).setOrigin(0.5, 1).setDepth(8).setVisible(false);
      let steam: Phaser.GameObjects.Image | undefined;
      let terminalCursor: Phaser.GameObjects.Rectangle | undefined;
      if (definition.id === 'coffee') {
        steam = this.add.image(definition.x + 4, bounds.top - 3, TEXTURES.steam).setDepth(6).setAlpha(0.65);
        this.tweens.add({ targets: steam, y: steam.y - 2, alpha: 0.2, duration: 650, yoyo: true, repeat: -1 });
      }
      if (definition.id === 'terminal') {
        terminalCursor = this.add.rectangle(definition.x - 4, definition.y - 1, 2, 2, 0x8ef0bd).setDepth(6);
        this.tweens.add({ targets: terminalCursor, alpha: 0, duration: 360, yoyo: true, repeat: -1 });
      }
      if (definition.id === 'teammate' && object instanceof Phaser.GameObjects.Sprite) object.play('teammate-idle');
      this.stations.push({ ...definition, width: object.width, height: object.height, object, labelText: label, prompt, promptY, steam, terminalCursor });
    }
  }

  private createAnimations(): void {
    const playerFrames = {
      up: [TEXTURES.playerUpA, TEXTURES.playerUpB], down: [TEXTURES.playerDownA, TEXTURES.playerDownB],
      left: [TEXTURES.playerLeftA, TEXTURES.playerLeftB], right: [TEXTURES.playerRightA, TEXTURES.playerRightB],
    } as const;
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      const key = `player-${direction}`;
      if (!this.anims.exists(key)) this.anims.create({ key, frames: playerFrames[direction].map((texture) => ({ key: texture })), frameRate: 5, repeat: -1 });
    }
    if (!this.anims.exists('teammate-idle')) this.anims.create({ key: 'teammate-idle', frames: [{ key: TEXTURES.teammateIdleA }, { key: TEXTURES.teammateIdleB }], frameRate: 1.5, repeat: -1 });
  }

  private playerTexture(direction: 'up' | 'down' | 'left' | 'right', frame: 0 | 1): string {
    const textures = {
      up: [TEXTURES.playerUpA, TEXTURES.playerUpB], down: [TEXTURES.playerDownA, TEXTURES.playerDownB],
      left: [TEXTURES.playerLeftA, TEXTURES.playerLeftB], right: [TEXTURES.playerRightA, TEXTURES.playerRightB],
    } as const;
    return textures[direction][frame];
  }

  private movePlayer(delta: number): void {
    let dx = Number(this.cursors.right.isDown || this.keys.D.isDown) - Number(this.cursors.left.isDown || this.keys.A.isDown);
    let dy = Number(this.cursors.down.isDown || this.keys.S.isDown) - Number(this.cursors.up.isDown || this.keys.W.isDown);
    if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) this.facing = dx < 0 ? 'left' : 'right';
    else if (dy !== 0) this.facing = dy < 0 ? 'up' : 'down';
    if (dx && dy) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
    const speedMult = gameState.modifier.id === 'caffeine-rush' ? BALANCE.modifiers.caffeineRushSpeedScale : 1;
    const step = BALANCE.playerSpeed * speedMult * delta / 1000;
    this.tryMove(dx * step, 0);
    this.tryMove(0, dy * step);
  }

  private tryMove(dx: number, dy: number): void {
    const nextX = this.player.x + dx;
    const nextY = this.player.y + dy;
    const left = nextX - 6;
    const right = nextX + 6;
    const top = nextY - 7;
    const bottom = nextY + 7;
    if (left < 16 || right > 304 || top < 32 || bottom > 158) return;
    const hitsStation = this.stations.some(({ object }) => {
      const b = object.getBounds();
      return left < b.right && right > b.left && top < b.bottom && bottom > b.top;
    });
    if (!hitsStation) this.player.setPosition(nextX, nextY);
  }

  private findNearbyStation(): Station | undefined {
    return this.stations.find(({ object }) => Phaser.Math.Distance.Between(this.player.x, this.player.y, object.x, object.y) < 30);
  }

  private updatePrompts(): void {
    for (const station of this.stations) {
      const nearby = station === this.activeStation;
      let message = `[E] ${station.action}`;
      if (station.id === 'coffee' && this.time.now < this.coffeeReadyAt) message = 'cooling down';
      if (station.id === 'whiteboard' && gameState.cutFeatures.length >= BALANCE.whiteboard.maxCuts) message = 'no more cuts';
      const fullLabel = nearby ? `${station.icon} ${station.label}` : station.icon;
      if (station.labelText.text !== fullLabel) station.labelText.setText(fullLabel);
      station.labelText.setColor(nearby ? '#ffffff' : '#b7c7d8');
      station.prompt.setPosition(station.x, station.promptY).setText(message).setVisible(nearby);
      if (nearby && !station.promptTween) station.promptTween = this.tweens.add({ targets: station.prompt, y: station.promptY - 2, duration: 400, yoyo: true, repeat: -1 });
      if (!nearby && station.promptTween) { station.promptTween.stop(); station.promptTween = undefined; station.prompt.y = station.promptY; }
    }
  }

  private startAction(station: Station): void {
    if (this.minigame || this.eventPopup || this.eventLoading || this.modifierOverlay || this.mentorOverlay || this.qaOverlay) return;
    if (station.id === 'coffee' && this.time.now < this.coffeeReadyAt) return;
    if (station.id === 'whiteboard' && gameState.cutFeatures.length >= BALANCE.whiteboard.maxCuts) return;
    if (this.input.keyboard) {
      this.input.keyboard.resetKeys();
      this.input.keyboard.enabled = false;
    }
    this.minigame = new MinigameOverlay(station.id, {
      energy: gameState.energy,
      bugs: gameState.bugs,
      cutFeatures: [...gameState.cutFeatures],
      random: this.rng,
      onComplete: (outcome) => {
        this.minigame = undefined;
        if (this.input.keyboard) {
          this.input.keyboard.enabled = true;
          this.input.keyboard.resetKeys();
        }
        if (this.scene.isActive()) this.applyMinigameOutcome(station, outcome);
      },
    });
  }

  private applyMinigameOutcome(station: Station, outcome: MinigameOutcome): void {
    const before = { progress: gameState.progress, energy: gameState.energy, morale: gameState.morale, bugs: gameState.bugs };
    let energyDelta = outcome.energy;
    let moraleDelta = outcome.morale;
    let bugsDelta = outcome.bugs;

    if (station.id === 'coffee') {
      const cd = gameState.modifier.id === 'coffee-shortage' ? BALANCE.modifiers.coffeeShortageCooldownMs : BALANCE.coffeeCooldownMs;
      this.coffeeReadyAt = this.time.now + cd;
      if (gameState.modifier.id === 'coffee-shortage' && energyDelta > 0) {
        energyDelta = Math.round(energyDelta * BALANCE.modifiers.coffeeShortageEnergyScale);
      }
      gameState.totalBrews += 1;
      saveLifetimeBrews(gameState.totalBrews);
      if (gameState.totalBrews >= 10) this.unlockAchievement('coffee-addict');
      if (outcome.grade === 'perfect') {
        gameState.perfectBrews += 1;
        this.advanceQuest('perfect-coffee-2', 1);
      }
    }
    if (station.id === 'teammate' && gameState.modifier.id === 'chatty-teammate') {
      moraleDelta += BALANCE.modifiers.chattyTeammateMoraleBonus;
      energyDelta += BALANCE.modifiers.chattyTeammateEnergyCost;
    }
    if (station.id === 'desk' && outcome.grade === 'perfect') {
      gameState.perfectCodeSprints += 1;
      this.advanceQuest('perfect-code-2', 1);
    }
    if (station.id === 'whiteboard' && outcome.cutFeature && !gameState.cutFeatures.includes(outcome.cutFeature)) {
      gameState.cutFeatures.push(outcome.cutFeature);
      const texIndex = Math.min(TEXTURES.whiteboardStates.length - 1, gameState.cutFeatures.length);
      station.object.setTexture(TEXTURES.whiteboardStates[texIndex]!);
      if (gameState.cutFeatures.length >= 3) this.unlockAchievement('ruthless-pm');
      if (gameState.morale + moraleDelta >= 50) this.advanceQuest('cut-clean', 1);
    }
    if (outcome.grade === 'miss' && gameState.modifier.id === 'caffeine-rush') {
      bugsDelta += BALANCE.modifiers.caffeineRushBugChanceBonus;
    }

    bugsDelta = this.scaleBugDelta(bugsDelta);
    gameState.applyDelta({ progress: outcome.progress, energy: energyDelta, morale: moraleDelta, bugs: bugsDelta });

    if (gameState.bugs < before.bugs) {
      const fixed = before.bugs - gameState.bugs;
      gameState.bugsFixed += fixed;
      this.advanceQuest('fix-bugs-3', fixed);
    }

    // Combo & Score
    if (outcome.grade === 'miss') {
      gameState.resetCombo();
    } else {
      const basePts = outcome.grade === 'perfect' ? BALANCE.combo.perfectScore
        : outcome.grade === 'good' ? BALANCE.combo.goodScore : BALANCE.combo.avgScore;
      const pts = gameState.addScore(basePts);
      gameState.bumpCombo();
      this.checkComboAchievement();
      floatingText(this, this.player.x, this.player.y - 16, `+${pts} (x${gameState.combo})`, outcome.grade === 'perfect' ? '#a7f070' : '#ffcd75');
      if (outcome.grade === 'perfect') {
        spawnSparkles(this, station.x, station.y - 4);
        hitStop(this, 60);
      }
    }

    if (station.id === 'terminal') {
      if (outcome.grade === 'miss') {
        sfx.play('crash');
        shakeCamera(this, 'heavy');
      } else {
        sfx.play('deploy');
        spawnConfetti(this, station.x, station.y - 6, 18);
        gameState.deploys += 1;
        gameState.addScore(BALANCE.combo.deployBonusScore);
        this.advanceQuest('deploy-1', 1);
      }
    }

    if (station.id === 'teammate') {
      const line = outcome.grade === 'perfect'
        ? outcome.message
        : `${outcome.message} (${TEAMMATE_LINES[Math.floor(this.rng() * TEAMMATE_LINES.length)]!})`;
      this.speechText?.destroy();
      this.speechText = this.add.text(station.x, station.object.getBounds().top - 20, line, {
        fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffffff', backgroundColor: '#28374b', padding: { x: 3, y: 2 },
        wordWrap: { width: 140 },
      }).setOrigin(0.5, 1).setDepth(12);
      this.time.delayedCall(2600, () => { this.speechText?.destroy(); this.speechText = undefined; });
    } else {
      this.showStatus(outcome.message);
    }

    if (gameState.bugs > before.bugs) {
      sfx.play('bug');
      shakeCamera(this, 'light');
    }
    this.showFloatingDeltas(before);
    this.checkEnergy();
    this.updateHud();
  }

  private updatePickups(delta: number): void {
    this.pickupElapsedMs += delta;
    if (this.pickupElapsedMs >= BALANCE.pickups.spawnIntervalMs && this.activePickups.length < 2) {
      this.pickupElapsedMs = 0;
      const def = PICKUP_DEFS[Math.floor(this.rng() * PICKUP_DEFS.length)]!;
      this.spawnPickup(def.kind);
    }

    for (let i = this.activePickups.length - 1; i >= 0; i--) {
      const pickup = this.activePickups[i]!;
      if (this.elapsedMs >= pickup.expiresAtMs) {
        pickup.sprite.destroy();
        pickup.glow.destroy();
        this.activePickups.splice(i, 1);
        continue;
      }
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, pickup.sprite.x, pickup.sprite.y);
      if (dist <= BALANCE.pickups.collectRadius) {
        this.collectPickup(pickup);
        pickup.sprite.destroy();
        pickup.glow.destroy();
        this.activePickups.splice(i, 1);
      }
    }
  }

  private spawnPickup(kind: PickupKind): void {
    const spots = [
      { x: 128, y: 84 }, { x: 192, y: 84 }, { x: 160, y: 112 },
      { x: 112, y: 136 }, { x: 208, y: 136 }, { x: 160, y: 74 },
      { x: 96, y: 102 }, { x: 224, y: 102 },
    ];
    const spot = spots[Math.floor(this.rng() * spots.length)]!;
    const glow = this.add.ellipse(spot.x, spot.y + 4, 12, 5, 0xffcd75, 0.45).setDepth(3);
    const sprite = this.add.image(spot.x, spot.y, PICKUP_TEXTURE[kind]).setDepth(5);
    this.tweens.add({ targets: sprite, y: spot.y - 3, duration: 500, yoyo: true, repeat: -1 });
    this.activePickups.push({ kind, sprite, glow, expiresAtMs: this.elapsedMs + BALANCE.pickups.lifetimeMs });
  }

  private collectPickup(pickup: ActivePickup): void {
    sfx.play('pickup');
    spawnSparkles(this, pickup.sprite.x, pickup.sprite.y);
    gameState.pickupsCollected += 1;
    const pts = gameState.addScore(BALANCE.combo.pickupScore);
    this.advanceQuest('collect-2', 1);

    switch (pickup.kind) {
      case 'energy':
        gameState.applyDelta({ energy: BALANCE.pickups.energyDrinkAmount });
        floatingText(this, pickup.sprite.x, pickup.sprite.y - 8, `+${BALANCE.pickups.energyDrinkAmount}E +${pts}`, '#ffcd75');
        break;
      case 'duck':
        if (gameState.bugs > 0) {
          gameState.bugsFixed += 1;
          this.advanceQuest('fix-bugs-3', 1);
        }
        gameState.applyDelta({ bugs: -BALANCE.pickups.duckBugsRemoved });
        floatingText(this, pickup.sprite.x, pickup.sprite.y - 8, `-1 BUG +${pts}`, '#a7f070');
        break;
      case 'pizza':
        gameState.pizzaEaten += 1;
        gameState.applyDelta({ morale: BALANCE.pickups.pizzaMoraleAmount });
        this.unlockAchievement('pizza-party');
        floatingText(this, pickup.sprite.x, pickup.sprite.y - 8, `+${BALANCE.pickups.pizzaMoraleAmount}M +${pts}`, '#ef7d57');
        break;
      case 'stack':
        gameState.applyDelta({ progress: BALANCE.pickups.stackOverflowProgress });
        floatingText(this, pickup.sprite.x, pickup.sprite.y - 8, `+${BALANCE.pickups.stackOverflowProgress}P +${pts}`, '#41a6f6');
        break;
      case 'wifi':
        gameState.wifiShield = true;
        floatingText(this, pickup.sprite.x, pickup.sprite.y - 8, `SHIELD! +${pts}`, '#73eff7');
        break;
    }
  }

  private clearPickups(): void {
    for (const p of this.activePickups) {
      p.sprite.destroy();
      p.glow.destroy();
    }
    this.activePickups = [];
  }

  private initQuests(): void {
    this.questOrder = [...SPRINT_QUESTS].sort(() => this.rng() - 0.5);
    this.questPoolIndex = 0;
    this.activeQuest = this.questOrder[0];
    this.questProgress = 0;
  }

  private advanceQuest(id: string, amount: number): void {
    if (!this.activeQuest || this.activeQuest.id !== id) return;
    this.questProgress += amount;
    if (this.questProgress >= this.activeQuest.goal) {
      const q = this.activeQuest;
      const pts = gameState.addScore(q.rewardScore);
      gameState.applyDelta({
        morale: q.rewardMorale ?? 0,
        energy: q.rewardEnergy ?? 0,
        progress: q.rewardProgress ?? 0,
        bugs: q.rewardBugs ?? 0,
      });
      gameState.completedQuests += 1;
      sfx.play('questComplete');
      this.hud.showToast('QUEST COMPLETE!', `${q.title} (+${pts} PTS)`, '#73eff7');
      if (gameState.completedQuests >= 3) this.unlockAchievement('quest-master');
      this.questPoolIndex += 1;
      this.activeQuest = this.questOrder[this.questPoolIndex % this.questOrder.length];
      this.questProgress = 0;
    }
  }

  private unlockAchievement(id: string): void {
    if (!saveUnlockedAchievement(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    sfx.play('achievement');
    this.hud.showToast('ACHIEVEMENT!', def.title, '#ffcd75');
  }

  private checkComboAchievement(): void {
    if (gameState.combo >= 5) this.unlockAchievement('combo-king');
  }

  private checkEnergy(): void {
    if (gameState.energy <= 0 && !this.collapsed) {
      gameState.hitZeroEnergy = true;
      gameState.resetCombo();
      this.collapsed = true;
      this.collapsingUntil = this.time.now + BALANCE.collapseDurationMs;
      gameState.applyDelta({ morale: -BALANCE.collapseMoraleLoss });
      sfx.play('crash');
      shakeCamera(this, 'heavy');
      this.statusText?.destroy();
      this.statusText = this.add.text(this.player.x, this.player.y - 14, 'zzz', {
        fontFamily: 'Press Start 2P', fontSize: '16px', color: '#aee7ff', backgroundColor: '#1b2638', padding: { x: 2, y: 1 },
      }).setOrigin(0.5).setDepth(15);
    }
  }

  private showStatus(message: string): void {
    this.statusText?.destroy();
    this.statusText = this.add.text(160, 20, message, {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffe28a', backgroundColor: '#17202c', padding: { x: 3, y: 2 },
    }).setOrigin(0.5, 0).setDepth(16);
    this.time.delayedCall(1800, () => { if (!this.collapsed) { this.statusText?.destroy(); this.statusText = undefined; } });
  }

  private updateClock(delta: number): void {
    this.elapsedMs = Math.min(BALANCE.roundDurationMs, this.elapsedMs + delta);
    gameState.clock = this.elapsedMs / 1000;
  }

  private jumpToBoss(): void {
    if (!this.scene.isActive() || this.transitioning) return;
    this.transitioning = true;
    if (gameState.bugs === 0) this.unlockAchievement('zero-bugs-hero');
    this.finalBanner = this.add.text(160, 87, 'TIME UP! DEMO DAY!', {
      fontFamily: 'Press Start 2P', fontSize: '16px', color: '#ffe28a', backgroundColor: '#111827', padding: { x: 5, y: 4 },
    }).setOrigin(0.5).setDepth(50);
    this.tweens.add({ targets: this.finalBanner, alpha: 0.6, duration: 260, yoyo: true, repeat: 1 });
    this.time.delayedCall(900, () => wipeToScene(this, 'BossScene', {
      finalGameState: {
        progress: gameState.progress, energy: gameState.energy, morale: gameState.morale, bugs: gameState.bugs,
        clock: gameState.clock, cutFeatures: [...gameState.cutFeatures], history: [...gameState.history],
        playerName: gameState.playerName, score: gameState.score, maxCombo: gameState.maxCombo,
        modifierName: gameState.modifier.name, dailySeed: gameState.dailySeed,
      },
    }));
  }

  private updateFinalWarning(): void {
    const remaining = BALANCE.roundDurationMs - this.elapsedMs;
    if (remaining > 30_000 || this.finalWarningShown) return;
    this.finalWarningShown = true;
    this.finalVignette = this.add.graphics().setDepth(18).setScrollFactor(0);
    this.finalVignette.lineStyle(3, 0xff5267, 0.45).strokeRect(2, 18, 316, 160);
    this.tweens.add({ targets: this.finalVignette, alpha: 0.15, duration: 750, yoyo: true, repeat: -1 });
    this.finalBanner = this.add.text(160, 21, '5 MINUTES LEFT!', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ff8c96', backgroundColor: '#1b1722', padding: { x: 3, y: 2 },
    }).setOrigin(0.5, 0).setDepth(19);
    this.tweens.add({ targets: this.finalBanner, alpha: 0.55, duration: 500, yoyo: true, repeat: -1 });
  }

  private showFloatingDeltas(before: { progress: number; energy: number; morale: number; bugs: number }): void {
    const changes = [
      { d: gameState.progress - before.progress, lbl: 'P', inv: false },
      { d: gameState.energy - before.energy, lbl: 'E', inv: false },
      { d: gameState.morale - before.morale, lbl: 'M', inv: false },
      { d: gameState.bugs - before.bugs, lbl: 'B', inv: true },
    ].filter((c) => c.d !== 0);
    changes.slice(0, 3).forEach((c, index) => {
      const good = c.inv ? c.d < 0 : c.d > 0;
      floatingText(this, this.player.x, this.player.y - 24 - index * 8, `${c.d > 0 ? '+' : ''}${c.d}${c.lbl}`, good ? '#80e0ae' : '#ff8585');
    });
  }

  private toggleQaCheat(): void {
    if (!DEBUG) return;
    if (this.qaOverlay) {
      this.qaOverlay.destroy();
      this.qaOverlay = undefined;
      if (this.input.keyboard) this.input.keyboard.enabled = true;
      return;
    }
    if (this.input.keyboard) this.input.keyboard.enabled = false;
    this.qaOverlay = new QaCheatOverlay({
      fillStats: () => {
        gameState.progress = 100; gameState.energy = 100; gameState.morale = 100; gameState.bugs = 0;
        this.updateHud();
      },
      setSecretReady: () => {
        gameState.progress = 98; gameState.energy = 90; gameState.morale = 90; gameState.bugs = 0;
        this.updateHud();
      },
      spawnPickup: (kind) => this.spawnPickup(kind),
      triggerMinigame: (stationId) => {
        const station = this.stations.find((s) => s.id === stationId);
        if (station) this.startAction(station);
      },
      jumpToBoss: () => this.jumpToBoss(),
      triggerEvent: () => this.triggerEvent(),
      triggerLunch: () => { this.lunchDone = false; this.elapsedMs = Math.max(this.elapsedMs, BALANCE.roundDurationMs * BALANCE.difficulty.lunchBreakRatio); this.checkMilestones(); },
      triggerMentor: () => { this.mentorDone = false; this.startMentorWalkIn(); },
    }, () => {
      this.qaOverlay = undefined;
      if (this.input.keyboard) {
        this.input.keyboard.enabled = true;
        this.input.keyboard.resetKeys();
      }
    });
  }

  private readonly onTabBlur = (): void => { this.tabPaused = true; };
  private readonly onTabFocus = (): void => {
    this.tabPaused = false;
    this.ignoreNextDelta = true;
    this.input.keyboard?.resetKeys();
  };
}
