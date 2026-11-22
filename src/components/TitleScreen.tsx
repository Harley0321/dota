import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Hammer,
  Heart,
  Map as MapIcon,
  Play,
  Settings,
  Sparkles,
  Star,
  Swords,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  CHALLENGE_MUTATORS,
  GAME_MODE_BY_ID,
  GAME_MODE_LIST,
  STAGE_BY_ID,
  STAGE_LIST,
  STAGES_BY_TIER,
} from '../game/data';
import { computeMutatorShardBonus } from '../game/rules';
import { CUSTOM_STAGE_LIST, getAllAvailableStages } from '../game/stages';
import type {
  ChallengeMutatorId,
  GameModeId,
  SavedRunSummary,
  StageDef,
  StageDifficultyTier,
  StageId,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';
import { StageMiniMap } from './StageMiniMap';

interface TitleScreenProps {
  bestScore: number;
  stageId: StageId;
  gameMode: GameModeId;
  completedStages: Partial<Record<StageId, number>>;
  stageStars: Partial<Record<StageId, number>>;
  clearedModesByStage: Partial<Record<StageId, GameModeId[]>>;
  favoriteStages: StageId[];
  activeMutators: ChallengeMutatorId[];
  savedRunSummary: SavedRunSummary | null;
  customStagesCount: number;
  masteryShards: number;
  unlockedAchievementsCount: number;
  totalAchievementsCount: number;
  onSelectStage: (stageId: StageId) => void;
  onSelectGameMode: (modeId: GameModeId) => void;
  onToggleFavoriteStage: (stageId: StageId) => void;
  onToggleMutator: (mutatorId: ChallengeMutatorId) => void;
  onResumeRun: () => void;
  onDiscardSavedRun: () => void;
  onStart: () => void;
  onOpenMastery: () => void;
  onOpenWorkshop: () => void;
  onOpenForge: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
}

type StageBrowseTab = StageDifficultyTier | 'Favorites' | 'Custom';

const TIERS: Array<{
  id: StageDifficultyTier;
  label: string;
  rangeLabel: string;
  activeTabClass: string;
}> = [
  {
    id: 'Beginner',
    label: 'Beginner',
    rangeLabel: '1–25',
    activeTabClass: 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200',
  },
  {
    id: 'Intermediate',
    label: 'Intermediate',
    rangeLabel: '26–50',
    activeTabClass: 'border-sky-400/60 bg-sky-500/15 text-sky-200',
  },
  {
    id: 'Advanced',
    label: 'Advanced',
    rangeLabel: '51–75',
    activeTabClass: 'border-amber-400/60 bg-amber-500/15 text-amber-200',
  },
  {
    id: 'Expert',
    label: 'Expert',
    rangeLabel: '76–100',
    activeTabClass: 'border-rose-400/60 bg-rose-500/15 text-rose-200',
  },
];

const DIFFICULTY_ACCENT: Record<StageDifficultyTier, string> = {
  Beginner: 'text-emerald-300',
  Intermediate: 'text-sky-300',
  Advanced: 'text-amber-300',
  Expert: 'text-rose-300',
};

const PAGE_SIZE = 5;

export const TitleScreen: React.FC<TitleScreenProps> = React.memo(({
  bestScore,
  stageId,
  gameMode,
  completedStages,
  stageStars,
  clearedModesByStage,
  favoriteStages,
  activeMutators,
  savedRunSummary,
  customStagesCount,
  masteryShards,
  unlockedAchievementsCount,
  totalAchievementsCount,
  onSelectStage,
  onSelectGameMode,
  onToggleFavoriteStage,
  onToggleMutator,
  onResumeRun,
  onDiscardSavedRun,
  onStart,
  onOpenMastery,
  onOpenWorkshop,
  onOpenForge,
  onOpenAchievements,
  onOpenSettings,
}) => {
  const activeStage = STAGE_BY_ID[stageId] ?? STAGE_LIST[0];
  const activeMode = GAME_MODE_BY_ID[gameMode] ?? GAME_MODE_LIST[0];
  const [browseTab, setBrowseTab] = useState<StageBrowseTab>(
    activeStage.isCustom ? 'Custom' : activeStage.difficultyLabel,
  );
  const [extraPage, setExtraPage] = useState(0);

  useEffect(() => {
    if (activeStage.isCustom) {
      setBrowseTab('Custom');
    } else if (browseTab !== 'Favorites' && browseTab !== 'Custom') {
      setBrowseTab(activeStage.difficultyLabel);
    }
  }, [activeStage.id, activeStage.isCustom, activeStage.difficultyLabel, browseTab]);

  const allAvailableStages = useMemo(() => {
    void customStagesCount;
    return getAllAvailableStages();
  }, [customStagesCount]);

  const tabStages: StageDef[] = useMemo(() => {
    if (browseTab === 'Favorites') {
      const favSet = new Set(favoriteStages);
      return allAvailableStages.filter((s) => favSet.has(s.id));
    }
    if (browseTab === 'Custom') {
      return [...CUSTOM_STAGE_LIST];
    }
    return STAGES_BY_TIER[browseTab];
  }, [browseTab, favoriteStages, allAvailableStages]);

  const isSpecialTab = browseTab === 'Favorites' || browseTab === 'Custom';
  const pageCount = Math.max(1, Math.ceil(tabStages.length / PAGE_SIZE));
  const idxInTab = Math.max(
    0,
    tabStages.findIndex((s) => s.id === activeStage.id),
  );
  const currentPage = isSpecialTab
    ? Math.min(extraPage, pageCount - 1)
    : Math.floor(idxInTab / PAGE_SIZE);
  const visibleStages = useMemo(
    () => tabStages.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE),
    [tabStages, currentPage],
  );

  const totalCleared = useMemo(() => Object.keys(completedStages).length, [completedStages]);
  const mutatorBonus = useMemo(() => computeMutatorShardBonus(activeMutators), [activeMutators]);
  const savedRunStage = savedRunSummary ? STAGE_BY_ID[savedRunSummary.stageId] : null;

  return (
    <div
      className="fixed inset-0 z-30 flex h-[100dvh] w-full flex-col justify-between overflow-hidden bg-[#080b11] text-[#eef1f6]"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
      role="region"
      aria-label="Dota Defense TD Title Screen"
    >
      {/* Illustrated Key-Art Backdrop */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <img
          src="/src/assets/images/title_bg_1795323665904.jpg"
          alt="Ancient stone citadel defense lane at twilight"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(8,11,17,0.95) 0%, rgba(8,11,17,0.86) 52%, rgba(8,11,17,0.42) 80%, rgba(8,11,17,0.6) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,11,17,0.35) 0%, transparent 30%, rgba(8,11,17,0.94) 100%)',
          }}
        />
      </div>

      {/* Scrollable Main Left-Focal Lockup + 100-Stage Campaign Browser */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-2.5 sm:px-8 sm:py-4 lg:px-14 [@media(max-height:520px)]:py-2">
        <div className="mx-auto flex min-h-full w-full max-w-4xl lg:mx-0 flex-col justify-center">
          {/* Compact Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <svg
                viewBox="0 0 48 48"
                className="h-7 w-7 sm:h-9 sm:w-9 shrink-0"
                aria-hidden="true"
              >
                <polygon
                  points="24,3 44,14 44,34 24,45 4,34 4,14"
                  fill="#111827"
                  stroke="#d4af37"
                  strokeWidth="2"
                />
                <polygon
                  points="24,9 36,24 24,39 12,24"
                  fill="#10b981"
                  fillOpacity="0.24"
                  stroke="#34d399"
                  strokeWidth="1.5"
                />
                <path
                  d="M16 17 L32 31 M30 16 L18 32"
                  stroke="#f59e0b"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
              <div className="min-w-0">
                <div className="text-[10px] sm:text-xs font-medium tracking-widest text-amber-300/90 uppercase leading-none">
                  Radiant Citadel Defense
                </div>
                <h1 className="font-display text-xl font-bold tracking-tight text-slate-50 sm:text-4xl lg:text-5xl text-balance hud-text-stroke leading-tight">
                  Dota Defense TD
                </h1>
              </div>
            </div>

            {bestScore > 0 && (
              <div className="flex items-center gap-1.5 rounded-md border border-slate-700/70 bg-[#0d131f]/85 px-2 py-1 text-[11px] sm:text-xs text-slate-300 shrink-0">
                <span className="hidden sm:inline">Best</span>
                <span className="font-mono-num font-semibold text-amber-300">
                  {bestScore.toLocaleString()}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-emerald-300">
                  {totalCleared}/{STAGE_LIST.length}
                </span>
              </div>
            )}
          </div>

          <p className="mt-1 max-w-2xl text-[11px] sm:text-sm leading-snug sm:leading-relaxed text-slate-300 [@media(max-height:520px)]:hidden">
            Summon 10 Dota 2 heroes, unlock branching talents &amp; ultimates, craft Mythic items,
            and defend across {allAvailableStages.length} battlefields.
          </p>

          {/* Resume Saved Match Banner */}
          {savedRunSummary && savedRunStage && (
            <div
              data-testid="resume-run-banner"
              className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-400/50 bg-[#0d1d1a]/95 px-3 py-2 shadow-lg"
            >
              <div className="text-xs">
                <div className="font-bold text-emerald-200">
                  Saved Battle Available · {savedRunStage.name}
                </div>
                <div className="mt-0.5 font-mono-num text-[11px] text-slate-300">
                  Wave {savedRunSummary.wave}/{savedRunSummary.totalWaves} · Ancient{' '}
                  {savedRunSummary.ancientHp} HP · {savedRunSummary.gold}g ·{' '}
                  {GAME_MODE_BY_ID[savedRunSummary.gameMode].shortName}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="resume-saved-run-btn"
                  onClick={onResumeRun}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Resume Battle</span>
                </button>
                <button
                  type="button"
                  onClick={onDiscardSavedRun}
                  aria-label="Discard saved run"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Discard</span>
                </button>
              </div>
            </div>
          )}

          {/* 6 Top-TD Game Modes Selector */}
          <div className="mt-2 sm:mt-3">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:text-xs">
              <span className="font-semibold tracking-wider text-slate-300 uppercase">
                Battle Mode
              </span>
              <span className="text-[10px] sm:text-[11px] text-slate-400 truncate max-w-full">
                <span className="font-semibold text-amber-300">{activeMode.name}</span>
                {' · '}
                {activeMode.rulesHint}
              </span>
            </div>

            <div
              className="grid grid-cols-3 sm:grid-cols-6 gap-1.5"
              role="radiogroup"
              aria-label="Select battle game mode"
            >
              {GAME_MODE_LIST.map((mode) => {
                const selected = mode.id === gameMode;
                const modeClearedOnStage =
                  clearedModesByStage[activeStage.id]?.includes(mode.id) ?? false;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`mode-btn-${mode.id}`}
                    onClick={() => onSelectGameMode(mode.id)}
                    title={`${mode.name} (${mode.inspiredBy}): ${mode.summary}`}
                    className={`relative flex flex-col items-start justify-between rounded-lg border px-2 py-1 sm:px-2.5 sm:py-1.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-amber-400 bg-[#151e2e]/95 ring-1 ring-amber-400/60 shadow-md'
                        : 'border-slate-700/80 bg-[#0d131f]/88 hover:border-slate-500 hover:bg-[#131b2b]'
                    }`}
                  >
                    <span
                      className="pointer-events-none absolute inset-x-0 top-0 h-0.5 rounded-t-lg"
                      style={{ backgroundColor: mode.badgeColor }}
                      aria-hidden="true"
                    />
                    <div className="flex w-full items-center justify-between gap-1">
                      <span
                        className={`truncate text-[11px] sm:text-xs font-bold ${
                          selected ? 'text-amber-200' : 'text-slate-100'
                        }`}
                      >
                        {mode.shortName}
                      </span>
                      {modeClearedOnStage && (
                        <CheckCircle2
                          className="h-3 w-3 shrink-0 text-emerald-400"
                          aria-label="Mode cleared on active stage"
                        />
                      )}
                    </div>
                    <span className="mt-0.5 truncate w-full text-[9px] sm:text-[10px] text-slate-400">
                      {mode.inspiredBy}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stackable Challenge Mutators & Mazing Strip */}
          <div className="mt-2 sm:mt-2.5">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold tracking-wider text-slate-300 uppercase">
                <Flame className="h-3.5 w-3.5 text-orange-400" aria-hidden="true" />
                Challenge Mutators &amp; Mazing
              </span>
              <span className="font-mono-num text-[10px] sm:text-[11px] font-semibold text-amber-300">
                {mutatorBonus > 0
                  ? `+${mutatorBonus} Bonus Shard${mutatorBonus > 1 ? 's' : ''}`
                  : activeMutators.includes('open_mazing')
                    ? 'Open Mazing Labyrinth Enabled'
                    : 'Optional risk-reward modifiers'}
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {CHALLENGE_MUTATORS.map((mut) => {
                const enabled = activeMutators.includes(mut.id);
                return (
                  <button
                    key={mut.id}
                    type="button"
                    aria-pressed={enabled}
                    data-testid={`mutator-btn-${mut.id}`}
                    onClick={() => onToggleMutator(mut.id)}
                    title={mut.summary}
                    className={`relative rounded-md border px-2 py-1 sm:py-1.5 text-left transition-colors cursor-pointer ${
                      enabled
                        ? 'border-amber-400 bg-[#1a1828]/95 ring-1 ring-amber-400/50'
                        : 'border-slate-700/80 bg-[#0d131f]/88 hover:border-slate-500'
                    }`}
                  >
                    <span
                      className="pointer-events-none absolute inset-x-0 top-0 h-0.5 rounded-t-md"
                      style={{ backgroundColor: mut.accentColor }}
                      aria-hidden="true"
                    />
                    <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-bold">
                      <span className={`truncate ${enabled ? 'text-amber-200' : 'text-slate-200'}`}>
                        {mut.shortName}
                      </span>
                      {mut.shardBonus > 0 && (
                        <span className="font-mono-num text-[9px] sm:text-[10px] text-amber-300 shrink-0">
                          +{mut.shardBonus}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 100-Stage Campaign Browser + Favorites + Custom */}
          <div className="mt-2 sm:mt-3">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold tracking-wider text-slate-300 uppercase">
                <MapIcon className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                Stage Map ({activeStage.isCustom ? 'Custom' : `${activeStage.stageNumber}/${STAGE_LIST.length}`})
              </span>
              <span className="text-[10px] sm:text-[11px] text-slate-400 truncate max-w-full">
                {activeStage.name} · <span className="text-amber-300">{activeStage.inspiredBy}</span>
              </span>
            </div>

            <div
              className="grid grid-cols-3 sm:grid-cols-6 gap-1.5"
              role="tablist"
              aria-label="Stage difficulty tiers and collections"
            >
              {TIERS.map((tier) => {
                const isActive = browseTab === tier.id;
                const stagesInTier = STAGES_BY_TIER[tier.id];
                let clearedInTier = 0;
                for (let i = 0; i < stagesInTier.length; i++) {
                  if (completedStages[stagesInTier[i].id] !== undefined) clearedInTier += 1;
                }

                return (
                  <button
                    key={tier.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setBrowseTab(tier.id);
                      if (
                        (activeStage.isCustom || activeStage.difficultyLabel !== tier.id) &&
                        stagesInTier.length > 0
                      ) {
                        onSelectStage(stagesInTier[0].id);
                      }
                    }}
                    className={`flex items-center justify-between gap-1 rounded-lg border px-1.5 sm:px-2.5 py-1 sm:py-1.5 text-left text-[10px] sm:text-xs transition-colors cursor-pointer ${
                      isActive
                        ? tier.activeTabClass
                        : 'border-slate-700/80 bg-[#0d131f]/88 text-slate-300 hover:border-slate-500 hover:bg-[#131b2b]'
                    }`}
                  >
                    <span className="font-bold truncate">{tier.label}</span>
                    <span className="font-mono-num text-[9px] sm:text-[10px] opacity-85 whitespace-nowrap">
                      {clearedInTier > 0 ? `${clearedInTier}/25` : tier.rangeLabel}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                role="tab"
                data-testid="stage-tab-favorites"
                aria-selected={browseTab === 'Favorites'}
                onClick={() => {
                  setBrowseTab('Favorites');
                  setExtraPage(0);
                }}
                className={`flex items-center justify-between gap-1 rounded-lg border px-1.5 sm:px-2.5 py-1 sm:py-1.5 text-left text-[10px] sm:text-xs transition-colors cursor-pointer ${
                  browseTab === 'Favorites'
                    ? 'border-pink-400/60 bg-pink-500/15 text-pink-200'
                    : 'border-slate-700/80 bg-[#0d131f]/88 text-slate-300 hover:border-slate-500'
                }`}
              >
                <span className="font-bold inline-flex items-center gap-1">
                  <Heart className="h-3 w-3 text-pink-400" aria-hidden="true" />
                  <span>Favs</span>
                </span>
                <span className="font-mono-num text-[10px] opacity-85">
                  {favoriteStages.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                data-testid="stage-tab-custom"
                aria-selected={browseTab === 'Custom'}
                onClick={() => {
                  setBrowseTab('Custom');
                  setExtraPage(0);
                }}
                className={`flex items-center justify-between gap-1 rounded-lg border px-1.5 sm:px-2.5 py-1 sm:py-1.5 text-left text-[10px] sm:text-xs transition-colors cursor-pointer ${
                  browseTab === 'Custom'
                    ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-700/80 bg-[#0d131f]/88 text-slate-300 hover:border-slate-500'
                }`}
              >
                <span className="font-bold inline-flex items-center gap-1">
                  <Hammer className="h-3 w-3 text-cyan-300" aria-hidden="true" />
                  <span>Custom</span>
                </span>
                <span className="font-mono-num text-[10px] opacity-85">
                  {CUSTOM_STAGE_LIST.length}
                </span>
              </button>
            </div>

            {/* 5-Stage Range Pages within Active Tier */}
            {tabStages.length > 0 && (
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <div
                  className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 sm:flex-wrap"
                  role="navigation"
                  aria-label={`${browseTab} stage pages`}
                >
                  {Array.from({ length: pageCount }, (_, pIdx) => {
                    const first = tabStages[pIdx * PAGE_SIZE];
                    const last = tabStages[Math.min(tabStages.length - 1, (pIdx + 1) * PAGE_SIZE - 1)];
                    const isCurrentPage = pIdx === currentPage;
                    return (
                      <button
                        key={pIdx}
                        type="button"
                        aria-current={isCurrentPage ? 'page' : undefined}
                        onClick={() => {
                          if (isSpecialTab) {
                            setExtraPage(pIdx);
                          } else if (!isCurrentPage && first) {
                            onSelectStage(first.id);
                          }
                        }}
                        className={`rounded-md border px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono-num text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          isCurrentPage
                            ? 'border-amber-400/75 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700/80 bg-[#0d131f]/80 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                        }`}
                      >
                        {isSpecialTab
                          ? `Page ${pIdx + 1}`
                          : `Stages ${first.stageNumber}–${last.stageNumber}`}
                      </button>
                    );
                  })}
                </div>
                <span className="hidden sm:inline text-[11px] text-slate-400 font-mono-num shrink-0">
                  {browseTab} · {tabStages.length} Map{tabStages.length > 1 ? 's' : ''}
                </span>
              </div>
            )}

            {/* Visible Stage Cards with Sibling Favorite Star Button */}
            {visibleStages.length === 0 ? (
              <div className="mt-1.5 rounded-lg border border-slate-800 bg-[#0d131f]/90 p-3 text-center text-xs text-slate-400">
                {browseTab === 'Favorites'
                  ? 'No favorite stages pinned yet — click the star icon on any map card to pin it!'
                  : 'No custom maps created yet — open Map Workshop below to design your own battlefield!'}
              </div>
            ) : (
              <div
                className="mt-1.5 flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-5 sm:overflow-visible sm:pb-0"
                role="radiogroup"
                aria-label="Select battle stage map"
              >
                {visibleStages.map((stage) => {
                  const selected = stage.id === activeStage.id;
                  const clearedScore = completedStages[stage.id];
                  const stars = stageStars[stage.id] ?? 0;
                  const isFav = favoriteStages.includes(stage.id);
                  const diffClass = DIFFICULTY_ACCENT[stage.difficultyLabel] ?? 'text-slate-300';

                  return (
                    <div
                      key={stage.id}
                      className={`relative flex w-[136px] shrink-0 sm:w-auto sm:shrink flex-col rounded-lg border p-1.5 sm:p-2 transition-colors ${
                        selected
                          ? 'border-amber-400 bg-[#151e2e]/95 ring-1 ring-amber-400/60 shadow-lg'
                          : 'border-slate-700/80 bg-[#0d131f]/88 hover:border-slate-500 hover:bg-[#131b2b]/95'
                      }`}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={`Select ${stage.isCustom ? stage.name : `Stage ${stage.stageNumber}: ${stage.name}`}, ${stage.difficultyLabel}`}
                        onClick={() => onSelectStage(stage.id)}
                        className="flex flex-1 flex-col text-left cursor-pointer"
                      >
                        <div className="w-full overflow-hidden rounded">
                          <StageMiniMap stage={stage} className="w-full h-auto" />
                        </div>

                        <div className="mt-1 flex items-center justify-between gap-1 text-[10px] font-semibold">
                          <span className="inline-flex items-center gap-1 font-mono-num text-slate-400">
                            <span>{stage.isCustom ? 'CUSTOM' : `STAGE ${stage.stageNumber}`}</span>
                            {stars > 0 ? (
                              <span
                                className="inline-flex items-center gap-0.5 text-amber-300"
                                aria-label={`${stars} of 3 stars`}
                              >
                                {[1, 2, 3].map((sIdx) => (
                                  <Star
                                    key={sIdx}
                                    className={`h-2.5 w-2.5 ${
                                      sIdx <= stars
                                        ? 'fill-amber-400 text-amber-300'
                                        : 'text-slate-700'
                                    }`}
                                    aria-hidden="true"
                                  />
                                ))}
                              </span>
                            ) : (
                              clearedScore !== undefined && (
                                <CheckCircle2
                                  className="h-3 w-3 text-emerald-400"
                                  aria-label="Cleared"
                                />
                              )
                            )}
                          </span>
                          <span className={diffClass}>{stage.difficultyLabel}</span>
                        </div>

                        <div
                          className={`mt-0.5 pr-5 truncate text-xs font-bold ${
                            selected ? 'text-amber-200' : 'text-slate-100'
                          }`}
                        >
                          {stage.name}
                        </div>

                        <div className="mt-0.5 truncate text-[10px] text-slate-400">
                          {stage.inspiredBy}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleFavoriteStage(stage.id)}
                        aria-pressed={isFav}
                        aria-label={`${isFav ? 'Remove from' : 'Pin to'} favorites: ${stage.name}`}
                        title={isFav ? 'Unpin favorite map' : 'Pin favorite map'}
                        className="absolute top-2 right-2 rounded bg-black/75 p-1 text-slate-300 hover:text-pink-400 cursor-pointer"
                      >
                        <Heart
                          className={`h-3 w-3 ${isFav ? 'fill-pink-500 text-pink-400' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <p className="mt-1 text-[11px] text-slate-400 truncate [@media(max-height:520px)]:hidden">
              {activeStage.description}
            </p>
          </div>
        </div>
      </div>

      {/* Pinned Bottom Action Bar & Safe Margin Control Hint (always visible above fold on mobile & tablet) */}
      <div
        className="relative z-10 shrink-0 border-t border-slate-800/75 bg-[#080b11]/92 px-3 pt-2 sm:px-8 lg:px-14 [@media(max-height:520px)]:pt-1.5"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="mx-auto flex w-full max-w-4xl lg:mx-0 flex-wrap items-center gap-1.5 [@media(max-height:520px)]:flex-nowrap [@media(max-height:520px)]:overflow-x-auto">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 sm:px-3.5 py-2 [@media(max-height:520px)]:py-1.5 text-xs sm:text-sm font-bold text-slate-950 shadow-lg transition-transform duration-150 hover:bg-amber-400 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Swords className="h-4 w-4" aria-hidden="true" />
            <span>
              Start {activeMode.shortName} · {activeStage.isCustom ? activeStage.name.slice(0, 14) : `S${activeStage.stageNumber}`}
            </span>
          </button>

          <button
            type="button"
            data-testid="title-mastery-btn"
            onClick={onOpenMastery}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-[#121826]/90 px-2.5 py-2 [@media(max-height:520px)]:py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-300 hover:bg-[#192236] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>Mastery</span>
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-amber-300">
              {masteryShards}
            </span>
          </button>

          <button
            type="button"
            data-testid="title-workshop-btn"
            onClick={onOpenWorkshop}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/50 bg-[#121826]/90 px-2.5 py-2 [@media(max-height:520px)]:py-1.5 text-xs font-semibold text-cyan-200 transition-colors hover:border-cyan-300 hover:bg-[#192236] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Hammer className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            <span>Map Workshop</span>
          </button>

          <button
            type="button"
            onClick={onOpenForge}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600/80 bg-[#121826]/90 px-2.5 py-2 [@media(max-height:520px)]:py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-amber-400/60 hover:bg-[#192236] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>Arcane Forge</span>
          </button>

          <button
            type="button"
            onClick={onOpenAchievements}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600/80 bg-[#121826]/90 px-2.5 py-2 [@media(max-height:520px)]:py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-amber-400/60 hover:bg-[#192236] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span className="hidden sm:inline [@media(max-height:520px)]:hidden lg:inline">Achievements</span>
            <span className="font-mono-num text-[11px] text-slate-400">
              {unlockedAchievementsCount}/{totalAchievementsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open audio and game settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600/80 bg-[#121826]/90 px-2.5 py-2 [@media(max-height:520px)]:py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-amber-400/60 hover:bg-[#192236] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
            <span className="hidden sm:inline">Settings</span>
          </button>

          <PWAInstallButton variant="title" />
        </div>

        <p className="hidden md:block [@media(max-height:520px)]:hidden mx-auto mt-1.5 w-full max-w-4xl lg:mx-0 text-[11px] text-slate-400 truncate">
          Click Pad to Deploy · 1-0 Hero · U Hero Ultimate · T Priority · Q/W/E/F Spell · A Auto-Wave · Space Wave · P Pause
        </p>
      </div>
    </div>
  );
});
