import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Volume2,
  VolumeX,
  ArrowUp,
  Sun,
  Moon,
  Mic,
  Keyboard,
  Target,
  Check,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { voiceDetector } from '../audio/voiceDetector';
import { ARENAS_BY_ID } from '../config/arenas';
import { DIFFICULTIES } from '../config/difficulties';
import { ECONOMY_CONFIG } from '../config/economy';
import { getLevelById } from '../config/levels';
import { POWER_UPS, POWER_UPS_BY_ID } from '../config/powerUps';
import { SkyScramblerEngine, STAGE_HEIGHT, STAGE_WIDTH } from '../game/engine';
import {
  AudioSettings,
  ControlMode,
  DifficultyId,
  HudSnapshot,
  MicStatus,
  MissionConfig,
  PlayerProgress,
  PowerUpId,
  ThemeMode,
} from '../types/game';
import { PixelCoinIcon } from './CoinBadge';
import { GameOverScreen } from './GameOverScreen';
import { PauseModal } from './PauseModal';
import { PixelHeart } from './PixelHeart';
import { PowerUpIcon } from './PowerUpIcon';
import { VoiceMeter } from './VoiceMeter';

interface GameViewProps {
  difficulty: DifficultyId;
  levelId: number | null;
  progress: PlayerProgress;
  theme: ThemeMode;
  onToggleTheme: () => void;
  controlMode: ControlMode;
  onSelectControlMode: (mode: ControlMode) => void;
  onCoinCollected: (amount: number) => void;
  onMissionProgress: (missionId: string, value: number) => void;
  onMissionCompleted: (
    levelId: number,
    mission: MissionConfig
  ) => { newlyCompleted: boolean; levelCompletedNow: boolean };
  onRunFinished: (score: number, survivalSeconds: number) => number;
  onConsumePowerUp: (powerUpId: PowerUpId) => boolean;
  onSpendReviveCoins: () => boolean;
  onSelectLevel: (levelId: number | null) => void;
  onOpenLevels: () => void;
  micStatus: MicStatus;
  micError: string;
  sensitivity: number;
  onSensitivityChange: (value: number) => void;
  onRequestMic: () => void;
  audioSettings: AudioSettings;
  onAudioChange: (partial: Partial<AudioSettings>) => void;
  onToggleMute: () => void;
  onReturnToMenu: () => void;
}

