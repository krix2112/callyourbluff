import Phaser from 'phaser';
import { HALL_TILE } from '../content/hallMap';
import { ensureAvatarTextures } from '../systems/art';
import type { BotSnapshot } from '../systems/CrewAI';

export class CrewmateEntity {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public readonly shadow: Phaser.GameObjects.Ellipse;
  public readonly nameTag: Phaser.GameObjects.Text;
  public readonly ring: Phaser.GameObjects.Graphics;
  public readonly bubble: Phaser.GameObjects.Text;
  private readonly prefix: string;
  private animMs = 0;
  private frame = 0;

  constructor(scene: Phaser.Scene, public readonly bot: BotSnapshot, colorblind: boolean) {
    this.prefix = `cc-bot-${bot.profile.id}`;
    ensureAvatarTextures(scene, this.prefix, {
      colorIndex: bot.profile.colorIndex,
      skinIndex: bot.profile.skinIndex,
      hat: bot.profile.hat,
      accessory: bot.profile.accessory,
    }, colorblind);
    const x = bot.tileX * HALL_TILE + 8;
    const y = bot.tileY * HALL_TILE + 8;
    this.shadow = scene.add.ellipse(x, y + 7, 13, 5, 0x0f1019, 0.45).setDepth(13);
    this.sprite = scene.add.sprite(x, y, `${this.prefix}-down-0`).setDepth(14);
    this.nameTag = scene.add.text(x, y - 11, bot.profile.name, {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#f4f5f0', backgroundColor: '#1a1c2c', padding: { x: 1, y: 1 },
    }).setOrigin(0.5, 1).setDepth(23);
    this.ring = scene.add.graphics().setDepth(22);
    this.bubble = scene.add.text(x, y - 22, '', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#0f1019', backgroundColor: '#ffcd5a', padding: { x: 2, y: 1 },
    }).setOrigin(0.5, 1).setDepth(25).setVisible(false);
  }

  sync(dtMs: number): void {
    const x = this.bot.tileX * HALL_TILE + 8;
    const y = this.bot.tileY * HALL_TILE + 8;
    this.sprite.setPosition(x, y);
    this.shadow.setPosition(x, y + 7);
    this.nameTag.setPosition(x, y - 11);
    this.bubble.setPosition(x, y - 22);

    this.animMs += dtMs;
    if (this.animMs >= 160) {
      this.animMs = 0;
      this.frame = (this.frame + 1) % 4;
    }

    if (this.bot.state === 'working') {
      this.sprite.setTexture(`${this.prefix}-work-${this.frame % 2}`);
    } else if (this.bot.state === 'walking') {
      this.sprite.setTexture(`${this.prefix}-down-${this.frame}`);
    } else {
      this.sprite.setTexture(`${this.prefix}-down-0`);
    }

    this.ring.clear();
    if (this.bot.state === 'working' && this.bot.workProgress > 0) {
      this.ring.lineStyle(2, 0x0f1019).strokeCircle(x, y - 2, 11);
      this.ring.lineStyle(2, 0xa7f070).beginPath().arc(x, y - 2, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.bot.workProgress).strokePath();
    } else if (this.bot.state === 'stuck') {
      this.ring.lineStyle(2, 0xef6f57).strokeCircle(x, y - 2, 12);
    }

    if (this.bot.bubbleText) {
      this.bubble.setText(this.bot.bubbleText).setBackgroundColor(this.bot.state === 'stuck' ? '#ef6f57' : '#ffcd5a').setVisible(true);
    } else {
      this.bubble.setVisible(false);
    }
  }

  destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
    this.nameTag.destroy();
    this.ring.destroy();
    this.bubble.destroy();
  }
}
