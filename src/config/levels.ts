import { LevelConfig, MissionConfig } from '../types/game';
import { getArenaForLevel } from './arenas';

const ARENA_NAMES: Record<number, string[]> = {
  1: [
    'First Lift-Off', 'Runway Check', 'Cloud Skim', 'Steady Hum', 'Calm Breeze',
    'Tail Wind', 'Signal Practice', 'Twin Coins', 'Smooth Glide', 'Rookie Solo',
    'Wing Turn', 'High Climb', 'Coin Arc', 'Sharp Dive', 'Early Dodge',
    'Pattern Drill', 'Clear Horizon', 'Crosswind Run', 'Airfield Sweep', 'Arena 1 Graduation',
  ],
  2: [
    'Ridge Entry', 'Updraft Climb', 'Golden Mist', 'Stratus Run', 'Canyon Pass',
    'Thermal Wave', 'Cloud Cover', 'Sunbeam Dash', 'Alt-Meter Check', 'Drift Line',
    'Crest Patrol', 'High Bank', 'Peak Coin', 'Twin Volley', 'Horizon Chase',
    'Skyward Push', 'Amber Glint', 'Upper Gust', 'Ridge Master', 'Frontier Gate',
  ],
  3: [
    'Thunderhead', 'Rain Squall', 'Dark Entry', 'Static Trail', 'Flash Dodge',
    'Low Pressure', 'Gust Line', 'Storm Front', 'Slipstream', 'Cloud Wall',
    'Wet Runway', 'Lightning Arc', 'Heavy Drift', 'Eyewall Run', 'Bolt Runner',
    'Dark Compass', 'Turbulence', 'Storm Chase', 'Eye of Gale', 'Tempest Clear',
  ],
  4: [
    'Neon Gate', 'Grid Entry', 'Pulse Wave', 'Magenta Run', 'Laser Line',
    'Synth Glide', 'Vector Bank', 'Chroma Drift', 'Prism Loop', 'Cyber Chase',
    'Glow Ridge', 'Signal Jam', 'Overclock', 'Violet Arc', 'Fast Lane',
    'Flux Vector', 'Night Pulse', 'Holo Dodge', 'Neon Ace', 'Grid Overload',
  ],
  5: [
    'Edge of Sky', 'Starfall', 'Red Horizon', 'Comet Pass', 'Apex Climb',
    'Orbit Drift', 'Void Line', 'Meteor Run', 'Dark Zenith', 'Ace Trial',
    'Last Beacon', 'Solar Shadow', 'Iron Will', 'Gravity Edge', 'Zero Margin',
    'Redline Run', 'Crown Chase', 'Final Approach', 'Sky Legend', 'Ultimate Horizon',
  ],
};

function makeMission(
  levelId: number,
  slot: number,
  partial: Omit<MissionConfig, 'id' | 'levelId'>
): MissionConfig {
  return {
    id: `l${levelId}_m${slot}`,
    levelId,
    ...partial,
  };
}

