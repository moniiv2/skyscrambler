import { AudioSettings } from '../types/game';

export type SfxName =
  | 'startup'
  | 'countdown'
  | 'countdownGo'
  | 'enemyTakeoff'
  | 'playerTakeoff'
  | 'missileLaunch'
  | 'warning'
  | 'bird'
  | 'hit'
  | 'explosion'
  | 'crashWhistle'
  | 'gameOver'
  | 'highScore'
  | 'dodgeBonus'
  | 'coin'
  | 'revive'
  | 'purchase'
  | 'missionComplete'
  | 'levelComplete'
  | 'powerUp'
  | 'click';

const AUDIO_STORAGE_KEY = 'skyscrambler_audio';

export function loadAudioSettings(): AudioSettings {
  if (typeof window === 'undefined') {
    return { sfxVolume: 0.75, musicVolume: 0.45, muted: false };
  }
  try {
    const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      return {
        sfxVolume: typeof parsed.sfxVolume === 'number' ? clamp01(parsed.sfxVolume) : 0.75,
        musicVolume: typeof parsed.musicVolume === 'number' ? clamp01(parsed.musicVolume) : 0.45,
        muted: Boolean(parsed.muted),
      };
    }
  } catch {
    // Ignore parse errors
  }
  return { sfxVolume: 0.75, musicVolume: 0.45, muted: false };
}

