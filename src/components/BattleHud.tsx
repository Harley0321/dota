import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Axe,
  BarChart3,
  BrickWall,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Crosshair,
  Crown,
  FastForward,
  Flame,
  Hammer,
  Lock,
  MapPin,
  Moon,
  MoreHorizontal,
  Move,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Search,
  Send,
  Settings,
  Shield,
  Skull,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wand2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENT_CATALOG } from '../game/achievements';
import {
  AGHANIM_SCEPTER_COST,
  BARRICADE_COST,
  CARAVAN_COST,
  CARAVAN_INCOME_PER_STACK,
  CREEP_BASE_STATS,
  GAME_MODE_BY_ID,
  HERO_BY_ID,
  HERO_LIST,
  HERO_RELOCATE_COST,
  HERO_SYNERGIES,
  HERO_TALENT_TREES,
  HERO_ULTIMATES,
  ITEM_BY_ID,
  ITEM_LIST,
  ITEM_RECIPES,
  MAX_CARAVAN_STACKS,
  PARAGON_COST,
  PERK_BY_ID,
  SPELL_LIST,
  STAGE_BY_ID,
  STAGE_LIST,
  TALENT_RESPEC_COST,
  TREE_CHOP_COST,
  VANGUARD_COST,
} from '../game/data';
import {
  calculateHeroDps,
  calculateTowerStats,
  canAfford,
  canAscendToParagon,
  computeMasteryBonuses,
  getAvailableItemRecipes,
  getItemSellValue,
  getNextWavePreview,
  getSellValue,
  getUpgradeCost,
  getXpForNextLevel,
  type TowerStatsContext,
} from '../game/rules';
import type {
  HeroDef,
  HeroId,
  HeroPrimaryAttribute,
  HudSnapshot,
  ItemId,
  MercenarySendId,
  SpellId,
  TalentBranchChoice,
  TargetPriority,
} from '../game/types';
import { CreepPreviewIcon } from './CreepPreviewIcon';
import { GoldIncomeHud } from './GoldIncomeHud';
import { HeroPortraitThumb, HeroSpriteIcon } from './HeroSpriteIcon';

interface BattleHudProps {
  hud: HudSnapshot;
  customPortraits: Partial<Record<HeroId, string>>;
  hudCollapsed: boolean;
  onToggleHudCollapsed: () => void;
  onSelectBuildHero: (heroId: HeroId | null) => void;
  onSelectSpell: (spellId: SpellId) => void;
  onStartWave: () => void;
  onToggleAutoWave: () => void;
  onToggleSpeed: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onOpenMastery: () => void;
  onOpenForge: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
  onOpenAnalytics: () => void;
  onOpenBestiary: () => void;
  onSelectCreep: (creepId: number | null) => void;
  onCycleCreep: (direction: 1 | -1) => void;
  onCloseCreepInspector: () => void;
  onUpgradeTower: () => void;
  onUpgradeScepter: () => void;
  onRespecTalents: () => void;
  onCycleTower: (direction: 1 | -1) => void;
  onSelectTalent: (towerId: number, level: 2 | 3, branch: TalentBranchChoice) => void;
  onCastUltimate: (towerId: number) => void;
  onToggleUltAutoCast: (towerId: number) => void;
  onEquipItem: (itemId: ItemId) => void;
  onCraftMythicItem: (recipeIndex?: number) => void;
  onSellTowerItem: (slotIdx: number) => void;
  onBeginTransferItem: (towerId: number, slotIdx: number) => void;
  onBeginRelocateTower: (towerId: number) => void;
  onAscendParagon: () => void;
  onBeginChopTree: () => void;
  onBeginSummonVanguard: () => void;
  onToggleBarricadeMode: () => void;
  onCancelActiveModes: () => void;
  onInvestCaravan: () => void;
  onSendMercenary: (kind: MercenarySendId) => void;
  onToggleEnrageWave: () => void;
  onSellTower: () => void;
  onSetTowerPriority: (priority: TargetPriority) => void;
  onFocusTower: (towerId: number) => void;
  onCloseTowerInspector: () => void;
}

const SHORT_ITEM_LABELS: Record<ItemId, string> = {
  crystalys: 'Crystalys',
  desolator: 'Desolator',
  maelstrom: 'Maelstrom',
  agh_shard: 'Shard',
  monkey_king_bar: 'MKB',
  hand_of_midas: 'Midas',
  octarine_core: 'Octarine',
  bloodthorn: 'Bloodthorn',
  stygian_reaver: 'Stygian',
  mjollnir_scepter: 'Mjollnir',
  divine_bloodthorn: 'True Thorn',
  philosophers_crown: 'Midas Crown',
};

const SHORT_SPELL_LABELS: Record<SpellId, string> = {
  laguna: 'Laguna',
  frost_nova: 'Frost',
  glyph: 'Glyph',
  voodoo_hex: 'Hex',
};

const SHORT_HERO_OVERRIDES: Partial<Record<HeroId, string>> = {
  storm_knight: 'Sven',
  flame_weaver: 'Lina',
  frost_ranger: 'Drow',
  earthwarden: 'Shaker',
  juggernaut: 'Jugg',
  crystal_maiden: 'Maiden',
  sniper: 'Sniper',
  zeus: 'Zeus',
  phantom_assassin: 'PA',
  invoker: 'Invoker',
};

function getShortHeroName(hero: HeroDef): string {
  return SHORT_HERO_OVERRIDES[hero.id] ?? hero.shortName ?? hero.name;
}

const FEATURED_HERO_IDS = new Set<HeroId>([
  'storm_knight',
  'flame_weaver',
  'frost_ranger',
  'earthwarden',
  'juggernaut',
  'crystal_maiden',
  'sniper',
  'zeus',
  'phantom_assassin',
  'invoker',
]);

const PRIMARY_ATTR_META: Record<
  HeroPrimaryAttribute,
  { short: string; label: string; colorClass: string; borderClass: string }
> = {
  strength: {
    short: 'STR',
    label: 'Strength',
    colorClass: 'text-rose-400',
    borderClass: 'border-rose-500/45',
  },
  agility: {
    short: 'AGI',
    label: 'Agility',
    colorClass: 'text-emerald-400',
    borderClass: 'border-emerald-500/45',
  },
  intelligence: {
    short: 'INT',
    label: 'Intelligence',
    colorClass: 'text-sky-400',
    borderClass: 'border-sky-500/45',
  },
  universal: {
    short: 'UNI',
    label: 'Universal',
    colorClass: 'text-amber-300',
    borderClass: 'border-amber-500/45',
  },
};

const TARGET_PRIORITY_OPTIONS: Array<{ id: TargetPriority; label: string; hint: string }> = [
  { id: 'first', label: 'First', hint: 'Furthest along lane [T]' },
  { id: 'last', label: 'Last', hint: 'Closest to Dire Gate [T]' },
  { id: 'strong', label: 'Strong', hint: 'Highest HP / Boss priority [T]' },
  { id: 'close', label: 'Close', hint: 'Nearest creep to hero [T]' },
  { id: 'shielded', label: 'Shields', hint: 'Focus shielded creeps [T]' },
  { id: 'stealth', label: 'Stealth', hint: 'Focus Stalkers & fast creeps [T]' },
];

