import Phaser from 'phaser';
import { configureScrollingScene, isDebugMode, makeWorldLabel } from '../config/render';
import { CREW_BALANCE } from '../data/balance';
import { HALL_COLS, HALL_DESKS, HALL_PROPS, HALL_ROOMS, HALL_ROWS, HALL_TILE, HALL_WORLD_H, HALL_WORLD_W, buildWalkGrid, getRoomAtTile } from '../content/hallMap';
import { JUDGES } from '../content/roster';
import { CrewmateEntity } from '../entities/Crewmate';
import { DeskEntity } from '../entities/Desk';
import { JudgeEntity } from '../entities/Judge';
import { PlayerEntity } from '../entities/Player';
import { HALLUCINATING_AI_SUGGESTIONS } from '../content/aiSuggestions';
import { getLevelDef, getWorldDef } from '../content/levels';
import { PROBLEM_POOL } from '../content/problems';
import { CURSE_LABELS, applyCounterSabotage, findRewindTarget, moraleToSpeedFactor, pickRandomCurse, pushRewindSnapshot, recordGhostSample, sampleGhostPosition, stepLowGravity, tickRivals } from '../systems/CampaignSystems';
import { loadCampaign } from '../systems/save';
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
  private velX = 0;
  private velY = 0;
  private ghostSprite?: Phaser.GameObjects.Sprite;
  private ghostPlayback: Array<{ t: number; x: number; y: number }> = [];
  private perksEl?: HTMLDivElement;
  private rivalEl?: HTMLDivElement;
  private meterEl?: HTMLDivElement;
  private incidentTimer = 0;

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
    const lvl = this.run.levelId ? getLevelDef(this.run.levelId) : undefined;
    const world = lvl ? getWorldDef(lvl.worldIndex) : undefined;
    audio.setMusicMood(this.run.durationSec - this.run.elapsedSec < 45 ? 'urgent' : (world?.musicMood ?? 'hall'));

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
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,E,R,F,M,N,V,Z,TAB,F10') as Record<string, Phaser.Input.Keyboard.Key>;
    this.velX = 0;
    this.velY = 0;
    this.incidentTimer = 0;
    this.ghostPlayback = this.run.levelId ? (loadCampaign().ghostRuns[this.run.levelId] ?? []) : [];
    if (this.ghostPlayback.length > 0) {
      this.ghostSprite = this.add.sprite(this.player.x, this.player.y, 'cc-player-down-0').setAlpha(0.38).setTint(0x73eff7).setDepth(12);
    } else {
      this.ghostSprite = undefined;
    }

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
      else if (e.key === 'x' || e.key === 'X') { this.openBonusLabMenu(); }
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
      if (Phaser.Input.Keyboard.JustDown(this.keys.Z)) this.tryGitRewind();
      this.updateCampaignSystems(dtSec);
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

    // Room lighting tints + crisp compact floor plaques
    for (const r of HALL_ROOMS) {
      this.add.rectangle((r.x + r.w / 2) * HALL_TILE, (r.y + r.h / 2) * HALL_TILE, r.w * HALL_TILE, r.h * HALL_TILE, r.tint, r.tintAlpha).setDepth(3);
      makeWorldLabel(this, (r.x + r.w / 2) * HALL_TILE, (r.y + 1.1) * HALL_TILE, r.name.toUpperCase(), '#f4f5f0', '#0f1019', 5).setAlpha(0.8);
    }
  }

  private renderProps(): void {
    for (const p of HALL_PROPS) {
      const x = p.tileX * HALL_TILE + 8;
      const y = p.tileY * HALL_TILE + 8;
      if (p.kind === 'standup') {
        this.add.image(x, y, WORLD_TEX.standupTable).setDepth(10);
        this.tablePos = { x, y };
        makeWorldLabel(this, x, y - 18, '[R] STANDUP', '#ffcd5a', '#0f1019', 18);
      } else if (p.kind === 'board') {
        this.add.image(x, y, WORLD_TEX.teamBoard).setDepth(10);
        this.boardPos = { x, y };
        makeWorldLabel(this, x, y - 12, '[E] BOARD', '#73eff7', '#0f1019', 18);
      } else if (p.kind === 'router') {
        this.add.image(x, y, WORLD_TEX.router).setDepth(10);
        this.routerPos = { x, y };
        makeWorldLabel(this, x, y - 10, '[E] ROUTER', '#a7f070', '#0f1019', 18);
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
    if (this.run.activeCurse === 'reversed_controls') { dx = -dx; dy = -dy; }
    if (dx !== 0 || dy !== 0) {
      if (Math.abs(dx) >= Math.abs(dy)) this.player.facing = dx < 0 ? 'left' : 'right';
      else this.player.facing = dy < 0 ? 'up' : 'down';
      if (dx && dy) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
    }

    const tx = Math.floor(this.player.x / HALL_TILE);
    const ty = Math.floor(this.player.y / HALL_TILE);
    const curRoom = getRoomAtTile(tx, ty);
    const inSpill = this.run.events.active?.type === 'coffee_spill' && curRoom?.id === this.run.events.active.spillRoomId;
    const moraleFactor = moraleToSpeedFactor(this.run.morale);
    const speed = CREW_BALANCE.hall.playerSpeed * moraleFactor * (inSpill ? CREW_BALANCE.hall.spillSlowFactor : 1);

    const lvl = this.run.levelId ? getLevelDef(this.run.levelId) : undefined;
    const world = lvl ? getWorldDef(lvl.worldIndex) : undefined;
    if (world?.lowGravity) {
      const nv = stepLowGravity(this.velX, this.velY, dx, dy, dtSec, speed * 1.15);
      this.velX = nv.vx;
      this.velY = nv.vy;
      const nx = this.player.x + this.velX * dtSec;
      const ny = this.player.y + this.velY * dtSec;
      if (this.canWalkAt(nx, this.player.y)) this.player.setPosition(nx, this.player.y); else this.velX = 0;
      if (this.canWalkAt(this.player.x, ny)) this.player.setPosition(this.player.x, ny); else this.velY = 0;
    } else {
      const nx = this.player.x + dx * speed * dtSec;
      const ny = this.player.y + dy * speed * dtSec;
      if (this.canWalkAt(nx, this.player.y)) this.player.setPosition(nx, this.player.y);
      if (this.canWalkAt(this.player.x, ny)) this.player.setPosition(this.player.x, ny);
    }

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
        const curseMult = this.run.activeCurse ? 2 : 1;
        gained = (breakdown.total + (task.isBonus ? CREW_BALANCE.tasks.bonusObjectivePoints : 0)) * curseMult;
        if (task.isBonus) this.run.bonusCompleted += 1;
        this.run.points += gained;
        this.run.oxygen = Math.min(100, this.run.oxygen + 18);
        this.run.power = Math.min(100, this.run.power + 16);
        this.run.hype = Math.min(100, this.run.hype + 6);
        this.run.sabotageAmmo += 1;
        this.maybeApplyCursedTask();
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
    tl.style.cssText = `position:absolute;top:10px;left:10px;width:270px;pointer-events:auto;background:${c.ink}e0;border:3px solid ${c.silver};padding:8px;box-shadow:3px 3px 0 ${c.outline};`;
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
    br.style.cssText = 'position:absolute;bottom:10px;right:10px;display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;pointer-events:auto;';
    br.append(
      makeButton({ label: 'USE [E]', bg: c.forest, border: c.lime, fontSize: 8, padding: '6px 7px', onClick: () => this.handleInteract() }),
      makeButton({ label: 'LAB [X]', bg: c.navy, border: c.gold, fontSize: 8, padding: '6px 7px', onClick: () => this.openBonusLabMenu() }),
      makeButton({ label: 'REWIND [Z]', bg: c.plum, border: c.pink, fontSize: 8, padding: '6px 7px', onClick: () => this.tryGitRewind() }),
      makeButton({ label: 'STANDUP [R]', bg: c.crimson, border: c.coral, fontSize: 8, padding: '6px 7px', onClick: () => this.tryStandup() }),
      makeButton({ label: 'ASSIST [F]', bg: c.teal, border: c.mint, fontSize: 8, padding: '6px 7px', onClick: () => this.tryAssist() }),
      makeButton({ label: 'MAP [M]', bg: c.navy, border: c.sky, fontSize: 8, padding: '6px 7px', onClick: () => this.toggleMap() }),
      makeButton({ label: 'NOTES [N]', bg: c.charcoal, border: c.gold, fontSize: 8, padding: '6px 7px', onClick: () => this.openNotebook() }),
      makeButton({ label: 'SET', bg: c.charcoal, border: c.silver, fontSize: 8, padding: '6px 7px', onClick: () => this.openSettings() }),
    );

    // Bottom-left compact meters (morale/O2/perks/rivals)
    const bl = document.createElement('div');
    bl.style.cssText = `position:absolute;bottom:10px;left:10px;display:grid;gap:4px;pointer-events:auto;max-width:250px;`;
    this.meterEl = document.createElement('div');
    this.meterEl.style.cssText = `background:${c.ink}e0;border:2px solid ${c.silver};padding:5px 8px;font-size:8px;color:${c.mint};line-height:1.4;`;
    this.perksEl = document.createElement('div');
    this.perksEl.style.cssText = `font-size:8px;color:${c.gold};background:${c.ink}d0;padding:3px 6px;display:none;`;
    this.rivalEl = document.createElement('div');
    this.rivalEl.style.cssText = `background:${c.ink}e0;border:2px solid ${c.pink};padding:5px 8px;font-size:8px;color:${c.paper};line-height:1.4;display:none;cursor:pointer;`;
    this.rivalEl.title = 'Click to counter-sabotage leading rival!';
    this.rivalEl.addEventListener('click', () => this.triggerCounterSabotage());
    bl.append(this.rivalEl, this.perksEl, this.meterEl);

    root.append(tl, tc, tr, this.bannerEl, bl, br);
    (document.querySelector('#app') ?? document.body).append(root);
    this.hudRoot = root;
  }

  private updateCampaignSystems(dtSec: number): void {
    // 1. Rewind snapshot ring buffer & ghost recording
    pushRewindSnapshot(this.run.rewindSnapshots, {
      elapsedSec: this.run.elapsedSec,
      points: this.run.points,
      combo: this.run.combo,
      playerX: this.player.x,
      playerY: this.player.y,
      morale: this.run.morale,
    });
    recordGhostSample(this.run.ghostSamples, this.run.elapsedSec, this.player.x, this.player.y);
    if (this.ghostSprite && this.ghostPlayback.length > 0) {
      const gp = sampleGhostPosition(this.ghostPlayback, this.run.elapsedSec);
      if (gp) this.ghostSprite.setPosition(gp.x, gp.y);
    }

    // 2. Active curse expiry
    if (this.run.activeCurse && this.run.elapsedSec >= this.run.curseEndsAtSec) {
      this.run.activeCurse = null;
      this.cameras.main.setAngle(0);
      showToast('CURSE LIFTED', 'Back to normal!', '#a7f070', 1800);
    }

    // 3. Level/World signature mechanics
    const lvl = this.run.levelId ? getLevelDef(this.run.levelId) : undefined;
    const world = lvl ? getWorldDef(lvl.worldIndex) : undefined;
    const ratio = this.run.elapsedSec / Math.max(1, this.run.durationSec);

    // Mid-run Pivot (Level 2-2 or CTO tier)
    if (!this.run.pivotDone && ratio >= 0.48 && (lvl?.id === '2-2' || lvl?.id === '4-3' || this.run.difficultyTier === 'cto')) {
      this.run.pivotDone = true;
      const alt = this.run.rng.pick(PROBLEM_POOL);
      this.run.problem = { ...alt, requiredPoints: this.run.targetPoints, source: 'error' };
      this.run.tasks.spawnTask(this.run.elapsedSec, undefined, true);
      audio.play('chaos');
      this.setBanner(`PIVOT! New brief: ${alt.title.toUpperCase()}!`);
      showToast('MID-RUN PIVOT!', `New goal: ${alt.title} (bonus task spawned!)`, '#ffcd5a', 3800);
    }

    // World 2 Startup Runway burn
    if (world?.hasRunway) {
      this.run.runwayCash = Math.max(0, this.run.runwayCash - dtSec * 3.8);
    }

    // World 5 Orbital Station O2 & Power decay
    if (world?.lowGravity) {
      this.run.oxygen = Math.max(10, this.run.oxygen - dtSec * 0.9);
      this.run.power = Math.max(10, this.run.power - dtSec * 0.7);
    }

    // Incident Response War Room Boss (2-B)
    if (lvl?.bossKind === 'incident') {
      this.incidentTimer += dtSec;
      if (this.incidentTimer >= 4) {
        this.incidentTimer = 0;
        const loss = 1 + this.run.tasks.getBrokenCount();
        this.run.customersLost += loss;
        this.setBanner(`WAR ROOM ALERT! LOST CUSTOMERS: ${this.run.customersLost}`);
      }
    }

    // World 4+ Rival Teams live race
    if (world?.hasRivals || this.run.difficultyTier === 'cto') {
      const ev = tickRivals(this.run.rivals, dtSec, this.run.rng);
      if (ev.sabotage && ev.by) {
        audio.play('chaos');
        if (ev.sabotage === 'rumor') this.run.morale = Math.max(15, this.run.morale - 14);
        showToast('RIVAL SABOTAGE!', `${ev.by} launched ${ev.sabotage.replace('_', ' ')}!`, '#e67eb5', 2800);
      }
      if (this.rivalEl) {
        this.rivalEl.style.display = 'block';
        const top = [...this.run.rivals].sort((a, b) => b.points - a.points).slice(0, 2);
        this.rivalEl.textContent = `RIVALS (AMMO ${this.run.sabotageAmmo}): ${top.map((r) => `${r.name.slice(0, 6)} ${Math.round(r.points)}`).join(' | ')}`;
      }
    }

    // Update bottom-left meters
    if (this.meterEl) {
      const extras: string[] = [`MORALE ${Math.round(this.run.morale)}%`, `Z-REWIND:${this.run.rewindCharges}`];
      if (world?.hasRunway) extras.push(`$${Math.round(this.run.runwayCash)}k`);
      if (world?.lowGravity) extras.push(`O2:${Math.round(this.run.oxygen)}%`);
      if (lvl?.bossKind === 'incident') extras.push(`LOST:${this.run.customersLost}`);
      this.meterEl.textContent = extras.join('  ');
    }
    if (this.perksEl) {
      if (this.run.activePerks.length > 0) {
        this.perksEl.style.display = 'block';
        this.perksEl.textContent = `PERKS: ${this.run.activePerks.map((p) => p.name.split(' ')[0]).join(', ')}`;
      } else {
        this.perksEl.style.display = 'none';
      }
    }

    // Low morale Panic recovery hint / Pizza Party chance
    if (this.run.morale < 30 && this.run.rng.chance(dtSec * 0.04)) {
      this.run.morale = 100;
      audio.play('perfect');
      showToast('PIZZA PARTY!', 'Morale reset to 100%! Back to speed!', '#ffcd5a', 2600);
    }

    // World 3+ Hallucinating AI popup once mid-run
    if (world?.hasHallucinatingAi && !this.run.midPerkDraftDone && ratio >= 0.35 && !this.modal && !this.activeRunner) {
      this.run.midPerkDraftDone = true;
      this.openHallucinatingAiPrompt();
    }
  }

  private tryGitRewind(): void {
    if (this.run.rewindCharges <= 0) {
      showToast('NO REWINDS LEFT', 'Buy extra Git Rewind in Shop!', '#94b0c2', 1600);
      return;
    }
    const snap = findRewindTarget(this.run.rewindSnapshots, this.run.elapsedSec, 15);
    if (!snap) return;
    this.run.rewindCharges -= 1;
    this.run.elapsedSec = snap.elapsedSec;
    this.run.points = snap.points;
    this.run.combo = snap.combo;
    this.run.morale = snap.morale;
    this.player.setPosition(snap.playerX, snap.playerY);
    this.particles.burst(snap.playerX, snap.playerY, [0xe67eb5, 0x73eff7, 0xffcd5a], 16);
    fxShake(this, 0.005, 160);
    audio.play('clue');
    showToast('GIT REWIND [Z]!', 'Reverted ~15s (mistake-free)!', '#e67eb5', 2600);
  }

  private triggerCounterSabotage(): void {
    if (this.run.sabotageAmmo <= 0) {
      showToast('NO AMMO', 'Finish tasks to earn counter-sabotage ammo!', '#94b0c2', 1600);
      return;
    }
    this.run.sabotageAmmo -= 1;
    const hit = applyCounterSabotage(this.run.rivals);
    audio.play('perfect');
    showToast('COUNTER-SABOTAGE!', `Dropped ${hit.targetName} by -${hit.delta} pts!`, '#a7f070', 2200);
  }

  private openHallucinatingAiPrompt(): void {
    const sug = this.run.rng.pick(HALLUCINATING_AI_SUGGESTIONS);
    const c = pal();
    const ov = openOverlay(1460);
    const panel = makePanel(18, c.mint);
    panel.style.width = 'min(620px, 94%)';
    const h = document.createElement('h2');
    h.textContent = 'SERVER-ROOM AI ASSISTANT';
    h.style.cssText = `font-size:12px;color:${c.gold};margin:0 0 8px;`;
    const p = document.createElement('p');
    p.textContent = `"${sug.text}"`;
    p.style.cssText = `font-size:10px;color:${c.paper};line-height:1.6;margin:0 0 14px;background:${c.slateDark};padding:10px;border:2px solid ${c.slate};`;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;';
    row.append(
      makeButton({
        label: 'ACCEPT ADVICE', bg: c.forest, border: c.lime, fontSize: 9,
        onClick: () => {
          this.closeModal();
          if (sug.isHallucination) {
            this.run.points = Math.max(0, this.run.points - 70);
            this.run.mistakes.record('wrong_fix', 'Hallucinating AI', this.run.elapsedSec, sug.tell);
            audio.play('error');
            showToast('HALLUCINATION!', `-70 pts! (${sug.tell})`, '#ef6f57', 3400);
          } else {
            this.run.points += 110;
            this.run.sabotageAmmo += 1;
            audio.play('perfect');
            showToast('LEGIT TIP!', `+110 pts +1 ammo! (${sug.tell})`, '#a7f070', 3000);
          }
        },
      }),
      makeButton({
        label: 'REJECT (SUSPICIOUS)', bg: c.crimson, border: c.coral, fontSize: 9,
        onClick: () => {
          this.closeModal();
          if (sug.isHallucination) {
            this.run.points += 90;
            audio.play('perfect');
            showToast('NICE CATCH!', `Rejected hallucination! +90 pts`, '#a7f070', 3000);
          } else {
            audio.play('click');
            showToast('PLAYED SAFE', `That one was actually real (${sug.tell})`, '#ffcd5a', 2600);
          }
        },
      }),
    );
    panel.append(h, p, row);
    ov.append(panel);
    this.modal = ov;
  }

  private maybeApplyCursedTask(): void {
    const lvl = this.run.levelId ? getLevelDef(this.run.levelId) : undefined;
    if (lvl && lvl.worldIndex >= 3 && this.run.rng.chance(0.18) && !this.run.activeCurse) {
      const curse = pickRandomCurse(this.run.rng);
      this.run.activeCurse = curse;
      this.run.curseEndsAtSec = this.run.elapsedSec + 10;
      if (curse === 'screen_flip') this.cameras.main.setAngle(180);
      showToast('CURSED TASK!', `${CURSE_LABELS[curse]} — 2x points!`, '#b8374b', 2800);
    }
  }

  private updateHud(): void {
    if (!this.timerEl || !this.ptsEl || !this.comboEl || !this.roomEl || !this.teamBar || !this.pointsBar || !this.taskListBody) return;
    const rem = Math.max(0, this.run.durationSec - this.run.elapsedSec);
    this.timerEl.textContent = formatClock(rem);
    this.timerEl.style.color = rem <= 30 ? '#ef6f57' : '#f4f5f0';
    this.roomEl.textContent = `${this.run.lastRoomName.toUpperCase()} | ${this.run.difficultyTier.toUpperCase()}`;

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
        line.textContent = `${t.status === 'broken' ? '!' : '•'} ${t.desk.toUpperCase()}: ${t.title.slice(0, 22)}`;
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

  private openBonusLabMenu(): void {
    if (this.activeRunner || this.modal) return;
    const c = pal();
    const ov = openOverlay(1420);
    const panel = makePanel(16, c.gold);
    panel.style.width = 'min(680px, 94%)';
    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;';
    const h = document.createElement('h2');
    h.textContent = 'SPECIAL CHALLENGES (BONUS PTS)';
    h.style.cssText = `font-size:12px;color:${c.gold};margin:0;`;
    hdr.append(h, makeButton({ label: 'CLOSE', fontSize: 8, padding: '5px 8px', onClick: () => this.closeModal() }));
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;';
    const items: Array<{ label: string; kind: 'regex' | 'sql' | 'merge' | 'bigo' | 'security' | 'unittest' | 'circuit' | 'branch' | 'pair' }> = [
      { label: 'REGEX DUEL', kind: 'regex' },
      { label: 'SQL BUILDER', kind: 'sql' },
      { label: 'MERGE RESOLVER', kind: 'merge' },
      { label: 'BIG-O FIRE', kind: 'bigo' },
      { label: 'SECURITY PATCH', kind: 'security' },
      { label: 'UNIT TEST HUNT', kind: 'unittest' },
      { label: 'LOGIC CIRCUIT', kind: 'circuit' },
      { label: 'BRANCH MERGE', kind: 'branch' },
      { label: 'PAIR RHYTHM', kind: 'pair' },
    ];
    items.forEach((it) => {
      grid.append(makeButton({
        label: it.label, bg: c.navy, border: c.mint, fontSize: 8,
        onClick: () => {
          this.closeModal();
          const runner = createMinigameRunner(it.kind);
          this.activeRunner = runner;
          if (this.input.keyboard) { this.input.keyboard.resetKeys(); this.input.keyboard.enabled = false; }
          void runner.start(
            { id: `sp-${it.kind}`, desk: 'debug', title: it.label, difficulty: this.run.difficultyTier === 'cto' ? 'hard' : this.run.difficultyTier === 'intern' ? 'easy' : 'medium' },
            { problem: this.run.problem, rng: this.run.rng, teamProgressRatio: this.run.tasks.getTeamProgressRatio(), unfixedBugs: this.run.tasks.getBrokenCount(), colorblind: audio.getSettings().colorblindPalette, onMistake: (m) => this.run.mistakes.record(m.type, it.label, this.run.elapsedSec, m.detail) },
          ).then((res) => {
            this.activeRunner = undefined;
            if (this.input.keyboard) { this.input.keyboard.enabled = true; this.input.keyboard.resetKeys(); }
            if (res.detail) this.run.reviewExplanations.push({ title: it.label, note: res.detail });
            if (res.success) {
              const pts = Math.round((it.kind === 'branch' ? 200 : 110) * (0.6 + res.quality * 0.6));
              this.run.points += pts;
              this.run.sabotageAmmo += 1;
              showToast('CHALLENGE WON!', `${it.label}: +${pts} pts`, '#a7f070', 2200);
            }
          });
        },
      }));
    });
    panel.append(hdr, grid);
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
      makeButton({ label: 'OPEN DEBUG TASK', fontSize: 8, onClick: () => runAndClose(() => { const d = this.desks.find((x) => x.spec.deskType === 'debug'); const t = this.run.tasks.getOpenForDesk('debug') ?? this.run.tasks.spawnTask(this.run.elapsedSec, 'debug'); if (d && t) this.launchDeskMinigame(d, t.id); }) }),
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
