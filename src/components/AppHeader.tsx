import React from 'react';
import {
  PlaneLanding,
  Map,
  Target,
  ShoppingBag,
  Settings,
  Sun,
  Moon,
} from 'lucide-react';
import { GameScreen, PlayerProgress, ThemeMode } from '../types/game';
import { CoinBadge, XpBadge } from './CoinBadge';
import { PixelPlaneLogo } from './PixelPlaneLogo';

interface AppHeaderProps {
  activeScreen: Exclude<GameScreen, 'playing'>;
  progress: PlayerProgress;
  theme: ThemeMode;
  onNavigate: (screen: Exclude<GameScreen, 'playing'>) => void;
  onToggleTheme: () => void;
}

const DESKTOP_TABS: {
  id: Exclude<GameScreen, 'playing'>;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'menu', label: 'Home', Icon: PlaneLanding },
  { id: 'levels', label: 'Levels', Icon: Map },
  { id: 'missions', label: 'Missions', Icon: Target },
  { id: 'shop', label: 'Shop', Icon: ShoppingBag },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export const AppHeader: React.FC<AppHeaderProps> = ({
  activeScreen,
  progress,
  theme,
  onNavigate,
  onToggleTheme,
}) => {
  return (
    <header className="sticky top-0 z-20 w-full border-b-3 border-slate-900 dark:border-slate-800 bg-white dark:bg-slate-900 pt-[env(safe-area-inset-top)]">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onNavigate('menu')}
          className="flex items-center gap-2 sm:gap-2.5 shrink-0 cursor-pointer text-left"
        >
          <PixelPlaneLogo size={36} className="w-8 h-8 sm:w-9 sm:h-9" />
          <div className="leading-none">
            <div className="font-arcade text-lg sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              SkyScrambler
            </div>
            <div className="hidden sm:block text-[10px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Level {progress.currentLevel} / 100
            </div>
          </div>
        </button>

        {/* Desktop Nav Tabs */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1.5">
          {DESKTOP_TABS.map(({ id, label, Icon }) => {
            const isActive = activeScreen === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-arcade font-bold border-2 transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-sky-500 text-white border-slate-900 dark:border-sky-300'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-transparent hover:border-slate-900 dark:hover:border-slate-600'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Balances + Theme Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 px-2 sm:px-2.5 py-1 border-2 border-slate-900 dark:border-slate-700 bg-amber-50 dark:bg-slate-800">
            <CoinBadge coins={progress.coins} size="sm" />
            <span className="h-3.5 w-px bg-slate-300 dark:bg-slate-600" aria-hidden="true" />
            <XpBadge xp={progress.xp} size="sm" />
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="arcade-btn p-1.5 sm:p-2 bg-amber-300 dark:bg-slate-800 text-slate-950 dark:text-amber-300 cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};
