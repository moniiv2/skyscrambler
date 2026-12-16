import { soundEngine } from '../audio/soundEngine';
import { voiceDetector } from '../audio/voiceDetector';
import { DIFFICULTIES } from '../config/difficulties';
import {
  ControlMode,
  DifficultyConfig,
  DifficultyId,
  GamePhase,
  HudSnapshot,
  MissilePattern,
  ThemeMode,
} from '../types/game';
import {
  drawBirdSprite,
  drawCloudSprite,
  drawEnemySprite,
  drawMissileSprite,
  drawPlayerSprite,
} from './pixelSprites';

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

export class SkyScramblerEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;

  private difficulty: DifficultyConfig;
  private theme: ThemeMode;
  private controlMode: ControlMode;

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
  private readonly maxHearts = 3;

  // Input state
  private keyClimb = false;
  private keyDive = false;
  private pointerClimb = false;
  private lastVoiceLevel = 0;
  private lastVoiceThreshold = 0.25;
  private lastVoiceActive = false;

  // Enemy state
  private enemyX = 560;
  private enemyY = GROUND_Y - 38;
  private enemyTargetY = 180;
  private enemyAngle = 0;
  private enemyBurnerTimer = 0;
  private enemyBurnerFrame = 0;
  private attackCooldown = 1.6;
  private telegraphTimer = 0;
  private pendingBurst = 0;
  private pendingBurstDelay = 0;

  // World & Obstacles
  private scrollX = 0;
  private entityIdSeq = 1;
  private missiles: Missile[] = [];
  private birds: Bird[] = [];
  private birdCooldown = 3.5;
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private clouds: Cloud[] = [];
  private stars: Star[] = [];

  // Crash state
  private crashHitGround = false;
  private crashGroundTimer = 0;
  private crashSmokeAccum = 0;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private crashMessage = CRASH_MESSAGES[0];

  // Scoring
  private score = 0;
  private highScore = 0;
  private survivalSeconds = 0;
  private missilesDodged = 0;
  private isNewRecord = false;

  constructor(
    canvas: HTMLCanvasElement,
    options: {
      difficulty: DifficultyId;
      theme: ThemeMode;
      controlMode: ControlMode;
      onHudUpdate: (snapshot: HudSnapshot) => void;
    }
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
    this.onHudUpdate = options.onHudUpdate;

    this.initBackdrop();
    this.reset();
  }

  private initBackdrop(): void {
    this.clouds = [
      { x: 90, y: 65, scale: 4, speed: 24 },
      { x: 340, y: 115, scale: 3, speed: 18 },
      { x: 610, y: 52, scale: 5, speed: 28 },
      { x: 840, y: 145, scale: 3, speed: 20 },
    ];
    this.stars = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 197) % STAGE_WIDTH),
      y: 22 + ((i * 89) % (GROUND_Y - 140)),
      size: i % 3 === 0 ? 4 : 2,
      phase: i * 0.7,
    }));
  }

  public setTheme(theme: ThemeMode): void {
    this.theme = theme;
  }

  public setControlMode(mode: ControlMode): void {
    this.controlMode = mode;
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

  public reset(difficultyId?: DifficultyId): void {
    if (difficultyId) {
      this.difficulty = DIFFICULTIES[difficultyId];
    }

    this.phase = 'takeoff';
    this.phaseBeforePause = 'takeoff';
    this.takeoffElapsed = 0;
    this.lastCountdownStep = -1;
    this.enemyTakeoffTriggered = false;
    this.playerTakeoffTriggered = false;
    this.countdownText = '3';
    this.sceneBanner = `${this.difficulty.name.toUpperCase()} — ${this.difficulty.subtitle.toUpperCase()}`;

    this.playerX = 115;
    this.playerY = GROUND_Y - 36;
    this.playerVy = 0;
    this.playerAngle = 0;
    this.invulnTimer = 0;
    this.hearts = this.maxHearts;

    this.enemyX = 560;
    this.enemyY = GROUND_Y - 38;
    this.enemyTargetY = 180;
    this.enemyAngle = 0;
    this.attackCooldown = this.difficulty.missileIntervalMin;
    this.telegraphTimer = 0;
    this.pendingBurst = 0;
    this.pendingBurstDelay = 0;

    this.missiles = [];
    this.birds = [];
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

    this.score = 0;
    this.highScore = loadHighScore(this.difficulty.id);
    this.survivalSeconds = 0;
    this.missilesDodged = 0;
    this.isNewRecord = false;

    this.emitHud();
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
      this.emitHud();
    }
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  private update(dt: number): void {
    // Always keep voice meter responsive even while paused/takeoff
    const voice = voiceDetector.sample();
    this.lastVoiceLevel = voice.rawLevel;
    this.lastVoiceThreshold = voice.threshold;
    this.lastVoiceActive = voice.active;

    if (this.phase === 'paused' || this.phase === 'gameover') {
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.06) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Animations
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

    if (this.phase === 'takeoff') {
      this.updateTakeoff(dt);
    } else if (this.phase === 'flight') {
      this.updateFlight(dt, voice.liftIntensity);
    } else if (this.phase === 'crashing') {
      this.updateCrashing(dt);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateTakeoff(dt: number): void {
    this.takeoffElapsed += dt;

    // 3 -> 2 -> 1 countdown (0.0s .. 2.1s)
    const step = Math.floor(this.takeoffElapsed / 0.7);
    if (step !== this.lastCountdownStep && step < 3) {
      this.lastCountdownStep = step;
      this.countdownText = String(3 - step);
      soundEngine.playSfx('countdown');
    }

    // Enemy starts rolling & lifts off first (1.6s .. 3.5s)
    if (this.takeoffElapsed >= 1.6) {
      if (!this.enemyTakeoffTriggered) {
        this.enemyTakeoffTriggered = true;
        this.countdownText = 'ENEMY TAKEOFF!';
        this.sceneBanner = 'THE ENEMY GOT A HEAD START!';
        soundEngine.playSfx('enemyTakeoff');
      }
      const t = Math.min(1, (this.takeoffElapsed - 1.6) / 1.8);
      const ease = 1 - Math.pow(1 - t, 2);
      this.enemyX = 560 + ease * 210;
      this.enemyY = (GROUND_Y - 38) - ease * 265;
      this.enemyAngle = t < 0.85 ? 0.22 : 0.22 * (1 - (t - 0.85) / 0.15);

      if (Math.random() < 0.6) {
        this.spawnParticle(this.enemyX + 68, this.enemyY + 22, 110, 20, 6, '#FB923C', 0.35);
      }
    }

    // Ground begins scrolling faster as player plane revs up
    const rollSpeed = this.takeoffElapsed < 2.6 ? 40 : 210;
    this.scrollWorld(dt, rollSpeed);

    // Player lifts off second (2.7s .. 4.4s)
    if (this.takeoffElapsed >= 2.7) {
      if (!this.playerTakeoffTriggered) {
        this.playerTakeoffTriggered = true;
        this.countdownText = 'SCRAMBLE!';
        this.sceneBanner = 'HUM OR PRESS SPACE TO FLY!';
        soundEngine.playSfx('playerTakeoff');
      }
      const t = Math.min(1, (this.takeoffElapsed - 2.7) / 1.6);
      const ease = 1 - Math.pow(1 - t, 2.2);
      this.playerX = 115 + ease * 35;
      this.playerY = (GROUND_Y - 36) - ease * 195;
      this.playerAngle = t < 0.85 ? -0.24 : -0.24 * (1 - (t - 0.85) / 0.15);

      if (Math.random() < 0.4) {
        this.spawnParticle(this.playerX, this.playerY + 20, -90, 15, 5, '#E2E8F0', 0.35);
      }
    }

    // Launch main flight at 4.4s
    if (this.takeoffElapsed >= 4.4) {
      this.phase = 'flight';
      this.countdownText = '';
      this.sceneBanner = 'SURVIVE THE SKY!';
      this.playerAngle = 0;
      this.enemyAngle = 0;
      soundEngine.playSfx('countdownGo');
      soundEngine.startMusic();
      this.emitHud();
    }
  }

  private updateFlight(dt: number, voiceLift: number): void {
    this.survivalSeconds += dt;
    if (this.takeoffElapsed < 6.4) {
      this.takeoffElapsed += dt;
      if (this.takeoffElapsed >= 6.4) {
        this.sceneBanner = '';
      }
    }

    this.scrollWorld(dt, 230);

    // Score ticks upward from survival
    this.score += dt * 16 * this.difficulty.scoreMultiplier;

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }

    // Determine climb input (Voice + Keyboard/Touch always accessible)
    const manualClimb = this.keyClimb || this.pointerClimb;
    const effectiveLift = manualClimb
      ? 1.0
      : this.controlMode === 'voice'
        ? voiceLift
        : 0;

    let accelY = this.difficulty.gravity;
    if (effectiveLift > 0) {
      accelY -= this.difficulty.climbForce * effectiveLift;
    } else if (this.keyDive) {
      accelY += this.difficulty.gravity * 0.75;
    }

    this.playerVy += accelY * dt;
    this.playerVy = Math.max(-this.difficulty.maxClimbSpeed, Math.min(this.difficulty.maxFallSpeed, this.playerVy));
    this.playerY += this.playerVy * dt;

    // Keep player safely inside sky bounds; skimming the ground produces dust sparks without instant cheap death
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

    // Smooth visual pitch angle based on vertical velocity
    const targetAngle = Math.max(-0.34, Math.min(0.34, (this.playerVy / 320) * 0.34));
    this.playerAngle += (targetAngle - this.playerAngle) * Math.min(1, dt * 10);

    // Engine trail when climbing
    if (effectiveLift > 0.2 && Math.random() < 0.45) {
      this.spawnParticle(this.playerX - 2, this.playerY + 18, -120, 10, 4, '#F8FAFC', 0.3);
    }

    // Update Enemy AI & Attacks
    this.updateEnemy(dt);

    // Update Missiles
    this.updateMissiles(dt);

    // Update Birds
    this.updateBirds(dt);

    // Check Collisions
    if (this.invulnTimer <= 0) {
      this.checkCollisions();
    }
  }

  private updateEnemy(dt: number): void {
    // Enemy bobs smoothly on the right flank
    const waveOffset = Math.sin(this.survivalSeconds * 1.45) * 85;
    const followPlayer = this.difficulty.id === 'easy' ? 190 : this.playerY * 0.55 + 85;
    this.enemyTargetY = Math.max(60, Math.min(GROUND_Y - 90, followPlayer + waveOffset));
    this.enemyY += (this.enemyTargetY - this.enemyY) * Math.min(1, dt * 2.1);
    this.enemyX = 768 + Math.cos(this.survivalSeconds * 1.1) * 28;
    this.enemyAngle = Math.max(-0.18, Math.min(0.18, (this.enemyTargetY - this.enemyY) * 0.002));

    if (Math.random() < 0.35) {
      this.spawnParticle(this.enemyX + 68, this.enemyY + 20, 130, (Math.random() - 0.5) * 20, 4, '#FB923C', 0.25);
    }

    // Handle staggered twin burst
    if (this.pendingBurst > 0) {
      this.pendingBurstDelay -= dt;
      if (this.pendingBurstDelay <= 0) {
        this.pendingBurst--;
        this.pendingBurstDelay = 0.28;
        this.spawnMissile();
      }
    }

    // Telegraph before firing so players can react fairly
    if (this.telegraphTimer > 0) {
      this.telegraphTimer -= dt;
      if (this.telegraphTimer <= 0) {
        this.spawnMissile();
        if (Math.random() < this.difficulty.burstChance) {
          this.pendingBurst = 1;
          this.pendingBurstDelay = 0.26;
        }
        this.attackCooldown = this.randomRange(
          this.difficulty.missileIntervalMin,
          this.difficulty.missileIntervalMax
        );
      }
      return;
    }

    this.attackCooldown -= dt;
    if (this.attackCooldown <= 0) {
      this.telegraphTimer = this.difficulty.id === 'hard' ? 0.36 : 0.48;
      soundEngine.playSfx('warning');
    }
  }

  private spawnMissile(): void {
    const patterns = this.difficulty.allowedPatterns;
    const kind = patterns[Math.floor(Math.random() * patterns.length)];

    const launchX = this.enemyX - 18;
    const launchY = this.enemyY + 18;
    const speed = this.difficulty.missileSpeed;

    let vx = -speed;
    let vy = 0;

    if (kind === 'aimed') {
      const dx = (this.playerX + 26) - launchX;
      const dy = (this.playerY + 16) - launchY;
      const dist = Math.hypot(dx, dy) || 1;
      vx = (dx / dist) * speed;
      vy = Math.max(-speed * 0.45, Math.min(speed * 0.45, (dy / dist) * speed));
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
    this.spawnParticle(launchX, launchY + 6, -60, 0, 6, '#FACC15', 0.22);
  }

  private updateMissiles(dt: number): void {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.age += dt;

      if (m.kind === 'wave') {
        m.x += m.vx * dt;
        m.y = m.baseY + Math.sin(m.age * 4.5) * 52;
      } else if (m.kind === 'seeker') {
        if (m.age < 1.35 && m.x > this.playerX + 40) {
          const desiredVy = (this.playerY + 14 - m.y) * 1.65;
          const clampedVy = Math.max(-155, Math.min(155, desiredVy));
          m.vy += (clampedVy - m.vy) * Math.min(1, dt * 3.5);
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
      } else {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
      }

      // Clamp missile vertically to sky
      m.y = Math.max(24, Math.min(GROUND_Y - 24, m.y));

      // Animated missile smoke/spark trail
      if (Math.random() < 0.65) {
        const trailColor = m.kind === 'wave' || m.kind === 'seeker' ? '#38BDF8' : '#FB923C';
        this.spawnParticle(m.x + 36, m.y + 8, 60, (Math.random() - 0.5) * 28, 4, trailColor, 0.26);
      }

      // Award dodge bonus once missile safely passes behind player
      if (!m.passedPlayer && m.x + 36 < this.playerX) {
        m.passedPlayer = true;
        this.missilesDodged++;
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

  private updateBirds(dt: number): void {
    this.birdCooldown -= dt;
    if (this.birdCooldown <= 0) {
      const birdY = this.randomRange(68, GROUND_Y - 82);
      this.birds.push({
        id: this.entityIdSeq++,
        x: STAGE_WIDTH + 30,
        y: birdY,
        baseY: birdY,
        speed: this.difficulty.birdSpeed * this.randomRange(0.9, 1.15),
        age: 0,
        wingTimer: 0,
        wingUp: true,
      });
      soundEngine.playSfx('bird');
      this.birdCooldown = this.randomRange(this.difficulty.birdIntervalMin, this.difficulty.birdIntervalMax);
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

  private checkCollisions(): void {
    // Forgiving inner player hitbox (player sprite is 18*3 = 54w, 11*3 = 33h)
    const px = this.playerX + 10;
    const py = this.playerY + 7;
    const pw = 36;
    const ph = 20;

    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      // Missile sprite 12*3 = 36w, 6*3 = 18h
      if (this.rectsOverlap(px, py, pw, ph, m.x + 3, m.y + 3, 28, 12)) {
        this.missiles.splice(i, 1);
        this.handleDamage(m.x + 12, m.y + 8, 'MISSILE HIT!');
        return;
      }
    }

    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i];
      // Bird sprite 12*3 = 36w, 9*3 = 27h
      if (this.rectsOverlap(px, py, pw, ph, b.x + 6, b.y + 6, 22, 15)) {
        this.birds.splice(i, 1);
        this.handleDamage(b.x + 14, b.y + 12, 'BIRD STRIKE!');
        return;
      }
    }
  }

  private handleDamage(impactX: number, impactY: number, label: string): void {
    this.hearts = Math.max(0, this.hearts - 1);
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
    // Keep existing missiles flying out harmlessly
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
    if (this.isNewRecord) {
      this.highScore = finalScore;
      soundEngine.playSfx('highScore');
    } else {
      soundEngine.playSfx('gameOver');
    }
    this.emitHud();
  }

  private scrollWorld(dt: number, speed: number): void {
    this.scrollX = (this.scrollX + speed * dt) % STAGE_WIDTH;
    for (const c of this.clouds) {
      c.x -= (c.speed + speed * 0.14) * dt;
      if (c.x < -120) {
        c.x = STAGE_WIDTH + 40;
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

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Screen shake transform
    if (this.shakeTime > 0) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
      ctx.translate(sx, sy);
    }

    // 1. Sky Gradient Bands (retro pixel bands)
    this.renderSky(ctx, isDark);

    // 2. Stars (dark mode) & Clouds
    if (isDark) {
      for (const s of this.stars) {
        const twinkle = Math.sin(this.survivalSeconds * 3 + s.phase) > 0.3 ? 1 : 0.45;
        ctx.fillStyle = `rgba(224, 242, 254, ${twinkle})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }
    } else {
      // Retro pixel sun
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(790, 44, 48, 48);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(796, 50, 36, 36);
    }

    for (const c of this.clouds) {
      drawCloudSprite(ctx, c.x, c.y, c.scale, isDark);
    }

    // 3. Distant Pixel Mountains & Ground Runway
    this.renderTerrain(ctx, isDark);

    // 4. Scene 1 Hangar on runway (scrolls off as flight begins)
    if (this.phase === 'takeoff' || this.survivalSeconds < 3) {
      const hangarOffset = this.phase === 'takeoff' ? Math.max(0, this.takeoffElapsed - 2.6) * 210 : this.survivalSeconds * 230 + 360;
      const hx = 28 - hangarOffset;
      if (hx > -140) {
        this.renderHangar(ctx, hx, isDark);
      }
    }

    // 5. Birds
    for (const b of this.birds) {
      drawBirdSprite(ctx, b.x, b.y, 3, b.wingUp);
    }

    // 6. Missiles
    for (const m of this.missiles) {
      const angle = Math.atan2(m.vy, Math.abs(m.vx)) * -0.45;
      drawMissileSprite(ctx, m.x, m.y, 3, m.kind, angle);
    }

    // 7. Enemy Jet + Telegraph Warning Beacon
    drawEnemySprite(ctx, this.enemyX, this.enemyY, 3, this.enemyBurnerFrame, this.enemyAngle);
    if (this.telegraphTimer > 0 && this.phase === 'flight') {
      const flash = Math.floor(this.telegraphTimer * 18) % 2 === 0;
      ctx.fillStyle = flash ? '#EF4444' : '#FACC15';
      ctx.fillRect(Math.round(this.enemyX - 18), Math.round(this.enemyY + 12), 14, 14);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 12px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('!', Math.round(this.enemyX - 11), Math.round(this.enemyY + 23));
    }

    // 8. Player Plane (blink during invulnerability, hide if crashed into ground)
    const showPlayer =
      !this.crashHitGround &&
      (this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 16) % 2 === 0);
    if (showPlayer) {
      drawPlayerSprite(ctx, this.playerX, this.playerY, 3, this.propFrame, this.playerAngle);
    }

    // 9. Particles & Floating Score Popups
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

    // 10. Scene 1 / Transition Banner Overlay inside canvas
    if (this.countdownText || this.sceneBanner) {
      this.renderCanvasBanner(ctx, isDark);
    }

    ctx.restore();
  }

  private renderSky(ctx: CanvasRenderingContext2D, isDark: boolean): void {
    const bands = isDark
      ? ['#090D1F', '#0F172A', '#172554', '#1E1B4B', '#312E81']
      : ['#0284C7', '#0EA5E9', '#38BDF8', '#7DD3FC', '#BAE6FD'];
    const bandHeight = Math.ceil(GROUND_Y / bands.length);
    for (let i = 0; i < bands.length; i++) {
      ctx.fillStyle = bands[i];
      ctx.fillRect(0, i * bandHeight, STAGE_WIDTH, bandHeight + 1);
    }
  }

  private renderTerrain(ctx: CanvasRenderingContext2D, isDark: boolean): void {
    // Distant pixel hills
    const hillOffset = Math.floor((this.scrollX * 0.35) % 240);
    ctx.fillStyle = isDark ? '#1E293B' : '#64748B';
    for (let x = -240; x < STAGE_WIDTH + 240; x += 240) {
      const bx = x - hillOffset;
      ctx.fillRect(bx + 20, GROUND_Y - 36, 120, 36);
      ctx.fillRect(bx + 44, GROUND_Y - 56, 72, 20);
      ctx.fillRect(bx + 150, GROUND_Y - 26, 80, 26);
    }

    // Grass strip
    ctx.fillStyle = isDark ? '#065F46' : '#16A34A';
    ctx.fillRect(0, GROUND_Y, STAGE_WIDTH, 16);
    ctx.fillStyle = isDark ? '#047857' : '#22C55E';
    ctx.fillRect(0, GROUND_Y, STAGE_WIDTH, 6);

    // Runway / Earth below grass
    ctx.fillStyle = isDark ? '#1E293B' : '#334155';
    ctx.fillRect(0, GROUND_Y + 16, STAGE_WIDTH, STAGE_HEIGHT - (GROUND_Y + 16));

    // Scrolling dashed runway stripes
    const stripeOffset = Math.floor(this.scrollX % 96);
    ctx.fillStyle = isDark ? '#38BDF8' : '#F8FAFC';
    for (let x = -96; x < STAGE_WIDTH + 96; x += 96) {
      ctx.fillRect(x - stripeOffset, GROUND_Y + 32, 48, 6);
    }
  }

  private renderHangar(ctx: CanvasRenderingContext2D, x: number, isDark: boolean): void {
    const rx = Math.round(x);
    ctx.fillStyle = isDark ? '#334155' : '#94A3B8';
    ctx.fillRect(rx, GROUND_Y - 64, 92, 64);
    ctx.fillStyle = isDark ? '#1E293B' : '#475569';
    ctx.fillRect(rx + 12, GROUND_Y - 46, 68, 46);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(rx - 4, GROUND_Y - 72, 100, 10);
  }

  private renderCanvasBanner(ctx: CanvasRenderingContext2D, isDark: boolean): void {
    ctx.save();
    ctx.textAlign = 'center';

    if (this.countdownText) {
      ctx.font = 'bold 48px "Pixelify Sans", monospace';
      const ty = 138;
      ctx.fillStyle = '#0F172A';
      ctx.fillText(this.countdownText, STAGE_WIDTH / 2 + 4, ty + 4);
      ctx.fillStyle = '#FACC15';
      ctx.fillText(this.countdownText, STAGE_WIDTH / 2, ty);
    }

    if (this.sceneBanner) {
      const boxW = Math.min(540, this.sceneBanner.length * 14 + 48);
      const boxX = (STAGE_WIDTH - boxW) / 2;
      const boxY = this.countdownText ? 156 : 92;

      ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.92)';
      ctx.fillRect(boxX, boxY, boxW, 38);
      ctx.strokeStyle = isDark ? '#38BDF8' : '#0F172A';
      ctx.lineWidth = 3;
      ctx.strokeRect(boxX, boxY, boxW, 38);

      ctx.font = 'bold 20px "Pixelify Sans", monospace';
      ctx.fillStyle = isDark ? '#F8FAFC' : '#0F172A';
      ctx.fillText(this.sceneBanner, STAGE_WIDTH / 2, boxY + 26);
    }
    ctx.restore();
  }

  private emitHud(): void {
    this.onHudUpdate({
      phase: this.phase,
      countdownText: this.countdownText,
      sceneBanner: this.sceneBanner,
      hearts: this.hearts,
      maxHearts: this.maxHearts,
      score: Math.round(this.score),
      highScore: Math.max(this.highScore, Math.round(this.score)),
      survivalSeconds: this.survivalSeconds,
      missilesDodged: this.missilesDodged,
      voiceLevel: this.lastVoiceLevel,
      voiceThreshold: this.lastVoiceThreshold,
      voiceActive: this.lastVoiceActive,
      warningActive: this.telegraphTimer > 0,
      crashMessage: this.crashMessage,
      isNewRecord: this.isNewRecord,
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
