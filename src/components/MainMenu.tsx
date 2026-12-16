import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  HelpCircle,
  Sun,
  Moon,
  Mic,
  Keyboard,
  Trophy,
  Palette,
} from 'lucide-react';
import { DIFFICULTY_LIST } from '../config/difficulties';
import { PLANE_SKINS_BY_ID } from '../config/skins';
import { loadHighScore } from '../game/engine';
import { drawCloudSprite, drawEnemySprite, drawPlayerSprite } from '../game/pixelSprites';
import {
  AudioSettings,
  ControlMode,
  DifficultyId,
  MicStatus,
  PlayerProgress,
  ThemeMode,
} from '../types/game';
import { CoinBadge } from './CoinBadge';
import { PixelPlaneLogo } from './PixelPlaneLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { SoundControls } from './SoundControls';
import { VoiceMeter } from './VoiceMeter';

interface MainMenuProps {
  difficulty: DifficultyId;
  onSelectDifficulty: (id: DifficultyId) => void;
  controlMode: ControlMode;
  onSelectControlMode: (mode: ControlMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  micStatus: MicStatus;
  micError: string;
  voiceLevel: number;
  voiceThreshold: number;
  voiceActive: boolean;
  sensitivity: number;
  onSensitivityChange: (value: number) => void;
  onRequestMic: () => void;
  audioSettings: AudioSettings;
  onAudioChange: (partial: Partial<AudioSettings>) => void;
  onToggleMute: () => void;
  onOpenHowToPlay: () => void;
  onOpenShop: () => void;
  onStartGame: () => void;
  progress: PlayerProgress;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  difficulty,
  onSelectDifficulty,
  controlMode,
  onSelectControlMode,
  theme,
  onToggleTheme,
  micStatus,
  micError,
  voiceLevel,
  voiceThreshold,
  voiceActive,
  sensitivity,
  onSensitivityChange,
  onRequestMic,
  audioSettings,
  onAudioChange,
  onToggleMute,
  onOpenHowToPlay,
  onOpenShop,
  onStartGame,
  progress,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [starting, setStarting] = useState(false);
  const equippedSkin = PLANE_SKINS_BY_ID[progress.equippedSkin] ?? PLANE_SKINS_BY_ID.classic;

  // Live animated pixel-art sky banner on menu
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let t = 0;
    let last = performance.now();

    const renderPreview = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      const isDark = theme === 'dark';
      ctx.imageSmoothingEnabled = false;

      // Sky bands
      const bands = isDark
        ? ['#090D1F', '#172554', '#1E1B4B', '#312E81']
        : ['#0284C7', '#0EA5E9', '#38BDF8', '#7DD3FC'];
      const bandH = Math.ceil(180 / bands.length);
      for (let i = 0; i < bands.length; i++) {
        ctx.fillStyle = bands[i];
        ctx.fillRect(0, i * bandH, 420, bandH + 1);
      }

      // Clouds
      const c1 = 420 - ((t * 42) % 520);
      const c2 = 420 - (((t * 28) + 240) % 520);
      drawCloudSprite(ctx, c1, 24, 3, isDark);
      drawCloudSprite(ctx, c2, 95, 2, isDark);

      // Ground strip
      ctx.fillStyle = isDark ? '#065F46' : '#16A34A';
      ctx.fillRect(0, 162, 420, 18);

      // Animated planes
      const propFrame = Math.floor(t * 16);
      const playerY = 74 + Math.sin(t * 2.6) * 14;
      const enemyY = 48 + Math.cos(t * 2.1) * 16;
      drawPlayerSprite(
        ctx,
        56,
        playerY,
        3,
        propFrame,
        Math.cos(t * 2.6) * 0.08,
        progress.equippedSkin
      );
      drawEnemySprite(ctx, 300, enemyY, 3, propFrame, Math.sin(t * 2.1) * 0.06);

      rafId = window.requestAnimationFrame(renderPreview);
    };

