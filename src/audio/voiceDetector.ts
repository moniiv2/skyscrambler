import { MicStatus, VoiceReading } from '../types/game';

const SENSITIVITY_STORAGE_KEY = 'skyscrambler_mic_sensitivity';

export function loadSensitivity(): number {
  if (typeof window === 'undefined') return 60;
  try {
    const raw = window.localStorage.getItem(SENSITIVITY_STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (!Number.isNaN(parsed)) {
        return Math.max(10, Math.min(100, parsed));
      }
    }
  } catch {
    // Ignore storage errors
  }
  return 60;
}

export function saveSensitivity(value: number): void {
  try {
    window.localStorage.setItem(SENSITIVITY_STORAGE_KEY, String(Math.round(value)));
  } catch {
    // Ignore storage errors
  }
}

export interface VoiceDiagnostics {
  status: MicStatus;
  audioContextState: string;
  sampleRate: number | null;
  trackState: string;
  sensitivity: number;
  rms: number;
  smoothedRms: number;
  enterThreshold: number;
  exitThreshold: number;
  active: boolean;
  liftIntensity: number;
}

/**
 * Local-only Web Audio API Voice Activity Detector (VAD).
 * - Creates/resumes AudioContext synchronously inside user gestures for iOS & macOS Safari.
 * - Uses a low-latency 1024-sample rolling window (~21ms @ 48kHz) with DC removal.
 * - Isolates voice/humming frequencies (85Hz - 3800Hz) to reject room rumble & hiss.
 * - Uses dual-threshold hysteresis + micro-hangover (55ms) for instant onset & clean release.
 * - Guarantees any active voice detection yields net upward lift (0.80..1.00) matching the meter.
 * - Never records, stores, or transmits microphone audio.
 */
export class VoiceDetector {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private highPass: BiquadFilterNode | null = null;
  private lowPass: BiquadFilterNode | null = null;
  private analyser: AnalyserNode | null = null;
  private silentGain: GainNode | null = null;
  private floatBuffer: Float32Array<ArrayBuffer> | null = null;
  private byteBuffer: Uint8Array<ArrayBuffer> | null = null;

  private status: MicStatus = 'idle';
  private errorMessage = '';
  private sensitivity = loadSensitivity(); // 10..100 (higher = lower activation threshold)

  // VAD state
  private lastRms = 0;
  private smoothedRms = 0;
  private ambientFloor = 0.0025;
  private voiceActive = false;
  private hangoverUntil = 0;
  private lastSampleTime = 0;
  private resumeInFlight = false;
  private requestInFlight: Promise<boolean> | null = null;
  private latestReading: VoiceReading = {
    rawLevel: 0,
    threshold: 0.25,
    liftIntensity: 0,
    active: false,
  };

  private listeners = new Set<(status: MicStatus, errorMessage: string) => void>();
  private lifecycleBound = false;

  constructor() {
    this.bindLifecycleListeners();
  }

  private getAudioContextConstructor(): typeof AudioContext | null {
    if (typeof window === 'undefined') return null;
    return (
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
      null
    );
  }

