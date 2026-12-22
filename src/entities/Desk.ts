import Phaser from 'phaser';
import { makeWorldLabel } from '../config/render';
import { HALL_TILE, type DeskPlacement } from '../content/hallMap';
import { DESK_TEXTURE } from '../systems/art';

export class DeskEntity {
  public readonly x: number;
  public readonly y: number;
  public readonly image: Phaser.GameObjects.Image;
  public readonly marker: Phaser.GameObjects.Text;
  public readonly label: Phaser.GameObjects.Text;
  public readonly outline: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, public readonly spec: DeskPlacement) {
    this.x = spec.tileX * HALL_TILE + 16;
    this.y = spec.tileY * HALL_TILE + 10;
    this.outline = scene.add.rectangle(this.x, this.y, 36, 24, 0xffcd5a, 0).setStrokeStyle(2, 0xffcd5a).setDepth(9).setVisible(false);
    this.image = scene.add.image(this.x, this.y, DESK_TEXTURE[spec.deskType]).setDepth(10);
    this.label = makeWorldLabel(scene, this.x, this.y - 12, spec.label, '#f4f5f0', '#1a1c2c', 21).setAlpha(0.85);
    this.marker = makeWorldLabel(scene, this.x, this.y - 19, '!', '#0f1019', '#ffcd5a', 22).setVisible(false);
    scene.tweens.add({ targets: this.marker, y: this.y - 23, duration: 480, yoyo: true, repeat: -1 });
  }

  setState(opts: { hasTask: boolean; broken: boolean; locked: boolean; highlighted: boolean }): void {
    this.outline.setVisible(opts.highlighted);
    this.label.setAlpha(opts.highlighted ? 1 : 0.72);
    if (opts.locked) {
      this.marker.setText('X').setBackgroundColor('#b8374b').setColor('#f4f5f0').setVisible(true);
    } else if (opts.broken) {
      this.marker.setText('!').setBackgroundColor('#ef6f57').setColor('#0f1019').setVisible(true);
    } else if (opts.hasTask) {
      this.marker.setText('!').setBackgroundColor('#ffcd5a').setColor('#0f1019').setVisible(true);
    } else {
      this.marker.setVisible(false);
    }
  }
}
