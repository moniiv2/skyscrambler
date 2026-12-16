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

/**
 * Local-only Web Audio API Voice Activity Detector (VAD).
 * - Uses DC-removed RMS over a 2048-sample rolling window (~42ms).
 * - Filters sub-80Hz rumble and >4kHz hiss to isolate humming & speech.
 * - Uses dual-threshold hysteresis (enter vs. exit) + short hangover to eliminate flicker
 *   while allowing instant stop-and-start humming transitions.
 * - Connects analyser -> silentGain(0) -> destination so Safari/iOS/Chromium never stall
 *   pulling microphone audio after periods of silence.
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
  private smoothedRms = 0;
  private ambientFloor = 0.004;
  private voiceActive = false;
  private hangoverUntil = 0;
  private lastSampleTime = 0;
  private resumeInFlight = false;
  private requestInFlight: Promise<boolean> | null = null;

  private listeners = new Set<(status: MicStatus, errorMessage: string) => void>();
  private lifecycleBound = false;

  constructor() {
    this.bindLifecycleListeners();
  }

  private bindLifecycleListeners(): void {
    if (typeof window === 'undefined' || this.lifecycleBound) return;
    this.lifecycleBound = true;

    const handleResumeCheck = () => {
      if (this.status === 'listening') {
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
    window.addEventListener('pagehide', () => {
      // Only suspend/keep clean; full stop happens on unload or mode switch
    });
    window.addEventListener('beforeunload', () => {
      this.stop();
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

    // Check if OS killed tracks while backgrounded
    if (this.status === 'listening' && this.stream) {
      const liveTrack = this.stream.getAudioTracks().some((t) => t.readyState === 'live');
      if (!liveTrack) {
        this.cleanupStream();
        this.setStatus(
          'disconnected',
          'Microphone stream stopped while inactive. Tap Enable Microphone or use Space / Touch.'
        );
      }
    }
  }

  public async requestMicrophone(): Promise<boolean> {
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

    this.cleanupStream();
    this.setStatus('requesting', '');

    try {
      // Disable WebRTC noiseSuppression & echoCancellation so steady humming is NOT
      // treated as background noise and gated out after silence transitions.
      // Enable autoGainControl so quiet humming on laptop/mobile mics stays audible.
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
        // Fallback for browsers rejecting advanced constraint flags
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        });
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx({ latencyHint: 'interactive' });
      const ctxState = ctx.state as string;
      if (ctxState === 'suspended' || ctxState === 'interrupted') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);

      // Isolate human voice / humming band (85Hz - 3800Hz), rejecting room rumble & hiss
      const highPass = ctx.createBiquadFilter();
      highPass.type = 'highpass';
      highPass.frequency.value = 85;
      highPass.Q.value = 0.7;

      const lowPass = ctx.createBiquadFilter();
      lowPass.type = 'lowpass';
      lowPass.frequency.value = 3800;
      lowPass.Q.value = 0.7;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.25;

      // Zero-gain sink keeps WebAudio pull-graph alive across silence on Safari/iOS/Chromium
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;

      source.connect(highPass);
      highPass.connect(lowPass);
      lowPass.connect(analyser);
      analyser.connect(silentGain);
      silentGain.connect(ctx.destination);

      this.stream = stream;
      this.audioCtx = ctx;
      this.source = source;
      this.highPass = highPass;
      this.lowPass = lowPass;
      this.analyser = analyser;
      this.silentGain = silentGain;
      this.floatBuffer = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
      this.byteBuffer = new Uint8Array(new ArrayBuffer(analyser.fftSize));

      this.smoothedRms = 0;
      this.ambientFloor = 0.004;
      this.voiceActive = false;
      this.hangoverUntil = 0;
      this.lastSampleTime = performance.now();

      ctx.addEventListener('statechange', () => {
        const st = ctx.state as string;
        if ((st === 'suspended' || st === 'interrupted') && this.status === 'listening' && !document.hidden) {
          void this.ensureRunning();
        }
      });

      stream.getAudioTracks().forEach((track) => {
        track.addEventListener('ended', () => {
          // Only handle if this stream is still the active one
          if (this.stream !== stream) return;
          this.cleanupStream();
          this.setStatus(
            'disconnected',
            'Microphone disconnected. Reconnect your mic or use Space / Touch to keep flying.'
          );
        });
      });

      this.setStatus('listening', '');
      return true;
    } catch (err: unknown) {
      this.cleanupStream();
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
    this.cleanupStream();
    this.setStatus('idle', '');
  }

  private cleanupStream(): void {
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
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }

    this.floatBuffer = null;
    this.byteBuffer = null;
    this.smoothedRms = 0;
    this.ambientFloor = 0.004;
    this.voiceActive = false;
    this.hangoverUntil = 0;
  }

  /**
   * Maps sensitivity slider (10..100) to enter/exit RMS thresholds.
   * Calibration supports quiet humming (~0.007–0.015 RMS) up to loud environments (~0.050 RMS).
   */
  private getThresholds(): { enter: number; exit: number; sensNorm: number } {
    const sensNorm = (this.sensitivity - 10) / 90; // 0..1
    // Exponential curve gives crisp control at low & high sensitivity
    const baseEnter = 0.052 * Math.pow(0.11, sensNorm); // ~0.052 at 10% down to ~0.0057 at 100%
    // Bounded ambient noise guard prevents steady room hum from triggering while never locking out speech
    const adaptiveGuard = Math.min(baseEnter * 0.45, this.ambientFloor * 1.45);
    const enter = Math.max(baseEnter, baseEnter * 0.65 + adaptiveGuard);
    const exit = enter * 0.66; // Hysteresis prevents flickering near threshold
    return { enter, exit, sensNorm };
  }

  /**
   * Samples real-time voice amplitude & computes climb intensity.
   * Continuously runs across silence & sound transitions with zero gating lockouts.
   */
  public sample(): VoiceReading {
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0.004, (now - this.lastSampleTime) / 1000));
    this.lastSampleTime = now;

    const { enter, exit, sensNorm } = this.getThresholds();
    // Scale RMS non-linearly for a readable visual meter (quiet humming visibly registers)
    const toMeterScale = (rmsVal: number) => Math.min(1, Math.pow(rmsVal * 8.5, 0.72));
    const meterThreshold = Math.min(0.85, Math.max(0.08, toMeterScale(enter)));

    if (this.status !== 'listening' || !this.analyser) {
      this.smoothedRms *= Math.exp(-dt * 12);
      this.voiceActive = false;
      return {
        rawLevel: 0,
        threshold: meterThreshold,
        liftIntensity: 0,
        active: false,
      };
    }

    // Attempt recovery if browser suspended/interrupted AudioContext
    const ctxState = this.audioCtx?.state as string | undefined;
    if (ctxState === 'suspended' || ctxState === 'interrupted') {
      void this.ensureRunning();
    }

    // Read time-domain samples & remove any DC offset before computing RMS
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
    } else if (this.byteBuffer) {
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

    // Frame-rate independent asymmetric smoothing:
    // Fast attack (~25ms) so re-starting humming reacts immediately;
    // Controlled release (~120ms) so silence drops plane naturally without jitter.
    const attackRate = 1 - Math.exp(-dt * 34);
    const releaseRate = 1 - Math.exp(-dt * 11);
    const alpha = rms > this.smoothedRms ? attackRate : releaseRate;
    this.smoothedRms = this.smoothedRms * (1 - alpha) + rms * alpha;

    // Gently track quiet ambient room floor only when clearly below activation threshold
    if (!this.voiceActive && rms < enter * 0.75) {
      const floorRate = rms < this.ambientFloor ? 1 - Math.exp(-dt * 2.5) : 1 - Math.exp(-dt * 0.35);
      this.ambientFloor = this.ambientFloor * (1 - floorRate) + rms * floorRate;
    }

    // Dual-threshold hysteresis + brief 75ms hangover to bridge micro-pauses in speech
    if (!this.voiceActive) {
      // Immediate onset if current raw frame or smoothed level crosses enter threshold
      if (this.smoothedRms >= enter || rms >= enter * 1.15) {
        this.voiceActive = true;
        this.hangoverUntil = now + 75;
      }
    } else {
      if (this.smoothedRms >= exit || rms >= enter) {
        this.hangoverUntil = now + 75;
      } else if (now >= this.hangoverUntil) {
        this.voiceActive = false;
      }
    }

    let liftIntensity = 0;
    if (this.voiceActive) {
      const activeEnergy = Math.max(this.smoothedRms, rms * 0.85);
      const span = Math.max(0.025, 0.14 - sensNorm * 0.08);
      const normalizedAbove = Math.max(0, Math.min(1, (activeEnergy - exit) / span));
      // Gentle perceptual curve so quiet humming gives solid climb (~0.35-0.55) and louder voice climbs faster
      liftIntensity = 0.34 + Math.pow(normalizedAbove, 0.78) * 0.66;
    }

    return {
      rawLevel: toMeterScale(this.smoothedRms),
      threshold: meterThreshold,
      liftIntensity,
      active: this.voiceActive,
    };
  }
}

export const voiceDetector = new VoiceDetector();
