import Phaser from 'phaser';
import { BALANCE } from '../data/balance';
import { gameState } from '../state/gameState';
import { EventManager } from '../systems/EventManager';
import { judgeAction, type CrisisEvent } from '../systems/aiClient';
import { createPlaceholderTextures, TEXTURES } from '../systems/placeholderArt';
import { EventPopup } from '../ui/EventPopup';
import { Hud } from '../ui/Hud';
import { sfx } from '../systems/sfx';

type StationId = 'desk' | 'coffee' | 'teammate' | 'whiteboard' | 'terminal';
interface Station {
  id: StationId;
  label: string;
  action: string;
  x: number;
  y: number;
  width: number;
  height: number;
  object: Phaser.GameObjects.Image;
  prompt: Phaser.GameObjects.Text;
}

const TEAMMATE_LINES = [
  'It works on my machine. It is my machine.',
  'I fixed one bug and unlocked three more.',
  'The deadline is just a suggestion, right?',
  'I have named this merge conflict Gerald.',
  'Coffee is just bean-shaped debugging.',
  'We are one tiny commit from greatness.',
];

export class GameScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Image;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private hud!: Hud;
  private stations: Station[] = [];
  private activeStation?: Station;
  private actionBar?: Phaser.GameObjects.Rectangle;
  private actionFill?: Phaser.GameObjects.Rectangle;
  private statusText?: Phaser.GameObjects.Text;
  private speechText?: Phaser.GameObjects.Text;
  private busyUntil = 0;
  private coffeeReadyAt = 0;
  private elapsedMs = 0;
  private eventElapsedMs = 0;
  private collapsingUntil = 0;
  private collapsed = false;
  private readonly eventManager = new EventManager();
  private eventPopup?: EventPopup;
  private eventLoading = false;
  private eventPrefetchStarted = false;
  private tabPaused = false;
  private runToken = 0;
  private ignoreNextDelta = false;

  constructor() { super('GameScene'); }

  create(): void {
    gameState.reset();
    this.elapsedMs = 0;
    this.eventElapsedMs = 0;
    this.collapsingUntil = 0;
    this.collapsed = false;
    this.tabPaused = false;
    this.ignoreNextDelta = false;
    this.runToken += 1;
    this.eventManager.reset();
    sfx.attach(this, 310, 18);
    createPlaceholderTextures(this);
    this.drawRoom();
    this.createStations();
    this.player = this.add.image(40, 42, TEXTURES.player).setDepth(5);
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,E,F2,F3') as Record<string, Phaser.Input.Keyboard.Key>;
    this.hud = new Hud(this);
    this.input.keyboard?.on('keydown-F3', this.jumpToBoss, this);
    this.input.keyboard?.on('keydown-F4', this.triggerEvent, this);
    this.input.keyboard?.on('keydown-F2', this.jumpClockForward, this);
    window.addEventListener('blur', this.onTabBlur);
    window.addEventListener('focus', this.onTabFocus);
    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-F3', this.jumpToBoss, this);
      this.input.keyboard?.off('keydown-F4', this.triggerEvent, this);
      this.input.keyboard?.off('keydown-F2', this.jumpClockForward, this);
      window.removeEventListener('blur', this.onTabBlur);
      window.removeEventListener('focus', this.onTabFocus);
      this.eventManager.reset();
      this.eventPopup?.destroy();
      this.eventPopup = undefined;
    });
  }

  update(_time: number, delta: number): void {
    if (!this.scene.isActive()) return;
    if (this.tabPaused) return;
    if (this.ignoreNextDelta) { this.ignoreNextDelta = false; delta = 0; }
    if (!this.eventPopup && !this.eventLoading) this.updateClock(delta);
    if (this.elapsedMs >= BALANCE.roundDurationMs) { this.jumpToBoss(); return; }

    if (this.eventPopup || this.eventLoading) { this.hud.update(); return; }

    if (this.collapsed) {
      if (this.time.now >= this.collapsingUntil) {
        this.collapsed = false;
        gameState.applyDelta({ energy: BALANCE.collapseEnergyReset });
        this.statusText?.destroy();
        this.statusText = undefined;
      }
      this.hud.update();
      return;
    }
    if (this.time.now < this.busyUntil) {
      this.updateEventSchedule(delta, false);
      this.updateActionProgress();
      this.hud.update();
      return;
    }

    this.movePlayer(delta);
    this.activeStation = this.findNearbyStation();
    this.updatePrompts();
    if (this.activeStation && Phaser.Input.Keyboard.JustDown(this.keys.E)) this.startAction(this.activeStation);
    this.updateEventSchedule(delta);
    this.hud.update();
  }

  private updateEventSchedule(delta: number, mayOpen = true): void {
    const remainingMs = BALANCE.roundDurationMs - this.elapsedMs;
    if (this.collapsed || remainingMs <= 20_000) return;
    this.eventElapsedMs += delta;
    if (this.eventElapsedMs >= BALANCE.eventIntervalMs - 8000 && !this.eventPrefetchStarted) {
      this.eventPrefetchStarted = true;
      this.eventManager.prefetch(gameState, gameState.history);
    }
    if (this.eventElapsedMs >= BALANCE.eventIntervalMs && mayOpen) {
      this.eventElapsedMs = 0;
      this.eventPrefetchStarted = false;
      this.openNextEvent();
    }
  }

  private triggerEvent(): void {
    if (this.eventPopup || this.eventLoading || this.collapsed || BALANCE.roundDurationMs - this.elapsedMs <= 20_000) return;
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
      console.log('[crisis event]', event);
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
        const result = timedOut
          ? { story: 'The timer expired; you mash the nearest button and the laptop looks concerned.', progress: -1, energy: -2, morale: -1, bugs: 0, source: 'error' as const }
          : await judgeAction(gameState, gameState.history, event, action, choiceIndex);
        gameState.applyDelta({ progress: result.progress, energy: result.energy, morale: result.morale, bugs: result.bugs });
        if (gameState.bugs > previousBugs) {
          sfx.play('bug');
          this.cameras.main.shake(90, 0.003);
        }
        gameState.history.push({ eventTitle: event.title, action, story: result.story });
        this.hud.update();
        return result;
      },
      complete: () => {
        this.eventPopup = undefined;
        if (this.input.keyboard) this.input.keyboard.enabled = true;
        this.checkEnergy();
      },
    });
  }

  private drawRoom(): void {
    // Top and bottom walls, plus side walls, leave an open 16px-tiled interior.
    for (let x = 0; x < 20; x++) {
      for (let y = 1; y < 11; y++) this.add.image(x * 16 + 8, y * 16 + 8, (x + y) % 2 ? TEXTURES.floorA : TEXTURES.floorB);
      this.add.image(x * 16 + 8, 24, TEXTURES.wall).setDepth(2);
      this.add.image(x * 16 + 8, 168, TEXTURES.wall).setDepth(2);
    }
    for (let y = 1; y < 11; y++) {
      this.add.image(8, y * 16 + 8, TEXTURES.wall).setDepth(2);
      this.add.image(312, y * 16 + 8, TEXTURES.wall).setDepth(2);
    }
  }

  private createStations(): void {
    const definitions: Array<{ id: StationId; label: string; action: string; x: number; y: number; texture: string }> = [
      { id: 'desk', label: 'DESK', action: 'Code', x: 64, y: 72, texture: TEXTURES.desk },
      { id: 'coffee', label: 'COFFEE', action: 'Coffee', x: 256, y: 72, texture: TEXTURES.coffee },
      { id: 'teammate', label: 'TEAMMATE', action: 'Chat', x: 160, y: 48, texture: TEXTURES.teammate },
      { id: 'whiteboard', label: 'WHITEBOARD', action: 'Cut feature', x: 64, y: 128, texture: TEXTURES.whiteboard },
      { id: 'terminal', label: 'TERMINAL', action: 'Deploy', x: 256, y: 128, texture: TEXTURES.terminal },
    ];
    for (const definition of definitions) {
      const object = this.add.image(definition.x, definition.y, definition.texture).setDepth(4);
      const bounds = object.getBounds();
      const label = this.add.text(definition.x, bounds.top - 10, definition.label, {
        fontFamily: 'Press Start 2P', fontSize: '7px', color: '#ffffff', backgroundColor: '#17202c', padding: { x: 2, y: 1 },
      }).setOrigin(0.5, 1).setDepth(7);
      const prompt = this.add.text(definition.x, bounds.top - 20, '', {
        fontFamily: 'Press Start 2P', fontSize: '7px', color: '#ffe28a', backgroundColor: '#17202c', padding: { x: 2, y: 1 },
      }).setOrigin(0.5, 1).setDepth(8).setVisible(false);
      // Keep the station label in front of the sprite and the prompt above the label.
      label.setDepth(7);
      this.stations.push({ ...definition, width: object.width, height: object.height, object, prompt });
    }
  }

  private movePlayer(delta: number): void {
    let dx = Number(this.cursors.right.isDown || this.keys.D.isDown) - Number(this.cursors.left.isDown || this.keys.A.isDown);
    let dy = Number(this.cursors.down.isDown || this.keys.S.isDown) - Number(this.cursors.up.isDown || this.keys.W.isDown);
    if (dx && dy) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
    const step = BALANCE.playerSpeed * delta / 1000;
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
    if (left < 16 || right > 304 || top < 32 || bottom > 160) return;
    const hitsStation = this.stations.some(({ object }) => {
      const b = object.getBounds();
      return left < b.right && right > b.left && top < b.bottom && bottom > b.top;
    });
    if (!hitsStation) { this.player.setPosition(nextX, nextY); }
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
      station.prompt.setText(message).setVisible(nearby);
    }
  }

  private startAction(station: Station): void {
    if (station.id === 'coffee' && this.time.now < this.coffeeReadyAt) return;
    if (station.id === 'whiteboard' && gameState.cutFeatures.length >= BALANCE.whiteboard.maxCuts) return;
    this.busyUntil = this.time.now + BALANCE.actionDurationMs;
    this.actionBar?.destroy();
    this.actionFill?.destroy();
    this.actionBar = this.add.rectangle(station.x, station.object.getBounds().top - 4, 28, 4, 0x202938).setDepth(9);
    this.actionFill = this.add.rectangle(station.x - 13, station.object.getBounds().top - 4, 0, 2, 0x78e0ae).setOrigin(0, 0.5).setDepth(10);
    if (station.id === 'coffee') this.coffeeReadyAt = this.time.now + BALANCE.coffeeCooldownMs;
    this.time.delayedCall(BALANCE.actionDurationMs, () => {
      this.actionBar?.destroy(); this.actionFill?.destroy();
      this.actionBar = undefined; this.actionFill = undefined;
      if (this.scene.isActive()) this.applyStationEffect(station);
    });
  }

  private updateActionProgress(): void {
    const progress = 1 - Math.max(0, this.busyUntil - this.time.now) / BALANCE.actionDurationMs;
    this.actionFill?.setSize(26 * Phaser.Math.Clamp(progress, 0, 1), 2);
  }

  private applyStationEffect(station: Station): void {
    const before = { progress: gameState.progress, energy: gameState.energy, morale: gameState.morale, bugs: gameState.bugs };
    switch (station.id) {
      case 'desk': {
        const b = BALANCE.desk;
        const chance = gameState.energy < b.lowEnergyThreshold ? b.lowEnergyBugChance : b.bugChance;
        const bugs = Math.random() < chance ? (gameState.energy < b.lowEnergyThreshold ? b.lowEnergyBugCount : 1) : 0;
        gameState.applyDelta({ progress: b.progress, energy: b.energy, bugs });
        break;
      }
      case 'coffee': {
        const b = BALANCE.coffee;
        const jitters = Math.random() < b.jittersChance;
        gameState.applyDelta({ energy: b.energy, morale: jitters ? b.jittersMorale : 0, bugs: jitters ? b.jittersBugs : 0 });
        if (jitters) this.showStatus('JITTERS!');
        break;
      }
      case 'teammate': {
        gameState.applyDelta(BALANCE.teammate);
        const line = TEAMMATE_LINES[Math.floor(Math.random() * TEAMMATE_LINES.length)]!;
        this.speechText?.destroy();
        this.speechText = this.add.text(station.x, station.object.getBounds().top - 20, line, {
          fontFamily: 'Press Start 2P', fontSize: '7px', color: '#ffffff', backgroundColor: '#28374b', padding: { x: 3, y: 2 },
          wordWrap: { width: 112 },
        }).setOrigin(0.5, 1).setDepth(12);
        this.time.delayedCall(2600, () => { this.speechText?.destroy(); this.speechText = undefined; });
        break;
      }
      case 'whiteboard': {
        const feature = BALANCE.whiteboard.features[gameState.cutFeatures.length];
        if (feature) {
          gameState.cutFeatures.push(feature);
          gameState.applyDelta({ progress: BALANCE.whiteboard.progress, morale: BALANCE.whiteboard.morale });
          this.showStatus(`CUT: ${feature.toUpperCase()}`);
        }
        break;
      }
      case 'terminal':
        if (gameState.bugs <= BALANCE.terminal.maxBugs) {
          gameState.applyDelta({ progress: BALANCE.terminal.progress });
          this.showStatus('DEPLOY OK');
          sfx.play('deploy');
        } else {
          gameState.applyDelta({ energy: BALANCE.terminal.failureEnergy, bugs: BALANCE.terminal.failureBugs });
          this.showStatus('DEPLOY FAILED');
          sfx.play('crash');
          this.cameras.main.shake(160, 0.006);
        }
        break;
    }
    sfx.play('action');
    if (gameState.bugs > before.bugs) {
      sfx.play('bug');
      this.cameras.main.shake(90, 0.003);
    }
    this.showFloatingDeltas(before);
    this.checkEnergy();
    this.hud.update();
  }

  private checkEnergy(): void {
    if (gameState.energy <= 0 && !this.collapsed) {
      this.collapsed = true;
      this.collapsingUntil = this.time.now + BALANCE.collapseDurationMs;
      gameState.applyDelta({ morale: -BALANCE.collapseMoraleLoss });
      sfx.play('crash');
      this.cameras.main.shake(240, 0.008);
      this.statusText?.destroy();
      this.statusText = this.add.text(this.player.x, this.player.y - 14, 'zzz', {
        fontFamily: 'Press Start 2P', fontSize: '10px', color: '#aee7ff', backgroundColor: '#1b2638', padding: { x: 2, y: 1 },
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
    if (!this.scene.isActive()) return;
    this.scene.start('BossScene', { finalGameState: {
      progress: gameState.progress, energy: gameState.energy, morale: gameState.morale, bugs: gameState.bugs,
      clock: gameState.clock, cutFeatures: [...gameState.cutFeatures], history: [...gameState.history],
    } });
  }

  private showFloatingDeltas(before: { progress: number; energy: number; morale: number; bugs: number }): void {
    const changes = [
      gameState.progress - before.progress,
      gameState.energy - before.energy,
      gameState.morale - before.morale,
      gameState.bugs - before.bugs,
    ].filter((delta) => delta !== 0);
    changes.slice(0, 3).forEach((delta, index) => {
      const floating = this.add.text(this.player.x, this.player.y - 12 - index * 7, `${delta > 0 ? '+' : ''}${delta}`, {
        fontFamily: 'Press Start 2P', fontSize: '6px', color: delta > 0 ? '#80e0ae' : '#ff8585',
        stroke: '#111827', strokeThickness: 2,
      }).setOrigin(0.5).setDepth(30);
      this.tweens.add({ targets: floating, y: floating.y - 12, alpha: 0, duration: 700, onComplete: () => floating.destroy() });
    });
  }

  private readonly onTabBlur = (): void => { this.tabPaused = true; };
  private readonly onTabFocus = (): void => {
    this.tabPaused = false;
    this.ignoreNextDelta = true;
    this.input.keyboard?.resetKeys();
  };
}
