import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Lock, Sparkles, Sun, Moon } from 'lucide-react';
import { PLANE_SKINS } from '../config/skins';
import { drawCloudSprite, drawPlayerSprite } from '../game/pixelSprites';
import { PlaneSkinId, PlayerProgress, ThemeMode } from '../types/game';
import { CoinBadge, PixelCoinIcon } from './CoinBadge';

interface SkinPreviewCanvasProps {
  skinId: PlaneSkinId;
  theme: ThemeMode;
}

const SkinPreviewCanvas: React.FC<SkinPreviewCanvasProps> = ({ skinId, theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let t = 0;
    let last = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      const isDark = theme === 'dark';
      ctx.imageSmoothingEnabled = false;

      const bands = isDark
        ? ['#090D1F', '#172554', '#1E1B4B']
        : ['#0284C7', '#0EA5E9', '#7DD3FC'];
      const bandH = Math.ceil(96 / bands.length);
      for (let i = 0; i < bands.length; i++) {
        ctx.fillStyle = bands[i];
        ctx.fillRect(0, i * bandH, 240, bandH + 1);
      }

      const cloudX = 240 - ((t * 32) % 320);
      drawCloudSprite(ctx, cloudX, 14, 2, isDark);

      const propFrame = Math.floor(t * 16);
      const bobY = 26 + Math.sin(t * 3.1) * 6;
      const tilt = Math.cos(t * 3.1) * 0.06;
      drawPlayerSprite(ctx, 84, bobY, 4, propFrame, tilt, skinId);

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [skinId, theme]);

  return (
    <div className="border-2 border-slate-900 dark:border-slate-700 overflow-hidden bg-sky-500">
      <canvas
        ref={canvasRef}
        width={240}
        height={96}
        className="w-full h-auto block pixelated"
        aria-hidden="true"
      />
    </div>
  );
};

interface ShopScreenProps {
  progress: PlayerProgress;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onPurchaseSkin: (skinId: PlaneSkinId) => { ok: boolean; reason?: string };
  onEquipSkin: (skinId: PlaneSkinId) => void;
  onBack: () => void;
}

export const ShopScreen: React.FC<ShopScreenProps> = ({
  progress,
  theme,
  onToggleTheme,
  onPurchaseSkin,
  onEquipSkin,
  onBack,
}) => {
  const [feedback, setFeedback] = useState<{ skinId: PlaneSkinId; text: string } | null>(null);
  const [busySkinId, setBusySkinId] = useState<PlaneSkinId | null>(null);

  const handleAction = (skinId: PlaneSkinId, owned: boolean) => {
    if (busySkinId) return;
    setBusySkinId(skinId);
    try {
      if (owned) {
        onEquipSkin(skinId);
        setFeedback({ skinId, text: 'Equipped!' });
      } else {
        const result = onPurchaseSkin(skinId);
        setFeedback({
          skinId,
          text: result.ok ? 'Unlocked & Equipped!' : result.reason ?? 'Not enough coins',
        });
      }
    } finally {
      setBusySkinId(null);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-sky-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar */}
      <header className="w-full border-b-3 border-slate-900 dark:border-slate-800 bg-white dark:bg-slate-900 pt-[env(safe-area-inset-top)]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onBack}
              className="arcade-btn flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Menu</span>
            </button>

            <h1 className="font-arcade text-xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Plane Hangar
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 ml-auto">
            <div className="px-2.5 py-1.5 border-2 border-slate-900 dark:border-slate-700 bg-amber-50 dark:bg-slate-800">
              <CoinBadge coins={progress.coins} label="Coins:" />
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="arcade-btn p-2 bg-amber-300 dark:bg-slate-800 text-slate-950 dark:text-amber-300 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Skin Catalog */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-8 pb-[max(2rem,env(safe-area-inset-bottom))] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-arcade text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Unlock Pixel Airplane Skins
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Collect gold coins during flights to unlock custom aircraft liveries. All planes keep identical speed, climb physics, and hitboxes.
            </p>
          </div>

          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 shrink-0">
            {progress.ownedSkins.length} / {PLANE_SKINS.length} Unlocked
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {PLANE_SKINS.map((skin) => {
            const owned = progress.ownedSkins.includes(skin.id);
            const equipped = progress.equippedSkin === skin.id;
            const affordable = progress.coins >= skin.price;
            const showFeedback = feedback?.skinId === skin.id ? feedback.text : null;

            return (
              <article
                key={skin.id}
                className={`arcade-panel bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3.5 transition-transform duration-150 ${
                  equipped ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-sky-50 dark:ring-offset-slate-950' : ''
                }`}
              >
                <div className="space-y-3">
                  <SkinPreviewCanvas skinId={skin.id} theme={theme} />

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-arcade text-xl font-bold text-slate-900 dark:text-white leading-tight">
                        {skin.name}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                        {skin.tagline}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      {equipped ? (
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          Equipped
                        </span>
                      ) : owned ? (
                        <span className="text-xs font-bold text-sky-600 dark:text-sky-400">
                          Owned
                        </span>
                      ) : (
                        <CoinBadge coins={skin.price} size="sm" />
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {showFeedback && (
                    <div className="flex items-center justify-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{showFeedback}</span>
                    </div>
                  )}

                  {equipped ? (
                    <button
                      type="button"
                      disabled
                      className="arcade-btn w-full flex items-center justify-center gap-1.5 py-2.5 min-h-[44px] bg-emerald-400 text-slate-950 font-arcade text-base font-bold opacity-95 cursor-default"
                    >
                      <Check className="w-4 h-4" />
                      <span>Equipped</span>
                    </button>
                  ) : owned ? (
                    <button
                      type="button"
                      onClick={() => handleAction(skin.id, true)}
                      className="arcade-btn w-full flex items-center justify-center gap-1.5 py-2.5 min-h-[44px] bg-sky-500 hover:bg-sky-400 text-white font-arcade text-base font-bold cursor-pointer"
                    >
                      <span>Equip Skin</span>
                    </button>
                  ) : affordable ? (
                    <button
                      type="button"
                      onClick={() => handleAction(skin.id, false)}
                      className="arcade-btn w-full flex items-center justify-center gap-2 py-2.5 min-h-[44px] bg-amber-300 hover:bg-amber-200 text-slate-950 font-arcade text-base font-bold cursor-pointer"
                    >
                      <PixelCoinIcon size={16} />
                      <span>Buy · {skin.price}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="w-full flex items-center justify-center gap-1.5 py-2.5 min-h-[44px] border-2 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-arcade text-sm font-bold cursor-not-allowed"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Need {skin.price - progress.coins} More</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </main>
    </div>
  );
};
