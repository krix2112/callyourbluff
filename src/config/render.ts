import Phaser from 'phaser';

/** One design pixel renders as a crisp 3x3 block on the 960x540 logical canvas. */
export const PX = 3;
export const DESIGN_WIDTH = 320;
export const DESIGN_HEIGHT = 180;
export const GAME_WIDTH = DESIGN_WIDTH * PX;
export const GAME_HEIGHT = DESIGN_HEIGHT * PX;
export const TILE_SIZE = 16;
export const FONT_SMALL = 8;
export const FONT_LARGE = 16;

const resolvedTexts = new WeakSet<Phaser.GameObjects.Text>();

/** Keep fixed UI scenes centered on the 320x180 design grid at integer 3x scale. */
export function configurePixelScene(scene: Phaser.Scene): void {
  const camera = scene.cameras.main;
  camera.setZoom(PX);
  camera.centerOn(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2);
  attachPixelRounder(scene);
}

/** Configure a scrolling pixel camera (used by HallScene on the 64x36 tilemap). */
export function configureScrollingScene(scene: Phaser.Scene, worldWidth: number, worldHeight: number): void {
  const camera = scene.cameras.main;
  camera.setZoom(PX);
  camera.setBounds(0, 0, worldWidth, worldHeight);
  camera.setRoundPixels(true);
  attachPixelRounder(scene);
}

function attachPixelRounder(scene: Phaser.Scene): void {
  const roundPixelObjects = (): void => {
    for (const child of scene.children.list) {
      if ('x' in child && 'y' in child) {
        const positioned = child as Phaser.GameObjects.GameObject & { x: number; y: number };
        positioned.x = Math.round(positioned.x);
        positioned.y = Math.round(positioned.y);
      }
      if (child instanceof Phaser.GameObjects.Text && !resolvedTexts.has(child)) {
        const res = child.scaleX < 1 ? PX * 2 : PX;
        child.setResolution(res);
        resolvedTexts.add(child);
      }
    }
  };
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, roundPixelObjects);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, roundPixelObjects);
  });
}

/** Crisp compact world-space label (half-scale at 2x resolution keeps Press Start 2P razor-sharp and proportional). */
export function makeWorldLabel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  color = '#f4f5f0',
  backgroundColor = '#0f1019',
  depth = 22,
): Phaser.GameObjects.Text {
  const t = scene.add.text(Math.round(x), Math.round(y), text, {
    fontFamily: 'Press Start 2P',
    fontSize: '8px',
    color,
    backgroundColor,
    padding: { x: 2, y: 1 },
  }).setOrigin(0.5, 1).setScale(0.5).setResolution(PX * 2).setDepth(depth);
  resolvedTexts.add(t);
  return t;
}

export function isClassicMode(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('classic') === '1';
}

export function isDebugMode(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('debug') === '1';
}
