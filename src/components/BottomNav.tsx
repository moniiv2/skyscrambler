import React from 'react';
import { PlaneLanding, ShoppingBag, Settings } from 'lucide-react';
import { GameScreen } from '../types/game';

interface BottomNavProps {
  activeScreen: Exclude<GameScreen, 'playing'>;
  onNavigate: (screen: Exclude<GameScreen, 'playing'>) => void;
}

const MOBILE_TABS: {
  id: Exclude<GameScreen, 'playing'>;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  matches: (s: Exclude<GameScreen, 'playing'>) => boolean;
}[] = [
  {
    id: 'menu',
    label: 'Home',
    Icon: PlaneLanding,
    matches: (s) => s === 'menu' || s === 'levels' || s === 'missions',
  },
  {
    id: 'shop',
    label: 'Shop',
    Icon: ShoppingBag,
    matches: (s) => s === 'shop',
  },
  {
    id: 'settings',
    label: 'Settings',
    Icon: Settings,
    matches: (s) => s === 'settings',
  },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeScreen, onNavigate }) => {
  return (
    <nav
      aria-label="Primary navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-t-3 border-slate-900 dark:border-sky-400 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-3">
        {MOBILE_TABS.map(({ id, label, Icon, matches }) => {
          const isActive = matches(activeScreen);
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[60px] px-2 py-2 transition-colors cursor-pointer ${
                isActive
                  ? 'text-sky-600 dark:text-sky-300 bg-sky-50 dark:bg-slate-800'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {isActive && (
                <span
                  className="absolute top-0 inset-x-4 h-1 bg-sky-500 dark:bg-sky-400"
                  aria-hidden="true"
                />
              )}
              <Icon className="w-5 h-5" />
              <span className="font-arcade text-xs font-bold tracking-wide leading-none">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
