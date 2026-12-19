import React, { useMemo, useState } from 'react';
import { Check, Lock, Play, X, RotateCcw } from 'lucide-react';
import { ARENAS } from '../config/arenas';
import { LEVELS, getLevelById } from '../config/levels';
import { ArenaId, LevelConfig, PlayerProgress } from '../types/game';
import { CoinBadge, XpBadge } from './CoinBadge';

interface LevelsScreenProps {
  progress: PlayerProgress;
  onSelectLevel: (levelId: number) => void;
  onPlayLevel: (levelId: number) => void;
}

export const LevelsScreen: React.FC<LevelsScreenProps> = ({
  progress,
  onSelectLevel,
  onPlayLevel,
}) => {
  const [selectedArenaFilter, setSelectedArenaFilter] = useState<ArenaId | 'all'>('all');
  const [modalLevelId, setModalLevelId] = useState<number | null>(null);

  const completedSet = useMemo(() => new Set(progress.completedLevels), [progress.completedLevels]);
  const modalLevel: LevelConfig | null = modalLevelId ? getLevelById(modalLevelId) : null;

  const visibleArenas = useMemo(
    () =>
      selectedArenaFilter === 'all'
        ? ARENAS
        : ARENAS.filter((a) => a.id === selectedArenaFilter),
    [selectedArenaFilter]
  );

  const openLevelModal = (levelId: number) => {
    setModalLevelId(levelId);
    if (levelId <= progress.highestUnlockedLevel) {
      onSelectLevel(levelId);
    }
  };

  return (
    <main className="w-full max-w-6xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-10 space-y-5">
      {/* Header & Arena Filter */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-arcade text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            100 Levels · 5 Arenas
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Complete every mission in a level to unlock the next sortie and earn bonus Coins & XP.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-400 shrink-0">
          <span>Completed: <strong className="font-mono-tabular text-emerald-600 dark:text-emerald-400">{completedSet.size}/100</strong></span>
          <span>Unlocked: <strong className="font-mono-tabular text-sky-600 dark:text-sky-400">{progress.highestUnlockedLevel}/100</strong></span>
        </div>
      </div>

      {/* Arena Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedArenaFilter('all')}
          className={`px-3 py-1.5 text-xs font-arcade font-bold border-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            selectedArenaFilter === 'all'
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-500 dark:border-sky-300'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-slate-900 dark:hover:border-slate-500'
          }`}
        >
          All Arenas
        </button>
        {ARENAS.map((arena) => {
          const active = selectedArenaFilter === arena.id;
          const unlocked = progress.unlockedArenas.includes(arena.id);
          return (
            <button
              key={arena.id}
              type="button"
              onClick={() => setSelectedArenaFilter(arena.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-arcade font-bold border-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-500 dark:border-sky-300'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-slate-900 dark:hover:border-slate-500'
              }`}
            >
              {!unlocked && <Lock className="w-3 h-3 opacity-60" />}
              <span>A{arena.index}: {arena.name}</span>
            </button>
          );
        })}
      </div>

      {/* Arena Sections */}
      <div className="space-y-5">
        {visibleArenas.map((arena) => {
          const arenaLevels = LEVELS.filter((l) => l.arenaId === arena.id);
          const arenaDone = arenaLevels.filter((l) => completedSet.has(l.id)).length;
          const arenaUnlocked = progress.unlockedArenas.includes(arena.id);

          return (
            <section
              key={arena.id}
              className={`arcade-panel bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5 ${
                arenaUnlocked ? '' : 'opacity-85'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-200 dark:border-slate-800 pb-2.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`font-arcade text-xl sm:text-2xl font-bold ${arena.accentClass}`}>
                      Arena {arena.index}: {arena.name}
                    </span>
                    {!arenaUnlocked && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Unlock at Lv {arena.levelStart}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Levels {arena.levelStart}–{arena.levelEnd} · {arena.description}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono-tabular text-xs font-bold text-slate-900 dark:text-white">
                    {arenaDone} / 20 Cleared
                  </div>
                  <div className="w-28 h-2 bg-slate-200 dark:bg-slate-800 mt-1 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${(arenaDone / 20) * 100}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* 20 Level Tiles */}
              <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-10 gap-2">
                {arenaLevels.map((lvl) => {
                  const isCompleted = completedSet.has(lvl.id);
                  const isUnlocked = lvl.id <= progress.highestUnlockedLevel;
                  const isCurrent = lvl.id === progress.currentLevel;
                  const doneMissions = lvl.missions.filter((m) => progress.completedMissions[m.id]).length;
                  const hasPartial = !isCompleted && doneMissions > 0;

                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => openLevelModal(lvl.id)}
                      className={`relative flex flex-col items-center justify-center min-h-[56px] p-1.5 border-2 transition-transform active:translate-y-0.5 cursor-pointer ${
                        isCompleted
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                          : isCurrent
                            ? 'border-sky-600 bg-sky-100 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200 ring-2 ring-amber-400'
                            : hasPartial
                              ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                              : isUnlocked
                                ? 'border-slate-900 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white hover:bg-sky-50 dark:hover:bg-slate-700'
                                : 'border-slate-300 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 text-slate-400 dark:text-slate-600'
                      }`}
                      aria-label={`Level ${lvl.id}: ${lvl.name}${isCompleted ? ' (Completed)' : isUnlocked ? '' : ' (Locked)'}`}
                    >
                      <div className="flex items-center gap-0.5 font-arcade text-base font-bold leading-none">
                        <span>{lvl.id}</span>
                        {isCompleted && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 stroke-[3]" />}
                        {!isUnlocked && <Lock className="w-3 h-3" />}
                      </div>

                      <div className="text-[10px] font-mono-tabular mt-1 opacity-80 leading-none">
                        {doneMissions}/{lvl.missions.length}
                      </div>

                      {hasPartial && (
                        <div className="absolute bottom-0 inset-x-0 h-1 bg-amber-200 dark:bg-amber-900">
                          <div
                            className="h-full bg-amber-500"
                            style={{ width: `${(doneMissions / lvl.missions.length) * 100}%` }}
                          />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Level Detail & Missions Modal */}
      {modalLevel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="level-modal-title"
          onClick={() => setModalLevelId(null)}
        >
          <div
            className="arcade-panel w-full max-w-lg bg-white dark:bg-slate-900 p-5 text-slate-900 dark:text-slate-100 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b-2 border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <div className={`text-xs font-bold uppercase tracking-wider ${ARENAS.find((a) => a.id === modalLevel.arenaId)?.accentClass ?? ''}`}>
                  Arena {modalLevel.arenaIndex} · {ARENAS.find((a) => a.id === modalLevel.arenaId)?.name}
                </div>
                <h2 id="level-modal-title" className="font-arcade text-2xl sm:text-3xl font-bold mt-0.5 leading-tight">
                  Level {modalLevel.id}: {modalLevel.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalLevelId(null)}
                aria-label="Close level details"
                className="arcade-btn p-1.5 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Missions list */}
            <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
              {modalLevel.missions.map((mission) => {
                const done = Boolean(progress.completedMissions[mission.id]);
                const rawVal = progress.missionProgress[mission.id] ?? 0;
                const currentVal = done ? mission.target : Math.min(mission.target, rawVal);
                const pct = Math.min(100, Math.round((currentVal / Math.max(1, mission.target)) * 100));

                return (
                  <div
                    key={mission.id}
                    className={`p-3 border-2 ${
                      done
                        ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : 'border-slate-900 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-bold text-sm text-slate-900 dark:text-white">
                          {done && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 stroke-[3] shrink-0" />}
                          <span>{mission.title}</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          {mission.description}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 shrink-0 ${
                          done
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {done ? 'Done' : 'Active'}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-3">
                      <div className="flex-1 flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className={`h-full ${done ? 'bg-emerald-500' : 'bg-sky-500'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-mono-tabular text-slate-600 dark:text-slate-400 shrink-0">
                          {Math.floor(currentVal * 10) / 10}/{mission.target}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <CoinBadge coins={mission.rewardCoins} size="sm" />
                        <XpBadge xp={mission.rewardXp} size="sm" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Level Clear Bonus */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 bg-amber-50 dark:bg-slate-800 border-2 border-slate-900 dark:border-slate-700 text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200">Level Completion Bonus</span>
              <div className="flex items-center gap-3">
                <CoinBadge coins={modalLevel.bonusCoins} size="sm" />
                <XpBadge xp={modalLevel.bonusXp} size="sm" />
              </div>
            </div>

            {/* Action Button */}
            {modalLevel.id <= progress.highestUnlockedLevel ? (
              <button
                type="button"
                onClick={() => {
                  const id = modalLevel.id;
                  setModalLevelId(null);
                  onPlayLevel(id);
                }}
                className="arcade-btn w-full flex items-center justify-center gap-2 py-3 min-h-[48px] bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-arcade text-xl font-bold cursor-pointer"
              >
                {completedSet.has(modalLevel.id) ? (
                  <>
                    <RotateCcw className="w-5 h-5" />
                    <span>Replay Level {modalLevel.id}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5 fill-current" />
                    <span>Play Level {modalLevel.id}</span>
                  </>
                )}
              </button>
            ) : (
              <div className="w-full flex items-center justify-center gap-2 py-3 min-h-[48px] border-2 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-arcade text-base font-bold">
                <Lock className="w-4 h-4" />
                <span>Complete Level {modalLevel.id - 1} to Unlock</span>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
};
