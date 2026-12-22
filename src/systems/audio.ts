import { loadSettings, saveSettings, type GameSettings } from './save';

export type SoundEffect =
  | 'click' | 'confirm' | 'step' | 'taskStart' | 'taskDone' | 'error'
  | 'perfect' | 'meeting' | 'judgeSting' | 'chaos' | 'squash' | 'clue'
  | 'deployOk' | 'deployFail' | 'win' | 'lose' | 'secret' | 'assist'
  | 'jump' | 'coin' | 'powerup' | 'spring' | 'bonk' | 'gatePass' | 'warp';

export type MusicMood = 'title' | 'hall' | 'urgent' | 'meeting' | 'judge' | 'demo' | 'none';

interface ToneSpec {
  freq: number;
  dur: number;
  type?: OscillatorType;
  offset?: number;
  gain?: number;
  slideTo?: number;
}

const SFX_PATTERNS: Record<SoundEffect, ToneSpec[]> = {
  click: [{ freq: 620, dur: 0.035, type: 'square', gain: 0.025 }],
  confirm: [{ freq: 520, dur: 0.055, type: 'square' }, { freq: 780, dur: 0.09, type: 'square', offset: 0.05 }],
  step: [{ freq: 145, dur: 0.03, type: 'triangle', gain: 0.022, slideTo: 95 }],
  taskStart: [{ freq: 392, dur: 0.05, type: 'square' }, { freq: 523, dur: 0.07, type: 'square', offset: 0.045 }],
  taskDone: [{ freq: 523, dur: 0.08 }, { freq: 659, dur: 0.08, offset: 0.06 }, { freq: 784, dur: 0.14, offset: 0.12 }],
  perfect: [{ freq: 659, dur: 0.07 }, { freq: 880, dur: 0.08, offset: 0.055 }, { freq: 1047, dur: 0.08, offset: 0.11 }, { freq: 1319, dur: 0.18, offset: 0.17 }],
  error: [{ freq: 190, dur: 0.11, type: 'sawtooth', gain: 0.04 }, { freq: 140, dur: 0.15, type: 'sawtooth', offset: 0.09, gain: 0.04 }],
  meeting: [{ freq: 440, dur: 0.12, type: 'square' }, { freq: 587, dur: 0.12, type: 'square', offset: 0.1 }, { freq: 880, dur: 0.24, type: 'triangle', offset: 0.2 }],
  judgeSting: [{ freq: 294, dur: 0.14, type: 'sawtooth' }, { freq: 349, dur: 0.14, type: 'sawtooth', offset: 0.12 }, { freq: 440, dur: 0.26, type: 'square', offset: 0.24 }],
  chaos: [{ freq: 760, dur: 0.08, type: 'sawtooth', slideTo: 520 }, { freq: 760, dur: 0.08, type: 'sawtooth', offset: 0.12, slideTo: 480 }],
  squash: [{ freq: 280, dur: 0.045, type: 'sawtooth', slideTo: 110 }],
  clue: [{ freq: 740, dur: 0.07, type: 'triangle' }, { freq: 988, dur: 0.14, type: 'triangle', offset: 0.06 }],
  deployOk: [{ freq: 523, dur: 0.1 }, { freq: 659, dur: 0.1, offset: 0.09 }, { freq: 784, dur: 0.1, offset: 0.18 }, { freq: 1047, dur: 0.24, offset: 0.27 }],
  deployFail: [{ freq: 240, dur: 0.18, type: 'sawtooth', slideTo: 110 }, { freq: 165, dur: 0.26, type: 'square', offset: 0.16, slideTo: 80 }],
  win: [{ freq: 523, dur: 0.11 }, { freq: 659, dur: 0.11, offset: 0.1 }, { freq: 784, dur: 0.11, offset: 0.2 }, { freq: 1047, dur: 0.3, offset: 0.3 }],
  lose: [{ freq: 392, dur: 0.16, type: 'triangle' }, { freq: 349, dur: 0.16, type: 'triangle', offset: 0.15 }, { freq: 262, dur: 0.32, type: 'sawtooth', offset: 0.3 }],
  secret: [{ freq: 523, dur: 0.09 }, { freq: 659, dur: 0.09, offset: 0.08 }, { freq: 784, dur: 0.09, offset: 0.16 }, { freq: 1047, dur: 0.12, offset: 0.24 }, { freq: 1319, dur: 0.14, offset: 0.34 }, { freq: 1568, dur: 0.3, offset: 0.46 }],
  assist: [{ freq: 494, dur: 0.06, type: 'triangle' }, { freq: 740, dur: 0.1, type: 'triangle', offset: 0.06 }],
  jump: [{ freq: 260, dur: 0.09, type: 'square', gain: 0.025, slideTo: 560 }],
  coin: [{ freq: 988, dur: 0.055, type: 'square', gain: 0.028 }, { freq: 1319, dur: 0.11, type: 'square', offset: 0.045, gain: 0.028 }],
  powerup: [{ freq: 440, dur: 0.06, type: 'square' }, { freq: 554, dur: 0.06, type: 'square', offset: 0.05 }, { freq: 659, dur: 0.06, type: 'square', offset: 0.1 }, { freq: 880, dur: 0.14, type: 'triangle', offset: 0.15 }],
  spring: [{ freq: 220, dur: 0.16, type: 'triangle', gain: 0.04, slideTo: 860 }],
  bonk: [{ freq: 340, dur: 0.06, type: 'square', slideTo: 180 }],
  gatePass: [{ freq: 523, dur: 0.07 }, { freq: 659, dur: 0.07, offset: 0.06 }, { freq: 784, dur: 0.07, offset: 0.12 }, { freq: 1047, dur: 0.18, offset: 0.18 }],
  warp: [{ freq: 620, dur: 0.09, type: 'triangle', slideTo: 180 }, { freq: 520, dur: 0.09, type: 'triangle', offset: 0.08, slideTo: 150 }],
};

