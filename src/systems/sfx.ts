import Phaser from 'phaser';
import { loadMuted, saveMuted } from './storage';

type SoundName =
  | 'menu' | 'confirm' | 'action' | 'bug' | 'deploy' | 'deployFail' | 'crisisAlert' | 'crash'
  | 'bossHit' | 'win' | 'lose' | 'perfect' | 'miss' | 'tick' | 'click'
  | 'pickup' | 'questComplete' | 'achievement' | 'squash' | 'panic' | 'lunch' | 'mentor' | 'phaseChange' | 'secretWin';

class ProceduralSfx {
  private context?: AudioContext;
  private unlocked = false;
  private muted = loadMuted();
  private musicTimer?: number;
  private musicStep = 0;
  private musicPhase = 1;

  isMuted(): boolean {
    return this.muted;
  }

  attach(scene: Phaser.Scene, x = 310, y = 3): void {
    const keyboard = scene.input.keyboard;
    const unlock = (): void => this.unlock();
    const toggle = (): void => {
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) return;
      this.muted = !this.muted;
      label.setText(this.muted ? 'MUTE' : 'SFX');
      drawSpeaker(speaker, this.muted, x - 10, y + 2);
      saveMuted(this.muted);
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

  startBossMusic(phase: 1 | 2 | 3): void {
    this.musicPhase = phase;
    if (this.musicTimer !== undefined) return;
    const patterns: Record<number, number[]> = {
      1: [220, 0, 262, 0, 294, 0, 262, 196],
      2: [247, 294, 330, 0, 294, 330, 392, 330],
      3: [294, 349, 440, 349, 392, 466, 523, 440],
    };
    const stepMs = (): number => this.musicPhase === 3 ? 165 : this.musicPhase === 2 ? 205 : 250;
    const tick = (): void => {
      if (this.unlocked && !this.muted && this.context) {
        const notes = patterns[this.musicPhase] ?? patterns[1]!;
        const freq = notes[this.musicStep % notes.length] ?? 0;
        if (freq > 0) {
          const now = this.context.currentTime;
          const osc = this.context.createOscillator();
          const gain = this.context.createGain();
          osc.type = this.musicPhase === 3 ? 'sawtooth' : 'square';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(this.musicPhase === 3 ? 0.011 : 0.008, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
          osc.connect(gain);
          gain.connect(this.context.destination);
          osc.start(now);
          osc.stop(now + 0.15);
        }
      }
      this.musicStep += 1;
      this.musicTimer = window.setTimeout(tick, stepMs());
    };
    this.musicTimer = window.setTimeout(tick, stepMs());
  }

  stopBossMusic(): void {
    if (this.musicTimer !== undefined) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = undefined;
    }
    this.musicStep = 0;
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
      pickup: [{ frequency: 660, duration: 0.06 }, { frequency: 990, duration: 0.08, offset: 0.05 }, { frequency: 1320, duration: 0.1, offset: 0.1 }],
      questComplete: [{ frequency: 523, duration: 0.09 }, { frequency: 659, duration: 0.09, offset: 0.07 }, { frequency: 784, duration: 0.09, offset: 0.14 }, { frequency: 1047, duration: 0.2, offset: 0.21 }],
      achievement: [{ frequency: 784, duration: 0.08 }, { frequency: 1047, duration: 0.08, offset: 0.08 }, { frequency: 1319, duration: 0.2, offset: 0.16 }],
      squash: [{ frequency: 300, duration: 0.05, type: 'sawtooth' }, { frequency: 120, duration: 0.06, type: 'square', offset: 0.03 }],
      panic: [{ frequency: 900, duration: 0.07, type: 'sawtooth' }, { frequency: 620, duration: 0.08, offset: 0.07, type: 'sawtooth' }, { frequency: 980, duration: 0.14, offset: 0.14 }],
      lunch: [{ frequency: 440, duration: 0.12, type: 'triangle' }, { frequency: 554, duration: 0.12, offset: 0.11, type: 'triangle' }, { frequency: 659, duration: 0.22, offset: 0.22, type: 'triangle' }],
      mentor: [{ frequency: 392, duration: 0.1, type: 'triangle' }, { frequency: 494, duration: 0.1, offset: 0.1, type: 'triangle' }, { frequency: 587, duration: 0.18, offset: 0.2, type: 'triangle' }],
      phaseChange: [{ frequency: 220, duration: 0.12, type: 'sawtooth' }, { frequency: 330, duration: 0.12, offset: 0.1, type: 'sawtooth' }, { frequency: 440, duration: 0.22, offset: 0.2, type: 'square' }],
      secretWin: [{ frequency: 523, duration: 0.1 }, { frequency: 659, duration: 0.1, offset: 0.09 }, { frequency: 784, duration: 0.1, offset: 0.18 }, { frequency: 1047, duration: 0.14, offset: 0.27 }, { frequency: 1319, duration: 0.28, offset: 0.39 }],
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

function drawSpeaker(graphics: Phaser.GameObjects.Graphics, muted: boolean, x: number, y: number): void {
  graphics.clear().fillStyle(0x9eafc2).fillRect(0, 2, 2, 4).fillRect(2, 1, 2, 6).fillRect(4, 0, 2, 8);
  if (muted) graphics.lineStyle(2, 0xff6875).lineBetween(0, 9, 7, -1);
  else graphics.lineStyle(1, 0x9eafc2).arc(6, 4, 3, -0.85, 0.85, false);
  graphics.setPosition(x, y);
}

export const sfx = new ProceduralSfx();
