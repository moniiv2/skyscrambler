import { PlaneSkinConfig, PlaneSkinId } from '../types/game';

export const PLANE_SKINS: PlaneSkinConfig[] = [
  {
    id: 'classic',
    name: 'Sky Blue Ace',
    tagline: 'Original SkyScrambler biplane livery.',
    price: 0,
    palette: {
      R: '#EF4444',
      W: '#F8FAFC',
      B: '#2563EB',
      C: '#0EA5E9',
      L: '#BAE6FD',
      Y: '#FACC15',
      G: '#F59E0B',
    },
    trailColor: '#F8FAFC',
    accentBg: 'bg-sky-500',
  },
  {
    id: 'crimson',
    name: 'Red Baron',
    tagline: 'Crimson interceptor with cream trim.',
    price: 30,
    palette: {
      R: '#991B1B',
      W: '#DC2626',
      B: '#7F1D1D',
      C: '#FDE047',
      L: '#FEF9C3',
      Y: '#FACC15',
      G: '#F8FAFC',
    },
    trailColor: '#FCA5A5',
    accentBg: 'bg-rose-600',
  },
  {
    id: 'emerald',
    name: 'Emerald Viper',
    tagline: 'Forest green airframe built for fast climbs.',
    price: 60,
    palette: {
      R: '#F59E0B',
      W: '#10B981',
      B: '#047857',
      C: '#38BDF8',
      L: '#E0F2FE',
      Y: '#FDE047',
      G: '#34D399',
    },
    trailColor: '#6EE7B7',
    accentBg: 'bg-emerald-500',
  },
  {
    id: 'solar',
    name: 'Solar Flare',
    tagline: 'Sunburst gold fuselage visible in the deepest night.',
    price: 100,
    palette: {
      R: '#EA580C',
      W: '#FACC15',
      B: '#D97706',
      C: '#06B6D4',
      L: '#CFFAFE',
      Y: '#FEF08A',
      G: '#FB923C',
    },
    trailColor: '#FDE047',
    accentBg: 'bg-amber-500',
  },
  {
    id: 'midnight',
    name: 'Stealth Raven',
    tagline: 'Obsidian stealth frame with cyan wingtips.',
    price: 150,
    palette: {
      R: '#06B6D4',
      W: '#334155',
      B: '#0F172A',
      C: '#22D3EE',
      L: '#A5F3FC',
      Y: '#38BDF8',
      G: '#64748B',
    },
    trailColor: '#67E8F9',
    accentBg: 'bg-slate-700',
  },
  {
    id: 'cyber',
    name: 'Neon Comet',
    tagline: 'Vibrant arcade violet & electric mint finish.',
    price: 220,
    palette: {
      R: '#EC4899',
      W: '#8B5CF6',
      B: '#5B21B6',
      C: '#34D399',
      L: '#D1FAE5',
      Y: '#F472B6',
      G: '#A78BFA',
    },
    trailColor: '#F472B6',
    accentBg: 'bg-violet-600',
  },
];

export const PLANE_SKINS_BY_ID: Record<PlaneSkinId, PlaneSkinConfig> = PLANE_SKINS.reduce(
  (acc, skin) => {
    acc[skin.id] = skin;
    return acc;
  },
  {} as Record<PlaneSkinId, PlaneSkinConfig>
);

export function isValidSkinId(value: unknown): value is PlaneSkinId {
  return typeof value === 'string' && value in PLANE_SKINS_BY_ID;
}
