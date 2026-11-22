import React from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ACHIEVEMENT_CATALOG } from '../game/achievements';
import { HERO_BY_ID, HERO_LIST, ITEM_LIST, SPELL_LIST } from '../game/data';
import {
  calculateTowerStats,
  canAfford,
  getSellValue,
  getUpgradeCost,
} from '../game/rules';
import type { HeroId, HudSnapshot, ItemId, SpellId } from '../game/types';
import { GoldIncomeHud } from './GoldIncomeHud';

interface BattleHudProps {
  hud: HudSnapshot;
  customPortraits: Partial<Record<HeroId, string>>;
  hudCollapsed: boolean;
  onToggleHudCollapsed: () => void;
  onSelectBuildHero: (heroId: HeroId | null) => void;
  onSelectSpell: (spellId: SpellId) => void;
  onStartWave: () => void;
  onToggleSpeed: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onOpenForge: () => void;
  onOpenAchievements: () => void;
  onUpgradeTower: () => void;
  onEquipItem: (itemId: ItemId) => void;
  onSellTower: () => void;
  onCloseTowerInspector: () => void;
}

const SHORT_ITEM_LABELS: Record<ItemId, string> = {
  crystalys: 'Crystalys',
  desolator: 'Desolator',
  maelstrom: 'Maelstrom',
  agh_shard: 'Shard',
};

const SHORT_SPELL_LABELS: Record<SpellId, string> = {
  laguna: 'Laguna',
  frost_nova: 'Frost',
  glyph: 'Glyph',
};

