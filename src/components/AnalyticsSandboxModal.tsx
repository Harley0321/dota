import React, { useMemo } from 'react';
import { BarChart3, Coins, Crown, FlaskConical, RefreshCw, X } from 'lucide-react';
import { HERO_BY_ID, ITEM_BY_ID, PERK_BY_ID } from '../game/data';
import type { CreepType, HudSnapshot } from '../game/types';
import { CreepPreviewIcon } from './CreepPreviewIcon';
import { HeroSpriteIcon } from './HeroSpriteIcon';

interface AnalyticsSandboxModalProps {
  open: boolean;
  hud: HudSnapshot;
  onToggleSandbox: () => void;
  onAddGold: (amount: number) => void;
  onResetCooldowns: () => void;
  onSpawnCreep: (type: CreepType) => void;
  onFocusTower: (towerId: number) => void;
  onClose: () => void;
}

const SANDBOX_CREEP_BUTTONS: Array<{ type: CreepType; label: string; colorClass: string }> = [
  { type: 'melee', label: 'Spawn Ghoul', colorClass: 'border-rose-500/50 text-rose-200 hover:bg-rose-950/60' },
  { type: 'wolf', label: 'Spawn Stalker', colorClass: 'border-purple-500/50 text-purple-200 hover:bg-purple-950/60' },
  { type: 'siege', label: 'Spawn Siege', colorClass: 'border-amber-500/50 text-amber-200 hover:bg-amber-950/60' },
  { type: 'acolyte', label: 'Spawn Acolyte', colorClass: 'border-emerald-500/50 text-emerald-200 hover:bg-emerald-950/60' },
  { type: 'roshan', label: 'Spawn Roshan', colorClass: 'border-orange-400/70 text-orange-200 hover:bg-orange-950/70' },
];

