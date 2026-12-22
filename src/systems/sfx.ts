import Phaser from 'phaser';

type SoundName =
  | 'menu' | 'confirm' | 'action' | 'bug' | 'deploy' | 'deployFail' | 'crisisAlert' | 'crash'
  | 'bossHit' | 'win' | 'lose' | 'perfect' | 'miss' | 'tick' | 'click';

class ProceduralSfx {
  private context?: AudioContext;
  private unlocked = false;
  private muted = readMuted();

  attach(scene: Phaser.Scene, x = 310, y = 3): void {
    const keyboard = scene.input.keyboard;
    const unlock = (): void => this.unlock();
    const toggle = (): void => {
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) return;
      this.muted = !this.muted;
      label.setText(this.muted ? 'MUTE' : 'SFX');
      drawSpeaker(speaker, this.muted, x - 10, y + 2);
      try { localStorage.setItem('hackathon-panic-sim-muted', this.muted ? 'yes' : 'no'); }
      catch { /* Sound remains toggleable for this session. */ }
      if (!this.muted) this.play('menu');
    };
    const label = scene.add.text(x, y, this.muted ? 'MUTE' : 'SFX', {
      fontFamily: 'Press Start 2P', fontSize: '8px', color: '#8193a8', backgroundColor: '#111827', padding: { x: 1, y: 1 },
    }).setOrigin(1, 0).setDepth(50);
    const speaker = scene.add.graphics().setDepth(50);
    drawSpeaker(speaker, this.muted, x - 10, y + 2);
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
      confirm: [{ frequency: 520, duration: 0.055 }, { frequency: 820, duration: 0.09, offset: 0.055 }],
      action: [{ frequency: 440, duration: 0.07 }, { frequency: 660, duration: 0.09, offset: 0.07 }],
      bug: [{ frequency: 105, duration: 0.18, type: 'sawtooth', gain: 0.045 }],
      deploy: [{ frequency: 523, duration: 0.12 }, { frequency: 659, duration: 0.12, offset: 0.1 }, { frequency: 784, duration: 0.18, offset: 0.2 }],
      deployFail: [{ frequency: 260, duration: 0.12 }, { frequency: 150, duration: 0.2, offset: 0.12, type: 'sawtooth' }],
      crisisAlert: [{ frequency: 720, duration: 0.06 }, { frequency: 540, duration: 0.09, offset: 0.08 }],
      crash: [{ frequency: 220, duration: 0.18, type: 'sawtooth', offset: 0 }, { frequency: 110, duration: 0.22, type: 'square', offset: 0.15 }],
      bossHit: [{ frequency: 180, duration: 0.12, type: 'square', gain: 0.05 }],
      win: [{ frequency: 523, duration: 0.13 }, { frequency: 659, duration: 0.13, offset: 0.1 }, { frequency: 784, duration: 0.13, offset: 0.2 }, { frequency: 1047, duration: 0.3, offset: 0.3 }],
      lose: [{ frequency: 392, duration: 0.16 }, { frequency: 330, duration: 0.16, offset: 0.15 }, { frequency: 220, duration: 0.3, offset: 0.3, type: 'sawtooth' }],
      perfect: [{ frequency: 659, duration: 0.08 }, { frequency: 880, duration: 0.08, offset: 0.06 }, { frequency: 1175, duration: 0.14, offset: 0.12 }],
      miss: [{ frequency: 210, duration: 0.1, type: 'sawtooth' }, { frequency: 155, duration: 0.15, offset: 0.09, type: 'sawtooth' }],
      tick: [{ frequency: 880, duration: 0.025, gain: 0.015 }],
      click: [{ frequency: 520, duration: 0.03, gain: 0.018 }],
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

function readMuted(): boolean {
  try { return localStorage.getItem('hackathon-panic-sim-muted') === 'yes'; }
  catch { return false; }
}

function drawSpeaker(graphics: Phaser.GameObjects.Graphics, muted: boolean, x: number, y: number): void {
  graphics.clear().fillStyle(0x9eafc2).fillRect(0, 2, 2, 4).fillRect(2, 1, 2, 6).fillRect(4, 0, 2, 8);
  if (muted) graphics.lineStyle(2, 0xff6875).lineBetween(0, 9, 7, -1);
  else graphics.lineStyle(1, 0x9eafc2).arc(6, 4, 3, -0.85, 0.85, false);
  graphics.setPosition(x, y);
}

export const sfx = new ProceduralSfx();
