import Phaser from 'phaser';
import { ensureAvatarTextures, type AvatarAppearance, type Facing } from '../systems/art';

export class PlayerEntity {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public readonly shadow: Phaser.GameObjects.Ellipse;
  public readonly nameTag: Phaser.GameObjects.Text;
  public facing: Facing = 'down';
  private readonly prefix = 'cc-player';
  private animFrame = 0;
  private animTimer = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, name: string, look: AvatarAppearance, colorblind: boolean) {
    ensureAvatarTextures(scene, this.prefix, look, colorblind);
    this.shadow = scene.add.ellipse(x, y + 7, 13, 5, 0x0f1019, 0.5).setDepth(14);
    this.sprite = scene.add.sprite(x, y, `${this.prefix}-down-0`).setDepth(15);
    this.nameTag = scene.add.text(x, y - 11, name.slice(0, 10), {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#a7f070', backgroundColor: '#0f1019', padding: { x: 1, y: 1 },
    }).setOrigin(0.5, 1).setDepth(24);
  }

  get x(): number { return this.sprite.x; }
  get y(): number { return this.sprite.y; }

  setPosition(x: number, y: number): void {
    this.sprite.setPosition(x, y);
    this.shadow.setPosition(x, y + 7);
    this.nameTag.setPosition(x, y - 11);
  }

  updateAnim(moving: boolean, dtMs: number): void {
    if (!moving) {
      this.animFrame = 0;
      this.animTimer = 0;
      this.sprite.setTexture(`${this.prefix}-${this.facing}-0`);
      return;
    }
    this.animTimer += dtMs;
    if (this.animTimer >= 120) {
      this.animTimer = 0;
      this.animFrame = (this.animFrame + 1) % 4;
    }
    this.sprite.setTexture(`${this.prefix}-${this.facing}-${this.animFrame}`);
  }

  destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
    this.nameTag.destroy();
  }
}