export const AnalyticsSandboxModal: React.FC<AnalyticsSandboxModalProps> = React.memo(
  ({
    open,
    hud,
    onToggleSandbox,
    onAddGold,
    onResetCooldowns,
    onSpawnCreep,
    onFocusTower,
    onClose,
  }) => {
    const sortedAnalytics = useMemo(
      () => [...hud.towerAnalytics].sort((a, b) => b.totalDamage - a.totalDamage),
      [hud.towerAnalytics],
    );

    if (!open) return null;

    const totalTeamDamage = sortedAnalytics.reduce((sum, entry) => sum + entry.totalDamage, 0);

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="analytics-sandbox-title"
        data-testid="analytics-sandbox-modal"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="animate-modal-in flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-[#0f1522]/96 text-slate-100 shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/15">
                <BarChart3 className="h-5 w-5 text-sky-300" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="analytics-sandbox-title"
                  className="font-display text-xl font-bold text-slate-50"
                >
                  Combat Analytics &amp; Sandbox Lab
                </h2>
                <p className="text-xs text-slate-400">
                  Live Hero DPS breakdown, Gold efficiency &amp; interactive testing tools
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close combat analytics and sandbox modal"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {/* Active Citadel Perks Summary */}
            {hud.activePerks.length > 0 && (
              <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Active Citadel Perks ({hud.activePerks.length})
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {hud.activePerks.map((perkId) => {
                    const p = PERK_BY_ID[perkId];
                    return (
                      <span
                        key={perkId}
                        title={p.summary}
                        className="rounded border px-2 py-0.5 text-[11px] font-semibold text-slate-100"
                        style={{ borderColor: `${p.accentColor}77` }}
                      >
                        {p.name}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Live Hero DPS & Efficiency Leaderboard */}
            <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-100">
                    Deployed Hero DPS &amp; Efficiency Leaderboard
                  </h3>
                  <p className="text-xs text-slate-400">
                    Click any hero row to focus their inspector on the battlefield
                  </p>
                </div>
                <div className="font-mono-num text-xs text-slate-300">
                  Team Total:{' '}
                  <span className="font-bold text-emerald-300">
                    {totalTeamDamage.toLocaleString()} DMG
                  </span>
                </div>
              </div>

              {sortedAnalytics.length === 0 ? (
                <p className="mt-3 rounded border border-slate-800 bg-slate-950/60 px-3 py-4 text-center text-xs text-slate-400">
                  Deploy heroes onto stone pads to begin tracking live combat telemetry.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {sortedAnalytics.map((entry, idx) => {
                    const heroDef = HERO_BY_ID[entry.heroId];
                    return (
                      <button
                        key={entry.towerId}
                        type="button"
                        onClick={() => {
                          onFocusTower(entry.towerId);
                          onClose();
                        }}
                        aria-label={`Inspect ${entry.heroName} Level ${entry.level}, ${entry.totalDamage} total damage`}
                        className="w-full rounded-lg border border-slate-800 bg-slate-900/75 p-2.5 text-left transition-colors hover:border-amber-400/60 hover:bg-slate-800/80 cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono-num w-5 text-xs font-bold text-slate-400">
                              #{idx + 1}
                            </span>
                            <HeroSpriteIcon
                              heroId={entry.heroId}
                              level={entry.level}
                              alt={entry.heroName}
                              className="h-7 w-7 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                                <span>{entry.heroName}</span>
                                <span className="font-mono-num text-[11px] text-amber-300">
                                  Lv{entry.level}
                                </span>
                                {entry.isParagon && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/50 px-1.5 py-0.5 text-[9px] font-extrabold text-fuchsia-200">
                                    <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                                    PARAGON
                                  </span>
                                )}
                                {entry.activeSynergies.length > 0 && (
                                  <span className="rounded bg-sky-500/15 border border-sky-400/40 px-1.5 py-0.5 text-[9px] font-bold text-sky-200">
                                    Synergy ×{entry.activeSynergies.length}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {heroDef.role}
                                {entry.items.length > 0 && (
                                  <>
                                    {' · '}
                                    {entry.items.map((id) => ITEM_BY_ID[id].name).join(', ')}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 font-mono-num text-xs">
                            <div>
                              <span className="text-[10px] text-slate-400">DPS </span>
                              <span className="font-bold text-emerald-300">{entry.dps}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400">DMG </span>
                              <span className="font-bold text-slate-100">
                                {entry.totalDamage.toLocaleString()}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400">DMG/G </span>
                              <span className="font-bold text-amber-300">
                                {entry.damagePerGold}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400">SLAIN </span>
                              <span className="font-bold text-rose-300">{entry.kills}</span>
                            </div>
                          </div>
                        </div>

                        {/* Share Bar */}
                        <div className="mt-2 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-950">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(2, entry.damageSharePct)}%`,
                                backgroundColor: heroDef.accentColor,
                              }}
                            />
                          </div>
                          <span className="font-mono-num w-9 text-right text-[10px] font-bold text-slate-300">
                            {entry.damageSharePct}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sandbox Testing Lab */}
            <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
                    <FlaskConical className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-100">
                      Sandbox Testing Mode
                    </div>
                    <p className="text-xs text-slate-400">
                      Grant test gold, reset hero/spell cooldowns, or spawn custom creeps to benchmark builds
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  data-testid="sandbox-mode-switch"
                  aria-checked={hud.sandboxMode}
                  aria-label="Toggle sandbox testing mode"
                  onClick={onToggleSandbox}
                  className={`rounded-lg border px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    hud.sandboxMode
                      ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                      : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {hud.sandboxMode ? 'Sandbox Active' : 'Enable Sandbox'}
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
                <button
                  type="button"
                  data-testid="sandbox-add-gold-btn"
                  disabled={!hud.sandboxMode}
                  onClick={() => onAddGold(1000)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500/25 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>+1,000 Gold</span>
                </button>

                <button
                  type="button"
                  data-testid="sandbox-reset-cd-btn"
                  disabled={!hud.sandboxMode}
                  onClick={onResetCooldowns}
                  className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/50 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 transition-colors hover:bg-sky-500/25 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Cooldowns</span>
                </button>

                {SANDBOX_CREEP_BUTTONS.map((btn) => (
                  <button
                    key={btn.type}
                    type="button"
                    data-testid={`sandbox-spawn-${btn.type}`}
                    disabled={!hud.sandboxMode}
                    onClick={() => onSpawnCreep(btn.type)}
                    className={`inline-flex items-center gap-1 rounded-md border bg-slate-900 px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed ${btn.colorClass}`}
                  >
                    <CreepPreviewIcon
                      type={btn.type}
                      alt={btn.label}
                      className="h-4 w-4 rounded-sm border border-slate-700/80"
                    />
                    <span>{btn.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end border-t border-slate-800 bg-[#0c111b] px-5 py-3">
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
  },
);
