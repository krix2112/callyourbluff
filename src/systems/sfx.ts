import Phaser from 'phaser';

type SoundName = 'menu' | 'action' | 'bug' | 'deploy' | 'crash' | 'bossHit' | 'win';

class ProceduralSfx {
  private context?: AudioContext;
  private unlocked = false;
  private muted = false;

  attach(scene: Phaser.Scene, x = 310, y = 3): void {
    const keyboard = scene.input.keyboard;
    const unlock = (): void => this.unlock();
    const toggle = (): void => {
      this.muted = !this.muted;
      label.setText(this.muted ? 'M:OFF' : 'M:ON');
      if (!this.muted) this.play('menu');
    };
    const label = scene.add.text(x, y, this.muted ? 'M:OFF' : 'M:ON', {
      fontFamily: 'Press Start 2P', fontSize: '5px', color: '#8193a8', backgroundColor: '#111827', padding: { x: 1, y: 1 },
    }).setOrigin(1, 0).setDepth(50);
    keyboard?.once('keydown', unlock);
    keyboard?.on('keydown-M', toggle);
    scene.events.once('shutdown', () => {
      keyboard?.off('keydown', unlock);
      keyboard?.off('keydown-M', toggle);
    });
  }

  play(name: SoundName): void {
    if (!this.unlocked || this.muted || !this.context) return;
    const patterns: Record<SoundName, Array<{ frequency: number; duration: number; type?: OscillatorType; offset?: number; gain?: number }>> = {
      menu: [{ frequency: 640, duration: 0.045, offset: 0 }],
      action: [{ frequency: 440, duration: 0.07 }, { frequency: 660, duration: 0.09, offset: 0.07 }],
      bug: [{ frequency: 105, duration: 0.18, type: 'sawtooth', gain: 0.045 }],
      deploy: [{ frequency: 523, duration: 0.12 }, { frequency: 659, duration: 0.12, offset: 0.1 }, { frequency: 784, duration: 0.18, offset: 0.2 }],
      crash: [{ frequency: 220, duration: 0.18, type: 'sawtooth', offset: 0 }, { frequency: 110, duration: 0.22, type: 'square', offset: 0.15 }],
      bossHit: [{ frequency: 180, duration: 0.12, type: 'square', gain: 0.05 }],
      win: [{ frequency: 523, duration: 0.13 }, { frequency: 659, duration: 0.13, offset: 0.1 }, { frequency: 784, duration: 0.13, offset: 0.2 }, { frequency: 1047, duration: 0.3, offset: 0.3 }],
    };
    void this.context.resume();
    const now = this.context.currentTime;
    for (const tone of patterns[name]) {
      const oscillator = this.context.createOscillator();
      const volume = this.context.createGain();
      const start = now + (tone.offset ?? 0);
      const end = start + tone.duration;
      oscillator.type = tone.type ?? 'square';
      oscillator.frequency.setValueAtTime(tone.frequency, start);
      volume.gain.setValueAtTime(tone.gain ?? 0.025, start);
      volume.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(volume);
      volume.connect(this.context.destination);
      oscillator.start(start);
      oscillator.stop(end + 0.01);
    }
  }

  private unlock(): void {
    this.unlocked = true;
    if (!this.context) this.context = new AudioContext();
    void this.context.resume();
  }
}

export const sfx = new ProceduralSfx();
