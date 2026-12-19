import { ARENAS_BY_ID } from '../config/arenas';
import { ArenaId, ArenaThemePalette, ThemeMode } from '../types/game';

export interface SkyPaletteFrame {
  skyBands: [string, string, string, string, string];
  hillsColor: string;
  grassBase: string;
  grassTop: string;
  runwayBg: string;
  runwayStripe: string;
  hangarWall: string;
  hangarDoor: string;
  starAlpha: number;
  sunAlpha: number;
  cloudStep: number;
  cloudWhite: string;
  cloudShadow: string;
  accentColor: string;
  darknessProgress: number; // 0..1
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

function lerpHex(a: string, b: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const r = Math.round(ca.r + (cb.r - ca.r) * clamped);
  const g = Math.round(ca.g + (cb.g - ca.g) * clamped);
  const bl = Math.round(ca.b + (cb.b - ca.b) * clamped);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

function interpolateKeyframes(
  a: ArenaThemePalette,
  b: ArenaThemePalette,
  t: number,
  darknessProgress: number
): SkyPaletteFrame {
  const bands: [string, string, string, string, string] = [
    lerpHex(a.skyBands[0], b.skyBands[0], t),
    lerpHex(a.skyBands[1], b.skyBands[1], t),
    lerpHex(a.skyBands[2], b.skyBands[2], t),
    lerpHex(a.skyBands[3], b.skyBands[3], t),
    lerpHex(a.skyBands[4], b.skyBands[4], t),
  ];

  return {
    skyBands: bands,
    hillsColor: lerpHex(a.hillsColor, b.hillsColor, t),
    grassBase: lerpHex(a.grassBase, b.grassBase, t),
    grassTop: lerpHex(a.grassTop, b.grassTop, t),
    runwayBg: lerpHex(a.runwayBg, b.runwayBg, t),
    runwayStripe: lerpHex(a.runwayStripe, b.runwayStripe, t),
    hangarWall: lerpHex(a.hangarWall, b.hangarWall, t),
    hangarDoor: lerpHex(a.hangarDoor, b.hangarDoor, t),
    starAlpha: a.starAlpha + (b.starAlpha - a.starAlpha) * t,
    sunAlpha: a.sunAlpha + (b.sunAlpha - a.sunAlpha) * t,
    cloudStep: Math.round(darknessProgress * 6),
    cloudWhite: lerpHex(a.cloudWhite, b.cloudWhite, t),
    cloudShadow: lerpHex(a.cloudShadow, b.cloudShadow, t),
    accentColor: lerpHex(a.accentColor, b.accentColor, t),
    darknessProgress,
  };
}

/**
 * Smoothly cycles each Arena's distinct sky/terrain colors driven strictly by survivalSeconds.
 */
export function getDynamicSkyPalette(
  theme: ThemeMode,
  survivalSeconds: number,
  arenaId: ArenaId = 'training'
): SkyPaletteFrame {
  const arena = ARENAS_BY_ID[arenaId] ?? ARENAS_BY_ID.training;
  const cycleSeconds = 72;
  const phase = (survivalSeconds % cycleSeconds) / cycleSeconds; // 0..1

  if (theme === 'dark') {
    const darkFactor = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
    return interpolateKeyframes(arena.nightPalette, arena.deepPalette, darkFactor, darkFactor);
  }

  // Light mode smoothly shifts from Arena Day -> Night -> Deep -> back to Day
  if (phase < 0.35) {
    const t = phase / 0.35;
    return interpolateKeyframes(arena.dayPalette, arena.nightPalette, t, t * 0.55);
  }
  if (phase < 0.6) {
    const t = (phase - 0.35) / 0.25;
    return interpolateKeyframes(arena.nightPalette, arena.deepPalette, t, 0.55 + t * 0.45);
  }
  if (phase < 0.8) {
    const t = (phase - 0.6) / 0.2;
    return interpolateKeyframes(arena.deepPalette, arena.nightPalette, t, 1 - t * 0.45);
  }
  const t = (phase - 0.8) / 0.2;
  return interpolateKeyframes(arena.nightPalette, arena.dayPalette, t, 0.55 * (1 - t));
}
