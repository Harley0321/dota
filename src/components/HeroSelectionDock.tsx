import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Search,
  Sparkles,
  Star,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import {
  HERO_BY_ID,
  HERO_LIST,
  HERO_SYNERGIES,
  HERO_ULTIMATES,
} from '../game/data';
import {
  canAfford,
  computeMasteryBonuses,
  evaluateHeroDraftContext,
  filterAndSortHeroes,
  HERO_TACTICAL_TAG_META,
  type HeroAttrFilter,
  type HeroDraftInsight,
  type HeroSortOption,
  type HeroTacticalFilter,
  type HeroTacticalTag,
  type NextWavePreview,
} from '../game/rules';
import type {
  HeroDef,
  HeroId,
  HeroPrimaryAttribute,
  HudSnapshot,
} from '../game/types';
import { HeroPortraitThumb, HeroSpriteIcon } from './HeroSpriteIcon';

const PINNED_HEROES_STORAGE_KEY = 'dota_td_pinned_heroes_v1';
const RECENT_HEROES_STORAGE_KEY = 'dota_td_recent_heroes_v1';

export const FEATURED_HERO_IDS = new Set<HeroId>([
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

export function getShortHeroName(hero: HeroDef): string {
  return SHORT_HERO_OVERRIDES[hero.id] ?? hero.shortName ?? hero.name;
}

function loadStoredHeroIds(key: string): HeroId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is HeroId => typeof id === 'string' && id in HERO_BY_ID);
  } catch {
    return [];
  }
}