const MUSIC_PATTERNS: Record<Exclude<MusicMood, 'none'>, { notes: number[]; bass: number[]; stepMs: number; wave: OscillatorType }> = {
  title: { notes: [262, 0, 330, 392, 330, 0, 294, 392], bass: [131, 0, 131, 0, 147, 0, 147, 0], stepMs: 280, wave: 'triangle' },
  hall: { notes: [262, 294, 330, 0, 392, 330, 294, 247], bass: [131, 0, 165, 0, 175, 0, 147, 0], stepMs: 240, wave: 'square' },
  urgent: { notes: [330, 392, 440, 392, 349, 440, 494, 440], bass: [165, 165, 175, 175, 147, 147, 196, 165], stepMs: 165, wave: 'square' },
  meeting: { notes: [220, 0, 262, 0, 247, 0, 196, 0], bass: [110, 0, 110, 0, 98, 0, 98, 0], stepMs: 310, wave: 'triangle' },
  judge: { notes: [294, 330, 349, 0, 440, 349, 330, 294], bass: [147, 0, 147, 0, 131, 0, 147, 0], stepMs: 215, wave: 'sawtooth' },
  demo: { notes: [392, 440, 523, 0, 587, 523, 494, 523], bass: [196, 0, 165, 0, 175, 0, 196, 0], stepMs: 195, wave: 'triangle' },
};

const ROOM_AMBIENCE_FREQ: Record<string, number> = {
  'Server Room': 72,
  'Cafeteria': 112,
  'Code Lab': 92,
  'ML Lab': 104,
};

class CrewAudioEngine {
  private ctx?: AudioContext;
  private unlocked = false;
  private settings: GameSettings = loadSettings();
  private mood: MusicMood = 'none';
  private musicTimer?: number;
  private stepIdx = 0;
  private lastStepAt = 0;
  private ambienceOsc?: OscillatorNode;
  private ambienceGain?: GainNode;
  private currentRoom = '';

  getSettings(): GameSettings {
    return { ...this.settings };
  }

