import React, { useMemo, useState } from 'react';
import { Check, Lock, Trophy, X } from 'lucide-react';
import {
  ACHIEVEMENT_CATALOG,
  formatAchievementProgress,
  type AchievementCategory,
  type CareerProgress,
  type UnlockedAchievementMap,
} from '../game/achievements';

interface AchievementsModalProps {
  open: boolean;
  progress: CareerProgress;
  unlocked: UnlockedAchievementMap;
  onClose: () => void;
}

type FilterTab = 'all' | AchievementCategory;

const FILTER_TABS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'combat', label: 'Combat' },
  { id: 'waves', label: 'Waves' },
  { id: 'tactics', label: 'Tactics' },
];

export const AchievementsModal: React.FC<AchievementsModalProps> = React.memo(({
  open,
  progress,
  unlocked,
  onClose,
}) => {
  const [filter, setFilter] = useState<FilterTab>('all');

  const unlockedCount = useMemo(
    () => ACHIEVEMENT_CATALOG.filter((a) => unlocked[a.id] !== undefined).length,
    [unlocked],
  );

  const visibleItems = useMemo(() => {
    if (filter === 'all') return ACHIEVEMENT_CATALOG;
    return ACHIEVEMENT_CATALOG.filter((a) => a.category === filter);
  }, [filter]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="achievements-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-[#0f1522]/96 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15">
              <Trophy className="h-5 w-5 text-amber-300" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="achievements-modal-title"
                className="font-display text-xl font-bold text-slate-50"
              >
                Battle Achievements
              </h2>
              <p className="text-xs text-slate-400">
                {unlockedCount} of {ACHIEVEMENT_CATALOG.length} milestones unlocked across all campaigns
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close achievements dialog"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Career Summary Strip */}
        <div className="grid grid-cols-3 gap-2 border-b border-slate-800 bg-[#0b1019] px-4 py-3 sm:px-6">
          <div>
            <div className="text-[11px] font-medium text-slate-400">Lifetime Kills</div>
            <div className="font-mono-num text-sm sm:text-base font-bold text-amber-300">
              {progress.lifetimeKills.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-400">Highest Wave</div>
            <div className="font-mono-num text-sm sm:text-base font-bold text-emerald-300">
              Wave {progress.highestWave}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-400">Gold Earned</div>
            <div className="font-mono-num text-sm sm:text-base font-bold text-slate-100">
              {progress.lifetimeGoldEarned.toLocaleString()}g
            </div>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex items-center justify-between gap-2 px-4 pt-3 sm:px-6">
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#0b1019] p-1 border border-slate-800">
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Achievement List */}
        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-6 sm:pb-5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {visibleItems.map((def) => {
              const status = formatAchievementProgress(def, progress, unlocked[def.id]);
              return (
                <div
                  key={def.id}
                  className={`rounded-lg border p-3 transition-colors ${
                    status.unlocked
                      ? 'border-amber-400/50 bg-[#141d2e]'
                      : 'border-slate-800 bg-[#0b0f18]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-sm font-bold ${
                            status.unlocked ? 'text-amber-200' : 'text-slate-100'
                          }`}
                        >
                          {def.title}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">
                        {def.description}
                      </p>
                    </div>

                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                        status.unlocked
                          ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-slate-700 bg-slate-900 text-slate-500'
                      }`}
                      aria-label={status.unlocked ? 'Unlocked' : 'Locked'}
                    >
                      {status.unlocked ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-2.5">
                    <div className="flex items-center justify-between text-[11px] font-mono-num">
                      <span className={status.unlocked ? 'text-emerald-300' : 'text-slate-400'}>
                        {status.unlocked ? 'Unlocked' : 'Progress'}
                      </span>
                      <span className="text-slate-300">
                        {status.current.toLocaleString()} / {status.target.toLocaleString()}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full transition-all duration-300 ${
                          status.unlocked ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                        style={{ width: `${status.pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
});
