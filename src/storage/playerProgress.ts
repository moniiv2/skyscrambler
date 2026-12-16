import { isValidSkinId, PLANE_SKINS_BY_ID } from '../config/skins';
import { PlaneSkinId, PlayerProgress } from '../types/game';

const PROGRESS_STORAGE_KEY = 'skyscrambler_player_progress';

export interface ProgressPersistenceAdapter {
  load(): PlayerProgress;
  save(state: PlayerProgress): void;
}

function sanitizeProgress(raw: unknown): PlayerProgress {
  const fallback: PlayerProgress = {
    coins: 0,
    ownedSkins: ['classic'],
    equippedSkin: 'classic',
  };

  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const record = raw as Partial<PlayerProgress>;
  const coins =
    typeof record.coins === 'number' && Number.isFinite(record.coins) && record.coins >= 0
      ? Math.floor(record.coins)
      : 0;

  const ownedSet = new Set<PlaneSkinId>(['classic']);
  if (Array.isArray(record.ownedSkins)) {
    for (const item of record.ownedSkins) {
      if (isValidSkinId(item)) {
        ownedSet.add(item);
      }
    }
  }

  const ownedSkins = Array.from(ownedSet);
  const equippedSkin =
    isValidSkinId(record.equippedSkin) && ownedSet.has(record.equippedSkin)
      ? record.equippedSkin
      : 'classic';

  return { coins, ownedSkins, equippedSkin };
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

/**
 * Isolated currency & hangar inventory manager.
 * Uses synchronous read-modify-write guards against corrupted data, negative balances,
 * duplicate skin purchases, and double-click transaction races.
 */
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
      ownedSkins: [...this.state.ownedSkins],
      equippedSkin: this.state.equippedSkin,
    };
  }

  private commit(next: PlayerProgress): PlayerProgress {
    this.state = sanitizeProgress(next);
    this.adapter.save(this.state);
    const snapshot = this.getState();
    this.listeners.forEach((cb) => cb(snapshot));
    return snapshot;
  }

  public addCoins(amount: number): PlayerProgress {
    const safeAmount = Number.isFinite(amount) ? Math.floor(amount) : 0;
    if (safeAmount <= 0) return this.getState();
    return this.commit({
      ...this.state,
      coins: this.state.coins + safeAmount,
    });
  }

  public purchaseSkin(skinId: PlaneSkinId): EconomyTransactionResult {
    const skin = PLANE_SKINS_BY_ID[skinId];
    if (!skin) {
      return { ok: false, reason: 'Unknown skin.', state: this.getState() };
    }
    if (this.state.ownedSkins.includes(skinId)) {
      // Already owned — just equip cleanly without deducting coins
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
