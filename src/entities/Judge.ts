import Phaser from 'phaser';
import type { JudgeProfile } from '../content/roster';
import { ensureJudgeTexture } from '../systems/art';

export class JudgeEntity {
  public readonly sprite: Phaser.GameObjects.Image;
  public readonly shadow: Phaser.GameObjects.Ellipse;
  public readonly label: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, public readonly profile: JudgeProfile, x: number, y: number, colorblind: boolean) {
    const tex = ensureJudgeTexture(scene, profile, colorblind);
    this.shadow = scene.add.ellipse(x, y + 9, 16, 6, 0x0f1019, 0.5).setDepth(13);
    this.sprite = scene.add.image(x, y, tex).setDepth(14);
    this.label = scene.add.text(x, y - 13, `${profile.roleTitle.split(' ')[0]}!`, {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#ffcd5a', backgroundColor: '#6d3470', padding: { x: 2, y: 1 },
    }).setOrigin(0.5, 1).setDepth(24);
    scene.tweens.add({ targets: this.label, y: y - 16, duration: 550, yoyo: true, repeat: -1 });
  }

  setPosition(x: number, y: number): void {
    this.sprite.setPosition(x, y);
    this.shadow.setPosition(x, y + 9);
    this.label.setPosition(x, y - 14);
  }

  destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
    this.label.destroy();
  }
}