function buildMissionsForLevel(levelId: number): MissionConfig[] {
  const arenaIdx = Math.floor((levelId - 1) / 20) + 1;
  const localIdx = ((levelId - 1) % 20) + 1; // 1..20 within arena
  const scale = (levelId - 1) / 99; // 0..1
  const rewardBaseCoins = 6 + Math.round(scale * 22);
  const rewardBaseXp = 22 + Math.round(scale * 90);

  const surviveSec = Math.round(14 + scale * 68 + (localIdx % 3) * 4);
  const coinTarget = Math.round(3 + scale * 19 + (localIdx % 2) * 2);
  const dodgeTarget = Math.round(3 + scale * 22 + (localIdx % 3) * 2);
  const scoreTarget = Math.round(220 + scale * 2400);
  const noHitSec = Math.round(10 + scale * 38);
  const speedTarget = Number((1.05 + scale * 0.34).toFixed(2));
  const noPowerUpSec = Math.round(12 + scale * 46);
  const cleanCoinTarget = Math.max(2, Math.round(coinTarget * 0.55));

  const missions: MissionConfig[] = [];

  // Levels 1-10: 1 clear introductory mission per level
  if (levelId <= 10) {
    if (levelId % 3 === 1) {
      missions.push(
        makeMission(levelId, 1, {
          type: 'survive_seconds',
          title: `Stay Airborne ${surviveSec}s`,
          description: `Survive for ${surviveSec} seconds in this flight.`,
          target: surviveSec,
          rewardCoins: rewardBaseCoins,
          rewardXp: rewardBaseXp,
        })
      );
    } else if (levelId % 3 === 2) {
      missions.push(
        makeMission(levelId, 1, {
          type: 'collect_coins',
          title: `Collect ${coinTarget} Coins`,
          description: `Grab ${coinTarget} spinning gold coins in a single run.`,
          target: coinTarget,
          rewardCoins: rewardBaseCoins,
          rewardXp: rewardBaseXp,
        })
      );
    } else {
      missions.push(
        makeMission(levelId, 1, {
          type: 'dodge_missiles',
          title: `Evade ${dodgeTarget} Missiles`,
          description: `Dodge ${dodgeTarget} enemy missiles safely.`,
          target: dodgeTarget,
          rewardCoins: rewardBaseCoins,
          rewardXp: rewardBaseXp,
        })
      );
    }
    return missions;
  }

  // Levels 11-20: 1 or 2 missions
  if (levelId <= 20) {
    missions.push(
      makeMission(levelId, 1, {
        type: 'survive_seconds',
        title: `Survive ${surviveSec}s`,
        description: `Keep your plane airborne for ${surviveSec} seconds.`,
        target: surviveSec,
        rewardCoins: rewardBaseCoins,
        rewardXp: rewardBaseXp,
      })
    );
    if (levelId % 2 === 0 || levelId >= 16) {
      missions.push(
        makeMission(levelId, 2, {
          type: levelId % 4 === 0 ? 'no_hit_survive' : 'collect_coins',
          title:
            levelId % 4 === 0
              ? `Unscathed ${noHitSec}s`
              : `Collect ${coinTarget} Coins`,
          description:
            levelId % 4 === 0
              ? `Survive ${noHitSec} seconds without losing a heart.`
              : `Collect ${coinTarget} coins during a single run.`,
          target: levelId % 4 === 0 ? noHitSec : coinTarget,
          rewardCoins: Math.round(rewardBaseCoins * 1.15),
          rewardXp: Math.round(rewardBaseXp * 1.2),
        })
      );
    }
    return missions;
  }

  // Levels 21-40: 2 missions (combo every 4th level adds a 3rd)
  if (levelId <= 40) {
    missions.push(
      makeMission(levelId, 1, {
        type: localIdx % 2 === 0 ? 'dodge_missiles' : 'survive_seconds',
        title:
          localIdx % 2 === 0
            ? `Evade ${dodgeTarget} Missiles`
            : `Survive ${surviveSec}s`,
        description:
          localIdx % 2 === 0
            ? `Evade ${dodgeTarget} missiles fired by the enemy jet.`
            : `Stay flying for ${surviveSec} seconds in Cloud Frontier.`,
        target: localIdx % 2 === 0 ? dodgeTarget : surviveSec,
        rewardCoins: rewardBaseCoins,
        rewardXp: rewardBaseXp,
      })
    );
    missions.push(
      makeMission(levelId, 2, {
        type: localIdx % 3 === 0 ? 'use_skin_survive' : 'collect_coins',
        title:
          localIdx % 3 === 0
            ? `Classic Ace Run (${noPowerUpSec}s)`
            : `Grab ${coinTarget} Coins`,
        description:
          localIdx % 3 === 0
            ? `Survive ${noPowerUpSec} seconds wearing the free Sky Blue Ace skin.`
            : `Gather ${coinTarget} coins in one flight.`,
        target: localIdx % 3 === 0 ? noPowerUpSec : coinTarget,
        requiredSkin: localIdx % 3 === 0 ? 'classic' : undefined,
        rewardCoins: Math.round(rewardBaseCoins * 1.1),
        rewardXp: Math.round(rewardBaseXp * 1.15),
      })
    );
    if (localIdx % 4 === 0) {
      missions.push(
        makeMission(levelId, 3, {
          type: 'reach_score',
          title: `Score ${scoreTarget}`,
          description: `Reach ${scoreTarget} points during a run.`,
          target: scoreTarget,
          rewardCoins: Math.round(rewardBaseCoins * 1.2),
          rewardXp: Math.round(rewardBaseXp * 1.3),
        })
      );
    }
    return missions;
  }

  // Levels 41-60: 2 to 3 demanding missions
  if (levelId <= 60) {
    missions.push(
      makeMission(levelId, 1, {
        type: 'survive_seconds',
        title: `Storm Flight ${surviveSec}s`,
        description: `Weather the Storm Zone for ${surviveSec} seconds.`,
        target: surviveSec,
        rewardCoins: rewardBaseCoins,
        rewardXp: rewardBaseXp,
      })
    );
    missions.push(
      makeMission(levelId, 2, {
        type: localIdx % 2 === 0 ? 'coins_no_hit' : 'dodge_missiles',
        title:
          localIdx % 2 === 0
            ? `${cleanCoinTarget} Clean Coins`
            : `Dodge ${dodgeTarget} Missiles`,
        description:
          localIdx % 2 === 0
            ? `Collect ${cleanCoinTarget} coins before taking any damage.`
            : `Evade ${dodgeTarget} enemy missiles in a run.`,
        target: localIdx % 2 === 0 ? cleanCoinTarget : dodgeTarget,
        rewardCoins: Math.round(rewardBaseCoins * 1.15),
        rewardXp: Math.round(rewardBaseXp * 1.2),
      })
    );
    if (localIdx % 2 === 1 || localIdx === 20) {
      missions.push(
        makeMission(levelId, 3, {
          type: localIdx % 3 === 0 ? 'no_powerup_survive' : 'reach_speed',
          title:
            localIdx % 3 === 0
              ? `Pure Pilot ${noPowerUpSec}s`
              : `Reach ${speedTarget}x Speed`,
          description:
            localIdx % 3 === 0
              ? `Survive ${noPowerUpSec} seconds without triggering any power-up.`
              : `Hold on until flight speed reaches ${speedTarget}x.`,
          target: localIdx % 3 === 0 ? noPowerUpSec : speedTarget,
          rewardCoins: Math.round(rewardBaseCoins * 1.25),
          rewardXp: Math.round(rewardBaseXp * 1.3),
        })
      );
    }
    return missions;
  }

  // Levels 61-80: 3 missions (4 on milestone levels)
  if (levelId <= 80) {
    missions.push(
      makeMission(levelId, 1, {
        type: 'survive_seconds',
        title: `Neon Run ${surviveSec}s`,
        description: `Survive ${surviveSec} seconds across the Neon Skies.`,
        target: surviveSec,
        rewardCoins: rewardBaseCoins,
        rewardXp: rewardBaseXp,
      })
    );
    missions.push(
      makeMission(levelId, 2, {
        type: 'dodge_missiles',
        title: `Evade ${dodgeTarget} Missiles`,
        description: `Outmaneuver ${dodgeTarget} incoming missiles.`,
        target: dodgeTarget,
        rewardCoins: Math.round(rewardBaseCoins * 1.1),
        rewardXp: Math.round(rewardBaseXp * 1.15),
      })
    );
    missions.push(
      makeMission(levelId, 3, {
        type: localIdx % 2 === 0 ? 'reach_speed' : 'collect_coins',
        title:
          localIdx % 2 === 0
            ? `Hit ${speedTarget}x Speed`
            : `Collect ${coinTarget} Coins`,
        description:
          localIdx % 2 === 0
            ? `Push flight pacing up to ${speedTarget}x speed.`
            : `Gather ${coinTarget} gold coins in one run.`,
        target: localIdx % 2 === 0 ? speedTarget : coinTarget,
        rewardCoins: Math.round(rewardBaseCoins * 1.2),
        rewardXp: Math.round(rewardBaseXp * 1.25),
      })
    );
    if (localIdx % 5 === 0) {
      missions.push(
        makeMission(levelId, 4, {
          type: 'no_hit_survive',
          title: `Zero Hits ${noHitSec}s`,
          description: `Fly for ${noHitSec} seconds without taking a single hit.`,
          target: noHitSec,
          rewardCoins: Math.round(rewardBaseCoins * 1.4),
          rewardXp: Math.round(rewardBaseXp * 1.45),
        })
      );
    }
    return missions;
  }

  // Levels 81-100: 3 to 4 elite combined missions
  missions.push(
    makeMission(levelId, 1, {
      type: 'reach_score',
      title: `Score ${scoreTarget}`,
      description: `Earn ${scoreTarget} points in Final Frontier.`,
      target: scoreTarget,
      rewardCoins: rewardBaseCoins,
      rewardXp: rewardBaseXp,
    })
  );
  missions.push(
    makeMission(levelId, 2, {
      type: localIdx % 2 === 0 ? 'dodge_no_powerup' : 'coins_no_hit',
      title:
        localIdx % 2 === 0
          ? `Pure Dodge (${Math.max(4, Math.round(dodgeTarget * 0.7))})`
          : `${cleanCoinTarget} Clean Coins`,
      description:
        localIdx % 2 === 0
          ? `Evade ${Math.max(4, Math.round(dodgeTarget * 0.7))} missiles without using a power-up.`
          : `Collect ${cleanCoinTarget} coins without losing a heart.`,
      target: localIdx % 2 === 0 ? Math.max(4, Math.round(dodgeTarget * 0.7)) : cleanCoinTarget,
      rewardCoins: Math.round(rewardBaseCoins * 1.25),
      rewardXp: Math.round(rewardBaseXp * 1.3),
    })
  );
  missions.push(
    makeMission(levelId, 3, {
      type: 'reach_speed',
      title: `Velocity ${speedTarget}x`,
      description: `Survive until the sky hits ${speedTarget}x speed.`,
      target: speedTarget,
      rewardCoins: Math.round(rewardBaseCoins * 1.25),
      rewardXp: Math.round(rewardBaseXp * 1.3),
    })
  );
  if (arenaIdx === 5 && (localIdx % 3 === 0 || localIdx === 20)) {
    missions.push(
      makeMission(levelId, 4, {
        type: 'no_powerup_survive',
        title: `Legend Run ${noPowerUpSec}s`,
        description: `Survive ${noPowerUpSec} seconds with zero power-ups active.`,
        target: noPowerUpSec,
        rewardCoins: Math.round(rewardBaseCoins * 1.5),
        rewardXp: Math.round(rewardBaseXp * 1.5),
      })
    );
  }
  return missions;
}

