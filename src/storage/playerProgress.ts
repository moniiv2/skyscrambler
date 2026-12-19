import { ARENAS, getArenaForLevel } from '../config/arenas';
import { EXCHANGE_PACKS } from '../config/economy';
import { getLevelById } from '../config/levels';
import { createEmptyInventory, isValidPowerUpId, POWER_UPS_BY_ID } from '../config/powerUps';
import { isValidSkinId, PLANE_SKINS_BY_ID } from '../config/skins';
import { ArenaId, PlaneSkinId, PlayerProgress, PowerUpId } from '../types/game';

const PROGRESS_STORAGE_KEY = 'skyscrambler_player_progress';

export interface ProgressPersistenceAdapter {
  load(): PlayerProgress;
  save(state: PlayerProgress): void;
}

const VALID_ARENAS = new Set<ArenaId>(ARENAS.map((a) => a.id));

function sanitizeProgress(raw: unknown): PlayerProgress {
  const fallback: PlayerProgress = {
    coins: 0,
    xp: 0,
    ownedSkins: ['classic'],
    equippedSkin: 'classic',
    currentLevel: 1,
    highestUnlockedLevel: 1,
    completedLevels: [],
    completedMissions: {},
    missionProgress: {},
    unlockedArenas: ['training'],
    powerUpInventory: createEmptyInventory(),
  };

  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const record = raw as Partial<PlayerProgress>;
  const coins =
    typeof record.coins === 'number' && Number.isFinite(record.coins) && record.coins >= 0
      ? Math.floor(record.coins)
      : 0;
  const xp =
    typeof record.xp === 'number' && Number.isFinite(record.xp) && record.xp >= 0
      ? Math.floor(record.xp)
      : 0;

  const ownedSet = new Set<PlaneSkinId>(['classic']);
  if (Array.isArray(record.ownedSkins)) {
    for (const item of record.ownedSkins) {
      if (isValidSkinId(item)) ownedSet.add(item);
    }
  }
  const ownedSkins = Array.from(ownedSet);
  const equippedSkin =
    isValidSkinId(record.equippedSkin) && ownedSet.has(record.equippedSkin)
      ? record.equippedSkin
      : 'classic';

  const completedLevelSet = new Set<number>();
  if (Array.isArray(record.completedLevels)) {
    for (const lvl of record.completedLevels) {
      if (typeof lvl === 'number' && Number.isFinite(lvl) && lvl >= 1 && lvl <= 100) {
        completedLevelSet.add(Math.floor(lvl));
      }
    }
  }
  const completedLevels = Array.from(completedLevelSet).sort((a, b) => a - b);

  const highestFromCompleted =
    completedLevels.length > 0 ? Math.min(100, Math.max(...completedLevels) + 1) : 1;
  const rawHighest =
    typeof record.highestUnlockedLevel === 'number' && Number.isFinite(record.highestUnlockedLevel)
      ? Math.max(1, Math.min(100, Math.floor(record.highestUnlockedLevel)))
      : 1;
  const highestUnlockedLevel = Math.max(rawHighest, highestFromCompleted);

  const rawCurrent =
    typeof record.currentLevel === 'number' && Number.isFinite(record.currentLevel)
      ? Math.max(1, Math.min(highestUnlockedLevel, Math.floor(record.currentLevel)))
      : highestUnlockedLevel;
  const currentLevel = rawCurrent;

  const completedMissions: Record<string, boolean> = {};
  if (record.completedMissions && typeof record.completedMissions === 'object') {
    for (const [k, v] of Object.entries(record.completedMissions)) {
      if (v === true && /^l\d+_m\d+$/.test(k)) {
        completedMissions[k] = true;
      }
    }
  }

  const missionProgress: Record<string, number> = {};
  if (record.missionProgress && typeof record.missionProgress === 'object') {
    for (const [k, v] of Object.entries(record.missionProgress)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && /^l\d+_m\d+$/.test(k)) {
        missionProgress[k] = v;
      }
    }
  }

  const arenaSet = new Set<ArenaId>(['training']);
  if (Array.isArray(record.unlockedArenas)) {
    for (const a of record.unlockedArenas) {
      if (typeof a === 'string' && VALID_ARENAS.has(a as ArenaId)) {
        arenaSet.add(a as ArenaId);
      }
    }
  }
  for (let lvl = 1; lvl <= highestUnlockedLevel; lvl += 20) {
    arenaSet.add(getArenaForLevel(lvl).id);
  }
  arenaSet.add(getArenaForLevel(highestUnlockedLevel).id);

  const powerUpInventory = createEmptyInventory();
  if (record.powerUpInventory && typeof record.powerUpInventory === 'object') {
    for (const [k, v] of Object.entries(record.powerUpInventory)) {
      if (isValidPowerUpId(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        powerUpInventory[k] = Math.min(99, Math.floor(v));
      }
    }
  }

  return {
    coins,
    xp,
    ownedSkins,
    equippedSkin,
    currentLevel,
    highestUnlockedLevel,
    completedLevels,
    completedMissions,
    missionProgress,
    unlockedArenas: Array.from(arenaSet),
    powerUpInventory,
  };
}

