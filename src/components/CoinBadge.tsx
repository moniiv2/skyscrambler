import React from 'react';
import { Zap } from 'lucide-react';

interface PixelCoinIconProps {
  size?: number;
  className?: string;
}

export const PixelCoinIcon: React.FC<PixelCoinIconProps> = ({ size = 18, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 8 8"
    shapeRendering="crispEdges"
    className={`pixelated shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path d="M2 0h4v1h1v1h1v4H7v1H6v1H2V7H1V6H0V2h1V1h1V0z" fill="#0F172A" />
    <rect x="2" y="1" width="4" height="6" fill="#FACC15" />
    <rect x="1" y="2" width="6" height="4" fill="#FACC15" />
    <rect x="2" y="2" width="2" height="2" fill="#FEF08A" />
    <rect x="3" y="3" width="1" height="2" fill="#FFFFFF" />
    <rect x="2" y="5" width="4" height="1" fill="#D97706" />
    <rect x="5" y="2" width="1" height="3" fill="#D97706" />
  </svg>
);

interface CoinBadgeProps {
  coins: number;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const CoinBadge: React.FC<CoinBadgeProps> = ({
  coins,
  label,
  size = 'md',
  className = '',
}) => {
  return (
    <div
      className={`inline-flex items-center gap-1.5 font-mono-tabular font-bold ${
        size === 'sm' ? 'text-xs' : 'text-sm'
      } text-slate-900 dark:text-amber-300 ${className}`}
    >
      <PixelCoinIcon size={size === 'sm' ? 16 : 18} />
      {label && <span className="font-sans font-medium text-slate-600 dark:text-slate-400">{label}</span>}
      <span>{coins}</span>
    </div>
  );
};

interface XpBadgeProps {
  xp: number;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const XpBadge: React.FC<XpBadgeProps> = ({
  xp,
  label,
  size = 'md',
  className = '',
}) => {
  return (
    <div
      className={`inline-flex items-center gap-1 font-mono-tabular font-bold ${
        size === 'sm' ? 'text-xs' : 'text-sm'
      } text-violet-700 dark:text-violet-300 ${className}`}
    >
      <Zap
        className={`${size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} fill-violet-500 text-violet-900 dark:text-violet-200 shrink-0`}
        aria-hidden="true"
      />
      {label && <span className="font-sans font-medium text-slate-600 dark:text-slate-400">{label}</span>}
      <span>{xp}</span>
      <span className="text-[10px] uppercase tracking-wide opacity-80">XP</span>
    </div>
  );
};
