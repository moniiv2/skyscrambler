import { ExchangePack } from '../types/game';

export const ECONOMY_CONFIG = {
  reviveCost: 20,
  reviveHeartsRestored: 2,
  reviveInvulnSeconds: 2.6,
  maxRevivesPerRun: 1,
  coinValue: 1,
  coinBonusScore: 15,
  xpPerRunScoreDivisor: 12,
  xpPerSecondBonus: 0.4,
} as const;

export const EXCHANGE_PACKS: ExchangePack[] = [
  {
    id: 'coins_to_xp_sm',
    name: 'Pilot Briefing',
    description: 'Trade 25 coins for 60 XP to boost your career progress.',
    costCurrency: 'coins',
    costAmount: 25,
    rewardCurrency: 'xp',
    rewardAmount: 60,
  },
  {
    id: 'coins_to_xp_lg',
    name: 'Ace Training Manual',
    description: 'Trade 60 coins for 160 XP — best value XP conversion.',
    costCurrency: 'coins',
    costAmount: 60,
    rewardCurrency: 'xp',
    rewardAmount: 160,
  },
  {
    id: 'xp_to_coins_sm',
    name: 'Flight Stipend',
    description: 'Convert 100 XP into 35 coins for skins or power-ups.',
    costCurrency: 'xp',
    costAmount: 100,
    rewardCurrency: 'coins',
    rewardAmount: 35,
  },
  {
    id: 'xp_to_coins_lg',
    name: 'Commander Grant',
    description: 'Convert 250 XP into 95 coins for hangar upgrades.',
    costCurrency: 'xp',
    costAmount: 250,
    rewardCurrency: 'coins',
    rewardAmount: 95,
  },
];
