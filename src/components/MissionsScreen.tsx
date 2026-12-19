import React, { useMemo, useState } from 'react';
import { Check, Lock, Play, Trophy, Zap, Target } from 'lucide-react';
import { ARENAS, getArenaForLevel } from '../config/arenas';
import { LEVELS, TOTAL_MISSIONS_COUNT } from '../config/levels';
import { ArenaId, MissionConfig, PlayerProgress } from '../types/game';
import { CoinBadge, XpBadge } from './CoinBadge';

interface MissionsScreenProps {
  progress: PlayerProgress;
  onPlayLevel: (levelId: number) => void;
}

type MissionFilter = 'active' | 'completed' | 'all';

export const MissionsScreen: React.FC<MissionsScreenProps> = ({
  progress,
  onPlayLevel,
}) => {
  const [filter, setFilter] = useState<MissionFilter>('active');
  const [arenaFilter, setArenaFilter] = useState<ArenaId | 'all'>('all');

  const completedSet = useMemo(() => new Set(progress.completedLevels), [progress.completedLevels]);
  const currentArena = getArenaForLevel(progress.currentLevel);

  const allMissions = useMemo(() => {
    const list: { mission: MissionConfig; arenaId: ArenaId; levelName: string; unlocked: boolean }[] = [];
    for (const lvl of LEVELS) {
      const unlocked = lvl.id <= progress.highestUnlockedLevel;
      for (const m of lvl.missions) {
        list.push({ mission: m, arenaId: lvl.arenaId, levelName: lvl.name, unlocked });
      }
    }
    return list;
  }, [progress.highestUnlockedLevel]);

  const completedCount = useMemo(
    () => allMissions.filter((item) => progress.completedMissions[item.mission.id]).length,
    [allMissions, progress.completedMissions]
  );

  const outstandingCount = TOTAL_MISSIONS_COUNT - completedCount;
  const overallLevelPct = Math.round((completedSet.size / 100) * 100);
  const overallMissionPct = Math.round((completedCount / Math.max(1, TOTAL_MISSIONS_COUNT)) * 100);

  const nextLockedArena = ARENAS.find((a) => !progress.unlockedArenas.includes(a.id));

  const filteredMissions = useMemo(() => {
    return allMissions
      .filter((item) => (arenaFilter === 'all' ? true : item.arenaId === arenaFilter))
      .filter((item) => {
        const done = Boolean(progress.completedMissions[item.mission.id]);
        if (filter === 'active') return !done;
        if (filter === 'completed') return done;
        return true;
      })
      .slice(0, 60);
  }, [allMissions, arenaFilter, filter, progress.completedMissions]);

  return (
    <main className="w-full max-w-6xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-10 space-y-5">
      <div>
        <h1 className="font-arcade text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Missions & Progression
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
          Track completed objectives, arena milestones, and earn Coins & XP across all 100 levels.
        </p>
      </div>

      {/* Summary KPI Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="arcade-panel bg-white dark:bg-slate-900 p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Trophy className="w-3.5 h-3.5 text-sky-500" />
            <span>Current Level</span>
          </div>
          <div className="font-arcade text-2xl sm:text-3xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-1">
            {progress.currentLevel} <span className="text-sm font-sans text-slate-500">/ 100</span>
          </div>
          <div className={`text-[11px] font-semibold mt-0.5 ${currentArena.accentClass}`}>
            {currentArena.name}
          </div>
        </div>

        <div className="arcade-panel bg-white dark:bg-slate-900 p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Check className="w-3.5 h-3.5 text-emerald-500" />
            <span>Levels Cleared</span>
          </div>
          <div className="font-arcade text-2xl sm:text-3xl font-bold font-mono-tabular text-emerald-600 dark:text-emerald-400 mt-1">
            {completedSet.size} <span className="text-sm font-sans text-slate-500">/ 100</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {overallLevelPct}% Complete
          </div>
        </div>

        <div className="arcade-panel bg-white dark:bg-slate-900 p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Target className="w-3.5 h-3.5 text-amber-500" />
            <span>Missions Done</span>
          </div>
          <div className="font-arcade text-2xl sm:text-3xl font-bold font-mono-tabular text-amber-600 dark:text-amber-400 mt-1">
            {completedCount} <span className="text-sm font-sans text-slate-500">/ {TOTAL_MISSIONS_COUNT}</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {outstandingCount} remaining ({overallMissionPct}%)
          </div>
        </div>

        <div className="arcade-panel bg-white dark:bg-slate-900 p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Zap className="w-3.5 h-3.5 text-violet-500" />
            <span>Total XP</span>
          </div>
          <div className="font-arcade text-2xl sm:text-3xl font-bold font-mono-tabular text-violet-600 dark:text-violet-400 mt-1">
            {progress.xp}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {nextLockedArena
              ? `Next arena: Lv ${nextLockedArena.levelStart}`
              : 'All 5 arenas unlocked!'}
          </div>
        </div>
      </section>

      {/* Arena Breakdown Bars */}
      <section className="arcade-panel bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-arcade text-xl font-bold text-slate-900 dark:text-white">
            Arena Progress
          </h2>
          {nextLockedArena && (
            <span className="text-xs text-slate-600 dark:text-slate-400">
              Next unlock: <strong className={nextLockedArena.accentClass}>{nextLockedArena.name}</strong> at Level {nextLockedArena.levelStart}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {ARENAS.map((arena) => {
            const arenaLevels = LEVELS.filter((l) => l.arenaId === arena.id);
            const doneLvls = arenaLevels.filter((l) => completedSet.has(l.id)).length;
            const unlocked = progress.unlockedArenas.includes(arena.id);
            const pct = Math.round((doneLvls / 20) * 100);
            return (
              <div
                key={arena.id}
                className={`p-2.5 border-2 ${
                  unlocked
                    ? 'border-slate-900 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70'
                    : 'border-slate-300 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900 opacity-65'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-xs font-bold">
                  <span className={arena.accentClass}>A{arena.index}: {arena.name}</span>
                  {!unlocked && <Lock className="w-3 h-3 text-slate-400" />}
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-600 dark:text-slate-400 mt-1">
                  <span>{doneLvls}/20 Lv</span>
                  <span>{pct}%</span>
                </div>
                <div className="h-2 bg-slate-200 dark:bg-slate-700 mt-1 overflow-hidden">
                  <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5">
          {(['active', 'completed', 'all'] as MissionFilter[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 text-xs font-arcade font-bold capitalize border-2 cursor-pointer transition-colors ${
                filter === tab
                  ? 'bg-sky-500 text-white border-slate-900 dark:border-sky-300'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter missions by arena"
          value={arenaFilter}
          onChange={(e) => setArenaFilter(e.target.value as ArenaId | 'all')}
          className="px-2.5 py-1.5 text-xs font-semibold border-2 border-slate-900 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 cursor-pointer"
        >
          <option value="all">All Arenas</option>
          {ARENAS.map((a) => (
            <option key={a.id} value={a.id}>
              Arena {a.index}: {a.name}
            </option>
          ))}
        </select>
      </div>

      {/* Mission List */}
      {filteredMissions.length === 0 ? (
        <div className="arcade-panel bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-600 dark:text-slate-400">
          {filter === 'completed'
            ? 'No completed missions in this filter yet. Take flight to earn rewards!'
            : 'Every mission in this filter is already completed!'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredMissions.map(({ mission, levelName, unlocked }) => {
            const done = Boolean(progress.completedMissions[mission.id]);
            const rawVal = progress.missionProgress[mission.id] ?? 0;
            const currentVal = done ? mission.target : Math.min(mission.target, rawVal);
            const pct = Math.min(100, Math.round((currentVal / Math.max(1, mission.target)) * 100));

            return (
              <article
                key={mission.id}
                className={`p-3.5 border-2 flex flex-col justify-between gap-2.5 ${
                  done
                    ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                    : 'border-slate-900 dark:border-slate-700 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Level {mission.levelId} · {levelName}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5 mt-0.5">
                      {done && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 stroke-[3] shrink-0" />}
                      <span className="truncate">{mission.title}</span>
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      {mission.description}
                    </p>
                  </div>

                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onPlayLevel(mission.levelId)}
                      className="arcade-btn flex items-center gap-1 px-2.5 py-1.5 bg-sky-500 hover:bg-sky-400 text-white text-xs font-arcade font-bold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Play</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 shrink-0">
                      <Lock className="w-3 h-3" />
                      <span>Lv {mission.levelId}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3">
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
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};