  updateSettings(partial: Partial<GameSettings>): GameSettings {
    this.settings = saveSettings(partial);
    this.applyAmbienceLevel();
    return this.getSettings();
  }

  toggleMute(): boolean {
    this.updateSettings({ muted: !this.settings.muted });
    if (!this.settings.muted) this.play('click');
    return this.settings.muted;
  }

  unlock(): void {
    this.unlocked = true;
    try {
      if (!this.ctx) this.ctx = new AudioContext();
      void this.ctx.resume();
    } catch { /* Audio unavailable in restricted environments. */ }
  }

  play(effect: SoundEffect): void {
    if (!this.unlocked || this.settings.muted || !this.ctx || this.settings.volume <= 0.01) return;
    if (effect === 'step') {
      const nowMs = performance.now();
      if (nowMs - this.lastStepAt < 210) return;
      this.lastStepAt = nowMs;
    }
    const specs = SFX_PATTERNS[effect];
    const now = this.ctx.currentTime;
    const master = this.settings.volume;
    for (const tone of specs) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + (tone.offset ?? 0);
      const end = start + tone.dur;
      osc.type = tone.type ?? 'square';
      osc.frequency.setValueAtTime(tone.freq, start);
      if (tone.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, tone.slideTo), end);
      const peak = (tone.gain ?? 0.036) * master;
      gain.gain.setValueAtTime(Math.max(0.0002, peak), start);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(end + 0.015);
    }
  }

  setMusicMood(mood: MusicMood): void {
    this.mood = mood;
    if (mood === 'none') {
      this.stopMusicLoop();
      return;
    }
    if (this.musicTimer !== undefined) return;
    const tick = (): void => {
      if (this.mood === 'none') {
        this.musicTimer = undefined;
        return;
      }
      const cfg = MUSIC_PATTERNS[this.mood];
      if (this.unlocked && !this.settings.muted && this.settings.musicEnabled && this.ctx && this.settings.volume > 0.01) {
        const now = this.ctx.currentTime;
        const note = cfg.notes[this.stepIdx % cfg.notes.length] ?? 0;
        const bass = cfg.bass[this.stepIdx % cfg.bass.length] ?? 0;
        if (note > 0) this.playNote(note, 0.14, cfg.wave, 0.012 * this.settings.volume, now);
        if (bass > 0) this.playNote(bass, 0.19, 'triangle', 0.015 * this.settings.volume, now);
      }
      this.stepIdx += 1;
      this.musicTimer = window.setTimeout(tick, cfg.stepMs);
    };
    this.musicTimer = window.setTimeout(tick, 120);
  }

  stopMusicLoop(): void {
    if (this.musicTimer !== undefined) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = undefined;
    }
    this.mood = 'none';
    this.stepIdx = 0;
  }

  setRoomAmbience(roomName: string): void {
    if (roomName === this.currentRoom) return;
    this.currentRoom = roomName;
    if (!this.unlocked || !this.ctx) return;
    const targetFreq = ROOM_AMBIENCE_FREQ[roomName];
    if (!targetFreq) {
      this.applyAmbienceLevel(0);
      return;
    }
    if (!this.ambienceOsc) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(targetFreq, this.ctx.currentTime);
      gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      this.ambienceOsc = osc;
      this.ambienceGain = gain;
    } else {
      this.ambienceOsc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.2);
    }
    this.applyAmbienceLevel();
  }

  stopAmbience(): void {
    this.currentRoom = '';
    this.applyAmbienceLevel(0);
  }

  private applyAmbienceLevel(override?: number): void {
    if (!this.ctx || !this.ambienceGain) return;
    const level = override !== undefined
      ? override
      : (this.settings.muted || !ROOM_AMBIENCE_FREQ[this.currentRoom] ? 0 : 0.008 * this.settings.volume);
    this.ambienceGain.gain.setTargetAtTime(Math.max(0.0001, level), this.ctx.currentTime, 0.12);
  }

  private playNote(freq: number, dur: number, type: OscillatorType, gainVal: number, start: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(Math.max(0.0002, gainVal), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }
}

export const audio = new CrewAudioEngine();