    rafId = window.requestAnimationFrame(renderPreview);
    return () => window.cancelAnimationFrame(rafId);
  }, [theme, progress.equippedSkin]);

  const handlePlayClick = async () => {
    if (starting) return;
    setStarting(true);
    try {
      await onStartGame();
    } finally {
      setStarting(false);
    }
  };

  const highScores: Record<DifficultyId, number> = {
    easy: loadHighScore('easy'),
    medium: loadHighScore('medium'),
    hard: loadHighScore('hard'),
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-sky-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar */}
      <header className="w-full border-b-3 border-slate-900 dark:border-slate-800 bg-white dark:bg-slate-900 pt-[env(safe-area-inset-top)]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <PixelPlaneLogo size={32} className="sm:w-10 sm:h-10" />
            <span className="font-arcade text-xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              SkyScrambler
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 ml-auto">
            <PWAInstallButton />

            <button
              type="button"
              onClick={onOpenHowToPlay}
              className="arcade-btn flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm font-semibold bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">How to Play</span>
              <span className="sm:hidden">Rules</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="arcade-btn flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm font-semibold bg-amber-300 dark:bg-slate-800 text-slate-950 dark:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Hero & Launch Panel */}
          <section className="lg:col-span-7 arcade-panel bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <p className="text-xs sm:text-sm font-semibold text-sky-700 dark:text-sky-400">
                Voice-Activated Pixel Arcade Survival
              </p>
              <h1 className="font-arcade text-3xl sm:text-5xl font-bold leading-tight text-balance text-slate-900 dark:text-white">
                Fly With Your Voice. Dodge Every Missile.
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                Hum or speak into your microphone to climb through the clouds, lower your voice to descend, and survive three relentless sky chases with just three hearts.
              </p>
            </div>

            {/* Animated Pixel Arcade Preview */}
            <div className="border-3 border-slate-900 dark:border-sky-500 overflow-hidden bg-sky-500">
              <canvas
                ref={previewCanvasRef}
                width={420}
                height={180}
                className="w-full h-auto block pixelated"
                aria-label="Animated pixel airplane flying opposite an enemy interceptor"
              />
            </div>

            {/* Control Mode Switch */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Flight Control Mode
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onSelectControlMode('voice')}
                  className={`flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-bold border-2 border-slate-900 dark:border-slate-700 transition-colors cursor-pointer ${
                    controlMode === 'voice'
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Mic className="w-4 h-4 shrink-0" />
                  <span className="truncate">Voice + Keys</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectControlMode('manual')}
                  className={`flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-bold border-2 border-slate-900 dark:border-slate-700 transition-colors cursor-pointer ${
                    controlMode === 'manual'
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Keyboard className="w-4 h-4 shrink-0" />
                  <span className="truncate">Keyboard / Touch</span>
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {controlMode === 'voice'
                  ? 'Microphone permission will be requested when takeoff starts. Space, Up Arrow, and Touch also work anytime.'
                  : 'Fly silently using Space, W, Up Arrow, or press and hold on screen.'}
              </p>
            </div>

            {/* Equipped Skin & Coin Balance Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-2 border-slate-900 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs">
              <div className="text-slate-700 dark:text-slate-300">
                Plane:{' '}
                <span className="font-bold text-slate-900 dark:text-white">
                  {equippedSkin.name}
                </span>
              </div>
              <CoinBadge coins={progress.coins} label="Balance:" />
            </div>

            {/* Primary Play & Shop CTAs */}
            <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={handlePlayClick}
                disabled={starting}
                className="arcade-btn flex-1 flex items-center justify-center gap-2.5 px-6 py-4 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-arcade text-2xl font-bold tracking-wide cursor-pointer"
              >
                <Play className="w-6 h-6 fill-current" />
                <span>{starting ? 'Starting Engines...' : 'Play SkyScrambler'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenShop}
                className="arcade-btn flex items-center justify-center gap-2 px-5 py-4 bg-amber-300 hover:bg-amber-200 text-slate-950 font-arcade text-xl font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Palette className="w-5 h-5" />
                <span>Shop Skins</span>
              </button>
            </div>
          </section>

          {/* Right Column: Difficulty, Voice Calibration & Audio */}
          <aside className="lg:col-span-5 space-y-6">
            {/* Difficulty Selector */}
            <section className="arcade-panel bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-arcade text-xl font-bold text-slate-900 dark:text-white">
                  Select Difficulty
                </h2>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  3 Pilot Tiers
                </span>
              </div>

              <div className="space-y-2.5">
                {DIFFICULTY_LIST.map((tier) => {
                  const selected = tier.id === difficulty;
                  const best = highScores[tier.id];
                  const accentBorder = selected
                    ? tier.id === 'easy'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-600 dark:border-emerald-400'
                      : tier.id === 'medium'
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-600 dark:border-amber-400'
                        : 'bg-rose-50 dark:bg-rose-950/40 border-rose-600 dark:border-rose-400'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-300 dark:border-slate-700 hover:border-slate-900 dark:hover:border-slate-500';

                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => onSelectDifficulty(tier.id)}
                      className={`w-full text-left p-3.5 border-2 transition-colors cursor-pointer ${accentBorder}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-arcade text-lg font-bold text-slate-900 dark:text-white">
                          {tier.name} — {tier.subtitle}
                        </div>
                        <div className="flex items-center gap-1 text-xs font-mono-tabular font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                          <Trophy className="w-3.5 h-3.5 text-amber-500" />
                          <span>{best}</span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                        {tier.description}
                      </p>
                      <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {tier.bulletsSummary.join(' · ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Voice Calibration */}
            <section className="arcade-panel bg-white dark:bg-slate-900 p-5">
              <VoiceMeter
                micStatus={micStatus}
                errorMessage={micError}
                voiceLevel={voiceLevel}
                voiceThreshold={voiceThreshold}
                voiceActive={voiceActive}
                sensitivity={sensitivity}
                onSensitivityChange={onSensitivityChange}
                onRequestMic={onRequestMic}
              />
            </section>

            {/* Sound Settings */}
            <section className="arcade-panel bg-white dark:bg-slate-900 p-5">
              <SoundControls
                settings={audioSettings}
                onChange={onAudioChange}
                onToggleMute={onToggleMute}
              />
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
};
