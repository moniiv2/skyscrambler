import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Lock,
  Sparkles,
  Plane,
  Shield,
  ArrowLeftRight,
  Zap,
} from 'lucide-react';
import { EXCHANGE_PACKS } from '../config/economy';
import { POWER_UPS } from '../config/powerUps';
import { PLANE_SKINS } from '../config/skins';
import { drawCloudSprite, drawPlayerSprite } from '../game/pixelSprites';
import { PlaneSkinId, PlayerProgress, PowerUpId, ThemeMode } from '../types/game';
import { CoinBadge, PixelCoinIcon, XpBadge } from './CoinBadge';
import { PowerUpIcon } from './PowerUpIcon';

type ShopTab = 'skins' | 'powerups' | 'exchange';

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
  onPurchaseSkin: (skinId: PlaneSkinId) => { ok: boolean; reason?: string };
  onEquipSkin: (skinId: PlaneSkinId) => void;
  onPurchasePowerUp: (
    powerUpId: PowerUpId,
    currency: 'coins' | 'xp'
  ) => { ok: boolean; reason?: string };
  onPurchaseExchangePack: (packId: string) => { ok: boolean; reason?: string };
}

export const ShopScreen: React.FC<ShopScreenProps> = ({
  progress,
  theme,
  onPurchaseSkin,
  onEquipSkin,
  onPurchasePowerUp,
  onPurchaseExchangePack,
}) => {
  const [activeTab, setActiveTab] = useState<ShopTab>('skins');
  const [feedback, setFeedback] = useState<{ key: string; text: string; ok: boolean } | null>(null);

  const showToast = (key: string, text: string, ok: boolean) => {
    setFeedback({ key, text, ok });
  };

  const handleSkinAction = (skinId: PlaneSkinId, owned: boolean) => {
    if (owned) {
      onEquipSkin(skinId);
      showToast(`skin_${skinId}`, 'Equipped!', true);
    } else {
      const result = onPurchaseSkin(skinId);
      showToast(
        `skin_${skinId}`,
        result.ok ? 'Unlocked & Equipped!' : result.reason ?? 'Not enough coins',
        result.ok
      );
    }
  };

  const handleBuyPowerUp = (id: PowerUpId, currency: 'coins' | 'xp') => {
    const result = onPurchasePowerUp(id, currency);
    showToast(
      `pu_${id}`,
      result.ok ? 'Added to flight bag!' : result.reason ?? 'Not enough funds',
      result.ok
    );
  };

  const handleExchange = (packId: string) => {
    const result = onPurchaseExchangePack(packId);
    showToast(
      `ex_${packId}`,
      result.ok ? 'Exchange complete!' : result.reason ?? 'Not enough funds',
      result.ok
    );
  };

  const tabs: { id: ShopTab; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'skins', label: 'Aircraft Skins', Icon: Plane },
    { id: 'powerups', label: 'Power-Ups', Icon: Shield },
    { id: 'exchange', label: 'XP & Coins', Icon: ArrowLeftRight },
  ];

  return (
    <main className="w-full max-w-6xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-10 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-arcade text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Hangar Shop
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Spend Coins & XP earned in flight on cosmetic plane skins, tactical power-ups, or currency swaps.
          </p>
        </div>

        <div className="flex items-center gap-3 px-3 py-1.5 border-2 border-slate-900 dark:border-slate-700 bg-amber-50 dark:bg-slate-800 shrink-0 self-start sm:self-auto">
          <CoinBadge coins={progress.coins} label="Coins:" />
          <span className="h-4 w-px bg-slate-300 dark:bg-slate-600" aria-hidden="true" />
          <XpBadge xp={progress.xp} />
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1">
        {tabs.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveTab(id);
                setFeedback(null);
              }}
              className={`arcade-btn flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] text-xs sm:text-sm font-arcade font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-sky-500 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Skins Tab */}
      {activeTab === 'skins' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>All skins keep identical flight physics and hitboxes.</span>
            <span className="font-semibold">
              {progress.ownedSkins.length} / {PLANE_SKINS.length} Unlocked
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {PLANE_SKINS.map((skin) => {
              const owned = progress.ownedSkins.includes(skin.id);
              const equipped = progress.equippedSkin === skin.id;
              const affordable = progress.coins >= skin.price;
              const msg = feedback?.key === `skin_${skin.id}` ? feedback : null;

              return (
                <article
                  key={skin.id}
                  className={`arcade-panel bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3.5 ${
                    equipped ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-sky-50 dark:ring-offset-slate-950' : ''
                  }`}
                >
                  <div className="space-y-3">
                    <SkinPreviewCanvas skinId={skin.id} theme={theme} />

                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-arcade text-xl font-bold text-slate-900 dark:text-white leading-tight">
                          {skin.name}
                        </h2>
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
                    {msg && (
                      <div
                        className={`flex items-center justify-center gap-1 text-xs font-semibold ${
                          msg.ok
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{msg.text}</span>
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
                        onClick={() => handleSkinAction(skin.id, true)}
                        className="arcade-btn w-full flex items-center justify-center gap-1.5 py-2.5 min-h-[44px] bg-sky-500 hover:bg-sky-400 text-white font-arcade text-base font-bold cursor-pointer"
                      >
                        <span>Equip Skin</span>
                      </button>
                    ) : affordable ? (
                      <button
                        type="button"
                        onClick={() => handleSkinAction(skin.id, false)}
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
        </section>
      )}

      {/* Power-Ups Tab */}
      {activeTab === 'powerups' && (
        <section className="space-y-3">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Owned power-ups appear in the bottom toolbar during flights — tap any item to trigger it live in the air.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {POWER_UPS.map((pu) => {
              const stock = progress.powerUpInventory[pu.id] ?? 0;
              const canCoins = progress.coins >= pu.priceCoins;
              const canXp = pu.priceXp ? progress.xp >= pu.priceXp : false;
              const msg = feedback?.key === `pu_${pu.id}` ? feedback : null;

              return (
                <article
                  key={pu.id}
                  className="arcade-panel bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3.5"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-10 h-10 border-2 border-slate-900 dark:border-slate-700 flex items-center justify-center text-white shrink-0 ${pu.badgeBg}`}
                        >
                          <PowerUpIcon id={pu.id} className="w-5 h-5" />
                        </div>
                        <div>
                          <h2 className="font-arcade text-xl font-bold text-slate-900 dark:text-white leading-tight">
                            {pu.name}
                          </h2>
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {pu.durationSec > 0 ? `${pu.durationSec}s Active` : 'Instant / 1 Charge'}
                          </div>
                        </div>
                      </div>

                      <div className="px-2 py-0.5 border-2 border-slate-900 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-xs font-mono-tabular font-bold shrink-0">
                        x{stock}
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {pu.description}
                    </p>
                    <div className="text-[11px] font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-slate-800/80 border border-sky-200 dark:border-slate-700 px-2.5 py-1.5">
                      {pu.effectPreview}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {msg && (
                      <div
                        className={`text-center text-xs font-semibold ${
                          msg.ok
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {msg.text}
                      </div>
                    )}

                    <div className={`grid gap-2 ${pu.priceXp ? 'grid-cols-2' : 'grid-cols-1'}`}>
                      <button
                        type="button"
                        disabled={!canCoins || stock >= 99}
                        onClick={() => handleBuyPowerUp(pu.id, 'coins')}
                        className={`arcade-btn flex items-center justify-center gap-1.5 py-2.5 min-h-[42px] font-arcade text-sm font-bold ${
                          canCoins && stock < 99
                            ? 'bg-amber-300 hover:bg-amber-200 text-slate-950 cursor-pointer'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-500 cursor-not-allowed opacity-70'
                        }`}
                      >
                        <PixelCoinIcon size={15} />
                        <span>{pu.priceCoins}</span>
                      </button>

                      {pu.priceXp && (
                        <button
                          type="button"
                          disabled={!canXp || stock >= 99}
                          onClick={() => handleBuyPowerUp(pu.id, 'xp')}
                          className={`arcade-btn flex items-center justify-center gap-1 py-2.5 min-h-[42px] font-arcade text-sm font-bold ${
                            canXp && stock < 99
                              ? 'bg-violet-500 hover:bg-violet-400 text-white cursor-pointer'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-500 cursor-not-allowed opacity-70'
                          }`}
                        >
                          <Zap className="w-3.5 h-3.5 fill-current" />
                          <span>{pu.priceXp} XP</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* XP & Coins Exchange Tab */}
      {activeTab === 'exchange' && (
        <section className="space-y-3">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Optional hangar conversions between Coins and XP — balanced so you can tailor rewards to skins or power-ups.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {EXCHANGE_PACKS.map((pack) => {
              const have = pack.costCurrency === 'coins' ? progress.coins : progress.xp;
              const affordable = have >= pack.costAmount;
              const msg = feedback?.key === `ex_${pack.id}` ? feedback : null;

              return (
                <article
                  key={pack.id}
                  className="arcade-panel bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3.5"
                >
                  <div className="space-y-2">
                    <h2 className="font-arcade text-xl font-bold text-slate-900 dark:text-white">
                      {pack.name}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {pack.description}
                    </p>
                    <div className="flex items-center gap-3 p-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-900 dark:border-slate-700">
                      <div className="flex-1 text-center">
                        <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Spend
                        </div>
                        <div className="mt-0.5 flex justify-center">
                          {pack.costCurrency === 'coins' ? (
                            <CoinBadge coins={pack.costAmount} />
                          ) : (
                            <XpBadge xp={pack.costAmount} />
                          )}
                        </div>
                      </div>
                      <ArrowLeftRight className="w-4 h-4 text-slate-400 shrink-0" />
                      <div className="flex-1 text-center">
                        <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Receive
                        </div>
                        <div className="mt-0.5 flex justify-center">
                          {pack.rewardCurrency === 'coins' ? (
                            <CoinBadge coins={pack.rewardAmount} />
                          ) : (
                            <XpBadge xp={pack.rewardAmount} />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {msg && (
                      <div
                        className={`text-center text-xs font-semibold ${
                          msg.ok
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {msg.text}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => handleExchange(pack.id)}
                      className={`arcade-btn w-full py-2.5 min-h-[44px] font-arcade text-base font-bold ${
                        affordable
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-500 cursor-not-allowed opacity-75'
                      }`}
                    >
                      {affordable
                        ? `Exchange for +${pack.rewardAmount} ${pack.rewardCurrency.toUpperCase()}`
                        : `Need ${pack.costAmount - have} more ${pack.costCurrency.toUpperCase()}`}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
};
