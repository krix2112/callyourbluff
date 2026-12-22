import Phaser from 'phaser';
import { configureScrollingScene, isDebugMode } from '../config/render';
import { CREW_BALANCE } from '../data/balance';
import { HALL_COLS, HALL_DESKS, HALL_PROPS, HALL_ROOMS, HALL_ROWS, HALL_TILE, HALL_WORLD_H, HALL_WORLD_W, buildWalkGrid, getRoomAtTile } from '../content/hallMap';
import { JUDGES } from '../content/roster';
import { CrewmateEntity } from '../entities/Crewmate';
import { DeskEntity } from '../entities/Desk';
import { JudgeEntity } from '../entities/Judge';
import { PlayerEntity } from '../entities/Player';
import { createMinigameRunner } from '../minigames';
import type { MinigameRunner } from '../minigames/types';
import { judgeRadioMove } from '../systems/aiClient';
import { ensureWorldTextures, WORLD_TEX } from '../systems/art';
import { audio } from '../systems/audio';
import { ParticlePool, fxFloatText, fxHitStop, fxShake, syncCrtOverlay, wipeSceneTo } from '../systems/fx';
import { formatClock } from '../systems/rng';
import { getActiveRun, type ActiveRunState } from '../systems/runState';
import { isTutorialDone, markTutorialDone, unlockAchievement } from '../systems/save';
import { computeTaskScore, getStarThresholds, nextCombo } from '../systems/Scoring';
import { MinimapOverlay } from '../ui/kit/Minimap';
import { SettingsModal } from '../ui/kit/SettingsModal';
import { makeButton, makePanel, makeProgressBar, openOverlay, pal, showToast, UI_FONT, type ProgressBarHandle } from '../ui/kit/uiKit';

interface RoamingBug {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
}

export class HallScene extends Phaser.Scene {
  private run!: ActiveRunState;
  private walkGrid: number[][] = [];
  private player!: PlayerEntity;
  private bots: CrewmateEntity[] = [];
  private desks: DeskEntity[] = [];
  private judgeEnt?: JudgeEntity;
  private particles!: ParticlePool;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private visionMask?: Phaser.GameObjects.Graphics;
  private spillSprite?: Phaser.GameObjects.Image;
  private rackSprites: Phaser.GameObjects.Image[] = [];
  private bugs: RoamingBug[] = [];
  private routerPos = { x: 0, y: 0 };
  private boardPos = { x: 0, y: 0 };
  private tablePos = { x: 0, y: 0 };

  private hudRoot?: HTMLDivElement;
  private taskListBody?: HTMLDivElement;
  private teamBar?: ProgressBarHandle;
  private pointsBar?: ProgressBarHandle;
  private timerEl?: HTMLDivElement;
  private ptsEl?: HTMLDivElement;
  private comboEl?: HTMLDivElement;
  private roomEl?: HTMLDivElement;
  private bannerEl?: HTMLDivElement;
  private tasksCollapsed = false;

  private activeRunner?: MinigameRunner;
  private modal?: HTMLDivElement | MinimapOverlay | SettingsModal;
  private tabPaused = false;
  private transitioning = false;
  private propAnimMs = 0;
  private propAlt = false;
  private tutorialActive = false;
  private tutorialBanner?: HTMLDivElement;
  private radioShown = false;

  constructor() { super('HallScene'); }

  create(): void {
    this.run = getActiveRun();
    this.walkGrid = buildWalkGrid();
    this.tabPaused = false;
    this.transitioning = false;
    this.time.timeScale = 1;
    this.rackSprites = [];
    this.bugs = [];
    this.desks = [];
    this.bots = [];
    this.spillSprite = undefined;
    this.judgeEnt = undefined;
    this.radioShown = false;

    const cb = audio.getSettings().colorblindPalette;
    syncCrtOverlay();
    ensureWorldTextures(this, cb);
    configureScrollingScene(this, HALL_WORLD_W, HALL_WORLD_H);
    this.cameras.main.setBackgroundColor('#0f1019');
    this.particles = new ParticlePool(this, 60);
    audio.setMusicMood(this.run.durationSec - this.run.elapsedSec < 45 ? 'urgent' : 'hall');

    this.renderTilemap();
    this.renderProps();
    this.desks = HALL_DESKS.map((spec) => new DeskEntity(this, spec));

    this.player = new PlayerEntity(
      this,
      this.run.playerTile.x * HALL_TILE + 8,
      this.run.playerTile.y * HALL_TILE + 8,
      this.run.config.playerName,
      this.run.config.appearance,
      cb,
    );
    this.bots = this.run.crew.bots.map((b) => new CrewmateEntity(this, b, cb));

    // Wandering Judge entity
    const jProfile = this.run.activeJudge ?? JUDGES[0]!;
    this.judgeEnt = new JudgeEntity(this, jProfile, 32 * HALL_TILE + 8, 17 * HALL_TILE + 8, cb);

    this.cameras.main.startFollow(this.player.sprite, true, 0.14, 0.14);

    // Optional soft vision overlay drawn cleanly on camera scroll layer
    this.visionMask = this.add.graphics().setDepth(90).setScrollFactor(0);

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,E,R,F,M,N,V,TAB,F10') as Record<string, Phaser.Input.Keyboard.Key>;

    this.buildHud();
    this.tutorialActive = !isTutorialDone() && this.run.elapsedSec < 5;
    if (this.tutorialActive) this.showTutorialTip();

    const onBlur = (): void => { this.tabPaused = true; };
    const onFocus = (): void => { this.tabPaused = false; this.input.keyboard?.resetKeys(); };
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);

