import React from 'react';
import { Coins, Flame, RotateCcw, ShieldAlert, Sparkles, Swords, X } from 'lucide-react';
import { MASTERY_NODE_LIST } from '../game/data';
import type { GameModeId, MasteryId, MasteryRanks } from '../game/types';

interface MasteryModalProps {
  open: boolean;
  masteryShards: number;
  masteryRanks: MasteryRanks;
  masteryActive: boolean;
  gameMode: GameModeId;
  onUpgradeNode: (nodeId: MasteryId) => void;
  onRespec: () => void;
  onClose: () => void;
}

const BRANCH_META: Record<
  'Heroes' | 'Economy' | 'Arcane',
  { accentText: string; badgeClass: string; icon: React.ReactNode }
> = {
  Heroes: {
    accentText: 'text-rose-300',
    badgeClass: 'border-rose-400/40 bg-rose-500/15 text-rose-200',
    icon: <Swords className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />,
  },
  Economy: {
    accentText: 'text-amber-300',
    badgeClass: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
    icon: <Coins className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />,
  },
  Arcane: {
    accentText: 'text-sky-300',
    badgeClass: 'border-sky-400/40 bg-sky-500/15 text-sky-200',
    icon: <Flame className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />,
  },
};

export const MasteryModal: React.FC<MasteryModalProps> = React.memo(({
  open,
  masteryShards,
  masteryRanks,
  masteryActive,
  gameMode,
  onUpgradeNode,
  onRespec,
  onClose,
}) => {
  if (!open) return null;

  let totalSpent = 0;
  let totalMax = 0;
  for (const node of MASTERY_NODE_LIST) {
    totalSpent += masteryRanks[node.id] ?? 0;
    totalMax += node.maxRank;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mastery-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-[#0f1522]/96 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15">
              <Sparkles className="h-4.5 w-4.5 text-amber-300" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="mastery-modal-title"
                className="font-display text-xl font-bold text-slate-50"
              >
                Citadel Mastery Tree
              </h2>
              <p className="text-xs text-slate-400">
                Permanent talent upgrades earned from Roshan kills (+1) &amp; Victories (+3)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              data-testid="mastery-shards-balance"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span className="font-mono-num">{masteryShards}</span>
              <span>Shards</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Citadel Mastery dialog"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {!masteryActive && (
            <div
              data-testid="mastery-chimps-warning"
              className="flex items-center gap-2.5 rounded-lg border border-red-500/45 bg-red-950/45 px-3.5 py-2.5 text-xs text-red-200"
            >
              <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
              <span>
                CHIMPS rules active ({gameMode.toUpperCase()}): Mastery bonuses are suspended in this match, but you can still invest Shards for other modes.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MASTERY_NODE_LIST.map((node) => {
              const rank = masteryRanks[node.id] ?? 0;
              const isMax = rank >= node.maxRank;
              const canUpgrade = !isMax && masteryShards >= node.costPerRank;
              const branch = BRANCH_META[node.branch];

              return (
                <div
                  key={node.id}
                  data-testid={`mastery-card-${node.id}`}
                  className={`flex flex-col justify-between rounded-lg border p-3.5 transition-colors ${
                    rank > 0
                      ? 'border-amber-400/45 bg-[#0e1522]'
                      : 'border-slate-800 bg-[#0b0f18]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${branch.badgeClass}`}
                      >
                        {branch.icon}
                        <span>{node.branch}</span>
                      </span>
                      <span className="font-mono-num text-xs font-bold text-slate-300">
                        Rank {rank}/{node.maxRank}
                      </span>
                    </div>

                    <h3 className="mt-2 font-display text-sm font-bold text-slate-100">
                      {node.name}
                    </h3>
                    <div className={`mt-0.5 font-mono-num text-[11px] font-semibold ${branch.accentText}`}>
                      {node.rankEffectLabel(rank)}
                    </div>

                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                      {node.summary}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
                    {/* Rank pips */}
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      {Array.from({ length: node.maxRank }, (_, i) => (
                        <span
                          key={i}
                          className={`h-2 w-5 rounded-sm transition-colors ${
                            i < rank ? 'bg-amber-400' : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>

                    {isMax ? (
                      <span className="font-mono-num text-[11px] font-bold text-emerald-300">
                        MAXED
                      </span>
                    ) : (
                      <button
                        type="button"
                        data-testid={`mastery-upgrade-${node.id}`}
                        disabled={!canUpgrade}
                        onClick={() => onUpgradeNode(node.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span>Upgrade</span>
                        <span className="font-mono-num">({node.costPerRank})</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#0c111b] px-5 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="mastery-respec-btn"
              disabled={totalSpent === 0}
              onClick={onRespec}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              <RotateCcw className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>Free Respec ({totalSpent}/{totalMax})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
});
