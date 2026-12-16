import React from 'react';
import { RotateCcw, Home, Trophy } from 'lucide-react';
import { DIFFICULTIES } from '../config/difficulties';
import { DifficultyId } from '../types/game';

interface GameOverScreenProps {
  open: boolean;
  score: number;
  highScore: number;
  isNewRecord: boolean;
  survivalSeconds: number;
  missilesDodged: number;
  difficulty: DifficultyId;
  crashMessage: string;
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
  difficulty,
  crashMessage,
  onRetry,
  onMainMenu,
}) => {
  if (!open) return null;

  const tier = DIFFICULTIES[difficulty];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="arcade-panel w-full max-w-md bg-white dark:bg-slate-900 p-6 text-slate-900 dark:text-slate-100 space-y-5">
        <div className="text-center space-y-2 border-b-2 border-slate-200 dark:border-slate-800 pb-4">
          <h2
            id="gameover-title"
            className="font-arcade text-4xl font-bold text-rose-600 dark:text-rose-400"
          >
            Crash Landing!
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {crashMessage}
          </p>
          {isNewRecord && (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 pt-1">
              <Trophy className="w-4 h-4" />
              <span>New High Score on {tier.name}!</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="p-3 bg-slate-100 dark:bg-slate-800 border-2 border-slate-900 dark:border-slate-700">
            <div className="text-xs text-slate-500 dark:text-slate-400">Final Score</div>
            <div className="font-arcade text-3xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
              {score}
            </div>
          </div>

          <div className="p-3 bg-slate-100 dark:bg-slate-800 border-2 border-slate-900 dark:border-slate-700">
            <div className="text-xs text-slate-500 dark:text-slate-400">Survival Time</div>
            <div className="font-arcade text-3xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
              {formatTime(survivalSeconds)}
            </div>
          </div>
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
            onClick={onRetry}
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