function formatTimer(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getResponsiveStageWidth(): number {
  if (
    typeof window !== 'undefined' &&
    window.innerWidth < 640 &&
    window.innerHeight > window.innerWidth
  ) {
    return 640;
  }
  return STAGE_WIDTH;
}

export const GameView: React.FC<GameViewProps> = ({
  difficulty,
  levelId,
  progress,
  theme,
  onToggleTheme,
  controlMode,
  onSelectControlMode,
  onCoinCollected,
  onMissionProgress,
  onMissionCompleted,
  onRunFinished,
  onConsumePowerUp,
  onSpendReviveCoins,
  onSelectLevel,
  onOpenLevels,
  micStatus,
  micError,
  sensitivity,
  onSensitivityChange,
  onRequestMic,
  audioSettings,
  onAudioChange,
  onToggleMute,
  onReturnToMenu,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SkyScramblerEngine | null>(null);

  const onCoinCollectedRef = useRef(onCoinCollected);
  onCoinCollectedRef.current = onCoinCollected;
  const onMissionProgressRef = useRef(onMissionProgress);
  onMissionProgressRef.current = onMissionProgress;
  const onMissionCompletedRef = useRef(onMissionCompleted);
  onMissionCompletedRef.current = onMissionCompleted;
  const onRunFinishedRef = useRef(onRunFinished);
  onRunFinishedRef.current = onRunFinished;

  const [climbingTouch, setClimbingTouch] = useState(false);
  const [stageWidth, setStageWidth] = useState<number>(() => getResponsiveStageWidth());
  const [showMissionsDrawer, setShowMissionsDrawer] = useState(false);
  const [runXpEarned, setRunXpEarned] = useState(0);

  const activeLevel = levelId ? getLevelById(levelId) : null;
  const initialCompletedIds = Object.keys(progress.completedMissions).filter(
    (k) => progress.completedMissions[k]
  );

  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'takeoff',
    countdownText: '3',
    sceneBanner: '',
    hearts: 3,
    maxHearts: 3,
    score: 0,
    highScore: 0,
    survivalSeconds: 0,
    missilesDodged: 0,
    runCoins: 0,
    speedMultiplier: 1,
    hasRevivedThisRun: false,
    voiceLevel: 0,
    voiceThreshold: 0.25,
    voiceActive: false,
    warningActive: false,
    crashMessage: '',
    isNewRecord: false,
    activeLevelId: levelId,
    activeArenaId: activeLevel ? activeLevel.arenaId : 'training',
    activePowerUps: [],
    shieldActive: false,
    missionStatuses: [],
    levelCompletedThisRun: false,
    missionsCompletedThisRun: [],
  });

  // Boot game engine once on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const initialWidth = getResponsiveStageWidth();
    setStageWidth(initialWidth);

    const engine = new SkyScramblerEngine(canvas, {
      difficulty,
      theme,
      controlMode,
      skinId: progress.equippedSkin,
      levelId,
      initialCompletedMissionIds: initialCompletedIds,
      stageWidth: initialWidth,
      onHudUpdate: (snapshot) => setHud(snapshot),
      onCoinCollected: (amount) => onCoinCollectedRef.current(amount),
      onMissionProgress: (mId, val) => onMissionProgressRef.current(mId, val),
      onMissionCompleted: (lvlId, mission) =>
        onMissionCompletedRef.current(lvlId, mission),
      onRunFinished: (score, survivalSeconds) => {
        const xp = onRunFinishedRef.current(score, survivalSeconds);
        setRunXpEarned(xp);
      },
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      soundEngine.stopMusic();
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep engine synced with viewport size
  useEffect(() => {
    const handleViewportChange = () => {
      const nextWidth = getResponsiveStageWidth();
      setStageWidth((prev) => (prev === nextWidth ? prev : nextWidth));
      engineRef.current?.setStageWidth(nextWidth);
    };

    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleViewportChange);
    return () => {
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', handleViewportChange);
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    engineRef.current?.setControlMode(controlMode);
  }, [controlMode]);

  useEffect(() => {
    engineRef.current?.setSkin(progress.equippedSkin);
  }, [progress.equippedSkin]);

  useEffect(() => {
    const ids = Object.keys(progress.completedMissions).filter(
      (k) => progress.completedMissions[k]
    );
    engineRef.current?.syncCompletedMissions(ids);
  }, [progress.completedMissions]);

  // Keyboard & Tab visibility handlers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        const phase = engineRef.current?.getPhase();
        if (phase === 'flight' || phase === 'takeoff') {
          e.preventDefault();
          engineRef.current?.setKeyClimb(true);
        }
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        if (engineRef.current?.getPhase() === 'flight') {
          e.preventDefault();
          engineRef.current?.setKeyDive(true);
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        const phase = engineRef.current?.getPhase();
        if (phase === 'flight' || phase === 'takeoff') {
          engineRef.current?.pause();
        } else if (phase === 'paused') {
          engineRef.current?.resume();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        engineRef.current?.setKeyClimb(false);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        engineRef.current?.setKeyDive(false);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        const phase = engineRef.current?.getPhase();
        if (phase === 'flight' || phase === 'takeoff') {
          engineRef.current?.pause();
        }
      }
    };

    const onBlur = () => {
      engineRef.current?.setKeyClimb(false);
      engineRef.current?.setKeyDive(false);
      engineRef.current?.setPointerClimb(false);
      setClimbingTouch(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const startTouchClimb = () => {
    soundEngine.unlock();
    voiceDetector.unlockFromGesture();
    void voiceDetector.ensureRunning();
    setClimbingTouch(true);
    engineRef.current?.setPointerClimb(true);
  };

  const stopTouchClimb = () => {
    setClimbingTouch(false);
    engineRef.current?.setPointerClimb(false);
  };

  const handleRestart = (nextLevelId: number | null = levelId) => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    soundEngine.stopMusic();
    voiceDetector.unlockFromGesture();
    void voiceDetector.ensureRunning();
    setRunXpEarned(0);
    onSelectLevel(nextLevelId);
    engineRef.current?.reset(difficulty, nextLevelId);
  };

  const handleNextLevel = () => {
    if (!levelId || levelId >= 100) return;
    handleRestart(levelId + 1);
  };

  const handleRevive = (): boolean => {
    if (engineRef.current?.getPhase() !== 'gameover' || hud.hasRevivedThisRun) {
      return false;
    }
    soundEngine.unlock();
    voiceDetector.unlockFromGesture();
    const paid = onSpendReviveCoins();
    if (!paid) return false;
    return engineRef.current?.revive() ?? false;
  };

  const handleTriggerPowerUp = (id: PowerUpId) => {
    const phase = engineRef.current?.getPhase();
    if (phase !== 'flight') return;
    const stock = progress.powerUpInventory[id] ?? 0;
    if (stock <= 0) return;
    soundEngine.unlock();
    const activated = engineRef.current?.activatePowerUp(id);
    if (activated) {
      onConsumePowerUp(id);
    }
  };

  const handlePause = () => {
    soundEngine.playSfx('click');
    engineRef.current?.pause();
  };

  const handleResume = () => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    voiceDetector.unlockFromGesture();
    void voiceDetector.ensureRunning();
    engineRef.current?.resume();
  };

  const handleMenu = () => {
    soundEngine.playSfx('click');
    soundEngine.stopMusic();
    onReturnToMenu();
  };

  const handleOpenLevels = () => {
    soundEngine.playSfx('click');
    soundEngine.stopMusic();
    onOpenLevels();
  };

  const tier = DIFFICULTIES[difficulty];
  const arena = ARENAS_BY_ID[hud.activeArenaId];
  const micDisconnectedWarning =
    controlMode === 'voice' &&
    (micStatus === 'denied' ||
      micStatus === 'unavailable' ||
      micStatus === 'insecure' ||
      micStatus === 'disconnected' ||
      micStatus === 'error');

  const ownedPowerUps = POWER_UPS.filter((p) => (progress.powerUpInventory[p.id] ?? 0) > 0);
  const completedMissionsInLevel = hud.missionStatuses.filter((m) => m.completed).length;

  const estimatedXpDisplay =
    runXpEarned > 0
      ? runXpEarned
      : Math.max(
          0,
          Math.floor(hud.score / ECONOMY_CONFIG.xpPerRunScoreDivisor) +
            Math.floor(hud.survivalSeconds * ECONOMY_CONFIG.xpPerSecondBonus)
        );

  return (
    <div className="min-h-[100dvh] flex flex-col bg-sky-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 select-none">
      {/* Compact Arcade HUD */}
      <header className="w-full border-b-3 border-slate-900 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 sm:px-5 pt-[max(0.375rem,env(safe-area-inset-top))] pb-1.5 sm:py-2">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 sm:gap-4">
          {/* Hearts & Level/Arena Tag */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className="flex items-center gap-0.5 sm:gap-1"
              aria-label={`Health: ${hud.hearts} of ${hud.maxHearts} hearts`}
            >
              {Array.from({ length: hud.maxHearts }).map((_, idx) => (
                <PixelHeart
                  key={idx}
                  filled={idx < hud.hearts}
                  size={22}
                  className="w-4 h-4 sm:w-5 sm:h-5"
                />
              ))}
              <span className="ml-0.5 font-mono-tabular text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">
                {hud.hearts}/{hud.maxHearts}
              </span>
            </div>

            <span className="hidden md:inline text-xs font-semibold text-slate-600 dark:text-slate-400">
              {activeLevel ? `Lv ${activeLevel.id} · ${arena.name}` : `${tier.name} · Free Flight`} ·{' '}
              {hud.speedMultiplier.toFixed(2)}x
            </span>
          </div>

          {/* Score, Coins & Timer */}
          <div className="flex items-center gap-3 sm:gap-5">
            <div className="text-center">
              <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Score
              </div>
              <div className="font-arcade text-base sm:text-2xl font-bold font-mono-tabular leading-none">
                {hud.score}
              </div>
            </div>

            <div className="text-center">
              <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Coins
              </div>
              <div className="flex items-center justify-center gap-1 font-arcade text-base sm:text-2xl font-bold font-mono-tabular leading-none text-amber-600 dark:text-amber-400">
                <PixelCoinIcon size={14} className="sm:w-4 sm:h-4" />
                <span>{hud.runCoins}</span>
              </div>
            </div>

            <div className="text-center">
              <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Time
              </div>
              <div className="font-arcade text-base sm:text-2xl font-bold font-mono-tabular leading-none">
                {formatTimer(hud.survivalSeconds)}
              </div>
            </div>

            <div className="hidden sm:block text-center">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Best
              </div>
              <div className="font-arcade text-xl sm:text-2xl font-bold font-mono-tabular leading-none text-amber-600 dark:text-amber-400">
                {hud.highScore}
              </div>
            </div>
          </div>

          {/* Voice Meter + Quick Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <VoiceMeter
              compact
              micStatus={micStatus}
              voiceLevel={hud.voiceLevel}
              voiceThreshold={hud.voiceThreshold}
              voiceActive={hud.voiceActive}
              sensitivity={sensitivity}
              onSensitivityChange={onSensitivityChange}
              onRequestMic={onRequestMic}
            />

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="arcade-btn p-1.5 sm:p-2 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-amber-300 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={audioSettings.muted ? 'Unmute audio' : 'Mute audio'}
              className="arcade-btn p-1.5 sm:p-2 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white cursor-pointer"
            >
              {audioSettings.muted ? (
                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-500" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handlePause}
              aria-label="Pause game"
              className="arcade-btn flex items-center gap-1 px-2 py-1.5 sm:px-3 sm:py-2 bg-amber-300 text-slate-950 font-arcade text-xs sm:text-sm font-bold cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Playable Canvas Stage */}
      <main className="flex-1 flex flex-col items-center justify-center px-1.5 py-1.5 sm:p-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] gap-2">
        {micDisconnectedWarning && (
          <div className="w-full max-w-5xl px-3 py-1.5 bg-amber-100 dark:bg-amber-950/60 border-2 border-amber-500 text-xs text-amber-950 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <span>{micError || 'Microphone unavailable — use Space, Up Arrow, or hold screen to climb.'}</span>
            <button
              type="button"
              onClick={() => onSelectControlMode('manual')}
              className="underline font-bold cursor-pointer"
            >
              Switch to Manual Mode
            </button>
          </div>
        )}

        {/* Active Level Live Mission Strip */}
        {activeLevel && (
          <div className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 bg-white/90 dark:bg-slate-900/90 border-2 border-slate-900 dark:border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => setShowMissionsDrawer((prev) => !prev)}
              className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white cursor-pointer"
            >
              <Target className="w-3.5 h-3.5 text-sky-500" />
              <span>
                Lv {activeLevel.id} · {arena.name} ({completedMissionsInLevel}/{activeLevel.missions.length} Missions)
              </span>
              {showMissionsDrawer ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            <div className="hidden sm:flex items-center gap-3 overflow-x-auto">
              {activeLevel.missions.map((m) => {
                const status = hud.missionStatuses.find((s) => s.id === m.id);
                const done = status?.completed ?? Boolean(progress.completedMissions[m.id]);
                const val = status?.current ?? 0;
                return (
                  <span
                    key={m.id}
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap ${
                      done
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {done && <Check className="w-3 h-3 stroke-[3]" />}
                    <span>{m.title}</span>
                    {!done && (
                      <span className="font-mono-tabular opacity-75">
                        ({Math.floor(val)}/{m.target})
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {activeLevel && showMissionsDrawer && (
          <div className="sm:hidden w-full max-w-5xl grid grid-cols-1 gap-1 px-2.5 py-2 bg-white dark:bg-slate-900 border-2 border-slate-900 dark:border-slate-700">
            {activeLevel.missions.map((m) => {
              const status = hud.missionStatuses.find((s) => s.id === m.id);
              const done = status?.completed ?? Boolean(progress.completedMissions[m.id]);
              const val = status?.current ?? 0;
              return (
                <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className={`flex items-center gap-1 font-semibold truncate ${done ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                    {done && <Check className="w-3 h-3 stroke-[3] shrink-0" />}
                    <span className="truncate">{m.title}</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-slate-500 shrink-0">
                    {done ? 'Done' : `${Math.floor(val)}/${m.target}`}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Canvas Frame */}
        <div className="w-full max-w-5xl flex items-center justify-center">
          <div
            style={{
              aspectRatio: `${stageWidth} / ${STAGE_HEIGHT}`,
              maxWidth: `min(100%, calc((100dvh - ${activeLevel ? 196 : 158}px) * ${stageWidth / STAGE_HEIGHT}))`,
            }}
            className="relative w-full arcade-panel overflow-hidden bg-sky-500 dark:bg-slate-900 touch-none"
            onPointerDown={startTouchClimb}
            onPointerUp={stopTouchClimb}
            onPointerLeave={stopTouchClimb}
            onPointerCancel={stopTouchClimb}
          >
            <canvas
              ref={canvasRef}
              width={stageWidth}
              height={STAGE_HEIGHT}
              className="w-full h-full block pixelated"
              aria-label="SkyScrambler gameplay canvas"
            />
          </div>
        </div>

        {/* Active Power-Up Timers */}
        {hud.activePowerUps.length > 0 && (
          <div className="w-full max-w-5xl flex flex-wrap items-center gap-2">
            {hud.activePowerUps.map((ap) => {
              const cfg = POWER_UPS_BY_ID[ap.id];
              return (
                <div
                  key={ap.id}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 border-2 border-slate-900 text-white text-[11px] font-bold font-mono-tabular ${cfg.badgeBg}`}
                >
                  <PowerUpIcon id={ap.id} className="w-3.5 h-3.5" />
                  <span>{cfg.shortName}</span>
                  <span>{cfg.durationSec > 0 ? `${ap.remainingSec.toFixed(1)}s` : 'READY'}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Control & Power-Up Activation Bar */}
        <div className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => onSelectControlMode(controlMode === 'voice' ? 'manual' : 'voice')}
              className="flex items-center gap-1.5 px-2.5 py-2 min-h-[42px] border-2 border-slate-900 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold shrink-0 cursor-pointer"
            >
              {controlMode === 'voice' ? (
                <Mic className="w-3.5 h-3.5 text-sky-500" />
              ) : (
                <Keyboard className="w-3.5 h-3.5 text-amber-500" />
              )}
              <span className="hidden sm:inline">{controlMode === 'voice' ? 'Voice + Keys' : 'Keys / Touch'}</span>
            </button>

            {ownedPowerUps.map((pu) => {
              const stock = progress.powerUpInventory[pu.id] ?? 0;
              const disabled = hud.phase !== 'flight';
              return (
                <button
                  key={pu.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleTriggerPowerUp(pu.id)}
                  title={`${pu.name}: ${pu.description}`}
                  className={`arcade-btn flex items-center gap-1 px-2.5 py-1.5 min-h-[42px] text-white text-xs font-bold shrink-0 ${pu.badgeBg} ${
                    disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <PowerUpIcon id={pu.id} className="w-4 h-4" />
                  <span className="hidden sm:inline">{pu.shortName}</span>
                  <span className="font-mono-tabular bg-slate-950/30 px-1 text-[10px]">
                    {stock}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onPointerDown={startTouchClimb}
            onPointerUp={stopTouchClimb}
            onPointerLeave={stopTouchClimb}
            onPointerCancel={stopTouchClimb}
            className={`arcade-btn flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 min-h-[44px] font-arcade text-sm sm:text-base font-bold touch-none cursor-pointer ${
              climbingTouch
                ? 'bg-emerald-400 text-slate-950'
                : 'bg-sky-500 text-white hover:bg-sky-400'
            }`}
          >
            <ArrowUp className="w-5 h-5" />
            <span>Hold to Climb</span>
          </button>
        </div>
      </main>

      {/* Pause Overlay */}
      <PauseModal
        open={hud.phase === 'paused'}
        sensitivity={sensitivity}
        onSensitivityChange={onSensitivityChange}
        audioSettings={audioSettings}
        onAudioChange={onAudioChange}
        onToggleMute={onToggleMute}
        onResume={handleResume}
        onRestart={() => handleRestart(levelId)}
        onMainMenu={handleMenu}
      />

      {/* Game Over / Mission Summary / Revive Overlay */}
      <GameOverScreen
        open={hud.phase === 'gameover'}
        score={hud.score}
        highScore={hud.highScore}
        isNewRecord={hud.isNewRecord}
        survivalSeconds={hud.survivalSeconds}
        missilesDodged={hud.missilesDodged}
        runCoins={hud.runCoins}
        xpEarned={estimatedXpDisplay}
        totalCoins={progress.coins}
        totalXp={progress.xp}
        hasRevivedThisRun={hud.hasRevivedThisRun}
        difficulty={difficulty}
        activeLevelId={hud.activeLevelId}
        levelCompletedThisRun={hud.levelCompletedThisRun}
        missionsCompletedThisRun={hud.missionsCompletedThisRun}
        crashMessage={hud.crashMessage}
        onRevive={handleRevive}
        onRetry={() => handleRestart(levelId)}
        onNextLevel={handleNextLevel}
        onOpenLevels={handleOpenLevels}
        onMainMenu={handleMenu}
      />
    </div>
  );
};
