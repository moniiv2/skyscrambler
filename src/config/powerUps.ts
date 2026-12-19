import { PowerUpConfig, PowerUpId } from '../types/game';

export const POWER_UPS: PowerUpConfig[] = [
  {
    id: 'shield',
    name: 'Aegis Shield',
    shortName: 'Shield',
    description: 'Absorbs one missile or bird strike without losing a heart.',
    effectPreview: '1 hit blocked · glowing cyan armor ring',
    priceCoins: 18,
    durationSec: 0,
    color: '#06B6D4',
    badgeBg: 'bg-cyan-500',
  },
  {
    id: 'coin_magnet',
    name: 'Coin Magnet',
    shortName: 'Magnet',
    description: 'Pulls nearby spinning coins right into your flight path.',
    effectPreview: '8s duration · 190px magnetic radius',
    priceCoins: 20,
    durationSec: 8,
    color: '#FACC15',
    badgeBg: 'bg-amber-400',
  },
  {
    id: 'extra_heart',
    name: 'Extra Heart',
    shortName: '+1 Heart',
    description: 'Restores one lost heart immediately, or adds a 4th bonus heart.',
    effectPreview: 'Instant · up to 4 hearts max',
    priceCoins: 28,
    durationSec: 0,
    color: '#EF4444',
    badgeBg: 'bg-rose-500',
  },
  {
    id: 'invisibility',
    name: 'Stealth Cloak',
    shortName: 'Cloak',
    description: 'Blinds the enemy hunter temporarily so it stops targeting you.',
    effectPreview: '5.5s duration · halts enemy lock-on',
    priceCoins: 30,
    durationSec: 5.5,
    color: '#8B5CF6',
    badgeBg: 'bg-violet-500',
  },
  {
    id: 'missile_protection',
    name: 'EMP Flare',
    shortName: 'EMP',
    description: 'Jams homing seekers and slows all incoming missiles.',
    effectPreview: '7s duration · missiles 45% slower',
    priceCoins: 32,
    durationSec: 7,
    color: '#10B981',
    badgeBg: 'bg-emerald-500',
  },
  {
    id: 'speed_boost',
    name: 'Afterburner',
    shortName: 'Boost',
    description: 'Sharp vertical agility plus 1.5x bonus score ticking.',
    effectPreview: '6s duration · fast climb & score boost',
    priceCoins: 24,
    priceXp: 70,
    durationSec: 6,
    color: '#F97316',
    badgeBg: 'bg-orange-500',
  },
  {
    id: 'slow_motion',
    name: 'Chrono Brake',
    shortName: 'Slow-Mo',
    description: 'Slows enemy attacks and birds while keeping your plane crisp.',
    effectPreview: '5.5s duration · 58% hazard speed',
    priceCoins: 35,
    priceXp: 95,
    durationSec: 5.5,
    color: '#38BDF8',
    badgeBg: 'bg-sky-500',
  },
];

export const POWER_UPS_BY_ID: Record<PowerUpId, PowerUpConfig> = POWER_UPS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PowerUpId, PowerUpConfig>
);

export function createEmptyInventory(): Record<PowerUpId, number> {
  return {
    shield: 0,
    invisibility: 0,
    speed_boost: 0,
    coin_magnet: 0,
    extra_heart: 0,
    missile_protection: 0,
    slow_motion: 0,
  };
}

export function isValidPowerUpId(value: unknown): value is PowerUpId {
  return typeof value === 'string' && value in POWER_UPS_BY_ID;
}
