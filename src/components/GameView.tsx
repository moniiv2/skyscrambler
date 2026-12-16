import React, { useEffect, useRef, useState } from 'react';
import { Pause, Volume2, VolumeX, ArrowUp, Sun, Moon, Mic, Keyboard } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { voiceDetector } from '../audio/voiceDetector';
import { DIFFICULTIES } from '../config/difficulties';
import { SkyScramblerEngine, STAGE_HEIGHT, STAGE_WIDTH } from '../game/engine';
import {
  AudioSettings,
  ControlMode,
  DifficultyId,
  HudSnapshot,
  MicStatus,
  PlaneSkinId,
  ThemeMode,
} from '../types/game';
import { PixelCoinIcon } from './CoinBadge';
import { GameOverScreen } from './GameOverScreen';
import { PauseModal } from './PauseModal';
import { PixelHeart } from './PixelHeart';
import { VoiceMeter } from './VoiceMeter';

interface GameViewProps {
  difficulty: DifficultyId;
  theme: ThemeMode;
  onToggleTheme: () => void;
  controlMode: ControlMode;
  onSelectControlMode: (mode: ControlMode) => void;
  skinId: PlaneSkinId;
  totalCoins: number;
  onCoinCollected: (amount: number) => void;
  onSpendReviveCoins: () => boolean;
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
  theme,
  onToggleTheme,
  controlMode,
  onSelectControlMode,
  skinId,
  totalCoins,
  onCoinCollected,
  onSpendReviveCoins,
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

  const [climbingTouch, setClimbingTouch] = useState(false);
  const [stageWidth, setStageWidth] = useState<number>(() => getResponsiveStageWidth());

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
      skinId,
      stageWidth: initialWidth,
      onHudUpdate: (snapshot) => setHud(snapshot),
      onCoinCollected: (amount) => onCoinCollectedRef.current(amount),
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

  // Adapt canvas logical width on mobile portrait vs landscape / desktop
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

  // Keep engine synced with theme, controlMode & skin changes
  useEffect(() => {
    engineRef.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    engineRef.current?.setControlMode(controlMode);
  }, [controlMode]);

  useEffect(() => {
    engineRef.current?.setSkin(skinId);
  }, [skinId]);

  // Keyboard & Tab visibility handlers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (engineRef.current?.getPhase() === 'flight' || engineRef.current?.getPhase() === 'takeoff') {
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

  const handleRestart = () => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    soundEngine.stopMusic();
    voiceDetector.unlockFromGesture();
    void voiceDetector.ensureRunning();
    engineRef.current?.reset(difficulty);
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

  const tier = DIFFICULTIES[difficulty];
  const micDisconnectedWarning =
    controlMode === 'voice' &&
    (micStatus === 'denied' ||
      micStatus === 'unavailable' ||
      micStatus === 'insecure' ||
      micStatus === 'disconnected' ||
      micStatus === 'error');

  return (
    <div className="min-h-[100dvh] flex flex-col bg-sky-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 select-none">
      {/* Unobtrusive Top Arcade HUD */}
      <header className="w-full border-b-3 border-slate-900 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 sm:px-5 pt-[max(0.375rem,env(safe-area-inset-top))] pb-1.5 sm:py-2">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 sm:gap-4">
          {/* Hearts & Difficulty */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className="flex items-center gap-1"
              aria-label={`Health: ${hud.hearts} of ${hud.maxHearts} hearts`}
            >
              {Array.from({ length: hud.maxHearts }).map((_, idx) => (
                <PixelHeart
                  key={idx}
                  filled={idx < hud.hearts}
                  size={24}
                  className="w-5 h-5 sm:w-6 sm:h-6"
                />
              ))}
              <span className="ml-0.5 sm:ml-1 font-mono-tabular text-xs font-bold text-slate-700 dark:text-slate-300">
                {hud.hearts}/{hud.maxHearts}
              </span>
            </div>

            <span className="hidden md:inline text-xs font-semibold text-slate-600 dark:text-slate-400">
              {tier.name} · {hud.speedMultiplier.toFixed(2)}x
            </span>
          </div>

          {/* Score, Coins & Timer */}
          <div className="flex items-center gap-3 sm:gap-5">
            <div className="text-center">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Score
              </div>
              <div className="font-arcade text-lg sm:text-2xl font-bold font-mono-tabular leading-none">
                {hud.score}
              </div>
            </div>

            <div className="text-center">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Coins
              </div>
              <div className="flex items-center justify-center gap-1 font-arcade text-lg sm:text-2xl font-bold font-mono-tabular leading-none text-amber-600 dark:text-amber-400">
                <PixelCoinIcon size={15} className="sm:w-4 sm:h-4" />
                <span>{hud.runCoins}</span>
              </div>
            </div>

            <div className="text-center">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Time
              </div>
              <div className="font-arcade text-lg sm:text-2xl font-bold font-mono-tabular leading-none">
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
      <main className="flex-1 flex flex-col items-center justify-center px-1.5 py-1.5 sm:p-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] gap-2 sm:gap-3">
        {micDisconnectedWarning && (
          <div className="w-full max-w-5xl px-3 py-2 bg-amber-100 dark:bg-amber-950/60 border-2 border-amber-500 text-xs text-amber-950 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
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

        <div className="w-full max-w-5xl flex items-center justify-center">
          <div
            style={{
              aspectRatio: `${stageWidth} / ${STAGE_HEIGHT}`,
              maxWidth: `min(100%, calc((100dvh - 152px) * ${stageWidth / STAGE_HEIGHT}))`,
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

        {/* Bottom Accessible Control Bar for Touch & Quick Mode Switch */}
        <div className="w-full max-w-5xl flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <button
              type="button"
              onClick={() => onSelectControlMode(controlMode === 'voice' ? 'manual' : 'voice')}
              className="flex items-center gap-1.5 px-2.5 py-2 sm:py-1.5 min-h-[44px] sm:min-h-0 border-2 border-slate-900 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold cursor-pointer"
            >
              {controlMode === 'voice' ? <Mic className="w-3.5 h-3.5 text-sky-500" /> : <Keyboard className="w-3.5 h-3.5 text-amber-500" />}
              <span>{controlMode === 'voice' ? 'Mode: Voice + Keys' : 'Mode: Keys / Touch'}</span>
            </button>
            <span className="hidden md:inline text-slate-600 dark:text-slate-400">
              Hum to rise · Stop to descend · Space / Up Arrow / Hold screen also climbs · P to pause
            </span>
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
        onRestart={handleRestart}
        onMainMenu={handleMenu}
      />

      {/* Game Over / Revive Overlay */}
      <GameOverScreen
        open={hud.phase === 'gameover'}
        score={hud.score}
        highScore={hud.highScore}
        isNewRecord={hud.isNewRecord}
        survivalSeconds={hud.survivalSeconds}
        missilesDodged={hud.missilesDodged}
        runCoins={hud.runCoins}
        totalCoins={totalCoins}
        hasRevivedThisRun={hud.hasRevivedThisRun}
        difficulty={difficulty}
        crashMessage={hud.crashMessage}
        onRevive={handleRevive}
        onRetry={handleRestart}
        onMainMenu={handleMenu}
      />
    </div>
  );
};