class LocalStorageProgressAdapter implements ProgressPersistenceAdapter {
  load(): PlayerProgress {
    if (typeof window === 'undefined') {
      return sanitizeProgress(null);
    }
    try {
      const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
      if (!raw) return sanitizeProgress(null);
      return sanitizeProgress(JSON.parse(raw));
    } catch {
      return sanitizeProgress(null);
    }
  }

  save(state: PlayerProgress): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(sanitizeProgress(state)));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }
}

export interface EconomyTransactionResult {
  ok: boolean;
  reason?: string;
  state: PlayerProgress;
}

export interface MissionCompletionResult {
  newlyCompleted: boolean;
  levelCompletedNow: boolean;
  unlockedLevelNow: number | null;
  rewardCoins: number;
  rewardXp: number;
  state: PlayerProgress;
}

class PlayerProgressStore {
  private adapter: ProgressPersistenceAdapter;
  private state: PlayerProgress;
  private listeners = new Set<(state: PlayerProgress) => void>();

  constructor(adapter: ProgressPersistenceAdapter) {
    this.adapter = adapter;
    this.state = this.adapter.load();
  }

  public subscribe(cb: (state: PlayerProgress) => void): () => void {
    this.listeners.add(cb);
    cb(this.getState());
    return () => {
      this.listeners.delete(cb);
    };
  }

  public getState(): PlayerProgress {
    return {
      coins: this.state.coins,
      xp: this.state.xp,
      ownedSkins: [...this.state.ownedSkins],
      equippedSkin: this.state.equippedSkin,
      currentLevel: this.state.currentLevel,
      highestUnlockedLevel: this.state.highestUnlockedLevel,
      completedLevels: [...this.state.completedLevels],
      completedMissions: { ...this.state.completedMissions },
      missionProgress: { ...this.state.missionProgress },
      unlockedArenas: [...this.state.unlockedArenas],
      powerUpInventory: { ...this.state.powerUpInventory },
    };
  }

  private commit(next: PlayerProgress): PlayerProgress {
    this.state = sanitizeProgress(next);
    this.adapter.save(this.state);
    const snapshot = this.getState();
    this.listeners.forEach((cb) => cb(snapshot));
    return snapshot;
  }

  public setCurrentLevel(levelId: number): PlayerProgress {
    const safe = Math.max(1, Math.min(this.state.highestUnlockedLevel, Math.floor(levelId)));
    if (safe === this.state.currentLevel) return this.getState();
    return this.commit({ ...this.state, currentLevel: safe });
  }

  public addCoins(amount: number): PlayerProgress {
    const safeAmount = Number.isFinite(amount) ? Math.floor(amount) : 0;
    if (safeAmount <= 0) return this.getState();
    return this.commit({
      ...this.state,
      coins: this.state.coins + safeAmount,
    });
  }

  public addXp(amount: number): PlayerProgress {
    const safeAmount = Number.isFinite(amount) ? Math.floor(amount) : 0;
    if (safeAmount <= 0) return this.getState();
    return this.commit({
      ...this.state,
      xp: this.state.xp + safeAmount,
    });
  }

