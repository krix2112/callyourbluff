import Phaser from 'phaser';
import { PALETTE } from '../config/palette';
import { configurePixelScene, DESIGN_HEIGHT, DESIGN_WIDTH, isDebugMode, PX } from '../config/render';
import {
  STACK_STAGES,
  generateEndlessStackStage,
  pickGateQuestion,
  pickHintElimination,
  runGateTestCases,
  type StackEnemyKind,
  type StackPowerUpType,
  type StackQuestion,
  type StackStageDef,
  type StackThemeId,
} from '../content/stackRunLevels';
import { ensureAvatarTextures } from '../systems/art';
import { audio } from '../systems/audio';
import { fxFloatText, fxHitStop, fxShake, ParticlePool, syncCrtOverlay, wipeSceneTo } from '../systems/fx';
import { formatClock } from '../systems/rng';
import { defaultRunConfig } from '../systems/runState';
import { loadStackRunProgress, saveStackRunStageResult } from '../systems/save';
import { makeButton, makePanel, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';

interface ActivePlatform {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  w: number;
  h: number;
  kind: 'brick' | 'moving' | 'spring' | 'cloud';
  moveDx: number;
  moveDy: number;
  speed: number;
  dx: number;
  dy: number;
  rect: Phaser.GameObjects.Container;
}

interface ActiveBlock {
  x: number;
  y: number;
  reward: StackPowerUpType | 'coins';
  used: boolean;
  bumpOffset: number;
  visual: Phaser.GameObjects.Container;
}

interface ActivePickup {
  type: StackPowerUpType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  collected: boolean;
  visual: Phaser.GameObjects.Container;
}

interface ActiveGate {
  id: string;
  x: number;
  y: number;
  h: number;
  bossHp: number;
  maxHp: number;
  difficulty: 'easy' | 'medium' | 'hard';
  label: string;
  cleared: boolean;
  visual: Phaser.GameObjects.Container;
}

interface ActiveEnemy {
  kind: StackEnemyKind;
  x: number;
  y: number;
  baseY: number;
  minX: number;
  maxX: number;
  speed: number;
  dir: number;
  alive: boolean;
  visual: Phaser.GameObjects.Container;
}

interface ActiveCoin {
  x: number;
  y: number;
  isHint: boolean;
  collected: boolean;
  visual: Phaser.GameObjects.Rectangle | Phaser.GameObjects.Text;
}

interface ActiveFlag {
  x: number;
  reached: boolean;
  pole: Phaser.GameObjects.Rectangle;
  cloth: Phaser.GameObjects.Rectangle;
}

interface MissedReview {
  title: string;
  category: string;
  explanation: string;
  status: 'MISSED' | 'HINTED';
}

interface ThemeColors {
  sky: number;
  horizon: number;
  farCity: number;
  groundFill: number;
  groundTop: number;
  accent: number;
  brick: number;
}

const THEMES: Record<StackThemeId, ThemeColors> = {
  campus: {
    sky: 0x1a1c2c, horizon: 0x262d42, farCity: 0x364059,
    groundFill: 0x62402c, groundTop: 0x38b764, accent: 0xffcd5a, brick: 0x9b6b43,
  },
  cloud: {
    sky: 0x233063, horizon: 0x257179, farCity: 0x313a52,
    groundFill: 0x364059, groundTop: 0x73eff7, accent: 0x4db8ff, brick: 0x566c86,
  },
  orbital: {
    sky: 0x0f1019, horizon: 0x3a2a68, farCity: 0x1a1c2c,
    groundFill: 0x262d42, groundTop: 0xa7f070, accent: 0xe67eb5, brick: 0x6d3470,
  },
};

const POWERUP_META: Record<StackPowerUpType, { label: string; short: string; color: number }> = {
  espresso: { label: 'SUPER ESPRESSO!', short: 'E', color: PALETTE.amber },
  star: { label: 'STAR COMPILER!', short: '*', color: PALETTE.gold },
  magnet: { label: 'DUCK MAGNET!', short: 'U', color: PALETTE.mint },
  hint: { label: '+1 HINT SCROLL!', short: '?', color: PALETTE.sky },
  boots: { label: 'OVERCLOCK BOOTS!', short: '^', color: PALETTE.lime },
  heart: { label: '+1 HEART!', short: '+', color: PALETTE.coral },
};

export class StackRunScene extends Phaser.Scene {
  private stage?: StackStageDef;
  private endlessWave = 1;
  private endlessSeed = '';
  private mode: 'menu' | 'play' | 'gate' | 'paused' | 'vault' | 'over' = 'menu';

  // World & visuals
  private worldLayer?: Phaser.GameObjects.Container;
  private vaultLayer?: Phaser.GameObjects.Container;
  private particles?: ParticlePool;
  private hero?: Phaser.GameObjects.Container;
  private heroSprite?: Phaser.GameObjects.Sprite;
  private heroGlow?: Phaser.GameObjects.Rectangle;
  private flagCloth?: Phaser.GameObjects.Rectangle;

  // Entities
  private platforms: ActivePlatform[] = [];
  private blocks: ActiveBlock[] = [];
  private pickups: ActivePickup[] = [];
  private gates: ActiveGate[] = [];
  private enemies: ActiveEnemy[] = [];
  private coins: ActiveCoin[] = [];
  private checkpoints: ActiveFlag[] = [];
  private vaultCoins: ActiveCoin[] = [];
  private vaultBlock?: ActiveBlock;
  private vaultCleared = false;

  // Physics
  private px = 36;
  private py = 126;
  private vx = 0;
  private vy = 0;
  private facing = 1;
  private onGround = false;
  private coyoteTimer = 0;
  private jumpBuffer = 0;
  private doubleJumpReady = false;
  private invulnTimer = 0;
  private camX = 0;
  private animTime = 0;
  private pipeCooldown = 0;

  // Gameplay stats
  private hearts = 3;
  private maxHearts = 4;
  private hasEspresso = false;
  private starTimer = 0;
  private magnetTimer = 0;
  private bootsTimer = 0;
  private hints = 2;
  private score = 0;
  private coinCount = 0;
  private combo = 1;
  private elapsedSec = 0;
  private checkpointX = 36;
  private checkpointY = 126;
  private gatesCleared = 0;
  private testCasesGreen = 0;
  private hintsUsed = 0;
  private enemiesStomped = 0;
  private usedQuestionIds = new Set<string>();
  private missedReviews: MissedReview[] = [];
  private activeGateFailedCount = 0;
  private gateLockout = 0;
  private gateKeyHandler?: (e: KeyboardEvent) => void;

  // Input & DOM
  private keys = new Set<string>();
  private hudRoot?: HTMLDivElement;
  private overlay?: HTMLDivElement;
  private qaPanel?: HTMLDivElement;
  private hudRefs?: {
    left: HTMLDivElement;
    mid: HTMLDivElement;
    right: HTMLDivElement;
  };
  private keyDownHandler?: (e: KeyboardEvent) => void;
  private keyUpHandler?: (e: KeyboardEvent) => void;

  constructor() { super('StackRunScene'); }

  create(data?: { stageId?: string; endless?: boolean; wave?: number; carryScore?: number; seed?: string }): void {
    configurePixelScene(this);
    syncCrtOverlay();
    this.cameras.main.setBackgroundColor('#0f1019');
    audio.setMusicMood('urgent');

    this.bindInput();
    this.events.once('shutdown', () => this.cleanupAll());

    if (data?.endless) {
      this.endlessWave = data.wave ?? 1;
      this.endlessSeed = data.seed ?? `sr-${Date.now()}`;
      this.score = data.carryScore ?? 0;
      this.startStage(generateEndlessStackStage(this.endlessSeed, this.endlessWave), this.endlessWave > 1);
      return;
    }
    if (data?.stageId) {
      const found = STACK_STAGES.find((s) => s.id === data.stageId) ?? STACK_STAGES[0]!;
      this.startStage(found, false);
      return;
    }
    this.showStageSelect();
  }

  private bindInput(): void {
    this.keys.clear();
    const down = (e: KeyboardEvent): void => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'w', 'a', 's', 'd'].includes(k)) {
        if (this.mode === 'play' || this.mode === 'vault') e.preventDefault();
      }
      if (!this.keys.has(k)) {
        if (k === ' ' || k === 'w' || k === 'arrowup') this.jumpBuffer = 0.13;
        if (k === 'm') { audio.unlock(); audio.toggleMute(); }
        if (k === 'f10' && isDebugMode()) { e.preventDefault(); this.toggleQaPanel(); }
        if ((k === 'escape' || k === 'p') && (this.mode === 'play' || this.mode === 'vault')) {
          this.openPause();
        } else if (k === 'escape' && this.mode === 'paused') {
          this.closeOverlay();
          this.mode = this.vaultLayer?.visible ? 'vault' : 'play';
        }
      }
      this.keys.add(k);
    };
    const up = (e: KeyboardEvent): void => {
      const k = e.key.toLowerCase();
      this.keys.delete(k);
      // Variable jump height: release jump early to cut upward arc smoothly
      if ((k === ' ' || k === 'w' || k === 'arrowup') && this.vy < -65) {
        this.vy *= 0.56;
      }
    };
    this.keyDownHandler = down;
    this.keyUpHandler = up;
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
  }

  private cleanupAll(): void {
    if (this.keyDownHandler) window.removeEventListener('keydown', this.keyDownHandler);
    if (this.keyUpHandler) window.removeEventListener('keyup', this.keyUpHandler);
    this.keyDownHandler = undefined;
    this.keyUpHandler = undefined;
    this.closeOverlay();
    this.hudRoot?.remove();
    this.hudRoot = undefined;
    this.qaPanel?.remove();
    this.qaPanel = undefined;
    this.particles?.destroy();
    this.particles = undefined;
  }

  private closeOverlay(): void {
    if (this.gateKeyHandler) {
      window.removeEventListener('keydown', this.gateKeyHandler);
      this.gateKeyHandler = undefined;
    }
    this.overlay?.remove();
    this.overlay = undefined;
  }

  // ---------- Stage Select Screen ----------
  private showStageSelect(): void {
    this.mode = 'menu';
    this.worldLayer?.destroy();
    this.vaultLayer?.destroy();
    this.hudRoot?.remove();
    this.hudRoot = undefined;
    this.closeOverlay();
    audio.setMusicMood('title');

    const c = pal();
    const prog = loadStackRunProgress();
    const ov = openOverlay(600);
    ov.style.background = 'rgba(15, 16, 25, 0.92)';
    this.overlay = ov;

    const panel = makePanel(18, c.mint);
    panel.style.width = 'min(900px, 96%)';
    panel.style.maxHeight = '95%';
    panel.style.overflow = 'auto';

    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;';
    const title = document.createElement('h1');
    title.textContent = 'STACK RUN — CODE PLATFORMER';
    title.style.cssText = `font-size:14px;color:${c.gold};margin:0;`;
    hdr.append(
      title,
      makeButton({
        label: 'BACK TO TITLE', fontSize: 8, padding: '6px 9px',
        onClick: () => { this.closeOverlay(); wipeSceneTo(this, 'TitleScene'); },
      }),
    );

    const sub = document.createElement('div');
    sub.textContent = 'Run, jump, bonk ?-blocks for power-ups, stomp bugs, drop down green pipes & shatter coding Firewall Gates with real test cases!';
    sub.style.cssText = `font-size:8px;color:${c.silver};line-height:1.55;margin-bottom:12px;`;

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:10px;margin-bottom:12px;';

    STACK_STAGES.forEach((st) => {
      const unlocked = prog.unlockedStages.includes(st.id) || isDebugMode();
      const stars = prog.stageStars[st.id] ?? 0;
      const best = prog.stageBestScores[st.id] ?? 0;
      const bestTime = prog.stageBestTimesSec[st.id];
      const card = document.createElement('div');
      card.style.cssText = `padding:11px;background:${unlocked ? c.slateDark : c.ink};border:3px solid ${unlocked ? c.mint : c.charcoal};display:grid;gap:7px;`;
      const top = document.createElement('div');
      top.textContent = `STAGE ${st.index}: ${st.name.toUpperCase()}`;
      top.style.cssText = `font-size:9px;color:${unlocked ? c.gold : c.slate};line-height:1.4;`;
      const desc = document.createElement('div');
      desc.textContent = st.subtitle;
      desc.style.cssText = `font-size:7px;color:${unlocked ? c.paper : c.slate};line-height:1.5;`;
      const stat = document.createElement('div');
      stat.textContent = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}  BEST ${best}p${bestTime ? `  ${bestTime}s` : ''}`;
      stat.style.cssText = `font-size:7px;color:${c.lime};`;
      const playBtn = makeButton({
        label: unlocked ? 'PLAY STAGE' : 'LOCKED',
        bg: unlocked ? c.forest : c.charcoal,
        border: unlocked ? c.lime : c.slate,
        fontSize: 8,
        padding: '7px 8px',
        onClick: () => {
          if (!unlocked) return;
          audio.unlock();
          audio.play('confirm');
          this.startStage(st, false);
        },
      });
      playBtn.disabled = !unlocked;
      card.append(top, desc, stat, playBtn);
      grid.append(card);
    });

    // Endless card
    const endCard = document.createElement('div');
    endCard.style.cssText = `padding:11px;background:#261a3d;border:3px solid ${c.pink};display:grid;gap:7px;`;
    const et = document.createElement('div');
    et.textContent = 'ENDLESS PIPELINE';
    et.style.cssText = `font-size:9px;color:${c.pink};`;
    const ed = document.createElement('div');
    ed.textContent = 'Seeded infinite waves with ramping difficulty & random power-ups!';
    ed.style.cssText = `font-size:7px;color:${c.paper};line-height:1.5;`;
    const es = document.createElement('div');
    es.textContent = `BEST: ${prog.endlessBestScore}p  |  MAX WAVE ${prog.endlessBestWave}`;
    es.style.cssText = `font-size:7px;color:${c.gold};`;
    endCard.append(et, ed, es, makeButton({
      label: 'PLAY ENDLESS',
      bg: c.plum, border: c.gold, fontSize: 8, padding: '7px 8px',
      onClick: () => {
        audio.unlock();
        audio.play('confirm');
        this.endlessWave = 1;
        this.endlessSeed = `sr-${Date.now()}`;
        this.score = 0;
        this.startStage(generateEndlessStackStage(this.endlessSeed, 1), false);
      },
    }));
    grid.append(endCard);

    const legend = document.createElement('div');
    legend.style.cssText = `background:${c.outline};border:2px solid ${c.slate};padding:9px;font-family:${UI_FONT};font-size:7px;color:${c.paper};line-height:1.7;`;
    legend.textContent = [
      'CONTROLS: A/D or ARROWS Move  |  W/UP/SPACE Jump (hold=high)  |  S/DOWN Enter Green Pipe  |  1/2/3 Answer Gate  |  H Hint  |  P Pause  |  M Mute',
      'POWER-UPS: [E] Espresso (absorbs 1 hit OR failed test!)   [*] Star (8s invincible!)   [U] Duck Magnet   [?] +1 Hint   [^] Overclock Double-Jump   [+] +1 Heart',
    ].join('\n');
    legend.style.whiteSpace = 'pre-wrap';

    panel.append(hdr, sub, grid, legend);
    ov.append(panel);
  }

  // ---------- Stage Initialization ----------
  private startStage(stage: StackStageDef, carryProgress: boolean): void {
    this.closeOverlay();
    this.stage = stage;
    this.mode = 'play';
    this.worldLayer?.destroy();
    this.vaultLayer?.destroy();
    this.particles?.destroy();

    this.platforms = [];
    this.blocks = [];
    this.pickups = [];
    this.gates = [];
    this.enemies = [];
    this.coins = [];
    this.checkpoints = [];
    this.vaultCoins = [];
    this.vaultBlock = undefined;
    this.vaultCleared = false;
    this.activeGateFailedCount = 0;
    this.gateLockout = 0;

    if (!carryProgress) {
      this.hearts = 3;
      this.hasEspresso = false;
      this.score = 0;
      this.coinCount = 0;
      this.combo = 1;
      this.elapsedSec = 0;
      this.gatesCleared = 0;
      this.testCasesGreen = 0;
      this.hintsUsed = 0;
      this.enemiesStomped = 0;
      this.usedQuestionIds.clear();
      this.missedReviews = [];
    }
    this.hints = carryProgress ? Math.max(this.hints, stage.startHints) : stage.startHints;
    this.starTimer = 0;
    this.magnetTimer = 0;
    this.bootsTimer = 0;
    this.invulnTimer = 0.6;
    this.pipeCooldown = 0;
    this.px = 36;
    this.py = stage.groundY - 18;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.onGround = false;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.checkpointX = 36;
    this.checkpointY = stage.groundY - 18;
    this.camX = 0;

    audio.setMusicMood(stage.theme === 'orbital' ? 'urgent' : 'hall');
    this.buildWorld(stage);
    this.buildVault(stage);
    this.cameras.main.setBounds(0, 0, stage.worldWidth, DESIGN_HEIGHT);
    this.cameras.main.centerOn(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2);
    this.buildHud();
    this.particles = new ParticlePool(this, 64);
    fxFloatText(this, this.px, this.py - 18, stage.name.toUpperCase(), '#ffcd5a', 80);
  }

  private buildWorld(st: StackStageDef): void {
    const t = THEMES[st.theme];
    const layer = this.add.container(0, 0);
    this.worldLayer = layer;

    // Sky backdrop (stays anchored inside worldLayer by updating relative to camX)
    const skyBg = this.add.graphics();
    skyBg.fillStyle(t.sky).fillRect(0, 0, st.worldWidth + 200, DESIGN_HEIGHT);
    skyBg.fillStyle(t.horizon).fillRect(0, 96, st.worldWidth + 200, DESIGN_HEIGHT - 96);
    // Crisp skyline silhouettes or stars
    for (let i = 0; i < 65; i++) {
      const sx = (i * 53) % (st.worldWidth + 100);
      const sy = 8 + ((i * 29) % 72);
      skyBg.fillStyle(st.theme === 'orbital' ? PALETTE.paper : PALETTE.mint, st.theme === 'orbital' ? 0.75 : 0.2).fillRect(sx, sy, st.theme === 'orbital' && i % 5 === 0 ? 2 : 1, st.theme === 'orbital' && i % 5 === 0 ? 2 : 1);
    }
    for (let x = 0; x < st.worldWidth + 120; x += 68) {
      const h = 24 + ((x * 7) % 42);
      skyBg.fillStyle(t.farCity).fillRect(x, 148 - h, 46, h);
      skyBg.fillStyle(t.accent, 0.22).fillRect(x + 6, 148 - h + 6, 4, 4).fillRect(x + 18, 148 - h + 6, 4, 4).fillRect(x + 30, 148 - h + 14, 4, 4);
    }
    layer.add(skyBg);

    // Ground segments
    const gArt = this.add.graphics();
    for (const seg of st.ground) {
      gArt.fillStyle(PALETTE.outline).fillRect(seg.x, st.groundY, seg.w, DESIGN_HEIGHT - st.groundY);
      gArt.fillStyle(t.groundFill).fillRect(seg.x + 1, st.groundY + 5, seg.w - 2, DESIGN_HEIGHT - st.groundY);
      gArt.fillStyle(t.groundTop).fillRect(seg.x + 1, st.groundY + 1, seg.w - 2, 4);
      for (let bx = seg.x + 2; bx < seg.x + seg.w - 10; bx += 16) {
        gArt.fillStyle(t.brick).fillRect(bx, st.groundY + 8, 14, 7).fillRect(bx + 6, st.groundY + 17, 14, 7);
      }
    }
    // Danger glow at bottom of pits
    gArt.fillStyle(PALETTE.crimson, 0.55).fillRect(0, DESIGN_HEIGHT - 4, st.worldWidth, 4);
    layer.add(gArt);

    // Platforms
    st.platforms.forEach((p, idx) => {
      const ct = this.add.container(p.x, p.y);
      const kind = p.kind ?? 'brick';
      const g = this.add.graphics();
      const h = kind === 'spring' ? 8 : 10;
      g.fillStyle(PALETTE.outline).fillRect(0, 0, p.w, h);
      if (kind === 'spring') {
        g.fillStyle(PALETTE.coral).fillRect(1, 1, p.w - 2, 3);
        g.fillStyle(PALETTE.gold).fillRect(3, 4, p.w - 6, 3);
        const ar = this.add.text(p.w / 2, 1, '^', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#0f1019' }).setOrigin(0.5, 0).setScale(0.75);
        ct.add([g, ar]);
      } else if (kind === 'cloud') {
        g.fillStyle(PALETTE.paper).fillRect(1, 1, p.w - 2, h - 2);
        g.fillStyle(PALETTE.silver).fillRect(1, h - 3, p.w - 2, 2);
        ct.add(g);
      } else if (kind === 'moving') {
        g.fillStyle(PALETTE.teal).fillRect(1, 1, p.w - 2, h - 2);
        g.fillStyle(PALETTE.mint).fillRect(2, 2, p.w - 4, 2);
        ct.add(g);
      } else {
        g.fillStyle(t.brick).fillRect(1, 1, p.w - 2, h - 2);
        g.fillStyle(t.accent, 0.35).fillRect(2, 2, p.w - 4, 2);
        ct.add(g);
      }
      layer.add(ct);
      this.platforms.push({
        x: p.x, y: p.y, baseX: p.x, baseY: p.y, w: p.w, h, kind,
        moveDx: p.moveDx ?? 0, moveDy: p.moveDy ?? 0, speed: p.speed ?? (1.4 + (idx % 2) * 0.3),
        dx: 0, dy: 0, rect: ct,
      });
    });

    // Secret Green Warp Terminal Pipe
    const pipeG = this.add.graphics();
    const px = st.pipe.x;
    const py = st.pipe.y;
    pipeG.fillStyle(PALETTE.outline).fillRect(px, py - 24, 26, 24).fillRect(px - 3, py - 28, 32, 7);
    pipeG.fillStyle(PALETTE.green).fillRect(px + 1, py - 21, 24, 20).fillRect(px - 2, py - 27, 30, 5);
    pipeG.fillStyle(PALETTE.lime).fillRect(px + 4, py - 21, 5, 20).fillRect(px + 2, py - 26, 6, 3);
    pipeG.fillStyle(PALETTE.outline).fillRect(px + 7, py - 27, 12, 2);
    const pipeLbl = this.add.text(px + 13, py - 34, '↓ PIPE', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#a7f070', stroke: '#0f1019', strokeThickness: 2 }).setOrigin(0.5).setScale(0.5).setResolution(PX * 2);
    this.tweens.add({ targets: pipeLbl, y: py - 38, duration: 550, yoyo: true, repeat: -1 });
    layer.add([pipeG, pipeLbl]);

    // ? Code Blocks
    for (const b of st.blocks) {
      const ct = this.makeQuestionBlock(b.x, b.y);
      layer.add(ct);
      this.blocks.push({ x: b.x, y: b.y, reward: b.reward, used: false, bumpOffset: 0, visual: ct });
    }

    // Checkpoints (Commit Flags)
    for (const cx of st.checkpoints) {
      const pole = this.add.rectangle(cx, st.groundY - 14, 2, 28, PALETTE.silver);
      const cloth = this.add.rectangle(cx + 6, st.groundY - 24, 11, 7, PALETTE.slate).setStrokeStyle(1, PALETTE.outline);
      layer.add([pole, cloth]);
      this.checkpoints.push({ x: cx, reached: false, pole, cloth });
    }

    // Firewall Gates
    for (const gate of st.gates) {
      const maxHp = gate.bossHp ?? 1;
      const ct = this.add.container(gate.x, gate.y - gate.h);
      const bg = this.add.rectangle(8, gate.h / 2, 16, gate.h, maxHp > 1 ? PALETTE.crimson : PALETTE.indigo, 0.88).setStrokeStyle(1, PALETTE.outline);
      const laserA = this.add.rectangle(8, 12, 12, 2, maxHp > 1 ? PALETTE.gold : PALETTE.mint);
      const laserB = this.add.rectangle(8, gate.h - 14, 12, 2, maxHp > 1 ? PALETTE.gold : PALETTE.mint);
      const lbl = this.add.text(8, -8, maxHp > 1 ? `BOSS x${maxHp}` : gate.label, {
        fontFamily: 'Press Start 2P', fontSize: '8px', color: maxHp > 1 ? '#ffcd5a' : '#73eff7', stroke: '#0f1019', strokeThickness: 2,
      }).setOrigin(0.5).setScale(0.5).setResolution(PX * 2);
      const icon = this.add.text(8, gate.h / 2, maxHp > 1 ? '!' : '?', {
        fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f4f5f0',
      }).setOrigin(0.5);
      ct.add([bg, laserA, laserB, lbl, icon]);
      this.tweens.add({ targets: [laserA, laserB], alpha: 0.35, duration: 360, yoyo: true, repeat: -1 });
      layer.add(ct);
      this.gates.push({ id: gate.id, x: gate.x, y: gate.y, h: gate.h, bossHp: maxHp, maxHp, difficulty: gate.difficulty, label: gate.label, cleared: false, visual: ct });
    }

    // End Deploy Flagpole
    const fpX = st.flagX;
    const base = this.add.rectangle(fpX, st.groundY - 4, 12, 8, PALETTE.slate).setStrokeStyle(1, PALETTE.outline);
    const pole = this.add.rectangle(fpX, st.groundY - 46, 3, 84, PALETTE.paper).setStrokeStyle(1, PALETTE.outline);
    const orb = this.add.rectangle(fpX, st.groundY - 90, 7, 7, PALETTE.gold).setStrokeStyle(1, PALETTE.outline);
    const cloth = this.add.rectangle(fpX + 10, st.groundY - 82, 18, 12, PALETTE.lime).setStrokeStyle(1, PALETTE.outline);
    const deployLbl = this.add.text(fpX, st.groundY - 102, 'DEPLOY!', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#a7f070', stroke: '#0f1019', strokeThickness: 2,
    }).setOrigin(0.5).setScale(0.6).setResolution(PX * 2);
    this.flagCloth = cloth;
    layer.add([pole, base, orb, cloth, deployLbl]);

    // Coins & Hint Tokens
    for (const c of st.coins) {
      const coin = this.makeCoinObj(c.x, c.y, Boolean(c.isHint));
      layer.add(coin.visual);
      this.coins.push(coin);
    }

    // Enemies
    for (const e of st.enemies) {
      const ct = this.makeEnemyVisual(e.kind);
      ct.setPosition(e.x, e.y - 10);
      layer.add(ct);
      this.enemies.push({ kind: e.kind, x: e.x, y: e.y - 10, baseY: e.y - 10, minX: e.minX, maxX: e.maxX, speed: e.speed, dir: 1, alive: true, visual: ct });
    }

    // Hero Avatar (uses player's chosen CODE CREW look!)
    const look = defaultRunConfig.appearance;
    const cb = audio.getSettings().colorblindPalette;
    const prefix = 'sr-hero';
    ensureAvatarTextures(this, prefix, look, cb);
    this.heroGlow = this.add.rectangle(0, -1, 16, 18, PALETTE.amber, 0.35).setVisible(false);
    this.heroSprite = this.add.sprite(0, -2, `${prefix}-right-0`).setScale(0.85);
    this.hero = this.add.container(this.px, this.py, [this.heroGlow, this.heroSprite]).setDepth(30);
    layer.add(this.hero);
  }

  private buildVault(st: StackStageDef): void {
    const layer = this.add.container(0, 0).setVisible(false);
    this.vaultLayer = layer;
    const g = this.add.graphics();
    g.fillStyle(PALETTE.outline).fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
    g.fillStyle(0x162229).fillRect(0, 26, DESIGN_WIDTH, DESIGN_HEIGHT - 26);
    g.fillStyle(PALETTE.green).fillRect(0, 148, DESIGN_WIDTH, 32);
    g.fillStyle(PALETTE.lime).fillRect(0, 148, DESIGN_WIDTH, 3);
    // Exit pipe on right
    g.fillStyle(PALETTE.outline).fillRect(272, 118, 28, 30).fillRect(269, 112, 34, 7);
    g.fillStyle(PALETTE.green).fillRect(273, 119, 26, 28).fillRect(270, 113, 32, 5);
    const title = this.add.text(160, 42, st.pipe.vaultLabel, {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#a7f070', stroke: '#0f1019', strokeThickness: 2,
    }).setOrigin(0.5);
    const exitLbl = this.add.text(286, 102, 'EXIT →', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffcd5a',
    }).setOrigin(0.5).setScale(0.55).setResolution(PX * 2);
    layer.add([g, title, exitLbl]);

    // 17 coin arcs + 1 hint scroll inside vault (skip i=4 top slot so nothing overlaps the ? block!)
    for (let i = 0; i < 9; i++) {
      if (i !== 4) {
        const c1 = this.makeCoinObj(68 + i * 21, 116 - Math.sin((i / 8) * Math.PI) * 18, false);
        layer.add(c1.visual);
        this.vaultCoins.push(c1);
      }
      const c2 = this.makeCoinObj(68 + i * 21, 134, i === 4);
      layer.add(c2.visual);
      this.vaultCoins.push(c2);
    }
    const vb = this.makeQuestionBlock(152, 92);
    layer.add(vb);
    this.vaultBlock = { x: 152, y: 92, reward: 'espresso', used: false, bumpOffset: 0, visual: vb };
  }

  private makeQuestionBlock(x: number, y: number): Phaser.GameObjects.Container {
    const ct = this.add.container(x, y);
    const box = this.add.rectangle(8, 8, 16, 16, PALETTE.gold).setStrokeStyle(1, PALETTE.outline);
    const rim = this.add.rectangle(8, 2, 12, 2, PALETTE.cream);
    const q = this.add.text(8, 8, '?', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#0f1019' }).setOrigin(0.5);
    ct.add([box, rim, q]);
    return ct;
  }

  private makeCoinObj(x: number, y: number, isHint: boolean): ActiveCoin {
    if (isHint) {
      const txt = this.add.text(x, y, 'H', {
        fontFamily: 'Press Start 2P', fontSize: '8px', color: '#0f1019', backgroundColor: '#4db8ff', padding: { x: 2, y: 1 },
      }).setOrigin(0.5).setScale(0.75);
      return { x, y, isHint: true, collected: false, visual: txt };
    }
    const r = this.add.rectangle(x, y, 7, 7, PALETTE.gold).setStrokeStyle(1, PALETTE.outline);
    return { x, y, isHint: false, collected: false, visual: r };
  }

  private makeEnemyVisual(kind: StackEnemyKind): Phaser.GameObjects.Container {
    const ct = this.add.container(0, 0);
    if (kind === 'bug') {
      const body = this.add.rectangle(0, 4, 12, 8, PALETTE.crimson).setStrokeStyle(1, PALETTE.outline);
      const eyeL = this.add.rectangle(-3, 2, 2, 2, PALETTE.paper);
      const eyeR = this.add.rectangle(3, 2, 2, 2, PALETTE.paper);
      ct.add([body, eyeL, eyeR]);
    } else if (kind === 'leak') {
      const body = this.add.rectangle(0, 2, 12, 10, PALETTE.plum).setStrokeStyle(1, PALETTE.outline);
      const eye = this.add.rectangle(0, 0, 6, 2, PALETTE.mint);
      ct.add([body, eye]);
    } else {
      const wing = this.add.rectangle(0, -3, 16, 4, PALETTE.silver).setStrokeStyle(1, PALETTE.outline);
      const body = this.add.rectangle(0, 2, 12, 8, PALETTE.amber).setStrokeStyle(1, PALETTE.outline);
      const txt = this.add.text(0, 2, '404', { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#0f1019' }).setOrigin(0.5).setScale(0.4).setResolution(PX * 2);
      ct.add([wing, body, txt]);
    }
    return ct;
  }

  private spawnPickup(x: number, y: number, type: StackPowerUpType): void {
    const meta = POWERUP_META[type];
    const box = this.add.rectangle(0, 0, 12, 12, meta.color).setStrokeStyle(1, PALETTE.outline);
    const lbl = this.add.text(0, 0, meta.short, { fontFamily: 'Press Start 2P', fontSize: '8px', color: '#0f1019' }).setOrigin(0.5).setScale(0.75);
    const visual = this.add.container(x, y - 6, [box, lbl]).setDepth(28);
    (this.mode === 'vault' ? this.vaultLayer : this.worldLayer)?.add(visual);
    this.pickups.push({ type, x, y: y - 6, vx: 32, vy: -95, collected: false, visual });
  }

  // ---------- HUD ----------
  private buildHud(): void {
    this.hudRoot?.remove();
    const c = pal();
    const root = document.createElement('div');
    root.style.cssText = 'position:fixed;top:10px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;pointer-events:none;z-index:450;';
    const mk = (): HTMLDivElement => {
      const d = document.createElement('div');
      d.style.cssText = `background:${c.ink}e6;border:2px solid ${c.silver};padding:6px 9px;font-family:${UI_FONT};font-size:8px;color:${c.paper};line-height:1.5;`;
      return d;
    };
    const left = mk();
    const mid = mk();
    mid.style.textAlign = 'center';
    const right = mk();
    right.style.textAlign = 'right';
    right.style.pointerEvents = 'auto';
    root.append(left, mid, right);
    document.body.append(root);
    this.hudRoot = root;
    this.hudRefs = { left, mid, right };
    this.refreshHud();
  }

  private refreshHud(): void {
    if (!this.hudRefs || !this.stage) return;
    const hearts = '♥'.repeat(Math.max(0, this.hearts)) + '♡'.repeat(Math.max(0, this.maxHearts - this.hearts));
    const buffs: string[] = [];
    if (this.hasEspresso) buffs.push('SHD');
    if (this.starTimer > 0) buffs.push(`*${Math.ceil(this.starTimer)}s`);
    if (this.magnetTimer > 0) buffs.push(`MAG${Math.ceil(this.magnetTimer)}s`);
    if (this.bootsTimer > 0) buffs.push(`2xJ${Math.ceil(this.bootsTimer)}s`);
    this.hudRefs.left.textContent = `${hearts}  HINTS:${this.hints}${buffs.length ? `  [${buffs.join(' ')}]` : ''}`;
    const leftSec = Math.max(0, Math.ceil(this.stage.timeLimitSec - this.elapsedSec));
    this.hudRefs.mid.textContent = `${this.mode === 'vault' ? 'COIN VAULT' : this.stage.name.toUpperCase()}  |  ${formatClock(leftSec)}`;
    this.hudRefs.right.textContent = `${this.score}p  $${this.coinCount}  x${this.combo}  [P]`;
  }

  // ---------- Main Update Loop ----------
  update(_time: number, deltaMs: number): void {
    if (!this.stage || (this.mode !== 'play' && this.mode !== 'vault')) return;
    const dt = Math.min(0.045, deltaMs / 1000);
    this.animTime += dt;
    this.elapsedSec += dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.starTimer > 0) this.starTimer -= dt;
    if (this.magnetTimer > 0) this.magnetTimer -= dt;
    if (this.bootsTimer > 0) this.bootsTimer -= dt;
    if (this.pipeCooldown > 0) this.pipeCooldown -= dt;
    if (this.gateLockout > 0) this.gateLockout -= dt;
    if (this.coyoteTimer > 0) this.coyoteTimer -= dt;
    if (this.jumpBuffer > 0) this.jumpBuffer -= dt;

    if (this.elapsedSec >= this.stage.timeLimitSec) {
      this.finishStage(false, 'TIME UP!');
      return;
    }

    if (this.mode === 'vault') {
      this.updateVault(dt);
    } else {
      this.updateMainWorld(dt);
    }
    this.updateHeroVisuals();
    this.refreshHud();
  }

  private updateVault(dt: number): void {
    const st = this.stage!;
    this.stepPlayerMotion(dt, [{ x: 0, w: DESIGN_WIDTH }], [], st.groundY);
    // Coin pickups inside vault
    for (const c of this.vaultCoins) {
      if (c.collected) continue;
      if (Math.hypot(this.px - c.x, this.py - c.y) < 13) {
        c.collected = true;
        c.visual.setVisible(false);
        this.collectCoin(c.x, c.y, c.isHint);
      }
    }
    // Vault block
    if (this.vaultBlock && !this.vaultBlock.used) {
      if (this.vy < 0 && Math.abs(this.px - (this.vaultBlock.x + 8)) < 12 && this.py - 10 <= this.vaultBlock.y + 16 && this.py > this.vaultBlock.y + 4) {
        this.vy = 25;
        this.crackBlock(this.vaultBlock);
      }
    }
    this.stepPickups(dt, st.groundY, [{ x: 0, w: DESIGN_WIDTH }]);
    // Exit vault pipe on right
    if (this.px > 266 && this.py > 100 && (this.keys.has('arrowright') || this.keys.has('d') || this.keys.has('arrowdown') || this.keys.has('s'))) {
      audio.play('warp');
      this.mode = 'play';
      this.vaultLayer?.setVisible(false);
      this.worldLayer?.setVisible(true);
      this.worldLayer?.add(this.hero!);
      this.cameras.main.setBounds(0, 0, st.worldWidth, DESIGN_HEIGHT);
      this.px = st.pipe.exitX;
      this.py = st.groundY - 22;
      this.vy = -120;
      this.pipeCooldown = 0.8;
      if (!this.vaultCleared) {
        this.vaultCleared = true;
        this.score += 250;
        fxFloatText(this, this.px, this.py - 18, 'VAULT +250!', '#ffcd5a', 80);
      }
    }
  }

  private updateMainWorld(dt: number): void {
    const st = this.stage!;
    // Moving platforms first so we know deltas
    for (const p of this.platforms) {
      if (p.kind === 'moving') {
        const nx = p.baseX + Math.sin(this.animTime * p.speed) * p.moveDx;
        const ny = p.baseY + Math.cos(this.animTime * p.speed) * p.moveDy;
        p.dx = nx - p.x;
        p.dy = ny - p.y;
        p.x = nx;
        p.y = ny;
        p.rect.setPosition(p.x, p.y);
      } else {
        p.dx = 0;
        p.dy = 0;
      }
    }

    this.stepPlayerMotion(dt, st.ground, this.platforms, st.groundY);

    // Pit fall -> gentle checkpoint respawn (-1 heart)
    if (this.py > DESIGN_HEIGHT + 16) {
      this.takeDamage('NULL PIT!');
      if (this.mode === 'play') {
        this.px = this.checkpointX;
        this.py = this.checkpointY - 6;
        this.vx = 0;
        this.vy = 0;
      }
      return;
    }

    // Secret Pipe Warp (stand on pipe top + press S/Down)
    if (
      this.pipeCooldown <= 0
      && this.onGround
      && Math.abs(this.px - (st.pipe.x + 13)) < 16
      && this.py <= st.pipe.y - 20
      && (this.keys.has('arrowdown') || this.keys.has('s'))
    ) {
      audio.play('warp');
      this.mode = 'vault';
      this.worldLayer?.setVisible(false);
      this.vaultLayer?.setVisible(true);
      this.vaultLayer?.add(this.hero!);
      this.cameras.main.setBounds(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
      this.cameras.main.centerOn(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2);
      this.px = 34;
      this.py = 128;
      this.vx = 0;
      this.vy = 0;
      this.pipeCooldown = 0.6;
      fxFloatText(this, 160, 62, 'SECRET VAULT!', '#a7f070', 80);
      return;
    }

    // ? Code blocks (bonk from below!)
    for (const b of this.blocks) {
      if (b.bumpOffset > 0) {
        b.bumpOffset = Math.max(0, b.bumpOffset - dt * 28);
        b.visual.y = b.y - b.bumpOffset;
      }
      if (!b.used && this.vy < 0 && Math.abs(this.px - (b.x + 8)) < 12 && this.py - 10 <= b.y + 16 && this.py > b.y + 4) {
        this.vy = 28;
        this.crackBlock(b);
      }
    }

    // Pickups
    this.stepPickups(dt, st.groundY, st.ground);

    // Coins (with Duck Magnet pull!)
    for (const c of this.coins) {
      if (c.collected) continue;
      if (this.magnetTimer > 0 && Math.hypot(this.px - c.x, this.py - c.y) < 78) {
        c.x += (this.px - c.x) * Math.min(1, dt * 8);
        c.y += (this.py - c.y) * Math.min(1, dt * 8);
        c.visual.setPosition(c.x, c.y);
      }
      if (Math.hypot(this.px - c.x, this.py - c.y) < 13) {
        c.collected = true;
        c.visual.setVisible(false);
        this.collectCoin(c.x, c.y, c.isHint);
      }
    }

    // Checkpoints
    for (const cp of this.checkpoints) {
      if (!cp.reached && this.px >= cp.x) {
        cp.reached = true;
        cp.cloth.setFillStyle(PALETTE.lime);
        this.checkpointX = cp.x;
        this.checkpointY = st.groundY - 18;
        this.score += 100;
        audio.play('clue');
        fxFloatText(this, cp.x, st.groundY - 34, 'GIT COMMIT!', '#a7f070', 75);
      }
    }

    // Firewall Gates (block forward movement & launch coding puzzle!)
    for (const g of this.gates) {
      if (g.cleared) continue;
      if (this.px + 6 >= g.x && this.px - 6 <= g.x + 18 && this.py + 8 >= g.y - g.h) {
        this.px = g.x - 7;
        this.vx = 0;
        if (this.starTimer > 0 && g.maxHp === 1) {
          // Star Compiler surprise: shatters non-boss gates automatically!
          this.shatterGate(g, 200);
          fxFloatText(this, g.x, g.y - g.h - 10, 'STAR SMASH!', '#ffcd5a', 85);
          continue;
        }
        if (this.gateLockout <= 0) {
          this.openGateOverlay(g);
          return;
        }
      }
    }

    // Enemies
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.x += e.dir * e.speed * dt;
      if (e.x <= e.minX) { e.x = e.minX; e.dir = 1; }
      if (e.x >= e.maxX) { e.x = e.maxX; e.dir = -1; }
      e.y = e.kind === 'bug' ? e.baseY : e.baseY + Math.sin(this.animTime * 3.5 + e.minX) * (e.kind === 'drone' ? 9 : 4);
      e.visual.setPosition(e.x, e.y);

      const dx = Math.abs(this.px - e.x);
      const dy = Math.abs(this.py - e.y);
      if (dx < 11 && dy < 11) {
        const stomp = this.vy > 15 && this.py < e.y + 1;
        if (this.starTimer > 0 || stomp) {
          e.alive = false;
          e.visual.setVisible(false);
          this.enemiesStomped += 1;
          const pts = 120 * this.combo;
          this.score += pts;
          this.combo = Math.min(5, this.combo + 1);
          if (stomp) this.vy = -138;
          audio.play('squash');
          fxShake(this, 0.004, 90);
          this.particles?.burst(e.x, e.y, [PALETTE.coral, PALETTE.gold, PALETTE.lime], 10, 18);
          fxFloatText(this, e.x, e.y - 10, `+${pts}`, '#ffcd5a', 75);
        } else {
          this.takeDamage(e.kind === 'drone' ? '404 HIT!' : 'BUG HIT!');
        }
      }
    }

    // Deploy Flagpole Victory!
    if (this.px >= st.flagX - 6) {
      const heightBonus = Math.max(50, Math.round((st.groundY - this.py) * 4));
      this.score += heightBonus;
      if (this.flagCloth) {
        this.tweens.add({ targets: this.flagCloth, y: st.groundY - 20, duration: 300 });
      }
      audio.play('deployOk');
      this.particles?.burst(st.flagX, this.py, [PALETTE.lime, PALETTE.gold, PALETTE.mint, PALETTE.pink], 26, 36, 650);
      this.finishStage(true, `DEPLOYED! +${heightBonus} HEIGHT`);
      return;
    }

    // Smooth camera follow centered on the 320x180 design viewport at zoom PX
    const desiredCenterX = Phaser.Math.Clamp(this.px + 28, DESIGN_WIDTH / 2, Math.max(DESIGN_WIDTH / 2, st.worldWidth - DESIGN_WIDTH / 2));
    const curCenterX = this.camX + DESIGN_WIDTH / 2;
    const nextCenterX = curCenterX + (desiredCenterX - curCenterX) * Math.min(1, dt * 8);
    this.camX = nextCenterX - DESIGN_WIDTH / 2;
    this.cameras.main.centerOn(Math.round(nextCenterX), DESIGN_HEIGHT / 2);
  }

  private stepPlayerMotion(dt: number, ground: Array<{ x: number; w: number }>, plats: ActivePlatform[], groundY: number): void {
    const st = this.stage!;
    const speed = st.moveSpeed * (this.starTimer > 0 ? 1.24 : 1);
    const left = this.keys.has('arrowleft') || this.keys.has('a');
    const right = this.keys.has('arrowright') || this.keys.has('d');
    if (left && !right) {
      this.vx = Math.max(-speed, this.vx - 540 * dt);
      this.facing = -1;
    } else if (right && !left) {
      this.vx = Math.min(speed, this.vx + 540 * dt);
      this.facing = 1;
    } else {
      const friction = 600 * dt;
      this.vx = Math.abs(this.vx) <= friction ? 0 : this.vx - Math.sign(this.vx) * friction;
    }

    if (this.jumpBuffer > 0) {
      const jv = st.jumpVel * (this.bootsTimer > 0 ? 1.1 : 1);
      if (this.onGround || this.coyoteTimer > 0) {
        this.vy = jv;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBuffer = 0;
        this.doubleJumpReady = this.bootsTimer > 0;
        audio.play('jump');
      } else if (this.doubleJumpReady) {
        this.vy = jv * 0.92;
        this.doubleJumpReady = false;
        this.jumpBuffer = 0;
        audio.play('jump');
        this.particles?.burst(this.px, this.py + 8, [PALETTE.lime, PALETTE.mint], 6, 12);
      }
    }

    const prevBottom = this.py + 8;
    this.vy = Math.min(280, this.vy + st.gravity * dt);
    this.px = Phaser.Math.Clamp(this.px + this.vx * dt, 8, (this.mode === 'vault' ? DESIGN_WIDTH - 10 : st.worldWidth - 10));
    this.py += this.vy * dt;

    let landed = false;
    // Ground check
    for (const seg of ground) {
      if (this.px + 5 >= seg.x && this.px - 5 <= seg.x + seg.w && prevBottom <= groundY + 4 && this.py + 8 >= groundY && this.vy >= 0) {
        this.py = groundY - 8;
        this.vy = 0;
        landed = true;
      }
    }
    // Pipe top acts as solid standable surface in main world
    if (this.mode === 'play' && this.px + 5 >= st.pipe.x - 3 && this.px - 5 <= st.pipe.x + 29 && prevBottom <= st.pipe.y - 24 && this.py + 8 >= st.pipe.y - 28 && this.vy >= 0) {
      this.py = st.pipe.y - 36;
      this.vy = 0;
      landed = true;
    }
    // Floating platforms & spring pads
    for (const p of plats) {
      if (this.px + 5 >= p.x && this.px - 5 <= p.x + p.w && prevBottom <= p.y + 4 && this.py + 8 >= p.y && this.vy >= 0) {
        if (p.kind === 'spring') {
          this.py = p.y - 8;
          this.vy = -245;
          this.onGround = false;
          audio.play('spring');
          this.particles?.burst(p.x + p.w / 2, p.y, [PALETTE.gold, PALETTE.coral], 8, 16);
          fxFloatText(this, p.x + p.w / 2, p.y - 12, 'BOING!', '#ffcd5a', 70);
          return;
        }
        this.py = p.y - 8;
        this.vy = 0;
        this.px += p.dx;
        landed = true;
      }
    }

    if (landed) {
      this.onGround = true;
      this.coyoteTimer = 0.1;
      this.doubleJumpReady = this.bootsTimer > 0;
    } else {
      this.onGround = false;
    }
  }

  private crackBlock(b: ActiveBlock): void {
    b.used = true;
    b.bumpOffset = 6;
    const box = b.visual.list[0] as Phaser.GameObjects.Rectangle | undefined;
    const q = b.visual.list[2] as Phaser.GameObjects.Text | undefined;
    box?.setFillStyle(PALETTE.woodDark);
    q?.setText('-').setColor('#94b0c2');
    audio.play('bonk');
    if (b.reward === 'coins') {
      this.coinCount += 5;
      this.score += 150;
      audio.play('coin');
      this.particles?.burst(b.x + 8, b.y, [PALETTE.gold, PALETTE.cream], 10, 18);
      fxFloatText(this, b.x + 8, b.y - 6, '+5 COINS!', '#ffcd5a', 75);
    } else {
      this.spawnPickup(b.x + 8, b.y - 4, b.reward);
    }
  }

  private stepPickups(dt: number, groundY: number, ground: Array<{ x: number; w: number }>): void {
    for (const pk of this.pickups) {
      if (pk.collected) continue;
      pk.vy = Math.min(200, pk.vy + 290 * dt);
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      for (const seg of ground) {
        if (pk.x >= seg.x && pk.x <= seg.x + seg.w && pk.y + 6 >= groundY && pk.vy >= 0) {
          pk.y = groundY - 6;
          pk.vy = -85; // playful gentle bounce!
        }
      }
      pk.visual.setPosition(pk.x, pk.y);
      if (Math.hypot(this.px - pk.x, this.py - pk.y) < 14) {
        pk.collected = true;
        pk.visual.setVisible(false);
        this.applyPowerUp(pk.type, pk.x, pk.y);
      }
    }
  }

  private applyPowerUp(type: StackPowerUpType, x: number, y: number): void {
    audio.play('powerup');
    const meta = POWERUP_META[type];
    this.score += 100;
    if (type === 'espresso') this.hasEspresso = true;
    else if (type === 'star') this.starTimer = 8;
    else if (type === 'magnet') this.magnetTimer = 10;
    else if (type === 'hint') this.hints += 1;
    else if (type === 'boots') { this.bootsTimer = 16; this.doubleJumpReady = true; }
    else if (type === 'heart') this.hearts = Math.min(this.maxHearts, this.hearts + 1);
    this.particles?.burst(x, y, [meta.color, PALETTE.paper, PALETTE.gold], 12, 22);
    fxFloatText(this, x, y - 12, meta.label, '#ffcd5a', 80);
  }

  private collectCoin(x: number, y: number, isHint: boolean): void {
    audio.play(isHint ? 'clue' : 'coin');
    if (isHint) {
      this.hints += 1;
      this.score += 75;
      fxFloatText(this, x, y - 8, '+1 HINT!', '#4db8ff', 72);
    } else {
      this.coinCount += 1;
      this.score += 25 * this.combo;
      fxFloatText(this, x, y - 8, `+${25 * this.combo}`, '#ffcd5a', 70);
    }
  }

  private takeDamage(reason: string): void {
    if (this.invulnTimer > 0 || this.starTimer > 0) return;
    this.combo = 1;
    this.invulnTimer = 1.2;
    audio.play('error');
    fxShake(this, 0.008, 160);
    if (this.hasEspresso) {
      this.hasEspresso = false;
      fxFloatText(this, this.px, this.py - 14, 'SHIELD SAVED!', '#f29f3d', 82);
      return;
    }
    this.hearts -= 1;
    fxFloatText(this, this.px, this.py - 14, reason, '#ef6f57', 82);
    if (this.hearts <= 0) this.finishStage(false, 'OUT OF HEARTS');
  }

  private updateHeroVisuals(): void {
    if (!this.hero || !this.heroSprite || !this.heroGlow) return;
    this.hero.setPosition(Math.round(this.px), Math.round(this.py));
    this.hero.setAlpha(this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0 ? 0.45 : 1);
    const scaleBoost = this.hasEspresso ? 1.05 : 0.85;
    const squashY = !this.onGround ? 1.1 : (Math.abs(this.vx) > 8 ? 0.96 + Math.sin(this.animTime * 22) * 0.06 : 1);
    this.heroSprite.setScale(scaleBoost * (this.facing < 0 ? -1 : 1), scaleBoost * squashY);
    const dirKey = this.facing < 0 ? 'left' : 'right';
    const frame = this.onGround && Math.abs(this.vx) > 8 ? (Math.floor(this.animTime * 10) % 2) : 0;
    const texKey = `sr-hero-${dirKey}-${frame}`;
    if (this.textures.exists(texKey)) this.heroSprite.setTexture(texKey);
    if (this.starTimer > 0) {
      const cols = [PALETTE.gold, PALETTE.lime, PALETTE.mint, PALETTE.pink, PALETTE.coral];
      this.heroGlow.setVisible(true).setFillStyle(cols[Math.floor(this.animTime * 14) % cols.length]!, 0.45);
    } else if (this.hasEspresso) {
      this.heroGlow.setVisible(true).setFillStyle(PALETTE.amber, 0.25);
    } else {
      this.heroGlow.setVisible(false);
    }
  }

  // ---------- Firewall Code Gate + Live Test Cases + Hints ----------
  private openGateOverlay(gate: ActiveGate): void {
    this.mode = 'gate';
    this.activeGateFailedCount = 0;
    this.keys.clear();
    audio.play('taskStart');

    const q = pickGateQuestion(gate.difficulty, this.usedQuestionIds, `${gate.id}-${gate.bossHp}-${Math.round(this.elapsedSec * 10)}`);
    this.usedQuestionIds.add(q.id);
    this.renderGateQuestion(gate, q);
  }

  private renderGateQuestion(gate: ActiveGate, q: StackQuestion): void {
    this.closeOverlay();
    const c = pal();
    const ov = openOverlay(900);
    this.overlay = ov;

    const panel = makePanel(16, gate.maxHp > 1 ? c.gold : c.mint);
    panel.style.width = 'min(760px, 95%)';
    panel.style.maxHeight = '94%';
    panel.style.overflow = 'auto';

    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;';
    const badge = document.createElement('div');
    badge.textContent = `${gate.maxHp > 1 ? `BOSS HP ${gate.bossHp}/${gate.maxHp} | ` : ''}${q.category} — ${q.title.toUpperCase()}`;
    badge.style.cssText = `font-size:10px;color:${c.gold};`;
    const meta = document.createElement('div');
    meta.textContent = `${q.difficulty.toUpperCase()}${this.hasEspresso ? ' | SHIELD ON' : ''}`;
    meta.style.cssText = `font-size:8px;color:${this.hasEspresso ? c.amber : c.lime};`;
    hdr.append(badge, meta);

    const prompt = document.createElement('div');
    prompt.textContent = q.prompt;
    prompt.style.cssText = `font-size:9px;color:${c.paper};line-height:1.5;margin-bottom:8px;`;

    panel.append(hdr, prompt);
    if (q.code) {
      const codeBox = document.createElement('pre');
      codeBox.textContent = q.code;
      codeBox.style.cssText = `margin:0 0 8px 0;padding:9px;background:${c.outline};border:2px solid ${c.slate};color:${c.mint};font:8px/1.6 monospace;white-space:pre-wrap;`;
      panel.append(codeBox);
    }

    // Live Test Case Runner Box
    const tcBox = document.createElement('div');
    tcBox.style.cssText = `background:${c.slateDark};border:2px solid ${c.slate};padding:8px;margin-bottom:10px;display:grid;gap:4px;`;
    const tcTitle = document.createElement('div');
    tcTitle.textContent = `TEST SUITE (${q.testCases.length} CASES):`;
    tcTitle.style.cssText = `font-size:7px;color:${c.silver};margin-bottom:2px;`;
    tcBox.append(tcTitle);
    const tcRows = q.testCases.map((tc, i) => {
      const row = document.createElement('div');
      row.textContent = `[ ] T${i + 1}: ${tc.input}  =>  expect ${tc.expected}`;
      row.style.cssText = `font-size:7px;color:${c.paper};font-family:monospace;`;
      tcBox.append(row);
      return row;
    });
    panel.append(tcBox);

    const hintMsg = document.createElement('div');
    hintMsg.style.cssText = `font-size:8px;color:${c.sky};line-height:1.5;min-height:14px;margin-bottom:8px;`;

    const eliminated = new Set<number>();
    let usedHintThisGate = false;
    let running = false;

    const btnList = document.createElement('div');
    btnList.style.cssText = 'display:grid;gap:7px;margin-bottom:10px;';
    const optionButtons: HTMLButtonElement[] = [];

    const submitChoice = (idx: number): void => {
      if (running || eliminated.has(idx) || this.mode !== 'gate') return;
      running = true;
      optionButtons.forEach((b) => { b.disabled = true; });
      const { allPass, results } = runGateTestCases(q, idx);
      // Animate test cases turning green/red sequentially!
      results.forEach((r, i) => {
        window.setTimeout(() => {
          if (!this.overlay) return;
          const row = tcRows[i];
          if (row) {
            row.style.color = r.pass ? c.lime : c.coral;
            row.textContent = `[${r.status}] T${i + 1}: ${r.input}  =>  ${r.pass ? r.expected : `got ${r.actual} (want ${r.expected})`}`;
          }
          audio.play(r.pass ? 'click' : 'error');
        }, i * 130);
      });

      window.setTimeout(() => {
        if (!this.overlay || this.mode !== 'gate') return;
        if (allPass) {
          this.testCasesGreen += results.length;
          if (usedHintThisGate) {
            this.missedReviews.push({ title: q.title, category: q.category, explanation: q.explanation, status: 'HINTED' });
          }
          hintMsg.style.color = c.lime;
          hintMsg.textContent = `ALL TESTS PASS! ${q.explanation}`;
          window.setTimeout(() => {
            if (!this.overlay || this.mode !== 'gate') return;
            this.handleGateSuccess(gate, usedHintThisGate);
          }, 520);
        } else {
          this.activeGateFailedCount += 1;
          eliminated.add(idx);
          if (!this.missedReviews.some((m) => m.title === q.title)) {
            this.missedReviews.push({ title: q.title, category: q.category, explanation: q.explanation, status: 'MISSED' });
          }
          hintMsg.style.color = c.coral;
          if (this.hasEspresso) {
            this.hasEspresso = false;
            hintMsg.textContent = `TEST FAILED! ESPRESSO SHIELD ABSORBED HIT! (${q.explanation})`;
          } else {
            this.hearts -= 1;
            this.combo = 1;
            hintMsg.textContent = `TEST FAILED (-1 HEART): ${q.explanation}`;
          }
          if (this.hearts <= 0) {
            this.closeOverlay();
            this.finishStage(false, 'DEFEATED AT GATE');
            return;
          }
          running = false;
          optionButtons.forEach((b, bi) => {
            if (eliminated.has(bi)) {
              b.style.opacity = '0.35';
              b.style.textDecoration = 'line-through';
              b.disabled = true;
            } else {
              b.disabled = false;
            }
          });
          this.refreshHud();
        }
      }, results.length * 130 + 140);
    };

    q.options.forEach((opt, i) => {
      const btn = makeButton({
        label: `[${i + 1}] ${opt}`,
        bg: c.navy, border: c.silver, fontSize: 8, padding: '9px 10px',
        onClick: () => submitChoice(i),
      });
      btn.style.textAlign = 'left';
      btn.style.lineHeight = '1.45';
      optionButtons.push(btn);
      btnList.append(btn);
    });

    const footer = document.createElement('div');
    footer.style.cssText = 'display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;';
    const hintBtn = makeButton({
      label: `USE HINT [H] (${this.hints})`,
      bg: c.plum, border: c.sky, fontSize: 8, padding: '7px 10px',
      onClick: () => {
        if (this.hints <= 0 || running) return;
        this.hints -= 1;
        this.hintsUsed += 1;
        usedHintThisGate = true;
        const drop = pickHintElimination(q, eliminated);
        if (drop !== null) {
          eliminated.add(drop);
          const b = optionButtons[drop];
          if (b) { b.disabled = true; b.style.opacity = '0.35'; b.style.textDecoration = 'line-through'; }
        }
        hintMsg.style.color = c.sky;
        hintMsg.textContent = `HINT: ${q.hint}`;
        hintBtn.textContent = `USE HINT [H] (${this.hints})`;
        hintBtn.disabled = this.hints <= 0;
        audio.play('clue');
        this.refreshHud();
      },
    });
    hintBtn.disabled = this.hints <= 0;
    const retreatBtn = makeButton({
      label: 'STEP BACK',
      bg: c.charcoal, border: c.slate, fontSize: 8, padding: '7px 10px',
      onClick: () => {
        this.closeOverlay();
        this.px = Math.max(12, gate.x - 24);
        this.gateLockout = 0.65;
        this.mode = 'play';
      },
    });
    footer.append(hintBtn, retreatBtn);
    panel.append(btnList, hintMsg, footer);
    ov.append(panel);

    if (this.gateKeyHandler) window.removeEventListener('keydown', this.gateKeyHandler);
    const onKey = (e: KeyboardEvent): void => {
      if (this.mode !== 'gate') { return; }
      if (e.key === '1') submitChoice(0);
      else if (e.key === '2') submitChoice(1);
      else if (e.key === '3') submitChoice(2);
      else if (e.key.toLowerCase() === 'h') hintBtn.click();
    };
    this.gateKeyHandler = onKey;
    window.addEventListener('keydown', onKey);
  }

  private handleGateSuccess(gate: ActiveGate, usedHint: boolean): void {
    gate.bossHp -= 1;
    const bonus = (this.activeGateFailedCount === 0 && !usedHint ? 320 : 180) * this.combo;
    this.score += bonus;
    if (this.activeGateFailedCount === 0) this.combo = Math.min(5, this.combo + 1);
    if (gate.bossHp > 0) {
      // Multi-phase Boss Firewall: flash damage & load next phase!
      audio.play('perfect');
      fxShake(this, 0.008, 160);
      const nextQ = pickGateQuestion(gate.difficulty, this.usedQuestionIds, `${gate.id}-p${gate.bossHp}`);
      this.usedQuestionIds.add(nextQ.id);
      const lbl = gate.visual.list[3] as Phaser.GameObjects.Text | undefined;
      lbl?.setText(`BOSS x${gate.bossHp}`);
      this.renderGateQuestion(gate, nextQ);
      return;
    }
    this.closeOverlay();
    this.shatterGate(gate, 0);
    fxFloatText(this, gate.x, gate.y - gate.h - 10, `PASS! +${bonus}`, '#a7f070', 85);
    this.mode = 'play';
  }

  private shatterGate(gate: ActiveGate, extraPts: number): void {
    gate.cleared = true;
    gate.visual.setVisible(false);
    this.gatesCleared += 1;
    this.score += extraPts;
    audio.play('gatePass');
    fxHitStop(this, 55);
    fxShake(this, 0.007, 150);
    this.particles?.burst(gate.x + 8, gate.y - gate.h / 2, [PALETTE.lime, PALETTE.mint, PALETTE.gold, PALETTE.paper], 22, 30, 520);
  }

  // ---------- Pause & End Recap ----------
  private openPause(): void {
    this.mode = 'paused';
    this.keys.clear();
    const c = pal();
    const ov = openOverlay(1200);
    this.overlay = ov;
    const panel = makePanel(18, c.gold);
    panel.style.textAlign = 'center';
    const h = document.createElement('h2');
    h.textContent = 'PAUSED';
    h.style.cssText = `font-size:14px;color:${c.gold};margin:0 0 12px 0;`;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;justify-content:center;';
    row.append(
      makeButton({ label: 'RESUME', bg: c.forest, border: c.lime, fontSize: 9, onClick: () => { this.closeOverlay(); this.mode = this.vaultLayer?.visible ? 'vault' : 'play'; } }),
      makeButton({ label: 'RESTART', bg: c.navy, border: c.sky, fontSize: 9, onClick: () => { if (this.stage) this.startStage(this.stage.isEndless ? generateEndlessStackStage(this.endlessSeed, this.endlessWave) : this.stage, false); } }),
      makeButton({ label: 'STAGES', fontSize: 9, onClick: () => this.showStageSelect() }),
      makeButton({ label: 'TITLE', fontSize: 9, onClick: () => { this.closeOverlay(); wipeSceneTo(this, 'TitleScene'); } }),
    );
    panel.append(h, row);
    ov.append(panel);
  }

  private finishStage(won: boolean, headline: string): void {
    this.mode = 'over';
    this.keys.clear();
    const st = this.stage!;
    const stars = won
      ? (this.score >= st.targetScore * 1.4 ? 3 : this.score >= st.targetScore ? 2 : 1)
      : 0;
    const grade = stars === 3 ? 'S' : stars === 2 ? 'A' : stars === 1 ? 'B' : 'C';
    const curIdx = STACK_STAGES.findIndex((s) => s.id === st.id);
    const nextStage = !st.isEndless && curIdx >= 0 && curIdx + 1 < STACK_STAGES.length ? STACK_STAGES[curIdx + 1] : undefined;

    if (won || st.isEndless) {
      saveStackRunStageResult({
        stageId: st.id,
        unlockNextId: won && nextStage ? nextStage.id : undefined,
        stars,
        score: this.score,
        timeSec: Math.round(this.elapsedSec),
        isEndless: st.isEndless,
        wave: this.endlessWave,
      });
    }
    audio.play(won ? (stars === 3 ? 'secret' : 'win') : 'lose');

    const c = pal();
    const ov = openOverlay(1200);
    this.overlay = ov;
    const panel = makePanel(18, won ? c.gold : c.coral);
    panel.style.width = 'min(780px, 95%)';
    panel.style.maxHeight = '94%';
    panel.style.overflow = 'auto';

    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;';
    const title = document.createElement('h1');
    title.textContent = headline;
    title.style.cssText = `font-size:14px;color:${won ? c.gold : c.coral};margin:0;`;
    const rank = document.createElement('span');
    rank.textContent = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}  GRADE ${grade}`;
    rank.style.cssText = `font-size:11px;color:${c.lime};`;
    hdr.append(title, rank);

    const stats = document.createElement('div');
    stats.style.cssText = `background:${c.slateDark};border:2px solid ${c.mint};padding:10px;margin-bottom:10px;font-size:8px;color:${c.paper};line-height:1.7;white-space:pre-wrap;`;
    stats.textContent = [
      `STAGE: ${st.name.toUpperCase()}   |   TIME: ${formatClock(Math.round(this.elapsedSec))}`,
      `SCORE: ${this.score}p (TARGET ${st.targetScore}p)   |   COINS: ${this.coinCount}   |   BUGS STOMPED: ${this.enemiesStomped}`,
      `GATES CRACKED: ${this.gatesCleared}/${st.gates.length}   |   TEST CASES GREEN: ${this.testCasesGreen}   |   HINTS USED: ${this.hintsUsed}`,
      nextStage && won ? `UNLOCKED NEXT STAGE: ${nextStage.name.toUpperCase()}!` : '',
    ].filter(Boolean).join('\n');

    const review = document.createElement('div');
    review.style.cssText = `background:${c.outline};border:2px solid ${this.missedReviews.length ? c.coral : c.lime};padding:9px;margin-bottom:10px;font-size:7px;color:${this.missedReviews.length ? c.paper : c.lime};line-height:1.6;white-space:pre-wrap;`;
    review.textContent = this.missedReviews.length
      ? `QUESTION REVIEW (${this.missedReviews.length}):\n${this.missedReviews.slice(0, 5).map((m) => `• [${m.status} ${m.category}] ${m.title}: ${m.explanation}`).join('\n')}`
      : (this.hintsUsed > 0 ? `RUN COMPLETE: ${this.hintsUsed} hint(s) used. Zero missed gates!` : 'FLAWLESS RUN: Every Firewall Gate passed cleanly without hints!');

    const btns = document.createElement('div');
    btns.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
    if (won && st.isEndless) {
      btns.append(makeButton({
        label: `WAVE ${this.endlessWave + 1} >>`, bg: c.gold, fg: c.outline, border: c.paper, fontSize: 9,
        onClick: () => {
          this.endlessWave += 1;
          this.startStage(generateEndlessStackStage(this.endlessSeed, this.endlessWave), true);
        },
      }));
    } else if (won && nextStage) {
      btns.append(makeButton({
        label: `NEXT: ${nextStage.name.toUpperCase()} >>`, bg: c.gold, fg: c.outline, border: c.paper, fontSize: 9,
        onClick: () => this.startStage(nextStage, false),
      }));
    }
    btns.append(
      makeButton({ label: 'RETRY', bg: c.forest, border: c.lime, fontSize: 9, onClick: () => this.startStage(st.isEndless ? generateEndlessStackStage(this.endlessSeed, 1) : st, false) }),
      makeButton({ label: 'STAGES', bg: c.navy, border: c.sky, fontSize: 9, onClick: () => this.showStageSelect() }),
      makeButton({ label: 'TITLE', fontSize: 9, onClick: () => { this.closeOverlay(); wipeSceneTo(this, 'TitleScene'); } }),
    );
    panel.append(hdr, stats, review, btns);
    ov.append(panel);
  }

  // ---------- Debug-only F10 QA Helper ----------
  private toggleQaPanel(): void {
    if (!isDebugMode()) return;
    if (this.qaPanel) { this.qaPanel.remove(); this.qaPanel = undefined; return; }
    const p = document.createElement('div');
    p.style.cssText = 'position:fixed;bottom:14px;right:14px;z-index:2000;background:#1a1c2c;border:2px solid #ffcd5a;padding:8px;display:flex;gap:6px;flex-wrap:wrap;';
    const mk = (label: string, fn: () => void): HTMLButtonElement =>
      makeButton({ label, fontSize: 7, padding: '5px 7px', onClick: () => { fn(); this.qaPanel?.remove(); this.qaPanel = undefined; } });
    p.append(
      mk('OPEN GATE', () => {
        const g = this.gates.find((x) => !x.cleared);
        if (g) this.openGateOverlay(g);
      }),
      mk('GIVE STAR', () => { this.starTimer = 10; this.hasEspresso = true; }),
      mk('VAULT', () => {
        if (!this.stage) return;
        this.mode = 'vault';
        this.worldLayer?.setVisible(false);
        this.vaultLayer?.setVisible(true);
        this.vaultLayer?.add(this.hero!);
        this.cameras.main.setBounds(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        this.cameras.main.centerOn(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2);
        this.px = 34; this.py = 128; this.vx = 0; this.vy = 0;
      }),
      mk('WARP FLAG', () => {
        if (!this.stage) return;
        this.px = this.stage.flagX - 18;
        this.py = this.stage.groundY - 40;
      }),
      mk('WIN NOW', () => { if (this.stage) { this.score = Math.max(this.score, this.stage.targetScore + 200); this.finishStage(true, 'QA VICTORY!'); } }),
    );
    document.body.append(p);
    this.qaPanel = p;
  }
}