export function saveAudioSettings(settings: AudioSettings): void {
  try {
    window.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

// MIDI note to Hz
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Pure Web Audio API Chiptune Synthesizer & Arcade Music Sequencer.
 * Zero external dependencies or blocked URLs; 100% original royalty-free synthesis.
 */
class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private settings: AudioSettings = loadAudioSettings();
  private lastPlayed: Map<SfxName, number> = new Map();

  // Music sequencer state
  private musicPlaying = false;
  private musicTimerId: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;

  // 32-step upbeat retro sky-arcade loop (16th notes @ 136 BPM)
  private readonly leadPattern: (number | null)[] = [
    72, null, 76, null, 79, null, 84, null,
    83, null, 79, null, 76, null, 74, null,
    72, null, 74, 76, 79, null, 81, null,
    79, null, 76, null, 74, null, null, null,
    77, null, 81, null, 84, null, 86, null,
    84, null, 81, null, 79, null, 76, null,
    74, null, 77, null, 76, null, 72, null,
    74, 76, 79, null, 84, null, null, null,
  ];

  private readonly bassPattern: (number | null)[] = [
    48, null, 48, 60, 48, null, 48, 60,
    43, null, 43, 55, 43, null, 43, 55,
    45, null, 45, 57, 45, null, 45, 57,
    43, null, 43, 55, 43, 47, 50, null,
    41, null, 41, 53, 41, null, 41, 53,
    48, null, 48, 60, 48, null, 48, 60,
    43, null, 43, 55, 48, null, 48, 60,
    43, null, 43, 55, 48, null, 55, null,
  ];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.applyGains();
    }
    const state = this.ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.muted ? 0 : 1, now, 0.015);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.015);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.45, now, 0.02);
  }

  public unlock(): void {
    this.ensureContext();
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public updateSettings(partial: Partial<AudioSettings>): AudioSettings {
    this.settings = {
      sfxVolume: partial.sfxVolume !== undefined ? clamp01(partial.sfxVolume) : this.settings.sfxVolume,
      musicVolume: partial.musicVolume !== undefined ? clamp01(partial.musicVolume) : this.settings.musicVolume,
      muted: partial.muted !== undefined ? partial.muted : this.settings.muted,
    };
    saveAudioSettings(this.settings);
    this.applyGains();
    return this.getSettings();
  }

  public toggleMute(): AudioSettings {
    return this.updateSettings({ muted: !this.settings.muted });
  }

  private canPlay(name: SfxName, cooldownMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayed.get(name) ?? 0;
    if (now - prev < cooldownMs) return false;
    this.lastPlayed.set(name, now);
    return true;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    dest?: GainNode | null
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const startTime = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(dest ?? this.sfxGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoise(duration: number, filterFreq: number, volume: number, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;

    const startTime = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreq * 0.2), startTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    source.start(startTime);
    source.stop(startTime + duration + 0.02);
  }

  public playSfx(name: SfxName): void {
    if (this.settings.muted || this.settings.sfxVolume <= 0.01) return;

    switch (name) {
      case 'click':
        if (!this.canPlay(name, 55)) return;
        this.playTone(680, 920, 0.05, 'square', 0.14);
        break;

      case 'startup':
        if (!this.canPlay(name, 400)) return;
        this.playTone(523.25, 523.25, 0.08, 'square', 0.16, 0);
        this.playTone(659.25, 659.25, 0.08, 'square', 0.16, 0.08);
        this.playTone(783.99, 783.99, 0.08, 'square', 0.16, 0.16);
        this.playTone(1046.5, 1046.5, 0.2, 'square', 0.18, 0.24);
        break;

      case 'countdown':
        if (!this.canPlay(name, 250)) return;
        this.playTone(440, 440, 0.14, 'square', 0.18);
        break;

      case 'countdownGo':
        if (!this.canPlay(name, 300)) return;
        this.playTone(587.33, 587.33, 0.09, 'square', 0.2, 0);
        this.playTone(880, 880, 0.26, 'square', 0.22, 0.09);
        break;

      case 'enemyTakeoff':
        if (!this.canPlay(name, 500)) return;
        this.playTone(130, 460, 0.55, 'sawtooth', 0.16);
        this.playNoise(0.5, 1600, 0.18);
        break;

      case 'playerTakeoff':
        if (!this.canPlay(name, 500)) return;
        this.playTone(180, 520, 0.48, 'triangle', 0.22);
        this.playTone(523.25, 659.25, 0.15, 'square', 0.12, 0.18);
        this.playTone(659.25, 783.99, 0.22, 'square', 0.14, 0.34);
        break;

      case 'missileLaunch':
        if (!this.canPlay(name, 140)) return;
        this.playTone(760, 210, 0.16, 'sawtooth', 0.14);
        this.playNoise(0.1, 1800, 0.1);
        break;

      case 'warning':
        if (!this.canPlay(name, 420)) return;
        this.playTone(980, 980, 0.06, 'square', 0.12, 0);
        this.playTone(1240, 1240, 0.07, 'square', 0.12, 0.08);
        break;

      case 'bird':
        if (!this.canPlay(name, 650)) return;
        this.playTone(1150, 1680, 0.07, 'sine', 0.14, 0);
        this.playTone(1350, 1880, 0.08, 'sine', 0.14, 0.09);
        break;

      case 'hit':
        if (!this.canPlay(name, 220)) return;
        this.playNoise(0.24, 1200, 0.32);
        this.playTone(280, 75, 0.26, 'sawtooth', 0.25);
        this.playTone(420, 190, 0.18, 'square', 0.16, 0.08);
        break;

      case 'crashWhistle':
        if (!this.canPlay(name, 600)) return;
        this.playTone(780, 120, 0.85, 'triangle', 0.2);
        this.playNoise(0.7, 900, 0.14);
        break;

      case 'explosion':
        if (!this.canPlay(name, 250)) return;
        this.playNoise(0.65, 950, 0.38);
        this.playTone(140, 38, 0.55, 'sawtooth', 0.28);
        break;

      case 'gameOver':
        if (!this.canPlay(name, 500)) return;
        this.playTone(392.0, 392.0, 0.18, 'square', 0.18, 0);
        this.playTone(349.23, 349.23, 0.18, 'square', 0.18, 0.2);
        this.playTone(329.63, 329.63, 0.18, 'square', 0.18, 0.4);
        this.playTone(261.63, 240.0, 0.42, 'triangle', 0.22, 0.6);
        break;

      case 'highScore':
        if (!this.canPlay(name, 600)) return;
        this.playTone(523.25, 523.25, 0.09, 'square', 0.16, 0);
        this.playTone(659.25, 659.25, 0.09, 'square', 0.16, 0.1);
        this.playTone(783.99, 783.99, 0.09, 'square', 0.16, 0.2);
        this.playTone(1046.5, 1046.5, 0.14, 'square', 0.18, 0.3);
        this.playTone(783.99, 783.99, 0.09, 'square', 0.16, 0.46);
        this.playTone(1046.5, 1046.5, 0.28, 'square', 0.2, 0.56);
        break;

      case 'dodgeBonus':
        if (!this.canPlay(name, 160)) return;
        this.playTone(880, 1174.66, 0.09, 'square', 0.1);
        break;

      case 'coin':
        if (!this.canPlay(name, 65)) return;
        this.playTone(987.77, 987.77, 0.065, 'square', 0.15, 0);
        this.playTone(1318.51, 1318.51, 0.16, 'square', 0.16, 0.065);
        break;

      case 'revive':
        if (!this.canPlay(name, 400)) return;
        this.playTone(440, 440, 0.08, 'square', 0.16, 0);
        this.playTone(554.37, 554.37, 0.08, 'square', 0.16, 0.08);
        this.playTone(659.25, 659.25, 0.08, 'square', 0.18, 0.16);
        this.playTone(880, 1046.5, 0.24, 'square', 0.2, 0.24);
        break;

      case 'purchase':
        if (!this.canPlay(name, 200)) return;
        this.playTone(587.33, 587.33, 0.07, 'triangle', 0.18, 0);
        this.playTone(783.99, 783.99, 0.07, 'triangle', 0.18, 0.07);
        this.playTone(1174.66, 1174.66, 0.18, 'square', 0.16, 0.14);
        break;

      case 'missionComplete':
        if (!this.canPlay(name, 250)) return;
        this.playTone(659.25, 659.25, 0.08, 'square', 0.15, 0);
        this.playTone(880, 880, 0.09, 'square', 0.16, 0.08);
        this.playTone(1318.51, 1318.51, 0.2, 'triangle', 0.2, 0.17);
        break;

      case 'levelComplete':
        if (!this.canPlay(name, 500)) return;
        this.playTone(523.25, 523.25, 0.09, 'square', 0.16, 0);
        this.playTone(659.25, 659.25, 0.09, 'square', 0.16, 0.09);
        this.playTone(783.99, 783.99, 0.09, 'square', 0.18, 0.18);
        this.playTone(1046.5, 1046.5, 0.14, 'square', 0.2, 0.27);
        this.playTone(1318.51, 1318.51, 0.3, 'triangle', 0.22, 0.42);
        break;

      case 'powerUp':
        if (!this.canPlay(name, 160)) return;
        this.playTone(440, 880, 0.12, 'triangle', 0.18, 0);
        this.playTone(659.25, 1318.51, 0.16, 'square', 0.14, 0.07);
        break;
    }
  }

  public startMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicPlaying) return;

    this.musicPlaying = true;
    this.currentStep = 0;
    this.nextStepTime = ctx.currentTime + 0.05;

    this.musicTimerId = window.setInterval(() => {
      this.scheduleMusicSteps();
    }, 35);
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  private scheduleMusicSteps(): void {
    if (!this.musicPlaying || !this.ctx || !this.musicGain) return;
    if (this.ctx.state !== 'running') return;

    const stepDuration = 60 / 136 / 4; // 16th note at 136 BPM (~0.11s)
    const lookahead = 0.16;

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      const idx = this.currentStep % this.leadPattern.length;
      const leadNote = this.leadPattern[idx];
      const bassNote = this.bassPattern[idx];

      if (!this.settings.muted && this.settings.musicVolume > 0.01) {
        if (leadNote !== null) {
          this.scheduleMusicNote(midiToFreq(leadNote), this.nextStepTime, stepDuration * 0.85, 'square', 0.11);
        }
        if (bassNote !== null) {
          this.scheduleMusicNote(midiToFreq(bassNote), this.nextStepTime, stepDuration * 0.9, 'triangle', 0.18);
        }
        // Subtle chiptune hi-hat on off-beats
        if (idx % 4 === 2 && this.noiseBuffer) {
          this.scheduleHiHat(this.nextStepTime);
        }
      }

      this.nextStepTime += stepDuration;
      this.currentStep = (this.currentStep + 1) % this.leadPattern.length;
    }
  }

  private scheduleMusicNote(
    freq: number,
    time: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + duration + 0.01);
  }

  private scheduleHiHat(time: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6500, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.04, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.035);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.musicGain);

    src.start(time);
    src.stop(time + 0.04);
  }
}

export const soundEngine = new ArcadeSoundEngine();
