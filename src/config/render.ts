import Phaser from 'phaser';

/** One design pixel is rendered as a crisp 3Ã—3 block on the logical canvas. */
export const PX = 3;
export const DESIGN_WIDTH = 320;
export const DESIGN_HEIGHT = 180;
export const GAME_WIDTH = DESIGN_WIDTH * PX;
export const GAME_HEIGHT = DESIGN_HEIGHT * PX;
export const FONT_SMALL = 8;
export const FONT_LARGE = 16;

const resolvedTexts = new WeakSet<Phaser.GameObjects.Text>();

/** Keep existing art on the 320Ã—180 design grid while drawing at 960Ã—540. */
export function configurePixelScene(scene: Phaser.Scene): void {
  const camera = scene.cameras.main;
  camera.setZoom(PX);
  camera.centerOn(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2);

  const roundPixelObjects = (): void => {
    for (const child of scene.children.list) {
      if ('x' in child && 'y' in child) {
        const positioned = child as Phaser.GameObjects.GameObject & { x: number; y: number };
        positioned.x = Math.round(positioned.x);
        positioned.y = Math.round(positioned.y);
      }
      if (child instanceof Phaser.GameObjects.Text && !resolvedTexts.has(child)) {
        child.setResolution(PX);
        resolvedTexts.add(child);
      }
    }
  };
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, roundPixelObjects);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, roundPixelObjects));
}
