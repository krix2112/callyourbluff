import Phaser from 'phaser';
import { gameState } from '../state/gameState';

interface RecapData {
  rank?: { rank: string; title: string };
  impression?: number;
  confidence?: number;
  state?: { progress: number; energy: number; morale: number; bugs: number; cutFeatures: string[] };
}

export class RecapScene extends Phaser.Scene {
  constructor() { super('RecapScene'); }

  create(data: RecapData = {}): void {
    this.cameras.main.setBackgroundColor('#101522');
    const rank = data.rank ?? { rank: '-', title: 'Run Complete' };
    const state = data.state;
    this.add.text(160, 28, 'DEMO DAY RECAP', { fontFamily: 'monospace', fontSize: '13px', color: '#8bd3ff' }).setOrigin(0.5);
    this.add.text(160, 64, `${rank.rank}  ${rank.title}`, { fontFamily: 'monospace', fontSize: '16px', color: '#f6d365' }).setOrigin(0.5);
    this.add.text(160, 92, `IMPRESSION ${data.impression ?? 0}   CONFIDENCE ${data.confidence ?? 0}`, {
      fontFamily: 'monospace', fontSize: '8px', color: '#ffffff',
    }).setOrigin(0.5);
    this.add.text(160, 111, state
      ? `PROGRESS ${state.progress}  ENERGY ${state.energy}  MORALE ${state.morale}  BUGS ${state.bugs}`
      : 'No run state received', { fontFamily: 'monospace', fontSize: '7px', color: '#b8c7d8' }).setOrigin(0.5);
    this.add.text(160, 128, `CUT: ${state?.cutFeatures.join(', ') || 'nothing'}`, {
      fontFamily: 'monospace', fontSize: '7px', color: '#b8c7d8', wordWrap: { width: 280 }, align: 'center',
    }).setOrigin(0.5);
    this.add.text(160, 158, 'PRESS SPACE TO RETURN', { fontFamily: 'monospace', fontSize: '8px', color: '#ffffff' }).setOrigin(0.5);
    this.input.keyboard?.once('keydown-SPACE', () => { gameState.reset(); this.scene.start('TitleScene'); });
  }
}
