import { soundEngine } from '../audio/soundEngine';
import { voiceDetector } from '../audio/voiceDetector';
import { ARENAS_BY_ID, getArenaForLevel } from '../config/arenas';
import { DIFFICULTIES } from '../config/difficulties';
import { ECONOMY_CONFIG } from '../config/economy';
import { getLevelById } from '../config/levels';
import { POWER_UPS_BY_ID } from '../config/powerUps';
import { PLANE_SKINS_BY_ID } from '../config/skins';
import {
  ActivePowerUpStatus,
  ArenaId,
  CompletedMissionSummary,
  ControlMode,
  DifficultyConfig,
  DifficultyId,
  GamePhase,
  HudSnapshot,
  LevelConfig,
  MissionConfig,
  MissionRuntimeStatus,
  MissilePattern,
  PlaneSkinId,
  PowerUpId,
  ThemeMode,
} from '../types/game';
import {
  drawBirdSprite,
  drawCloudSprite,
  drawCoinSprite,
  drawEnemySprite,
  drawMissileSprite,
  drawPlayerSprite,
} from './pixelSprites';
import { getDynamicSkyPalette, SkyPaletteFrame } from './skyTheme';

export const STAGE_WIDTH = 960;
export const STAGE_HEIGHT = 540;
export const GROUND_Y = 482;

const HIGH_SCORE_KEY = 'skyscrambler_high_scores';

const CRASH_MESSAGES = [
  'Mayday! Your vocal cords ran out of fuel!',
  'Enemy missiles: 1, Pilot maneuvers: 0.',
  'A flock of birds sends their regards!',
  'Gravity wins this round, Ace!',
  'Next time hum a little higher!',
  'Eject! Eject! Time for another sortie!',
];

interface Missile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseY: number;
  age: number;
  kind: MissilePattern;
  passedPlayer: boolean;
}

interface Bird {
  id: number;
  x: number;
  y: number;
  baseY: number;
  speed: number;
  age: number;
  wingTimer: number;
  wingUp: boolean;
}

interface Coin {
  id: number;
  x: number;
  y: number;
  baseY: number;
  speed: number;
  age: number;
  spinTimer: number;
  spinFrame: number;
  collected: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
}

interface Star {
  x: number;
  y: number;
  size: number;
  phase: number;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
}

interface RainDrop {
  x: number;
  y: number;
  speed: number;
}

export function loadHighScore(difficulty: DifficultyId): number {
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Partial<Record<DifficultyId, number>>;
    return typeof parsed[difficulty] === 'number' ? parsed[difficulty]! : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(difficulty: DifficultyId, score: number): boolean {
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_KEY);
    const parsed: Partial<Record<DifficultyId, number>> = raw ? JSON.parse(raw) : {};
    const current = typeof parsed[difficulty] === 'number' ? parsed[difficulty]! : 0;
    if (score > current) {
      parsed[difficulty] = score;
      window.localStorage.setItem(HIGH_SCORE_KEY, JSON.stringify(parsed));
      return true;
    }
  } catch {
    // Ignore storage errors
  }
  return false;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onCoinCollected?: (amount: number) => void;
  onMissionProgress?: (missionId: string, value: number) => void;
  onMissionCompleted?: (levelId: number, mission: MissionConfig) => {
    newlyCompleted: boolean;
    levelCompletedNow: boolean;
  };
  onRunFinished?: (score: number, survivalSeconds: number) => void;
}

