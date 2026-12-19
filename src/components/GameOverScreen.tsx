import React, { useState } from 'react';
import {
  RotateCcw,
  Home,
  Trophy,
  Heart,
  Check,
  ArrowRight,
  Map,
} from 'lucide-react';
import { DIFFICULTIES } from '../config/difficulties';
import { ECONOMY_CONFIG } from '../config/economy';
import { CompletedMissionSummary, DifficultyId } from '../types/game';
import { CoinBadge, PixelCoinIcon, XpBadge } from './CoinBadge';

interface GameOverScreenProps {
  open: boolean;
  score: number;
  highScore: number;
  isNewRecord: boolean;
  survivalSeconds: number;
  missilesDodged: number;
  runCoins: number;
  xpEarned: number;
  totalCoins: number;
  totalXp: number;
  hasRevivedThisRun: boolean;
  difficulty: DifficultyId;
  activeLevelId: number | null;
  levelCompletedThisRun: boolean;
  missionsCompletedThisRun: CompletedMissionSummary[];
  crashMessage: string;
  onRevive: () => boolean;
  onRetry: () => void;
  onNextLevel?: () => void;
  onOpenLevels: () => void;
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
  xpEarned,
  totalCoins,
  totalXp,
  hasRevivedThisRun,
  difficulty,
  activeLevelId,
  levelCompletedThisRun,
  missionsCompletedThisRun,
  crashMessage,
  onRevive,
  onRetry,
  onNextLevel,
  onOpenLevels,
  onMainMenu,
}) => {
  const [reviveLocked, setReviveLocked] = useState(false);

  if (!open) return null;

  const tier = DIFFICULTIES[difficulty];
  const reviveCost = ECONOMY_CONFIG.reviveCost;
  const canAffordRevive = totalCoins >= reviveCost;
  const reviveAvailable = !hasRevivedThisRun && !reviveLocked;
  const canAdvanceLevel = Boolean(
    levelCompletedThisRun && activeLevelId && activeLevelId < 100 && onNextLevel
  );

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
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="arcade-panel w-full max-w-md bg-white dark:bg-slate-900 p-4 sm:p-6 text-slate-900 dark:text-slate-100 space-y-4 my-auto">
        <div className="text-center space-y-1 border-b-2 border-slate-200 dark:border-slate-800 pb-3">
          {levelCompletedThisRun && activeLevelId ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <Check className="w-4 h-4 stroke-[3]" />
              <span>Level {activeLevelId} Cleared!</span>
            </div>
          ) : activeLevelId ? (
            <div className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Level {activeLevelId} Sortie
            </div>
          ) : null}

          <h2
            id="gameover-title"
            className={`font-arcade text-3xl sm:text-4xl font-bold ${
              levelCompletedThisRun
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {levelCompletedThisRun ? 'Mission Complete!' : 'Crash Landing!'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {crashMessage}
          </p>
          {isNewRecord && (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 pt-0.5">
              <Trophy className="w-4 h-4" />
              <span>New High Score on {tier.name}!</span>
            </div>
          )}
        </div>

        {/* Score & Time */}
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="p-2.5 bg-slate-100 dark:bg-slate-800 border-2 border-slate-900 dark:border-slate-700">
            <div className="text-xs text-slate-500 dark:text-slate-400">Final Score</div>
            <div className="font-arcade text-2xl sm:text-3xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
              {score}
            </div>
          </div>

          <div className="p-2.5 bg-slate-100 dark:bg-slate-800 border-2 border-slate-900 dark:border-slate-700">
            <div className="text-xs text-slate-500 dark:text-slate-400">Survival Time</div>
            <div className="font-arcade text-2xl sm:text-3xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
              {formatTime(survivalSeconds)}
            </div>
          </div>
        </div>

        {/* Rewards Earned & Totals */}
        <div className="p-3 bg-amber-50 dark:bg-slate-800/80 border-2 border-slate-900 dark:border-slate-700 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-700 dark:text-slate-300">
              Run Coins: <strong className="font-mono-tabular text-amber-600 dark:text-amber-400">+{runCoins}</strong>
            </span>
            <CoinBadge coins={totalCoins} label="Total:" size="sm" />
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-700 dark:text-slate-300">
              Flight XP: <strong className="font-mono-tabular text-violet-600 dark:text-violet-400">+{xpEarned} XP</strong>
            </span>
            <XpBadge xp={totalXp} label="Total:" size="sm" />
          </div>
        </div>

        {/* Missions Completed This Run */}
        {missionsCompletedThisRun.length > 0 && (
          <div className="p-3 bg-emerald-50/80 dark:bg-emerald-950/30 border-2 border-emerald-500 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Missions Completed This Flight
            </div>
            <ul className="space-y-1">
              {missionsCompletedThisRun.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white truncate">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 stroke-[3] shrink-0" />
                    <span className="truncate">{m.title}</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                    +{m.rewardCoins}c · +{m.rewardXp}xp
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Emergency Revive Option */}
        <div className="p-3 border-2 border-slate-900 dark:border-slate-700 bg-sky-50 dark:bg-slate-800/60 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-arcade text-base font-bold text-slate-900 dark:text-white">
              <Heart className="w-4 h-4 text-rose-500 fill-current" />
              <span>Emergency Revive</span>
            </div>
            <CoinBadge coins={reviveCost} size="sm" />
          </div>

          {hasRevivedThisRun ? (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Revive already used this flight.
            </p>
          ) : canAffordRevive ? (
            <button
              type="button"
              disabled={!reviveAvailable}
              onClick={handleReviveClick}
              className="arcade-btn w-full flex items-center justify-center gap-2 py-2 min-h-[42px] bg-amber-300 hover:bg-amber-200 text-slate-950 font-arcade text-base font-bold cursor-pointer"
            >
              <PixelCoinIcon size={16} />
              <span>Revive Now ({reviveCost} Coins)</span>
            </button>
          ) : (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Need {reviveCost - totalCoins} more coins to revive ({totalCoins}/{reviveCost}).
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span>{tier.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{missilesDodged} Dodged</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">Best: {highScore}</span>
        </div>

        {/* Navigation Actions */}
        <div className="space-y-2.5 pt-1">
          {canAdvanceLevel && (
            <button
              type="button"
              onClick={() => {
                setReviveLocked(false);
                onNextLevel?.();
              }}
              className="arcade-btn w-full flex items-center justify-center gap-2 py-3 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-arcade text-xl font-bold cursor-pointer"
            >
              <span>Next Level ({activeLevelId! + 1})</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setReviveLocked(false);
                onRetry();
              }}
              className={`arcade-btn flex items-center justify-center gap-1 py-2.5 font-arcade text-sm sm:text-base font-bold cursor-pointer ${
                canAdvanceLevel
                  ? 'bg-sky-500 hover:bg-sky-400 text-white'
                  : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retry</span>
            </button>

            <button
              type="button"
              onClick={onOpenLevels}
              className="arcade-btn flex items-center justify-center gap-1 py-2.5 bg-sky-100 dark:bg-slate-800 hover:bg-sky-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-arcade text-sm sm:text-base font-bold cursor-pointer"
            >
              <Map className="w-4 h-4" />
              <span>Levels</span>
            </button>

            <button
              type="button"
              onClick={onMainMenu}
              className="arcade-btn flex items-center justify-center gap-1 py-2.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-arcade text-sm sm:text-base font-bold cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Home</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