function saveStoredHeroIds(key: string, ids: HeroId[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function getPrimaryTagLabel(tags: HeroTacticalTag[]): string | null {
  if (tags.includes('true_sight')) return 'True Sight';
  if (tags.includes('aoe')) return 'AoE';
  if (tags.includes('control')) return 'Control';
  if (tags.includes('chain')) return 'Chain';
  if (tags.includes('crit')) return 'Crit';
  if (tags.includes('pierce')) return 'Pierce';
  if (tags.includes('dot')) return 'DoT';
  return null;
}

interface HeroSelectionDockProps {
  hud: HudSnapshot;
  customPortraits: Partial<Record<HeroId, string>>;
  supplyCapped: boolean;
  nextWavePreview: NextWavePreview | null;
  onSelectBuildHero: (heroId: HeroId | null) => void;
  onArmoryOpenChange?: (open: boolean) => void;
}

export const HeroSelectionDock: React.FC<HeroSelectionDockProps> = ({
  hud,
  customPortraits,
  supplyCapped,
  nextWavePreview,
  onSelectBuildHero,
  onArmoryOpenChange,
}) => {
  const [heroAttrFilter, setHeroAttrFilter] = useState<HeroAttrFilter>('featured');
  const [heroAttackFilter, setHeroAttackFilter] = useState<'all' | 'melee' | 'ranged'>('all');
  const [heroTacticalFilter, setHeroTacticalFilter] = useState<HeroTacticalFilter>('all');
  const [heroSortBy, setHeroSortBy] = useState<HeroSortOption>('recommended');
  const [heroSearch, setHeroSearch] = useState('');
  const [pinnedHeroIds, setPinnedHeroIds] = useState<HeroId[]>(() =>
    loadStoredHeroIds(PINNED_HEROES_STORAGE_KEY),
  );
  const [recentHeroIds, setRecentHeroIds] = useState<HeroId[]>(() =>
    loadStoredHeroIds(RECENT_HEROES_STORAGE_KEY),
  );
  const [previewHeroId, setPreviewHeroId] = useState<HeroId>('storm_knight');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const pinnedSet = useMemo(() => new Set<HeroId>(pinnedHeroIds), [pinnedHeroIds]);
  const featuredHeroes = useMemo(
    () => HERO_LIST.filter((h) => FEATURED_HERO_IDS.has(h.id)),
    [],
  );

  const heroArmoryOpen =
    heroAttrFilter !== 'featured' ||
    heroAttackFilter !== 'all' ||
    heroTacticalFilter !== 'all' ||
    heroSearch.trim() !== '';

  const closeArmory = () => {
    setHeroAttrFilter('featured');
    setHeroAttackFilter('all');
    setHeroTacticalFilter('all');
    setHeroSearch('');
  };

  useEffect(() => {
    onArmoryOpenChange?.(heroArmoryOpen);
  }, [heroArmoryOpen, onArmoryOpenChange]);

  // Keyboard shortcuts specific to Hero Selection: '/' focuses search, 'b' toggles Armory, 'Escape' closes Armory
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (e.key === 'Escape' && heroArmoryOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeArmory();
        if (target && isTyping) {
          target.blur();
        }
        return;
      }

      if (isTyping) return;
      if (hud.phase !== 'playing') return;

      if (e.key === '/') {
        e.preventDefault();
        if (heroAttrFilter === 'featured') {
          setHeroAttrFilter('all');
        }
        window.setTimeout(() => searchInputRef.current?.focus(), 0);
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        if (heroArmoryOpen) {
          closeArmory();
        } else {
          setHeroAttrFilter('all');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [heroArmoryOpen, heroAttrFilter, hud.phase]);

  const togglePinHero = (heroId: HeroId, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    setPinnedHeroIds((prev) => {
      const next = prev.includes(heroId)
        ? prev.filter((id) => id !== heroId)
        : [heroId, ...prev];
      saveStoredHeroIds(PINNED_HEROES_STORAGE_KEY, next);
      return next;
    });
  };

  const recordRecentHero = (heroId: HeroId) => {
    if (FEATURED_HERO_IDS.has(heroId)) return;
    setRecentHeroIds((prev) => {
      const next = [heroId, ...prev.filter((id) => id !== heroId)].slice(0, 3);
      saveStoredHeroIds(RECENT_HEROES_STORAGE_KEY, next);
      return next;
    });
  };

  const masteryBonuses = useMemo(
    () => computeMasteryBonuses(hud.masteryRanks, hud.masteryActive),
    [hud.masteryRanks, hud.masteryActive],
  );

  const deployedHeroIds = useMemo(
    () => hud.towerAnalytics.map((t) => t.heroId),
    [hud.towerAnalytics],
  );

  const nextWaveCreepTypes = useMemo(
    () => nextWavePreview?.compositionEntries.map((entry) => entry.type) ?? [],
    [nextWavePreview],
  );

  const insightsByHeroId = useMemo(() => {
    const map: Partial<Record<HeroId, HeroDraftInsight>> = {};
    for (const hero of HERO_LIST) {
      map[hero.id] = evaluateHeroDraftContext(hero, {
        gold: hud.gold,
        deployedHeroIds,
        attributeCounts: hud.attributeCounts ?? {},
        nextWaveCreepTypes,
        mastery: masteryBonuses,
      });
    }
    return map;
  }, [hud.gold, deployedHeroIds, hud.attributeCounts, nextWaveCreepTypes, masteryBonuses]);

  const synergyReadyCount = useMemo(
    () =>
      HERO_LIST.reduce(
        (acc, h) => acc + ((insightsByHeroId[h.id]?.readySynergies.length ?? 0) > 0 ? 1 : 0),
        0,
      ),
    [insightsByHeroId],
  );

  const filteredArmoryHeroes = useMemo(
    () =>
      filterAndSortHeroes(HERO_LIST, {
        featuredIds: FEATURED_HERO_IDS,
        pinnedIds: pinnedSet,
        attrFilter: heroAttrFilter,
        attackFilter: heroAttackFilter,
        tacticalFilter: heroTacticalFilter,
        sortBy: heroSortBy,
        search: heroSearch,
        insightsByHeroId,
      }),
    [
      pinnedSet,
      heroAttrFilter,
      heroAttackFilter,
      heroTacticalFilter,
      heroSortBy,
      heroSearch,
      insightsByHeroId,
    ],
  );

  const activePreviewHero: HeroDef = useMemo(() => {
    const candidate = HERO_BY_ID[previewHeroId];
    if (candidate && filteredArmoryHeroes.some((h) => h.id === candidate.id)) {
      return candidate;
    }
    if (
      hud.selectedBuildHero &&
      filteredArmoryHeroes.some((h) => h.id === hud.selectedBuildHero)
    ) {
      return HERO_BY_ID[hud.selectedBuildHero];
    }
    return filteredArmoryHeroes[0] ?? HERO_BY_ID.storm_knight;
  }, [previewHeroId, filteredArmoryHeroes, hud.selectedBuildHero]);

  const previewInsight = insightsByHeroId[activePreviewHero.id];
  const previewAttrMeta = PRIMARY_ATTR_META[activePreviewHero.primaryAttribute];
  const previewUlt = HERO_ULTIMATES[activePreviewHero.id];
  const previewAllSynergies = useMemo(
    () =>
      HERO_SYNERGIES.filter(
        (s) => s.heroes[0] === activePreviewHero.id || s.heroes[1] === activePreviewHero.id,
      ),
    [activePreviewHero.id],
  );

  const selectedBuildHeroDef = hud.selectedBuildHero
    ? HERO_BY_ID[hud.selectedBuildHero]
    : null;
  const selectedBuildInsight = selectedBuildHeroDef
    ? insightsByHeroId[selectedBuildHeroDef.id]
    : undefined;

  // Non-featured recent/selected heroes shown in a crisp mini-tray above the featured strip if any exist
  const quickCustomHeroes = useMemo(() => {
    const ids: HeroId[] = [];
    if (
      selectedBuildHeroDef &&
      !FEATURED_HERO_IDS.has(selectedBuildHeroDef.id)
    ) {
      ids.push(selectedBuildHeroDef.id);
    }
    for (const id of recentHeroIds) {
      if (!FEATURED_HERO_IDS.has(id) && !ids.includes(id)) {
        ids.push(id);
      }
    }
    return ids.slice(0, 3).map((id) => HERO_BY_ID[id]);
  }, [selectedBuildHeroDef, recentHeroIds]);

  const handleSelectArmoryHero = (heroId: HeroId) => {
    const alreadySelected = hud.selectedBuildHero === heroId;
    onSelectBuildHero(alreadySelected ? null : heroId);
    if (!alreadySelected) {
      recordRecentHero(heroId);
      setPreviewHeroId(heroId);
    }
    closeArmory();
  };

  return (
    <div className="flex-1 min-w-0">
      {/* Mobile/Tablet (< xl) Compact Single-Line Placement Strip */}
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
              · {selectedBuildInsight?.baseDps ?? Math.round(selectedBuildHeroDef.damage * selectedBuildHeroDef.attackRate)} DPS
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

      {/* Expandable 127-Hero Armory Drawer with Live Tactical Preview Pane */}
      {heroArmoryOpen && (
        <div
          data-testid="all-heroes-drawer"
          role="region"
          aria-label="Dota 2 Hero Armory"
          className="absolute bottom-full left-0 right-0 mb-2 flex max-h-[58vh] flex-col overflow-hidden rounded-xl border border-amber-500/45 bg-[#0b1019]/98 shadow-2xl"
        >
          {/* Drawer Header: Title, Next-Wave Hint, Sort Bar & Close */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3.5 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="font-display text-sm font-bold text-amber-300 whitespace-nowrap">
                Dota 2 Hero Armory
              </span>
              <span className="font-mono-num text-[11px] text-slate-400 whitespace-nowrap">
                · {filteredArmoryHeroes.length} of {HERO_LIST.length} Heroes
              </span>
              {nextWavePreview && (
                <span className="hidden md:inline text-[11px] text-emerald-300/90 truncate">
                  · W{nextWavePreview.wave}: {nextWavePreview.featuredName} ({nextWavePreview.traitHint})
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div
                className="flex items-center gap-0.5 rounded-md border border-slate-800 bg-[#080b12] p-0.5"
                role="group"
                aria-label="Sort heroes"
              >
                {(
                  [
                    { id: 'recommended', label: 'Smart' },
                    { id: 'default', label: 'Roster' },
                    { id: 'cost', label: 'Cost' },
                    { id: 'dps', label: 'DPS' },
                    { id: 'dps_per_gold', label: 'DPS/g' },
                    { id: 'range', label: 'Range' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`hero-sort-${opt.id}`}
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
                data-testid="armory-close-btn"
                onClick={closeArmory}
                aria-label="Close Hero Armory and return to Featured 10"
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-amber-400/60 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                <span>Featured (10)</span>
              </button>
            </div>
          </div>

          {/* Tactical Role & Counter Filter Strip */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-800/80 bg-[#080c14] px-3 py-1.5">
            <div
              className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0"
              role="group"
              aria-label="Filter heroes by tactical capability"
            >
              {(
                [
                  { id: 'all', label: 'All Traits' },
                  { id: 'aoe', label: 'AoE' },
                  { id: 'control', label: 'Slow/Stun' },
                  { id: 'true_sight', label: 'True Sight' },
                  { id: 'pierce', label: 'Pierce' },
                  { id: 'crit', label: 'Crit' },
                  { id: 'chain', label: 'Chain' },
                  { id: 'dot', label: 'DoT' },
                  { id: 'synergy', label: synergyReadyCount > 0 ? `Duo Ready (${synergyReadyCount})` : 'Duo Ready' },
                  { id: 'affordable', label: `Affordable (${hud.gold}g)` },
                ] as const
              ).map((tf) => {
                const active = heroTacticalFilter === tf.id;
                const isSynergyHighlight = tf.id === 'synergy' && synergyReadyCount > 0;
                return (
                  <button
                    key={tf.id}
                    type="button"
                    data-testid={`hero-tactical-${tf.id}`}
                    onClick={() =>
                      setHeroTacticalFilter(active && tf.id !== 'all' ? 'all' : tf.id)
                    }
                    className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-sky-400 text-slate-950'
                        : isSynergyHighlight
                          ? 'border border-amber-400/50 bg-amber-500/12 text-amber-200 hover:bg-amber-500/20'
                          : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {tf.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2-Pane Armory Body: Scrollable Grid + Live Hero Preview Inspector */}
          <div className="grid flex-1 min-h-0 grid-cols-1 lg:grid-cols-12">
            {/* Hero Roster Grid */}
            <div className="lg:col-span-8 min-h-0 overflow-y-auto p-2.5">
              {filteredArmoryHeroes.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center text-xs text-slate-400">
                  <span>
                    No heroes match current filters
                    {heroSearch.trim() ? ` for "${heroSearch.trim()}"` : ''}.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setHeroAttrFilter('all');
                      setHeroAttackFilter('all');
                      setHeroTacticalFilter('all');
                      setHeroSearch('');
                    }}
                    className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] font-semibold text-amber-300 hover:border-amber-400/60 cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2">
                  {filteredArmoryHeroes.map((hero) => {
                    const active = hud.selectedBuildHero === hero.id;
                    const isPreviewed = activePreviewHero.id === hero.id;
                    const insight = insightsByHeroId[hero.id];
                    const affordable = insight ? insight.affordable : canAfford(hud.gold, hero.cost);
                    const attrMeta = PRIMARY_ATTR_META[hero.primaryAttribute];
                    const ult = HERO_ULTIMATES[hero.id];
                    const baseDps = insight?.baseDps ?? Math.round(hero.damage * hero.attackRate);
                    const hasReadySynergy = (insight?.readySynergies.length ?? 0) > 0;
                    const hasCounter = (insight?.waveCounterReasons.length ?? 0) > 0;
                    const primaryTrait = insight ? getPrimaryTagLabel(insight.tags) : null;
                    const isPinned = pinnedSet.has(hero.id);

                    return (
                      <div
                        key={hero.id}
                        className={`group relative flex items-center rounded-lg border transition-colors overflow-hidden [content-visibility:auto] [contain-intrinsic-size:60px] ${
                          active
                            ? 'border-amber-400 bg-amber-500/20 ring-1 ring-amber-400/60'
                            : isPreviewed
                              ? 'border-sky-400/65 bg-slate-800/95'
                              : hasReadySynergy
                                ? 'border-amber-400/45 bg-slate-900/95 hover:border-amber-300'
                                : 'border-slate-700/85 bg-slate-900/90 hover:border-amber-400/50 hover:bg-slate-800/90'
                        } ${!affordable || supplyCapped ? 'opacity-60' : ''}`}
                      >
                        <button
                          type="button"
                          onMouseEnter={() => setPreviewHeroId(hero.id)}
                          onFocus={() => setPreviewHeroId(hero.id)}
                          onClick={() => handleSelectArmoryHero(hero.id)}
                          aria-label={`Deploy ${hero.name} (${attrMeta.label}, ${hero.attackType}, ${hero.cost}g, ${baseDps} DPS)`}
                          title={`${hero.name} (${hero.title}) · ${attrMeta.label} · ${hero.attackType.toUpperCase()} (${hero.dotaAttackRange}) · ${baseDps} DPS · Ult: ${ult.name} — ${hero.abilityHint}`}
                          className="flex h-[60px] min-w-0 flex-1 items-center gap-2 px-2 py-1 text-left cursor-pointer"
                        >
                          <div
                            className={`relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded border bg-[#0d1526] ${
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
                          <div className="min-w-0 flex-1 leading-tight pr-6">
                            <div className="flex items-center justify-between gap-1.5 text-xs font-bold text-slate-100">
                              <span className="truncate">{hero.name}</span>
                              {hasReadySynergy ? (
                                <span className="font-mono-num text-[9.5px] font-bold text-amber-300 shrink-0">
                                  Duo
                                </span>
                              ) : hasCounter ? (
                                <span className="font-mono-num text-[9.5px] font-bold text-sky-300 shrink-0">
                                  Counter
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-1 truncate text-[10px] text-slate-400 mt-0.5">
                              <span className={`font-mono-num font-bold uppercase shrink-0 ${attrMeta.colorClass}`}>
                                {attrMeta.short}
                              </span>
                              <span
                                className={`font-mono-num font-bold uppercase shrink-0 ${
                                  hero.attackType === 'melee' ? 'text-rose-300/90' : 'text-sky-300/90'
                                }`}
                              >
                                · {hero.attackType === 'melee' ? 'ML' : 'RNG'}
                              </span>
                              {primaryTrait && (
                                <span className="truncate text-slate-300">· {primaryTrait}</span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-1.5 font-mono-num whitespace-nowrap">
                              <span
                                className={`text-[10.5px] font-bold ${
                                  affordable ? 'text-amber-300' : 'text-rose-300/80'
                                }`}
                              >
                                {hero.cost}g
                              </span>
                              <span className="text-[10px] font-semibold text-emerald-300">
                                {baseDps} DPS
                              </span>
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          data-testid={`pin-hero-${hero.id}`}
                          onClick={(e) => togglePinHero(hero.id, e)}
                          aria-label={isPinned ? `Unpin ${hero.name}` : `Pin ${hero.name} to favorites`}
                          aria-pressed={isPinned}
                          title={isPinned ? `Unpin ${hero.name}` : `Pin ${hero.name} to quick access`}
                          className={`absolute top-1 right-1 inline-flex h-6 w-6 items-center justify-center rounded transition-colors cursor-pointer ${
                            isPinned
                              ? 'text-amber-300 hover:text-amber-200'
                              : 'text-slate-600 hover:text-amber-300'
                          }`}
                        >
                          <Star
                            className="h-3.5 w-3.5"
                            fill={isPinned ? 'currentColor' : 'none'}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Live Hero Tactical Preview & Comparison Inspector */}
            <aside
              data-testid="armory-hero-preview"
              aria-label={`Preview of ${activePreviewHero.name}`}
              className="hidden lg:flex lg:col-span-4 flex-col justify-between gap-2.5 border-l border-slate-800 bg-[#080c14] p-3.5 overflow-y-auto"
            >
              <div className="space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <div
                    className={`relative h-14 w-16 shrink-0 overflow-hidden rounded-lg border bg-[#0d1526] ${previewAttrMeta.borderClass}`}
                  >
                    <HeroPortraitThumb
                      heroId={activePreviewHero.id}
                      portraitSrc={activePreviewHero.portraitSrc}
                      customPortrait={customPortraits[activePreviewHero.id]}
                      level={1}
                      alt={activePreviewHero.name}
                      className="h-full w-full object-cover object-top"
                      spriteClassName="h-full w-full p-0.5"
                    />
                  </div>
                  <div className="h-14 w-12 shrink-0 flex items-center justify-center rounded-lg border border-slate-800 bg-[#0d1526]">
                    <HeroSpriteIcon
                      heroId={activePreviewHero.id}
                      level={1}
                      alt={`${activePreviewHero.name} tower model`}
                      className="h-11 w-11"
                    />
                  </div>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display text-sm font-bold text-slate-50 truncate">
                        {activePreviewHero.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => togglePinHero(activePreviewHero.id)}
                        aria-label={pinnedSet.has(activePreviewHero.id) ? `Unpin ${activePreviewHero.name}` : `Pin ${activePreviewHero.name}`}
                        className="text-amber-300 hover:text-amber-200 cursor-pointer shrink-0"
                      >
                        <Star
                          className="h-4 w-4"
                          fill={pinnedSet.has(activePreviewHero.id) ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {activePreviewHero.title} · {activePreviewHero.role}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 font-mono-num text-[10.5px] font-bold">
                      <span className={previewAttrMeta.colorClass}>{previewAttrMeta.label}</span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className={activePreviewHero.attackType === 'melee' ? 'text-rose-300' : 'text-sky-300'}>
                        {activePreviewHero.attackType === 'melee' ? 'Melee' : 'Ranged'} ({activePreviewHero.dotaAttackRange})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Tabular Combat Stat Grid */}
                <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-slate-800 bg-[#0b1019] p-2 font-mono-num text-[11px]">
                  <div>
                    <div className="text-[9.5px] uppercase text-slate-400">DPS</div>
                    <div className="font-bold text-emerald-300">
                      {previewInsight?.baseDps ?? Math.round(activePreviewHero.damage * activePreviewHero.attackRate)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9.5px] uppercase text-slate-400">DPS/100g</div>
                    <div className="font-bold text-amber-300">
                      {previewInsight?.dpsPer100Gold ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9.5px] uppercase text-slate-400">Range</div>
                    <div className="font-bold text-sky-300">
                      {activePreviewHero.range.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9.5px] uppercase text-slate-400">Damage</div>
                    <div className="font-bold text-slate-100">{activePreviewHero.damage}</div>
                  </div>
                  <div>
                    <div className="text-[9.5px] uppercase text-slate-400">Speed</div>
                    <div className="font-bold text-slate-100">{activePreviewHero.attackRate}/s</div>
                  </div>
                  <div>
                    <div className="text-[9.5px] uppercase text-slate-400">Pierce</div>
                    <div className="font-bold text-orange-300">
                      {Math.round(activePreviewHero.armorPierce * 100)}%
                    </div>
                  </div>
                </div>

                {/* Trait Clues & Ability */}
                <div className="space-y-1 text-[11px] leading-snug text-slate-300">
                  {previewInsight && previewInsight.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-semibold">
                      {previewInsight.tags.map((tag, idx) => (
                        <React.Fragment key={tag}>
                          {idx > 0 && <span className="text-slate-600" aria-hidden="true">·</span>}
                          <span className={HERO_TACTICAL_TAG_META[tag].colorClass}>
                            {HERO_TACTICAL_TAG_META[tag].label}
                          </span>
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                  <p className="text-slate-300">{activePreviewHero.abilityHint}</p>
                </div>

                {/* Signature Ultimate */}
                {previewUlt && (
                  <div className="rounded-lg border border-slate-800 bg-[#0b1019] px-2.5 py-1.5 text-[11px] leading-snug">
                    <div className="flex items-center justify-between gap-2 font-semibold">
                      <span className="inline-flex items-center gap-1" style={{ color: previewUlt.accentColor }}>
                        <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{previewUlt.name}</span>
                      </span>
                      <span className="font-mono-num text-[10px] text-slate-400">
                        {previewUlt.cooldown}s CD
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-slate-400">
                      {previewUlt.shortEffect}
                    </div>
                  </div>
                )}

                {/* Squad Synergy, Resonance & Wave Counter Readiness */}
                {(previewAllSynergies.length > 0 ||
                  (previewInsight?.nextAttrTierReached ?? 0) > 0 ||
                  (previewInsight?.waveCounterReasons.length ?? 0) > 0) && (
                  <div className="space-y-1 border-t border-slate-800/80 pt-2 text-[10.5px]">
                    {previewInsight?.waveCounterReasons.map((reason) => (
                      <div key={reason} className="flex items-center gap-1.5 font-semibold text-sky-300">
                        <Crosshair className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{reason}</span>
                      </div>
                    ))}
                    {previewInsight && previewInsight.nextAttrTierReached > 0 && (
                      <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                        <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          Unlocks {previewAttrMeta.short} Resonance {previewInsight.nextAttrTierReached === 2 ? 'II (4+)' : 'I (2+)'}
                        </span>
                      </div>
                    )}
                    {previewAllSynergies.map((syn) => {
                      const partnerId = syn.heroes[0] === activePreviewHero.id ? syn.heroes[1] : syn.heroes[0];
                      const partner = HERO_BY_ID[partnerId];
                      const isReady = deployedHeroIds.includes(partnerId);
                      return (
                        <div
                          key={syn.id}
                          className={`flex items-start gap-1.5 ${isReady ? 'text-amber-300 font-semibold' : 'text-slate-400'}`}
                        >
                          <Swords className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>
                            {syn.name} ({partner.name}
                            {isReady ? ' · Deployed' : ''}): {syn.shortEffect}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                data-testid="armory-deploy-preview-btn"
                disabled={supplyCapped}
                onClick={() => handleSelectArmoryHero(activePreviewHero.id)}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-45 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                <span>
                  {supplyCapped
                    ? `Supply Cap Reached (${hud.towersCount}/${hud.maxTowers})`
                    : `Select ${getShortHeroName(activePreviewHero)} · ${activePreviewHero.cost}g`}
                </span>
              </button>
            </aside>
          </div>
        </div>
      )}

      {/* Compact 127-Hero Roster Filter & Search Bar + Dota 2 Hero Cards */}
      <div className="rounded-xl border border-slate-700/80 bg-[#0b1019]/96 p-1.5 shadow-2xl">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-800/85 pb-1">
          <div className="flex items-center gap-0.5 overflow-x-auto">
            {(
              [
                { id: 'featured', label: 'Featured (10)' },
                ...(pinnedHeroIds.length > 0
                  ? [{ id: 'pinned' as const, label: `Pinned (${pinnedHeroIds.length})`, color: 'text-amber-300' }]
                  : []),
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
                  className={`rounded-md px-2 py-0.5 font-mono-num text-[10.5px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
            {nextWavePreview && (
              <button
                type="button"
                data-testid="hero-counter-wave-btn"
                onClick={() => {
                  setHeroAttrFilter('all');
                  setHeroSortBy('recommended');
                  const nextTypes = new Set(nextWaveCreepTypes);
                  if (nextTypes.has('wolf')) {
                    setHeroTacticalFilter('true_sight');
                  } else if (nextTypes.has('siege')) {
                    setHeroTacticalFilter('pierce');
                  } else if (nextTypes.has('melee') || nextTypes.has('acolyte')) {
                    setHeroTacticalFilter('aoe');
                  } else {
                    setHeroTacticalFilter('all');
                  }
                }}
                title={`Find heroes that counter Wave ${nextWavePreview.wave} (${nextWavePreview.featuredName})`}
                className="inline-flex items-center gap-1 rounded-md border border-sky-400/45 bg-sky-500/12 px-1.5 sm:px-2 py-0.5 font-mono-num text-[10px] font-bold text-sky-200 transition-colors hover:bg-sky-500/22 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Crosshair className="h-3 w-3 text-sky-300" aria-hidden="true" />
                <span className="sm:hidden">W{nextWavePreview.wave}</span>
                <span className="hidden sm:inline">Counter W{nextWavePreview.wave}</span>
              </button>
            )}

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
                ref={searchInputRef}
                type="text"
                value={heroSearch}
                onChange={(e) => setHeroSearch(e.target.value)}
                placeholder="Search 127 [/]..."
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

        {/* Non-featured Quick Recents Tray (preserves all 10 Featured Heroes without overwriting Invoker!) */}
        {quickCustomHeroes.length > 0 && (
          <div
            data-testid="recent-armory-picks"
            className="mb-1 flex items-center gap-1.5 overflow-x-auto border-b border-slate-800/75 pb-1 text-[10.5px]"
          >
            <span className="font-mono-num text-[9.5px] font-semibold uppercase tracking-wide text-slate-400 whitespace-nowrap shrink-0">
              Recent Picks
            </span>
            {quickCustomHeroes.map((h) => {
              const active = hud.selectedBuildHero === h.id;
              const affordable = canAfford(hud.gold, h.cost);
              const ins = insightsByHeroId[h.id];
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onSelectBuildHero(active ? null : h.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700/80 bg-slate-900/90 text-slate-200 hover:border-amber-400/50'
                  } ${!affordable || supplyCapped ? 'opacity-55' : ''}`}
                >
                  <span className="font-bold">{getShortHeroName(h)}</span>
                  <span className="font-mono-num text-amber-300">{h.cost}g</span>
                  <span className="font-mono-num text-emerald-300">{ins?.baseDps ?? 0} DPS</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Featured 10 Dota 2 Hero Cards (all 10 preserved intact with live DPS, trait clue & Duo/Counter status) */}
        <div className="flex overflow-x-auto gap-1.5 xl:grid xl:grid-cols-5 xl:overflow-visible">
          {featuredHeroes.map((hero) => {
            const active = hud.selectedBuildHero === hero.id;
            const affordable = canAfford(hud.gold, hero.cost);
            const customPortrait = customPortraits[hero.id];
            const attrMeta = PRIMARY_ATTR_META[hero.primaryAttribute];
            const insight = insightsByHeroId[hero.id];
            const baseDps = insight?.baseDps ?? Math.round(hero.damage * hero.attackRate);
            const primaryTrait = insight ? getPrimaryTagLabel(insight.tags) : null;
            const hasReadySynergy = (insight?.readySynergies.length ?? 0) > 0;
            const hasCounter = (insight?.waveCounterReasons.length ?? 0) > 0;

            return (
              <button
                key={hero.id}
                type="button"
                onClick={() => onSelectBuildHero(active ? null : hero.id)}
                title={
                  supplyCapped
                    ? `${hud.gameMode} Supply Cap reached (${hud.towersCount}/${hud.maxTowers}) — upgrade existing heroes!`
                    : `${hero.name} (${hero.title}) · ${attrMeta.label} · ${hero.attackType.toUpperCase()} (${hero.dotaAttackRange}) — ${hero.abilityHint} · ${baseDps} DPS · DMG ${hero.damage} · SPD ${hero.attackRate}/s · RNG ${hero.range}`
                }
                aria-label={`Select ${hero.name} (${hero.title}, ${attrMeta.label}, ${hero.attackType}, ${hero.role}), costs ${hero.cost} gold, ${baseDps} DPS${hero.hotkey ? `, key ${hero.hotkey}` : ''}`}
                className={`group relative flex h-[54px] sm:h-[56px] xl:h-[50px] w-[150px] sm:w-[158px] lg:w-auto lg:min-w-0 shrink-0 lg:shrink lg:flex-1 xl:flex-initial flex-row items-center justify-start gap-2 rounded-lg border px-2 py-1 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer overflow-hidden ${
                  active
                    ? 'border-amber-400 bg-amber-500/18 ring-1 ring-amber-400/50'
                    : hasReadySynergy
                      ? 'border-amber-400/50 bg-slate-900/95 hover:border-amber-300 hover:bg-slate-800/90'
                      : 'border-slate-700/80 bg-slate-900/90 hover:border-amber-400/45 hover:bg-slate-800/90'
                } ${!affordable || supplyCapped ? 'opacity-55' : ''}`}
              >
                <div
                  className={`relative flex h-10 w-12 sm:h-11 sm:w-13 xl:h-9 xl:w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-[#0d1526] ${
                    active ? 'border-amber-400/80' : attrMeta.borderClass
                  }`}
                >
                  <HeroPortraitThumb
                    heroId={hero.id}
                    portraitSrc={hero.portraitSrc}
                    customPortrait={customPortrait}
                    level={1}
                    alt={hero.name}
                    className="h-full w-full object-cover object-top transition-transform duration-150 group-hover:scale-105"
                    spriteClassName="h-full w-full p-0.5"
                  />
                  {hero.hotkey && (
                    <span className="hidden sm:inline absolute bottom-0 right-0 rounded-tl bg-black/85 px-1 font-mono-num text-[9px] font-bold text-slate-100 leading-tight">
                      {hero.hotkey}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1 leading-tight">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[11.5px] font-bold text-slate-100">
                      {hero.name}
                    </span>
                    {hasReadySynergy && (
                      <span className="font-mono-num text-[9px] font-bold text-amber-300 shrink-0">
                        Duo
                      </span>
                    )}
                    {!hasReadySynergy && hasCounter && (
                      <span className="hidden 2xl:inline font-mono-num text-[9px] font-bold text-sky-300 shrink-0">
                        Counter
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 truncate text-[9.5px] text-slate-400 mt-0.5">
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
                    {primaryTrait && (
                      <span className="hidden xl:inline truncate text-slate-300">
                        · {primaryTrait}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-1 font-mono-num whitespace-nowrap">
                    <span
                      className={`text-[10.5px] xl:text-[11px] font-bold ${
                        affordable ? 'text-amber-300' : 'text-rose-300/80'
                      }`}
                    >
                      {hero.cost}g
                    </span>
                    <span className="hidden sm:inline text-[9.5px] font-semibold text-emerald-300">
                      {baseDps} DPS
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