function formatGameClock(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const HERO_BASE_DPS_MAP: Partial<Record<HeroId, number>> = {};
for (const h of HERO_LIST) {
  HERO_BASE_DPS_MAP[h.id] = calculateHeroDps(calculateTowerStats(h, 1, [], false));
}

export const BattleHud: React.FC<BattleHudProps> = React.memo(({
  hud,
  customPortraits,
  hudCollapsed,
  onToggleHudCollapsed,
  onSelectBuildHero,
  onSelectSpell,
  onStartWave,
  onToggleAutoWave,
  onToggleSpeed,
  onToggleMute,
  onPause,
  onRestart,
  onOpenMastery,
  onOpenForge,
  onOpenAchievements,
  onOpenSettings,
  onOpenAnalytics,
  onOpenBestiary,
  onSelectCreep,
  onCycleCreep,
  onCloseCreepInspector,
  onUpgradeTower,
  onUpgradeScepter,
  onRespecTalents,
  onCycleTower,
  onSelectTalent,
  onCastUltimate,
  onToggleUltAutoCast,
  onEquipItem,
  onCraftMythicItem,
  onSellTowerItem,
  onBeginTransferItem,
  onBeginRelocateTower,
  onAscendParagon,
  onBeginChopTree,
  onBeginSummonVanguard,
  onToggleBarricadeMode,
  onCancelActiveModes,
  onInvestCaravan,
  onSendMercenary,
  onToggleEnrageWave,
  onSellTower,
  onSetTowerPriority,
  onFocusTower,
  onCloseTowerInspector,
}) => {
  const [waveIntelOpen, setWaveIntelOpen] = useState(false);
  const [tacticsDrawerOpen, setTacticsDrawerOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<'overview' | 'armory' | 'priority'>('overview');
  const [heroAttrFilter, setHeroAttrFilter] = useState<'featured' | 'all' | HeroPrimaryAttribute>('featured');
  const [heroAttackFilter, setHeroAttackFilter] = useState<'all' | 'melee' | 'ranged'>('all');
  const [heroSortBy, setHeroSortBy] = useState<'default' | 'cost' | 'dps' | 'range'>('default');
  const [heroSearch, setHeroSearch] = useState('');

  const featuredHeroes = useMemo(
    () => HERO_LIST.filter((h) => FEATURED_HERO_IDS.has(h.id)),
    [],
  );

  const heroArmoryOpen =
    heroAttrFilter !== 'featured' || heroAttackFilter !== 'all' || heroSearch.trim() !== '';

  const filteredArmoryHeroes = useMemo(() => {
    const q = heroSearch.trim().toLowerCase();
    const list = HERO_LIST.filter((h) => {
      if (heroAttrFilter !== 'featured' && heroAttrFilter !== 'all' && h.primaryAttribute !== heroAttrFilter) {
        return false;
      }
      if (heroAttackFilter !== 'all' && h.attackType !== heroAttackFilter) {
        return false;
      }
      if (q) {
        return (
          h.name.toLowerCase().includes(q) ||
          h.title.toLowerCase().includes(q) ||
          h.role.toLowerCase().includes(q) ||
          (h.shortName?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
    if (heroSortBy === 'cost') {
      return [...list].sort((a, b) => a.cost - b.cost);
    }
    if (heroSortBy === 'dps') {
      return [...list].sort((a, b) => (HERO_BASE_DPS_MAP[b.id] ?? 0) - (HERO_BASE_DPS_MAP[a.id] ?? 0));
    }
    if (heroSortBy === 'range') {
      return [...list].sort((a, b) => b.range - a.range);
    }
    return list;
  }, [heroAttrFilter, heroAttackFilter, heroSearch, heroSortBy]);

  const unlockedCount = useMemo(
    () => Object.keys(hud.unlockedAchievements).length,
    [hud.unlockedAchievements],
  );
  const totalAchievements = ACHIEVEMENT_CATALOG.length;
  const activeMode = GAME_MODE_BY_ID[hud.gameMode];
  const masteryBonuses = useMemo(
    () => computeMasteryBonuses(hud.masteryRanks, hud.masteryActive),
    [hud.masteryRanks, hud.masteryActive],
  );
  const selectedTower = hud.selectedTower;
  const selectedTowerHero = selectedTower ? HERO_BY_ID[selectedTower.heroId] : null;
  const selectedTowerSynergies = useMemo(
    () =>
      selectedTower
        ? HERO_SYNERGIES.filter((s) => selectedTower.activeSynergies.includes(s.id))
        : [],
    [selectedTower],
  );
  const selectedAttrCount =
    selectedTowerHero && hud.attributeCounts
      ? hud.attributeCounts[selectedTowerHero.primaryAttribute] ?? 0
      : 0;
  const selectedAttrTier = selectedAttrCount >= 4 ? 2 : selectedAttrCount >= 2 ? 1 : 0;
  const selectedTowerContext: TowerStatsContext | undefined = selectedTower
    ? {
        talentLv2: selectedTower.talentLv2,
        talentLv3: selectedTower.talentLv3,
        synergies: selectedTowerSynergies,
        perks: hud.activePerks,
        doubleDamageActive: hud.activeRuneBuffs.doubleDamage > 0,
        hasteRuneActive: hud.activeRuneBuffs.haste > 0,
        arcaneRuneActive: hud.activeRuneBuffs.arcane > 0,
        isNightTime: hud.isNightTime,
        godStrengthActive:
          HERO_ULTIMATES[selectedTower.heroId].duration > 0 &&
          selectedTower.ultActiveTimer > 0,
        isParagon: Boolean(selectedTower.isParagon),
        hasScepter: Boolean(selectedTower.hasScepter),
        attributeResonanceCount: selectedAttrCount,
      }
    : undefined;
  const selectedTowerStats =
    selectedTower && selectedTowerHero
      ? calculateTowerStats(
          selectedTowerHero,
          selectedTower.level,
          selectedTower.items,
          hud.glyphActiveTimer > 0,
          masteryBonuses,
          selectedTowerContext,
        )
      : null;
  const selectedTowerDps = selectedTowerStats ? calculateHeroDps(selectedTowerStats) : 0;
  const scepterPreviewStats =
    selectedTower && selectedTowerHero && !selectedTower.hasScepter
      ? calculateTowerStats(
          selectedTowerHero,
          selectedTower.level,
          selectedTower.items,
          hud.glyphActiveTimer > 0,
          masteryBonuses,
          { ...selectedTowerContext, hasScepter: true },
        )
      : null;
  const scepterDpsDelta = scepterPreviewStats
    ? calculateHeroDps(scepterPreviewStats) - selectedTowerDps
    : 0;
  const nextLevelStats =
    selectedTower && selectedTowerHero && selectedTower.level < 3
      ? calculateTowerStats(
          selectedTowerHero,
          (selectedTower.level + 1) as 2 | 3,
          selectedTower.items,
          hud.glyphActiveTimer > 0,
          masteryBonuses,
          selectedTowerContext,
        )
      : null;
  const nextLevelDpsDelta =
    nextLevelStats ? calculateHeroDps(nextLevelStats) - selectedTowerDps : 0;
  const upgradeCost =
    selectedTower && selectedTowerHero
      ? getUpgradeCost(selectedTowerHero, selectedTower.level)
      : null;
  const selectedTowerNextXp = selectedTower ? getXpForNextLevel(selectedTower.level) : 0;
  const selectedTowerXpPct =
    selectedTower && selectedTowerNextXp > 0
      ? Math.max(0, Math.min(100, (selectedTower.xp / selectedTowerNextXp) * 100))
      : selectedTower?.level === 3
        ? 100
        : 0;
  const selectedTowerJustLeveled = Boolean(selectedTower && selectedTower.levelUpTimer > 0);
  const recentLevelUpHero = hud.recentLevelUp ? HERO_BY_ID[hud.recentLevelUp.heroId] : null;
  const availableRecipes = useMemo(
    () => (selectedTower ? getAvailableItemRecipes(selectedTower.items) : []),
    [selectedTower],
  );
  const canParagon = useMemo(() => {
    if (!selectedTower) return false;
    const pseudoTowers = hud.towerAnalytics.map((a) => ({
      id: a.towerId,
      level: a.level,
      isParagon: a.isParagon,
      col: 0,
      row: 0,
    }));
    return canAscendToParagon(
      {
        id: selectedTower.id,
        level: selectedTower.level,
        isParagon: selectedTower.isParagon,
        col: selectedTower.col,
        row: selectedTower.row,
      },
      pseudoTowers,
    );
  }, [selectedTower, hud.towerAnalytics]);

  const selectedBuildHeroDef = hud.selectedBuildHero
    ? HERO_BY_ID[hud.selectedBuildHero]
    : null;
  const selectedBuildHeroDps = selectedBuildHeroDef
    ? calculateHeroDps(
        calculateTowerStats(
          selectedBuildHeroDef,
          1,
          [],
          hud.glyphActiveTimer > 0,
          masteryBonuses,
          { perks: hud.activePerks, isNightTime: hud.isNightTime },
        ),
      )
    : 0;

  const hpCritical = hud.ancientHp <= Math.max(1, Math.floor(hud.maxAncientHp * 0.3));
  const nextWavePreview = useMemo(
    () =>
      getNextWavePreview(
        hud.wave,
        hud.totalWaves,
        hud.endlessMode,
        hud.gameMode,
        hud.difficulty,
      ),
    [hud.wave, hud.totalWaves, hud.endlessMode, hud.gameMode, hud.difficulty],
  );
  const nextIsBoss = nextWavePreview?.featuredType === 'roshan';
  const glyphActive = hud.glyphActiveTimer > 0;
  const interWaveCountdownActive =
    !hud.waveActive && hud.nextWaveTimer > 0 && nextWavePreview !== null;
  const earlySendBonus =
    activeMode.allowWaveBonusGold &&
    !activeMode.continuousWaves &&
    interWaveCountdownActive &&
    hud.nextWaveTimer > 0.2
      ? Math.max(2, Math.round(hud.nextWaveTimer * 1.5))
      : 0;
  const countdownSecs = Math.max(1, Math.ceil(hud.nextWaveTimer));
  const countdownRatio =
    hud.nextWaveDuration > 0
      ? Math.max(0, Math.min(1, hud.nextWaveTimer / hud.nextWaveDuration))
      : 0;
  const ringCircumference = 2 * Math.PI * 6;
  const bossCreep = hud.bossCreep;
  const bossHpPct = bossCreep
    ? Math.max(0, Math.min(100, (bossCreep.hp / Math.max(1, bossCreep.maxHp)) * 100))
    : 0;
  const latestPing =
    hud.tacticalPings.length > 0
      ? hud.tacticalPings[hud.tacticalPings.length - 1]
      : null;
  const isFastForward = hud.speedMultiplier > 1;
  const isTurbo = hud.speedMultiplier === 3;
  const supplyCapped = hud.maxTowers !== null && hud.towersCount >= hud.maxTowers;
  const formattedClock = formatGameClock(hud.elapsedSeconds);
  const activeStage = STAGE_BY_ID[hud.stageId] ?? STAGE_LIST[0];
  const hasInteractiveMode = Boolean(
    hud.targetingSpell ||
      hud.relocatingTowerId !== null ||
      hud.choppingTreeMode ||
      hud.summoningVanguardMode ||
      hud.placingBarricadeMode ||
      hud.transferringItemSlot !== null,
  );

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex h-[100dvh] w-full flex-col justify-between"
      style={{
        paddingTop: 'max(0.375rem, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(0.375rem, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(0.375rem, env(safe-area-inset-right, 0px))',
      }}
    >
      {/* Compact Top Perimeter Bar */}
      <div className="relative flex flex-col gap-1">
        <div className="flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2">
          {/* Top-Left Telemetry Readouts + D3 Gold Income Chart + Day/Night */}
          <div className="flex items-center gap-1.5 min-w-0 shrink">
            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2.5 rounded-lg border border-slate-700/80 bg-[#0b1019]/94 px-1.5 sm:px-3 py-1 sm:py-1.5 shadow-lg backdrop-blur-sm shrink-0">
              {/* Ancient HP */}
              <div className="flex items-center gap-1 sm:gap-1.5">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                  <polygon
                    points="12,2 20,12 12,22 4,12"
                    fill={hpCritical ? '#ef4444' : '#10b981'}
                    stroke="#e2e8f0"
                    strokeWidth="1.5"
                  />
                </svg>
                <div className="flex items-baseline gap-1 leading-none">
                  <span className="hidden lg:inline text-[10px] font-semibold tracking-wide text-slate-400">
                    Ancient
                  </span>
                  <span
                    className={`font-mono-num text-[11px] sm:text-xs xl:text-sm font-bold hud-text-stroke ${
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
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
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
                  <span className="hidden lg:inline text-[10px] font-semibold tracking-wide text-slate-400">
                    Gold
                  </span>
                  <span className="font-mono-num text-[11px] sm:text-xs xl:text-sm font-bold text-amber-300 hud-text-stroke">
                    {hud.gold}
                  </span>
                </div>
              </div>

              <div className="h-3.5 w-px bg-slate-700/80" aria-hidden="true" />

              {/* Stage, Mode & Wave */}
              <div className="flex items-center gap-1 leading-none">
                {hud.gameMode !== 'standard' && (
                  <span
                    data-testid="active-mode-badge"
                    title={`${activeMode.name}: ${activeMode.rulesHint}`}
                    className="hidden lg:inline-flex items-center rounded border px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-slate-100 whitespace-nowrap"
                    style={{ borderColor: `${activeMode.badgeColor}88` }}
                  >
                    {activeMode.shortName}
                  </span>
                )}
                <span
                  data-testid="active-stage-badge"
                  title={`${activeStage.name} (${activeStage.inspiredBy})`}
                  className="hidden xl:inline text-[10.5px] font-semibold text-amber-300/90"
                >
                  {activeStage.shortName} ·
                </span>
                <span className="text-[10px] font-semibold tracking-wide text-slate-400">
                  <span className="lg:hidden">W</span>
                  <span className="hidden lg:inline">Wave</span>
                </span>
                <span className="font-mono-num text-[11px] sm:text-xs xl:text-sm font-bold text-slate-100 hud-text-stroke">
                  {hud.wave}/{hud.totalWaves}
                </span>
              </div>

              {hud.maxTowers !== null && (
                <>
                  <div className="h-3.5 w-px bg-slate-700/80" aria-hidden="true" />
                  <div
                    data-testid="supply-cap-badge"
                    title={`${activeMode.shortName} Hero Supply Cap: ${hud.towersCount} of ${hud.maxTowers}`}
                    className={`flex items-baseline gap-1 leading-none font-mono-num text-[11px] sm:text-xs font-bold ${
                      supplyCapped ? 'text-rose-300' : 'text-purple-300'
                    }`}
                  >
                    <span className="hidden md:inline text-[10px] font-semibold text-slate-400">
                      Cap
                    </span>
                    <span>
                      {hud.towersCount}/{hud.maxTowers}
                    </span>
                  </div>
                </>
              )}

              <div className="hidden md:block h-3.5 w-px bg-slate-700/80" aria-hidden="true" />

              {/* Kills */}
              <div className="hidden md:flex items-baseline gap-1 leading-none">
                <span className="text-[10px] font-semibold tracking-wide text-slate-400">
                  Slain
                </span>
                <span className="font-mono-num text-xs xl:text-sm font-bold text-slate-200 hud-text-stroke">
                  {hud.kills}
                </span>
              </div>

              <div className="hidden sm:block h-3.5 w-px bg-slate-700/80" aria-hidden="true" />

              {/* Battle Clock + Fast Forward / Turbo Mode Indicator */}
              <div
                data-testid="battle-game-clock"
                aria-label={`Battle clock ${formattedClock}${isFastForward ? `, ${isTurbo ? 'turbo 3x' : 'fast forward 2x'} active` : ''}`}
                className="hidden sm:flex items-center gap-1.5 leading-none"
              >
                <Clock
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isTurbo ? 'text-rose-300' : isFastForward ? 'text-amber-300' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span
                  className={`font-mono-num text-xs xl:text-sm font-bold hud-text-stroke ${
                    isTurbo ? 'text-rose-300' : isFastForward ? 'text-amber-300' : 'text-slate-200'
                  }`}
                >
                  {formattedClock}
                </span>

                {isFastForward && (
                  <span
                    data-testid="fast-forward-indicator"
                    role="status"
                    aria-live="polite"
                    title={`${isTurbo ? 'Turbo' : 'Fast Forward'} mode active (${hud.speedMultiplier}x simulation speed)`}
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${
                      isTurbo
                        ? 'border-rose-400/70 bg-rose-500/20 text-rose-200'
                        : 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    <FastForward
                      className={`h-3 w-3 shrink-0 ${
                        isTurbo ? 'text-rose-300' : 'text-amber-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      <span className="hidden lg:inline">{isTurbo ? 'TURBO ' : 'FAST '}</span>
                      <span className="font-mono-num">{hud.speedMultiplier}×</span>
                    </span>
                  </span>
                )}
              </div>
            </div>

            <div className="hidden xl:block shrink-0">
              <GoldIncomeHud goldByWave={hud.goldByWave} currentWave={hud.wave} />
            </div>

            {/* Day/Night Cycle & World Buffs (Desktop >= xl) */}
            <div className="pointer-events-auto hidden xl:flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0b1019]/94 px-2.5 py-1.5 text-[11px] font-semibold shadow-lg backdrop-blur-sm shrink-0">
              <span
                data-testid="day-night-badge"
                title={
                  hud.isNightTime
                    ? 'Nightfall: -10% Attack Range for heroes without True Sight'
                    : 'Daylight: +8% Attack Range for all heroes'
                }
                className={`inline-flex items-center gap-1 ${
                  hud.isNightTime ? 'text-indigo-300' : 'text-amber-300'
                }`}
              >
                {hud.isNightTime ? (
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{hud.isNightTime ? 'Night -10%' : 'Day +8%'}</span>
              </span>

              {hud.aegisCharges > 0 && (
                <span
                  data-testid="aegis-charge-badge"
                  title={`Aegis Charges: ${hud.aegisCharges} (Blocks fatal Ancient breach)`}
                  className="inline-flex items-center gap-1 border-l border-slate-700 pl-2 text-yellow-300 font-mono-num"
                >
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  Aegis x{hud.aegisCharges}
                </span>
              )}

              {hud.caravanCount > 0 && (
                <span
                  title={`Citadel Caravans: +${hud.caravanIncomePerWave}g each wave cleared`}
                  className="border-l border-slate-700 pl-2 text-emerald-300 font-mono-num"
                >
                  +{hud.caravanIncomePerWave}g/W
                </span>
              )}

              {hud.activeRuneBuffs.doubleDamage > 0 && (
                <span className="border-l border-slate-700 pl-2 text-sky-300 font-mono-num">
                  DD {hud.activeRuneBuffs.doubleDamage.toFixed(0)}s
                </span>
              )}
              {hud.activeRuneBuffs.haste > 0 && (
                <span className="border-l border-slate-700 pl-2 text-rose-300 font-mono-num">
                  Haste {hud.activeRuneBuffs.haste.toFixed(0)}s
                </span>
              )}
              {hud.activeRuneBuffs.arcane > 0 && (
                <span className="border-l border-slate-700 pl-2 text-purple-300 font-mono-num">
                  Arc {hud.activeRuneBuffs.arcane.toFixed(0)}s
                </span>
              )}
            </div>
          </div>

          {/* Top-Right Grouped Utility Controls */}
          <div className="pointer-events-auto flex items-center gap-0.5 sm:gap-1 rounded-xl border border-slate-700/75 bg-[#0b1019]/92 p-0.5 sm:p-1 shadow-xl backdrop-blur-md shrink-0">
          <button
            type="button"
            tabIndex={-1}
            data-testid="speed-toggle-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSpeed();
            }}
            aria-label={`Cycle battle speed, currently ${hud.speedMultiplier}x`}
            aria-pressed={isFastForward}
            title={`Battle Speed ${hud.speedMultiplier}x — click to cycle 1x / 2x / 3x`}
            className={`inline-flex h-6 sm:h-7 items-center gap-1 rounded-lg px-1.5 sm:px-2 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              isTurbo
                ? 'bg-rose-500 text-slate-950 ring-1 ring-rose-300/80 shadow-[0_0_10px_rgba(244,63,94,0.35)]'
                : isFastForward
                  ? 'bg-amber-500 text-slate-950 ring-1 ring-amber-300/80 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
                  : 'bg-slate-800/85 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <FastForward className="h-3 w-3" aria-hidden="true" />
            <span className="font-mono-num">{hud.speedMultiplier}x</span>
            {isFastForward && (
              <span className="hidden 2xl:inline text-[9px] font-extrabold uppercase tracking-wider">
                {isTurbo ? 'Turbo' : 'Fast'}
              </span>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="auto-wave-toggle"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleAutoWave();
            }}
            aria-label={`Toggle Auto-Wave [A], currently ${hud.autoWave ? 'enabled' : 'disabled'}`}
            aria-pressed={hud.autoWave}
            title={
              hud.autoWave
                ? 'Auto-Wave ON [A] — Next wave launches automatically after 1.8s'
                : 'Auto-Wave OFF [A] — Click to enable quick automatic waves'
            }
            className={`inline-flex h-6 sm:h-7 items-center gap-1 rounded-lg px-1.5 sm:px-2 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              hud.autoWave
                ? 'bg-emerald-500 text-slate-950 ring-1 ring-emerald-300/70'
                : 'bg-slate-800/85 text-slate-300 hover:bg-slate-700 hover:text-white'
            }`}
          >
            <Repeat className="h-3 w-3" aria-hidden="true" />
            <span className="hidden xl:inline">Auto</span>
          </button>

          <div className="hidden sm:block h-4 w-px bg-slate-700/70 mx-0.5" aria-hidden="true" />

          {/* Compact Mobile & Tablet (< xl) Tactics Drawer Toggle */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="tactics-drawer-btn"
            aria-expanded={tacticsDrawerOpen}
            aria-label="Toggle Tactical Actions (Vanguard, Chop, Maze, Caravan, Courier, Enrage)"
            title="Tactical World Actions"
            onClick={() => {
              setTacticsDrawerOpen((prev) => !prev);
              setMoreMenuOpen(false);
            }}
            className={`xl:hidden inline-flex h-6 sm:h-7 items-center gap-1 rounded-lg px-1.5 sm:px-2 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              tacticsDrawerOpen || hasInteractiveMode || hud.enrageNextWave
                ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/60'
                : 'bg-slate-800/85 text-sky-200 hover:bg-slate-700'
            }`}
          >
            <Wrench className="h-3 w-3" aria-hidden="true" />
            <span className="hidden sm:inline">Tactics</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-analytics-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenAnalytics();
            }}
            aria-label="Open DPS Analytics & Sandbox Lab"
            title="Live DPS Leaderboard, Perks & Sandbox Lab"
            className={`hidden xl:inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              hud.sandboxMode
                ? 'bg-purple-500/25 text-purple-200 ring-1 ring-purple-400/60'
                : 'bg-slate-800/85 text-sky-200 hover:bg-slate-700'
            }`}
          >
            <BarChart3 className="h-3 w-3 text-sky-300" aria-hidden="true" />
            <span>{hud.sandboxMode ? 'Sandbox' : 'DPS'}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-bestiary-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenBestiary();
            }}
            aria-label="Open Dire Bestiary & Counter Intel"
            title="Dire Bestiary — Enemy Traits, Scaling & Counter Playbook"
            className="hidden xl:inline-flex h-7 items-center gap-1 rounded-lg bg-slate-800/85 px-2 text-[11px] font-semibold text-rose-200 transition-colors hover:bg-slate-700 hover:text-rose-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Skull className="h-3 w-3 text-rose-300" aria-hidden="true" />
            <span>Dire</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-mastery-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMastery();
            }}
            aria-label={`Open Citadel Mastery Tree (${hud.masteryShards} shards)`}
            title={`Citadel Mastery Tree (${hud.masteryShards} Shards)`}
            className="hidden xl:inline-flex h-7 items-center gap-1 rounded-lg bg-slate-800/85 px-2 text-[11px] font-semibold text-amber-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Sparkles className="h-3 w-3 text-amber-300" aria-hidden="true" />
            <span className="hidden 2xl:inline">Mastery</span>
            <span className="font-mono-num text-[11px] text-amber-300">
              {hud.masteryShards}
            </span>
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
            className="hidden xl:inline-flex h-7 items-center gap-1 rounded-lg bg-slate-800/85 px-2 text-[11px] font-semibold text-amber-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Trophy className="h-3 w-3 text-amber-300" aria-hidden="true" />
            <span className="font-mono-num text-[11px]">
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
            title="Arcane Forge Hero Portrait Studio"
            className="hidden xl:inline-flex h-7 items-center gap-1 rounded-lg bg-slate-800/85 px-2 text-[11px] font-semibold text-sky-300 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span className="hidden 2xl:inline">Forge</span>
          </button>

          <div className="hidden xl:block h-4 w-px bg-slate-700/70 mx-0.5" aria-hidden="true" />

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleHudCollapsed();
            }}
            aria-label={hudCollapsed ? 'Show command dock [H]' : 'Minimize command dock [H]'}
            title={hudCollapsed ? 'Show command dock [H]' : 'Minimize command dock [H]'}
            className="inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-lg bg-slate-800/85 text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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
            title={hud.muted ? 'Unmute audio [M]' : 'Mute audio [M]'}
            className="hidden xl:inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800/85 text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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
            title="Pause battle [P]"
            className="inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-lg bg-slate-800/85 text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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
            title="Restart match [R]"
            className="hidden xl:inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800/85 text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            aria-label="Open settings menu"
            title="Settings (Audio, Maps & Accessibility)"
            className="hidden xl:inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800/85 text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {/* Compact Mobile & Tablet (< xl) Tools & Settings Menu Trigger */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="mobile-tools-menu-btn"
            aria-expanded={moreMenuOpen}
            aria-label="Open Tools, Mastery, Forge, Audio and Settings Menu"
            title="More Tools & Settings"
            onClick={() => {
              setMoreMenuOpen((prev) => !prev);
              setTacticsDrawerOpen(false);
            }}
            className={`xl:hidden inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              moreMenuOpen
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800/85 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          </div>
        </div>

        {/* Desktop (>= xl) Inline Tactical World & Economy Strip */}
        {!hudCollapsed && (
          <div className="hidden xl:flex flex-wrap items-center justify-between gap-2">
            <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-lg border border-slate-700/75 bg-[#0b1019]/94 px-2 py-1 shadow-md backdrop-blur-sm">
              <button
                type="button"
                tabIndex={-1}
                data-testid="tactical-vanguard-btn"
                disabled={!hud.summoningVanguardMode && (hud.vanguardCooldown > 0 || !canAfford(hud.gold, VANGUARD_COST))}
                onClick={onBeginSummonVanguard}
                title={`Deploy 2 Radiant Vanguard Knights on any lane tile to intercept & tank creeps (${VANGUARD_COST}g)`}
                className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[10.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  hud.summoningVanguardMode
                    ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                    : 'border-slate-700/80 bg-slate-900/90 text-sky-200 hover:border-sky-400/60 hover:bg-slate-800'
                }`}
              >
                <Users className="h-3 w-3" aria-hidden="true" />
                <span>
                  {hud.vanguardCooldown > 0
                    ? `Vanguard ${hud.vanguardCooldown.toFixed(0)}s`
                    : `Vanguard ${VANGUARD_COST}g`}
                </span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="tactical-chop-btn"
                disabled={!hud.choppingTreeMode && !canAfford(hud.gold, TREE_CHOP_COST)}
                onClick={onBeginChopTree}
                title={`Clear a Forest Tree tile into a buildable Stone Pad (${TREE_CHOP_COST}g)`}
                className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[10.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  hud.choppingTreeMode
                    ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                    : 'border-slate-700/80 bg-slate-900/90 text-emerald-200 hover:border-emerald-400/60 hover:bg-slate-800'
                }`}
              >
                <Axe className="h-3 w-3" aria-hidden="true" />
                <span>Chop {TREE_CHOP_COST}g</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="tactical-barricade-btn"
                onClick={onToggleBarricadeMode}
                title={`Place or reclaim Arcane Barricades (${BARRICADE_COST}g) to sculpt creep mazing routes without sealing the lane`}
                className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[10.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  hud.placingBarricadeMode
                    ? 'border-blue-400 bg-blue-500/25 text-blue-200'
                    : 'border-slate-700/80 bg-slate-900/90 text-blue-200 hover:border-blue-400/60 hover:bg-slate-800'
                }`}
              >
                <BrickWall className="h-3 w-3" aria-hidden="true" />
                <span>Maze ({hud.mazeBarricades.length}) · {BARRICADE_COST}g</span>
              </button>

              <div className="h-4 w-px bg-slate-800 mx-0.5" aria-hidden="true" />

              <button
                type="button"
                tabIndex={-1}
                data-testid="tactical-caravan-btn"
                disabled={hud.caravanCount >= MAX_CARAVAN_STACKS || !canAfford(hud.gold, CARAVAN_COST)}
                onClick={onInvestCaravan}
                title={`Commission a Citadel Caravan (${CARAVAN_COST}g): +${CARAVAN_INCOME_PER_STACK}g passive income every wave cleared`}
                className="inline-flex h-6 items-center gap-1 rounded-md border border-slate-700/80 bg-slate-900/90 px-2 text-[10.5px] font-semibold text-amber-200 transition-colors hover:border-amber-400/60 hover:bg-slate-800 disabled:opacity-45 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                <span>
                  Caravan {hud.caravanCount}/{MAX_CARAVAN_STACKS} · {CARAVAN_COST}g
                </span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="tactical-courier-btn"
                disabled={hud.mercenarySendCooldown > 0}
                onClick={() => onSendMercenary('treasure_courier')}
                title="Dispatch 2 Golden Couriers into the lane — slay them before they escape for high gold bounties!"
                className="inline-flex h-6 items-center gap-1 rounded-md border border-slate-700/80 bg-slate-900/90 px-2 text-[10.5px] font-semibold text-yellow-300 transition-colors hover:border-yellow-400/60 hover:bg-slate-800 disabled:opacity-45 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                <Send className="h-3 w-3" aria-hidden="true" />
                <span>
                  {hud.mercenarySendCooldown > 0
                    ? `Send ${hud.mercenarySendCooldown.toFixed(0)}s`
                    : 'Send Courier'}
                </span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="tactical-enrage-btn"
                disabled={hud.waveActive}
                aria-pressed={hud.enrageNextWave}
                onClick={onToggleEnrageWave}
                title="Enrage the next wave: +45% Dire Creep HP & +15% Speed for +55% Gold Bounties & Hero XP!"
                className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[10.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  hud.enrageNextWave
                    ? 'border-red-400 bg-red-500/25 text-red-200'
                    : 'border-slate-700/80 bg-slate-900/90 text-rose-200 hover:border-rose-400/60 hover:bg-slate-800'
                }`}
              >
                <Flame className="h-3 w-3" aria-hidden="true" />
                <span>{hud.enrageNextWave ? 'Enraged W+1!' : 'Enrage W+1'}</span>
              </button>

              {hasInteractiveMode && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="cancel-active-mode-btn"
                  onClick={onCancelActiveModes}
                  className="inline-flex h-6 items-center gap-1 rounded-md border border-rose-400/70 bg-rose-500/25 px-2 text-[10.5px] font-bold text-rose-100 hover:bg-rose-500/35 cursor-pointer"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  <span>Cancel [Esc]</span>
                </button>
              )}
            </div>

            {hud.activePerks.length > 0 && (
              <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-[#0b1019]/94 px-2.5 py-1 text-[10.5px] font-semibold text-amber-200 shadow-md">
                <Sparkles className="h-3 w-3 text-amber-300" aria-hidden="true" />
                <span>
                  Perks: {hud.activePerks.map((id) => PERK_BY_ID[id]?.name ?? id).join(' · ')}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Mobile/Tablet (< xl) Expandable Tactical World Drawer */}
        {tacticsDrawerOpen && (
          <div
            role="region"
            aria-label="Tactical world and economy actions"
            className="xl:hidden pointer-events-auto absolute top-full right-0 z-30 mt-1 grid w-full max-w-[min(24rem,calc(100vw-16px))] grid-cols-2 gap-1.5 rounded-lg border border-amber-500/40 bg-[#0c1018]/97 p-2 shadow-2xl"
          >
            <button
              type="button"
              disabled={!hud.summoningVanguardMode && (hud.vanguardCooldown > 0 || !canAfford(hud.gold, VANGUARD_COST))}
              onClick={() => {
                onBeginSummonVanguard();
                setTacticsDrawerOpen(false);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs font-bold text-sky-200 disabled:opacity-45 cursor-pointer"
            >
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {hud.vanguardCooldown > 0 ? `Vanguard ${hud.vanguardCooldown.toFixed(0)}s` : `Vanguard ${VANGUARD_COST}g`}
              </span>
            </button>
            <button
              type="button"
              disabled={!hud.choppingTreeMode && !canAfford(hud.gold, TREE_CHOP_COST)}
              onClick={() => {
                onBeginChopTree();
                setTacticsDrawerOpen(false);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs font-bold text-emerald-200 disabled:opacity-45 cursor-pointer"
            >
              <Axe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Chop {TREE_CHOP_COST}g</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleBarricadeMode();
                setTacticsDrawerOpen(false);
              }}
              className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-bold cursor-pointer ${
                hud.placingBarricadeMode
                  ? 'border-blue-400 bg-blue-500/25 text-blue-200'
                  : 'border-slate-700 bg-slate-900 text-blue-200'
              }`}
            >
              <BrickWall className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Maze ({hud.mazeBarricades.length}) · {BARRICADE_COST}g</span>
            </button>
            <button
              type="button"
              disabled={hud.caravanCount >= MAX_CARAVAN_STACKS || !canAfford(hud.gold, CARAVAN_COST)}
              onClick={onInvestCaravan}
              className="inline-flex h-9 items-center justify-center rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs font-bold text-amber-200 disabled:opacity-45 cursor-pointer"
            >
              <span>Caravan {hud.caravanCount}/{MAX_CARAVAN_STACKS} · {CARAVAN_COST}g</span>
            </button>
            <button
              type="button"
              disabled={hud.mercenarySendCooldown > 0}
              onClick={() => {
                onSendMercenary('treasure_courier');
                setTacticsDrawerOpen(false);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs font-bold text-yellow-300 disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {hud.mercenarySendCooldown > 0 ? `Send ${hud.mercenarySendCooldown.toFixed(0)}s` : 'Send Courier'}
              </span>
            </button>
            <button
              type="button"
              disabled={hud.waveActive}
              aria-pressed={hud.enrageNextWave}
              onClick={onToggleEnrageWave}
              className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-bold disabled:opacity-45 cursor-pointer ${
                hud.enrageNextWave
                  ? 'border-red-400 bg-red-500/25 text-red-200'
                  : 'border-slate-700 bg-slate-900 text-rose-200'
              }`}
            >
              <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{hud.enrageNextWave ? 'Enraged W+1!' : 'Enrage W+1'}</span>
            </button>
          </div>
        )}

        {/* Mobile/Tablet (< xl) Expandable Tools & Settings Drawer */}
        {moreMenuOpen && (
          <div
            role="menu"
            aria-label="Game tools and settings"
            className="xl:hidden pointer-events-auto absolute top-full right-0 z-30 mt-1 grid w-64 max-w-[calc(100vw-16px)] grid-cols-2 gap-1.5 rounded-lg border border-amber-500/40 bg-[#0c1018]/97 p-2 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                onOpenAnalytics();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-sky-200 cursor-pointer"
            >
              <BarChart3 className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
              <span>{hud.sandboxMode ? 'Sandbox' : 'DPS Lab'}</span>
            </button>
            <button
              type="button"
              data-testid="mobile-bestiary-btn"
              onClick={() => {
                setMoreMenuOpen(false);
                onOpenBestiary();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-rose-200 cursor-pointer"
            >
              <Skull className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
              <span>Dire Intel</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                onOpenMastery();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-amber-200 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>Mastery ({hud.masteryShards})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                onOpenAchievements();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-amber-200 cursor-pointer"
            >
              <Trophy className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>Trophies {unlockedCount}/{totalAchievements}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                onOpenForge();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-sky-300 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Forge Art</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleMute();
                setMoreMenuOpen(false);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              {hud.muted ? (
                <VolumeX className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{hud.muted ? 'Unmute' : 'Mute'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                onRestart();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Restart</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                onOpenSettings();
              }}
              className="col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-amber-500 px-3 text-xs font-bold text-slate-950 cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Battle &amp; Audio Settings</span>
            </button>
          </div>
        )}

        {/* Active Map-Targeting Cancel Strip for Mobile/Tablet (< xl) */}
        {hasInteractiveMode && (
          <div className="xl:hidden pointer-events-auto self-center">
            <button
              type="button"
              onClick={onCancelActiveModes}
              className="inline-flex items-center gap-1.5 rounded-md border border-rose-400/75 bg-[#1a0d14]/95 px-2.5 py-1 text-[11px] font-bold text-rose-100 shadow-lg cursor-pointer"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Tap target tile on map · Cancel</span>
            </button>
          </div>
        )}

        {/* Centered Sub-Row: Roshan Boss Bar (Priority) -> Level-Up -> Ping -> Status -> Countdown */}
        <div className="pointer-events-none absolute top-full left-1/2 -translate-x-1/2 mt-1 flex w-max max-w-[92vw] justify-center">
          {bossCreep ? (
            <button
              type="button"
              data-testid="roshan-boss-bar"
              onClick={() => onSelectCreep(bossCreep.id)}
              title="Click to inspect Roshan live stats, Aegis shield & Dread Slam counter intel"
              aria-label={`${bossCreep.name} boss health: ${bossCreep.hp} of ${bossCreep.maxHp}. Click to inspect boss.`}
              className={`pointer-events-auto flex min-w-[240px] sm:min-w-[310px] items-center gap-2 rounded-lg border px-2.5 py-1 text-left shadow-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                bossCreep.slamTelegraphTimer > 0
                  ? 'border-rose-400 bg-[#230e0d]/96 ring-1 ring-rose-400/50'
                  : hud.selectedCreep?.id === bossCreep.id
                    ? 'border-amber-300 bg-[#1a120b]/96 ring-1 ring-amber-400/60'
                    : 'border-amber-500/55 bg-[#120d0a]/95 hover:border-amber-300/80'
              }`}
            >
              <CreepPreviewIcon
                type="roshan"
                alt={bossCreep.name}
                className="h-7 w-7 shrink-0 rounded border border-amber-400/60"
              />
              <div className="flex flex-1 min-w-0 flex-col gap-1">
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold leading-none">
                  <span className="flex items-center gap-1.5 font-display text-amber-300 tracking-wide truncate">
                    <span>{bossCreep.name}</span>
                    {bossCreep.slamTelegraphTimer > 0 && (
                      <span className="font-mono-num text-[9.5px] font-extrabold text-rose-300 animate-pulse">
                        · SLAM!
                      </span>
                    )}
                  </span>
                  <span className="font-mono-num text-slate-200 shrink-0">
                    {bossCreep.hp.toLocaleString()}/{bossCreep.maxHp.toLocaleString()}
                    {bossCreep.shieldHp > 0 && (
                      <span className="ml-1 text-sky-300">
                        (+{bossCreep.shieldHp.toLocaleString()})
                      </span>
                    )}
                    <span className="mx-1 text-slate-500" aria-hidden="true">·</span>
                    <span className={bossCreep.armorShred > 0 ? 'text-rose-300' : 'text-slate-300'}>
                      ARM {Math.round(bossCreep.armor - bossCreep.armorShred)}
                    </span>
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-sm bg-slate-900">
                  <div
                    className="h-full bg-gradient-to-r from-red-600 via-amber-500 to-amber-300 transition-[width] duration-150"
                    style={{ width: `${bossHpPct}%` }}
                  />
                </div>
                {bossCreep.shieldHp > 0 && bossCreep.maxShieldHp > 0 && (
                  <div className="h-1 w-full overflow-hidden rounded-sm bg-slate-950">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 to-amber-200 transition-[width] duration-150"
                      style={{
                        width: `${Math.max(0, Math.min(100, (bossCreep.shieldHp / bossCreep.maxShieldHp) * 100))}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            </button>
          ) : hud.recentLevelUp && recentLevelUpHero ? (
            <button
              type="button"
              data-testid="hero-levelup-banner"
              onClick={() => onFocusTower(hud.recentLevelUp!.towerId)}
              aria-label={`${hud.recentLevelUp.heroName} leveled up to Level ${hud.recentLevelUp.newLevel}. Click to inspect hero.`}
              className="pointer-events-auto animate-level-up-pop flex items-center gap-2 rounded-md border border-amber-300/75 bg-[#161209]/95 px-2.5 py-1 text-left shadow-lg transition-colors hover:border-amber-200 hover:bg-[#1e170a] cursor-pointer"
            >
              <div className="h-7 w-10 overflow-hidden rounded border border-amber-300/70 bg-[#0d1526] shrink-0">
                <HeroPortraitThumb
                  heroId={hud.recentLevelUp.heroId}
                  portraitSrc={recentLevelUpHero.portraitSrc}
                  customPortrait={customPortraits[hud.recentLevelUp.heroId]}
                  level={hud.recentLevelUp.newLevel}
                  alt={hud.recentLevelUp.heroName}
                  className="h-full w-full object-cover object-top"
                  spriteClassName="h-full w-full p-0.5"
                />
              </div>
              <span className="flex items-center gap-1 text-[11px] font-bold text-amber-200 whitespace-nowrap">
                <Sparkles className="h-3.5 w-3.5 text-amber-300 animate-level-sparkle shrink-0" aria-hidden="true" />
                <span className="font-display text-amber-300">{hud.recentLevelUp.heroName}</span>
                <span className="text-slate-100">reached Lv{hud.recentLevelUp.newLevel}!</span>
              </span>
              <Sparkles
                className="hidden sm:block h-3.5 w-3.5 text-amber-300 animate-level-sparkle shrink-0"
                style={{ animationDelay: '0.28s' }}
                aria-hidden="true"
              />
            </button>
          ) : latestPing ? (
            <div
              data-testid="tactical-ping-indicator"
              aria-live="polite"
              aria-label={`Tactical ping: ${latestPing.label} at tile ${latestPing.col + 1}, ${latestPing.row + 1}, ${Math.max(1, Math.ceil(latestPing.life))} seconds remaining`}
              className="flex items-center gap-1.5 rounded-md border bg-[#0d1320]/95 px-2.5 py-0.5 text-[11px] font-bold shadow"
              style={{ borderColor: `${latestPing.color}88` }}
            >
              {latestPing.kind === 'danger' ? (
                <AlertTriangle className="h-3.5 w-3.5 text-red-400 shrink-0" aria-hidden="true" />
              ) : latestPing.kind === 'defend' ? (
                <Shield className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <MapPin
                  className={`h-3.5 w-3.5 shrink-0 ${
                    latestPing.kind === 'build' ? 'text-sky-400' : 'text-amber-300'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span style={{ color: latestPing.color }}>{latestPing.label}</span>
              <span className="font-mono-num text-[10px] font-medium text-slate-300">
                · {latestPing.col + 1},{latestPing.row + 1} · {Math.max(1, Math.ceil(latestPing.life))}s
              </span>
            </div>
          ) : hud.statusMessage ? (
            <div className="hidden lg:flex max-w-xl items-center gap-2 rounded border border-amber-400/35 bg-[#0d1320]/95 px-3 py-0.5 text-[11px] font-semibold text-amber-200 shadow-lg whitespace-nowrap truncate">
              <span className="truncate">{hud.statusMessage}</span>
              {interWaveCountdownActive && nextWavePreview && (
                <span className="font-mono-num text-amber-300 shrink-0">
                  · W{nextWavePreview.wave} in {countdownSecs}s
                </span>
              )}
            </div>
          ) : (
            interWaveCountdownActive &&
            nextWavePreview && (
              <div
                data-testid="top-wave-countdown"
                aria-live="polite"
                aria-label={`Next Wave ${nextWavePreview.wave} spawns in ${countdownSecs} seconds`}
                className={`${
                  hudCollapsed ? 'flex' : 'hidden lg:flex'
                } items-center gap-1.5 rounded border border-amber-400/35 bg-[#0d1320]/95 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200 shadow`}
              >
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 -rotate-90 shrink-0" aria-hidden="true">
                  <circle
                    cx="8"
                    cy="8"
                    r="6"
                    fill="none"
                    stroke="rgba(148, 163, 184, 0.25)"
                    strokeWidth="2"
                  />
                  <circle
                    cx="8"
                    cy="8"
                    r="6"
                    fill="none"
                    stroke={countdownSecs <= 3 ? '#f59e0b' : '#34d399'}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringCircumference * (1 - countdownRatio)}
                  />
                </svg>
                <span>
                  Wave {nextWavePreview.wave} in{' '}
                  <span
                    className={`font-mono-num font-bold ${
                      countdownSecs <= 3 ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {countdownSecs}s
                  </span>
                </span>
              </div>
            )
          )}
        </div>
      </div>

      {/* Responsive Dota 2 Hero Command Dock (Zero overlap with 14x9 board on desktop & mobile) */}
      {!hudCollapsed && (
        <div
          data-testid="battle-bottom-dock"
          className="pointer-events-auto relative mx-auto flex w-full max-w-[1400px] flex-col gap-1.5 [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:items-end xl:flex-row xl:items-end xl:justify-between xl:gap-2.5"
        >
          {/* When Roshan's boss bar occupies Top-Center, render level-up callout unobtrusively above dock */}
          {bossCreep && hud.recentLevelUp && recentLevelUpHero && (
            <button
              type="button"
              data-testid="hero-levelup-banner"
              onClick={() => onFocusTower(hud.recentLevelUp!.towerId)}
              aria-label={`${hud.recentLevelUp.heroName} leveled up to Level ${hud.recentLevelUp.newLevel}. Click to inspect hero.`}
              className="animate-level-up-pop absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 flex items-center gap-2 rounded-md border border-amber-300/75 bg-[#161209]/95 px-2.5 py-1 text-left shadow-lg transition-colors hover:border-amber-200 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300 animate-level-sparkle shrink-0" aria-hidden="true" />
              <span className="text-[11px] font-bold text-amber-200 whitespace-nowrap">
                {hud.recentLevelUp.heroName} reached Lv{hud.recentLevelUp.newLevel}!
              </span>
            </button>
          )}

          {/* Left Slot: Swaps cleanly between Hero Roster and Selected Dota 2 Hero Inspector */}
          {selectedTower && selectedTowerHero && selectedTowerStats ? (
            <div
              data-testid="hero-inspector-panel"
              className={`flex max-h-[40dvh] overflow-y-auto xl:max-h-none xl:overflow-visible flex-col gap-1.5 rounded-xl border bg-[#0c1018]/94 backdrop-blur-md p-2 sm:p-2.5 shadow-2xl [@media(max-height:520px)]:flex-1 [@media(max-height:520px)]:min-w-0 xl:flex-1 xl:min-w-0 transition-colors ${
                selectedTowerJustLeveled
                  ? 'border-amber-300 ring-1 ring-amber-400/60'
                  : 'border-amber-400/50'
              }`}
            >
              {/* Compact Tab Switcher for Mobile/Tablet (< xl) so Hero Inspector stays minimal */}
              <div className="xl:hidden flex items-center gap-1 border-b border-slate-800/80 pb-1">
                {([
                  { id: 'overview', label: 'Hero & Ult' },
                  { id: 'armory', label: `Armory (${selectedTower.items.length}/2)` },
                  { id: 'priority', label: `Target: ${selectedTower.targetPriority}` },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`inspector-tab-${tab.id}`}
                    onClick={() => setInspectorTab(tab.id)}
                    className={`rounded px-2 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                      inspectorTab === tab.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onCloseTowerInspector}
                  aria-label="Close hero inspector"
                  className="ml-auto inline-flex h-6 w-6 items-center justify-center rounded bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              {/* Row 1: Hero Visuals, Identity, Live Stats, XP Progress, Upgrade & Dismiss */}
              <div className="flex items-start gap-2">
                <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                  <button
                    type="button"
                    onClick={onCloseTowerInspector}
                    aria-label="Back to hero summon bar"
                    title="Back to Hero Cards [Esc]"
                    className="inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:border-amber-400/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                  </button>
                  {hud.towersCount > 1 && (
                    <div className="flex items-center shrink-0">
                      <button
                        type="button"
                        data-testid="inspector-prev-hero-btn"
                        onClick={() => onCycleTower(-1)}
                        aria-label="Select previous deployed hero"
                        title="Previous Deployed Hero [Shift+Tab]"
                        className="inline-flex h-8 w-6 sm:h-9 items-center justify-center rounded-l-md border border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:border-amber-400/60 hover:text-white cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        data-testid="inspector-next-hero-btn"
                        onClick={() => onCycleTower(1)}
                        aria-label="Select next deployed hero"
                        title="Next Deployed Hero [Tab]"
                        className="inline-flex h-8 w-6 sm:h-9 items-center justify-center rounded-r-md border border-l-0 border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:border-amber-400/60 hover:text-white cursor-pointer"
                      >
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {/* Dota 2 Official Hero Portrait + Live Evolved Battlefield Sprite */}
                  <div className="relative flex items-center gap-1.5 shrink-0">
                    <div
                      className={`relative flex h-12 w-16 sm:h-14 sm:w-20 xl:h-[64px] xl:w-[84px] items-center justify-center overflow-hidden rounded-md border bg-[#0d1526] shadow-inner ${
                        selectedTowerJustLeveled
                          ? 'border-amber-300 ring-2 ring-amber-400/70'
                          : selectedTower.isParagon
                            ? 'border-fuchsia-400/80 ring-1 ring-fuchsia-400/40'
                            : 'border-amber-400/55'
                      }`}
                      title={`${selectedTowerHero.name} · ${PRIMARY_ATTR_META[selectedTowerHero.primaryAttribute].label} Hero (Lv${selectedTower.level})`}
                    >
                      <HeroPortraitThumb
                        heroId={selectedTower.heroId}
                        portraitSrc={selectedTowerHero.portraitSrc}
                        customPortrait={customPortraits[selectedTower.heroId]}
                        level={selectedTower.level}
                        isParagon={selectedTower.isParagon}
                        alt={selectedTowerHero.name}
                        className="h-full w-full object-cover object-top"
                        spriteClassName="h-full w-full p-1"
                      />
                      <span
                        className={`absolute bottom-0.5 left-0.5 rounded bg-black/80 px-1 py-0.5 font-mono-num text-[9px] font-bold uppercase leading-none ${
                          PRIMARY_ATTR_META[selectedTowerHero.primaryAttribute].colorClass
                        }`}
                      >
                        {PRIMARY_ATTR_META[selectedTowerHero.primaryAttribute].short}
                      </span>
                      {selectedTowerJustLeveled && (
                        <>
                          <svg
                            viewBox="0 0 16 16"
                            aria-hidden="true"
                            className="animate-level-sparkle pointer-events-none absolute -top-1 -right-1 h-3.5 w-3.5 text-amber-300 drop-shadow"
                          >
                            <path
                              fill="currentColor"
                              d="M8 0 L9.8 6.2 L16 8 L9.8 9.8 L8 16 L6.2 9.8 L0 8 L6.2 6.2 Z"
                            />
                          </svg>
                          <svg
                            viewBox="0 0 16 16"
                            aria-hidden="true"
                            style={{ animationDelay: '0.35s' }}
                            className="animate-level-sparkle pointer-events-none absolute -bottom-1 -left-1 h-3 w-3 text-yellow-100 drop-shadow"
                          >
                            <path
                              fill="currentColor"
                              d="M8 0 L9.8 6.2 L16 8 L9.8 9.8 L8 16 L6.2 9.8 L0 8 L6.2 6.2 Z"
                            />
                          </svg>
                        </>
                      )}
                    </div>
                    <div
                      className="hidden sm:flex h-14 w-12 xl:h-[64px] xl:w-14 items-center justify-center rounded-md border border-slate-700/90 bg-[#0d1526]"
                      title={`${selectedTowerHero.title} Tier ${selectedTower.level} Battlefield Model`}
                    >
                      <HeroSpriteIcon
                        heroId={selectedTower.heroId}
                        level={selectedTower.level}
                        isParagon={selectedTower.isParagon}
                        ultActive={selectedTower.ultActiveTimer > 0}
                        alt={`${selectedTowerHero.name} Lv${selectedTower.level}`}
                        className="h-12 w-12 xl:h-13 xl:w-13"
                      />
                    </div>
                  </div>
                </div>

                {/* Right Column beside Portrait: Identity/Stats + Action Buttons */}
                <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">

                  {/* Hero Identity, Live Combat Telemetry & XP Progression Bar */}
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs sm:text-sm font-bold text-slate-100 whitespace-nowrap">
                      <span className="font-display font-extrabold tracking-tight text-slate-50 shrink-0">
                        {selectedTowerHero.name}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      {selectedTower.isParagon ? (
                        <span
                          data-testid="inspector-paragon-badge"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-fuchsia-300"
                        >
                          <Crown className="h-3 w-3 shrink-0" aria-hidden="true" />
                          Tier IV Paragon
                        </span>
                      ) : (
                        <span
                          data-testid="inspector-tier-badge"
                          className={`text-[11px] font-bold ${
                            selectedTower.level === 3
                              ? 'text-amber-300'
                              : selectedTower.level === 2
                                ? 'text-sky-300'
                                : 'text-slate-300'
                          }`}
                        >
                          {selectedTower.level === 3
                            ? 'Tier III Sanctum'
                            : selectedTower.level === 2
                              ? 'Tier II Bastion'
                              : 'Tier I Outpost'}
                        </span>
                      )}
                      <span
                        className={`font-mono-num text-xs ${
                          selectedTowerJustLeveled ? 'text-yellow-200' : 'text-amber-300'
                        }`}
                      >
                        Lv{selectedTower.level}/3
                      </span>
                      <span className="hidden sm:inline text-[11px] font-normal text-slate-400">
                        · {selectedTowerHero.title}
                      </span>
                      {selectedTower.hasScepter && (
                        <span
                          data-testid="inspector-scepter-badge"
                          title="Aghanim's Scepter Active: +24% DMG, +18% SPD, +0.45 RNG, True Sight & Empowered Ultimate"
                          className="inline-flex items-center gap-0.5 text-[11px] font-bold text-indigo-300"
                        >
                          <Wand2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          Scepter
                        </span>
                      )}
                      {selectedAttrTier > 0 && (
                        <span
                          data-testid="inspector-attr-resonance"
                          title={`${PRIMARY_ATTR_META[selectedTowerHero.primaryAttribute].label} Squad Resonance ${selectedAttrTier === 2 ? 'Tier II (4+ Heroes)' : 'Tier I (2+ Heroes)'}`}
                          className={`hidden md:inline font-mono-num text-[10.5px] font-bold ${PRIMARY_ATTR_META[selectedTowerHero.primaryAttribute].colorClass}`}
                        >
                          · {PRIMARY_ATTR_META[selectedTowerHero.primaryAttribute].short} Resonance {selectedAttrTier === 2 ? 'II' : 'I'}
                        </span>
                      )}
                      {selectedTowerSynergies.map((syn) => (
                        <span
                          key={syn.id}
                          title={`${syn.name}: ${syn.shortEffect}`}
                          className="hidden md:inline text-[11px] font-semibold"
                          style={{ color: syn.accentColor }}
                        >
                          · {syn.name}
                        </span>
                      ))}
                      {selectedTowerJustLeveled && (
                        <span className="animate-level-up-pop inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                          <Sparkles className="h-3 w-3 animate-level-sparkle" aria-hidden="true" />
                          Level Up!
                        </span>
                      )}
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-num text-[10px] sm:text-[11px] text-slate-300">
                      <span
                        className={`font-bold uppercase ${PRIMARY_ATTR_META[selectedTowerHero.primaryAttribute].colorClass}`}
                        title={`Primary Attribute: ${PRIMARY_ATTR_META[selectedTowerHero.primaryAttribute].label}`}
                      >
                        {PRIMARY_ATTR_META[selectedTowerHero.primaryAttribute].short}
                      </span>
                      <span
                        className={`font-semibold uppercase ${
                          selectedTowerHero.attackType === 'melee'
                            ? 'text-rose-300'
                            : 'text-sky-300'
                        }`}
                        title={`Canonical Dota 2 attack range: ${selectedTowerHero.dotaAttackRange}`}
                      >
                        {selectedTowerHero.attackType}
                      </span>
                      {selectedTower.disabledTimer > 0 && (
                        <span className="font-bold uppercase text-red-400">
                          SILENCED {selectedTower.disabledTimer.toFixed(1)}s
                        </span>
                      )}
                      <span className="font-bold text-emerald-300">DPS {selectedTowerDps}</span>
                      <span>DMG {selectedTowerStats.damage}</span>
                      <span className={glyphActive ? 'text-emerald-300 font-semibold' : ''}>
                        SPD {selectedTowerStats.attackRate}/s
                      </span>
                      <span title={`Dota 2 base attack range: ${selectedTowerHero.dotaAttackRange}`}>
                        RNG {selectedTowerStats.range}
                      </span>
                      {selectedTowerStats.critChance > 0 && (
                        <span className="hidden md:inline text-rose-300">
                          CRIT {Math.round(selectedTowerStats.critChance * 100)}% ({selectedTowerStats.critMultiplier}x)
                        </span>
                      )}
                      {selectedTowerStats.armorShred > 0 && (
                        <span className="hidden md:inline text-orange-300">
                          -{selectedTowerStats.armorShred} ARM
                        </span>
                      )}
                      {selectedTowerStats.chainTargets > 0 && (
                        <span className="hidden lg:inline text-sky-300">
                          ARC ×{selectedTowerStats.chainTargets}
                        </span>
                      )}
                      {selectedTowerStats.trueSight && (
                        <span className="hidden lg:inline text-cyan-300">True Sight</span>
                      )}
                      <span className="text-amber-300/90">Kills {selectedTower.kills}</span>
                      <span className="hidden 2xl:inline text-slate-400">
                        Total {Math.round(selectedTower.totalDamage).toLocaleString()}
                      </span>
                    </div>

                    {/* Hero Combat XP Progress Bar (hidden on compact secondary tabs to keep inspector tight) */}
                    <div
                      data-testid="hero-xp-bar"
                      aria-label={
                        selectedTowerNextXp > 0
                          ? `Hero experience ${selectedTower.xp} of ${selectedTowerNextXp} toward Level ${selectedTower.level + 1}`
                          : 'Hero at maximum Level 3'
                      }
                      title={`${selectedTowerHero.abilityHint} — Heroes gain XP from kills and auto-level at 140 / 320 XP`}
                      className={`${inspectorTab === 'overview' ? 'flex' : 'hidden xl:flex'} mt-0.5 sm:mt-1 items-center gap-2 max-w-xl`}
                    >
                      <span className="font-mono-num text-[9px] sm:text-[10px] font-semibold text-amber-200/95 whitespace-nowrap shrink-0">
                        {selectedTowerNextXp > 0
                          ? `XP ${selectedTower.xp}/${selectedTowerNextXp}`
                          : 'MAX LV3'}
                      </span>
                      <div className="relative h-1.5 w-20 sm:w-28 shrink-0 overflow-hidden rounded-sm bg-slate-800/95">
                        <div
                          className={`h-full transition-[width] duration-300 ease-out ${
                            selectedTowerJustLeveled
                              ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400'
                              : selectedTower.level === 3
                                ? 'bg-gradient-to-r from-amber-500 to-amber-300'
                                : 'bg-gradient-to-r from-sky-500 via-cyan-400 to-amber-300'
                          }`}
                          style={{ width: `${selectedTowerXpPct}%` }}
                        />
                      </div>
                      <span className="hidden 2xl:inline truncate text-[10px] text-slate-400 min-w-0 flex-1">
                        {selectedTowerHero.abilityHint}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onCloseTowerInspector}
                    aria-label="Close hero inspector desktop"
                    className="hidden xl:inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Ultimate + Upgrade + Paragon + Relocate + Dismiss */}
                <div className={`${inspectorTab === 'overview' ? 'flex' : 'hidden xl:flex'} flex-wrap items-center gap-1 w-full shrink-0`}>
                  {(() => {
                    const ult = HERO_ULTIMATES[selectedTower.heroId];
                    const onCd = selectedTower.ultCooldown > 0;
                    return (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          data-testid="inspector-cast-ult-btn"
                          disabled={onCd || selectedTower.disabledTimer > 0}
                          onClick={() => onCastUltimate(selectedTower.id)}
                          title={`${ult.name} [U]: ${ult.shortEffect}`}
                          className="inline-flex min-h-[30px] xl:min-h-[34px] items-center gap-1 rounded-l-md border px-1.5 xl:px-2 text-[10px] xl:text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                          style={{
                            borderColor: `${ult.accentColor}88`,
                            backgroundColor: onCd ? '#0f172a' : `${ult.accentColor}26`,
                            color: ult.accentColor,
                          }}
                        >
                          <Zap className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {onCd ? `${selectedTower.ultCooldown.toFixed(1)}s` : `${ult.name}`}
                          </span>
                          <span className="hidden xl:inline">[U]</span>
                        </button>
                        <button
                          type="button"
                          data-testid="inspector-ult-autocast-btn"
                          aria-pressed={selectedTower.ultAutoCast}
                          onClick={() => onToggleUltAutoCast(selectedTower.id)}
                          title="Toggle automatic casting of this Hero's Ultimate when creeps are in range"
                          className={`inline-flex min-h-[30px] xl:min-h-[34px] items-center rounded-r-md border border-l-0 px-1.5 text-[10px] font-bold transition-colors cursor-pointer ${
                            selectedTower.ultAutoCast
                              ? 'border-emerald-400/70 bg-emerald-500/25 text-emerald-200'
                              : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                          }`}
                        >
                          Auto
                        </button>
                      </div>
                    );
                  })()}

                  {upgradeCost !== null ? (
                    <button
                      type="button"
                      data-testid="inspector-upgrade-btn"
                      disabled={!canAfford(hud.gold, upgradeCost)}
                      onClick={onUpgradeTower}
                      title={
                        nextLevelStats
                          ? `Ascend Tower to Level ${selectedTower.level + 1} (${selectedTower.level + 1 === 2 ? 'Octagonal Bastion' : 'Golden Sanctum'}) [G]: +${nextLevelStats.damage - selectedTowerStats.damage} DMG, +${nextLevelDpsDelta} DPS, +${(nextLevelStats.range - selectedTowerStats.range).toFixed(2)} RNG & unlocks Lv${selectedTower.level + 1} Talent`
                          : undefined
                      }
                      className="inline-flex min-h-[30px] xl:min-h-[34px] items-center gap-1 rounded-md bg-amber-500 px-2 xl:px-2.5 text-[10px] xl:text-[11px] font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Lv{selectedTower.level + 1}</span>
                      {nextLevelDpsDelta > 0 && (
                        <span className="hidden lg:inline font-mono-num text-[10px] text-emerald-950">
                          +{nextLevelDpsDelta} DPS
                        </span>
                      )}
                      <span className="hidden 2xl:inline rounded bg-amber-950/20 px-1 py-0.5 text-[9px] font-extrabold uppercase text-amber-950">
                        +Talent
                      </span>
                      <span className="font-mono-num">· {upgradeCost}g</span>
                      <span className="hidden xl:inline text-[9px] font-extrabold text-amber-950/80">[G]</span>
                    </button>
                  ) : !selectedTower.isParagon ? (
                    <button
                      type="button"
                      data-testid="inspector-paragon-btn"
                      disabled={!canParagon || !canAfford(hud.gold, PARAGON_COST)}
                      onClick={onAscendParagon}
                      title={
                        canParagon
                          ? `Cosmic Paragon Fusion (${PARAGON_COST}g) [G]: Sacrifices 2 nearest Lv3 Heroes for +140% DMG, +45% Spd, +0.9 Rng & True Sight`
                          : `Requires 2 other deployed Lv3 Heroes to sacrifice (${PARAGON_COST}g)`
                      }
                      className="inline-flex min-h-[30px] xl:min-h-[34px] items-center gap-1 rounded-md border border-fuchsia-400/70 bg-fuchsia-600/25 px-2 text-[10px] xl:text-[11px] font-bold text-fuchsia-200 transition-colors hover:bg-fuchsia-600/35 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Paragon {PARAGON_COST}g</span>
                      <span className="hidden xl:inline text-[9px] opacity-80">[G]</span>
                    </button>
                  ) : null}

                  {!selectedTower.hasScepter && (
                    <button
                      type="button"
                      data-testid="inspector-scepter-btn"
                      disabled={!canAfford(hud.gold, AGHANIM_SCEPTER_COST)}
                      onClick={onUpgradeScepter}
                      title={`Forge Aghanim's Scepter (${AGHANIM_SCEPTER_COST}g) [S]: +24% DMG, +18% SPD, +0.45 RNG, True Sight & Empowered Ultimate (+${scepterDpsDelta} DPS)`}
                      className="inline-flex min-h-[30px] xl:min-h-[34px] items-center gap-1 rounded-md border border-indigo-400/70 bg-indigo-600/25 px-2 text-[10px] xl:text-[11px] font-bold text-indigo-200 transition-colors hover:bg-indigo-600/40 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Wand2 className="h-3 w-3 shrink-0 text-sky-300" aria-hidden="true" />
                      <span>Scepter</span>
                      {scepterDpsDelta > 0 && (
                        <span className="hidden 2xl:inline font-mono-num text-[10px] text-sky-200">
                          +{scepterDpsDelta} DPS
                        </span>
                      )}
                      <span className="font-mono-num">{AGHANIM_SCEPTER_COST}g</span>
                      <span className="hidden xl:inline text-[9px] opacity-80">[S]</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="inspector-relocate-btn"
                    disabled={!canAfford(hud.gold, HERO_RELOCATE_COST)}
                    onClick={() => onBeginRelocateTower(selectedTower.id)}
                    title={`Relocate this hero to another open Stone Pad (${HERO_RELOCATE_COST}g)`}
                    className={`inline-flex min-h-[30px] xl:min-h-[34px] items-center gap-1 rounded-md border px-2 text-[10px] xl:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-45 disabled:cursor-not-allowed ${
                      hud.relocatingTowerId === selectedTower.id
                        ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                        : 'border-slate-700 bg-slate-900 text-sky-200 hover:border-sky-400/60'
                    }`}
                  >
                    <Move className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Move</span>
                    <span className="font-mono-num">{HERO_RELOCATE_COST}g</span>
                  </button>

                  <button
                    type="button"
                    data-testid="inspector-dismiss-btn"
                    disabled={!activeMode.allowSelling}
                    onClick={onSellTower}
                    title={
                      activeMode.allowSelling
                        ? `Sell hero and refund ${getSellValue(selectedTowerHero, selectedTower.level, selectedTower.items, Boolean(selectedTower.hasScepter))} gold`
                        : `Selling is locked in ${activeMode.name}`
                    }
                    className="inline-flex min-h-[28px] xl:min-h-[30px] items-center gap-1 rounded-md border border-red-500/40 bg-red-950/60 px-2 text-[10px] xl:text-[11px] font-semibold text-red-200 transition-colors hover:bg-red-900/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 disabled:opacity-75 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {!activeMode.allowSelling && (
                      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {activeMode.allowSelling
                        ? `Sell +${getSellValue(selectedTowerHero, selectedTower.level, selectedTower.items, Boolean(selectedTower.hasScepter))}g`
                        : 'Locked'}
                    </span>
                  </button>
                </div>
                </div>
              </div>

              {/* Branching Lv2 & Lv3 Talents Strip (always visible when an unpicked talent is available) */}
              {selectedTower.level >= 2 && (() => {
                const tree = HERO_TALENT_TREES[selectedTower.heroId];
                const hasPendingTalent =
                  selectedTower.talentLv2 === null ||
                  (selectedTower.level >= 3 && selectedTower.talentLv3 === null);
                return (
                  <div
                    className={`${
                      hasPendingTalent || inspectorTab === 'overview' ? 'flex' : 'hidden xl:flex'
                    } flex-wrap items-center gap-1.5 border-t pt-1 text-[10px] ${
                      hasPendingTalent ? 'border-amber-400/45' : 'border-slate-800/80'
                    }`}
                  >
                    {selectedTower.talentLv2 === null ? (
                      <div
                        className="flex flex-wrap items-center gap-1 rounded border border-amber-400/45 bg-amber-500/10 px-1.5 py-0.5"
                        data-testid="talent-picker-lv2"
                      >
                        <span className="inline-flex items-center gap-0.5 font-bold uppercase text-amber-300">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          Choose Lv2 Talent:
                        </span>
                        {(['a', 'b'] as TalentBranchChoice[]).map((branch) => {
                          const opt = tree.lv2[branch];
                          return (
                            <button
                              key={branch}
                              type="button"
                              data-testid={`talent-lv2-${branch}`}
                              onClick={() => onSelectTalent(selectedTower.id, 2, branch)}
                              title={opt.shortEffect}
                              className="rounded border border-amber-400/65 bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-100 hover:bg-amber-500/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 whitespace-nowrap cursor-pointer"
                            >
                              {opt.name} ({opt.shortEffect})
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="rounded border border-emerald-500/40 bg-emerald-950/40 px-2 py-0.5 font-semibold text-emerald-200 whitespace-nowrap">
                        Lv2: {tree.lv2[selectedTower.talentLv2].name}
                      </span>
                    )}

                    {selectedTower.level >= 3 &&
                      (selectedTower.talentLv3 === null ? (
                        <div
                          className="flex flex-wrap items-center gap-1 rounded border border-sky-400/45 bg-sky-500/10 px-1.5 py-0.5"
                          data-testid="talent-picker-lv3"
                        >
                          <span className="inline-flex items-center gap-0.5 font-bold uppercase text-sky-300">
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            Choose Lv3 Talent:
                          </span>
                          {(['a', 'b'] as TalentBranchChoice[]).map((branch) => {
                            const opt = tree.lv3[branch];
                            return (
                              <button
                                key={branch}
                                type="button"
                                data-testid={`talent-lv3-${branch}`}
                                onClick={() => onSelectTalent(selectedTower.id, 3, branch)}
                                title={opt.shortEffect}
                                className="rounded border border-sky-400/65 bg-sky-500/20 px-2 py-0.5 font-semibold text-sky-100 hover:bg-sky-500/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 whitespace-nowrap cursor-pointer"
                              >
                                {opt.name} ({opt.shortEffect})
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="rounded border border-sky-500/40 bg-sky-950/40 px-2 py-0.5 font-semibold text-sky-200 whitespace-nowrap">
                          Lv3: {tree.lv3[selectedTower.talentLv3].name}
                        </span>
                      ))}

                    {(selectedTower.talentLv2 !== null || selectedTower.talentLv3 !== null) && (
                      <button
                        type="button"
                        data-testid="inspector-respec-talents-btn"
                        disabled={!canAfford(hud.gold, TALENT_RESPEC_COST)}
                        onClick={onRespecTalents}
                        title={`Reset learned Lv2/Lv3 Talents on this Hero (${TALENT_RESPEC_COST}g) to pick new branches`}
                        className="ml-auto inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono-num text-[9.5px] font-semibold text-slate-300 transition-colors hover:border-amber-400/60 hover:text-amber-200 disabled:opacity-45 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                      >
                        <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>Respec {TALENT_RESPEC_COST}g</span>
                      </button>
                    )}
                  </div>
                );
              })()}

              {/* Row 2: Targeting Priority + 2-Slot Inventory + Mythic Forge, then Armory Item Shop */}
              <div className={`${inspectorTab !== 'overview' ? 'flex' : 'hidden xl:flex'} flex-col gap-1 border-t border-slate-800/90 pt-1`}>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  {/* Target Priority Segmented Control */}
                  <div
                    className={`${inspectorTab === 'priority' ? 'flex' : 'hidden xl:flex'} flex-wrap items-center gap-0.5 rounded-md border border-slate-800 bg-[#080b12] p-0.5 shrink-0`}
                    role="group"
                    aria-label="Hero targeting priority [T]"
                  >
                    <Crosshair className="ml-1 h-3 w-3 text-amber-300 shrink-0" aria-hidden="true" />
                    {TARGET_PRIORITY_OPTIONS.map((opt) => {
                      const active = selectedTower.targetPriority === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onSetTowerPriority(opt.id)}
                          title={opt.hint}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Equipped 2-Slot Inventory with Transfer & Sell + Mythic Forge */}
                  <div className={`${inspectorTab === 'armory' ? 'flex' : 'hidden xl:flex'} flex-wrap items-center gap-1`}>
                    <span className="font-mono-num text-[10px] font-semibold text-slate-400">
                      {selectedTower.items.length}/2
                    </span>
                    {[0, 1].map((slotIdx) => {
                      const itemId = selectedTower.items[slotIdx];
                      const itemDef = itemId ? ITEM_BY_ID[itemId] : null;
                      return (
                        <div
                          key={slotIdx}
                          title={
                            itemDef
                              ? `${itemDef.name}: ${itemDef.shortEffect}`
                              : 'Empty hero item slot'
                          }
                          className={`flex h-6 items-center gap-1 rounded border px-1.5 text-[10px] font-semibold whitespace-nowrap ${
                            itemDef
                              ? 'border-amber-400/40 bg-slate-900 text-slate-100'
                              : 'border-slate-800 bg-slate-950/70 text-slate-500'
                          }`}
                        >
                          <span
                            className="h-2 w-2 rounded-[2px] shrink-0"
                            style={{
                              backgroundColor: itemDef ? itemDef.accentColor : '#334155',
                            }}
                            aria-hidden="true"
                          />
                          <span>{itemDef ? SHORT_ITEM_LABELS[itemDef.id] : 'Empty'}</span>
                          {itemDef && (
                            <>
                              <button
                                type="button"
                                onClick={() => onBeginTransferItem(selectedTower.id, slotIdx)}
                                aria-label={`Transfer ${itemDef.name} to another hero`}
                                title={`Move ${itemDef.name} to another Hero`}
                                className="ml-0.5 text-sky-300 hover:text-sky-200 cursor-pointer"
                              >
                                <Move className="h-2.5 w-2.5" aria-hidden="true" />
                              </button>
                              {activeMode.allowSelling && (
                                <button
                                  type="button"
                                  onClick={() => onSellTowerItem(slotIdx)}
                                  aria-label={`Sell ${itemDef.name} (+${getItemSellValue(itemDef.id)}g)`}
                                  title={`Sell ${itemDef.name} for +${getItemSellValue(itemDef.id)}g`}
                                  className="text-rose-300 hover:text-rose-200 cursor-pointer"
                                >
                                  <Trash2 className="h-2.5 w-2.5" aria-hidden="true" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}

                    {availableRecipes.map((recipe, idx) => {
                      const mythicDef = ITEM_BY_ID[recipe.resultId];
                      return (
                        <button
                          key={recipe.resultId}
                          type="button"
                          data-testid="forge-mythic-btn"
                          disabled={!canAfford(hud.gold, recipe.combineCost)}
                          onClick={() => onCraftMythicItem(idx)}
                          title={`Combine into Mythic ${mythicDef.name}: ${mythicDef.shortEffect} (${recipe.combineCost}g)`}
                          className="inline-flex h-6 items-center gap-1 rounded border border-fuchsia-400/70 bg-fuchsia-600/25 px-2 text-[10px] font-bold text-fuchsia-200 hover:bg-fuchsia-600/40 disabled:opacity-45 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Hammer className="h-3 w-3" aria-hidden="true" />
                          <span>Forge {mythicDef.name} {recipe.combineCost}g</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Armory Item Shop (Highlights Mythic recipe pairs organically) */}
                <div className={`${inspectorTab === 'armory' ? 'flex' : 'hidden xl:flex'} overflow-x-auto sm:flex-wrap items-center gap-1 pb-0.5 sm:pb-0`}>
                  {ITEM_LIST.map((item) => {
                    const disabled =
                      selectedTower.items.length >= 2 || !canAfford(hud.gold, item.cost);
                    const matchingRecipe =
                      selectedTower.items.length === 1
                        ? ITEM_RECIPES.find((r) => {
                            const [a, b] = r.ingredients;
                            const held = selectedTower.items[0];
                            return (held === a && item.id === b) || (held === b && item.id === a);
                          })
                        : undefined;
                    const mythicResult = matchingRecipe
                      ? ITEM_BY_ID[matchingRecipe.resultId]
                      : null;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => onEquipItem(item.id)}
                        title={
                          mythicResult && matchingRecipe
                            ? `${item.name}: ${item.shortEffect} (${item.cost}g) · Combines with ${ITEM_BY_ID[selectedTower.items[0]].name} into Mythic ${mythicResult.name} (+${matchingRecipe.combineCost}g)`
                            : `${item.name}: ${item.shortEffect} (${item.cost}g)`
                        }
                        className={`inline-flex min-h-[26px] items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed ${
                          mythicResult
                            ? 'border-fuchsia-400/70 bg-fuchsia-950/35 text-fuchsia-100 hover:border-fuchsia-300'
                            : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400/60 hover:bg-slate-800'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-[2px] shrink-0"
                          style={{ backgroundColor: item.accentColor }}
                          aria-hidden="true"
                        />
                        <span>{SHORT_ITEM_LABELS[item.id]}</span>
                        {mythicResult && (
                          <span className="text-[9px] font-bold text-fuchsia-300">
                            +Mythic
                          </span>
                        )}
                        <span className="font-mono-num font-bold text-amber-300">
                          {item.cost}g
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : hud.selectedCreep ? (() => {
            const c = hud.selectedCreep;
            const meta = CREEP_BASE_STATS[c.type];
            const hpPct = Math.max(0, Math.min(100, (c.hp / Math.max(1, c.maxHp)) * 100));
            const shieldPct =
              c.maxShieldHp > 0
                ? Math.max(0, Math.min(100, (c.shieldHp / Math.max(1, c.maxShieldHp)) * 100))
                : 0;
            const effectiveArmor = Math.round(c.armor + c.bonusArmor - c.armorShred);
            const activeStates: Array<{ label: string; toneClass: string }> = [];
            if (c.slamTelegraphTimer > 0) {
              activeStates.push({
                label: `Dread Slam ${c.slamTelegraphTimer.toFixed(1)}s`,
                toneClass: 'text-rose-300',
              });
            }
            if (c.fortifyTimer > 0) {
              activeStates.push({
                label: `Fortified +${Math.round(c.bonusArmor)} ARM`,
                toneClass: 'text-sky-300',
              });
            }
            if (c.frenzyTimer > 0) {
              activeStates.push({ label: 'Unholy Frenzy +40% SPD', toneClass: 'text-rose-300' });
            }
            if (c.sprintTimer > 1.9) {
              activeStates.push({ label: 'Hunter Sprint +55% SPD', toneClass: 'text-purple-300' });
            }
            if (c.hexTimer > 0) {
              activeStates.push({
                label: `Hexed ${c.hexTimer.toFixed(1)}s (+30% DMG)`,
                toneClass: 'text-fuchsia-300',
              });
            }
            if (c.stunTimer > 0) {
              activeStates.push({ label: `Stunned ${c.stunTimer.toFixed(1)}s`, toneClass: 'text-amber-300' });
            }
            if (c.slowTimer > 0) {
              activeStates.push({
                label: `Slowed -${Math.round(c.slowFactor * 100)}%`,
                toneClass: 'text-cyan-300',
              });
            }
            if (c.poisonTimer > 0) {
              activeStates.push({ label: `Venom ${c.poisonTimer.toFixed(1)}s`, toneClass: 'text-emerald-300' });
            }
            return (
              <div
                data-testid="creep-inspector-panel"
                className="flex max-h-[44dvh] overflow-y-auto xl:max-h-none xl:overflow-visible flex-col gap-1.5 sm:gap-2 rounded-xl border border-rose-500/50 bg-[#0e0b12]/96 backdrop-blur-md p-2 sm:p-2.5 shadow-2xl [@media(max-height:520px)]:flex-1 [@media(max-height:520px)]:min-w-0 xl:flex-1 xl:min-w-0"
              >
                {/* Row 1: Navigation, Portrait + Upright Model, Name & Role, Bestiary + Close */}
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={onCloseCreepInspector}
                        aria-label="Back to hero summon bar"
                        title="Back to Hero Cards [Esc]"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:border-amber-400/60 hover:text-white cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      {hud.livingCreepCount > 1 && (
                        <div className="flex items-center shrink-0">
                          <button
                            type="button"
                            data-testid="creep-inspector-prev"
                            onClick={() => onCycleCreep(-1)}
                            aria-label="Inspect previous living Dire creep"
                            className="inline-flex h-8 w-6 items-center justify-center rounded-l-md border border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:border-rose-400/60 hover:text-white cursor-pointer"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            data-testid="creep-inspector-next"
                            onClick={() => onCycleCreep(1)}
                            aria-label="Inspect next living Dire creep"
                            className="inline-flex h-8 w-6 items-center justify-center rounded-r-md border border-l-0 border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:border-rose-400/60 hover:text-white cursor-pointer"
                          >
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div
                      className="h-10 w-10 sm:h-12 sm:w-12 overflow-hidden rounded-md border bg-[#120b10] shrink-0"
                      style={{ borderColor: `${meta.accentColor}99` }}
                    >
                      <CreepPreviewIcon
                        type={c.type}
                        variant="portrait"
                        alt={c.name}
                        className="h-full w-full"
                      />
                    </div>
                    <div
                      className="hidden sm:flex h-12 w-12 items-center justify-center overflow-hidden rounded-md border border-slate-700/80 p-0.5 shrink-0"
                      style={{
                        background: `radial-gradient(circle at 50% 55%, ${meta.accentColor}2e 0%, #0b0f18 78%)`,
                      }}
                    >
                      <CreepPreviewIcon
                        type={c.type}
                        variant="sprite"
                        alt={`${c.name} battlefield model`}
                        className="h-full w-full"
                      />
                    </div>

                    <div className="min-w-0 leading-tight">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className="font-display text-sm sm:text-base font-bold text-slate-50 truncate">
                          {c.name}
                        </span>
                        <span className="text-[10.5px] sm:text-[11px] font-semibold text-slate-400">
                          · {meta.role}
                        </span>
                        {c.isEnraged && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                            · Enraged
                          </span>
                        )}
                        {c.isNeutral && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                            · Jungle Bounty
                          </span>
                        )}
                        {c.isSummoned && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300">
                            · Summoned
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={onOpenBestiary}
                      className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] font-semibold text-rose-200 transition-colors hover:border-rose-400/60 hover:text-white cursor-pointer"
                    >
                      Bestiary
                    </button>
                    <button
                      type="button"
                      onClick={onCloseCreepInspector}
                      aria-label="Close Dire creep inspector"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Row 2: Live HP & Shield Bars */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <div>
                    <div className="flex items-center justify-between font-mono-num text-[10.5px] font-semibold">
                      <span className="text-slate-400">HP</span>
                      <span className="text-rose-200">
                        {c.hp.toLocaleString()} / {c.maxHp.toLocaleString()}
                      </span>
                    </div>
                    <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                      <div
                        className="h-full bg-gradient-to-r from-rose-600 to-amber-400 transition-[width] duration-150"
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                  </div>

                  {c.maxShieldHp > 0 ? (
                    <div>
                      <div className="flex items-center justify-between font-mono-num text-[10.5px] font-semibold">
                        <span className="text-slate-400">
                          {c.type === 'roshan' ? 'Aegis Shield' : 'Barrier'}
                        </span>
                        <span className="text-sky-300">
                          {c.shieldHp.toLocaleString()} / {c.maxShieldHp.toLocaleString()}
                        </span>
                      </div>
                      <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                        <div
                          className="h-full bg-gradient-to-r from-sky-400 to-amber-200 transition-[width] duration-150"
                          style={{ width: `${shieldPct}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between font-mono-num text-[10.5px] sm:text-[11px] rounded border border-slate-800/80 bg-[#090c12] px-2.5 py-0.5">
                      <span className="text-slate-400">Active Status</span>
                      <span className="font-semibold text-slate-200">
                        {activeStates.length > 0 ? activeStates[0].label : 'Marching'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Row 3: 4-Stat Telemetry + Active Combat Modifiers */}
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10.5px] sm:text-[11px]">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-num">
                    <span>
                      <span className="text-slate-400">ARM </span>
                      <span
                        className={`font-bold ${
                          c.armorShred > 0
                            ? 'text-rose-300'
                            : c.bonusArmor > 0
                              ? 'text-sky-300'
                              : 'text-slate-100'
                        }`}
                      >
                        {effectiveArmor}
                      </span>
                      {c.armorShred > 0 && (
                        <span className="text-[10px] text-rose-400">
                          {' '}
                          (-{Math.round(c.armorShred)})
                        </span>
                      )}
                    </span>
                    <span>
                      <span className="text-slate-400">SPD </span>
                      <span className="font-bold text-sky-300">{c.speed.toFixed(2)}</span>
                    </span>
                    <span>
                      <span className="text-slate-400">BOUNTY </span>
                      <span className="font-bold text-amber-300">+{c.bounty}g</span>
                    </span>
                    <span>
                      <span className="text-slate-400">ANCIENT </span>
                      <span className="font-bold text-rose-300">-{c.ancientDamage} HP</span>
                    </span>
                  </div>

                  {activeStates.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 font-mono-num text-[10px] sm:text-[10.5px] font-bold">
                      {activeStates.map((st) => (
                        <span key={st.label} className={st.toneClass}>
                          {st.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Row 4: Trait & Radiant Counter Playbook */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-1 sm:gap-1.5 border-t border-slate-800/80 pt-1.5 text-[10.5px] sm:text-[11px] leading-snug">
                  <p className="text-slate-300">
                    <span className="font-bold text-rose-300">{meta.abilityName}: </span>
                    {meta.abilityDesc}
                  </p>
                  <p className="text-emerald-300/95">
                    <span className="font-bold text-emerald-200">Counter: </span>
                    {meta.counterTip}
                  </p>
                </div>
              </div>
            );
          })() : (
            <div className="relative flex-1 min-w-0">
              {/* Mobile/Tablet (< xl) Compact Single-Line Placement Strip (inline inside dock, zero board overlap) */}
              {selectedBuildHeroDef && (
                <div className="xl:hidden flex items-center justify-between gap-2 mb-1 rounded-lg border border-amber-400/40 bg-[#0b1019]/95 px-2.5 py-1 shadow-md">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="h-5 w-7 overflow-hidden rounded border border-amber-400/50 bg-[#0d1526] shrink-0">
                      <HeroPortraitThumb
                        heroId={selectedBuildHeroDef.id}
                        portraitSrc={selectedBuildHeroDef.portraitSrc}
                        customPortrait={customPortraits[selectedBuildHeroDef.id]}
                        level={1}
                        alt={selectedBuildHeroDef.name}
                        className="h-full w-full object-cover object-top"
                        spriteClassName="h-full w-full"
                      />
                    </div>
                    <span className="font-display text-xs font-bold text-amber-200 truncate">
                      {getShortHeroName(selectedBuildHeroDef)}
                    </span>
                    <span className="font-mono-num text-[11px] font-bold text-amber-300 whitespace-nowrap">
                      {selectedBuildHeroDef.cost}g
                    </span>
                    <span className="font-mono-num text-[11px] text-emerald-300 whitespace-nowrap">
                      · DPS {selectedBuildHeroDps}
                    </span>
                    <span className="hidden sm:inline text-[11px] text-slate-400 truncate">
                      · Tap Stone Pad
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectBuildHero(null)}
                    aria-label="Cancel hero placement"
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Expandable All 127 Dota 2 Heroes Armory Drawer (when All / Attribute / Search active) */}
              {heroArmoryOpen && (
                <div
                  data-testid="all-heroes-drawer"
                  className="absolute bottom-full left-0 right-0 mb-2 flex max-h-[50vh] flex-col overflow-hidden rounded-xl border border-amber-500/45 bg-[#0b1019]/98 shadow-2xl backdrop-blur-md"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3.5 py-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-display text-sm font-bold text-amber-300 whitespace-nowrap">
                        Dota 2 Hero Armory
                      </span>
                      <span className="font-mono-num text-[11px] text-slate-400 whitespace-nowrap">
                        · {filteredArmoryHeroes.length} of {HERO_LIST.length} Heroes
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-0.5 rounded-md border border-slate-800 bg-[#080b12] p-0.5">
                        {([
                          { id: 'default', label: 'Roster' },
                          { id: 'cost', label: 'Cost' },
                          { id: 'dps', label: 'DPS' },
                          { id: 'range', label: 'Range' },
                        ] as const).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setHeroSortBy(opt.id)}
                            className={`rounded px-2 py-0.5 font-mono-num text-[10.5px] font-bold whitespace-nowrap cursor-pointer ${
                              heroSortBy === opt.id
                                ? 'bg-amber-500 text-slate-950'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setHeroAttrFilter('featured');
                          setHeroAttackFilter('all');
                          setHeroSortBy('default');
                          setHeroSearch('');
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-amber-400/60 hover:text-white cursor-pointer whitespace-nowrap"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                        <span>Featured (10)</span>
                      </button>
                    </div>
                  </div>

                  {filteredArmoryHeroes.length === 0 ? (
                    <div className="px-4 py-8 text-center text-xs text-slate-400">
                      No heroes match "{heroSearch}" with current filters.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 overflow-y-auto p-2.5">
                      {filteredArmoryHeroes.map((hero) => {
                        const active = hud.selectedBuildHero === hero.id;
                        const affordable = canAfford(hud.gold, hero.cost);
                        const attrMeta = PRIMARY_ATTR_META[hero.primaryAttribute];
                        const ult = HERO_ULTIMATES[hero.id];
                        const baseDps = HERO_BASE_DPS_MAP[hero.id] ?? Math.round(hero.damage * hero.attackRate);
                        return (
                          <button
                            key={hero.id}
                            type="button"
                            onClick={() => {
                              onSelectBuildHero(active ? null : hero.id);
                              setHeroAttrFilter('featured');
                              setHeroAttackFilter('all');
                              setHeroSearch('');
                            }}
                            title={`${hero.name} (${hero.title}) · ${attrMeta.label} · ${hero.attackType.toUpperCase()} (${hero.dotaAttackRange}) · ${baseDps} DPS · Ult: ${ult.name} — ${hero.abilityHint}`}
                            className={`group relative flex h-[56px] items-center gap-2 rounded-lg border px-2 py-1 text-left transition-colors cursor-pointer overflow-hidden [content-visibility:auto] [contain-intrinsic-size:56px] ${
                              active
                                ? 'border-amber-400 bg-amber-500/20 ring-1 ring-amber-400/60'
                                : 'border-slate-700/85 bg-slate-900/90 hover:border-amber-400/50 hover:bg-slate-800/90'
                            } ${!affordable || supplyCapped ? 'opacity-55' : ''}`}
                          >
                            <div
                              className={`relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded border bg-[#0d1526] ${
                                active ? 'border-amber-400/80' : attrMeta.borderClass
                              }`}
                            >
                              <HeroPortraitThumb
                                heroId={hero.id}
                                portraitSrc={hero.portraitSrc}
                                customPortrait={customPortraits[hero.id]}
                                level={1}
                                alt={hero.name}
                                className="h-full w-full object-cover object-top"
                                spriteClassName="h-full w-full p-0.5"
                              />
                            </div>
                            <div className="min-w-0 flex-1 leading-tight">
                              <div className="truncate text-xs font-bold text-slate-100">
                                {hero.name}
                              </div>
                              <div className="flex items-center gap-1 truncate text-[10px] text-slate-400 mt-0.5">
                                <span className={`font-mono-num font-bold uppercase ${attrMeta.colorClass}`}>
                                  {attrMeta.short}
                                </span>
                                <span
                                  className={`font-mono-num font-bold uppercase ${
                                    hero.attackType === 'melee' ? 'text-rose-300/90' : 'text-sky-300/90'
                                  }`}
                                >
                                  · {hero.attackType === 'melee' ? 'ML' : 'RNG'}
                                </span>
                                <span className="truncate">· {hero.role}</span>
                              </div>
                              <div className="mt-0.5 flex items-center justify-between gap-1 font-mono-num whitespace-nowrap">
                                <span className="text-[10.5px] font-bold text-amber-300">
                                  {hero.cost}g
                                </span>
                                <span className="text-[10px] font-semibold text-emerald-300">
                                  {baseDps} DPS
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Compact 127-Hero Roster Filter & Search Bar + Dota 2 Hero Cards */}
              <div className="rounded-xl border border-slate-700/80 bg-[#0b1019]/96 p-1.5 shadow-2xl backdrop-blur-sm">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-800/85 pb-1">
                  <div className="flex items-center gap-0.5 overflow-x-auto">
                    {(
                      [
                        { id: 'featured', label: 'Featured (10)' },
                        { id: 'all', label: `All (${HERO_LIST.length})` },
                        { id: 'strength', label: 'STR', color: 'text-rose-400' },
                        { id: 'agility', label: 'AGI', color: 'text-emerald-400' },
                        { id: 'intelligence', label: 'INT', color: 'text-sky-400' },
                        { id: 'universal', label: 'UNI', color: 'text-amber-300' },
                      ] as const
                    ).map((tab) => {
                      const active = heroAttrFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          data-testid={`hero-filter-${tab.id}`}
                          onClick={() =>
                            setHeroAttrFilter(
                              active && tab.id !== 'featured' ? 'featured' : tab.id,
                            )
                          }
                          className={`rounded-md px-2 py-0.5 font-mono-num text-[10.5px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-amber-500 text-slate-950'
                              : `bg-slate-900/80 hover:bg-slate-800 ${'color' in tab ? tab.color : 'text-slate-300'}`
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="hidden sm:flex items-center gap-0.5 rounded-md border border-slate-800 bg-[#080b12] p-0.5">
                      {(['all', 'melee', 'ranged'] as const).map((atk) => (
                        <button
                          key={atk}
                          type="button"
                          onClick={() => setHeroAttackFilter(atk)}
                          className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase whitespace-nowrap cursor-pointer ${
                            heroAttackFilter === atk
                              ? 'bg-slate-200 text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {atk === 'all' ? 'All' : atk === 'melee' ? 'Melee' : 'Ranged'}
                        </button>
                      ))}
                    </div>

                    <div className="relative flex items-center">
                      <Search
                        className="pointer-events-none absolute left-2 h-3 w-3 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={heroSearch}
                        onChange={(e) => setHeroSearch(e.target.value)}
                        placeholder={`Search ${HERO_LIST.length}...`}
                        aria-label="Search all Dota 2 heroes"
                        data-testid="hero-search-input"
                        className="h-6 w-32 sm:w-40 rounded-md border border-slate-700/85 bg-[#080b12] pl-6 pr-6 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                      {heroSearch && (
                        <button
                          type="button"
                          onClick={() => setHeroSearch('')}
                          aria-label="Clear hero search"
                          className="absolute right-1.5 text-slate-400 hover:text-white cursor-pointer"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Featured 10 Dota 2 Hero Cards (plus active non-featured hero if picked) */}
                <div className="flex overflow-x-auto gap-1.5 xl:grid xl:grid-cols-5 xl:overflow-visible">
                  {featuredHeroes.map((hero, idx) => {
                    const displayHero =
                      idx === 9 &&
                      selectedBuildHeroDef &&
                      !FEATURED_HERO_IDS.has(selectedBuildHeroDef.id)
                        ? selectedBuildHeroDef
                        : hero;
                    const active = hud.selectedBuildHero === displayHero.id;
                    const affordable = canAfford(hud.gold, displayHero.cost);
                    const customPortrait = customPortraits[displayHero.id];
                    const attrMeta = PRIMARY_ATTR_META[displayHero.primaryAttribute];

                    return (
                      <button
                        key={displayHero.id}
                        type="button"
                        onClick={() => onSelectBuildHero(active ? null : displayHero.id)}
                        title={
                          supplyCapped
                            ? `${activeMode.shortName} Supply Cap reached (${hud.towersCount}/${hud.maxTowers}) — upgrade existing heroes!`
                            : `${displayHero.name} (${displayHero.title}) · ${attrMeta.label} · ${displayHero.attackType.toUpperCase()} (${displayHero.dotaAttackRange}) — ${displayHero.abilityHint} · DMG ${displayHero.damage} · SPD ${displayHero.attackRate}/s · RNG ${displayHero.range}`
                        }
                        aria-label={`Select ${displayHero.name} (${displayHero.title}, ${attrMeta.label}, ${displayHero.attackType}, ${displayHero.role}), costs ${displayHero.cost} gold${displayHero.hotkey ? `, key ${displayHero.hotkey}` : ''}`}
                        className={`group relative flex h-[54px] sm:h-[56px] xl:h-[50px] w-[148px] sm:w-[154px] lg:w-auto lg:min-w-0 shrink-0 lg:shrink lg:flex-1 xl:flex-initial flex-row items-center justify-start gap-2 rounded-lg border px-2 py-1 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer overflow-hidden ${
                          active
                            ? 'border-amber-400 bg-amber-500/18 ring-1 ring-amber-400/50'
                            : 'border-slate-700/80 bg-slate-900/90 hover:border-amber-400/45 hover:bg-slate-800/90'
                        } ${!affordable || supplyCapped ? 'opacity-55' : ''}`}
                      >
                        <div
                          className={`relative flex h-10 w-12 sm:h-11 sm:w-13 xl:h-9 xl:w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-[#0d1526] ${
                            active ? 'border-amber-400/80' : attrMeta.borderClass
                          }`}
                        >
                          <HeroPortraitThumb
                            heroId={displayHero.id}
                            portraitSrc={displayHero.portraitSrc}
                            customPortrait={customPortrait}
                            level={1}
                            alt={displayHero.name}
                            className="h-full w-full object-cover object-top transition-transform duration-150 group-hover:scale-105"
                            spriteClassName="h-full w-full p-0.5"
                          />
                          {displayHero.hotkey && (
                            <span className="hidden sm:inline absolute bottom-0 right-0 rounded-tl bg-black/85 px-1 font-mono-num text-[9px] font-bold text-slate-100 leading-tight">
                              {displayHero.hotkey}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1 leading-tight">
                          <div className="truncate text-[11.5px] xl:text-[11.5px] font-bold text-slate-100">
                            {displayHero.name}
                          </div>
                          <div className="flex items-center gap-1 truncate text-[9.5px] text-slate-400 mt-0.5">
                            <span className={`font-mono-num font-bold uppercase ${attrMeta.colorClass}`}>
                              {attrMeta.short}
                            </span>
                            <span
                              className={`font-mono-num font-bold uppercase ${
                                displayHero.attackType === 'melee' ? 'text-rose-300/90' : 'text-sky-300/90'
                              }`}
                            >
                              · {displayHero.attackType === 'melee' ? 'ML' : 'RNG'}
                            </span>
                            <span className="hidden 2xl:inline truncate">· {displayHero.role}</span>
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-1 font-mono-num whitespace-nowrap">
                            <span className="text-[10.5px] xl:text-[11px] font-bold text-amber-300">
                              {displayHero.cost}g
                            </span>
                            <span className="hidden sm:inline text-[9.5px] font-semibold text-slate-300">
                              {displayHero.damage} DMG
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Right Slot: Active Build Hero Summary (inline above spells) + Spells + Next Wave Preview + Wave CTA */}
          <div className="flex flex-col gap-1.5 [@media(max-height:520px)]:shrink-0 xl:w-[488px] xl:shrink-0 xl:self-end">
            {/* Desktop Inline Build Hero Tactical Card (replaces old floating overlay so board is 100% unobstructed) */}
            {!selectedTower && !hud.selectedCreep && !waveIntelOpen && selectedBuildHeroDef && !heroArmoryOpen && (() => {
              const ult = HERO_ULTIMATES[selectedBuildHeroDef.id];
              const attrMeta = PRIMARY_ATTR_META[selectedBuildHeroDef.primaryAttribute];
              const readySynergies = HERO_SYNERGIES.filter((syn) => {
                const [a, b] = syn.heroes;
                if (a !== selectedBuildHeroDef.id && b !== selectedBuildHeroDef.id) return false;
                const partnerId = a === selectedBuildHeroDef.id ? b : a;
                return hud.towerAnalytics.some((t) => t.heroId === partnerId);
              });
              return (
                <div className="hidden xl:flex flex-col justify-center gap-1 rounded-xl border border-amber-400/40 bg-[#0b1019]/96 px-3 py-1.5 shadow-xl backdrop-blur-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-9 w-12 overflow-hidden rounded-md border border-amber-400/55 bg-[#0d1526] shrink-0">
                      <HeroPortraitThumb
                        heroId={selectedBuildHeroDef.id}
                        portraitSrc={selectedBuildHeroDef.portraitSrc}
                        customPortrait={customPortraits[selectedBuildHeroDef.id]}
                        level={1}
                        alt={selectedBuildHeroDef.name}
                        className="h-full w-full object-cover object-top"
                        spriteClassName="h-full w-full p-0.5"
                      />
                    </div>
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold text-amber-200 truncate">
                          {selectedBuildHeroDef.name}
                          <span className="font-sans font-normal text-slate-400"> · {selectedBuildHeroDef.title}</span>
                        </span>
                        <span className={`font-mono-num text-[10px] font-bold uppercase shrink-0 ${attrMeta.colorClass}`}>
                          {attrMeta.short} · {selectedBuildHeroDef.attackType === 'melee' ? 'ML' : 'RNG'}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2 font-mono-num text-[10.5px]">
                        <span className="text-emerald-300 font-bold">
                          DPS {selectedBuildHeroDps}
                          <span className="font-normal text-slate-300"> · DMG {selectedBuildHeroDef.damage} · {selectedBuildHeroDef.attackRate}/s</span>
                        </span>
                        <span className="truncate font-sans font-semibold" style={{ color: ult.accentColor }}>
                          Ult: {ult.name}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-300 truncate">
                    <span className="truncate">{selectedBuildHeroDef.abilityHint}</span>
                    {readySynergies.length > 0 && (
                      <span className="font-semibold text-amber-300 shrink-0">
                        Duo: {readySynergies[0].name}
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="flex flex-row items-center justify-between gap-1.5 rounded-xl border border-slate-700/80 bg-[#0b1019]/96 p-1 sm:p-1.5 shadow-2xl backdrop-blur-sm">
              <div className="grid grid-cols-4 flex-1 items-center gap-1 min-w-0">
                {SPELL_LIST.map((spell) => {
                  const cd = hud.spellCooldowns[spell.id];
                  const isTargeting = hud.targetingSpell === spell.id;
                  const spellsLocked = !activeMode.allowSpells;
                  return (
                    <button
                      key={spell.id}
                      type="button"
                      data-testid={`spell-btn-${spell.id}`}
                      disabled={spellsLocked || cd > 0}
                      onClick={() => onSelectSpell(spell.id)}
                      title={
                        spellsLocked
                          ? `${spell.name} locked in ${activeMode.name}`
                          : spell.description
                      }
                      aria-label={`${spell.name} [${spell.hotkey}]${spellsLocked ? ', locked in CHIMPS' : cd > 0 ? `, cooldown ${cd}s` : ''}`}
                      className={`relative flex h-10 xl:h-[48px] w-full flex-col justify-center overflow-hidden rounded-lg border px-1.5 py-0.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer disabled:cursor-not-allowed ${
                        isTargeting
                          ? 'border-amber-400 bg-amber-500/20 ring-1 ring-amber-400/50'
                          : 'border-slate-700/80 bg-slate-900/90 hover:border-slate-500 hover:bg-slate-800/90'
                      } ${spellsLocked || cd > 0 ? 'opacity-45' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-0.5 text-[10.5px] font-bold text-slate-100 whitespace-nowrap overflow-hidden leading-tight">
                        <span className="truncate">{SHORT_SPELL_LABELS[spell.id]}</span>
                        <span className="hidden sm:inline font-mono-num text-[9px] font-semibold text-slate-400 shrink-0">
                          {spell.hotkey}
                        </span>
                      </div>
                      <div
                        className={`mt-0.5 font-mono-num text-[9.5px] leading-tight whitespace-nowrap ${
                          spellsLocked
                            ? 'text-red-300/90'
                            : isTargeting
                              ? 'text-amber-300 font-semibold'
                              : cd > 0
                                ? 'text-slate-400'
                                : 'text-emerald-300/95'
                        }`}
                      >
                        {spellsLocked
                          ? 'Lock'
                          : cd > 0
                            ? `${cd.toFixed(0)}s`
                            : isTargeting
                              ? 'Cast'
                              : 'Ready'}
                      </div>
                    </button>
                  );
                })}
              </div>

            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {nextWavePreview && (
                <div className="relative shrink-0">
                  {waveIntelOpen && (
                    <div
                      role="region"
                      data-testid="wave-intel-popover"
                      aria-label={`Wave ${nextWavePreview.wave} tactical breakdown`}
                      className="absolute bottom-full right-0 z-50 mb-1.5 w-72 max-w-[calc(100vw-20px)] sm:w-80 rounded-xl border border-amber-400/55 bg-[#0c1018] p-3 text-left shadow-2xl"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-100">
                        <span className="font-display text-sm text-amber-200">
                          Wave {nextWavePreview.wave} · {nextWavePreview.featuredName}
                        </span>
                        <span className="font-mono-num text-[11px] text-amber-300 shrink-0">
                          {nextWavePreview.totalCreeps} Creeps
                        </span>
                      </div>

                      <div className="mt-2 space-y-1.5">
                        {nextWavePreview.compositionEntries.map((entry) => {
                          const meta = CREEP_BASE_STATS[entry.type];
                          return (
                            <div
                              key={entry.type}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-[#080b12] px-2 py-1.5"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <CreepPreviewIcon
                                  type={entry.type}
                                  alt={meta.name}
                                  className="h-6 w-6 shrink-0 rounded border border-slate-700/80"
                                />
                                <div className="min-w-0 leading-tight">
                                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-100">
                                    <span className="truncate">{meta.name}</span>
                                    <span className="font-mono-num text-amber-300 shrink-0">
                                      ×{entry.count}
                                    </span>
                                  </div>
                                  <div className="text-[9.5px] text-slate-400 truncate">
                                    {meta.threatTag}
                                  </div>
                                </div>
                              </div>

                              <div className="font-mono-num text-[10px] text-right shrink-0 leading-tight">
                                <div className="font-bold text-rose-200">
                                  {entry.scaledHp.toLocaleString()} HP
                                </div>
                                <div className="text-slate-400">
                                  ARM {entry.armor} · <span className="text-amber-300">+{entry.bounty}g</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <p className="mt-2 border-t border-slate-800 pt-2 text-[11px] leading-snug text-emerald-300/95">
                        {nextWavePreview.counterTip}
                      </p>

                      <div className="mt-2 flex items-center justify-end">
                        <button
                          type="button"
                          data-testid="wave-intel-bestiary-btn"
                          onClick={() => {
                            setWaveIntelOpen(false);
                            onOpenBestiary();
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-500/45 bg-rose-950/40 px-2.5 py-1 text-[10.5px] font-bold text-rose-200 transition-colors hover:bg-rose-900/60 hover:text-white cursor-pointer"
                        >
                          <Skull className="h-3 w-3" aria-hidden="true" />
                          <span>Open Dire Bestiary</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    data-testid="next-wave-preview"
                    onClick={() => setWaveIntelOpen((prev) => !prev)}
                    aria-expanded={waveIntelOpen}
                    title={`Click for Wave ${nextWavePreview.wave} counter intel: ${nextWavePreview.compositionText}`}
                    aria-label={`Next Wave ${nextWavePreview.wave} enemy preview: ${nextWavePreview.featuredName}, ${nextWavePreview.traitHint}. ${nextWavePreview.compositionText}${interWaveCountdownActive ? `. Spawns in ${countdownSecs} seconds.` : ''}`}
                    className={`relative flex h-10 xl:h-[48px] items-center gap-1.5 overflow-hidden rounded-lg border px-2 text-left transition-colors cursor-pointer shrink-0 ${
                      nextIsBoss
                        ? 'border-amber-400/60 bg-amber-950/35 hover:border-amber-300'
                        : interWaveCountdownActive
                          ? 'border-emerald-400/45 bg-slate-900/95 hover:border-emerald-300'
                          : 'border-slate-700/80 bg-slate-900/90 hover:border-slate-500'
                    }`}
                  >
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded border ${
                        nextIsBoss
                          ? 'border-amber-400/50 bg-[#1a130b]'
                          : 'border-slate-700/80 bg-[#0b1018]'
                      }`}
                    >
                      <CreepPreviewIcon
                        type={nextWavePreview.featuredType}
                        alt={nextWavePreview.featuredName}
                        className="h-5 w-5"
                      />
                    </div>
                    <div className="leading-tight min-w-0">
                      <div className="flex items-center gap-1 font-mono-num text-[9.5px] font-semibold uppercase tracking-wide text-slate-400">
                        <span>W{nextWavePreview.wave}</span>
                        {interWaveCountdownActive && (
                          <span
                            data-testid="wave-countdown-timer"
                            className={`font-bold ${
                              countdownSecs <= 3 ? 'text-amber-300' : 'text-emerald-300'
                            }`}
                          >
                            {countdownSecs}s
                          </span>
                        )}
                      </div>
                      <div
                        className={`hidden sm:block text-[11px] font-bold whitespace-nowrap truncate ${
                          nextIsBoss ? 'text-amber-300' : 'text-slate-200'
                        }`}
                      >
                        {nextWavePreview.shortName}
                      </div>
                    </div>
                    {interWaveCountdownActive && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-slate-800"
                      >
                        <div
                          className={`h-full transition-[width] duration-100 ${
                            countdownSecs <= 3 ? 'bg-amber-400' : 'bg-emerald-400'
                          }`}
                          style={{ width: `${countdownRatio * 100}%` }}
                        />
                      </div>
                    )}
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={hud.waveActive || (!hud.endlessMode && hud.wave >= hud.totalWaves)}
                onClick={() => {
                  setWaveIntelOpen(false);
                  onStartWave();
                }}
                title={
                  earlySendBonus > 0
                    ? `Send Wave ${hud.wave + 1} early for +${earlySendBonus}g bonus [Space]`
                    : 'Launch next Dire wave [Space]'
                }
                className="inline-flex h-10 xl:h-[48px] items-center justify-center gap-1.5 rounded-lg bg-gradient-to-b from-emerald-400 to-emerald-500 px-3 xl:px-3.5 text-xs font-bold text-slate-950 shadow-[0_2px_12px_rgba(16,185,129,0.28)] transition-all hover:from-emerald-300 hover:to-emerald-400 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-400 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                {interWaveCountdownActive ? (
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 sm:h-4 sm:w-4 -rotate-90 shrink-0" aria-hidden="true">
                    <circle
                      cx="8"
                      cy="8"
                      r="6"
                      fill="none"
                      stroke="rgba(2, 6, 23, 0.28)"
                      strokeWidth="2.2"
                    />
                    <circle
                      cx="8"
                      cy="8"
                      r="6"
                      fill="none"
                      stroke="#020617"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringCircumference * (1 - countdownRatio)}
                    />
                  </svg>
                ) : (
                  <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                )}
                <span>
                  {hud.waveActive ? (
                    <>
                      <span className="sm:hidden">{hud.creepsRemaining}</span>
                      <span className="hidden sm:inline">Creeps: {hud.creepsRemaining}</span>
                    </>
                  ) : hud.wave === 0 ? (
                    <>
                      <span className="sm:hidden">Wave 1</span>
                      <span className="hidden sm:inline">Start Wave 1</span>
                    </>
                  ) : interWaveCountdownActive ? (
                    `W${hud.wave + 1}${earlySendBonus > 0 ? ` +${earlySendBonus}g` : ''}`
                  ) : (
                    `Wave ${hud.wave + 1}`
                  )}
                </span>
              </button>
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