    const onKey = (e: KeyboardEvent): void => {
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) return;
      if (this.activeRunner || this.transitioning) return;
      if (e.key === 'Tab') { e.preventDefault(); this.toggleMap(); }
      else if (e.key === 'm' || e.key === 'M') { if (!this.modal) this.toggleMap(); }
      else if (e.key === 'n' || e.key === 'N') { this.openNotebook(); }
      else if (e.key === 'v' || e.key === 'V') {
        const next = !audio.getSettings().visionRadius;
        audio.updateSettings({ visionRadius: next });
        showToast('VISION', next ? 'Vision radius ON' : 'Vision radius OFF', '#73eff7', 1600);
      } else if (e.key === 'F10' && isDebugMode()) {
        e.preventDefault();
        this.openQaPanel();
      }
    };
    window.addEventListener('keydown', onKey);

    this.events.once('shutdown', () => {
      this.time.timeScale = 1;
      audio.stopAmbience();
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('keydown', onKey);
      this.activeRunner?.destroy();
      this.activeRunner = undefined;
      this.closeModal();
      this.hudRoot?.remove();
      this.hudRoot = undefined;
      this.tutorialBanner?.remove();
      this.tutorialBanner = undefined;
      this.clearBugs();
    });
  }

  update(_time: number, deltaMs: number): void {
    if (!this.scene.isActive() || this.tabPaused || this.transitioning) return;
    const dtMs = Math.min(50, deltaMs);
    const dtSec = dtMs / 1000;
    const pausedByUi = Boolean(this.activeRunner || this.modal);

    if (!pausedByUi) {
      this.run.elapsedSec += dtSec;
      const remain = this.run.durationSec - this.run.elapsedSec;
      if (remain <= 45 && remain > 44) audio.setMusicMood('urgent');
      if (this.run.elapsedSec >= this.run.durationSec) {
        this.goDemoDay();
        return;
      }

      this.handleMovement(dtSec, dtMs);
      this.run.tasks.update(this.run.elapsedSec, (expired) => {
        this.run.mistakes.record('task_expired', expired.title, this.run.elapsedSec, `${expired.desk} task expired`);
        showToast('TASK EXPIRED', expired.title, '#ef6f57', 2200);
      });

      this.run.crew.update(
        dtSec,
        this.run.elapsedSec,
        this.run.tasks,
        (bot, task) => {
          const pts = 40;
          this.run.points += pts;
          fxFloatText(this, bot.tileX * HALL_TILE + 8, bot.tileY * HALL_TILE - 8, `${bot.profile.name} +${pts}`, '#a7f070');
          showToast('CREW PUSH', `${bot.profile.name} completed ${task.title}`, '#38b764', 1800);
        },
        (_bot, kind, label) => {
          audio.play('chaos');
          fxShake(this, 0.005, 160);
          showToast('SABOTAGE!', kind === 'rebreak' ? `${label} broke again!` : `Coffee spill in ${label}!`, '#ef6f57', 2600);
        },
      );

      this.run.events.update(
        this.run.elapsedSec,
        this.run.durationSec,
        (ev) => {
          audio.play('chaos');
          fxShake(this, 0.006, 180);
          this.setBanner(`${ev.title} — ${ev.counterHint}`);
          showToast(ev.title, ev.counterHint, '#ef6f57', 3500);
          if (ev.type === 'coffee_spill') this.spawnSpill(ev.spillRoomId ?? 'main');
          if (ev.type === 'mentor_creep') this.run.tasks.spawnTask(this.run.elapsedSec, undefined, true);
          if (ev.type === 'bug_storm') this.spawnBugStorm();
          if (!this.radioShown && this.run.elapsedSec > 55) {
            this.radioShown = true;
            this.openRadioCall(ev.title);
          }
        },
        (ev) => {
          if (ev.type === 'coffee_spill') { this.spillSprite?.destroy(); this.spillSprite = undefined; }
          if (ev.type === 'bug_storm') this.clearBugs();
          this.setBanner('');
        },
      );

      // Slacker observation clue when player walks near Cafeteria while board lies!
      this.checkVisualClues();
      this.updateBugs(dtSec);
      this.checkJudgeVisit();

      if (Phaser.Input.Keyboard.JustDown(this.keys.E)) this.handleInteract();
      if (Phaser.Input.Keyboard.JustDown(this.keys.R)) this.tryStandup();
      if (Phaser.Input.Keyboard.JustDown(this.keys.F)) this.tryAssist();
    }

    // Visual sync runs smoothly every frame
    this.bots.forEach((b) => b.sync(dtMs));
    this.syncDesks();
    this.drawVisionOverlay();
    this.updatePropsAnim(dtMs);
    this.updateHud();
  }

  private renderTilemap(): void {
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(0x0f1019).fillRect(0, 0, HALL_WORLD_W, HALL_WORLD_H);

    for (let y = 0; y < HALL_ROWS; y++) {
      for (let x = 0; x < HALL_COLS; x++) {
        const px = x * HALL_TILE + 8;
        const py = y * HALL_TILE + 8;
        if (this.walkGrid[y]![x] === 1) {
          const belowWalk = y + 1 < HALL_ROWS && this.walkGrid[y + 1]![x] === 0;
          this.add.image(px, py, belowWalk ? WORLD_TEX.wallFace : WORLD_TEX.wallTop).setDepth(2);
        } else {
          const room = getRoomAtTile(x, y);
          this.add.image(px, py, room ? room.floorTex : WORLD_TEX.floorCorridor).setDepth(1);
        }
      }
    }

    // Room lighting tints + crisp floor plaques
    for (const r of HALL_ROOMS) {
      this.add.rectangle((r.x + r.w / 2) * HALL_TILE, (r.y + r.h / 2) * HALL_TILE, r.w * HALL_TILE, r.h * HALL_TILE, r.tint, r.tintAlpha).setDepth(3);
      this.add.text((r.x + r.w / 2) * HALL_TILE, (r.y + 0.9) * HALL_TILE, r.name.toUpperCase(), {
        fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f4f5f0', backgroundColor: '#0f1019', padding: { x: 2, y: 1 },
      }).setOrigin(0.5).setDepth(5).setAlpha(0.75);
    }
  }

  private renderProps(): void {
    for (const p of HALL_PROPS) {
      const x = p.tileX * HALL_TILE + 8;
      const y = p.tileY * HALL_TILE + 8;
      if (p.kind === 'standup') {
        this.add.image(x, y, WORLD_TEX.standupTable).setDepth(10);
        this.tablePos = { x, y };
        this.add.text(x, y - 19, '[R] STANDUP', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffcd5a', backgroundColor: '#0f1019', padding: { x: 1, y: 1 } }).setOrigin(0.5, 1).setDepth(18);
      } else if (p.kind === 'board') {
        this.add.image(x, y, WORLD_TEX.teamBoard).setDepth(10);
        this.boardPos = { x, y };
        this.add.text(x, y - 13, '[E] BOARD', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#73eff7', backgroundColor: '#0f1019', padding: { x: 1, y: 1 } }).setOrigin(0.5, 1).setDepth(18);
      } else if (p.kind === 'router') {
        this.add.image(x, y, WORLD_TEX.router).setDepth(10);
        this.routerPos = { x, y };
        this.add.text(x, y - 11, '[E] ROUTER', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#a7f070', backgroundColor: '#0f1019', padding: { x: 1, y: 1 } }).setOrigin(0.5, 1).setDepth(18);
      } else if (p.kind === 'espresso') {
        this.add.image(x, y, WORLD_TEX.espresso).setDepth(10);
      } else if (p.kind === 'couch') {
        this.add.image(x, y, WORLD_TEX.couch).setDepth(10);
      } else if (p.kind === 'plant') {
        this.add.image(x, y, WORLD_TEX.plant).setDepth(10);
      } else if (p.kind === 'rack') {
        this.rackSprites.push(this.add.image(x, y, WORLD_TEX.rackA).setDepth(10));
      }
    }
  }

  private handleMovement(dtSec: number, dtMs: number): void {
    let dx = Number(this.cursors.right.isDown || this.keys.D.isDown) - Number(this.cursors.left.isDown || this.keys.A.isDown);
    let dy = Number(this.cursors.down.isDown || this.keys.S.isDown) - Number(this.cursors.up.isDown || this.keys.W.isDown);
    if (dx !== 0 || dy !== 0) {
      if (Math.abs(dx) >= Math.abs(dy)) this.player.facing = dx < 0 ? 'left' : 'right';
      else this.player.facing = dy < 0 ? 'up' : 'down';
      if (dx && dy) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
    }

    const tx = Math.floor(this.player.x / HALL_TILE);
    const ty = Math.floor(this.player.y / HALL_TILE);
    const curRoom = getRoomAtTile(tx, ty);
    const inSpill = this.run.events.active?.type === 'coffee_spill' && curRoom?.id === this.run.events.active.spillRoomId;
    const speed = CREW_BALANCE.hall.playerSpeed * (inSpill ? CREW_BALANCE.hall.spillSlowFactor : 1);

    const nx = this.player.x + dx * speed * dtSec;
    const ny = this.player.y + dy * speed * dtSec;
    if (this.canWalkAt(nx, this.player.y)) this.player.setPosition(nx, this.player.y);
    if (this.canWalkAt(this.player.x, ny)) this.player.setPosition(this.player.x, ny);

    const moving = dx !== 0 || dy !== 0;
    this.player.updateAnim(moving, dtMs);
    if (moving) audio.play('step');

    const newTx = Math.floor(this.player.x / HALL_TILE);
    const newTy = Math.floor(this.player.y / HALL_TILE);
    this.run.playerTile = { x: newTx, y: newTy };
    const rName = curRoom?.name ?? 'Corridor';
    if (rName !== this.run.lastRoomName) {
      this.run.lastRoomName = rName;
      audio.setRoomAmbience(rName);
    }
  }

  private canWalkAt(x: number, y: number): boolean {
    const pad = 5;
    const corners = [
      [x - pad, y - 3], [x + pad, y - 3],
      [x - pad, y + 6], [x + pad, y + 6],
    ];
    return corners.every(([cx, cy]) => {
      const tx = Math.floor(cx! / HALL_TILE);
      const ty = Math.floor(cy! / HALL_TILE);
      return ty >= 0 && ty < HALL_ROWS && tx >= 0 && tx < HALL_COLS && this.walkGrid[ty]![tx] === 0;
    });
  }

  private handleInteract(): void {
    // 1. Reset router during WiFi outage
    if (this.run.events.active?.type === 'wifi_outage' && Phaser.Math.Distance.Between(this.player.x, this.player.y, this.routerPos.x, this.routerPos.y) <= 36) {
      this.run.events.resolveActive();
      this.run.points += 50;
      audio.play('taskDone');
      this.particles.burst(this.routerPos.x, this.routerPos.y, [0xa7f070, 0x73eff7], 12);
      showToast('ROUTER RESET!', 'WiFi restored! +50 pts', '#a7f070', 2200);
      this.setBanner('');
      return;
    }

    // 2. Team Board (commit graphs & merge conflict resolution)
    if (Phaser.Math.Distance.Between(this.player.x, this.player.y, this.boardPos.x, this.boardPos.y) <= 36) {
      if (this.run.events.active?.type === 'merge_conflict') {
        this.run.events.resolveActive();
        this.run.points += 60;
        audio.play('taskDone');
        showToast('CONFLICT RESOLVED!', 'Debug & Algo desks unlocked! +60 pts', '#a7f070', 2400);
        this.setBanner('');
        return;
      }
      this.openTeamBoard();
      return;
    }

    // 3. Nearest desk task
    const desk = this.findNearestDesk();
    if (!desk) return;
    if (this.run.events.isDeskLocked(desk.spec.deskType)) {
      audio.play('error');
      showToast('DESK LOCKED', this.run.events.active?.counterHint ?? 'Resolve chaos event first!', '#ef6f57', 2200);
      return;
    }
    const task = this.run.tasks.getOpenForDesk(desk.spec.deskType);
    if (!task) {
      showToast('NO TASK HERE', 'Check yellow ! markers or Map [M]', '#94b0c2', 1600);
      return;
    }
    this.launchDeskMinigame(desk, task.id);
  }

  private launchDeskMinigame(desk: DeskEntity, taskId: string): void {
    const task = this.run.tasks.getAll().find((t) => t.id === taskId);
    if (!task || this.activeRunner) return;
    audio.play('taskStart');
    const runner = createMinigameRunner(task.desk);
    this.activeRunner = runner;
    if (this.input.keyboard) { this.input.keyboard.resetKeys(); this.input.keyboard.enabled = false; }

    void runner.start(
      { id: task.id, desk: task.desk, title: task.title, difficulty: task.difficulty },
      {
        problem: this.run.problem,
        rng: this.run.rng,
        teamProgressRatio: this.run.tasks.getTeamProgressRatio(),
        unfixedBugs: this.run.tasks.getBrokenCount(),
        colorblind: audio.getSettings().colorblindPalette,
        onMistake: (m) => {
          this.run.mistakes.record(m.type, task.title, this.run.elapsedSec, m.detail);
        },
      },
    ).then((res) => {
      this.activeRunner = undefined;
      if (this.input.keyboard) { this.input.keyboard.enabled = true; this.input.keyboard.resetKeys(); }
      if (!this.scene.isActive()) return;

      if (this.tutorialActive) {
        this.tutorialActive = false;
        markTutorialDone();
        this.tutorialBanner?.remove();
        this.tutorialBanner = undefined;
      }

      if (res.mlQuality !== undefined) this.run.mlQualities.push(res.mlQuality);
      if (res.pitchScore !== undefined) this.run.pitchScore = Math.max(this.run.pitchScore, res.pitchScore);
      if (res.deploySucceeded) this.run.deploySucceeded = true;
      if (res.bonusTag === 'a11y-bonus') unlockAchievement('pixel-perfect');
      if (task.desk === 'debug' && res.success && res.mistakes.length === 0) unlockAchievement('bug-hunter');
      if (task.desk === 'algo' && res.success && res.mistakes.length === 0) unlockAchievement('algo-ace');
      if (task.desk === 'ml' && res.success && (res.mlQuality ?? 0) >= 0.9) unlockAchievement('ml-wizard');
      if (task.desk === 'api' && res.success && res.mistakes.length === 0) unlockAchievement('wire-pro');

      const roleMatch = this.run.tasks.isRoleMatch(this.run.config.role, task.desk);
      const judgeNearby = Boolean(this.judgeEnt && Phaser.Math.Distance.Between(this.judgeEnt.sprite.x, this.judgeEnt.sprite.y, desk.x, desk.y) <= CREW_BALANCE.judges.nearRadius);
      const breakdown = computeTaskScore({
        difficulty: task.difficulty,
        quality: res.quality,
        timeMs: res.timeMs,
        mistakes: res.mistakes.length,
        roleMatch,
        judgeNearby,
        combo: this.run.combo,
        mistakePenaltyMult: CREW_BALANCE.difficulty[this.run.config.difficulty].mistakePenaltyMult,
      });

      this.run.combo = nextCombo(this.run.combo, res.success, breakdown.clean);
      if (this.run.combo > this.run.maxCombo) this.run.maxCombo = this.run.combo;
      if (this.run.combo >= 5) unlockAchievement('combo-max');

      let gained = 0;
      if (res.success) {
        this.run.tasks.completeTask(task.id, this.run.config.playerName);
        gained = breakdown.total + (task.isBonus ? CREW_BALANCE.tasks.bonusObjectivePoints : 0);
        if (task.isBonus) this.run.bonusCompleted += 1;
        this.run.points += gained;
        this.particles.burst(desk.x, desk.y - 6, [0xa7f070, 0xffcd5a, 0x73eff7], 14);
        fxHitStop(this, 50);
        fxFloatText(this, desk.x, desk.y - 18, `+${gained} PTS`, '#a7f070');
        showToast('TASK DONE!', `${task.title}: +${gained} pts${roleMatch ? ' (ROLE +25%)' : ''}`, '#a7f070', 2200);
      } else if (task.desk === 'deploy' && res.deploySucceeded === false && res.mistakes.length > 0) {
        this.run.points = Math.max(0, this.run.points - CREW_BALANCE.tasks.deployFailPenalty);
        fxShake(this, 0.008, 220);
        showToast('DEPLOY FAILED', `-${CREW_BALANCE.tasks.deployFailPenalty} pts rollback!`, '#ef6f57', 2600);
      }

      this.run.taskStats.push({
        desk: task.desk, title: task.title, success: res.success,
        quality: res.quality, points: gained, mistakes: res.mistakes.length,
      });
    });
  }

  private tryStandup(): void {
    if (this.run.meetingsUsed >= CREW_BALANCE.crew.maxMeetingsPerRun) {
      showToast('NO MEETINGS LEFT', 'Keep shipping to Demo Day!', '#94b0c2', 1800);
      return;
    }
    if (this.run.elapsedSec < this.run.standupReadyAtSec) {
      const wait = Math.ceil(this.run.standupReadyAtSec - this.run.elapsedSec);
      showToast('STANDUP COOLDOWN', `Wait ${wait}s before calling again.`, '#94b0c2', 1800);
      return;
    }
    if (Phaser.Math.Distance.Between(this.player.x, this.player.y, this.tablePos.x, this.tablePos.y) > CREW_BALANCE.hall.standupRadius + 24) {
      showToast('GO TO MAIN HALL', 'Stand near the central Standup Table [R]', '#ffcd5a', 2000);
      return;
    }
    this.run.meetingsUsed += 1;
    this.run.standupReadyAtSec = this.run.elapsedSec + CREW_BALANCE.crew.standupCooldownSec;
    this.transitioning = true;
    wipeSceneTo(this, 'MeetingScene');
  }

  private tryAssist(): void {
    const stuckBot = this.bots.find((b) =>
      b.bot.state === 'stuck' && Phaser.Math.Distance.Between(this.player.x, this.player.y, b.sprite.x, b.sprite.y) <= CREW_BALANCE.hall.assistRadius + 16);
    if (!stuckBot) {
      showToast('NO STUCK BOT NEAR', 'Walk beside a crewmate asking [F]!', '#94b0c2', 1600);
      return;
    }
    const runner = createMinigameRunner('assist');
    this.activeRunner = runner;
    if (this.input.keyboard) { this.input.keyboard.resetKeys(); this.input.keyboard.enabled = false; }
    void runner.start(
      { id: 'assist', desk: 'debug', title: `Help ${stuckBot.bot.profile.name}`, difficulty: 'easy' },
      { problem: this.run.problem, rng: this.run.rng, teamProgressRatio: 0, unfixedBugs: 0, colorblind: audio.getSettings().colorblindPalette },
    ).then((res) => {
      this.activeRunner = undefined;
      if (this.input.keyboard) { this.input.keyboard.enabled = true; this.input.keyboard.resetKeys(); }
      if (res.success) {
        this.run.crew.assistBot(stuckBot.bot.profile.id, this.run.elapsedSec);
        this.run.assistsDone += 1;
        this.run.points += CREW_BALANCE.tasks.assistBonusPoints;
        unlockAchievement('helper');
        fxFloatText(this, stuckBot.sprite.x, stuckBot.sprite.y - 16, `+${CREW_BALANCE.tasks.assistBonusPoints} ASSIST`, '#73eff7');
        showToast('ASSISTED!', `${stuckBot.bot.profile.name} unblocked (+${CREW_BALANCE.tasks.assistBonusPoints} pts)`, '#73eff7', 2200);
      }
    });
  }

  private checkVisualClues(): void {
    for (const bot of this.bots) {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, bot.sprite.x, bot.sprite.y);
      if (dist <= 68 && bot.bot.isSlacker && bot.bot.actualRoom === 'Cafeteria' && bot.bot.reportedRoom !== 'Cafeteria') {
        if (this.run.crew.addClue(this.run.elapsedSec, bot.bot.profile.id, bot.bot.profile.name, `Spotted ${bot.bot.profile.name} in Cafeteria while Board said ${bot.bot.reportedRoom}!`, 'sighting')) {
          audio.play('clue');
          showToast('NEW CLUE! [N]', `${bot.bot.profile.name} spotted in Cafeteria!`, '#ffcd5a', 2600);
        }
      }
    }
  }

  private checkJudgeVisit(): void {
    const times = CREW_BALANCE.modes[this.run.config.mode].judgeTimesRatio;
    if (this.run.judgeVisitsDone >= times.length) return;
    const triggerSec = times[this.run.judgeVisitsDone]! * this.run.durationSec;
    if (this.run.elapsedSec >= triggerSec - 4 && this.run.elapsedSec < triggerSec) {
      this.setBanner('JUDGE INCOMING! PREPARE FOR INTERVIEW!');
    }
    if (this.run.elapsedSec >= triggerSec) {
      const judge = JUDGES[this.run.judgeVisitsDone % JUDGES.length]!;
      this.run.activeJudge = judge;
      this.run.judgeVisitsDone += 1;
      this.transitioning = true;
      wipeSceneTo(this, 'InterviewScene', { judgeId: judge.id, returnScene: 'HallScene' });
    }
  }

  private spawnSpill(roomId: string): void {
    const room = HALL_ROOMS.find((r) => r.id === roomId) ?? HALL_ROOMS[1]!;
    this.spillSprite?.destroy();
    this.spillSprite = this.add.image((room.x + room.w / 2) * HALL_TILE, (room.y + room.h / 2 + 1) * HALL_TILE, WORLD_TEX.spill).setScale(2).setDepth(6).setAlpha(0.85);
  }

  private spawnBugStorm(): void {
    this.clearBugs();
    for (let i = 0; i < 6; i++) {
      const bx = this.player.x + (Math.random() - 0.5) * 140;
      const by = this.player.y + (Math.random() - 0.5) * 90;
      const sp = this.add.image(bx, by, WORLD_TEX.bugA).setDepth(16).setInteractive({ useHandCursor: true });
      const bug: RoamingBug = { sprite: sp, vx: (Math.random() - 0.5) * 44, vy: (Math.random() - 0.5) * 44 };
      sp.on('pointerdown', () => this.squashBug(bug));
      this.bugs.push(bug);
    }
  }

  private updateBugs(dtSec: number): void {
    for (let i = this.bugs.length - 1; i >= 0; i--) {
      const b = this.bugs[i]!;
      if (!b.sprite.active) { this.bugs.splice(i, 1); continue; }
      const nx = Phaser.Math.Clamp(b.sprite.x + b.vx * dtSec, 48, HALL_WORLD_W - 48);
      const ny = Phaser.Math.Clamp(b.sprite.y + b.vy * dtSec, 48, HALL_WORLD_H - 48);
      b.sprite.setPosition(nx, ny).setTexture(this.propAlt ? WORLD_TEX.bugB : WORLD_TEX.bugA);
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, nx, ny) < 13) this.squashBug(b);
    }
  }

  private squashBug(b: RoamingBug): void {
    const idx = this.bugs.indexOf(b);
    if (idx === -1) return;
    this.bugs.splice(idx, 1);
    const { x, y } = b.sprite;
    b.sprite.destroy();
    audio.play('squash');
    this.particles.burst(x, y, [0xb8374b, 0xef6f57, 0x0f1019], 8);
    this.run.bugsSquashed += 1;
    this.run.points += CREW_BALANCE.chaos.bugSquashPoints;
    fxFloatText(this, x, y - 6, `+${CREW_BALANCE.chaos.bugSquashPoints}`, '#ffcd5a');
    if (this.run.bugsSquashed >= 5) unlockAchievement('bug-stomper');
  }

  private clearBugs(): void {
    for (const b of this.bugs) b.sprite.destroy();
    this.bugs = [];
  }

  private findNearestDesk(): DeskEntity | undefined {
    let best: DeskEntity | undefined;
    let bestD: number = CREW_BALANCE.hall.interactRadius;
    for (const d of this.desks) {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, d.x, d.y);
      if (dist <= bestD) { bestD = dist; best = d; }
    }
    return best;
  }

  private syncDesks(): void {
    const near = this.findNearestDesk();
    for (const d of this.desks) {
      const t = this.run.tasks.getOpenForDesk(d.spec.deskType);
      d.setState({
        hasTask: Boolean(t),
        broken: t?.status === 'broken',
        locked: this.run.events.isDeskLocked(d.spec.deskType),
        highlighted: near === d,
      });
    }
  }

  private updatePropsAnim(dtMs: number): void {
    this.propAnimMs += dtMs;
    if (this.propAnimMs >= 500) {
      this.propAnimMs = 0;
      this.propAlt = !this.propAlt;
      for (const r of this.rackSprites) r.setTexture(this.propAlt ? WORLD_TEX.rackB : WORLD_TEX.rackA);
    }
  }

  private drawVisionOverlay(): void {
    if (!this.visionMask) return;
    this.visionMask.clear();
    const flicker = this.run.events.active?.type === 'power_flicker';
    if (!audio.getSettings().visionRadius && !flicker) return;
    // Soft non-blocking frame vignette matching camera zoom
    const alpha = flicker ? 0.48 : 0.18;
    const thick = flicker ? 44 : 20;
    this.visionMask.fillStyle(0x0f1019, alpha);
    this.visionMask.fillRect(0, 0, 320, thick);
    this.visionMask.fillRect(0, 180 - thick, 320, thick);
    this.visionMask.fillRect(0, thick, thick, 180 - thick * 2);
    this.visionMask.fillRect(320 - thick, thick, thick, 180 - thick * 2);
  }

  private buildHud(): void {
    const c = pal();
    const root = document.createElement('div');
    root.style.cssText = `position:absolute;inset:0;pointer-events:none;z-index:400;font-family:${UI_FONT};`;

    // Top-left collapsible Task List + Team Task Bar
    const tl = document.createElement('div');
    tl.style.cssText = `position:absolute;top:10px;left:10px;width:236px;pointer-events:auto;background:${c.ink}e0;border:3px solid ${c.silver};padding:8px;box-shadow:3px 3px 0 ${c.outline};`;
    const tlHdr = document.createElement('div');
    tlHdr.style.cssText = `display:flex;justify-content:space-between;align-items:center;font-size:8px;color:${c.gold};cursor:pointer;margin-bottom:5px;`;
    tlHdr.textContent = 'TEAM TASKS [-]';
    this.teamBar = makeProgressBar(0, c.green, 8);
    this.taskListBody = document.createElement('div');
    this.taskListBody.style.cssText = `margin-top:6px;display:grid;gap:3px;font-size:8px;color:${c.paper};line-height:1.35;`;
    tlHdr.addEventListener('click', () => {
      this.tasksCollapsed = !this.tasksCollapsed;
      tlHdr.textContent = this.tasksCollapsed ? 'TEAM TASKS [+]' : 'TEAM TASKS [-]';
      if (this.taskListBody) this.taskListBody.style.display = this.tasksCollapsed ? 'none' : 'grid';
    });
    tl.append(tlHdr, this.teamBar.root, this.taskListBody);

    // Top-center Timer & Room & Combo
    const tc = document.createElement('div');
    tc.style.cssText = `position:absolute;top:10px;left:50%;transform:translateX(-50%);text-align:center;background:${c.ink}e0;border:3px solid ${c.silver};padding:6px 14px;box-shadow:3px 3px 0 ${c.outline};`;
    this.timerEl = document.createElement('div');
    this.timerEl.style.cssText = `font-size:13px;color:${c.paper};`;
    this.roomEl = document.createElement('div');
    this.roomEl.style.cssText = `font-size:8px;color:${c.mint};margin-top:3px;`;
    tc.append(this.timerEl, this.roomEl);

    // Top-right Points vs Target meter with star ticks
    const tr = document.createElement('div');
    tr.style.cssText = `position:absolute;top:10px;right:10px;width:230px;background:${c.ink}e0;border:3px solid ${c.silver};padding:8px;box-shadow:3px 3px 0 ${c.outline};`;
    this.ptsEl = document.createElement('div');
    this.ptsEl.style.cssText = `font-size:9px;color:${c.gold};margin-bottom:4px;`;
    this.comboEl = document.createElement('div');
    this.comboEl.style.cssText = `font-size:8px;color:${c.lime};margin-top:4px;`;
    const starMax = getStarThresholds(this.run.targetPoints).three;
    this.pointsBar = makeProgressBar(0, c.gold, 8);
    this.pointsBar.root.title = `3★ = ${starMax} pts`;
    tr.append(this.ptsEl, this.pointsBar.root, this.comboEl);

    // Center warning banner
    this.bannerEl = document.createElement('div');
    this.bannerEl.style.cssText = `position:absolute;top:68px;left:50%;transform:translateX(-50%);padding:6px 12px;background:${c.crimson}ee;border:2px solid ${c.gold};color:${c.paper};font-size:8px;display:none;max-width:75%;text-align:center;`;

    // Bottom-right action buttons
    const br = document.createElement('div');
    br.style.cssText = 'position:absolute;bottom:10px;right:10px;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;pointer-events:auto;';
    br.append(
      makeButton({ label: 'USE [E]', bg: c.forest, border: c.lime, fontSize: 8, padding: '6px 8px', onClick: () => this.handleInteract() }),
      makeButton({ label: 'STANDUP [R]', bg: c.crimson, border: c.coral, fontSize: 8, padding: '6px 8px', onClick: () => this.tryStandup() }),
      makeButton({ label: 'ASSIST [F]', bg: c.teal, border: c.mint, fontSize: 8, padding: '6px 8px', onClick: () => this.tryAssist() }),
      makeButton({ label: 'MAP [M]', bg: c.navy, border: c.sky, fontSize: 8, padding: '6px 8px', onClick: () => this.toggleMap() }),
      makeButton({ label: 'NOTES [N]', bg: c.charcoal, border: c.gold, fontSize: 8, padding: '6px 8px', onClick: () => this.openNotebook() }),
      makeButton({ label: 'SET', bg: c.charcoal, border: c.silver, fontSize: 8, padding: '6px 8px', onClick: () => this.openSettings() }),
    );

    root.append(tl, tc, tr, this.bannerEl, br);
    (document.querySelector('#app') ?? document.body).append(root);
    this.hudRoot = root;
  }

  private updateHud(): void {
    if (!this.timerEl || !this.ptsEl || !this.comboEl || !this.roomEl || !this.teamBar || !this.pointsBar || !this.taskListBody) return;
    const rem = Math.max(0, this.run.durationSec - this.run.elapsedSec);
    this.timerEl.textContent = formatClock(rem);
    this.timerEl.style.color = rem <= 30 ? '#ef6f57' : '#f4f5f0';
    this.roomEl.textContent = this.run.lastRoomName.toUpperCase();

    const gap = Math.max(0, this.run.targetPoints - this.run.points);
    this.ptsEl.textContent = `${this.run.points} / ${this.run.targetPoints} PTS`;
    this.comboEl.textContent = gap > 0 ? `GAP: -${gap}   COMBO x${this.run.combo}` : `TARGET HIT!  COMBO x${this.run.combo}`;
    const starThree = getStarThresholds(this.run.targetPoints).three;
    this.pointsBar.setValue(this.run.points / starThree, this.run.points >= this.run.targetPoints ? '#a7f070' : '#ffcd5a');
    this.teamBar.setValue(this.run.tasks.getTeamProgressRatio());

    if (!this.tasksCollapsed) {
      this.taskListBody.replaceChildren();
      this.run.tasks.getOpen().slice(0, 5).forEach((t) => {
        const line = document.createElement('div');
        line.style.color = t.status === 'broken' ? '#ef6f57' : t.isBonus ? '#ffcd5a' : '#f4f5f0';
        line.textContent = `${t.status === 'broken' ? '!' : '•'} ${t.desk.toUpperCase()}: ${t.title.slice(0, 16)}`;
        this.taskListBody!.append(line);
      });
    }
  }

  private setBanner(msg: string): void {
    if (!this.bannerEl) return;
    if (!msg) { this.bannerEl.style.display = 'none'; return; }
    this.bannerEl.textContent = msg;
    this.bannerEl.style.display = 'block';
  }

  private showTutorialTip(): void {
    const c = pal();
    const el = document.createElement('div');
    el.style.cssText = `position:absolute;bottom:56px;left:50%;transform:translateX(-50%);background:${c.navy}ee;border:3px solid ${c.gold};padding:8px 12px;font-family:${UI_FONT};font-size:8px;color:${c.paper};z-index:450;display:flex;gap:10px;align-items:center;`;
    const txt = document.createElement('span');
    txt.textContent = 'TUTORIAL: Walk to any yellow ! desk (try Code Lab left!) & press E!';
    const skip = makeButton({
      label: 'SKIP', fontSize: 8, padding: '4px 7px',
      onClick: () => { this.tutorialActive = false; markTutorialDone(); el.remove(); this.tutorialBanner = undefined; },
    });
    el.append(txt, skip);
    (document.querySelector('#app') ?? document.body).append(el);
    this.tutorialBanner = el;
  }

  private toggleMap(): void {
    if (this.modal instanceof MinimapOverlay) { this.closeModal(); return; }
    this.closeModal();
    const taskTiles: Array<{ x: number; y: number; label: string }> = [];
    for (const t of this.run.tasks.getOpen()) {
      const d = HALL_DESKS.find((x) => x.deskType === t.desk);
      if (d) taskTiles.push({ x: d.tileX, y: d.tileY, label: t.desk });
    }

    this.modal = new MinimapOverlay({
      cols: HALL_COLS,
      rows: HALL_ROWS,
      rooms: HALL_ROOMS.map((r) => ({ name: r.name, x: r.x, y: r.y, w: r.w, h: r.h, color: r.mapColor })),
      playerTile: this.run.playerTile,
      taskTiles,
      judgeTiles: this.judgeEnt ? [{ x: Math.floor(this.judgeEnt.sprite.x / HALL_TILE), y: Math.floor(this.judgeEnt.sprite.y / HALL_TILE), name: this.judgeEnt.profile.name }] : [],
      chaosTile: this.run.events.active?.type === 'wifi_outage' ? { x: 58, y: 23, label: 'ROUTER' } : undefined,
    }, () => { this.modal = undefined; });
  }

  private openNotebook(): void {
    this.closeModal();
    const c = pal();
    const ov = openOverlay(1400);
    const panel = makePanel(18, c.gold);
    panel.style.width = 'min(640px, 94%)';
    panel.style.maxHeight = '90%';
    panel.style.overflow = 'auto';
    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;';
    const h = document.createElement('h2');
    h.textContent = 'EVIDENCE NOTEBOOK [N]';
    h.style.cssText = `font-size:12px;color:${c.gold};margin:0;`;
    hdr.append(h, makeButton({ label: 'CLOSE', fontSize: 8, padding: '5px 8px', onClick: () => this.closeModal() }));
    const body = document.createElement('div');
    body.style.cssText = `font-size:9px;color:${c.paper};line-height:1.65;white-space:pre-wrap;`;
    body.textContent = this.run.crew.clues.length
      ? this.run.crew.clues.map((cl) => `• [${cl.timeSec}s ${cl.source.toUpperCase()}] ${cl.summary}`).join('\n')
      : 'No clues logged yet. Check the Main Hall Team Board [E] or watch the Cafeteria!';
    panel.append(hdr, body);
    ov.append(panel);
    this.modal = ov;
  }

  private openTeamBoard(): void {
    this.closeModal();
    const c = pal();
    const ov = openOverlay(1400);
    const panel = makePanel(18, c.mint);
    panel.style.width = 'min(680px, 94%)';
    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;';
    const h = document.createElement('h2');
    h.textContent = 'TEAM COMMIT BOARD';
    h.style.cssText = `font-size:12px;color:${c.gold};margin:0;`;
    hdr.append(h, makeButton({ label: 'CLOSE', fontSize: 8, padding: '5px 8px', onClick: () => this.closeModal() }));

    const rows = this.run.crew.getCommitGraphSummary();
    const list = document.createElement('div');
    list.style.cssText = 'display:grid;gap:10px;';
    rows.forEach((r) => {
      const box = document.createElement('div');
      box.style.cssText = `font-size:8px;color:${c.paper};`;
      const suspicious = r.actualRoom !== r.reportedRoom;
      box.textContent = `${r.name.toUpperCase()} — Board: ${r.reportedRoom} | Commits shown: ${r.noisyScore} (merged: ${r.realCommits})`;
      const bar = makeProgressBar(Math.min(1, r.noisyScore / 6), suspicious ? c.coral : c.lime, 8);
      if (suspicious) {
        this.run.crew.addClue(this.run.elapsedSec, r.id, r.name, `Team Board mismatch for ${r.name}: claimed ${r.reportedRoom}, merged ${r.realCommits}!`, 'board');
      }
      box.append(bar.root);
      list.append(box);
    });
    panel.append(hdr, list);
    ov.append(panel);
    this.modal = ov;
  }

  private openRadioCall(eventTitle: string): void {
    if (this.modal || this.activeRunner) return;
    const c = pal();
    const ov = openOverlay(1450);
    const panel = makePanel(18, c.sky);
    panel.style.width = 'min(600px, 94%)';
    const h = document.createElement('h2');
    h.textContent = `RADIO CALL — ${eventTitle}`;
    h.style.cssText = `font-size:12px;color:${c.gold};margin:0 0 8px;`;
    const p = document.createElement('p');
    p.textContent = 'Organizer radio crackles: "Quick! How is your crew handling this chaos?"';
    p.style.cssText = `font-size:9px;color:${c.paper};line-height:1.5;margin:0 0 10px;`;
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 100;
    input.placeholder = 'e.g. switch to cached fallback...';
    input.style.cssText = `box-sizing:border-box;width:100%;padding:9px;background:${c.outline};border:2px solid ${c.silver};color:${c.paper};font:9px ${UI_FONT};margin-bottom:10px;`;
    const reply = document.createElement('div');
    reply.style.cssText = `font-size:8px;color:${c.lime};margin-bottom:8px;`;
    const send = makeButton({
      label: 'RESPOND', bg: c.navy, border: c.mint, fontSize: 8,
      onClick: () => {
        send.disabled = true;
        void judgeRadioMove(input.value || 'switching to cached fallback', eventTitle).then((res) => {
          this.run.points = Math.max(0, this.run.points + res.pointsDelta);
          reply.textContent = `${res.story} (${res.pointsDelta >= 0 ? '+' : ''}${res.pointsDelta} pts)`;
          window.setTimeout(() => this.closeModal(), 1200);
        });
      },
    });
    const skip = makeButton({ label: 'DISMISS', fontSize: 8, onClick: () => this.closeModal() });
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;';
    row.append(send, skip);
    panel.append(h, p, input, reply, row);
    ov.append(panel);
    this.modal = ov;
  }

  private openSettings(): void {
    this.closeModal();
    this.modal = new SettingsModal(() => { this.modal = undefined; });
  }

  private openQaPanel(): void {
    if (!isDebugMode()) return;
    this.closeModal();
    const c = pal();
    const ov = openOverlay(1800);
    const panel = makePanel(18, c.lime);
    panel.style.width = 'min(760px, 95%)';
    panel.style.maxHeight = '92%';
    panel.style.overflow = 'auto';
    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;';
    const h = document.createElement('h2');
    h.textContent = 'QA PANEL [F10] (DEBUG)';
    h.style.cssText = `font-size:12px;color:${c.lime};margin:0;`;
    hdr.append(h, makeButton({ label: 'CLOSE', fontSize: 8, padding: '5px 8px', onClick: () => this.closeModal() }));
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:8px;';
    const runAndClose = (fn: () => void): void => { this.closeModal(); fn(); };
    grid.append(
      makeButton({ label: 'FILL POINTS (+900)', fontSize: 8, onClick: () => runAndClose(() => { this.run.points += 900; }) }),
      makeButton({ label: 'FORCE JUDGE VISIT', fontSize: 8, onClick: () => runAndClose(() => { this.transitioning = true; wipeSceneTo(this, 'InterviewScene', { judgeId: 'tech', returnScene: 'HallScene' }); }) }),
      makeButton({ label: 'FORCE STANDUP', fontSize: 8, onClick: () => runAndClose(() => { this.transitioning = true; wipeSceneTo(this, 'MeetingScene'); }) }),
      makeButton({ label: 'GO DEMO DAY', fontSize: 8, onClick: () => runAndClose(() => this.goDemoDay()) }),
      makeButton({ label: 'GO RECAP', fontSize: 8, onClick: () => runAndClose(() => wipeSceneTo(this, 'RecapScene')) }),
      makeButton({ label: 'SET TIME 15s LEFT', fontSize: 8, onClick: () => runAndClose(() => { this.run.elapsedSec = Math.max(0, this.run.durationSec - 15); }) }),
      makeButton({ label: 'SPAWN WIFI OUTAGE', fontSize: 8, onClick: () => runAndClose(() => { const ev = this.run.events.spawn('wifi_outage', this.run.elapsedSec); this.setBanner(`${ev.title} — ${ev.counterHint}`); }) }),
      makeButton({ label: 'SPAWN BUG STORM', fontSize: 8, onClick: () => runAndClose(() => { this.run.events.spawn('bug_storm', this.run.elapsedSec); this.spawnBugStorm(); }) }),
      makeButton({ label: 'SPAWN FLICKER', fontSize: 8, onClick: () => runAndClose(() => { this.run.events.spawn('power_flicker', this.run.elapsedSec); }) }),
      makeButton({ label: 'SPAWN ALL TASKS', fontSize: 8, onClick: () => runAndClose(() => { this.run.tasks.spawnTask(this.run.elapsedSec, 'debug'); this.run.tasks.spawnTask(this.run.elapsedSec, 'algo'); this.run.tasks.spawnTask(this.run.elapsedSec, 'ml'); this.run.tasks.spawnTask(this.run.elapsedSec, 'api'); this.run.tasks.spawnTask(this.run.elapsedSec, 'design'); this.run.tasks.spawnTask(this.run.elapsedSec, 'pitch'); }) }),
    );
    panel.append(hdr, grid);
    ov.append(panel);
    this.modal = ov;
  }

  private closeModal(): void {
    if (!this.modal) return;
    if (this.modal instanceof MinimapOverlay || this.modal instanceof SettingsModal) this.modal.destroy();
    else this.modal.remove();
    this.modal = undefined;
  }

  private goDemoDay(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    wipeSceneTo(this, 'DemoDayScene');
  }
}
