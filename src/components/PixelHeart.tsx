import React from 'react';

interface PixelHeartProps {
  filled: boolean;
  size?: number;
  className?: string;
}

export const PixelHeart: React.FC<PixelHeartProps> = ({ filled, size = 24, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 11 10"
      shapeRendering="crispEdges"
      className={`pixelated shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Dark outline */}
      <path
        d="M2 0h2v1h1v1h1V1h1V0h2v1h1v1h1v3h-1v1H9v1H8v1H7v1H6v1H5V9H4V8H3V7H2V6H1V5H0V2h1V1h1V0z"
        fill="#0F172A"
      />
      {/* Heart fill */}
      {filled ? (
        <>
          <path
            d="M2 1h2v1h1v1h1V2h1V1h2v1h1v3H9v1H8v1H7v1H6v1H5V8H4V7H3V6H2V5H1V2h1V1z"
            fill="#EF4444"
          />
          <rect x="2" y="2" width="1" height="1" fill="#FCA5A5" />
          <rect x="3" y="2" width="1" height="1" fill="#FECACA" />
        </>
      ) : (
        <path
          d="M2 1h2v1h1v1h1V2h1V1h2v1h1v3H9v1H8v1H7v1H6v1H5V8H4V7H3V6H2V5H1V2h1V1z"
          fill="#475569"
        />
      )}
    </svg>
  );
};
