import React, { useMemo, useState } from 'react';
import { Shield, Skull, Sparkles, Swords, X } from 'lucide-react';
import { CREEP_ARCHETYPE_ORDER, CREEP_BASE_STATS } from '../game/data';
import type { CreepType } from '../game/types';
import { CreepPreviewIcon } from './CreepPreviewIcon';

interface DireBestiaryModalProps {
  open: boolean;
  sandboxMode: boolean;
  onSpawnCreep: (type: CreepType) => void;
  onClose: () => void;
}

export const DireBestiaryModal: React.FC<DireBestiaryModalProps> = React.memo(
  ({ open, sandboxMode, onSpawnCreep, onClose }) => {
    const [selectedType, setSelectedType] = useState<CreepType>('roshan');

    const entries = useMemo(
      () => CREEP_ARCHETYPE_ORDER.map((type) => ({ type, stats: CREEP_BASE_STATS[type] })),
      [],
    );

    if (!open) return null;

    const activeStats = CREEP_BASE_STATS[selectedType];

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dire-bestiary-title"
        data-testid="dire-bestiary-modal"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="animate-modal-in flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-rose-500/40 bg-[#0d111a]/97 text-slate-100 shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-500/45 bg-rose-500/15">
                <Skull className="h-5 w-5 text-rose-300" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="dire-bestiary-title"
                  className="font-display text-xl font-bold text-slate-50"
                >
                  Dire Creep Bestiary
                </h2>
                <p className="text-xs text-slate-400">
                  Dota 2 Dire forces · Base combat telemetry, special skills &amp; counter-play dossier
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Dire creep bestiary"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {/* Archetype Roster Selector Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {entries.map(({ type, stats }) => {
                const active = selectedType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    data-testid={`bestiary-tab-${type}`}
                    aria-pressed={active}
                    onClick={() => setSelectedType(type)}
                    className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-500/15 ring-1 ring-amber-400/50'
                        : 'border-slate-800 bg-slate-900/75 hover:border-slate-600 hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#070a10]">
                      <CreepPreviewIcon
                        type={type}
                        alt={stats.name}
                        variant="portrait"
                        className="h-full w-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-2 leading-tight">
                      <div className="truncate text-xs font-bold text-slate-100">
                        {stats.name}
                      </div>
                      <div className="mt-0.5 truncate text-[10px] text-slate-400">
                        {stats.role}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Detailed Dossier Panel for Selected Dire Creep */}
            <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4 rounded-xl border border-slate-800 bg-[#090d16] p-4">
              {/* Visual Showcase: Official Portrait + Live Animated Sprite */}
              <div className="flex flex-col gap-2">
                <div
                  className="relative aspect-square w-full overflow-hidden rounded-xl border bg-[#06080e]"
                  style={{ borderColor: `${activeStats.accentColor}66` }}
                >
                  <CreepPreviewIcon
                    type={selectedType}
                    alt={`${activeStats.name} portrait`}
                    variant="portrait"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2">
                  <div className="text-[11px] font-semibold text-slate-300">
                    Battlefield Model
                  </div>
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-lg border border-slate-700/80"
                    style={{
                      background: `radial-gradient(circle at 50% 55%, ${activeStats.accentColor}2e 0%, #080c14 78%)`,
                    }}
                  >
                    <CreepPreviewIcon
                      type={selectedType}
                      alt={`${activeStats.name} battlefield sprite`}
                      variant="sprite"
                      className="h-11 w-11"
                    />
                  </div>
                </div>
              </div>

              {/* Combat Dossier & Tactics */}
              <div className="flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-extrabold text-slate-50">
                        {activeStats.name}
                      </h3>
                      <span
                        className="font-mono-num text-xs font-bold"
                        style={{ color: activeStats.accentColor }}
                      >
                        {activeStats.role} · {activeStats.threatTag}
                      </span>
                    </div>
                  </div>

                  {/* Base Stat Grid */}
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 border-y border-slate-800/90 py-3 font-mono-num">
                    <div>
                      <div className="text-[10px] font-semibold text-slate-400">Base HP</div>
                      <div className="text-sm font-bold text-emerald-300">
                        {activeStats.hp.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold text-slate-400">Armor</div>
                      <div className="text-sm font-bold text-slate-100">
                        {activeStats.armor}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold text-slate-400">Speed</div>
                      <div className="text-sm font-bold text-sky-300">
                        {activeStats.speed} t/s
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold text-slate-400">Bounty</div>
                      <div className="text-sm font-bold text-amber-300">
                        +{activeStats.bounty}g
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold text-slate-400">Ancient DMG</div>
                      <div className="text-sm font-bold text-rose-300">
                        -{activeStats.ancientDamage} HP
                      </div>
                    </div>
                  </div>

                  {/* Dire Skill */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-rose-300">
                      <Swords className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Signature Dire Trait: {activeStats.abilityName}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-300">
                      {activeStats.abilityDesc}
                    </p>
                  </div>

                  {/* Counter Playbook */}
                  <div className="space-y-1 border-t border-slate-800/80 pt-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                      <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Radiant Counter Playbook</span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-300">
                      {activeStats.counterTip}
                    </p>
                  </div>
                </div>

                {/* Sandbox Quick Spawn Action when Sandbox Mode is active */}
                {sandboxMode && (
                  <div className="flex items-center justify-between gap-3 border-t border-slate-800 pt-3">
                    <span className="text-[11px] text-purple-300 font-semibold">
                      Sandbox Active · Test your defense against this Dire unit
                    </span>
                    <button
                      type="button"
                      data-testid={`bestiary-spawn-${selectedType}`}
                      onClick={() => {
                        onSpawnCreep(selectedType);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Spawn {activeStats.shortName}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-slate-800 bg-[#0a0e16] px-5 py-3">
            <span className="text-[11px] text-slate-400">
              Tip: Click any Dire creep on the battlefield lane to open its live Tactical Inspector.
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-800 px-4 py-1.5 text-xs font-bold text-slate-100 transition-colors hover:bg-slate-700 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  },
);
