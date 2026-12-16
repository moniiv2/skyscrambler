import { MicStatus, VoiceReading } from '../types/game';

const SENSITIVITY_STORAGE_KEY = 'skyscrambler_mic_sensitivity';

export function loadSensitivity(): number {
  if (typeof window === 'undefined') return 55;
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
  return 55;
}

export function saveSensitivity(value: number): void {
  try {
    window.localStorage.setItem(SENSITIVITY_STORAGE_KEY, String(Math.round(value)));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Local-only Web Audio API voice volume/amplitude detector.
 * Never records, stores, or transmits microphone audio.
 */
export class VoiceDetector {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private floatBuffer: Float32Array<ArrayBuffer> | null = null;
  private byteBuffer: Uint8Array<ArrayBuffer> | null = null;

  private status: MicStatus = 'idle';
  private errorMessage = '';
  private sensitivity = loadSensitivity(); // 10..100 (higher = more sensitive, lower threshold)
  private smoothedRms = 0;

  private listeners = new Set<(status: MicStatus, errorMessage: string) => void>();

  public subscribe(cb: (status: MicStatus, errorMessage: string) => void): () => void {
    this.listeners.add(cb);
    cb(this.status, this.errorMessage);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private setStatus(status: MicStatus, errorMessage = ''): void {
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
    return window.isSecureContext || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  }

  public async requestMicrophone(): Promise<boolean> {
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

    // Already listening with active stream
    if (this.status === 'listening' && this.stream && this.stream.getAudioTracks().some((t) => t.readyState === 'live')) {
      if (this.audioCtx?.state === 'suspended') {
        await this.audioCtx.resume().catch(() => {});
      }
      return true;
    }

    this.cleanupStream();
    this.setStatus('requesting', '');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
        },
        video: false,
      });

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.65;

      source.connect(analyser);

      this.stream = stream;
      this.audioCtx = ctx;
      this.source = source;
      this.analyser = analyser;
      this.floatBuffer = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
      this.byteBuffer = new Uint8Array(new ArrayBuffer(analyser.fftSize));
      this.smoothedRms = 0;

      // Handle mic unplug / OS revocation mid-session
      stream.getAudioTracks().forEach((track) => {
        track.addEventListener('ended', () => {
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
    if (this.source) {
      try {
        this.source.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.source = null;
    }
    if (this.analyser) {
      try {
        this.analyser.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.analyser = null;
    }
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
  }

  /**
   * Samples real-time voice amplitude & computes climb intensity.
   * Returns normalized readings for both physics and HUD meter.
   */
  public sample(): VoiceReading {
    // Map sensitivity (10..100) -> RMS noise floor threshold (0.095 down to 0.008)
    const sensNorm = (this.sensitivity - 10) / 90; // 0..1
    const rmsThreshold = 0.095 - sensNorm * 0.086;
    const meterThreshold = Math.min(0.75, Math.max(0.08, rmsThreshold * 4.2));

    if (this.status !== 'listening' || !this.analyser) {
      this.smoothedRms *= 0.85;
      return {
        rawLevel: 0,
        threshold: meterThreshold,
        liftIntensity: 0,
        active: false,
      };
    }

    if (this.audioCtx?.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }

    let sumSq = 0;
    if (this.floatBuffer && typeof this.analyser.getFloatTimeDomainData === 'function') {
      this.analyser.getFloatTimeDomainData(this.floatBuffer);
      for (let i = 0; i < this.floatBuffer.length; i++) {
        const s = this.floatBuffer[i];
        sumSq += s * s;
      }
      sumSq /= this.floatBuffer.length;
    } else if (this.byteBuffer) {
      this.analyser.getByteTimeDomainData(this.byteBuffer);
      for (let i = 0; i < this.byteBuffer.length; i++) {
        const s = (this.byteBuffer[i] - 128) / 128;
        sumSq += s * s;
      }
      sumSq /= this.byteBuffer.length;
    }

    const rms = Math.sqrt(sumSq);
    // Asymmetric smoothing: snappy rise on voice onset, gentle release to prevent jitter
    const alpha = rms > this.smoothedRms ? 0.38 : 0.16;
    this.smoothedRms = this.smoothedRms * (1 - alpha) + rms * alpha;

    const rawLevel = Math.min(1, this.smoothedRms * 4.5);
    const active = this.smoothedRms >= rmsThreshold;

    let liftIntensity = 0;
    if (active) {
      // Scale excess energy above threshold smoothly into 0.25..1.0 range
      const span = Math.max(0.04, 0.22 - sensNorm * 0.11);
      const normalizedAbove = Math.min(1, (this.smoothedRms - rmsThreshold) / span);
      liftIntensity = 0.28 + normalizedAbove * 0.72;
    }

    return {
      rawLevel,
      threshold: meterThreshold,
      liftIntensity,
      active,
    };
  }
}

export const voiceDetector = new VoiceDetector();