export const LEVELS: LevelConfig[] = Array.from({ length: 100 }, (_, i) => {
  const id = i + 1;
  const arena = getArenaForLevel(id);
  const localIdx = (i % 20) + 1;
  const names = ARENA_NAMES[arena.index] ?? [];
  const scale = i / 99;

  return {
    id,
    name: names[localIdx - 1] ?? `Sortie ${id}`,
    arenaId: arena.id,
    arenaIndex: arena.index,
    missions: buildMissionsForLevel(id),
    bonusCoins: 10 + Math.round(scale * 40),
    bonusXp: 35 + Math.round(scale * 165),
    speedBoost: Number((scale * 0.24).toFixed(3)),
    enemyAggressionBoost: Number((scale * 0.26).toFixed(3)),
    hazardDensityBoost: Number((scale * 0.22).toFixed(3)),
  };
});

export const LEVELS_BY_ID: Record<number, LevelConfig> = LEVELS.reduce(
  (acc, level) => {
    acc[level.id] = level;
    return acc;
  },
  {} as Record<number, LevelConfig>
);

export const TOTAL_MISSIONS_COUNT: number = LEVELS.reduce(
  (sum, lvl) => sum + lvl.missions.length,
  0
);

export function getLevelById(id: number): LevelConfig {
  const clamped = Math.max(1, Math.min(100, Math.floor(id)));
  return LEVELS_BY_ID[clamped] ?? LEVELS[0];
}
