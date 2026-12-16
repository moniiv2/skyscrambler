import React, { useState } from 'react';
import { RotateCcw, Home, Trophy, Heart } from 'lucide-react';
import { DIFFICULTIES } from '../config/difficulties';
import { ECONOMY_CONFIG } from '../config/economy';
import { DifficultyId } from '../types/game';
import { CoinBadge, PixelCoinIcon } from './CoinBadge';

interface GameOverScreenProps {
  open: boolean;
  score: number;
  highScore: number;
  isNewRecord: boolean;
  survivalSeconds: number;
  missilesDodged: number;
  runCoins: number;
  totalCoins: number;
  hasRevivedThisRun: boolean;
  difficulty: DifficultyId;
  crashMessage: string;
  onRevive: () => boolean;
  onRetry: () => void;
  onMainMenu: () => void;
}

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const GameOverScreen: React.FC<GameOverScreenProps> = ({
  open,
  score,
  highScore,
  isNewRecord,
  survivalSeconds,
  missilesDodged,
  runCoins,
  totalCoins,
  hasRevivedThisRun,
  difficulty,
  crashMessage,
  onRevive,
  onRetry,
  onMainMenu,
}) => {
  const [reviveLocked, setReviveLocked] = useState(false);

  if (!open) return null;

  const tier = DIFFICULTIES[difficulty];
  const reviveCost = ECONOMY_CONFIG.reviveCost;
  const canAffordRevive = totalCoins >= reviveCost;
  const reviveAvailable = !hasRevivedThisRun && !reviveLocked;

  const handleReviveClick = () => {
    if (!reviveAvailable || !canAffordRevive) return;
    setReviveLocked(true);
    const ok = onRevive();
    if (!ok) {
      setReviveLocked(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/80 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="arcade-panel w-full max-w-md bg-white dark:bg-slate-900 p-5 sm:p-6 text-slate-900 dark:text-slate-100 space-y-4 sm:space-y-5">
        <div className="text-center space-y-1.5 border-b-2 border-slate-200 dark:border-slate-800 pb-3.5">
          <h2
            id="gameover-title"
            className="font-arcade text-3xl sm:text-4xl font-bold text-rose-600 dark:text-rose-400"
          >
            Crash Landing!
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {crashMessage}
          </p>
          {isNewRecord && (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 pt-0.5">
              <Trophy className="w-4 h-4" />
              <span>New High Score on {tier.name}!</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="p-3 bg-slate-100 dark:bg-slate-800 border-2 border-slate-900 dark:border-slate-700">
            <div className="text-xs text-slate-500 dark:text-slate-400">Final Score</div>
            <div className="font-arcade text-2xl sm:text-3xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
              {score}
            </div>
          </div>

          <div className="p-3 bg-slate-100 dark:bg-slate-800 border-2 border-slate-900 dark:border-slate-700">
            <div className="text-xs text-slate-500 dark:text-slate-400">Survival Time</div>
            <div className="font-arcade text-2xl sm:text-3xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
              {formatTime(survivalSeconds)}
            </div>
          </div>
        </div>

        {/* Coins Earned & Balance */}
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-amber-50 dark:bg-slate-800/80 border-2 border-slate-900 dark:border-slate-700">
          <div className="text-xs text-slate-700 dark:text-slate-300">
            Run Coins:{' '}
            <span className="font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
              +{runCoins}
            </span>
          </div>
          <CoinBadge coins={totalCoins} label="Total:" />
        </div>

        {/* Revive Option */}
        <div className="p-3.5 border-2 border-slate-900 dark:border-slate-700 bg-sky-50 dark:bg-slate-800/60 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-arcade text-lg font-bold text-slate-900 dark:text-white">
              <Heart className="w-4 h-4 text-rose-500 fill-current" />
              <span>Emergency Revive</span>
            </div>
            <CoinBadge coins={reviveCost} size="sm" />
          </div>

          {hasRevivedThisRun ? (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Revive already used this flight. Start a fresh sortie to try again.
            </p>
          ) : canAffordRevive ? (
            <>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Restore {ECONOMY_CONFIG.reviveHeartsRestored} hearts with a brief shield and keep your current score.
              </p>
              <button
                type="button"
                disabled={!reviveAvailable}
                onClick={handleReviveClick}
                className="arcade-btn w-full flex items-center justify-center gap-2 py-2.5 min-h-[44px] bg-amber-300 hover:bg-amber-200 text-slate-950 font-arcade text-lg font-bold cursor-pointer"
              >
                <PixelCoinIcon size={18} />
                <span>Revive Now ({reviveCost} Coins)</span>
              </button>
            </>
          ) : (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Need {reviveCost - totalCoins} more coins to revive ({totalCoins}/{reviveCost}).
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span>{tier.name} · {tier.subtitle}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{missilesDodged} Missiles Dodged</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">Best: {highScore}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              setReviveLocked(false);
              onRetry();
            }}
            className="arcade-btn flex items-center justify-center gap-2 py-3 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-arcade text-xl font-bold cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Retry</span>
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="arcade-btn flex items-center justify-center gap-2 py-3 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-arcade text-xl font-bold cursor-pointer"
          >
            <Home className="w-5 h-5" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
