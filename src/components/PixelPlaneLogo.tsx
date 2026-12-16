import React from 'react';

interface PixelPlaneLogoProps {
  size?: number;
  className?: string;
}

/**
 * SkyScrambler emblem: a crisp pixelated airplane on a bright arcade blue sky background.
 */
export const PixelPlaneLogo: React.FC<PixelPlaneLogoProps> = ({ size = 44, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`shrink-0 pixelated border-2 border-slate-900 dark:border-sky-400 ${className}`}
      aria-label="SkyScrambler pixelated airplane icon"
      role="img"
    >
      {/* Blue sky background */}
      <rect width="16" height="16" fill="#1D4ED8" />
      <rect x="1" y="1" width="14" height="14" fill="#2563EB" />
      <rect x="1" y="1" width="14" height="7" fill="#3B82F6" />
      {/* Subtle pixel cloud accents */}
      <rect x="2" y="2" width="3" height="1" fill="#93C5FD" />
      <rect x="11" y="12" width="3" height="1" fill="#60A5FA" />
      {/* Tail fin */}
      <rect x="2" y="5" width="2" height="4" fill="#EF4444" />
      <rect x="3" y="6" width="1" height="2" fill="#F8FAFC" />
      {/* Fuselage */}
      <rect x="3" y="7" width="9" height="3" fill="#F8FAFC" />
      <rect x="4" y="8" width="7" height="2" fill="#CBD5E1" />
      {/* Cockpit */}
      <rect x="8" y="6" width="3" height="2" fill="#38BDF8" />
      <rect x="9" y="6" width="1" height="1" fill="#E0F2FE" />
      {/* Nose & Propeller */}
      <rect x="12" y="7" width="2" height="2" fill="#EF4444" />
      <rect x="14" y="5" width="1" height="6" fill="#FACC15" />
      {/* Wing */}
      <rect x="5" y="9" width="4" height="2" fill="#F59E0B" />
      <rect x="6" y="10" width="2" height="1" fill="#D97706" />
    </svg>
  );
};