  public recordMissionProgress(missionId: string, value: number): void {
    if (!/^l\d+_m\d+$/.test(missionId)) return;
    if (this.state.completedMissions[missionId]) return;
    const safe = Number.isFinite(value) ? Math.max(0, Number(value.toFixed(2))) : 0;
    const prev = this.state.missionProgress[missionId] ?? 0;
    if (safe <= prev) return;
    this.commit({
      ...this.state,
      missionProgress: {
        ...this.state.missionProgress,
        [missionId]: safe,
      },
    });
  }

  /**
   * Idempotent mission completion guard:
   * - Never awards rewards twice for the same mission.
   * - Never resets previously completed levels/missions during replay.
   * - Automatically completes the level & unlocks level+1 (and next arena) when all missions pass.
   */
  public completeMission(levelId: number, missionId: string): MissionCompletionResult {
    const level = getLevelById(levelId);
    const mission = level.missions.find((m) => m.id === missionId);
    if (!mission) {
      return {
        newlyCompleted: false,
        levelCompletedNow: false,
        unlockedLevelNow: null,
        rewardCoins: 0,
        rewardXp: 0,
        state: this.getState(),
      };
    }

    if (this.state.completedMissions[missionId]) {
      return {
        newlyCompleted: false,
        levelCompletedNow: false,
        unlockedLevelNow: null,
        rewardCoins: 0,
        rewardXp: 0,
        state: this.getState(),
      };
    }

    const nextCompletedMissions = {
      ...this.state.completedMissions,
      [missionId]: true,
    };
    const nextMissionProgress = {
      ...this.state.missionProgress,
      [missionId]: mission.target,
    };

    let rewardCoins = mission.rewardCoins;
    let rewardXp = mission.rewardXp;
    let levelCompletedNow = false;
    let unlockedLevelNow: number | null = null;

    const allDone = level.missions.every((m) => Boolean(nextCompletedMissions[m.id]));
    const nextCompletedLevels = new Set(this.state.completedLevels);
    let nextHighest = this.state.highestUnlockedLevel;
    const nextUnlockedArenas = new Set(this.state.unlockedArenas);

    if (allDone && !nextCompletedLevels.has(level.id)) {
      nextCompletedLevels.add(level.id);
      levelCompletedNow = true;
      rewardCoins += level.bonusCoins;
      rewardXp += level.bonusXp;
      if (level.id < 100 && level.id + 1 > nextHighest) {
        nextHighest = level.id + 1;
        unlockedLevelNow = nextHighest;
        nextUnlockedArenas.add(getArenaForLevel(nextHighest).id);
      }
    }

    const updated = this.commit({
      ...this.state,
      coins: this.state.coins + rewardCoins,
      xp: this.state.xp + rewardXp,
      highestUnlockedLevel: nextHighest,
      completedLevels: Array.from(nextCompletedLevels).sort((a, b) => a - b),
      completedMissions: nextCompletedMissions,
      missionProgress: nextMissionProgress,
      unlockedArenas: Array.from(nextUnlockedArenas),
    });

    return {
      newlyCompleted: true,
      levelCompletedNow,
      unlockedLevelNow,
      rewardCoins,
      rewardXp,
      state: updated,
    };
  }

  public purchaseSkin(skinId: PlaneSkinId): EconomyTransactionResult {
    const skin = PLANE_SKINS_BY_ID[skinId];
    if (!skin) {
      return { ok: false, reason: 'Unknown skin.', state: this.getState() };
    }
    if (this.state.ownedSkins.includes(skinId)) {
      const updated = this.commit({ ...this.state, equippedSkin: skinId });
      return { ok: true, state: updated };
    }
    if (this.state.coins < skin.price) {
      return {
        ok: false,
        reason: `Need ${skin.price - this.state.coins} more coins.`,
        state: this.getState(),
      };
    }

    const updated = this.commit({
      ...this.state,
      coins: Math.max(0, this.state.coins - skin.price),
      ownedSkins: [...this.state.ownedSkins, skinId],
      equippedSkin: skinId,
    });
    return { ok: true, state: updated };
  }

