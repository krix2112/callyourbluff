import Phaser from 'phaser';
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
    this.label = scene.add.text(this.x, this.y - 13, spec.label, {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f4f5f0', backgroundColor: '#1a1c2c', padding: { x: 1, y: 1 },
    }).setOrigin(0.5, 1).setDepth(21).setAlpha(0.75);
    this.marker = scene.add.text(this.x, this.y - 23, '!', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#0f1019', backgroundColor: '#ffcd5a', padding: { x: 3, y: 1 },
    }).setOrigin(0.5, 1).setDepth(22).setVisible(false);
    scene.tweens.add({ targets: this.marker, y: this.y - 27, duration: 480, yoyo: true, repeat: -1 });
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
