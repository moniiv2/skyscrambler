export type GameScreen = 'menu' | 'levels' | 'missions' | 'shop' | 'settings' | 'playing';

export type GamePhase = 'takeoff' | 'flight' | 'crashing' | 'paused' | 'gameover';

export type DifficultyId = 'easy' | 'medium' | 'hard';

export type ControlMode = 'voice' | 'manual';

export type ThemeMode = 'light' | 'dark';

export type ArenaId =
  | 'training'
  | 'cloud_frontier'
  | 'storm_zone'
  | 'neon_skies'
  | 'final_frontier';

export type PlaneSkinId =
  | 'classic'
  | 'crimson'
  | 'emerald'
  | 'solar'
  | 'midnight'
  | 'cyber';

export type PowerUpId =
  | 'shield'
  | 'invisibility'
  | 'speed_boost'
  | 'coin_magnet'
  | 'extra_heart'
  | 'missile_protection'
  | 'slow_motion';

export interface PowerUpConfig {
  id: PowerUpId;
  name: string;
  shortName: string;
  description: string;
  effectPreview: string;
  priceCoins: number;
  priceXp?: number;
  durationSec: number; // 0 for instant/charge-based (shield, extra_heart)
  color: string;
  badgeBg: string;
}

export interface ExchangePack {
  id: string;
  name: string;
  description: string;
  costCurrency: 'coins' | 'xp';
  costAmount: number;
  rewardCurrency: 'coins' | 'xp';
  rewardAmount: number;
}

export interface PlaneSkinConfig {
  id: PlaneSkinId;
  name: string;
  tagline: string;
  price: number;
  palette: {
    R: string;
    W: string;
    B: string;
    C: string;
    L: string;
    Y: string;
    G: string;
  };
  trailColor: string;
  accentBg: string;
}

export type MissionType =
  | 'survive_seconds'
  | 'collect_coins'
  | 'dodge_missiles'
  | 'reach_score'
  | 'no_hit_survive'
  | 'coins_no_hit'
  | 'reach_speed'
  | 'no_powerup_survive'
  | 'dodge_no_powerup'
  | 'use_skin_survive';

export interface MissionConfig {
  id: string;
  levelId: number;
  type: MissionType;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
  rewardXp: number;
  requiredSkin?: PlaneSkinId;
}

export interface ArenaThemePalette {
  skyBands: [string, string, string, string, string];
  hillsColor: string;
  grassBase: string;
  grassTop: string;
  runwayBg: string;
  runwayStripe: string;
  hangarWall: string;
  hangarDoor: string;
  cloudWhite: string;
  cloudShadow: string;
  starAlpha: number;
  sunAlpha: number;
  accentColor: string;
}

export interface ArenaConfig {
  id: ArenaId;
  index: number; // 1..5
  name: string;
  subtitle: string;
  description: string;
  levelStart: number;
  levelEnd: number;
  accentClass: string;
  lightBorderClass: string;
  dayPalette: ArenaThemePalette;
  nightPalette: ArenaThemePalette;
  deepPalette: ArenaThemePalette;
  effect: 'clear' | 'high_clouds' | 'storm' | 'neon_grid' | 'frontier';
}

export interface LevelConfig {
  id: number; // 1..100
  name: string;
  arenaId: ArenaId;
  arenaIndex: number; // 1..5
  missions: MissionConfig[];
  bonusCoins: number;
  bonusXp: number;
  speedBoost: number; // additive multiplier offset for progressive challenge
  enemyAggressionBoost: number;
  hazardDensityBoost: number;
}

export interface PlayerProgress {
  coins: number;
  xp: number;
  ownedSkins: PlaneSkinId[];
  equippedSkin: PlaneSkinId;
  currentLevel: number;
  highestUnlockedLevel: number;
  completedLevels: number[];
  completedMissions: Record<string, boolean>;
  missionProgress: Record<string, number>;
  unlockedArenas: ArenaId[];
  powerUpInventory: Record<PowerUpId, number>;
}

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
  speedRampRate: number;
  maxSpeedMultiplier: number;
  coinIntervalMin: number;
  coinIntervalMax: number;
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

export interface ActivePowerUpStatus {
  id: PowerUpId;
  remainingSec: number; // >0 for timed, 1 for shield charge
}

export interface MissionRuntimeStatus {
  id: string;
  current: number;
  target: number;
  completed: boolean;
}

export interface CompletedMissionSummary {
  id: string;
  title: string;
  rewardCoins: number;
  rewardXp: number;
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
  runCoins: number;
  speedMultiplier: number;
  hasRevivedThisRun: boolean;
  voiceLevel: number;
  voiceThreshold: number;
  voiceActive: boolean;
  warningActive: boolean;
  crashMessage: string;
  isNewRecord: boolean;
  activeLevelId: number | null;
  activeArenaId: ArenaId;
  activePowerUps: ActivePowerUpStatus[];
  shieldActive: boolean;
  missionStatuses: MissionRuntimeStatus[];
  levelCompletedThisRun: boolean;
  missionsCompletedThisRun: CompletedMissionSummary[];
}

export interface HighScores {
  easy: number;
  medium: number;
  hard: number;
}
