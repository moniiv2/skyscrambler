import { ThemeMode } from '../types/game';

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
  cloudStep: number; // Quantized 0..6 for sprite cache reuse
  cloudWhite: string;
  cloudShadow: string;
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

interface ThemeKeyframe {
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
  cloudWhite: string;
  cloudShadow: string;
}

const DAY_FRAME: ThemeKeyframe = {
  skyBands: ['#0284C7', '#0EA5E9', '#38BDF8', '#7DD3FC', '#BAE6FD'],
  hillsColor: '#64748B',
  grassBase: '#16A34A',
  grassTop: '#22C55E',
  runwayBg: '#334155',
  runwayStripe: '#F8FAFC',
  hangarWall: '#94A3B8',
  hangarDoor: '#475569',
  starAlpha: 0,
  sunAlpha: 1,
  cloudWhite: '#FFFFFF',
  cloudShadow: '#DBEAFE',
};

const DUSK_FRAME: ThemeKeyframe = {
  skyBands: ['#1E1B4B', '#4C1D95', '#9D174D', '#D97706', '#FDBA74'],
  hillsColor: '#312E81',
  grassBase: '#065F46',
  grassTop: '#15803D',
  runwayBg: '#1E293B',
  runwayStripe: '#FDE68A',
  hangarWall: '#64748B',
  hangarDoor: '#334155',
  starAlpha: 0.35,
  sunAlpha: 0.45,
  cloudWhite: '#FED7AA',
  cloudShadow: '#9A3412',
};

const NIGHT_FRAME: ThemeKeyframe = {
  skyBands: ['#090D1F', '#0F172A', '#172554', '#1E1B4B', '#312E81'],
  hillsColor: '#1E293B',
  grassBase: '#065F46',
  grassTop: '#047857',
  runwayBg: '#1E293B',
  runwayStripe: '#38BDF8',
  hangarWall: '#334155',
  hangarDoor: '#1E293B',
  starAlpha: 0.9,
  sunAlpha: 0,
  cloudWhite: '#334155',
  cloudShadow: '#1E293B',
};

const DEEP_DARK_FRAME: ThemeKeyframe = {
  skyBands: ['#02040A', '#050814', '#090E24', '#0E1230', '#17153B'],
  hillsColor: '#0F172A',
  grassBase: '#022C22',
  grassTop: '#064E3B',
  runwayBg: '#090D1F',
  runwayStripe: '#0EA5E9',
  hangarWall: '#1E293B',
  hangarDoor: '#0F172A',
  starAlpha: 1,
  sunAlpha: 0,
  cloudWhite: '#1E293B',
  cloudShadow: '#0F172A',
};

function interpolateKeyframes(a: ThemeKeyframe, b: ThemeKeyframe, t: number, darknessProgress: number): SkyPaletteFrame {
  const bands: [string, string, string, string, string] = [
    lerpHex(a.skyBands[0], b.skyBands[0], t),
    lerpHex(a.skyBands[1], b.skyBands[1], t),
    lerpHex(a.skyBands[2], b.skyBands[2], t),
    lerpHex(a.skyBands[3], b.skyBands[3], t),
    lerpHex(a.skyBands[4], b.skyBands[4], t),
  ];
  const starAlpha = a.starAlpha + (b.starAlpha - a.starAlpha) * t;
  const sunAlpha = a.sunAlpha + (b.sunAlpha - a.sunAlpha) * t;
  const cloudStep = Math.round(darknessProgress * 6);

  return {
    skyBands: bands,
    hillsColor: lerpHex(a.hillsColor, b.hillsColor, t),
    grassBase: lerpHex(a.grassBase, b.grassBase, t),
    grassTop: lerpHex(a.grassTop, b.grassTop, t),
    runwayBg: lerpHex(a.runwayBg, b.runwayBg, t),
    runwayStripe: lerpHex(a.runwayStripe, b.runwayStripe, t),
    hangarWall: lerpHex(a.hangarWall, b.hangarWall, t),
    hangarDoor: lerpHex(a.hangarDoor, b.hangarDoor, t),
    starAlpha,
    sunAlpha,
    cloudStep,
    cloudWhite: lerpHex(a.cloudWhite, b.cloudWhite, t),
    cloudShadow: lerpHex(a.cloudShadow, b.cloudShadow, t),
    darknessProgress,
  };
}

/**
 * Computes smoothly cycling sky & terrain colors driven strictly by survivalSeconds.
 * - Dark mode starts on the existing Night theme -> transitions smoothly to Deepest Dark -> returns to Night.
 * - Light mode starts on the crisp Day theme -> transitions through Dusk -> Night -> Deepest Dark -> back to Day.
 */
export function getDynamicSkyPalette(theme: ThemeMode, survivalSeconds: number): SkyPaletteFrame {
  const cycleSeconds = 72;
  const phase = (survivalSeconds % cycleSeconds) / cycleSeconds; // 0..1

  if (theme === 'dark') {
    // Smooth cosine curve: 0 (night) -> 1 (deep dark at 36s) -> 0 (night at 72s)
    const darkFactor = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
    return interpolateKeyframes(NIGHT_FRAME, DEEP_DARK_FRAME, darkFactor, darkFactor);
  }

  // Light mode multi-stop atmospheric cycle: Day -> Dusk -> Night -> Deep Dark -> Night -> Day
  if (phase < 0.25) {
    const t = phase / 0.25;
    return interpolateKeyframes(DAY_FRAME, DUSK_FRAME, t, t * 0.33);
  }
  if (phase < 0.45) {
    const t = (phase - 0.25) / 0.2;
    return interpolateKeyframes(DUSK_FRAME, NIGHT_FRAME, t, 0.33 + t * 0.34);
  }
  if (phase < 0.65) {
    const t = (phase - 0.45) / 0.2;
    return interpolateKeyframes(NIGHT_FRAME, DEEP_DARK_FRAME, t, 0.67 + t * 0.33);
  }
  if (phase < 0.82) {
    const t = (phase - 0.65) / 0.17;
    return interpolateKeyframes(DEEP_DARK_FRAME, NIGHT_FRAME, t, 1 - t * 0.33);
  }
  const t = (phase - 0.82) / 0.18;
  return interpolateKeyframes(NIGHT_FRAME, DAY_FRAME, t, 0.67 * (1 - t));
}
