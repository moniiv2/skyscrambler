export type GameScreen = 'menu' | 'playing';

export type GamePhase = 'takeoff' | 'flight' | 'crashing' | 'paused' | 'gameover';

export type DifficultyId = 'easy' | 'medium' | 'hard';

export type ControlMode = 'voice' | 'manual';

export type ThemeMode = 'light' | 'dark';

export type MicStatus =
  | 'idle'
  | 'requesting'
  | 'listening'
  | 'denied'
  | 'unavailable'
  | 'insecure'
  | 'disconnected'
  | 'error';

export type MissilePattern = 'straight' | 'aimed' | 'predictive' | 'wave' | 'seeker';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  subtitle: string;
  description: string;
  badgeColor: string;
  missileSpeed: number;
  missileIntervalMin: number;
  missileIntervalMax: number;
  birdIntervalMin: number;
  birdIntervalMax: number;
  birdSpeed: number;
  gravity: number;
  climbForce: number;
  maxFallSpeed: number;
  maxClimbSpeed: number;
  allowedPatterns: MissilePattern[];
  burstChance: number;
  comboChance: number;
  enemyPursuitGain: number;
  enemyMaxSpeedY: number;
  enemyBaseX: number;
  enemyMinX: number;
  predictionAccuracy: number;
  campThresholdSec: number;
  telegraphSec: number;
  scoreMultiplier: number;
  bulletsSummary: string[];
}

export interface AudioSettings {
  sfxVolume: number; // 0 to 1
  musicVolume: number; // 0 to 1
  muted: boolean;
}

export interface VoiceReading {
  rawLevel: number; // 0 to 1 normalized visual meter level
  threshold: number; // 0 to 1 threshold marker on visual meter
  liftIntensity: number; // 0 to 1 climb intensity above threshold
  active: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  countdownText: string;
  sceneBanner: string;
  hearts: number;
  maxHearts: number;
  score: number;
  highScore: number;
  survivalSeconds: number;
  missilesDodged: number;
  voiceLevel: number;
  voiceThreshold: number;
  voiceActive: boolean;
  warningActive: boolean;
  crashMessage: string;
  isNewRecord: boolean;
}

export interface HighScores {
  easy: number;
  medium: number;
  hard: number;
}