export class SkyScramblerEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private missionSyncAccum = 0;

  private difficulty: DifficultyConfig;
  private theme: ThemeMode;
  private controlMode: ControlMode;
  private skinId: PlaneSkinId;
  private stageWidth = STAGE_WIDTH;

  private activeLevel: LevelConfig | null = null;
  private activeArenaId: ArenaId = 'training';
  private completedMissionIds = new Set<string>();
  private missionValues = new Map<string, number>();
  private missionsCompletedThisRun: CompletedMissionSummary[] = [];
  private levelCompletedThisRun = false;

  private phase: GamePhase = 'takeoff';
  private phaseBeforePause: GamePhase = 'flight';

  // Scene 1: Takeoff timeline
  private takeoffElapsed = 0;
  private lastCountdownStep = -1;
  private enemyTakeoffTriggered = false;
  private playerTakeoffTriggered = false;
  private countdownText = '3';
  private sceneBanner = 'GET READY ON THE RUNWAY';

  // Player state
  private playerX = 120;
  private playerY = GROUND_Y - 38;
  private playerVy = 0;
  private playerAngle = 0;
  private propTimer = 0;
  private propFrame = 0;
  private invulnTimer = 0;
  private hearts = 3;
  private maxHearts = 3;
  private tookDamageThisRun = false;
  private usedPowerUpThisRun = false;
  private peakSpeedMultiplier = 1;
  private noHitSeconds = 0;
  private coinsBeforeHit = 0;
  private dodgesWithoutPowerUp = 0;
  private noPowerUpSeconds = 0;
  private skinSurvivalSeconds = new Map<PlaneSkinId, number>();

  // Power-ups state
  private shieldActive = false;
  private activeTimers = new Map<PowerUpId, number>();

  // Input state
  private keyClimb = false;
  private keyDive = false;
  private pointerClimb = false;
  private lastVoiceLevel = 0;
  private lastVoiceThreshold = 0.25;
  private lastVoiceActive = false;

  // Enemy Hunter AI state
  private enemyX = 560;
  private enemyY = GROUND_Y - 38;
  private enemyVx = 0;
  private enemyVy = 0;
  private enemyTargetX = 760;
  private enemyTargetY = 180;
  private enemyAngle = 0;
  private enemyBurnerTimer = 0;
  private enemyBurnerFrame = 0;
  private enemyManeuver: 'stalk' | 'close' | 'swoop' | 'reposition' = 'stalk';
  private enemyManeuverTimer = 2.5;
  private swoopOffsetY = 0;

  // Anti-camping & strategic targeting state
  private campAnchorY = 250;
  private campTimer = 0;
  private lockOnActive = false;
  private attackCooldown = 1.5;
  private telegraphTimer = 0;
  private telegraphTargetY = 250;
  private queuedShots: { delay: number; kind: MissilePattern; targetYOffset: number; speedMult: number }[] = [];

  // World, Coins, Obstacles & Arena FX
  private scrollX = 0;
  private entityIdSeq = 1;
  private missiles: Missile[] = [];
  private birds: Bird[] = [];
  private coins: Coin[] = [];
  private coinCooldown = 2.0;
  private birdCooldown = 3.5;
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private clouds: Cloud[] = [];
  private stars: Star[] = [];
  private rainDrops: RainDrop[] = [];
  private meteors: Meteor[] = [];
  private lightningAlpha = 0;
  private lightningCooldown = 5.5;

  // Crash & Revive state
  private crashHitGround = false;
  private crashGroundTimer = 0;
  private crashSmokeAccum = 0;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private crashMessage = CRASH_MESSAGES[0];
  private hasRevivedThisRun = false;

  // Scoring & Coins
  private score = 0;
  private highScore = 0;
  private survivalSeconds = 0;
  private missilesDodged = 0;
  private runCoins = 0;
  private isNewRecord = false;

  constructor(
    canvas: HTMLCanvasElement,
    options: {
      difficulty: DifficultyId;
      theme: ThemeMode;
      controlMode: ControlMode;
      skinId?: PlaneSkinId;
      levelId?: number | null;
      initialCompletedMissionIds?: string[];
      stageWidth?: number;
    } & EngineCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.difficulty = DIFFICULTIES[options.difficulty];
    this.theme = options.theme;
    this.controlMode = options.controlMode;
    this.skinId = options.skinId ?? 'classic';
    this.stageWidth = options.stageWidth ?? STAGE_WIDTH;
    this.callbacks = {
      onHudUpdate: options.onHudUpdate,
      onCoinCollected: options.onCoinCollected,
      onMissionProgress: options.onMissionProgress,
      onMissionCompleted: options.onMissionCompleted,
      onRunFinished: options.onRunFinished,
    };

    if (options.levelId) {
      this.activeLevel = getLevelById(options.levelId);
      this.activeArenaId = this.activeLevel.arenaId;
    }
    if (options.initialCompletedMissionIds) {
      this.completedMissionIds = new Set(options.initialCompletedMissionIds);
    }

    this.initBackdrop();
    this.reset();
  }

  private get widthScale(): number {
    return this.stageWidth / STAGE_WIDTH;
  }

  private getSpeedMultiplier(): number {
    const levelBoost = this.activeLevel ? this.activeLevel.speedBoost : 0;
    const extra = Math.min(
      this.difficulty.maxSpeedMultiplier + levelBoost - 1,
      this.survivalSeconds * this.difficulty.speedRampRate + levelBoost
    );
    return 1 + Math.max(0, extra);
  }

  private initBackdrop(): void {
    const s = this.widthScale;
    this.clouds = [
      { x: 90 * s, y: 65, scale: 4, speed: 24 },
      { x: 340 * s, y: 115, scale: 3, speed: 18 },
      { x: 610 * s, y: 52, scale: 5, speed: 28 },
      { x: 840 * s, y: 145, scale: 3, speed: 20 },
    ];
    this.stars = Array.from({ length: 48 }, (_, i) => ({
      x: (i * 197) % STAGE_WIDTH,
      y: 22 + ((i * 89) % (GROUND_Y - 140)),
      size: i % 3 === 0 ? 4 : 2,
      phase: i * 0.7,
    }));
    this.rainDrops = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 53) % STAGE_WIDTH,
      y: (i * 71) % GROUND_Y,
      speed: 440 + (i % 5) * 45,
    }));
    this.meteors = [];
  }

  public setStageWidth(width: number): void {
    const nextWidth = Math.max(540, Math.min(STAGE_WIDTH, Math.round(width)));
    if (nextWidth === this.stageWidth) return;
    const ratio = nextWidth / this.stageWidth;
    this.stageWidth = nextWidth;
    this.playerX = Math.round(this.playerX * ratio);
    this.enemyX = Math.min(this.stageWidth - 95, Math.max(this.playerX + 180, this.enemyX * ratio));
    this.enemyTargetX = Math.min(this.stageWidth - 95, Math.max(this.playerX + 180, this.enemyTargetX * ratio));
  }

  public setTheme(theme: ThemeMode): void {
    this.theme = theme;
  }

  public setControlMode(mode: ControlMode): void {
    this.controlMode = mode;
  }

  public setSkin(skinId: PlaneSkinId): void {
    this.skinId = skinId;
  }

  public setKeyClimb(active: boolean): void {
    this.keyClimb = active;
  }

  public setKeyDive(active: boolean): void {
    this.keyDive = active;
  }

  public setPointerClimb(active: boolean): void {
    this.pointerClimb = active;
  }

  public syncCompletedMissions(ids: string[]): void {
    for (const id of ids) {
      this.completedMissionIds.add(id);
    }
  }

  public activatePowerUp(id: PowerUpId): boolean {
    if (this.phase !== 'flight') return false;
    const cfg = POWER_UPS_BY_ID[id];
    if (!cfg) return false;

    if (id === 'extra_heart') {
      if (this.hearts >= 4) return false;
      this.maxHearts = Math.max(this.maxHearts, Math.min(4, this.hearts + 1));
      this.hearts = Math.min(4, this.hearts + 1);
      this.spawnBurst(this.playerX + 27, this.playerY + 16, 16, ['#EF4444', '#FCA5A5', '#FFFFFF']);
      this.floatingTexts.push({
        x: this.playerX + 28,
        y: this.playerY - 12,
        text: '+1 HEART!',
        color: '#EF4444',
        life: 0.95,
      });
    } else if (id === 'shield') {
      if (this.shieldActive) return false;
      this.shieldActive = true;
      this.spawnBurst(this.playerX + 27, this.playerY + 16, 14, ['#22D3EE', '#A5F3FC', '#FFFFFF']);
      this.floatingTexts.push({
        x: this.playerX + 28,
        y: this.playerY - 12,
        text: 'SHIELD READY!',
        color: '#22D3EE',
        life: 0.95,
      });
    } else {
      this.activeTimers.set(id, cfg.durationSec);
      this.floatingTexts.push({
        x: this.playerX + 28,
        y: this.playerY - 12,
        text: `${cfg.shortName.toUpperCase()} ON!`,
        color: cfg.color,
        life: 0.95,
      });
      if (id === 'invisibility') {
        this.lockOnActive = false;
        this.telegraphTimer = 0;
        this.campTimer = 0;
      }
    }

    this.usedPowerUpThisRun = true;
    soundEngine.playSfx('powerUp');
    this.emitHud();
    return true;
  }

  public reset(difficultyId?: DifficultyId, levelId?: number | null): void {
    if (difficultyId) {
      this.difficulty = DIFFICULTIES[difficultyId];
    }
    if (levelId !== undefined) {
      this.activeLevel = levelId ? getLevelById(levelId) : null;
      this.activeArenaId = this.activeLevel ? this.activeLevel.arenaId : 'training';
    }

    const arena = ARENAS_BY_ID[this.activeArenaId] ?? getArenaForLevel(1);

    this.phase = 'takeoff';
    this.phaseBeforePause = 'takeoff';
    this.takeoffElapsed = 0;
    this.lastCountdownStep = -1;
    this.enemyTakeoffTriggered = false;
    this.playerTakeoffTriggered = false;
    this.countdownText = '3';
    this.sceneBanner = this.activeLevel
      ? `LVL ${this.activeLevel.id}: ${this.activeLevel.name.toUpperCase()} · ${arena.name.toUpperCase()}`
      : `${this.difficulty.name.toUpperCase()} — ${this.difficulty.subtitle.toUpperCase()}`;

    const s = this.widthScale;
    this.playerX = Math.round(115 * s);
    this.playerY = GROUND_Y - 36;
    this.playerVy = 0;
    this.playerAngle = 0;
    this.invulnTimer = 0;
    this.maxHearts = 3;
    this.hearts = this.maxHearts;
    this.tookDamageThisRun = false;
    this.usedPowerUpThisRun = false;
    this.peakSpeedMultiplier = 1;
    this.noHitSeconds = 0;
    this.coinsBeforeHit = 0;
    this.dodgesWithoutPowerUp = 0;
    this.noPowerUpSeconds = 0;
    this.skinSurvivalSeconds.clear();
    this.shieldActive = false;
    this.activeTimers.clear();
    this.missionValues.clear();
    this.missionsCompletedThisRun = [];
    this.levelCompletedThisRun = false;

    this.enemyX = Math.round(560 * s);
    this.enemyY = GROUND_Y - 38;
    this.enemyVx = 0;
    this.enemyVy = 0;
    this.enemyTargetX = Math.round(this.difficulty.enemyBaseX * s);
    this.enemyTargetY = 180;
    this.enemyAngle = 0;
    this.enemyManeuver = 'stalk';
    this.enemyManeuverTimer = 2.2;
    this.swoopOffsetY = 0;

    this.campAnchorY = 250;
    this.campTimer = 0;
    this.lockOnActive = false;
    this.attackCooldown = this.difficulty.missileIntervalMin;
    this.telegraphTimer = 0;
    this.telegraphTargetY = 250;
    this.queuedShots = [];

    this.missiles = [];
    this.birds = [];
    this.coins = [];
    this.meteors = [];
    this.lightningAlpha = 0;
    this.lightningCooldown = this.randomRange(3.5, 6.5);
    this.coinCooldown = 1.6;
    this.birdCooldown = this.randomRange(this.difficulty.birdIntervalMin, this.difficulty.birdIntervalMax);
    this.particles = [];
    this.floatingTexts = [];
    this.scrollX = 0;

    this.crashHitGround = false;
    this.crashGroundTimer = 0;
    this.crashSmokeAccum = 0;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.crashMessage = CRASH_MESSAGES[Math.floor(Math.random() * CRASH_MESSAGES.length)];
    this.hasRevivedThisRun = false;

    this.score = 0;
    this.highScore = loadHighScore(this.difficulty.id);
    this.survivalSeconds = 0;
    this.missilesDodged = 0;
    this.runCoins = 0;
    this.isNewRecord = false;

    this.emitHud();
  }

  public revive(): boolean {
    if (this.phase !== 'gameover' || this.hasRevivedThisRun) {
      return false;
    }

    this.hasRevivedThisRun = true;
    this.phase = 'flight';
    this.phaseBeforePause = 'flight';
    this.hearts = Math.min(this.maxHearts, ECONOMY_CONFIG.reviveHeartsRestored);
    this.invulnTimer = ECONOMY_CONFIG.reviveInvulnSeconds;

    const s = this.widthScale;
    this.playerX = Math.round(150 * s);
    this.playerY = 230;
    this.playerVy = 0;
    this.playerAngle = 0;

    this.crashHitGround = false;
    this.crashGroundTimer = 0;
    this.crashSmokeAccum = 0;
    this.shakeTime = 0;
    this.shakeIntensity = 0;

    this.missiles = [];
    this.birds = [];
    this.queuedShots = [];
    this.telegraphTimer = 0;
    this.campAnchorY = this.playerY;
    this.campTimer = 0;
    this.lockOnActive = false;
    this.attackCooldown = 1.45;
    this.birdCooldown = Math.max(2.2, this.birdCooldown);
    this.countdownText = '';
    this.sceneBanner = 'REVIVED — STAY SHARP!';
    this.takeoffElapsed = 4.6;

    this.spawnBurst(this.playerX + 27, this.playerY + 16, 26, [
      '#34D399',
      '#FACC15',
      '#38BDF8',
      '#FFFFFF',
    ]);
    this.floatingTexts.push({
      x: this.playerX + 28,
      y: this.playerY - 14,
      text: `+${this.hearts} HEARTS!`,
      color: '#34D399',
      life: 1.2,
    });

    this.lastTimestamp = performance.now();
    soundEngine.playSfx('revive');
    soundEngine.startMusic();
    void voiceDetector.ensureRunning();
    this.emitHud();
    return true;
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      this.update(dt);
      this.render();

      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public pause(): void {
    if (this.phase === 'takeoff' || this.phase === 'flight') {
      this.phaseBeforePause = this.phase;
      this.phase = 'paused';
      soundEngine.stopMusic();
      this.emitHud();
    }
  }

  public resume(): void {
    if (this.phase === 'paused') {
      this.phase = this.phaseBeforePause;
      this.lastTimestamp = performance.now();
      soundEngine.startMusic();
      void voiceDetector.ensureRunning();
      this.emitHud();
    }
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  private isPowerUpActive(id: PowerUpId): boolean {
    return (this.activeTimers.get(id) ?? 0) > 0;
  }

  private update(dt: number): void {
    const voice = voiceDetector.sample();
    this.lastVoiceLevel = voice.rawLevel;
    this.lastVoiceThreshold = voice.threshold;
    this.lastVoiceActive = voice.active;

    if (this.phase === 'paused' || this.phase === 'gameover') {
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.04) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    this.propTimer += dt;
    if (this.propTimer >= 0.06) {
      this.propTimer = 0;
      this.propFrame++;
    }
    this.enemyBurnerTimer += dt;
    if (this.enemyBurnerTimer >= 0.08) {
      this.enemyBurnerTimer = 0;
      this.enemyBurnerFrame++;
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateArenaAtmosphere(dt);

    if (this.phase === 'takeoff') {
      this.updateTakeoff(dt);
    } else if (this.phase === 'flight') {
      this.updateFlight(dt, voice.liftIntensity);
    } else if (this.phase === 'crashing') {
      this.updateCrashing(dt);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.04) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateArenaAtmosphere(dt: number): void {
    const arena = ARENAS_BY_ID[this.activeArenaId];
    if (!arena) return;

    if (arena.effect === 'storm') {
      if (this.lightningAlpha > 0) {
        this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.8);
      }
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningAlpha = 0.28;
        this.lightningCooldown = this.randomRange(4.0, 7.5);
      }
      for (const drop of this.rainDrops) {
        drop.x -= drop.speed * 0.28 * dt;
        drop.y += drop.speed * dt;
        if (drop.y > GROUND_Y || drop.x < -10) {
          drop.x = this.randomRange(0, this.stageWidth + 140);
          drop.y = this.randomRange(-40, 0);
        }
      }
    } else if (arena.effect === 'frontier') {
      if (Math.random() < dt * 0.75) {
        this.meteors.push({
          x: this.randomRange(this.stageWidth * 0.35, this.stageWidth + 80),
          y: this.randomRange(-20, 120),
          vx: -this.randomRange(300, 480),
          vy: this.randomRange(110, 190),
          len: this.randomRange(28, 52),
          life: 1.2,
        });
      }
      for (let i = this.meteors.length - 1; i >= 0; i--) {
        const m = this.meteors[i];
        m.life -= dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.life <= 0 || m.x < -60 || m.y > GROUND_Y) {
          this.meteors.splice(i, 1);
        }
      }
    }
  }

  private updateTakeoff(dt: number): void {
    this.takeoffElapsed += dt;

    const step = Math.floor(this.takeoffElapsed / 0.7);
    if (step !== this.lastCountdownStep && step < 3) {
      this.lastCountdownStep = step;
      this.countdownText = String(3 - step);
      soundEngine.playSfx('countdown');
    }

    if (this.takeoffElapsed >= 1.6) {
      if (!this.enemyTakeoffTriggered) {
        this.enemyTakeoffTriggered = true;
        this.countdownText = 'ENEMY TAKEOFF!';
        this.sceneBanner = 'THE ENEMY GOT A HEAD START!';
        soundEngine.playSfx('enemyTakeoff');
      }
      const s = this.widthScale;
      const t = Math.min(1, (this.takeoffElapsed - 1.6) / 1.8);
      const ease = 1 - Math.pow(1 - t, 2);
      this.enemyX = Math.round((560 + ease * 210) * s);
      this.enemyY = (GROUND_Y - 38) - ease * 265;
      this.enemyAngle = t < 0.85 ? 0.22 : 0.22 * (1 - (t - 0.85) / 0.15);

      if (Math.random() < 0.6) {
        this.spawnParticle(this.enemyX + 68, this.enemyY + 22, 110, 20, 6, '#FB923C', 0.35);
      }
    }

    const rollSpeed = this.takeoffElapsed < 2.6 ? 40 : 210;
    this.scrollWorld(dt, rollSpeed);

    if (this.takeoffElapsed >= 2.7) {
      if (!this.playerTakeoffTriggered) {
        this.playerTakeoffTriggered = true;
        this.countdownText = 'SCRAMBLE!';
        this.sceneBanner = 'HUM OR PRESS SPACE TO FLY!';
        soundEngine.playSfx('playerTakeoff');
      }
      const s = this.widthScale;
      const t = Math.min(1, (this.takeoffElapsed - 2.7) / 1.6);
      const ease = 1 - Math.pow(1 - t, 2.2);
      this.playerX = Math.round((115 + ease * 35) * s);
      this.playerY = (GROUND_Y - 36) - ease * 195;
      this.playerAngle = t < 0.85 ? -0.24 : -0.24 * (1 - (t - 0.85) / 0.15);

      if (Math.random() < 0.4) {
        this.spawnParticle(this.playerX, this.playerY + 20, -90, 15, 5, '#E2E8F0', 0.35);
      }
    }

    if (this.takeoffElapsed >= 4.4) {
      const arena = ARENAS_BY_ID[this.activeArenaId];
      this.phase = 'flight';
      this.countdownText = '';
      this.sceneBanner = this.activeLevel
        ? `${arena.name.toUpperCase()} — LEVEL ${this.activeLevel.id}`
        : 'SURVIVE THE SKY!';
      this.playerAngle = 0;
      this.enemyAngle = 0;
      this.campAnchorY = this.playerY;
      this.campTimer = 0;
      soundEngine.playSfx('countdownGo');
      soundEngine.startMusic();
      this.emitHud();
    }
  }

  private updateFlight(dt: number, voiceLift: number): void {
    // Decrement timed power-ups
    for (const [id, remaining] of this.activeTimers.entries()) {
      const next = remaining - dt;
      if (next <= 0) {
        this.activeTimers.delete(id);
      } else {
        this.activeTimers.set(id, next);
      }
    }

    const slowMoActive = this.isPowerUpActive('slow_motion');
    const boostActive = this.isPowerUpActive('speed_boost');
    const worldTimeScale = slowMoActive ? 0.58 : 1.0;
    const worldDt = dt * worldTimeScale;

    this.survivalSeconds += dt;
    if (!this.tookDamageThisRun) this.noHitSeconds += dt;
    if (!this.usedPowerUpThisRun) this.noPowerUpSeconds += dt;
    this.skinSurvivalSeconds.set(
      this.skinId,
      (this.skinSurvivalSeconds.get(this.skinId) ?? 0) + dt
    );

    if (this.takeoffElapsed < 6.4) {
      this.takeoffElapsed += dt;
      if (this.takeoffElapsed >= 6.4) {
        this.sceneBanner = '';
      }
    }

    const speedMult = this.getSpeedMultiplier();
    if (speedMult > this.peakSpeedMultiplier) {
      this.peakSpeedMultiplier = speedMult;
    }

    this.scrollWorld(worldDt, 230 * speedMult * (boostActive ? 1.25 : 1));
    this.score += dt * 16 * this.difficulty.scoreMultiplier * (boostActive ? 1.5 : 1);

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }

    const manualClimb = this.keyClimb || this.pointerClimb;
    const effectiveLift = manualClimb
      ? 1.0
      : this.controlMode === 'voice'
        ? voiceLift
        : 0;

    const agilityBoost = boostActive ? 1.28 : 1.0;
    let accelY = this.difficulty.gravity;
    if (effectiveLift > 0) {
      const turnaroundBoost = this.playerVy > 0 ? 2.85 : 1.0;
      accelY -= this.difficulty.climbForce * agilityBoost * effectiveLift * turnaroundBoost;
    } else if (this.keyDive) {
      accelY += this.difficulty.gravity * 0.9 * agilityBoost;
    } else if (this.playerVy < 0) {
      accelY *= 1.45;
    }

    this.playerVy += accelY * dt;
    this.playerVy = Math.max(
      -this.difficulty.maxClimbSpeed * agilityBoost,
      Math.min(this.difficulty.maxFallSpeed * agilityBoost, this.playerVy)
    );
    this.playerY += this.playerVy * dt;

    const minY = 34;
    const maxY = GROUND_Y - 38;
    if (this.playerY < minY) {
      this.playerY = minY;
      if (this.playerVy < 0) this.playerVy *= 0.2;
    } else if (this.playerY > maxY) {
      this.playerY = maxY;
      if (this.playerVy > 0) this.playerVy = 0;
      if (Math.random() < 0.35) {
        this.spawnParticle(this.playerX + 18, GROUND_Y - 4, -120, -35, 4, '#FACC15', 0.25);
      }
    }

    const targetAngle = Math.max(-0.34, Math.min(0.34, (this.playerVy / 300) * 0.34));
    this.playerAngle += (targetAngle - this.playerAngle) * Math.min(1, dt * 15);

    if ((effectiveLift > 0.2 || boostActive) && Math.random() < (boostActive ? 0.85 : 0.45)) {
      const trailColor = boostActive
        ? '#F97316'
        : PLANE_SKINS_BY_ID[this.skinId]?.trailColor ?? '#F8FAFC';
      this.spawnParticle(
        this.playerX - 2,
        this.playerY + 18,
        -120 * speedMult * (boostActive ? 1.5 : 1),
        10,
        boostActive ? 6 : 4,
        trailColor,
        0.3
      );
    }

    this.updateEnemy(worldDt, speedMult);
    this.updateMissiles(worldDt, speedMult);
    this.updateBirds(worldDt, speedMult);
    this.updateCoins(worldDt, speedMult);

    if (this.invulnTimer <= 0) {
      this.checkCollisions();
    }

    this.evaluateMissions(dt);
  }

  private evaluateMissions(dt: number): void {
    if (!this.activeLevel) return;
    this.missionSyncAccum += dt;
    const shouldPersist = this.missionSyncAccum >= 0.75;
    if (shouldPersist) {
      this.missionSyncAccum = 0;
    }

    for (const mission of this.activeLevel.missions) {
      if (this.completedMissionIds.has(mission.id)) {
        this.missionValues.set(mission.id, mission.target);
        continue;
      }

      let current = 0;
      switch (mission.type) {
        case 'survive_seconds':
          current = Math.floor(this.survivalSeconds);
          break;
        case 'collect_coins':
          current = this.runCoins;
          break;
        case 'dodge_missiles':
          current = this.missilesDodged;
          break;
        case 'reach_score':
          current = Math.floor(this.score);
          break;
        case 'no_hit_survive':
          current = Math.floor(this.noHitSeconds);
          break;
        case 'coins_no_hit':
          current = this.coinsBeforeHit;
          break;
        case 'reach_speed':
          current = Number(this.peakSpeedMultiplier.toFixed(2));
          break;
        case 'no_powerup_survive':
          current = Math.floor(this.noPowerUpSeconds);
          break;
        case 'dodge_no_powerup':
          current = this.dodgesWithoutPowerUp;
          break;
        case 'use_skin_survive':
          current = Math.floor(this.skinSurvivalSeconds.get(mission.requiredSkin ?? 'classic') ?? 0);
          break;
      }

      const clamped = Math.min(mission.target, current);
      this.missionValues.set(mission.id, clamped);

      if (current >= mission.target) {
        this.completedMissionIds.add(mission.id);
        const res = this.callbacks.onMissionCompleted?.(this.activeLevel.id, mission);
        if (res?.newlyCompleted) {
          this.missionsCompletedThisRun.push({
            id: mission.id,
            title: mission.title,
            rewardCoins: mission.rewardCoins,
            rewardXp: mission.rewardXp,
          });
          this.floatingTexts.push({
            x: this.stageWidth / 2,
            y: 92,
            text: `✓ ${mission.title}`,
            color: '#34D399',
            life: 1.5,
          });
          if (res.levelCompletedNow) {
            this.levelCompletedThisRun = true;
            this.sceneBanner = `LEVEL ${this.activeLevel.id} COMPLETE!`;
            this.takeoffElapsed = 4.5;
            soundEngine.playSfx('levelComplete');
          } else {
            soundEngine.playSfx('missionComplete');
          }
          this.emitHud();
        }
      } else if (shouldPersist && clamped > 0) {
        this.callbacks.onMissionProgress?.(mission.id, clamped);
      }
    }
  }

  private updateEnemy(dt: number, speedMult: number): void {
    const invisible = this.isPowerUpActive('invisibility');
    const levelAgg = this.activeLevel ? this.activeLevel.enemyAggressionBoost : 0;

    if (invisible) {
      this.lockOnActive = false;
      this.telegraphTimer = 0;
      this.enemyManeuver = 'reposition';
    } else {
      const distFromAnchor = Math.abs(this.playerY - this.campAnchorY);
      if (distFromAnchor < 34) {
        const groundPenalty = this.playerY >= GROUND_Y - 54 ? 1.5 : 1.0;
        this.campTimer += dt * groundPenalty;
      } else {
        this.campAnchorY += (this.playerY - this.campAnchorY) * Math.min(1, dt * 6);
        this.campTimer = Math.max(0, this.campTimer - dt * 2.1);
      }

      const wasLocked = this.lockOnActive;
      this.lockOnActive = this.campTimer >= this.difficulty.campThresholdSec;
      if (this.lockOnActive && !wasLocked) {
        soundEngine.playSfx('warning');
      }
    }

    const aggression = Math.min(1.42, 0.72 + speedMult * 0.28 + levelAgg * 0.5);

    this.enemyManeuverTimer -= dt;
    if (this.lockOnActive) {
      this.enemyManeuver = 'close';
    } else if (!invisible && this.enemyManeuverTimer <= 0) {
      const roll = Math.random();
      if (roll < 0.42) {
        this.enemyManeuver = 'stalk';
        this.enemyManeuverTimer = this.randomRange(2.0, 3.4);
        this.swoopOffsetY = 0;
      } else if (roll < 0.76) {
        this.enemyManeuver = 'swoop';
        this.enemyManeuverTimer = this.randomRange(1.5, 2.5);
        this.swoopOffsetY = (Math.random() < 0.5 ? -1 : 1) * this.randomRange(48, 95);
      } else {
        this.enemyManeuver = 'reposition';
        this.enemyManeuverTimer = this.randomRange(1.3, 2.1);
        this.swoopOffsetY = 0;
      }
    }

    const s = this.widthScale;
    const baseEnemyX = this.difficulty.enemyBaseX * s;
    const minEnemyX = this.difficulty.enemyMinX * s;
    const maxEnemyX = this.stageWidth - 95;
    const minStandoff = Math.round(255 * s);

    const leadWeight = this.difficulty.id === 'easy' ? 0.08 : this.difficulty.id === 'medium' ? 0.22 : 0.34;
    const playerFutureY = this.playerY + this.playerVy * leadWeight;

    let desiredX = baseEnemyX;
    let desiredY = playerFutureY;

    if (invisible) {
      desiredX = maxEnemyX - 24;
      desiredY = 140 + Math.sin(this.survivalSeconds * 1.6) * 80;
    } else if (this.enemyManeuver === 'close') {
      desiredX = Math.max(minEnemyX, this.playerX + Math.round(315 * s));
      desiredY = this.playerY;
    } else if (this.enemyManeuver === 'swoop') {
      desiredX = Math.max(minEnemyX + Math.round(40 * s), baseEnemyX - Math.round(115 * s));
      desiredY = playerFutureY + this.swoopOffsetY;
    } else if (this.enemyManeuver === 'reposition') {
      desiredX = Math.min(maxEnemyX - 20, baseEnemyX + Math.round(55 * s));
      desiredY = playerFutureY + Math.sin(this.survivalSeconds * 2.2) * 55;
    } else {
      const weave = Math.sin(this.survivalSeconds * 1.9) * (this.difficulty.id === 'easy' ? 52 : 34);
      desiredX = baseEnemyX - Math.round(30 * s) + Math.cos(this.survivalSeconds * 1.2) * Math.round(45 * s);
      desiredY = playerFutureY + weave;
    }

    this.enemyTargetX = Math.max(this.playerX + minStandoff, Math.min(maxEnemyX - 10, desiredX));
    this.enemyTargetY = Math.max(48, Math.min(GROUND_Y - 76, desiredY));

    const desiredVx = (this.enemyTargetX - this.enemyX) * (this.difficulty.enemyPursuitGain * 0.9);
    const maxSpeedX = (this.lockOnActive ? 210 : 155) * aggression * (0.75 + 0.25 * s);
    const clampedVx = Math.max(-maxSpeedX, Math.min(maxSpeedX, desiredVx));
    this.enemyVx += (clampedVx - this.enemyVx) * Math.min(1, dt * 4.5);

    const desiredVy = (this.enemyTargetY - this.enemyY) * this.difficulty.enemyPursuitGain * aggression;
    const maxSpeedY = this.difficulty.enemyMaxSpeedY * aggression * (this.lockOnActive ? 1.15 : 1);
    const clampedVy = Math.max(-maxSpeedY, Math.min(maxSpeedY, desiredVy));
    this.enemyVy += (clampedVy - this.enemyVy) * Math.min(1, dt * 5.2);

    this.enemyX = Math.max(this.playerX + minStandoff, Math.min(maxEnemyX, this.enemyX + this.enemyVx * dt));
    this.enemyY = Math.max(42, Math.min(GROUND_Y - 68, this.enemyY + this.enemyVy * dt));

    const dxToPlayer = Math.max(120, this.enemyX - this.playerX);
    const dyToPlayer = this.playerY - this.enemyY;
    const aimAngle = Math.max(-0.26, Math.min(0.26, Math.atan2(dyToPlayer, dxToPlayer) * -0.75));
    const bankAngle = Math.max(-0.18, Math.min(0.18, (this.enemyVy / 280) * 0.18));
    const targetAngle = invisible ? bankAngle : aimAngle * 0.65 + bankAngle * 0.35;
    this.enemyAngle += (targetAngle - this.enemyAngle) * Math.min(1, dt * 7);

    const boosting = this.lockOnActive || this.enemyVx < -35 || Math.abs(this.enemyVy) > 105;
    if (Math.random() < (boosting ? 0.8 : 0.38)) {
      this.spawnParticle(
        this.enemyX + 58,
        this.enemyY + 18,
        boosting ? 175 : 125,
        (Math.random() - 0.5) * 24,
        boosting ? 6 : 4,
        boosting ? '#FACC15' : '#FB923C',
        boosting ? 0.32 : 0.24
      );
    }

    if (invisible) return;

    for (let i = this.queuedShots.length - 1; i >= 0; i--) {
      this.queuedShots[i].delay -= dt;
      if (this.queuedShots[i].delay <= 0) {
        const shot = this.queuedShots.splice(i, 1)[0];
        this.spawnMissile(shot.kind, shot.targetYOffset, shot.speedMult, speedMult);
      }
    }

    if (this.telegraphTimer > 0) {
      this.telegraphTimer -= dt;
      this.telegraphTargetY = this.computePredictedPlayerY(1.0, speedMult);
      if (this.telegraphTimer <= 0) {
        this.executeStrategicAttack(speedMult);
        const intervalScale = 1 / Math.min(1.34, 0.72 + speedMult * 0.28 + levelAgg * 0.4);
        const rawMin = this.difficulty.missileIntervalMin * intervalScale;
        const rawMax = this.difficulty.missileIntervalMax * intervalScale;
        const comboRecovery = this.queuedShots.length > 0 ? 0.38 : 0;
        const campPressure = this.lockOnActive ? 0.82 : 1.0;
        this.attackCooldown = this.randomRange(rawMin, rawMax) * campPressure + comboRecovery;
      }
      return;
    }

    this.attackCooldown -= dt;
    if (this.attackCooldown <= 0 && this.queuedShots.length === 0) {
      this.telegraphTimer = this.lockOnActive
        ? Math.max(0.32, this.difficulty.telegraphSec * 0.85)
        : this.difficulty.telegraphSec;
      this.telegraphTargetY = this.computePredictedPlayerY(1.0, speedMult);
      soundEngine.playSfx('warning');
    }
  }

  private computePredictedPlayerY(speedMult: number, worldSpeedMult: number): number {
    const s = this.widthScale;
    const launchX = Math.max(this.playerX + Math.round(220 * s), this.enemyX - 18);
    const distX = Math.max(120, launchX - (this.playerX + 26));
    const speed = this.difficulty.missileSpeed * worldSpeedMult * (0.72 + 0.28 * s) * speedMult;
    const travelTime = Math.min(1.4, distX / speed);
    const predicted = this.playerY + 16 + this.playerVy * travelTime * this.difficulty.predictionAccuracy;
    return Math.max(36, Math.min(GROUND_Y - 40, predicted));
  }

  private executeStrategicAttack(worldSpeedMult: number): void {
    const patterns = this.difficulty.allowedPatterns;

    if (this.lockOnActive) {
      if (this.difficulty.id === 'easy') {
        this.spawnMissile('aimed', 0, 1.04, worldSpeedMult);
      } else if (this.difficulty.id === 'medium') {
        this.spawnMissile('predictive', 0, 1.06, worldSpeedMult);
        this.queuedShots.push({
          delay: 0.28,
          kind: 'aimed',
          targetYOffset: this.playerY > 240 ? -46 : 46,
          speedMult: 0.96,
        });
      } else {
        this.spawnMissile('predictive', -42, 1.05, worldSpeedMult);
        this.queuedShots.push({ delay: 0.16, kind: 'predictive', targetYOffset: 42, speedMult: 1.05 });
        this.queuedShots.push({ delay: 0.42, kind: 'seeker', targetYOffset: 0, speedMult: 0.9 });
      }
      return;
    }

    const useCombo = Math.random() < this.difficulty.comboChance;
    if (useCombo) {
      const comboRoll = Math.random();
      if (comboRoll < 0.45) {
        this.spawnMissile('aimed', 0, 0.96, worldSpeedMult);
        this.queuedShots.push({ delay: 0.28, kind: 'predictive', targetYOffset: 0, speedMult: 1.08 });
      } else if (comboRoll < 0.8) {
        const slowKind: MissilePattern = patterns.includes('seeker') ? 'seeker' : 'wave';
        this.spawnMissile(slowKind, 0, 0.84, worldSpeedMult);
        this.queuedShots.push({ delay: 0.34, kind: 'predictive', targetYOffset: 0, speedMult: 1.1 });
      } else {
        this.spawnMissile('aimed', -38, 1.0, worldSpeedMult);
        this.queuedShots.push({ delay: 0.22, kind: 'aimed', targetYOffset: 38, speedMult: 1.0 });
      }
      return;
    }

    let kind = patterns[Math.floor(Math.random() * patterns.length)];
    if (Math.abs(this.playerVy) > 130 && patterns.includes('predictive') && Math.random() < 0.55) {
      kind = 'predictive';
    }
    const speedMult =
      kind === 'seeker' || kind === 'wave'
        ? this.randomRange(0.86, 0.98)
        : this.randomRange(0.95, 1.12);

    this.spawnMissile(kind, 0, speedMult, worldSpeedMult);

    if (Math.random() < this.difficulty.burstChance) {
      const followKind: MissilePattern = patterns.includes('predictive') ? 'predictive' : 'aimed';
      this.queuedShots.push({ delay: 0.26, kind: followKind, targetYOffset: 0, speedMult: 1.0 });
    }
  }

  private spawnMissile(
    kind: MissilePattern,
    targetYOffset = 0,
    speedMult = 1.0,
    worldSpeedMult = 1.0
  ): void {
    const s = this.widthScale;
    const launchX = Math.max(this.playerX + Math.round(220 * s), this.enemyX - 18);
    const launchY = this.enemyY + 18;
    const speed = this.difficulty.missileSpeed * worldSpeedMult * (0.72 + 0.28 * s) * speedMult;

    let vx = -speed;
    let vy = 0;

    if (kind === 'aimed' || kind === 'predictive' || kind === 'seeker') {
      const targetX = this.playerX + 26;
      const baseTargetY =
        kind === 'predictive'
          ? this.computePredictedPlayerY(speedMult, worldSpeedMult)
          : this.playerY + 16;
      const targetY = Math.max(32, Math.min(GROUND_Y - 34, baseTargetY + targetYOffset));

      const dx = targetX - launchX;
      const dy = targetY - launchY;
      const dist = Math.hypot(dx, dy) || 1;
      vx = (dx / dist) * speed;
      vy = Math.max(-speed * 0.52, Math.min(speed * 0.52, (dy / dist) * speed));
    }

    this.missiles.push({
      id: this.entityIdSeq++,
      x: launchX,
      y: launchY,
      vx,
      vy,
      baseY: launchY,
      age: 0,
      kind,
      passedPlayer: false,
    });

    soundEngine.playSfx('missileLaunch');
    this.spawnParticle(launchX, launchY + 6, -70, 0, 6, '#FACC15', 0.24);
  }

  private updateMissiles(dt: number, worldSpeedMult: number): void {
    const empActive = this.isPowerUpActive('missile_protection');
    const empScale = empActive ? 0.55 : 1.0;

    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.age += dt * empScale;

      if (m.kind === 'wave') {
        m.x += m.vx * dt * empScale;
        m.y = m.baseY + Math.sin(m.age * 4.5) * 52;
      } else if (m.kind === 'seeker') {
        if (!empActive && !this.isPowerUpActive('invisibility') && m.age < 1.2 && m.x > this.playerX + 75) {
          const desiredVy = (this.playerY + 14 - m.y) * 1.45;
          const maxTurn = 145 * Math.min(1.25, worldSpeedMult);
          const clampedVy = Math.max(-maxTurn, Math.min(maxTurn, desiredVy));
          m.vy += (clampedVy - m.vy) * Math.min(1, dt * 3.1);
        }
        m.x += m.vx * dt * empScale;
        m.y += m.vy * dt * empScale;
      } else {
        m.x += m.vx * dt * empScale;
        m.y += m.vy * dt * empScale;
      }

      m.y = Math.max(24, Math.min(GROUND_Y - 24, m.y));

      if (Math.random() < 0.65) {
        const trailColor = empActive
          ? '#10B981'
          : m.kind === 'wave' || m.kind === 'seeker'
            ? '#38BDF8'
            : m.kind === 'predictive'
              ? '#FACC15'
              : '#FB923C';
        this.spawnParticle(m.x + 36, m.y + 8, 60, (Math.random() - 0.5) * 28, 4, trailColor, 0.26);
      }

      if (!m.passedPlayer && m.x + 36 < this.playerX) {
        m.passedPlayer = true;
        this.missilesDodged++;
        if (!this.usedPowerUpThisRun) {
          this.dodgesWithoutPowerUp++;
        }
        const bonus = Math.round(25 * this.difficulty.scoreMultiplier);
        this.score += bonus;
        this.floatingTexts.push({
          x: this.playerX + 10,
          y: this.playerY - 12,
          text: `+${bonus}`,
          color: '#22C55E',
          life: 0.75,
        });
        if (this.missilesDodged % 5 === 0) {
          soundEngine.playSfx('dodgeBonus');
        }
      }

      if (m.x < -70) {
        this.missiles.splice(i, 1);
      }
    }
  }

  private updateBirds(dt: number, speedMult: number): void {
    const hazardBoost = this.activeLevel ? this.activeLevel.hazardDensityBoost : 0;
    this.birdCooldown -= dt;
    if (this.birdCooldown <= 0) {
      const birdY = this.randomRange(68, GROUND_Y - 82);
      const speedScale = (0.75 + 0.25 * this.widthScale) * (0.82 + 0.18 * speedMult);
      this.birds.push({
        id: this.entityIdSeq++,
        x: this.stageWidth + 30,
        y: birdY,
        baseY: birdY,
        speed: this.difficulty.birdSpeed * speedScale * this.randomRange(0.9, 1.15),
        age: 0,
        wingTimer: 0,
        wingUp: true,
      });
      soundEngine.playSfx('bird');
      const cadenceDiv = Math.min(1.42, 0.8 + speedMult * 0.2 + hazardBoost * 0.6);
      this.birdCooldown =
        this.randomRange(this.difficulty.birdIntervalMin, this.difficulty.birdIntervalMax) / cadenceDiv;
    }

    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i];
      b.age += dt;
      b.x -= b.speed * dt;
      b.y = b.baseY + Math.sin(b.age * 3.8) * 18;
      b.wingTimer += dt;
      if (b.wingTimer >= 0.16) {
        b.wingTimer = 0;
        b.wingUp = !b.wingUp;
      }

      if (b.x < -60) {
        this.birds.splice(i, 1);
      }
    }
  }

  private isSafeCoinSpot(x: number, y: number): boolean {
    for (const m of this.missiles) {
      if (Math.abs(m.x - x) < 76 && Math.abs(m.y - y) < 46) return false;
    }
    for (const b of this.birds) {
      if (Math.abs(b.x - x) < 76 && Math.abs(b.y - y) < 46) return false;
    }
    return true;
  }

  private spawnCoinPattern(speedMult: number): void {
    const startX = this.stageWidth + 32;
    const baseY = this.randomRange(68, GROUND_Y - 76);
    const speed = (175 + 45 * speedMult) * (0.78 + 0.22 * this.widthScale);
    const count = Math.random() < 0.42 ? 3 : Math.random() < 0.68 ? 2 : 1;
    const arcStep = Math.random() < 0.5 ? -24 : 24;

    for (let i = 0; i < count; i++) {
      const cx = startX + i * 44;
      const cy = Math.max(58, Math.min(GROUND_Y - 62, baseY + (i === 1 ? arcStep : 0)));
      if (!this.isSafeCoinSpot(cx, cy)) continue;
      this.coins.push({
        id: this.entityIdSeq++,
        x: cx,
        y: cy,
        baseY: cy,
        speed,
        age: i * 0.4,
        spinTimer: 0,
        spinFrame: i % 4,
        collected: false,
      });
    }
  }

  private updateCoins(dt: number, speedMult: number): void {
    this.coinCooldown -= dt;
    if (this.coinCooldown <= 0) {
      this.spawnCoinPattern(speedMult);
      this.coinCooldown = this.randomRange(this.difficulty.coinIntervalMin, this.difficulty.coinIntervalMax);
    }

    const magnetActive = this.isPowerUpActive('coin_magnet');
    const playerCenterX = this.playerX + 27;
    const playerCenterY = this.playerY + 16;

    const px = this.playerX + 4;
    const py = this.playerY + 2;
    const pw = 46;
    const ph = 30;

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.age += dt;

      if (magnetActive) {
        const dx = playerCenterX - (c.x + 12);
        const dy = playerCenterY - (c.y + 12);
        const dist = Math.hypot(dx, dy);
        if (dist < 210 && dist > 1) {
          const pull = 440 * dt;
          c.x += (dx / dist) * pull;
          c.baseY += (dy / dist) * pull;
          c.y = c.baseY;
        } else {
          c.x -= c.speed * dt;
          c.y = c.baseY + Math.sin(c.age * 4.2) * 8;
        }
      } else {
        c.x -= c.speed * dt;
        c.y = c.baseY + Math.sin(c.age * 4.2) * 8;
      }

      c.spinTimer += dt;
      if (c.spinTimer >= 0.11) {
        c.spinTimer = 0;
        c.spinFrame = (c.spinFrame + 1) % 4;
      }

      if (!c.collected && this.rectsOverlap(px, py, pw, ph, c.x, c.y, 24, 24)) {
        c.collected = true;
        this.coins.splice(i, 1);
        this.runCoins += ECONOMY_CONFIG.coinValue;
        if (!this.tookDamageThisRun) {
          this.coinsBeforeHit += ECONOMY_CONFIG.coinValue;
        }
        this.score += ECONOMY_CONFIG.coinBonusScore;
        this.callbacks.onCoinCollected?.(ECONOMY_CONFIG.coinValue);
        soundEngine.playSfx('coin');
        this.spawnBurst(c.x + 12, c.y + 12, 10, ['#FACC15', '#FEF08A', '#FFFFFF', '#F59E0B']);
        this.floatingTexts.push({
          x: c.x + 12,
          y: c.y - 8,
          text: '+1 COIN',
          color: '#FACC15',
          life: 0.75,
        });
        continue;
      }

      if (c.x < -40) {
        this.coins.splice(i, 1);
      }
    }
  }

  private checkCollisions(): void {
    const px = this.playerX + 10;
    const py = this.playerY + 7;
    const pw = 36;
    const ph = 20;

    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      if (this.rectsOverlap(px, py, pw, ph, m.x + 3, m.y + 3, 28, 12)) {
        this.missiles.splice(i, 1);
        this.handleDamage(m.x + 12, m.y + 8, 'MISSILE HIT!');
        return;
      }
    }

    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i];
      if (this.rectsOverlap(px, py, pw, ph, b.x + 6, b.y + 6, 22, 15)) {
        this.birds.splice(i, 1);
        this.handleDamage(b.x + 14, b.y + 12, 'BIRD STRIKE!');
        return;
      }
    }
  }

  private handleDamage(impactX: number, impactY: number, label: string): void {
    if (this.shieldActive) {
      this.shieldActive = false;
      this.invulnTimer = 1.2;
      this.shakeTime = 0.22;
      this.shakeIntensity = 6;
      this.spawnBurst(impactX, impactY, 20, ['#22D3EE', '#A5F3FC', '#FFFFFF']);
      this.floatingTexts.push({
        x: this.playerX + 20,
        y: this.playerY - 14,
        text: 'SHIELD BLOCKED!',
        color: '#22D3EE',
        life: 1.0,
      });
      soundEngine.playSfx('powerUp');
      this.emitHud();
      return;
    }

    this.hearts = Math.max(0, this.hearts - 1);
    this.tookDamageThisRun = true;
    this.noHitSeconds = 0;
    this.shakeTime = 0.35;
    this.shakeIntensity = 9;
    this.spawnBurst(impactX, impactY, 18, ['#EF4444', '#F97316', '#FACC15', '#FFFFFF']);

    this.floatingTexts.push({
      x: this.playerX + 8,
      y: this.playerY - 14,
      text: `${label} -1 ♥`,
      color: '#EF4444',
      life: 1.0,
    });

    if (this.hearts <= 0) {
      this.triggerCrashSequence();
    } else {
      this.invulnTimer = 1.6;
      soundEngine.playSfx('hit');
    }

    this.emitHud();
  }

  private triggerCrashSequence(): void {
    this.phase = 'crashing';
    this.sceneBanner = 'MAYDAY! MAYDAY!';
    this.crashHitGround = false;
    this.crashGroundTimer = 0;
    this.playerVy = -60;
    soundEngine.stopMusic();
    soundEngine.playSfx('hit');
    soundEngine.playSfx('crashWhistle');
  }

  private updateCrashing(dt: number): void {
    this.scrollWorld(dt, 140);
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < -70) this.missiles.splice(i, 1);
    }

    if (!this.crashHitGround) {
      this.playerVy += 520 * dt;
      this.playerY += this.playerVy * dt;
      this.playerX += 55 * dt;
      this.playerAngle = Math.min(1.05, this.playerAngle + 2.4 * dt);

      this.crashSmokeAccum += dt;
      if (this.crashSmokeAccum >= 0.03) {
        this.crashSmokeAccum = 0;
        this.spawnParticle(
          this.playerX + 14,
          this.playerY + 12,
          -60 + (Math.random() - 0.5) * 35,
          -40 + (Math.random() - 0.5) * 35,
          8,
          Math.random() < 0.45 ? '#F97316' : '#475569',
          0.55
        );
      }

      if (this.playerY >= GROUND_Y - 26) {
        this.playerY = GROUND_Y - 26;
        this.crashHitGround = true;
        this.shakeTime = 0.55;
        this.shakeIntensity = 14;
        this.spawnBurst(this.playerX + 24, GROUND_Y - 10, 38, ['#EF4444', '#F97316', '#FACC15', '#334155', '#FFFFFF']);
        soundEngine.playSfx('explosion');
      }
    } else {
      this.crashGroundTimer += dt;
      if (this.crashGroundTimer >= 0.95) {
        this.finishGame();
      }
    }
  }

  private finishGame(): void {
    this.phase = 'gameover';
    const finalScore = Math.round(this.score);
    this.isNewRecord = saveHighScore(this.difficulty.id, finalScore);
    this.callbacks.onRunFinished?.(finalScore, this.survivalSeconds);
    if (this.isNewRecord) {
      this.highScore = finalScore;
      soundEngine.playSfx('highScore');
    } else {
      soundEngine.playSfx('gameOver');
    }
    this.emitHud();
  }

  private scrollWorld(dt: number, speed: number): void {
    this.scrollX = (this.scrollX + speed * dt) % this.stageWidth;
    for (const c of this.clouds) {
      c.x -= (c.speed + speed * 0.14) * dt;
      if (c.x < -120) {
        c.x = this.stageWidth + 40;
        c.y = this.randomRange(34, 185);
      }
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    maxLife: number
  ): void {
    this.particles.push({ x, y, vx, vy, size, color, life: maxLife, maxLife });
  }

  private spawnBurst(x: number, y: number, count: number, colors: string[]): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = this.randomRange(65, 240);
      this.spawnParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 35,
        Math.random() < 0.5 ? 6 : 8,
        colors[i % colors.length],
        this.randomRange(0.35, 0.75)
      );
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y -= 38 * dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const isDark = this.theme === 'dark';
    const arena = ARENAS_BY_ID[this.activeArenaId] ?? ARENAS_BY_ID.training;
    const skyPalette = getDynamicSkyPalette(this.theme, this.survivalSeconds, this.activeArenaId);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (this.shakeTime > 0) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
      ctx.translate(sx, sy);
    }

    // 1. Dynamic Arena Sky Bands
    this.renderSky(ctx, skyPalette);

    // 2. Stars, Sun, Meteors & Clouds
    if (skyPalette.starAlpha > 0.05) {
      for (const s of this.stars) {
        if (s.x > this.stageWidth) continue;
        const twinkle = Math.sin(this.survivalSeconds * 3 + s.phase) > 0.3 ? 1 : 0.45;
        ctx.fillStyle = `rgba(224, 242, 254, ${(twinkle * skyPalette.starAlpha).toFixed(2)})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }
    }

    if (arena.effect === 'frontier') {
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.72)';
      ctx.lineWidth = 2;
      for (const m of this.meteors) {
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x + m.len, m.y - m.len * 0.35);
        ctx.stroke();
      }
    }

    if (skyPalette.sunAlpha > 0.05) {
      const sunX = this.stageWidth - 170;
      ctx.save();
      ctx.globalAlpha = skyPalette.sunAlpha;
      ctx.fillStyle = arena.effect === 'neon_grid' ? '#EC4899' : '#FDE047';
      ctx.fillRect(sunX, 44, 48, 48);
      ctx.fillStyle = arena.effect === 'neon_grid' ? '#FDE047' : '#FEF08A';
      ctx.fillRect(sunX + 6, 50, 36, 36);
      ctx.restore();
    }

    for (const c of this.clouds) {
      drawCloudSprite(ctx, c.x, c.y, c.scale, isDark || skyPalette.darknessProgress > 0.45 || arena.effect === 'storm');
    }

    // 3. Distant Pixel Hills, Arena Horizon Grid & Runway
    this.renderTerrain(ctx, skyPalette, arena.effect === 'neon_grid');

    // Arena Storm rain streaks
    if (arena.effect === 'storm') {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 1.5;
      for (const d of this.rainDrops) {
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 5, d.y + 14);
        ctx.stroke();
      }
    }

    // 4. Hangar on runway
    if (this.phase === 'takeoff' || this.survivalSeconds < 3) {
      const hangarOffset =
        this.phase === 'takeoff' ? Math.max(0, this.takeoffElapsed - 2.6) * 210 : this.survivalSeconds * 230 + 360;
      const hx = 28 - hangarOffset;
      if (hx > -140) {
        this.renderHangar(ctx, hx, skyPalette);
      }
    }

    // 5. Collectible Coins
    for (const coin of this.coins) {
      drawCoinSprite(ctx, coin.x, coin.y, 3, coin.spinFrame);
    }

    // 6. Birds
    for (const b of this.birds) {
      drawBirdSprite(ctx, b.x, b.y, 3, b.wingUp);
    }

    // 7. Missiles
    for (const m of this.missiles) {
      const angle = Math.atan2(m.vy, Math.abs(m.vx)) * -0.45;
      drawMissileSprite(ctx, m.x, m.y, 3, m.kind, angle);
    }

    // 8. Enemy Jet + Targeting Sightline
    if (this.phase === 'flight' && !this.isPowerUpActive('invisibility') && (this.telegraphTimer > 0 || this.lockOnActive)) {
      const sightY = this.telegraphTimer > 0 ? this.telegraphTargetY : this.playerY + 16;
      const flash = Math.floor(this.survivalSeconds * 16) % 2 === 0;
      ctx.save();
      ctx.strokeStyle = this.lockOnActive
        ? flash
          ? 'rgba(239, 68, 68, 0.72)'
          : 'rgba(250, 204, 21, 0.68)'
        : 'rgba(250, 204, 21, 0.48)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(Math.round(this.enemyX - 10), Math.round(this.enemyY + 18));
      ctx.lineTo(Math.round(this.playerX + 26), Math.round(sightY));
      ctx.stroke();
      ctx.setLineDash([]);

      const rx = Math.round(this.playerX + 26);
      const ry = Math.round(sightY);
      ctx.strokeStyle = this.lockOnActive ? '#EF4444' : '#FACC15';
      ctx.lineWidth = 2;
      ctx.strokeRect(rx - 14, ry - 14, 28, 28);

      if (this.lockOnActive) {
        ctx.font = 'bold 12px "Pixelify Sans", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0F172A';
        ctx.fillText('TARGET LOCK! MOVE!', rx + 1, ry - 19);
        ctx.fillStyle = flash ? '#EF4444' : '#FACC15';
        ctx.fillText('TARGET LOCK! MOVE!', rx, ry - 20);
      }
      ctx.restore();
    }

    drawEnemySprite(ctx, this.enemyX, this.enemyY, 3, this.enemyBurnerFrame, this.enemyAngle);
    if (this.telegraphTimer > 0 && this.phase === 'flight' && !this.isPowerUpActive('invisibility')) {
      const flash = Math.floor(this.telegraphTimer * 18) % 2 === 0;
      ctx.fillStyle = flash ? '#EF4444' : '#FACC15';
      ctx.fillRect(Math.round(this.enemyX - 18), Math.round(this.enemyY + 12), 14, 14);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 12px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('!', Math.round(this.enemyX - 11), Math.round(this.enemyY + 23));
    }

    // 9. Player Plane + Power-Up Auras
    const showPlayer =
      !this.crashHitGround &&
      (this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 16) % 2 === 0);
    if (showPlayer) {
      ctx.save();
      if (this.isPowerUpActive('invisibility')) {
        ctx.globalAlpha = 0.48;
      }
      drawPlayerSprite(ctx, this.playerX, this.playerY, 3, this.propFrame, this.playerAngle, this.skinId);
      ctx.restore();

      if (this.shieldActive || this.invulnTimer > 0) {
        ctx.save();
        ctx.strokeStyle = this.shieldActive ? '#22D3EE' : 'rgba(56, 189, 248, 0.72)';
        ctx.lineWidth = this.shieldActive ? 3 : 2;
        ctx.strokeRect(Math.round(this.playerX - 5), Math.round(this.playerY - 5), 64, 43);
        ctx.restore();
      }
      if (this.isPowerUpActive('coin_magnet')) {
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.52)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(this.playerX + 27, this.playerY + 16, 46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 10. Particles & Floating Texts
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life * 1.4));
      ctx.font = 'bold 18px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0F172A';
      ctx.fillText(ft.text, Math.round(ft.x) + 2, Math.round(ft.y) + 2);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    }
    ctx.globalAlpha = 1;

    // Subtle atmospheric overlays (lightning flash / slow-mo tint)
    if (this.lightningAlpha > 0.01) {
      ctx.fillStyle = `rgba(224, 242, 254, ${this.lightningAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, this.stageWidth, STAGE_HEIGHT);
    } else if (this.isPowerUpActive('slow_motion')) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
      ctx.fillRect(0, 0, this.stageWidth, STAGE_HEIGHT);
    }

    // 11. Scene Banner
    if (this.countdownText || this.sceneBanner) {
      this.renderCanvasBanner(ctx, isDark);
    }

    ctx.restore();
  }

  private renderSky(ctx: CanvasRenderingContext2D, palette: SkyPaletteFrame): void {
    const bands = palette.skyBands;
    const bandHeight = Math.ceil(GROUND_Y / bands.length);
    for (let i = 0; i < bands.length; i++) {
      ctx.fillStyle = bands[i];
      ctx.fillRect(0, i * bandHeight, this.stageWidth, bandHeight + 1);
    }
  }

  private renderTerrain(ctx: CanvasRenderingContext2D, palette: SkyPaletteFrame, neonGrid: boolean): void {
    const hillOffset = Math.floor((this.scrollX * 0.35) % 240);
    ctx.fillStyle = palette.hillsColor;
    for (let x = -240; x < this.stageWidth + 240; x += 240) {
      const bx = x - hillOffset;
      ctx.fillRect(bx + 20, GROUND_Y - 36, 120, 36);
      ctx.fillRect(bx + 44, GROUND_Y - 56, 72, 20);
      ctx.fillRect(bx + 150, GROUND_Y - 26, 80, 26);
    }

    if (neonGrid) {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.lineWidth = 1;
      for (let y = GROUND_Y + 6; y < STAGE_HEIGHT; y += 12) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(this.stageWidth, y);
        ctx.stroke();
      }
    }

    ctx.fillStyle = palette.grassBase;
    ctx.fillRect(0, GROUND_Y, this.stageWidth, 16);
    ctx.fillStyle = palette.grassTop;
    ctx.fillRect(0, GROUND_Y, this.stageWidth, 6);

    ctx.fillStyle = palette.runwayBg;
    ctx.fillRect(0, GROUND_Y + 16, this.stageWidth, STAGE_HEIGHT - (GROUND_Y + 16));

    const stripeOffset = Math.floor(this.scrollX % 96);
    ctx.fillStyle = palette.runwayStripe;
    for (let x = -96; x < this.stageWidth + 96; x += 96) {
      ctx.fillRect(x - stripeOffset, GROUND_Y + 32, 48, 6);
    }
  }

  private renderHangar(ctx: CanvasRenderingContext2D, x: number, palette: SkyPaletteFrame): void {
    const rx = Math.round(x);
    ctx.fillStyle = palette.hangarWall;
    ctx.fillRect(rx, GROUND_Y - 64, 92, 64);
    ctx.fillStyle = palette.hangarDoor;
    ctx.fillRect(rx + 12, GROUND_Y - 46, 68, 46);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(rx - 4, GROUND_Y - 72, 100, 10);
  }

  private renderCanvasBanner(ctx: CanvasRenderingContext2D, isDark: boolean): void {
    ctx.save();
    ctx.textAlign = 'center';
    const centerX = this.stageWidth / 2;

    if (this.countdownText) {
      ctx.font = 'bold 48px "Pixelify Sans", monospace';
      const ty = 138;
      ctx.fillStyle = '#0F172A';
      ctx.fillText(this.countdownText, centerX + 4, ty + 4);
      ctx.fillStyle = '#FACC15';
      ctx.fillText(this.countdownText, centerX, ty);
    }

    if (this.sceneBanner) {
      const boxW = Math.min(this.stageWidth - 24, Math.max(260, Math.min(620, this.sceneBanner.length * 11 + 48)));
      const boxX = (this.stageWidth - boxW) / 2;
      const boxY = this.countdownText ? 156 : 84;

      ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.94)';
      ctx.fillRect(boxX, boxY, boxW, 38);
      ctx.strokeStyle = isDark ? '#38BDF8' : '#0F172A';
      ctx.lineWidth = 3;
      ctx.strokeRect(boxX, boxY, boxW, 38);

      ctx.font = 'bold 16px "Pixelify Sans", monospace';
      ctx.fillStyle = isDark ? '#F8FAFC' : '#0F172A';
      ctx.fillText(this.sceneBanner, centerX, boxY + 24);
    }
    ctx.restore();
  }

  private emitHud(): void {
    const activePowerUps: ActivePowerUpStatus[] = [];
    if (this.shieldActive) {
      activePowerUps.push({ id: 'shield', remainingSec: 1 });
    }
    for (const [id, remainingSec] of this.activeTimers.entries()) {
      if (remainingSec > 0) {
        activePowerUps.push({ id, remainingSec: Number(remainingSec.toFixed(1)) });
      }
    }

    const missionStatuses: MissionRuntimeStatus[] = this.activeLevel
      ? this.activeLevel.missions.map((m) => ({
          id: m.id,
          current: this.missionValues.get(m.id) ?? 0,
          target: m.target,
          completed: this.completedMissionIds.has(m.id),
        }))
      : [];

    this.callbacks.onHudUpdate({
      phase: this.phase,
      countdownText: this.countdownText,
      sceneBanner: this.sceneBanner,
      hearts: this.hearts,
      maxHearts: this.maxHearts,
      score: Math.round(this.score),
      highScore: Math.max(this.highScore, Math.round(this.score)),
      survivalSeconds: this.survivalSeconds,
      missilesDodged: this.missilesDodged,
      runCoins: this.runCoins,
      speedMultiplier: Number(this.getSpeedMultiplier().toFixed(2)),
      hasRevivedThisRun: this.hasRevivedThisRun,
      voiceLevel: this.lastVoiceLevel,
      voiceThreshold: this.lastVoiceThreshold,
      voiceActive: this.lastVoiceActive,
      warningActive: this.telegraphTimer > 0,
      crashMessage: this.crashMessage,
      isNewRecord: this.isNewRecord,
      activeLevelId: this.activeLevel?.id ?? null,
      activeArenaId: this.activeArenaId,
      activePowerUps,
      shieldActive: this.shieldActive,
      missionStatuses,
      levelCompletedThisRun: this.levelCompletedThisRun,
      missionsCompletedThisRun: [...this.missionsCompletedThisRun],
    });
  }

  private rectsOverlap(
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  private randomRange(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }
}