  private bindLifecycleListeners(): void {
    if (typeof window === 'undefined' || this.lifecycleBound) return;
    this.lifecycleBound = true;

    const handleResumeCheck = () => {
      if (this.status === 'listening' || this.audioCtx) {
        void this.ensureRunning();
      }
    };

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        handleResumeCheck();
      }
    });
    window.addEventListener('focus', handleResumeCheck);
    window.addEventListener('pageshow', handleResumeCheck);
    window.addEventListener('touchstart', handleResumeCheck, { passive: true });
    window.addEventListener('pointerdown', handleResumeCheck, { passive: true });
    window.addEventListener('beforeunload', () => {
      this.stop();
    });

    if (import.meta.env.DEV) {
      (window as unknown as { __SKY_VOICE_DEBUG__?: () => VoiceDiagnostics }).__SKY_VOICE_DEBUG__ =
        () => this.getDiagnostics();
    }
  }

  /**
   * Synchronously prepares or resumes the AudioContext inside a user gesture handler
   * so iOS Safari and macOS Safari unlock Web Audio before async getUserMedia awaits.
   */
  public unlockFromGesture(): void {
    const AudioCtx = this.getAudioContextConstructor();
    if (!AudioCtx) return;

    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      try {
        this.audioCtx = new AudioCtx({ latencyHint: 'interactive' });
      } catch {
        this.audioCtx = new AudioCtx();
      }
      this.attachContextListeners(this.audioCtx);
    }

    const state = this.audioCtx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      this.audioCtx.resume().catch(() => {});
    }
  }

  private attachContextListeners(ctx: AudioContext): void {
    ctx.addEventListener('statechange', () => {
      if (this.audioCtx !== ctx) return;
      const st = ctx.state as string;
      if ((st === 'suspended' || st === 'interrupted') && this.status === 'listening' && !document.hidden) {
        void this.ensureRunning();
      }
    });
  }

  public subscribe(cb: (status: MicStatus, errorMessage: string) => void): () => void {
    this.listeners.add(cb);
    cb(this.status, this.errorMessage);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private setStatus(status: MicStatus, errorMessage = ''): void {
    if (this.status === status && this.errorMessage === errorMessage) return;
    this.status = status;
    this.errorMessage = errorMessage;
    this.listeners.forEach((cb) => cb(status, errorMessage));
  }

  public getStatus(): MicStatus {
    return this.status;
  }

  public getErrorMessage(): string {
    return this.errorMessage;
  }

  public getSensitivity(): number {
    return this.sensitivity;
  }

  public setSensitivity(value: number): void {
    this.sensitivity = Math.max(10, Math.min(100, value));
    saveSensitivity(this.sensitivity);
  }

  public getLatestReading(): VoiceReading {
    return this.latestReading;
  }

  public getDiagnostics(): VoiceDiagnostics {
    const { enter, exit } = this.getThresholds();
    const track = this.stream?.getAudioTracks()[0];
    return {
      status: this.status,
      audioContextState: this.audioCtx ? (this.audioCtx.state as string) : 'none',
      sampleRate: this.audioCtx ? this.audioCtx.sampleRate : null,
      trackState: track ? `${track.readyState}/${track.enabled ? 'enabled' : 'muted'}` : 'none',
      sensitivity: this.sensitivity,
      rms: Number(this.lastRms.toFixed(5)),
      smoothedRms: Number(this.smoothedRms.toFixed(5)),
      enterThreshold: Number(enter.toFixed(5)),
      exitThreshold: Number(exit.toFixed(5)),
      active: this.voiceActive,
      liftIntensity: Number(this.latestReading.liftIntensity.toFixed(3)),
    };
  }

  public isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  public isSecureContextOk(): boolean {
    if (typeof window === 'undefined') return false;
    return (
      window.isSecureContext ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1'
    );
  }

  public async ensureRunning(): Promise<void> {
    if (!this.audioCtx) return;
    const state = this.audioCtx.state as string;
    if ((state === 'suspended' || state === 'interrupted') && !this.resumeInFlight) {
      this.resumeInFlight = true;
      try {
        await this.audioCtx.resume();
      } catch {
        // Ignore resume failure until next user gesture
      } finally {
        this.resumeInFlight = false;
      }
    }

    // Check if OS killed tracks while backgrounded on iOS
    if (this.status === 'listening' && this.stream) {
      const liveTrack = this.stream.getAudioTracks().some((t) => t.readyState === 'live');
      if (!liveTrack) {
        this.cleanupAudioNodesAndStream(false);
        this.setStatus(
          'disconnected',
          'Microphone stream stopped while inactive. Tap Enable Microphone or use Space / Touch.'
        );
      }
    }
  }

  public async requestMicrophone(): Promise<boolean> {
    // Prepare/unlock AudioContext synchronously before any await for iOS/macOS Safari
    this.unlockFromGesture();

    if (this.requestInFlight) {
      return this.requestInFlight;
    }

    this.requestInFlight = this.doRequestMicrophone();
    try {
      return await this.requestInFlight;
    } finally {
      this.requestInFlight = null;
    }
  }

  private async doRequestMicrophone(): Promise<boolean> {
    if (!this.isSecureContextOk()) {
      this.setStatus(
        'insecure',
        'Microphone access requires HTTPS or localhost. You can still play using Keyboard or Touch controls.'
      );
      return false;
    }

    if (!this.isSupported()) {
      this.setStatus(
        'unavailable',
        'This browser does not support microphone input. Switch to Keyboard or Touch controls to fly.'
      );
      return false;
    }

    // Reuse existing live stream and audio graph without tearing down
    if (
      this.status === 'listening' &&
      this.stream &&
      this.analyser &&
      this.stream.getAudioTracks().some((t) => t.readyState === 'live')
    ) {
      await this.ensureRunning();
      return true;
    }

    this.cleanupAudioNodesAndStream(false);
    this.setStatus('requesting', '');

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: true,
          },
          video: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        });
      }

      // Reuse the gesture-unlocked AudioContext if still valid
      let ctx = this.audioCtx;
      if (!ctx || ctx.state === 'closed') {
        const AudioCtx = this.getAudioContextConstructor();
        if (!AudioCtx) {
          stream.getTracks().forEach((t) => t.stop());
          this.setStatus('unavailable', 'Web Audio API is unavailable in this browser.');
          return false;
        }
        try {
          ctx = new AudioCtx({ latencyHint: 'interactive' });
        } catch {
          ctx = new AudioCtx();
        }
        this.attachContextListeners(ctx);
        this.audioCtx = ctx;
      }

      const ctxState = ctx.state as string;
      if (ctxState === 'suspended' || ctxState === 'interrupted') {
        try {
          await ctx.resume();
        } catch {
          // Will resume on next gesture via unlockFromGesture / ensureRunning
        }
      }

      const source = ctx.createMediaStreamSource(stream);

      // Isolate human voice / humming band (85Hz - 3800Hz)
      const highPass = ctx.createBiquadFilter();
      highPass.type = 'highpass';
      highPass.frequency.value = 85;
      highPass.Q.value = 0.7;

      const lowPass = ctx.createBiquadFilter();
      lowPass.type = 'lowpass';
      lowPass.frequency.value = 3800;
      lowPass.Q.value = 0.7;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024; // ~21ms @ 48kHz for low-latency response
      analyser.smoothingTimeConstant = 0;

      // Inaudible non-zero gain keeps WebKit/Safari pull-graph active across silence
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0.00001;

      source.connect(highPass);
      highPass.connect(lowPass);
      lowPass.connect(analyser);
      analyser.connect(silentGain);
      silentGain.connect(ctx.destination);

      this.stream = stream;
      this.source = source;
      this.highPass = highPass;
      this.lowPass = lowPass;
      this.analyser = analyser;
      this.silentGain = silentGain;
      this.floatBuffer = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
      this.byteBuffer = new Uint8Array(new ArrayBuffer(analyser.fftSize));

      this.lastRms = 0;
      this.smoothedRms = 0;
      this.ambientFloor = 0.0025;
      this.voiceActive = false;
      this.hangoverUntil = 0;
      this.lastSampleTime = performance.now();

      stream.getAudioTracks().forEach((track) => {
        track.addEventListener('ended', () => {
          if (this.stream !== stream) return;
          this.cleanupAudioNodesAndStream(false);
          this.setStatus(
            'disconnected',
            'Microphone disconnected. Reconnect your mic or use Space / Touch to keep flying.'
          );
        });
      });

      this.setStatus('listening', '');
      return true;
    } catch (err: unknown) {
      this.cleanupAudioNodesAndStream(true);
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        this.setStatus(
          'denied',
          'Microphone permission was denied. Enable mic access in your browser settings, or play with Keyboard / Touch.'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        this.setStatus(
          'unavailable',
          'No microphone was detected on this device. You can play right away with Keyboard or Touch controls.'
        );
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        this.setStatus(
          'error',
          'Your microphone is currently in use by another app. Close other apps or fly with Keyboard / Touch.'
        );
      } else {
        this.setStatus(
          'error',
          'Unable to access the microphone. Switch to Keyboard or Touch controls to play.'
        );
      }
      return false;
    }
  }

  public stop(): void {
    this.cleanupAudioNodesAndStream(true);
    this.setStatus('idle', '');
  }

  private cleanupAudioNodesAndStream(closeContext: boolean): void {
    const disconnectNode = (node: AudioNode | null) => {
      if (!node) return;
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect error
      }
    };

    disconnectNode(this.source);
    disconnectNode(this.highPass);
    disconnectNode(this.lowPass);
    disconnectNode(this.analyser);
    disconnectNode(this.silentGain);

    this.source = null;
    this.highPass = null;
    this.lowPass = null;
    this.analyser = null;
    this.silentGain = null;

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }

    if (closeContext && this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }

    this.floatBuffer = null;
    this.byteBuffer = null;
    this.lastRms = 0;
    this.smoothedRms = 0;
    this.ambientFloor = 0.0025;
    this.voiceActive = false;
    this.hangoverUntil = 0;
    this.latestReading = {
      rawLevel: 0,
      threshold: 0.25,
      liftIntensity: 0,
      active: false,
    };
  }

  /**
   * Maps sensitivity slider (10..100) to enter/exit RMS thresholds.
   * Tuned for iOS/macOS Safari microphones as well as desktop Chrome mics:
   * - 10% (noisy room): ~0.032 enter
   * - 60% (default): ~0.0094 enter (detects quiet humming cleanly)
   * - 100% (quiet room): ~0.0035 enter
   */
  private getThresholds(): { enter: number; exit: number; sensNorm: number } {
    const sensNorm = (this.sensitivity - 10) / 90; // 0..1
    const baseEnter = 0.032 * Math.pow(0.11, sensNorm);
    const adaptiveGuard = Math.min(baseEnter * 0.35, this.ambientFloor * 1.35);
    const enter = Math.max(baseEnter, baseEnter * 0.72 + adaptiveGuard);
    const exit = enter * 0.62;
    return { enter, exit, sensNorm };
  }

  /**
   * Samples real-time voice amplitude & computes climb intensity.
   * Runs continuously across silence & sound transitions with instant onset and zero gating lockouts.
   */
  public sample(): VoiceReading {
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0.004, (now - this.lastSampleTime) / 1000));
    this.lastSampleTime = now;

    const { enter, exit, sensNorm } = this.getThresholds();
    const toMeterScale = (rmsVal: number) => Math.min(1, Math.pow(rmsVal * 11.5, 0.7));
    const meterThreshold = Math.min(0.85, Math.max(0.08, toMeterScale(enter)));

    if (this.status !== 'listening' || !this.analyser) {
      this.lastRms = 0;
      this.smoothedRms *= Math.exp(-dt * 16);
      this.voiceActive = false;
      this.latestReading = {
        rawLevel: 0,
        threshold: meterThreshold,
        liftIntensity: 0,
        active: false,
      };
      return this.latestReading;
    }

    const ctxState = this.audioCtx?.state as string | undefined;
    if (ctxState === 'suspended' || ctxState === 'interrupted') {
      void this.ensureRunning();
    }

    // Read time-domain samples with DC removal; verify non-zero fallback to byte domain if needed
    let rms = 0;
    if (this.floatBuffer && typeof this.analyser.getFloatTimeDomainData === 'function') {
      this.analyser.getFloatTimeDomainData(this.floatBuffer);
      const len = this.floatBuffer.length;
      let mean = 0;
      for (let i = 0; i < len; i++) {
        mean += this.floatBuffer[i];
      }
      mean /= len;

      let sumSq = 0;
      for (let i = 0; i < len; i++) {
        const centered = this.floatBuffer[i] - mean;
        sumSq += centered * centered;
      }
      rms = Math.sqrt(sumSq / len);
    }

    if (rms === 0 && this.byteBuffer) {
      this.analyser.getByteTimeDomainData(this.byteBuffer);
      const len = this.byteBuffer.length;
      let mean = 0;
      for (let i = 0; i < len; i++) {
        mean += (this.byteBuffer[i] - 128) / 128;
      }
      mean /= len;

      let sumSq = 0;
      for (let i = 0; i < len; i++) {
        const centered = (this.byteBuffer[i] - 128) / 128 - mean;
        sumSq += centered * centered;
      }
      rms = Math.sqrt(sumSq / len);
    }

    this.lastRms = rms;

    // Fast ~17ms attack for immediate climb response; ~55ms release for clean descent on silence
    const attackRate = 1 - Math.exp(-dt * 58);
    const releaseRate = 1 - Math.exp(-dt * 18);
    const alpha = rms > this.smoothedRms ? attackRate : releaseRate;
    this.smoothedRms = this.smoothedRms * (1 - alpha) + rms * alpha;

    // Track quiet ambient floor conservatively without locking out soft voices
    if (!this.voiceActive && rms < enter * 0.65) {
      const floorRate = rms < this.ambientFloor ? 1 - Math.exp(-dt * 2.5) : 1 - Math.exp(-dt * 0.25);
      this.ambientFloor = Math.min(enter * 0.45, this.ambientFloor * (1 - floorRate) + rms * floorRate);
    }

    // Dual-threshold hysteresis + 55ms hangover
    if (!this.voiceActive) {
      if (this.smoothedRms >= enter || rms >= enter * 1.05) {
        this.voiceActive = true;
        this.hangoverUntil = now + 55;
      }
    } else {
      if (this.smoothedRms >= exit || rms >= exit * 1.05) {
        this.hangoverUntil = now + 55;
      } else if (now >= this.hangoverUntil) {
        this.voiceActive = false;
      }
    }

    // Any active detection guarantees >= 0.80 liftIntensity so the plane ALWAYS overcomes gravity
    // and climbs whenever the voice meter indicates Voice Detected.
    let liftIntensity = 0;
    if (this.voiceActive) {
      const activeEnergy = Math.max(this.smoothedRms, rms * 0.9);
      const span = Math.max(0.018, 0.085 - sensNorm * 0.045);
      const normalizedAbove = Math.max(0, Math.min(1, (activeEnergy - exit) / span));
      liftIntensity = 0.8 + Math.pow(normalizedAbove, 0.72) * 0.2;
    }

    // Ensure the visual meter level aligns consistently with the active threshold indicator
    const rawLevel = Math.max(toMeterScale(this.smoothedRms), this.voiceActive ? meterThreshold + 0.04 : 0);

    this.latestReading = {
      rawLevel: Math.min(1, rawLevel),
      threshold: meterThreshold,
      liftIntensity,
      active: this.voiceActive,
    };
    return this.latestReading;
  }
}

export const voiceDetector = new VoiceDetector();