export const BattleHud: React.FC<BattleHudProps> = ({
  hud,
  customPortraits,
  hudCollapsed,
  onToggleHudCollapsed,
  onSelectBuildHero,
  onSelectSpell,
  onStartWave,
  onToggleSpeed,
  onToggleMute,
  onPause,
  onRestart,
  onOpenForge,
  onOpenAchievements,
  onUpgradeTower,
  onEquipItem,
  onSellTower,
  onCloseTowerInspector,
}) => {
  const unlockedCount = Object.keys(hud.unlockedAchievements).length;
  const totalAchievements = ACHIEVEMENT_CATALOG.length;
  const selectedTower = hud.selectedTower;
  const selectedTowerHero = selectedTower ? HERO_BY_ID[selectedTower.heroId] : null;
  const selectedTowerStats =
    selectedTower && selectedTowerHero
      ? calculateTowerStats(
          selectedTowerHero,
          selectedTower.level,
          selectedTower.items,
          hud.glyphActiveTimer > 0,
        )
      : null;
  const upgradeCost =
    selectedTower && selectedTowerHero
      ? getUpgradeCost(selectedTowerHero, selectedTower.level)
      : null;

  const hpCritical = hud.ancientHp <= 6;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-1.5 sm:p-2">
      {/* Compact Top Perimeter Bar */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-1 sm:gap-2">
        {/* Top-Left Readouts + D3 Gold Income Chart */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-3 rounded-md border border-amber-500/25 bg-[#0c1018]/92 px-1.5 sm:px-2.5 py-1 shadow-md shrink-0">
            {/* Ancient HP */}
            <div className="flex items-center gap-1 sm:gap-1.5">
              <svg viewBox="0 0 24 24" className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true">
                <polygon
                  points="12,2 20,12 12,22 4,12"
                  fill={hpCritical ? '#ef4444' : '#10b981'}
                  stroke="#e2e8f0"
                  strokeWidth="1.5"
                />
              </svg>
              <div className="flex items-baseline gap-1 leading-none">
                <span className="hidden sm:inline text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                  Ancient
                </span>
                <span
                  className={`font-mono-num text-[11px] sm:text-sm font-bold hud-text-stroke ${
                    hpCritical ? 'text-red-400' : 'text-emerald-300'
                  }`}
                >
                  {hud.ancientHp}/{hud.maxAncientHp}
                </span>
              </div>
            </div>

            <div className="h-3.5 w-px bg-slate-700/80" aria-hidden="true" />

            {/* Gold */}
            <div className="flex items-center gap-1 sm:gap-1.5">
              <svg viewBox="0 0 24 24" className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true">
                <circle
                  cx="12"
                  cy="12"
                  r="9"
                  fill="#f59e0b"
                  stroke="#fef3c7"
                  strokeWidth="1.5"
                />
                <circle cx="12" cy="12" r="4.5" fill="none" stroke="#78350f" strokeWidth="1.5" />
              </svg>
              <div className="flex items-baseline gap-1 leading-none">
                <span className="hidden sm:inline text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                  Gold
                </span>
                <span className="font-mono-num text-[11px] sm:text-sm font-bold text-amber-300 hud-text-stroke">
                  {hud.gold}
                </span>
              </div>
            </div>

            <div className="h-3.5 w-px bg-slate-700/80" aria-hidden="true" />

            {/* Wave */}
            <div className="flex items-baseline gap-0.5 sm:gap-1 leading-none">
              <span className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                <span className="sm:hidden">W</span>
                <span className="hidden sm:inline">Wave</span>
              </span>
              <span className="font-mono-num text-[11px] sm:text-sm font-bold text-slate-100 hud-text-stroke">
                {hud.wave}/{hud.totalWaves}
              </span>
            </div>

            <div className="hidden sm:block h-3.5 w-px bg-slate-700/80" aria-hidden="true" />

            {/* Kills */}
            <div className="hidden sm:flex items-baseline gap-1 leading-none">
              <span className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                Slain
              </span>
              <span className="font-mono-num text-xs sm:text-sm font-bold text-slate-200 hud-text-stroke">
                {hud.kills}
              </span>
            </div>
          </div>

          <GoldIncomeHud goldByWave={hud.goldByWave} currentWave={hud.wave} />
        </div>

        {/* Transient Status Banner */}
        {hud.statusMessage && (
          <div className="hidden lg:flex items-center rounded border border-amber-400/30 bg-[#0d1320]/95 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 shadow">
            {hud.statusMessage}
          </div>
        )}

        {/* Top-Right Compact Utility Controls */}
        <div className="pointer-events-auto ml-auto sm:ml-0 flex items-center gap-1 rounded-md border border-slate-700/80 bg-[#0c1018]/92 p-0.5 sm:p-1 shadow-md shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSpeed();
            }}
            aria-label={`Toggle battle speed, currently ${hud.speedMultiplier}x`}
            className={`inline-flex h-6 sm:h-7 items-center gap-1 rounded px-1.5 sm:px-2 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hud.speedMultiplier === 2
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <FastForward className="h-3 w-3" aria-hidden="true" />
            <span className="font-mono-num">{hud.speedMultiplier}x</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenAchievements();
            }}
            aria-label={`View achievements (${unlockedCount} of ${totalAchievements} unlocked)`}
            title={`Achievements (${unlockedCount}/${totalAchievements})`}
            className="inline-flex h-6 sm:h-7 items-center gap-1 rounded bg-slate-800/90 px-1.5 sm:px-2 text-[11px] font-semibold text-amber-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trophy className="h-3 w-3 text-amber-300" aria-hidden="true" />
            <span className="font-mono-num text-[10px] sm:text-[11px]">
              {unlockedCount}/{totalAchievements}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenForge();
            }}
            aria-label="Open Arcane Forge image studio"
            className="inline-flex h-6 sm:h-7 items-center gap-1 rounded bg-slate-800/90 px-1.5 sm:px-2 text-[11px] font-semibold text-amber-300 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span className="hidden md:inline">Forge</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleHudCollapsed();
            }}
            aria-label={hudCollapsed ? 'Show command dock [H]' : 'Minimize command dock [H]'}
            title={hudCollapsed ? 'Show command dock [H]' : 'Minimize command dock [H]'}
            className="inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded bg-slate-800/90 text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
          >
            {hudCollapsed ? (
              <ChevronUp className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.muted ? 'Unmute audio [M]' : 'Mute audio [M]'}
            className="inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded bg-slate-800/90 text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
          >
            {hud.muted ? (
              <VolumeX className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game [P]"
            className="inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded bg-slate-800/90 text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Restart match [R]"
            className="hidden sm:inline-flex h-7 w-7 items-center justify-center rounded bg-slate-800/90 text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Slim Single-Row Bottom Tactical Dock (Never overlaps map) */}
      {!hudCollapsed && (
        <div className="pointer-events-auto mx-auto flex w-full max-w-6xl flex-col gap-1 md:flex-row md:items-center md:justify-between">
          {/* Left Slot: Swaps cleanly in-place between Hero Cards [1-4] and Selected Tower Inspector */}
          {selectedTower && selectedTowerHero && selectedTowerStats ? (
            <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-md border border-amber-400/50 bg-[#0c1018]/96 px-2 py-1 shadow-xl md:flex-1 md:min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={onCloseTowerInspector}
                  aria-label="Back to hero summon bar"
                  title="Back to Hero Cards [1-4]"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400/50 hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <img
                  src={customPortraits[selectedTower.heroId] ?? selectedTowerHero.portraitSrc}
                  alt={selectedTowerHero.name}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded border border-amber-400/50 object-cover shrink-0"
                />
                <div className="leading-tight min-w-0">
                  <div className="flex items-center gap-1 text-[11px] font-bold text-slate-100 whitespace-nowrap">
                    <span className="truncate">{selectedTowerHero.name}</span>
                    <span className="font-mono-num text-amber-300">Lv{selectedTower.level}</span>
                    <span className="font-mono-num text-slate-400">
                      ({selectedTower.items.length}/2)
                    </span>
                  </div>
                  <div className="font-mono-num text-[10px] text-slate-400 whitespace-nowrap">
                    DMG {selectedTowerStats.damage} · SPD {selectedTowerStats.attackRate}
                  </div>
                </div>
              </div>

              {/* Compact Item Shop */}
              <div className="flex items-center gap-1 overflow-x-auto">
                {ITEM_LIST.map((item) => {
                  const disabled =
                    selectedTower.items.length >= 2 || !canAfford(hud.gold, item.cost);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => onEquipItem(item.id)}
                      title={`${item.name}: ${item.shortEffect} (${item.cost}g)`}
                      className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] font-medium text-slate-200 transition-colors hover:border-amber-400/60 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <span>{SHORT_ITEM_LABELS[item.id]}</span>
                      <span className="ml-1 font-mono-num text-amber-300">{item.cost}g</span>
                    </button>
                  );
                })}
              </div>

              {/* Upgrade / Sell / Close */}
              <div className="flex items-center gap-1 shrink-0">
                {upgradeCost !== null ? (
                  <button
                    type="button"
                    disabled={!canAfford(hud.gold, upgradeCost)}
                    onClick={onUpgradeTower}
                    className="rounded bg-amber-500 px-2 py-1 text-[11px] font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-45 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                  >
                    Up ({upgradeCost}g)
                  </button>
                ) : (
                  <span className="text-[10px] font-semibold text-amber-300 px-1 whitespace-nowrap">
                    Max
                  </span>
                )}

                <button
                  type="button"
                  onClick={onSellTower}
                  className="rounded border border-red-500/40 bg-red-950/60 px-2 py-1 text-[11px] font-semibold text-red-200 transition-colors hover:bg-red-900/70 whitespace-nowrap cursor-pointer"
                >
                  +{getSellValue(selectedTowerHero, selectedTower.level, selectedTower.items)}g
                </button>

                <button
                  type="button"
                  onClick={onCloseTowerInspector}
                  aria-label="Close hero inspector"
                  className="inline-flex h-6 w-6 items-center justify-center rounded bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-1 rounded-md border border-amber-500/25 bg-[#0c1018]/94 p-1 shadow-xl md:shrink-0">
              {HERO_LIST.map((hero) => {
                const active = hud.selectedBuildHero === hero.id;
                const affordable = canAfford(hud.gold, hero.cost);
                const portrait = customPortraits[hero.id] ?? hero.portraitSrc;

                return (
                  <button
                    key={hero.id}
                    type="button"
                    onClick={() => onSelectBuildHero(active ? null : hero.id)}
                    aria-label={`Select ${hero.name} (${hero.role}), costs ${hero.cost} gold, key ${hero.hotkey}`}
                    className={`group flex items-center gap-1.5 rounded border px-1.5 py-1 text-left transition-colors cursor-pointer overflow-hidden ${
                      active
                        ? 'border-amber-400 bg-amber-500/15'
                        : 'border-slate-700/70 bg-slate-900/80 hover:border-slate-500'
                    } ${!affordable ? 'opacity-60' : ''}`}
                  >
                    <div className="relative h-7 w-7 sm:h-8 sm:w-8 shrink-0 overflow-hidden rounded border border-slate-700 bg-slate-800">
                      <img
                        src={portrait}
                        alt={hero.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-0 right-0 bg-black/85 px-0.5 font-mono-num text-[9px] font-bold text-slate-200 leading-tight">
                        {hero.hotkey}
                      </span>
                    </div>
                    <div className="min-w-0 hidden sm:block leading-tight">
                      <div className="truncate text-[11px] font-bold text-slate-100">
                        {hero.name}
                      </div>
                      <div className="font-mono-num text-[10px] font-semibold text-amber-300">
                        {hero.cost}g
                      </div>
                    </div>
                    <div className="sm:hidden font-mono-num text-[10px] font-bold text-amber-300">
                      {hero.cost}g
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Right Slot: Compact Spells + Always-Accessible Start/Send Wave */}
          <div className="flex items-center justify-between gap-1.5 rounded-md border border-amber-500/25 bg-[#0c1018]/94 p-1 shadow-xl md:shrink-0">
            <div className="grid grid-cols-3 sm:flex items-center gap-1 flex-1 sm:flex-initial">
              {SPELL_LIST.map((spell) => {
                const cd = hud.spellCooldowns[spell.id];
                const isTargeting = hud.targetingSpell === spell.id;
                return (
                  <button
                    key={spell.id}
                    type="button"
                    disabled={cd > 0}
                    onClick={() => onSelectSpell(spell.id)}
                    title={spell.description}
                    aria-label={`${spell.name} [${spell.hotkey}]${cd > 0 ? `, cooldown ${cd}s` : ''}`}
                    className={`relative flex flex-col justify-center rounded border px-1.5 sm:px-2 py-1 text-left transition-colors cursor-pointer disabled:cursor-not-allowed ${
                      isTargeting
                        ? 'border-amber-400 bg-amber-500/20'
                        : 'border-slate-700/80 bg-slate-900/90 hover:border-slate-500'
                    } ${cd > 0 ? 'opacity-55' : ''}`}
                  >
                    <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-slate-100 whitespace-nowrap overflow-hidden leading-tight">
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: spell.accentColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{SHORT_SPELL_LABELS[spell.id]}</span>
                      <span className="hidden sm:inline font-mono-num text-[9px] text-slate-400">
                        [{spell.hotkey}]
                      </span>
                    </div>
                    <div className="font-mono-num text-[9px] text-slate-400 leading-tight">
                      {cd > 0 ? `${cd.toFixed(1)}s` : isTargeting ? 'Target' : 'Ready'}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={hud.waveActive || (!hud.endlessMode && hud.wave >= hud.totalWaves)}
              onClick={onStartWave}
              className="inline-flex h-8 sm:h-9 items-center justify-center gap-1 rounded bg-emerald-500 px-2.5 sm:px-3 text-[11px] sm:text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-400 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {hud.waveActive
                  ? `Creeps: ${hud.creepsRemaining}`
                  : hud.wave === 0
                    ? 'Start Wave 1'
                    : `Wave ${hud.wave + 1}`}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