  public equipSkin(skinId: PlaneSkinId): EconomyTransactionResult {
    if (!this.state.ownedSkins.includes(skinId)) {
      return { ok: false, reason: 'Skin is locked.', state: this.getState() };
    }
    if (this.state.equippedSkin === skinId) {
      return { ok: true, state: this.getState() };
    }
    const updated = this.commit({
      ...this.state,
      equippedSkin: skinId,
    });
    return { ok: true, state: updated };
  }

  public purchasePowerUp(
    powerUpId: PowerUpId,
    currency: 'coins' | 'xp' = 'coins'
  ): EconomyTransactionResult {
    const cfg = POWER_UPS_BY_ID[powerUpId];
    if (!cfg) {
      return { ok: false, reason: 'Unknown power-up.', state: this.getState() };
    }
    const currentCount = this.state.powerUpInventory[powerUpId] ?? 0;
    if (currentCount >= 99) {
      return { ok: false, reason: 'Max stock reached (99).', state: this.getState() };
    }

    if (currency === 'xp') {
      if (!cfg.priceXp) {
        return { ok: false, reason: 'Cannot buy with XP.', state: this.getState() };
      }
      if (this.state.xp < cfg.priceXp) {
        return {
          ok: false,
          reason: `Need ${cfg.priceXp - this.state.xp} more XP.`,
          state: this.getState(),
        };
      }
      const updated = this.commit({
        ...this.state,
        xp: Math.max(0, this.state.xp - cfg.priceXp),
        powerUpInventory: {
          ...this.state.powerUpInventory,
          [powerUpId]: currentCount + 1,
        },
      });
      return { ok: true, state: updated };
    }

    if (this.state.coins < cfg.priceCoins) {
      return {
        ok: false,
        reason: `Need ${cfg.priceCoins - this.state.coins} more coins.`,
        state: this.getState(),
      };
    }
    const updated = this.commit({
      ...this.state,
      coins: Math.max(0, this.state.coins - cfg.priceCoins),
      powerUpInventory: {
        ...this.state.powerUpInventory,
        [powerUpId]: currentCount + 1,
      },
    });
    return { ok: true, state: updated };
  }

  public consumePowerUp(powerUpId: PowerUpId): EconomyTransactionResult {
    const currentCount = this.state.powerUpInventory[powerUpId] ?? 0;
    if (currentCount <= 0) {
      return { ok: false, reason: 'Out of stock.', state: this.getState() };
    }
    const updated = this.commit({
      ...this.state,
      powerUpInventory: {
        ...this.state.powerUpInventory,
        [powerUpId]: currentCount - 1,
      },
    });
    return { ok: true, state: updated };
  }

  public purchaseExchangePack(packId: string): EconomyTransactionResult {
    const pack = EXCHANGE_PACKS.find((p) => p.id === packId);
    if (!pack) {
      return { ok: false, reason: 'Pack not found.', state: this.getState() };
    }
    const available = pack.costCurrency === 'coins' ? this.state.coins : this.state.xp;
    if (available < pack.costAmount) {
      return {
        ok: false,
        reason: `Need ${pack.costAmount - available} more ${pack.costCurrency.toUpperCase()}.`,
        state: this.getState(),
      };
    }

    const nextCoins =
      this.state.coins +
      (pack.rewardCurrency === 'coins' ? pack.rewardAmount : 0) -
      (pack.costCurrency === 'coins' ? pack.costAmount : 0);
    const nextXp =
      this.state.xp +
      (pack.rewardCurrency === 'xp' ? pack.rewardAmount : 0) -
      (pack.costCurrency === 'xp' ? pack.costAmount : 0);

    const updated = this.commit({
      ...this.state,
      coins: Math.max(0, nextCoins),
      xp: Math.max(0, nextXp),
    });
    return { ok: true, state: updated };
  }

  public spendCoinsForRevive(cost: number): EconomyTransactionResult {
    const safeCost = Math.max(1, Math.floor(cost));
    if (this.state.coins < safeCost) {
      return {
        ok: false,
        reason: `Need ${safeCost - this.state.coins} more coins to revive.`,
        state: this.getState(),
      };
    }
    const updated = this.commit({
      ...this.state,
      coins: Math.max(0, this.state.coins - safeCost),
    });
    return { ok: true, state: updated };
  }
}

export const playerProgressStore = new PlayerProgressStore(new LocalStorageProgressAdapter());
