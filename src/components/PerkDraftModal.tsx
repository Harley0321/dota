import React from 'react';
import { Shield, Sparkles, Swords, Coins, Zap } from 'lucide-react';
import { PERK_BY_ID } from '../game/data';
import type { PerkDef, PerkId } from '../game/types';

interface PerkDraftModalProps {
  wave: number;
  choices: PerkId[] | null;
  activePerks: PerkId[];
  onPickPerk: (perkId: PerkId) => void;
}

const CATEGORY_ICON: Record<PerkDef['category'], React.FC<{ className?: string }>> = {
  Offense: Swords,
  Arcane: Zap,
  Economy: Coins,
  Defense: Shield,
};

export const PerkDraftModal: React.FC<PerkDraftModalProps> = React.memo(
  ({ wave, choices, activePerks, onPickPerk }) => {
    if (!choices || choices.length === 0) return null;

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="perk-draft-title"
        data-testid="perk-draft-modal"
      >
        <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-amber-400/50 bg-[#101622] p-4 sm:p-6 text-slate-100 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-400/45 bg-amber-500/15">
                <Sparkles className="h-5 w-5 text-amber-300" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="perk-draft-title"
                  className="font-display text-xl font-bold text-slate-50"
                >
                  Citadel Perk Draft · Wave {wave} Cleared
                </h2>
                <p className="text-xs text-slate-400">
                  Choose 1 permanent blessing for the remainder of this match
                </p>
              </div>
            </div>
            <span className="font-mono-num rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-amber-300">
              Owned: {activePerks.length}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {choices.map((perkId) => {
              const def = PERK_BY_ID[perkId];
              if (!def) return null;
              const Icon = CATEGORY_ICON[def.category];
              return (
                <button
                  key={perkId}
                  type="button"
                  data-testid={`perk-choice-${perkId}`}
                  onClick={() => onPickPerk(perkId)}
                  className="group relative flex flex-col justify-between rounded-xl border border-slate-700/90 bg-[#0b1019] p-4 text-left transition-colors hover:border-amber-400 hover:bg-[#141d2e] focus-visible:outline-2 focus-visible:outline-amber-300 cursor-pointer"
                >
                  <span
                    className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-xl"
                    style={{ backgroundColor: def.accentColor }}
                    aria-hidden="true"
                  />
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                        style={{
                          borderColor: `${def.accentColor}66`,
                          color: def.accentColor,
                        }}
                      >
                        <Icon className="h-3 w-3" aria-hidden="true" />
                        <span>{def.category}</span>
                      </span>
                    </div>

                    <h3 className="mt-2.5 font-display text-base font-bold text-slate-50 group-hover:text-amber-200">
                      {def.name}
                    </h3>

                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      {def.summary}
                    </p>
                  </div>

                  <div className="mt-4 inline-flex items-center justify-center rounded-md bg-amber-500/15 border border-amber-400/40 px-3 py-1.5 text-xs font-bold text-amber-200 group-hover:bg-amber-500 group-hover:text-slate-950 transition-colors">
                    Select {def.name}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  },
);
