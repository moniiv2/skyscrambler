import React, { useEffect, useRef } from 'react';
import {
  Play,
  Map,
  Target,
  Check,
  Mic,
  MicOff,
  Keyboard,
  Compass,
  ShoppingBag,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { ARENAS, getArenaForLevel } from '../config/arenas';
import { DIFFICULTIES } from '../config/difficulties';
import { getLevelById, TOTAL_MISSIONS_COUNT } from '../config/levels';
import { PLANE_SKINS_BY_ID } from '../config/skins';
import { drawCloudSprite, drawPlayerSprite } from '../game/pixelSprites';
import {
  ControlMode,
  DifficultyId,
  MicStatus,
  PlaneSkinId,
  PlayerProgress,
  ThemeMode,
} from '../types/game';
import { CoinBadge, XpBadge } from './CoinBadge';

interface HomeDashboardProps {
  progress: PlayerProgress;
  difficulty: DifficultyId;
  highScore: number;
  theme: ThemeMode;
  controlMode: ControlMode;
  micStatus: MicStatus;
  voiceLevel: number;
  voiceThreshold: number;
  voiceActive: boolean;
  onSelectControlMode: (mode: ControlMode) => void;
  onRequestMic: () => void;
  onPlayLevel: (levelId: number) => void;
  onPlayFreeFlight: () => void;
  onOpenLevels: () => void;
  onOpenMissions: () => void;
  onOpenShop: () => void;
}

interface ArenaSkyPreviewProps {
  arenaLevelId: number;
  skinId: PlaneSkinId;
  theme: ThemeMode;
}

const ArenaSkyPreview: React.FC<ArenaSkyPreviewProps> = ({ arenaLevelId, skinId, theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const arena = getArenaForLevel(arenaLevelId);
    let rafId = 0;
    let t = 0;
    let last = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      const palette = theme === 'dark' ? arena.nightPalette : arena.dayPalette;
      const w = canvas.width;
      const h = canvas.height;
      ctx.imageSmoothingEnabled = false;

      // Sky bands
      const bandH = Math.ceil(h / palette.skyBands.length);
      for (let i = 0; i < palette.skyBands.length; i++) {
        ctx.fillStyle = palette.skyBands[i];
        ctx.fillRect(0, i * bandH, w, bandH + 1);
      }

      // Stars for darker/neon/frontier arenas
      if (palette.starAlpha > 0.05) {
        ctx.fillStyle = '#FFFFFF';
        for (let i = 0; i < 20; i++) {
          const sx = (i * 47 + 13) % w;
          const sy = 8 + ((i * 29) % (h - 46));
          const twinkle = 0.5 + 0.5 * Math.sin(t * 2.5 + i);
          ctx.globalAlpha = palette.starAlpha * (0.4 + 0.6 * twinkle);
          ctx.fillRect(sx, sy, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
        }
        ctx.globalAlpha = 1;
      }

      // Neon gridlines effect
      if (arena.effect === 'neon_grid') {
        ctx.fillStyle = 'rgba(232, 121, 249, 0.25)';
        for (let gy = h - 38; gy < h; gy += 10) {
          ctx.fillRect(0, gy, w, 1);
        }
        const offset = Math.floor((t * 48) % 36);
        for (let gx = -offset; gx < w; gx += 36) {
          ctx.fillRect(gx, h - 38, 1, 38);
        }
      }

      // Clouds
      const c1 = w - ((t * 26) % (w + 140));
      const c2 = w - (((t * 18) + 210) % (w + 160));
      drawCloudSprite(ctx, c1, 18, 2, theme === 'dark');
      drawCloudSprite(ctx, c2, 54, 2, theme === 'dark');

      // Storm rain
      if (arena.effect === 'storm') {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
        for (let i = 0; i < 16; i++) {
          const rx = ((i * 39 - t * 140) % w + w) % w;
          const ry = ((i * 27 + t * 240) % h + h) % h;
          ctx.fillRect(rx, ry, 2, 9);
        }
      }

      // Ground strip
      ctx.fillStyle = palette.grassTop;
      ctx.fillRect(0, h - 18, w, 5);
      ctx.fillStyle = palette.grassBase;
      ctx.fillRect(0, h - 13, w, 13);

      // Player plane
      const bobY = 42 + Math.sin(t * 2.8) * 8;
      const tilt = Math.cos(t * 2.8) * 0.06;
      const propFrame = Math.floor(t * 16);
      drawPlayerSprite(ctx, Math.floor(w * 0.28), bobY, 4, propFrame, tilt, skinId);

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [arenaLevelId, skinId, theme]);

  return (
    <div className="border-2 border-slate-900 dark:border-slate-700 overflow-hidden bg-sky-500">
      <canvas
        ref={canvasRef}
        width={420}
        height={138}
        className="w-full h-auto block pixelated"
        aria-hidden="true"
      />
    </div>
  );
};

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  progress,
  difficulty,
  highScore,
  theme,
  controlMode,
  micStatus,
  voiceLevel,
  voiceThreshold,
  voiceActive,
  onSelectControlMode,
  onRequestMic,
  onPlayLevel,
  onPlayFreeFlight,
  onOpenLevels,
  onOpenMissions,
  onOpenShop,
}) => {
  const currentLevel = getLevelById(progress.currentLevel);
  const currentArena = getArenaForLevel(currentLevel.id);
  const skin = PLANE_SKINS_BY_ID[progress.equippedSkin];
  const tier = DIFFICULTIES[difficulty];

  const completedLevelsCount = progress.completedLevels.length;
  const completedMissionsCount = Object.values(progress.completedMissions).filter(Boolean).length;
  const levelPct = Math.round((completedLevelsCount / 100) * 100);
  const missionPct = Math.round((completedMissionsCount / Math.max(1, TOTAL_MISSIONS_COUNT)) * 100);
  const isCurrentCompleted = progress.completedLevels.includes(currentLevel.id);

  const micPercent = Math.min(100, Math.round(voiceLevel * 100));
  const thresholdPercent = Math.min(95, Math.max(5, Math.round(voiceThreshold * 100)));
  const isListening = micStatus === 'listening';

  return (
    <main className="w-full max-w-6xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-8 space-y-4 sm:space-y-6">
      {/* Primary Active Mission & Hangar Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left: Featured Level + Launch Controls */}
        <section className="lg:col-span-7 arcade-panel bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className={`text-xs font-bold uppercase tracking-wider ${currentArena.accentClass}`}>
                Arena {currentArena.index} · {currentArena.name}
              </div>
              <h1 className="font-arcade text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-tight mt-0.5">
                Level {currentLevel.id}: {currentLevel.name}
              </h1>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {tier.name} Mode
              </div>
              <div className="inline-flex items-center gap-1 text-xs font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
                <Trophy className="w-3.5 h-3.5" />
                <span>Best {highScore}</span>
              </div>
            </div>
          </div>

          <ArenaSkyPreview
            arenaLevelId={currentLevel.id}
            skinId={progress.equippedSkin}
            theme={theme}
          />

          {/* Current Level Missions Checklist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Level Missions
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                Bonus: +{currentLevel.bonusCoins} coins · +{currentLevel.bonusXp} XP
              </span>
            </div>

            <div className="space-y-2">
              {currentLevel.missions.map((mission) => {
                const done = Boolean(progress.completedMissions[mission.id]);
                const rawVal = progress.missionProgress[mission.id] ?? 0;
                const currentVal = done ? mission.target : Math.min(mission.target, rawVal);
                const pct = Math.min(100, Math.round((currentVal / Math.max(1, mission.target)) * 100));

                return (
                  <div
                    key={mission.id}
                    className={`p-2.5 border-2 transition-colors ${
                      done
                        ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : 'border-slate-900 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          className={`mt-0.5 w-4 h-4 shrink-0 border-2 flex items-center justify-center ${
                            done
                              ? 'bg-emerald-500 border-emerald-700 text-white'
                              : 'border-slate-400 dark:border-slate-500 bg-white dark:bg-slate-900'
                          }`}
                          aria-hidden="true"
                        >
                          {done && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-tight">
                            {mission.title}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                            {mission.description}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono-tabular font-bold">
                        <CoinBadge coins={mission.rewardCoins} size="sm" />
                        <XpBadge xp={mission.rewardXp} size="sm" />
                      </div>
                    </div>

                    {!done && (
                      <div className="mt-2 flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className="h-full bg-sky-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono-tabular text-slate-600 dark:text-slate-400 shrink-0">
                          {Math.floor(currentVal * 10) / 10} / {mission.target}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Primary Launch Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onPlayLevel(currentLevel.id)}
              className="sm:col-span-8 arcade-btn flex items-center justify-center gap-2 py-3.5 px-5 min-h-[52px] bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-arcade text-xl sm:text-2xl font-bold cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{isCurrentCompleted ? `Replay Level ${currentLevel.id}` : `Play Level ${currentLevel.id}`}</span>
            </button>
            <button
              type="button"
              onClick={onPlayFreeFlight}
              className="sm:col-span-4 arcade-btn flex items-center justify-center gap-1.5 py-3 px-3 min-h-[48px] bg-sky-500 hover:bg-sky-400 text-white font-arcade text-base font-bold cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              <span>Free Flight</span>
            </button>
          </div>
        </section>

        {/* Right: Quick Access + Progression + Voice Status */}
        <div className="lg:col-span-5 space-y-4 sm:space-y-5">
          {/* Quick Progression & Aircraft Card */}
          <section className="arcade-panel bg-white dark:bg-slate-900 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b-2 border-slate-200 dark:border-slate-800 pb-2.5">
              <h2 className="font-arcade text-xl font-bold text-slate-900 dark:text-white">
                Pilot Progress
              </h2>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {skin.name}
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-700 dark:text-slate-300">Levels Completed</span>
                  <span className="font-mono-tabular text-sky-600 dark:text-sky-400">
                    {completedLevelsCount} / 100 ({levelPct}%)
                  </span>
                </div>
                <div className="h-3 bg-slate-200 dark:bg-slate-800 border border-slate-900 dark:border-slate-600 overflow-hidden">
                  <div className="h-full bg-sky-500 transition-all" style={{ width: `${levelPct}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-700 dark:text-slate-300">Missions Cleared</span>
                  <span className="font-mono-tabular text-emerald-600 dark:text-emerald-400">
                    {completedMissionsCount} / {TOTAL_MISSIONS_COUNT} ({missionPct}%)
                  </span>
                </div>
                <div className="h-3 bg-slate-200 dark:bg-slate-800 border border-slate-900 dark:border-slate-600 overflow-hidden">
                  <div className="h-full bg-emerald-500 transition-all" style={{ width: `${missionPct}%` }} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={onOpenLevels}
                className="arcade-btn flex flex-col items-center justify-center gap-1 p-3 min-h-[68px] bg-sky-50 dark:bg-slate-800 hover:bg-sky-100 dark:hover:bg-slate-700 text-slate-900 dark:text-white cursor-pointer"
              >
                <Map className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <span className="font-arcade text-base font-bold leading-none">Levels</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {progress.highestUnlockedLevel}/100 Open
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenMissions}
                className="arcade-btn flex flex-col items-center justify-center gap-1 p-3 min-h-[68px] bg-emerald-50 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-slate-700 text-slate-900 dark:text-white cursor-pointer"
              >
                <Target className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <span className="font-arcade text-base font-bold leading-none">Missions</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {completedMissionsCount} Done
                </span>
              </button>
            </div>

            {/* Arenas Quick Indicator */}
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Arenas Unlocked ({progress.unlockedArenas.length} / {ARENAS.length})
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {ARENAS.map((arena) => {
                  const unlocked = progress.unlockedArenas.includes(arena.id);
                  const isCurrent = currentArena.id === arena.id;
                  return (
                    <button
                      key={arena.id}
                      type="button"
                      onClick={onOpenLevels}
                      title={`${arena.name} (L${arena.levelStart}–${arena.levelEnd})`}
                      className={`py-1.5 px-1 border-2 text-center transition-colors cursor-pointer ${
                        isCurrent
                          ? `${arena.lightBorderClass} bg-white dark:bg-slate-800`
                          : unlocked
                            ? 'border-slate-900 dark:border-slate-600 bg-slate-100 dark:bg-slate-800'
                            : 'border-slate-300 dark:border-slate-700 bg-slate-100/50 dark:bg-slate-900 opacity-50'
                      }`}
                    >
                      <div className={`font-arcade text-xs font-bold leading-none ${unlocked ? arena.accentClass : 'text-slate-400'}`}>
                        A{arena.index}
                      </div>
                      <div className="text-[9px] text-slate-500 dark:text-slate-400 mt-0.5 leading-none">
                        {arena.levelStart}-{arena.levelEnd}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Compact Voice Flight Check */}
          <section className="arcade-panel bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isListening ? (
                  <Mic className={`w-4 h-4 ${voiceActive ? 'text-emerald-500' : 'text-sky-500'}`} />
                ) : (
                  <MicOff className="w-4 h-4 text-slate-400" />
                )}
                <span className="font-arcade text-lg font-bold text-slate-900 dark:text-white">
                  Flight Control
                </span>
              </div>

              <button
                type="button"
                onClick={() => onSelectControlMode(controlMode === 'voice' ? 'manual' : 'voice')}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border-2 border-slate-900 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                {controlMode === 'voice' ? (
                  <>
                    <Mic className="w-3.5 h-3.5 text-sky-500" />
                    <span>Voice</span>
                  </>
                ) : (
                  <>
                    <Keyboard className="w-3.5 h-3.5 text-amber-500" />
                    <span>Keys / Touch</span>
                  </>
                )}
              </button>
            </div>

            {controlMode === 'voice' ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div
                    className="relative flex-1 h-4 bg-slate-200 dark:bg-slate-800 border-2 border-slate-900 dark:border-slate-600 overflow-hidden"
                    aria-label={`Live mic level ${micPercent}%`}
                  >
                    <div
                      className={`h-full ${voiceActive ? 'bg-emerald-500' : 'bg-sky-500'}`}
                      style={{ width: `${micPercent}%` }}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-rose-500"
                      style={{ left: `${thresholdPercent}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={onRequestMic}
                    className={`arcade-btn px-2.5 py-1 text-xs font-bold whitespace-nowrap cursor-pointer ${
                      isListening
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-sky-500 text-white hover:bg-sky-400'
                    }`}
                  >
                    {isListening ? 'Mic Live' : 'Enable Mic'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Hum to climb · Pause to descend · Space or Hold screen always works too.
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Using Keyboard / Touch mode. Hold Space, Up Arrow, or touch the screen to climb. Switch back to Voice anytime in Settings.
              </p>
            )}

            <button
              type="button"
              onClick={onOpenShop}
              className="arcade-btn w-full flex items-center justify-center gap-2 py-2 bg-amber-300 hover:bg-amber-200 text-slate-950 font-arcade text-base font-bold cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Open Hangar Shop</span>
              <Sparkles className="w-3.5 h-3.5" />
            </button>
          </section>
        </div>
      </div>
    </main>
  );
};
