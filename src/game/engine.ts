import { gameAudio } from './audio';
import {
  createInitialCareerProgress,
  evaluateAchievements,
  loadPersistedAchievements,
  savePersistedAchievements,
  type CareerProgress,
  type UnlockedAchievementMap,
} from './achievements';
import {
  AGHANIM_SCEPTER_COST,
  AGHANIM_SHARD_COST,
  BARRICADE_COST,
  CARAVAN_COST,
  CARAVAN_INCOME_PER_STACK,
  CHALLENGE_MUTATOR_BY_ID,
  createDefaultMasteryRanks,
  CREEP_BASE_STATS,
  DEFAULT_STAGE_ID,
  DIFFICULTY_BY_ID,
  GAME_MODE_BY_ID,
  GRID_COLS,
  GRID_ROWS,
  HERO_BY_ID,
  HERO_RELOCATE_COST,
  HERO_SYNERGIES,
  HERO_TALENT_TREES,
  HERO_ULTIMATES,
  INITIAL_ANCIENT_HP,
  INITIAL_GOLD,
  INITIAL_MASTERY_SHARDS,
  INTER_WAVE_COUNTDOWN_SECONDS,
  ITEM_BY_ID,
  ITEM_RECIPES,
  MASTERY_NODE_BY_ID,
  MAX_CARAVAN_STACKS,
  MERCENARY_SEND_COOLDOWN,
  MOON_SHARD_COST,
  PARAGON_COST,
  PERK_BY_ID,
  RUNE_META,
  SPELL_BY_ID,
  STAGE_BY_ID,
  TACTICAL_BLINK_RADIUS,
  TALENT_RESPEC_COST,
  TOTAL_WAVES,
  TREE_CHOP_COST,
  VANGUARD_COOLDOWN,
  VANGUARD_COST,
} from './data';
import { CUSTOM_STAGE_LIST } from './stages';
import {
  applyHeroXpGain,
  calculateDamageAfterArmor,
  calculateInterestGold,
  calculateTowerStats,
  canAfford,
  canAscendToParagon,
  canPlaceMazeBlocker,
  checkOutcome,
  computeAttributeResonanceCounts,
  computeEarnedStars,
  computeHeroForeswingFraction,
  computeHeroSynergies,
  computeHeroTurnRate,
  computeMasteryBonuses,
  computeMazeLanes,
  computeMutatorShardBonus,
  computeSupportAuras,
  createCreepInstance,
  createInitialGoldByWave,
  createWavePlan,
  findBestBatchUpgradeTarget,
  getAvailableItemRecipes,
  getEffectiveStageLanes,
  getHeroShardEffect,
  getItemSellValue,
  getNeutralCampSpots,
  getParagonSacrificeIds,
  getProRatedUpgradeCost,
  getSellValue,
  getTowerScalingStacks,
  getUpgradeCost,
  isNightWave,
  isTileBuildable,
  pickPerkDraftChoices,
  recordWaveGold,
  scaleWaveClearBonus,
  selectTowerTarget,
  stepTowerLocomotion,
  turnAngleTowards,
  type MasteryBonuses,
  type TowerStatsContext,
  type TowerSupportAuraSummary,
} from './rules';
import type {
  ActiveSynergyLink,
  AudioSettings,
  ChallengeMutatorId,
  ComputedTowerStats,
  Creep,
  CreepType,
  DifficultyLevel,
  FloatingText,
  GameModeDef,
  GameModeId,
  GamePhase,
  GridCoord,
  HeroDef,
  HeroId,
  HeroLevelUpNotice,
  HeroPrimaryAttribute,
  HeroSynergyDef,
  HudMvpHero,
  HudSnapshot,
  InspectedCreepSnapshot,
  ItemId,
  MapRune,
  MasteryId,
  MasteryRanks,
  MeleeSlash,
  MercenarySendId,
  MusicTrackId,
  MythicItemId,
  NeutralCampSpot,
  Particle,
  PerkId,
  Projectile,
  RadiantGuardian,
  RoshanDrop,
  RoshanDropType,
  RuneType,
  SavedRunSummary,
  ShockwaveRing,
  SpeedMultiplier,
  SpellId,
  StageDef,
  StageId,
  TacticalPing,
  TacticalPingKind,
  TalentBranchChoice,
  TargetPriority,
  TileKind,
  Tower,
  TowerAnalyticsEntry,
  UpgradeRangePreview,
  VisualArc,
  WaveGoldEntry,
  WaveSpawnEntry,
} from './types';

interface StrikeCombatMeta {
  isCrit: boolean;
  splashRadius: number;
  slowPct: number;
  slowDuration: number;
  stunDuration: number;
  armorPierce: number;
  armorShred: number;
  chainTargets: number;
  chainDamage: number;
  trueSight?: boolean;
  shieldMultiplier?: number;
  poisonDps?: number;
  color: string;
}

export const TACTICAL_PING_DURATION_SECONDS = 3.0;
const MAX_TACTICAL_PINGS = 6;
const PARTICLE_POOL_SIZE = 256;
const MAX_FLOATING_TEXTS = 84;
const BEST_SCORE_KEY = 'dota_defense_td_best_score';
const AUDIO_SETTINGS_KEY = 'dota_defense_td_audio_settings';
const DIFFICULTY_KEY = 'dota_defense_td_difficulty';
const DAMAGE_NUMBERS_KEY = 'dota_defense_td_damage_numbers';
const STAGE_KEY = 'dota_defense_td_stage';
const COMPLETED_STAGES_KEY = 'dota_defense_td_completed_stages';
const GAME_MODE_KEY = 'dota_defense_td_mode';
const AUTO_WAVE_KEY = 'dota_defense_td_autowave';
const MASTERY_KEY = 'dota_defense_td_mastery';
const STAGE_STARS_KEY = 'dota_defense_td_stage_stars';
const CLEARED_MODES_KEY = 'dota_defense_td_cleared_modes';
const FAVORITE_STAGES_KEY = 'dota_defense_td_favorite_stages';
const SAVED_RUN_KEY = 'dota_defense_td_saved_run';
const REDUCED_MOTION_KEY = 'dota_defense_td_reduced_motion';
const COLORBLIND_KEY = 'dota_defense_td_colorblind';
const MUTATORS_KEY = 'dota_defense_td_mutators';
const VALID_DIFFICULTIES = new Set<DifficultyLevel>(['easy', 'normal', 'hard']);
const VALID_MUTATORS = new Set<ChallengeMutatorId>([
  'half_gold',
  'double_boss_hp',
  'eternal_night',
  'swift_dire',
  'fragile_ancient',
  'open_mazing',
]);
const VALID_MODES = new Set<GameModeId>([
  'standard',
  'reverse',
  'apopalypse',
  'chimps',
  'iron',
  'boss_rush',
]);
const VALID_TRACKS = new Set<MusicTrackId>([
  'auto',
  'radiant_vigil',
  'dire_approach',
  'roshan_sanctum',
]);

function createDefaultAudioSettings(): AudioSettings {
  return {
    musicEnabled: true,
    musicVolume: 0.65,
    musicTrack: 'auto',
    sfxEnabled: true,
  };
}

function loadAudioSettings(): AudioSettings {
  const defaults = createDefaultAudioSettings();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(AUDIO_SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      musicEnabled:
        typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : defaults.musicEnabled,
      musicVolume:
        typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
          ? Math.min(1, Math.max(0, parsed.musicVolume))
          : defaults.musicVolume,
      musicTrack:
        typeof parsed.musicTrack === 'string' && VALID_TRACKS.has(parsed.musicTrack as MusicTrackId)
          ? (parsed.musicTrack as MusicTrackId)
          : defaults.musicTrack,
      sfxEnabled:
        typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : defaults.sfxEnabled,
    };
  } catch {
    return defaults;
  }
}

interface PendingSpawn {
  type: WaveSpawnEntry['type'];
  hpScale: number;
  delay: number;
  isEnraged?: boolean;
}

interface PersistedRunPayload {
  summary: SavedRunSummary;
  endlessMode: boolean;
  towers: Tower[];
  choppedTrees: string[];
  mazeBarricades?: GridCoord[];
  mutators?: ChallengeMutatorId[];
  activePerks: PerkId[];
  aegisCharges: number;
  enrageNextWave: boolean;
  caravanCount?: number;
  goldByWave: WaveGoldEntry[];
  score: number;
  kills: number;
  elapsedSeconds: number;
}

export class GameEngine {
  public phase: GamePhase = 'title';
  public gameMode: GameModeId = 'standard';
  public gold = INITIAL_GOLD;
  public ancientHp = INITIAL_ANCIENT_HP;
  public maxAncientHp = INITIAL_ANCIENT_HP;
  public wave = 0;
  public endlessMode = false;
  public waveActive = false;
  public autoWave = false;
  public nextWaveTimer = 0;
  public nextWaveDuration = INTER_WAVE_COUNTDOWN_SECONDS;
  public kills = 0;
  public score = 0;
  public bestScore = 0;
  public speedMultiplier: SpeedMultiplier = 1;
  public difficulty: DifficultyLevel = 'normal';
  public stageId: StageId = DEFAULT_STAGE_ID;
  public completedStages: Partial<Record<StageId, number>> = {};
  public stageStars: Partial<Record<StageId, number>> = {};
  public clearedModesByStage: Partial<Record<StageId, GameModeId[]>> = {};
  public masteryShards = INITIAL_MASTERY_SHARDS;
  public masteryRanks: MasteryRanks = createDefaultMasteryRanks();
  public earnedStars = 0;
  public muted = false;
  public showDamageNumbers = true;
  public audioSettings: AudioSettings = createDefaultAudioSettings();
  public elapsedSeconds = 0;
  public goldByWave: WaveGoldEntry[] = createInitialGoldByWave();
  public careerProgress: CareerProgress = createInitialCareerProgress();
  public unlockedAchievements: UnlockedAchievementMap = {};

  public selectedBuildHero: HeroId | null = 'storm_knight';
  public selectedTowerId: number | null = null;
  public selectedCreepId: number | null = null;
  public targetingSpell: SpellId | null = null;
  public hoveredTile: { col: number; row: number } | null = null;
  public pointerTilePos: { x: number; y: number } | null = null;

  public spellCooldowns: Record<SpellId, number> = {
    laguna: 0,
    frost_nova: 0,
    glyph: 0,
    voodoo_hex: 0,
  };
  public glyphActiveTimer = 0;

  public towers: Tower[] = [];
  public creeps: Creep[] = [];
  public projectiles: Projectile[] = [];
  public visualArcs: VisualArc[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public meleeSlashes: MeleeSlash[] = [];
  public floatingTexts: FloatingText[] = [];
  public particles: Particle[] = [];
  public tacticalPings: TacticalPing[] = [];

  public activePerks: PerkId[] = [];
  public pendingPerkChoices: PerkId[] | null = null;
  public mapRunes: MapRune[] = [];
  public roshanDrops: RoshanDrop[] = [];
  public guardians: RadiantGuardian[] = [];
  public neutralCamps: NeutralCampSpot[] = [];
  public choppedTrees = new Set<string>();
  public aegisCharges = 0;
  public enrageNextWave = false;
  public sandboxMode = false;
  public previewingWaveRoute = false;
  public relocatingTowerId: number | null = null;
  public tacticalBlinkTowerId: number | null = null;
  public upgradeRangePreview: UpgradeRangePreview | null = null;
  public choppingTreeMode = false;
  public summoningVanguardMode = false;
  public transferringItemSlot: { towerId: number; slotIdx: number } | null = null;
  public vanguardCooldown = 0;
  public runeSpawnTimer = 14;
  public activeRuneBuffs = { doubleDamage: 0, haste: 0, arcane: 0 };
  public favoriteStages: StageId[] = [];
  public reducedMotion = false;
  public colorblindMode = false;
  public savedRunSummary: SavedRunSummary | null = null;
  public mazeBarricades: GridCoord[] = [];
  public placingBarricadeMode = false;
  public activeMutators: ChallengeMutatorId[] = [];
  public caravanCount = 0;
  public mercenarySendCooldown = 0;

  public hitstopTimer = 0;
  public trauma = 0;
  public statusMessage: string | null = null;
  private statusMessageTimer = 0;
  public recentLevelUp: HeroLevelUpNotice | null = null;
  public livingCreepCount = 0;
  public bossHpDigest = 0;
  public bossArmorShred = 0;
  public totalEarnedGold = 0;

  public activeSynergyLinks: ActiveSynergyLink[] = [];
  public attributeResonanceCounts: Record<HeroPrimaryAttribute, number> = {
    strength: 0,
    agility: 0,
    intelligence: 0,
    universal: 0,
  };

  private activeStage: StageDef = STAGE_BY_ID[DEFAULT_STAGE_ID];
  private effectiveGridCache: TileKind[][] | null = null;
  private effectiveLanesCache: GridCoord[][] | null = null;
  private masteryBonusesCache: MasteryBonuses | null = null;
  private towerSynergies = new Map<number, HeroSynergyDef[]>();
  private towerSupportAuras = new Map<number, TowerSupportAuraSummary>();
  private blockedCreepIds = new Set<number>();
  private roshanDropToggle = false;
  private pendingSpawns: PendingSpawn[] = [];
  private pendingSpawnCursor = 0;
  private spawnTimer = 0;
  private apopalypseGapTimer = 0;
  private spawnLaneCursor = 0;
  private nextEntityId = 1;
  private particleCursor = 0;
  private creepById = new Map<number, Creep>();
  private towerById = new Map<number, Tower>();
  private towerByCoord = new Map<string, Tower>();
  private livingCreepsBuffer: Creep[] = [];
  private chainHitIds = new Set<number>();
  private sharedStatsContext: TowerStatsContext = {};

  constructor() {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        color: '#ffffff',
        life: 0,
        maxLife: 1,
      });
    }

    if (typeof window !== 'undefined') {
      const saved = Number(window.localStorage.getItem(BEST_SCORE_KEY) ?? '0');
      if (Number.isFinite(saved) && saved > 0) {
        this.bestScore = saved;
      }
      const persisted = loadPersistedAchievements();
      this.careerProgress = persisted.progress;
      this.unlockedAchievements = persisted.unlocked;
      this.audioSettings = loadAudioSettings();
      gameAudio.setSfxEnabled(this.audioSettings.sfxEnabled);
      const savedDiff = window.localStorage.getItem(DIFFICULTY_KEY) as DifficultyLevel | null;
      if (savedDiff && VALID_DIFFICULTIES.has(savedDiff)) {
        this.difficulty = savedDiff;
      }
      const savedDmgNumbers = window.localStorage.getItem(DAMAGE_NUMBERS_KEY);
      if (savedDmgNumbers === '0' || savedDmgNumbers === 'false') {
        this.showDamageNumbers = false;
      }
      const savedStage = window.localStorage.getItem(STAGE_KEY) as StageId | null;
      if (savedStage && savedStage in STAGE_BY_ID) {
        this.stageId = savedStage;
        this.activeStage = STAGE_BY_ID[savedStage];
      }
      try {
        const rawCompleted = window.localStorage.getItem(COMPLETED_STAGES_KEY);
        if (rawCompleted) {
          const parsed = JSON.parse(rawCompleted) as Partial<Record<StageId, number>>;
          if (parsed && typeof parsed === 'object') {
            for (const [k, v] of Object.entries(parsed)) {
              if (k in STAGE_BY_ID && typeof v === 'number' && Number.isFinite(v)) {
                this.completedStages[k as StageId] = v;
              }
            }
          }
        }
      } catch {
        // ignore storage parse errors
      }
      const savedMode = window.localStorage.getItem(GAME_MODE_KEY) as GameModeId | null;
      if (savedMode && VALID_MODES.has(savedMode)) {
        this.gameMode = savedMode;
      }
      const savedAutoWave = window.localStorage.getItem(AUTO_WAVE_KEY);
      if (savedAutoWave === '1' || savedAutoWave === 'true') {
        this.autoWave = true;
      }
      try {
        const rawMastery = window.localStorage.getItem(MASTERY_KEY);
        if (rawMastery) {
          const parsed = JSON.parse(rawMastery) as {
            shards?: number;
            ranks?: Partial<MasteryRanks>;
          };
          if (parsed && typeof parsed === 'object') {
            if (typeof parsed.shards === 'number' && Number.isFinite(parsed.shards)) {
              this.masteryShards = Math.max(0, Math.floor(parsed.shards));
            }
            if (parsed.ranks && typeof parsed.ranks === 'object') {
              const defaults = createDefaultMasteryRanks();
              for (const key of Object.keys(defaults) as MasteryId[]) {
                const val = parsed.ranks[key];
                const maxRank = MASTERY_NODE_BY_ID[key].maxRank;
                if (typeof val === 'number' && Number.isFinite(val)) {
                  defaults[key] = Math.max(0, Math.min(maxRank, Math.floor(val)));
                }
              }
              this.masteryRanks = defaults;
            }
          }
        }
      } catch {
        // ignore storage parse errors
      }
      try {
        const rawStars = window.localStorage.getItem(STAGE_STARS_KEY);
        if (rawStars) {
          const parsed = JSON.parse(rawStars) as Partial<Record<StageId, number>>;
          if (parsed && typeof parsed === 'object') {
            for (const [k, v] of Object.entries(parsed)) {
              if (k in STAGE_BY_ID && typeof v === 'number' && Number.isFinite(v)) {
                this.stageStars[k as StageId] = Math.max(1, Math.min(3, Math.floor(v)));
              }
            }
          }
        }
      } catch {
        // ignore storage parse errors
      }
      try {
        const rawClearedModes = window.localStorage.getItem(CLEARED_MODES_KEY);
        if (rawClearedModes) {
          const parsed = JSON.parse(rawClearedModes) as Partial<Record<StageId, GameModeId[]>>;
          if (parsed && typeof parsed === 'object') {
            for (const [k, v] of Object.entries(parsed)) {
              if (k in STAGE_BY_ID && Array.isArray(v)) {
                this.clearedModesByStage[k as StageId] = v.filter((m): m is GameModeId =>
                  VALID_MODES.has(m),
                );
              }
            }
          }
        }
      } catch {
        // ignore storage parse errors
      }
      try {
        const rawFavs = window.localStorage.getItem(FAVORITE_STAGES_KEY);
        if (rawFavs) {
          const parsed = JSON.parse(rawFavs) as StageId[];
          if (Array.isArray(parsed)) {
            this.favoriteStages = parsed.filter((id) => typeof id === 'string' && id in STAGE_BY_ID);
          }
        }
      } catch {
        // ignore storage parse errors
      }
      this.reducedMotion = window.localStorage.getItem(REDUCED_MOTION_KEY) === '1';
      this.colorblindMode = window.localStorage.getItem(COLORBLIND_KEY) === '1';
      try {
        const rawMutators = window.localStorage.getItem(MUTATORS_KEY);
        if (rawMutators) {
          const parsed = JSON.parse(rawMutators) as ChallengeMutatorId[];
          if (Array.isArray(parsed)) {
            this.activeMutators = parsed.filter((m) => VALID_MUTATORS.has(m));
          }
        }
      } catch {
        // ignore storage parse errors
      }
      try {
        const rawRun = window.localStorage.getItem(SAVED_RUN_KEY);
        if (rawRun) {
          const parsed = JSON.parse(rawRun) as PersistedRunPayload;
          if (parsed?.summary && parsed.summary.stageId in STAGE_BY_ID) {
            this.savedRunSummary = parsed.summary;
          }
        }
      } catch {
        // ignore storage parse errors
      }
    }
    this.initNeutralCampsForStage();
  }

  private initNeutralCampsForStage() {
    const spots = getNeutralCampSpots(this.activeStage.grid);
    this.neutralCamps = spots.map((spot) => ({
      col: spot.col,
      row: spot.row,
      cooldown: 0,
      active: false,
    }));
  }

  public invalidateBoardCaches() {
    this.effectiveGridCache = null;
    this.effectiveLanesCache = null;
  }

  public getEffectiveGrid(): TileKind[][] {
    if (this.effectiveGridCache) return this.effectiveGridCache;
    const base = this.activeStage.grid;
    if (this.choppedTrees.size === 0) {
      this.effectiveGridCache = base;
      return base;
    }
    const cloned = base.map((row) => [...row]);
    for (const key of this.choppedTrees) {
      const [cStr, rStr] = key.split(',');
      const c = Number(cStr);
      const r = Number(rStr);
      if (cloned[r]?.[c] === 'forest') {
        cloned[r][c] = 'pad';
      }
    }
    this.effectiveGridCache = cloned;
    return cloned;
  }

  public isOpenMazing(): boolean {
    return this.activeMutators.includes('open_mazing');
  }

  public isMazingActive(): boolean {
    return this.isOpenMazing() || this.mazeBarricades.length > 0;
  }

  private getBlockedKeysSet(includeTowers = this.isOpenMazing()): Set<string> {
    const blocked = new Set<string>();
    for (const b of this.mazeBarricades) {
      blocked.add(`${b.col},${b.row}`);
    }
    if (includeTowers) {
      for (const t of this.towers) {
        blocked.add(`${t.col},${t.row}`);
      }
    }
    return blocked;
  }

  public getEffectiveLanes(): GridCoord[][] {
    if (this.effectiveLanesCache) return this.effectiveLanesCache;
    const reverseTrack = this.getMode().reverseTrack;
    const allowPads = this.isOpenMazing();
    const blocked = this.getBlockedKeysSet(allowPads);
    if (blocked.size === 0 && !allowPads) {
      this.effectiveLanesCache = getEffectiveStageLanes(this.activeStage, reverseTrack);
      return this.effectiveLanesCache;
    }
    const mazeLanes = computeMazeLanes(this.activeStage, blocked, reverseTrack, allowPads);
    this.effectiveLanesCache = mazeLanes ?? getEffectiveStageLanes(this.activeStage, reverseTrack);
    return this.effectiveLanesCache;
  }

  public isNightActive(): boolean {
    return this.activeMutators.includes('eternal_night') || isNightWave(this.wave);
  }

  public refreshSynergies() {
    this.towerSynergies = computeHeroSynergies(this.towers);
    this.towerSupportAuras = computeSupportAuras(this.towers);
    this.attributeResonanceCounts = computeAttributeResonanceCounts(this.towers);
    const links: ActiveSynergyLink[] = [];
    for (const t of this.towers) {
      t.activeSynergies = (this.towerSynergies.get(t.id) ?? []).map((s) => s.id);
    }
    for (const syn of HERO_SYNERGIES) {
      const [hA, hB] = syn.heroes;
      const radSq = syn.radius * syn.radius;
      for (let i = 0; i < this.towers.length; i++) {
        const t1 = this.towers[i];
        if (t1.heroId !== hA) continue;
        for (let j = 0; j < this.towers.length; j++) {
          const t2 = this.towers[j];
          if (t2.heroId !== hB) continue;
          const dx = t2.col - t1.col;
          const dy = t2.row - t1.row;
          if (dx * dx + dy * dy <= radSq) {
            links.push({
              aCol: t1.col,
              aRow: t1.row,
              bCol: t2.col,
              bRow: t2.row,
              color: syn.accentColor,
              name: syn.name,
            });
          }
        }
      }
    }
    this.activeSynergyLinks = links;
  }

  public getTowerSupportAura(towerId: number): TowerSupportAuraSummary | undefined {
    return this.towerSupportAuras.get(towerId);
  }

  private rebuildTowerSpatialIndex() {
    this.towerByCoord.clear();
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      this.towerByCoord.set(`${t.col},${t.row}`, t);
    }
  }

  public getTowerAtTile(col: number, row: number): Tower | null {
    return this.towerByCoord.get(`${col},${row}`) ?? null;
  }

  public getTowerSynergies(towerId: number): HeroSynergyDef[] {
    return this.towerSynergies.get(towerId) ?? [];
  }

  private fillTowerStatsContext(tower: Tower, target: TowerStatsContext): TowerStatsContext {
    const hero = HERO_BY_ID[tower.heroId];
    const aura = this.towerSupportAuras.get(tower.id);
    target.talentLv2 = tower.talentLv2;
    target.talentLv3 = tower.talentLv3;
    target.synergies = this.towerSynergies.get(tower.id);
    target.perks = this.activePerks;
    target.doubleDamageActive = this.activeRuneBuffs.doubleDamage > 0;
    target.hasteRuneActive = this.activeRuneBuffs.haste > 0;
    target.arcaneRuneActive = this.activeRuneBuffs.arcane > 0;
    target.isNightTime = this.isNightActive();
    target.godStrengthActive =
      HERO_ULTIMATES[tower.heroId].duration > 0 && tower.ultActiveTimer > 0;
    target.isParagon = Boolean(tower.isParagon);
    target.hasScepter = Boolean(tower.hasScepter);
    target.hasShard = Boolean(tower.hasShard);
    target.hasMoonShard = Boolean(tower.hasMoonShard);
    target.supportAuraDmgPct = aura?.bonusDamagePct ?? 0;
    target.supportAuraSpdPct = aura?.bonusAttackSpeedPct ?? 0;
    target.supportAuraRange = aura?.bonusRange ?? 0;
    target.supportAuraPierce = aura?.bonusArmorPierce ?? 0;
    target.supportAuraUltCdrPct = aura?.ultCdrPct ?? 0;
    target.scalingStacks = getTowerScalingStacks(tower);
    target.attributeResonanceCount = hero
      ? this.attributeResonanceCounts[hero.primaryAttribute]
      : 0;
    return target;
  }

  public buildTowerStatsContext(tower: Tower): TowerStatsContext {
    return this.fillTowerStatsContext(tower, {});
  }

  public getTowerStats(tower: Tower): ComputedTowerStats {
    return calculateTowerStats(
      HERO_BY_ID[tower.heroId],
      tower.level,
      tower.items,
      this.glyphActiveTimer > 0,
      this.getMasteryBonuses(),
      this.fillTowerStatsContext(tower, this.sharedStatsContext),
    );
  }

  private repathActiveCreeps() {
    const lanes = this.getEffectiveLanes();
    for (const c of this.creeps) {
      if (c.dead || c.reachedEnd) continue;
      if (c.routeIdx >= lanes.length) c.routeIdx = 0;
      const lane = lanes[c.routeIdx] ?? lanes[0];
      let bestWpIdx = Math.min(lane.length - 1, Math.max(1, c.waypointIdx));
      let bestDistSq = Infinity;
      for (let k = 1; k < lane.length; k++) {
        const wp = lane[k];
        const dx = wp.col + 0.5 - c.x;
        const dy = wp.row + 0.5 - c.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestWpIdx = k;
        }
      }
      c.waypointIdx = bestWpIdx;
    }
  }

  public getStage(): StageDef {
    return this.activeStage;
  }

  public getMode(): GameModeDef {
    return GAME_MODE_BY_ID[this.gameMode];
  }

  public isMasteryActive(): boolean {
    return this.getMode().allowMastery;
  }

  public getMasteryBonuses(): MasteryBonuses {
    if (!this.masteryBonusesCache) {
      this.masteryBonusesCache = computeMasteryBonuses(
        this.masteryRanks,
        this.isMasteryActive(),
      );
    }
    return this.masteryBonusesCache;
  }

  public getTowerById(id: number | null): Tower | null {
    return id !== null ? (this.towerById.get(id) ?? null) : null;
  }

  public getCreepById(id: number | null): Creep | null {
    return id !== null ? (this.creepById.get(id) ?? null) : null;
  }

  public getPendingSpawnCount(): number {
    return Math.max(0, this.pendingSpawns.length - this.pendingSpawnCursor);
  }

  public setStage(stageId: StageId, restartImmediately?: boolean): StageId {
    if (!(stageId in STAGE_BY_ID)) return this.stageId;
    this.stageId = stageId;
    this.activeStage = STAGE_BY_ID[stageId];
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STAGE_KEY, stageId);
      } catch {
        // ignore storage quota errors
      }
    }
    if (restartImmediately !== undefined) {
      this.resetMatch(restartImmediately);
    }
    return this.stageId;
  }

  public setGameMode(modeId: GameModeId, restartImmediately?: boolean): GameModeId {
    if (!VALID_MODES.has(modeId)) return this.gameMode;
    this.gameMode = modeId;
    this.masteryBonusesCache = null;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(GAME_MODE_KEY, modeId);
      } catch {
        // ignore storage quota errors
      }
    }
    if (restartImmediately !== undefined) {
      this.resetMatch(restartImmediately);
    }
    return this.gameMode;
  }

  public toggleAutoWave(): boolean {
    this.autoWave = !this.autoWave;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(AUTO_WAVE_KEY, this.autoWave ? '1' : '0');
      } catch {
        // ignore storage quota errors
      }
    }
    if (
      this.autoWave &&
      !this.waveActive &&
      this.nextWaveTimer > 1.8 &&
      !this.getMode().continuousWaves
    ) {
      this.nextWaveTimer = 1.8;
      this.nextWaveDuration = 1.8;
    }
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.setStatus(
        this.autoWave
          ? 'Auto-Wave Enabled · Next wave starts automatically [A]'
          : 'Auto-Wave Disabled · Manual wave control',
        2.0,
      );
    }
    return this.autoWave;
  }

  private persistMastery() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        MASTERY_KEY,
        JSON.stringify({
          shards: this.masteryShards,
          ranks: this.masteryRanks,
        }),
      );
    } catch {
      // ignore storage quota errors
    }
  }

  public upgradeMasteryNode(nodeId: MasteryId): boolean {
    const def = MASTERY_NODE_BY_ID[nodeId];
    if (!def) return false;
    const current = this.masteryRanks[nodeId] ?? 0;
    if (current >= def.maxRank) return false;
    if (this.masteryShards < def.costPerRank) {
      this.setStatus(`Need ${def.costPerRank} Mastery Shard for ${def.name}.`);
      return false;
    }
    this.masteryShards -= def.costPerRank;
    this.masteryRanks[nodeId] = current + 1;
    this.masteryBonusesCache = null;
    this.persistMastery();
    gameAudio.playUpgrade();
    this.setStatus(
      `${def.name} upgraded to Rank ${current + 1}/${def.maxRank}!`,
      2.2,
    );
    return true;
  }

  public respecMastery(): number {
    let refunded = 0;
    for (const key of Object.keys(this.masteryRanks) as MasteryId[]) {
      const rank = this.masteryRanks[key] ?? 0;
      const def = MASTERY_NODE_BY_ID[key];
      refunded += rank * def.costPerRank;
      this.masteryRanks[key] = 0;
    }
    if (refunded > 0) {
      this.masteryShards += refunded;
      this.masteryBonusesCache = null;
      this.persistMastery();
      gameAudio.playGold();
      this.setStatus(`Mastery Reset · Refunded ${refunded} Shards.`, 2.2);
    }
    return refunded;
  }

  public resetMatch(startImmediately: boolean) {
    this.masteryBonusesCache = null;
    const mode = this.getMode();
    const mastery = this.getMasteryBonuses();
    let startingGold = mode.startingGold + mastery.startingGoldBonus;
    if (this.activeMutators.includes('half_gold')) {
      startingGold = Math.max(120, Math.round(startingGold * 0.7));
    }
    this.gold = startingGold;

    let maxHp = mode.startingAncientHp + mastery.startingHpBonus;
    if (this.activeMutators.includes('fragile_ancient')) {
      maxHp = Math.min(5, maxHp);
    }
    this.maxAncientHp = maxHp;
    this.ancientHp = this.maxAncientHp;
    this.earnedStars = 0;
    this.wave = 0;
    this.endlessMode = false;
    this.waveActive = false;
    this.nextWaveTimer = 0;
    this.nextWaveDuration = mode.continuousWaves
      ? 2.4
      : this.autoWave
        ? 1.8
        : INTER_WAVE_COUNTDOWN_SECONDS;
    this.kills = 0;
    this.score = 0;
    this.elapsedSeconds = 0;
    this.selectedBuildHero = 'storm_knight';
    this.selectedTowerId = null;
    this.selectedCreepId = null;
    this.targetingSpell = null;
    this.relocatingTowerId = null;
    this.tacticalBlinkTowerId = null;
    this.upgradeRangePreview = null;
    this.choppingTreeMode = false;
    this.summoningVanguardMode = false;
    this.placingBarricadeMode = false;
    this.transferringItemSlot = null;
    this.spellCooldowns = { laguna: 0, frost_nova: 0, glyph: 0, voodoo_hex: 0 };
    this.glyphActiveTimer = 0;
    this.vanguardCooldown = 0;
    this.mercenarySendCooldown = 0;
    this.caravanCount = 0;
    this.runeSpawnTimer = 14;
    this.activeRuneBuffs = { doubleDamage: 0, haste: 0, arcane: 0 };
    this.towers = [];
    this.creeps = [];
    this.projectiles = [];
    this.visualArcs = [];
    this.shockwaves = [];
    this.meleeSlashes = [];
    this.floatingTexts = [];
    this.activePerks = [];
    this.pendingPerkChoices = null;
    this.mapRunes = [];
    this.roshanDrops = [];
    this.guardians = [];
    this.choppedTrees.clear();
    this.mazeBarricades = [];
    this.aegisCharges = 0;
    this.enrageNextWave = false;
    this.sandboxMode = false;
    this.pendingSpawns = [];
    this.pendingSpawnCursor = 0;
    this.spawnTimer = 0;
    this.apopalypseGapTimer = 0;
    this.spawnLaneCursor = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.statusMessage = null;
    this.statusMessageTimer = 0;
    this.recentLevelUp = null;
    this.tacticalPings = [];
    this.creepById.clear();
    this.towerById.clear();
    this.towerByCoord.clear();
    this.blockedCreepIds.clear();
    this.livingCreepsBuffer.length = 0;
    this.livingCreepCount = 0;
    this.bossHpDigest = 0;
    this.bossArmorShred = 0;
    this.totalEarnedGold = 0;
    this.chainHitIds.clear();
    this.goldByWave = createInitialGoldByWave(mode.totalWaves);
    for (let i = 0; i < this.particles.length; i++) this.particles[i].active = false;
    this.initNeutralCampsForStage();
    this.invalidateBoardCaches();
    this.refreshSynergies();
    this.phase = startImmediately ? 'playing' : 'title';
    if (startImmediately) {
      if (this.activeMutators.includes('open_mazing')) {
        this.setStatus('Open Mazing Active · Sculpt winding paths with Heroes & Barricades!', 3.2);
      } else if (mode.id !== 'standard') {
        this.setStatus(`${mode.name} · ${mode.rulesHint}`, 3.0);
      }
    }
  }

  public hasActiveVisualEffects(): boolean {
    if (
      this.trauma > 0 ||
      this.visualArcs.length > 0 ||
      this.shockwaves.length > 0 ||
      this.meleeSlashes.length > 0 ||
      this.floatingTexts.length > 0 ||
      this.tacticalPings.length > 0
    ) {
      return true;
    }
    for (let i = 0; i < this.particles.length; i++) {
      if (this.particles[i].active) return true;
    }
    return false;
  }

  public setStatus(msg: string, duration = 2.2) {
    this.statusMessage = msg;
    this.statusMessageTimer = duration;
  }

  private evaluateAndPersistAchievements(persistProgress = false) {
    const newlyUnlocked = evaluateAchievements(
      this.careerProgress,
      this.unlockedAchievements,
    );
    if (newlyUnlocked.length > 0) {
      const now = Date.now();
      for (const id of newlyUnlocked) {
        this.unlockedAchievements[id] = now;
      }
      gameAudio.playUpgrade();
      savePersistedAchievements({
        progress: this.careerProgress,
        unlocked: this.unlockedAchievements,
      });
    } else if (persistProgress) {
      savePersistedAchievements({
        progress: this.careerProgress,
        unlocked: this.unlockedAchievements,
      });
    }
  }

  public continueEndless(): boolean {
    if (this.phase !== 'victory') return false;
    this.endlessMode = true;
    this.phase = 'playing';
    this.nextWaveTimer = this.nextWaveDuration;
    this.setStatus('Endless Defense Engaged · Push to Wave 20!', 2.8);
    return true;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    gameAudio.setMuted(this.muted);
    return this.muted;
  }

  public setShowDamageNumbers(enabled: boolean): boolean {
    this.showDamageNumbers = enabled;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(DAMAGE_NUMBERS_KEY, enabled ? '1' : '0');
      } catch {
        // ignore storage quota errors
      }
    }
    return this.showDamageNumbers;
  }

  public updateAudioSettings(patch: Partial<AudioSettings>): AudioSettings {
    const next: AudioSettings = {
      ...this.audioSettings,
      ...patch,
    };
    next.musicVolume = Math.min(1, Math.max(0, next.musicVolume));
    if (!VALID_TRACKS.has(next.musicTrack)) {
      next.musicTrack = 'auto';
    }
    this.audioSettings = next;
    gameAudio.setSfxEnabled(next.sfxEnabled);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
    }
    return { ...this.audioSettings };
  }

  public toggleMusic(): boolean {
    const next = this.updateAudioSettings({
      musicEnabled: !this.audioSettings.musicEnabled,
    });
    return next.musicEnabled;
  }

  public toggleSpeed(): SpeedMultiplier {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : this.speedMultiplier === 2 ? 3 : 1;
    return this.speedMultiplier;
  }

  public setDifficulty(difficulty: DifficultyLevel): DifficultyLevel {
    if (!VALID_DIFFICULTIES.has(difficulty)) return this.difficulty;
    this.difficulty = difficulty;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(DIFFICULTY_KEY, difficulty);
      } catch {
        // ignore storage quota errors
      }
    }
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.setStatus(`Difficulty: ${DIFFICULTY_BY_ID[difficulty].label} (next creeps & rewards)`);
    }
    return this.difficulty;
  }

  public selectHeroToBuild(heroId: HeroId | null) {
    this.targetingSpell = null;
    this.selectedTowerId = null;
    this.selectedCreepId = null;
    this.upgradeRangePreview = null;
    this.selectedBuildHero = heroId;
  }

  public selectTower(towerId: number | null) {
    this.selectedTowerId = towerId;
    if (this.upgradeRangePreview && this.upgradeRangePreview.towerId !== towerId) {
      this.upgradeRangePreview = null;
    }
    if (towerId !== null) {
      this.selectedBuildHero = null;
      this.selectedCreepId = null;
      this.targetingSpell = null;
    }
  }

  public setUpgradeRangePreview(preview: UpgradeRangePreview | null) {
    this.upgradeRangePreview = preview;
  }

  public selectCreep(creepId: number | null) {
    this.selectedCreepId = creepId;
    if (creepId !== null) {
      this.selectedTowerId = null;
      this.upgradeRangePreview = null;
      this.targetingSpell = null;
    }
  }

  public cycleSelectedCreep(direction: 1 | -1): number | null {
    const living = this.creeps.filter((c) => !c.dead && !c.reachedEnd);
    if (living.length === 0) {
      this.selectedCreepId = null;
      return null;
    }
    const idx = living.findIndex((c) => c.id === this.selectedCreepId);
    const nextIdx = idx < 0 ? 0 : (idx + direction + living.length) % living.length;
    const next = living[nextIdx];
    this.selectCreep(next.id);
    return next.id;
  }

  public findLivingCreepNear(exactX: number, exactY: number): Creep | null {
    let best: Creep | null = null;
    let bestDistSq = Infinity;
    for (let i = 0; i < this.creeps.length; i++) {
      const c = this.creeps[i];
      if (c.dead || c.reachedEnd) continue;
      const hitR = Math.max(0.46, c.radius * 1.75);
      const dx = c.x - exactX;
      const dy = c.y - exactY;
      const d2 = dx * dx + dy * dy;
      if (d2 <= hitR * hitR && d2 < bestDistSq) {
        best = c;
        bestDistSq = d2;
      }
    }
    return best;
  }

  public beginSpellTargeting(spellId: SpellId) {
    if (this.phase !== 'playing') return;
    if (!this.getMode().allowSpells) {
      this.setStatus(`Global spells are disabled in ${this.getMode().name}.`);
      return;
    }
    if (this.spellCooldowns[spellId] > 0) {
      this.setStatus(`${SPELL_BY_ID[spellId].name} is on cooldown.`);
      return;
    }
    if (!SPELL_BY_ID[spellId].requiresTarget) {
      this.castGlyph();
      return;
    }
    this.selectedBuildHero = null;
    this.selectedTowerId = null;
    this.targetingSpell = this.targetingSpell === spellId ? null : spellId;
  }

  private castGlyph() {
    const mastery = this.getMasteryBonuses();
    this.spellCooldowns.glyph = Number(
      (SPELL_BY_ID.glyph.cooldown * mastery.spellCooldownMult).toFixed(1),
    );
    this.glyphActiveTimer = 5.0;
    this.trauma = Math.min(1, this.trauma + 0.22);
    gameAudio.playSpell('glyph');
    this.setStatus('Glyph Activated · +55% Hero Attack Speed!');
    for (const t of this.towers) {
      this.emitParticles(t.col + 0.5, t.row + 0.5, '#10b981', 12, 2.2);
      this.shockwaves.push({
        x: t.col + 0.5,
        y: t.row + 0.5,
        radius: 0.2,
        maxRadius: 1.0,
        color: '#34d399',
        life: 0.35,
        maxLife: 0.35,
      });
    }
  }

  public castTargetedSpellAt(tileX: number, tileY: number) {
    const spellId = this.targetingSpell;
    if (!spellId || this.phase !== 'playing') return;
    if (!this.getMode().allowSpells) {
      this.targetingSpell = null;
      return;
    }
    const def = SPELL_BY_ID[spellId];
    if (this.spellCooldowns[spellId] > 0) {
      this.targetingSpell = null;
      return;
    }

    const mastery = this.getMasteryBonuses();
    this.spellCooldowns[spellId] = Number((def.cooldown * mastery.spellCooldownMult).toFixed(1));
    const spellDamage = Math.round(def.damage * mastery.spellDamageMult);
    this.targetingSpell = null;
    gameAudio.playSpell(spellId);

    if (spellId === 'laguna') {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
      this.trauma = Math.min(1, this.trauma + 0.42);
      this.visualArcs.push({
        points: [
          { x: tileX - 0.15, y: Math.max(0, tileY - 3.8) },
          { x: tileX + 0.18, y: tileY - 2.1 },
          { x: tileX - 0.12, y: tileY - 0.9 },
          { x: tileX, y: tileY },
        ],
        color: '#fb923c',
        life: 0.28,
        maxLife: 0.28,
        width: 4,
      });
      this.shockwaves.push({
        x: tileX,
        y: tileY,
        radius: 0.2,
        maxRadius: def.radius,
        color: '#f97316',
        life: 0.34,
        maxLife: 0.34,
      });
      this.emitParticles(tileX, tileY, '#fb923c', 22, 3.6);

      const radiusSq = def.radius * def.radius;
      for (let i = 0; i < this.creeps.length; i++) {
        const creep = this.creeps[i];
        if (creep.dead) continue;
        const dx = creep.x - tileX;
        const dy = creep.y - tileY;
        if (dx * dx + dy * dy <= radiusSq) {
          this.damageCreep(creep, spellDamage, true, null, {
            hitSource: 'spell',
            spellLabel: 'LAGUNA',
            accentColor: '#fb923c',
          });
        }
      }
    } else if (spellId === 'frost_nova') {
      this.trauma = Math.min(1, this.trauma + 0.26);
      this.shockwaves.push({
        x: tileX,
        y: tileY,
        radius: 0.2,
        maxRadius: def.radius,
        color: '#22d3ee',
        life: 0.42,
        maxLife: 0.42,
      });
      this.emitParticles(tileX, tileY, '#67e8f9', 20, 3.0);

      const radiusSq = def.radius * def.radius;
      for (let i = 0; i < this.creeps.length; i++) {
        const creep = this.creeps[i];
        if (creep.dead) continue;
        const dx = creep.x - tileX;
        const dy = creep.y - tileY;
        if (dx * dx + dy * dy <= radiusSq) {
          this.damageCreep(creep, spellDamage, false, null, {
            hitSource: 'spell',
            spellLabel: 'NOVA',
            accentColor: '#67e8f9',
          });
          creep.slowFactor = 0.35;
          creep.slowTimer = Math.max(creep.slowTimer, 3.5);
          creep.stunTimer = Math.max(creep.stunTimer, 0.8);
        }
      }
    } else if (spellId === 'voodoo_hex') {
      this.trauma = Math.min(1, this.trauma + 0.24);
      this.shockwaves.push({
        x: tileX,
        y: tileY,
        radius: 0.2,
        maxRadius: def.radius,
        color: '#c084fc',
        life: 0.4,
        maxLife: 0.4,
      });
      this.emitParticles(tileX, tileY, '#c084fc', 22, 3.1);

      const radiusSq = def.radius * def.radius;
      let labelCount = 0;
      for (let i = 0; i < this.creeps.length; i++) {
        const creep = this.creeps[i];
        if (creep.dead) continue;
        const dx = creep.x - tileX;
        const dy = creep.y - tileY;
        if (dx * dx + dy * dy <= radiusSq) {
          creep.shieldHp = 0;
          creep.maxShieldHp = 0;
          creep.bonusArmor = 0;
          creep.fortifyTimer = 0;
          creep.phaseTimer = 0;
          creep.frenzyTimer = 0;
          creep.hexTimer = Math.max(creep.hexTimer, 3.2);
          creep.slowFactor = Math.min(creep.slowFactor, 0.55);
          creep.slowTimer = Math.max(creep.slowTimer, 3.2);

          if (labelCount < 2 || creep.type === 'roshan') {
            labelCount += 1;
            this.pushFloatingText({
              x: creep.x,
              y: creep.y - creep.radius - 0.36,
              vy: -0.95,
              text: 'HEXED!',
              color: '#e879f9',
              kind: 'status',
              life: 0.78,
              maxLife: 0.78,
              scale: 0.92,
            });
          }

          this.damageCreep(creep, spellDamage, false, null, {
            hitSource: 'spell',
            spellLabel: 'HEX',
            accentColor: '#c084fc',
          });
        }
      }
    }
  }

  public cancelActiveModes() {
    this.targetingSpell = null;
    this.relocatingTowerId = null;
    this.tacticalBlinkTowerId = null;
    this.choppingTreeMode = false;
    this.summoningVanguardMode = false;
    this.placingBarricadeMode = false;
    this.transferringItemSlot = null;
  }

  public hasPendingInteractiveMode(): boolean {
    return Boolean(
      this.targetingSpell ||
        this.relocatingTowerId !== null ||
        this.tacticalBlinkTowerId !== null ||
        this.choppingTreeMode ||
        this.summoningVanguardMode ||
        this.placingBarricadeMode ||
        this.transferringItemSlot !== null,
    );
  }

  public handleTileClick(col: number, row: number, exactX: number, exactY: number) {
    if (this.phase !== 'playing') return;

    // Priority 1: Pick up clicked Map Rune or Roshan Drop
    if (!this.targetingSpell) {
      if (this.tryCollectRuneAt(exactX, exactY)) return;
      if (this.tryCollectRoshanDropAt(exactX, exactY)) return;
    }

    // Priority 2: Targeted Spell
    if (this.targetingSpell) {
      this.castTargetedSpellAt(exactX, exactY);
      return;
    }

    // Priority 3: Chop Forest Tree Mode
    if (this.choppingTreeMode) {
      this.tryChopTreeAt(col, row);
      return;
    }

    // Priority 4: Summon Radiant Vanguard Guardian Mode
    if (this.summoningVanguardMode) {
      this.trySummonVanguardAt(exactX, exactY, col, row);
      return;
    }

    // Priority 5: Place / Remove Mazing Barricade
    if (this.placingBarricadeMode) {
      this.tryToggleBarricadeAt(col, row);
      return;
    }

    // Priority 6: Relocate Hero or Free Tactical Blink
    if (this.tacticalBlinkTowerId !== null) {
      this.tryRelocateTowerTo(this.tacticalBlinkTowerId, col, row, true);
      return;
    }
    if (this.relocatingTowerId !== null) {
      this.tryRelocateTowerTo(this.relocatingTowerId, col, row, false);
      return;
    }

    // Priority 7: Click Neutral Camp when ready
    const readyCamp = this.neutralCamps.find(
      (c) => c.col === col && c.row === row && !c.active && c.cooldown <= 0,
    );
    if (readyCamp) {
      this.pullNeutralCamp(col, row);
      return;
    }

    // Priority 8: Item Transfer onto target Hero or Select Existing Hero
    const existing = this.getTowerAtTile(col, row);
    if (this.transferringItemSlot !== null) {
      if (existing && existing.id !== this.transferringItemSlot.towerId) {
        this.completeItemTransfer(existing.id);
      } else {
        this.transferringItemSlot = null;
        this.setStatus('Item transfer cancelled.');
      }
      return;
    }

    if (existing) {
      this.selectTower(existing.id);
      return;
    }

    const canBuildHere = isTileBuildable(this.getEffectiveGrid(), col, row, this.towers);
    if (!this.selectedBuildHero || !canBuildHere) {
      const clickedCreep = this.findLivingCreepNear(exactX, exactY);
      if (clickedCreep) {
        this.selectCreep(clickedCreep.id);
        return;
      }
    }

    if (this.selectedBuildHero) {
      this.tryDeployHero(this.selectedBuildHero, col, row);
    } else {
      this.selectedTowerId = null;
      this.selectedCreepId = null;
    }
  }

  public placeTacticalPing(
    exactX: number,
    exactY: number,
    forcedKind?: TacticalPingKind,
  ): TacticalPing | null {
    if (this.phase !== 'playing' && this.phase !== 'paused') return null;

    const clampedX = Math.max(0.1, Math.min(GRID_COLS - 0.1, exactX));
    const clampedY = Math.max(0.1, Math.min(GRID_ROWS - 0.1, exactY));
    const col = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(clampedX)));
    const row = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(clampedY)));
    const grid = this.activeStage.grid;
    const tileKind = grid[row]?.[col] ?? 'forest';

    let kind: TacticalPingKind;
    if (forcedKind) {
      kind = forcedKind;
    } else {
      const nearRadiusSq = 0.85 * 0.85;
      let nearCreep = false;
      for (let i = 0; i < this.creeps.length; i++) {
        const c = this.creeps[i];
        if (c.dead || c.reachedEnd) continue;
        const dx = c.x - clampedX;
        const dy = c.y - clampedY;
        if (dx * dx + dy * dy <= nearRadiusSq) {
          nearCreep = true;
          break;
        }
      }
      const hasTower = this.getTowerAtTile(col, row) !== null;
      if (nearCreep || tileKind === 'spawn') {
        kind = 'danger';
      } else if (hasTower || tileKind === 'ancient') {
        kind = 'defend';
      } else if (isTileBuildable(grid, col, row, this.towers)) {
        kind = 'build';
      } else {
        kind = 'alert';
      }
    }

    const metaByKind: Record<TacticalPingKind, { label: string; color: string }> = {
      danger: { label: forcedKind === 'danger' ? 'DANGER!' : 'FOCUS!', color: '#ef4444' },
      build: { label: 'BUILD HERE', color: '#38bdf8' },
      defend: { label: 'DEFEND', color: '#10b981' },
      alert: { label: 'WATCH', color: '#fbbf24' },
    };
    const meta = metaByKind[kind];

    if (this.tacticalPings.length >= MAX_TACTICAL_PINGS) {
      this.tacticalPings.shift();
    }

    const ping: TacticalPing = {
      id: this.nextEntityId++,
      x: clampedX,
      y: clampedY,
      col,
      row,
      kind,
      label: meta.label,
      color: meta.color,
      life: TACTICAL_PING_DURATION_SECONDS,
      maxLife: TACTICAL_PING_DURATION_SECONDS,
    };
    this.tacticalPings.push(ping);
    this.shockwaves.push({
      x: clampedX,
      y: clampedY,
      radius: 0.14,
      maxRadius: 0.85,
      color: meta.color,
      life: 0.38,
      maxLife: 0.38,
    });
    gameAudio.playPing(kind);
    return ping;
  }

  public tryDeployHero(heroId: HeroId, col: number, row: number): boolean {
    const mode = this.getMode();
    if (mode.maxTowers !== null && this.towers.length >= mode.maxTowers) {
      this.setStatus(`${mode.shortName} Supply Cap reached (max ${mode.maxTowers} heroes).`);
      return false;
    }
    const hero = HERO_BY_ID[heroId];
    const grid = this.getEffectiveGrid();
    if (!isTileBuildable(grid, col, row, this.towers)) {
      this.setStatus('Select an open stone pad beside the lane.');
      return false;
    }
    if (this.mazeBarricades.some((b) => b.col === col && b.row === row)) {
      this.setStatus('Tile occupied by an Arcane Barricade.');
      return false;
    }
    if (
      this.isOpenMazing() &&
      !canPlaceMazeBlocker(
        { grid, lanes: this.activeStage.lanes },
        col,
        row,
        this.getBlockedKeysSet(true),
        mode.reverseTrack,
        true,
      )
    ) {
      this.setStatus('Cannot deploy here — would completely seal the Dire creep path!');
      return false;
    }
    if (!canAfford(this.gold, hero.cost)) {
      this.setStatus(`Need ${hero.cost}g to summon ${hero.name}.`);
      return false;
    }

    this.gold -= hero.cost;
    const tower: Tower = {
      id: this.nextEntityId++,
      heroId,
      col,
      row,
      level: 1,
      xp: 0,
      levelUpTimer: 0,
      talentLv2: null,
      talentLv3: null,
      items: [],
      cooldown: 0,
      ultCooldown: 0,
      ultMaxCooldown: HERO_ULTIMATES[heroId].cooldown,
      ultActiveTimer: 0,
      ultAutoCast: false,
      disabledTimer: 0,
      angle: 0,
      targetAngle: 0,
      recoil: 0,
      windupProgress: 0,
      walkPhase: (this.nextEntityId * 0.7) % (Math.PI * 2),
      moveOffsetX: 0,
      moveOffsetY: 0,
      idleTimer: 0,
      rareIdleTimer: 0,
      rareIdleCooldown: 2.2 + (this.nextEntityId % 4) * 0.55,
      attackSeq: 0,
      ultCastTimer: 0,
      targetPriority: 'first',
      activeTargetId: null,
      kills: 0,
      totalDamage: 0,
      goldInvested: hero.cost,
      activeSynergies: [],
    };
    this.towers.push(tower);
    this.towerById.set(tower.id, tower);
    this.towerByCoord.set(`${col},${row}`, tower);
    this.selectedTowerId = null;
    this.refreshSynergies();
    if (this.isOpenMazing()) {
      this.invalidateBoardCaches();
      this.repathActiveCreeps();
    }
    this.emitParticles(col + 0.5, row + 0.5, hero.accentColor, 14, 2.2);
    gameAudio.playPlaceHero();
    if (this.towers.length > this.careerProgress.maxTowersAtOnce) {
      this.careerProgress.maxTowersAtOnce = this.towers.length;
      this.evaluateAndPersistAchievements(true);
    }
    return true;
  }

  private triggerTowerLevelUp(tower: Tower, newLevel: 2 | 3, fromXp: boolean) {
    const hero = HERO_BY_ID[tower.heroId];
    const cx = tower.col + 0.5;
    const cy = tower.row + 0.5;
    tower.level = newLevel;
    tower.levelUpTimer = 2.4;
    this.recentLevelUp = {
      towerId: tower.id,
      heroId: tower.heroId,
      heroName: hero.name,
      newLevel,
      remainingSec: 2.8,
    };
    this.emitParticles(cx, cy, '#fde047', 22, 2.8);
    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 0.2,
      maxRadius: 1.25,
      color: '#fbbf24',
      life: 0.48,
      maxLife: 0.48,
    });
    this.pushFloatingText({
      x: cx,
      y: cy - 0.45,
      vy: -1.1,
      text: `LEVEL ${newLevel}!`,
      subText: fromXp ? 'XP RANK UP' : 'ASCENDED',
      color: '#fde047',
      strokeColor: 'rgba(120, 53, 15, 0.96)',
      kind: 'crit',
      life: 1.15,
      maxLife: 1.15,
      scale: 1.15,
    });
    gameAudio.playLevelUp(newLevel);
    this.setStatus(
      fromXp
        ? `${hero.name} earned Level ${newLevel} from combat XP!`
        : `${hero.name} ascended to Level ${newLevel}!`,
      2.6,
    );
    if (newLevel === 3 && !this.careerProgress.hasAscendedHero) {
      this.careerProgress.hasAscendedHero = true;
      this.evaluateAndPersistAchievements(true);
    }
  }

  public upgradeTowerById(towerId: number): boolean {
    const tower = this.getTowerById(towerId);
    if (!tower) return false;
    const hero = HERO_BY_ID[tower.heroId];
    const baseCost = getUpgradeCost(hero, tower.level);
    const cost = getProRatedUpgradeCost(hero, tower.level, tower.xp);
    if (cost === null || baseCost === null) {
      this.setStatus(`${hero.name} is already max Level 3.`);
      return false;
    }
    if (!canAfford(this.gold, cost)) {
      this.setStatus(`Need ${cost}g to upgrade ${hero.name}.`);
      return false;
    }
    const xpSaved = Math.max(0, baseCost - cost);
    this.gold -= cost;
    tower.goldInvested += cost;
    tower.xp = 0;
    this.triggerTowerLevelUp(tower, (tower.level + 1) as 2 | 3, false);
    if (xpSaved > 0) {
      this.setStatus(
        `${hero.name} ascended to Lv${tower.level} for ${cost}g (XP saved -${xpSaved}g)!`,
        2.5,
      );
    }
    return true;
  }

  public upgradeSelectedTower(): boolean {
    if (this.selectedTowerId === null) return false;
    return this.upgradeTowerById(this.selectedTowerId);
  }

  public upgradeLowestReadyTower(): boolean {
    if (this.phase !== 'playing') return false;
    const target = findBestBatchUpgradeTarget(this.towers, this.gold);
    if (!target) {
      this.setStatus('No Lv1/Lv2 hero ready to upgrade with current gold.');
      return false;
    }
    return this.upgradeTowerById(target.towerId);
  }

  public selectTowerTalent(towerId: number, level: 2 | 3, branch: TalentBranchChoice): boolean {
    const tower = this.getTowerById(towerId);
    if (!tower) return false;
    if (tower.level < level) {
      this.setStatus(`Hero must reach Level ${level} to choose that Talent.`);
      return false;
    }
    const tree = HERO_TALENT_TREES[tower.heroId];
    const opt = level === 2 ? tree.lv2[branch] : tree.lv3[branch];
    if (level === 2) {
      if (tower.talentLv2 !== null) return false;
      tower.talentLv2 = branch;
    } else {
      if (tower.talentLv3 !== null) return false;
      tower.talentLv3 = branch;
    }
    this.emitParticles(tower.col + 0.5, tower.row + 0.5, '#fbbf24', 14, 2.2);
    gameAudio.playUpgrade();
    this.setStatus(`${HERO_BY_ID[tower.heroId].name} learned Lv${level} Talent: ${opt.name}!`);
    return true;
  }

  public upgradeSelectedTowerScepter(): boolean {
    const tower = this.getTowerById(this.selectedTowerId);
    if (!tower) return false;
    const hero = HERO_BY_ID[tower.heroId];
    if (tower.hasScepter) {
      this.setStatus(`${hero.name} already wields Aghanim's Scepter.`);
      return false;
    }
    if (!canAfford(this.gold, AGHANIM_SCEPTER_COST)) {
      this.setStatus(`Need ${AGHANIM_SCEPTER_COST}g to forge Aghanim's Scepter.`);
      return false;
    }
    this.gold -= AGHANIM_SCEPTER_COST;
    tower.hasScepter = true;
    tower.goldInvested += AGHANIM_SCEPTER_COST;
    const cx = tower.col + 0.5;
    const cy = tower.row + 0.5;
    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 0.2,
      maxRadius: 1.45,
      color: '#60a5fa',
      life: 0.48,
      maxLife: 0.48,
    });
    this.emitParticles(cx, cy, '#818cf8', 24, 3.0);
    this.pushFloatingText({
      x: cx,
      y: cy - 0.48,
      vy: -1.0,
      text: "AGHANIM'S SCEPTER!",
      color: '#93c5fd',
      kind: 'spell',
      life: 1.05,
      maxLife: 1.05,
      scale: 1.04,
    });
    gameAudio.playLevelUp(3);
    this.setStatus(
      `Aghanim's Scepter forged on ${hero.name} (+24% DMG, +18% SPD, +0.45 RNG, Ultimate Empowered)!`,
      2.6,
    );
    return true;
  }

  public upgradeSelectedTowerShard(): boolean {
    const tower = this.getTowerById(this.selectedTowerId);
    if (!tower) return false;
    const hero = HERO_BY_ID[tower.heroId];
    if (tower.hasShard) {
      this.setStatus(`${hero.name} already carries Aghanim's Shard.`);
      return false;
    }
    if (!canAfford(this.gold, AGHANIM_SHARD_COST)) {
      this.setStatus(`Need ${AGHANIM_SHARD_COST}g for Aghanim's Shard.`);
      return false;
    }
    this.gold -= AGHANIM_SHARD_COST;
    tower.hasShard = true;
    tower.goldInvested += AGHANIM_SHARD_COST;
    const shard = getHeroShardEffect(hero);
    const cx = tower.col + 0.5;
    const cy = tower.row + 0.5;
    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 0.18,
      maxRadius: 1.25,
      color: '#22d3ee',
      life: 0.42,
      maxLife: 0.42,
    });
    this.emitParticles(cx, cy, '#22d3ee', 20, 2.7);
    this.pushFloatingText({
      x: cx,
      y: cy - 0.44,
      vy: -1.0,
      text: `SHARD: ${shard.name.toUpperCase()}!`,
      color: '#67e8f9',
      kind: 'spell',
      life: 1.0,
      maxLife: 1.0,
      scale: 0.98,
    });
    gameAudio.playUpgrade();
    this.setStatus(`Aghanim's Shard equipped on ${hero.name}: ${shard.shortEffect}!`, 2.6);
    return true;
  }

  public consumeMoonShardOnSelectedTower(): boolean {
    const tower = this.getTowerById(this.selectedTowerId);
    if (!tower) return false;
    const hero = HERO_BY_ID[tower.heroId];
    if (tower.level < 3) {
      this.setStatus(`${hero.name} must reach Level 3 to consume Moon Shard.`);
      return false;
    }
    if (tower.hasMoonShard) {
      this.setStatus(`${hero.name} already absorbed a Moon Shard.`);
      return false;
    }
    if (!canAfford(this.gold, MOON_SHARD_COST)) {
      this.setStatus(`Need ${MOON_SHARD_COST}g to consume Moon Shard.`);
      return false;
    }
    this.gold -= MOON_SHARD_COST;
    tower.hasMoonShard = true;
    tower.goldInvested += MOON_SHARD_COST;
    const cx = tower.col + 0.5;
    const cy = tower.row + 0.5;
    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 0.2,
      maxRadius: 1.5,
      color: '#c084fc',
      life: 0.48,
      maxLife: 0.48,
    });
    this.emitParticles(cx, cy, '#d8b4fe', 24, 3.0);
    this.pushFloatingText({
      x: cx,
      y: cy - 0.48,
      vy: -1.05,
      text: 'MOON SHARD ABSORBED!',
      color: '#e9d5ff',
      kind: 'spell',
      life: 1.05,
      maxLife: 1.05,
      scale: 1.02,
    });
    gameAudio.playLevelUp(3);
    this.setStatus(`${hero.name} consumed Moon Shard (+35% SPD, +0.35 RNG, Night Vision)!`, 2.6);
    return true;
  }

  public respecSelectedTowerTalents(): boolean {
    const tower = this.getTowerById(this.selectedTowerId);
    if (!tower) return false;
    if (tower.talentLv2 === null && tower.talentLv3 === null) {
      this.setStatus('No learned talents to reset on this hero.');
      return false;
    }
    if (!canAfford(this.gold, TALENT_RESPEC_COST)) {
      this.setStatus(`Need ${TALENT_RESPEC_COST}g to respec talents.`);
      return false;
    }
    this.gold -= TALENT_RESPEC_COST;
    tower.talentLv2 = null;
    tower.talentLv3 = null;
    this.emitParticles(tower.col + 0.5, tower.row + 0.5, '#38bdf8', 14, 2.2);
    gameAudio.playUpgrade();
    this.setStatus(`${HERO_BY_ID[tower.heroId].name} talents reset — choose new branches!`, 2.2);
    return true;
  }

  public cycleSelectedTower(direction: 1 | -1 = 1): Tower | null {
    if (this.towers.length === 0) return null;
    const currentIdx = this.towers.findIndex((t) => t.id === this.selectedTowerId);
    const nextIdx =
      currentIdx === -1
        ? direction > 0
          ? 0
          : this.towers.length - 1
        : (currentIdx + direction + this.towers.length) % this.towers.length;
    const target = this.towers[nextIdx];
    if (!target) return null;
    this.selectTower(target.id);
    return target;
  }

  public toggleTowerUltAutoCast(towerId: number): boolean {
    const tower = this.getTowerById(towerId);
    if (!tower) return false;
    tower.ultAutoCast = !tower.ultAutoCast;
    this.setStatus(
      `${HERO_BY_ID[tower.heroId].name} Ultimate Auto-Cast ${tower.ultAutoCast ? 'Enabled' : 'Disabled'}.`,
    );
    return tower.ultAutoCast;
  }

  public castTowerUltimate(towerId: number): boolean {
    if (this.phase !== 'playing') return false;
    const tower = this.getTowerById(towerId);
    if (!tower) return false;
    if (tower.disabledTimer > 0) {
      this.setStatus(`${HERO_BY_ID[tower.heroId].name} is Silenced!`);
      return false;
    }
    if (tower.ultCooldown > 0) {
      this.setStatus(`${HERO_ULTIMATES[tower.heroId].name} on cooldown (${tower.ultCooldown.toFixed(1)}s).`);
      return false;
    }

    const hero = HERO_BY_ID[tower.heroId];
    const ult = HERO_ULTIMATES[tower.heroId];
    const mastery = this.getMasteryBonuses();
    const stats = calculateTowerStats(
      hero,
      tower.level,
      tower.items,
      this.glyphActiveTimer > 0,
      mastery,
      this.buildTowerStatsContext(tower),
    );
    const cdMult = stats.ultCooldownMult * (this.activePerks.includes('arcane_surge') ? 0.78 : 1);
    const actualCd = Number(Math.max(4, ult.cooldown * cdMult).toFixed(1));
    tower.ultMaxCooldown = actualCd;
    tower.ultCooldown = actualCd;
    tower.ultCastTimer = 0.72;
    tower.ultCasts = (tower.ultCasts ?? 0) + 1;
    tower.recoil = 1;

    const tx = tower.col + 0.5;
    const ty = tower.row + 0.5;
    const living = this.livingCreepsBuffer.length > 0
      ? this.livingCreepsBuffer
      : this.creeps.filter((c) => !c.dead && !c.reachedEnd);

    gameAudio.playSpell('laguna');
    this.shockwaves.push({
      x: tx,
      y: ty,
      radius: 0.2,
      maxRadius: Math.max(1.5, stats.range),
      color: ult.accentColor,
      life: 0.42,
      maxLife: 0.42,
    });
    this.emitParticles(tx, ty, ult.accentColor, 20, 3.0);

    const effectKind =
      ult.effectKind ??
      (
        {
          storm_knight: 'rage_buff',
          flame_weaver: 'multi_burst',
          frost_ranger: 'frost_volley',
          earthwarden: 'echo_stun',
          juggernaut: 'omni_crit',
          crystal_maiden: 'blizzard_nova',
          sniper: 'assassinate_snipe',
          zeus: 'global_wrath',
          phantom_assassin: 'phantom_flurry',
          invoker: 'cataclysm_top3',
        } as const
      )[tower.heroId as
        | 'storm_knight'
        | 'flame_weaver'
        | 'frost_ranger'
        | 'earthwarden'
        | 'juggernaut'
        | 'crystal_maiden'
        | 'sniper'
        | 'zeus'
        | 'phantom_assassin'
        | 'invoker'] ??
      'multi_burst';
    const sceptered = Boolean(tower.hasScepter);
    const scepterDmgMult = sceptered ? 1.35 : 1;
    const ultLabel = ult.name.split(' ')[0].replace(/[^A-Za-z0-9']/g, '').toUpperCase() || 'ULT';

    if (effectKind === 'rage_buff') {
      tower.ultActiveTimer = Math.max(4.5, ult.duration) + (sceptered ? 2.0 : 0);
      this.pushFloatingText({
        x: tx,
        y: ty - 0.5,
        vy: -1.0,
        text: `${ult.name.toUpperCase()}${sceptered ? '+' : ''}!`,
        color: ult.accentColor,
        kind: 'status',
        life: 1.0,
        maxLife: 1.0,
        scale: 1.05,
      });
    } else if (effectKind === 'multi_burst') {
      const inRange = living
        .filter((c) => Math.hypot(c.x - tx, c.y - ty) <= stats.range + (sceptered ? 1.6 : 1.2))
        .slice(0, sceptered ? 8 : 6);
      for (const c of inRange) {
        this.damageCreep(c, Math.round(stats.damage * 2.6 * scepterDmgMult), false, tower, {
          hitSource: 'spell',
          spellLabel: tower.heroId === 'flame_weaver' ? 'DRAGON' : ultLabel,
          accentColor: ult.accentColor,
        });
      }
    } else if (effectKind === 'frost_volley') {
      const inRange = living
        .filter((c) => Math.hypot(c.x - tx, c.y - ty) <= stats.range + (sceptered ? 1.5 : 1.0))
        .slice(0, sceptered ? 7 : 5);
      for (const c of inRange) {
        c.slowFactor = Math.min(c.slowFactor, sceptered ? 0.32 : 0.4);
        c.slowTimer = Math.max(c.slowTimer, sceptered ? 4.0 : 3.2);
        this.damageCreep(c, Math.round(stats.damage * 2.1 * scepterDmgMult), false, tower, {
          hitSource: 'spell',
          spellLabel: tower.heroId === 'frost_ranger' ? 'VOLLEY' : ultLabel,
          accentColor: ult.accentColor,
        });
      }
    } else if (effectKind === 'echo_stun') {
      const inRange = living.filter(
        (c) => Math.hypot(c.x - tx, c.y - ty) <= stats.range + (sceptered ? 1.85 : 1.4),
      );
      const bonusPerCreep = Math.min(sceptered ? 360 : 260, inRange.length * (sceptered ? 36 : 28));
      for (const c of inRange) {
        c.stunTimer = Math.max(c.stunTimer, sceptered ? 2.0 : 1.4);
        this.damageCreep(c, Math.round((stats.damage * 1.9 * scepterDmgMult) + bonusPerCreep), false, tower, {
          hitSource: 'spell',
          spellLabel: tower.heroId === 'earthwarden' ? 'ECHO' : ultLabel,
          accentColor: ult.accentColor,
        });
      }
    } else if (effectKind === 'omni_crit') {
      const inRange = living.filter(
        (c) => Math.hypot(c.x - tx, c.y - ty) <= stats.range + (sceptered ? 1.9 : 1.5),
      );
      const slashCount = sceptered ? 7 : 5;
      for (let k = 0; k < slashCount && inRange.length > 0; k++) {
        const target = inRange[k % inRange.length];
        if (!target.dead) {
          this.damageCreep(target, Math.round(stats.damage * 1.85 * (sceptered ? 1.2 : 1)), true, tower, {
            hitSource: 'spell',
            spellLabel: tower.heroId === 'juggernaut' ? 'OMNI' : ultLabel,
            accentColor: ult.accentColor,
          });
        }
      }
    } else if (effectKind === 'blizzard_nova') {
      const inRange = living.filter(
        (c) => Math.hypot(c.x - tx, c.y - ty) <= stats.range + (sceptered ? 1.9 : 1.4),
      );
      for (const c of inRange) {
        c.slowFactor = Math.min(c.slowFactor, sceptered ? 0.3 : 0.4);
        c.slowTimer = Math.max(c.slowTimer, sceptered ? 4.8 : 4.0);
        this.damageCreep(c, Math.round(stats.damage * 2.5 * scepterDmgMult), false, tower, {
          hitSource: 'spell',
          spellLabel: tower.heroId === 'crystal_maiden' ? 'BLIZZARD' : ultLabel,
          accentColor: ult.accentColor,
        });
      }
    } else if (effectKind === 'assassinate_snipe') {
      const strongest = [...living].sort((a, b) => b.hp - a.hp)[0];
      if (strongest) {
        strongest.stunTimer = Math.max(strongest.stunTimer, sceptered ? 1.6 : 1.0);
        this.visualArcs.push({
          points: [{ x: tx, y: ty }, { x: strongest.x, y: strongest.y }],
          color: ult.accentColor,
          life: 0.25,
          maxLife: 0.25,
          width: sceptered ? 4 : 3,
        });
        this.damageCreep(strongest, Math.round(stats.damage * 3.4 * scepterDmgMult), true, tower, {
          hitSource: 'spell',
          spellLabel: tower.heroId === 'sniper' ? 'ASSASSINATE' : ultLabel,
          accentColor: ult.accentColor,
        });
      }
    } else if (effectKind === 'global_wrath') {
      for (const c of living) {
        this.visualArcs.push({
          points: [{ x: c.x, y: Math.max(0, c.y - 2.6) }, { x: c.x, y: c.y }],
          color: ult.accentColor,
          life: 0.24,
          maxLife: 0.24,
          width: sceptered ? 4 : 3,
        });
        this.damageCreep(c, Math.round(stats.damage * 2.3 * scepterDmgMult), false, tower, {
          hitSource: 'spell',
          spellLabel: tower.heroId === 'zeus' ? 'WRATH' : ultLabel,
          accentColor: ult.accentColor,
        });
      }
    } else if (effectKind === 'phantom_flurry') {
      const best =
        selectTowerTarget(tx, ty, stats.range + 1.5, tower.targetPriority, living) ??
        living[0];
      if (best) {
        const strikeCount = sceptered ? 5 : 3;
        for (let k = 0; k < strikeCount && !best.dead; k++) {
          this.damageCreep(best, Math.round(stats.damage * 2.2 * (sceptered ? 1.15 : 1)), true, tower, {
            hitSource: 'spell',
            spellLabel: tower.heroId === 'phantom_assassin' ? 'FLURRY' : ultLabel,
            accentColor: ult.accentColor,
          });
        }
      }
    } else if (effectKind === 'cataclysm_top3') {
      const topTargets = [...living].sort((a, b) => b.hp - a.hp).slice(0, sceptered ? 4 : 3);
      for (const c of topTargets) {
        this.shockwaves.push({
          x: c.x,
          y: c.y,
          radius: 0.15,
          maxRadius: sceptered ? 1.45 : 1.25,
          color: ult.accentColor,
          life: 0.35,
          maxLife: 0.35,
        });
        this.damageCreep(c, Math.round(stats.damage * 2.8 * scepterDmgMult), false, tower, {
          hitSource: 'spell',
          spellLabel: tower.heroId === 'invoker' ? 'CATACLYSM' : ultLabel,
          accentColor: ult.accentColor,
        });
      }
    }

    this.setStatus(`${hero.name} unleashed ${ult.name}${sceptered ? ' (Scepter)' : ''}!`, 2.0);
    return true;
  }

  public equipItemOnSelectedTower(itemId: ItemId): boolean {
    const tower = this.getTowerById(this.selectedTowerId);
    if (!tower) return false;
    if (tower.items.length >= 2) {
      this.setStatus('Hero already carries 2 items.');
      return false;
    }
    const item = ITEM_BY_ID[itemId];
    if (!canAfford(this.gold, item.cost)) {
      this.setStatus(`Need ${item.cost}g for ${item.name}.`);
      return false;
    }
    this.gold -= item.cost;
    tower.goldInvested += item.cost;
    tower.items.push(itemId);
    this.emitParticles(tower.col + 0.5, tower.row + 0.5, item.accentColor, 14, 2.2);
    gameAudio.playUpgrade();
    this.setStatus(`Equipped ${item.name} on ${HERO_BY_ID[tower.heroId].name}.`);
    if (tower.items.length >= 2 && !this.careerProgress.hasAscendedHero) {
      this.careerProgress.hasAscendedHero = true;
      this.evaluateAndPersistAchievements(true);
    }
    return true;
  }

  public craftMythicItemOnSelectedTower(recipeIndex = 0): boolean {
    const tower = this.getTowerById(this.selectedTowerId);
    if (!tower) return false;
    const available = getAvailableItemRecipes(tower.items);
    const recipe = available[recipeIndex] ?? available[0];
    if (!recipe) {
      this.setStatus('Equip both matching Mythic recipe items first.');
      return false;
    }
    if (!canAfford(this.gold, recipe.combineCost)) {
      this.setStatus(`Need ${recipe.combineCost}g to forge ${ITEM_BY_ID[recipe.resultId].name}.`);
      return false;
    }
    this.gold -= recipe.combineCost;
    tower.goldInvested += recipe.combineCost;
    const mythic = ITEM_BY_ID[recipe.resultId];
    const remaining: ItemId[] = [];
    const consumed = new Set<ItemId>(recipe.ingredients);
    for (const id of tower.items) {
      if (consumed.has(id)) {
        consumed.delete(id);
      } else {
        remaining.push(id);
      }
    }
    remaining.push(recipe.resultId);
    tower.items = remaining;
    this.emitParticles(tower.col + 0.5, tower.row + 0.5, mythic.accentColor, 22, 3.0);
    this.shockwaves.push({
      x: tower.col + 0.5,
      y: tower.row + 0.5,
      radius: 0.2,
      maxRadius: 1.3,
      color: mythic.accentColor,
      life: 0.45,
      maxLife: 0.45,
    });
    gameAudio.playLevelUp(3);
    this.setStatus(`Mythic Forged: ${mythic.name} on ${HERO_BY_ID[tower.heroId].name}!`, 2.6);
    return true;
  }

  public sellSelectedTowerItem(slotIdx: number): boolean {
    const mode = this.getMode();
    if (!mode.allowSelling) {
      this.setStatus(`Selling items is locked in ${mode.name}.`);
      return false;
    }
    const tower = this.getTowerById(this.selectedTowerId);
    if (!tower || slotIdx < 0 || slotIdx >= tower.items.length) return false;
    const itemId = tower.items[slotIdx];
    const refund = getItemSellValue(itemId);
    tower.items.splice(slotIdx, 1);
    this.gold += refund;
    gameAudio.playGold();
    this.setStatus(`Sold ${ITEM_BY_ID[itemId].name} (+${refund}g).`);
    return true;
  }

  public beginTransferItem(towerId: number, slotIdx: number): boolean {
    const tower = this.getTowerById(towerId);
    if (!tower || slotIdx < 0 || slotIdx >= tower.items.length) return false;
    this.cancelActiveModes();
    this.transferringItemSlot = { towerId, slotIdx };
    this.setStatus('Click another Hero on the battlefield to transfer this item.');
    return true;
  }

  private completeItemTransfer(targetTowerId: number): boolean {
    if (!this.transferringItemSlot) return false;
    const { towerId, slotIdx } = this.transferringItemSlot;
    this.transferringItemSlot = null;
    const src = this.getTowerById(towerId);
    const dst = this.getTowerById(targetTowerId);
    if (!src || !dst || src.id === dst.id) return false;
    const itemId = src.items[slotIdx];
    if (!itemId) return false;
    if (dst.items.length >= 2) {
      this.setStatus(`${HERO_BY_ID[dst.heroId].name} inventory is full (2/2).`);
      return false;
    }
    src.items.splice(slotIdx, 1);
    dst.items.push(itemId);
    this.selectedTowerId = dst.id;
    gameAudio.playUpgrade();
    this.setStatus(
      `Transferred ${ITEM_BY_ID[itemId].name} to ${HERO_BY_ID[dst.heroId].name}!`,
    );
    return true;
  }

  public beginRelocateTower(towerId: number): boolean {
    if (this.phase !== 'playing') return false;
    const tower = this.getTowerById(towerId);
    if (!tower) return false;
    if (!canAfford(this.gold, HERO_RELOCATE_COST)) {
      this.setStatus(`Need ${HERO_RELOCATE_COST}g to relocate hero.`);
      return false;
    }
    this.cancelActiveModes();
    this.relocatingTowerId = towerId;
    this.setStatus(`Click any open stone pad to relocate ${HERO_BY_ID[tower.heroId].name} (${HERO_RELOCATE_COST}g).`);
    return true;
  }

  public beginTacticalBlink(towerId: number): boolean {
    if (this.phase !== 'playing') return false;
    const tower = this.getTowerById(towerId);
    if (!tower) return false;
    if (tower.blinkUsedThisWave) {
      this.setStatus(`${HERO_BY_ID[tower.heroId].name} already used Tactical Blink this wave.`);
      return false;
    }
    this.cancelActiveModes();
    this.tacticalBlinkTowerId = towerId;
    this.setStatus(
      `Tactical Blink (0g): Click an open pad within ${TACTICAL_BLINK_RADIUS} tiles of ${HERO_BY_ID[tower.heroId].name}!`,
      2.8,
    );
    return true;
  }

  private tryRelocateTowerTo(
    towerId: number,
    col: number,
    row: number,
    isFreeBlink = false,
  ): boolean {
    const tower = this.getTowerById(towerId);
    this.relocatingTowerId = null;
    this.tacticalBlinkTowerId = null;
    if (!tower) return false;
    const grid = this.getEffectiveGrid();
    if (!isTileBuildable(grid, col, row, this.towers)) {
      this.setStatus('Target tile is not an open stone pad.');
      return false;
    }
    if (isFreeBlink) {
      const dist = Math.hypot(col - tower.col, row - tower.row);
      if (dist > TACTICAL_BLINK_RADIUS) {
        this.setStatus(`Tactical Blink range is ${TACTICAL_BLINK_RADIUS} tiles max.`);
        return false;
      }
    }
    if (
      this.isOpenMazing() &&
      !canPlaceMazeBlocker(
        { grid, lanes: this.activeStage.lanes },
        col,
        row,
        this.getBlockedKeysSet(true),
        this.getMode().reverseTrack,
        true,
      )
    ) {
      this.setStatus('Cannot relocate there — would seal the creep path!');
      return false;
    }
    if (!isFreeBlink) {
      if (!canAfford(this.gold, HERO_RELOCATE_COST)) {
        this.setStatus(`Need ${HERO_RELOCATE_COST}g to relocate.`);
        return false;
      }
      this.gold -= HERO_RELOCATE_COST;
    } else {
      tower.blinkUsedThisWave = true;
    }
    tower.col = col;
    tower.row = row;
    tower.moveOffsetX = 0;
    tower.moveOffsetY = 0;
    tower.windupProgress = 0;
    tower.idleTimer = 0;
    tower.rareIdleTimer = 0;
    this.rebuildTowerSpatialIndex();
    this.refreshSynergies();
    if (this.isOpenMazing()) {
      this.invalidateBoardCaches();
      this.repathActiveCreeps();
    }
    this.emitParticles(col + 0.5, row + 0.5, isFreeBlink ? '#22d3ee' : '#38bdf8', 18, 2.5);
    gameAudio.playPlaceHero();
    this.setStatus(
      isFreeBlink
        ? `Tactical Blink: ${HERO_BY_ID[tower.heroId].name} repositioned for free!`
        : `Relocated ${HERO_BY_ID[tower.heroId].name}!`,
    );
    return true;
  }

  public ascendSelectedTowerToParagon(): boolean {
    const tower = this.getTowerById(this.selectedTowerId);
    if (!tower) return false;
    if (tower.isParagon) {
      this.setStatus(`${HERO_BY_ID[tower.heroId].name} is already an Ascended Paragon!`);
      return false;
    }
    const sacrificeIds = getParagonSacrificeIds(tower, this.towers);
    if (sacrificeIds.length < 2) {
      this.setStatus('Requires Lv3 Hero + 2 other Lv3 Heroes to sacrifice for Paragon Fusion.');
      return false;
    }
    if (!canAfford(this.gold, PARAGON_COST)) {
      this.setStatus(`Need ${PARAGON_COST}g for Paragon Ascension.`);
      return false;
    }
    this.gold -= PARAGON_COST;
    let absorbedDmg = 0;
    let absorbedKills = 0;
    let absorbedGold = PARAGON_COST;
    for (const sId of sacrificeIds) {
      const idx = this.towers.findIndex((t) => t.id === sId);
      if (idx >= 0) {
        const sac = this.towers[idx];
        absorbedDmg += sac.totalDamage;
        absorbedKills += sac.kills;
        absorbedGold += sac.goldInvested;
        this.emitParticles(sac.col + 0.5, sac.row + 0.5, '#c084fc', 18, 2.8);
        this.towerById.delete(sac.id);
        this.towers.splice(idx, 1);
      }
    }
    tower.isParagon = true;
    tower.paragonSacrifices = (tower.paragonSacrifices ?? 0) + 2;
    tower.totalDamage += absorbedDmg;
    tower.kills += absorbedKills;
    tower.goldInvested += absorbedGold;
    this.rebuildTowerSpatialIndex();
    this.refreshSynergies();
    if (this.isOpenMazing()) {
      this.invalidateBoardCaches();
      this.repathActiveCreeps();
    }
    this.shockwaves.push({
      x: tower.col + 0.5,
      y: tower.row + 0.5,
      radius: 0.25,
      maxRadius: 2.4,
      color: '#e879f9',
      life: 0.6,
      maxLife: 0.6,
    });
    this.emitParticles(tower.col + 0.5, tower.row + 0.5, '#f0abfc', 30, 3.6);
    gameAudio.playLevelUp(3);
    this.setStatus(
      `COSMIC PARAGON: ${HERO_BY_ID[tower.heroId].name} absorbed 2 Lv3 Champions!`,
      3.4,
    );
    return true;
  }

  public beginChopTreeMode(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.choppingTreeMode) {
      this.choppingTreeMode = false;
      return false;
    }
    if (!canAfford(this.gold, TREE_CHOP_COST)) {
      this.setStatus(`Need ${TREE_CHOP_COST}g to clear a forest tree into a Stone Pad.`);
      return false;
    }
    this.cancelActiveModes();
    this.choppingTreeMode = true;
    this.setStatus(`Click any Forest Tree tile to carve a buildable Pad (${TREE_CHOP_COST}g).`);
    return true;
  }

  public tryChopTreeAt(col: number, row: number): boolean {
    const grid = this.getEffectiveGrid();
    if (grid[row]?.[col] !== 'forest') {
      this.choppingTreeMode = false;
      this.setStatus('Select a green Forest Tree tile to chop.');
      return false;
    }
    if (!canAfford(this.gold, TREE_CHOP_COST)) {
      this.choppingTreeMode = false;
      this.setStatus(`Need ${TREE_CHOP_COST}g to clear Forest Tree.`);
      return false;
    }
    this.gold -= TREE_CHOP_COST;
    this.choppedTrees.add(`${col},${row}`);
    this.choppingTreeMode = false;
    this.neutralCamps = this.neutralCamps.filter((c) => !(c.col === col && c.row === row));
    this.invalidateBoardCaches();
    this.emitParticles(col + 0.5, row + 0.5, '#4ade80', 16, 2.4);
    gameAudio.playPlaceHero();
    this.setStatus('Forest cleared into a new high-ground Stone Pad!');
    return true;
  }

  public beginSummonVanguard(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.summoningVanguardMode) {
      this.summoningVanguardMode = false;
      return false;
    }
    if (this.vanguardCooldown > 0) {
      this.setStatus(`Vanguard Barracks ready in ${this.vanguardCooldown.toFixed(1)}s.`);
      return false;
    }
    if (!canAfford(this.gold, VANGUARD_COST)) {
      this.setStatus(`Need ${VANGUARD_COST}g to deploy Radiant Vanguard Knights.`);
      return false;
    }
    this.cancelActiveModes();
    this.summoningVanguardMode = true;
    this.setStatus(`Click any Lane tile to deploy 2 Radiant Vanguard Knights (${VANGUARD_COST}g).`);
    return true;
  }

  public trySummonVanguardAt(exactX: number, exactY: number, col: number, row: number): boolean {
    this.summoningVanguardMode = false;
    const tile = this.getEffectiveGrid()[row]?.[col];
    if (tile !== 'lane' && tile !== 'pad') {
      this.setStatus('Click on or beside a creep lane to deploy Vanguard Knights.');
      return false;
    }
    if (this.vanguardCooldown > 0 || !canAfford(this.gold, VANGUARD_COST)) {
      return false;
    }
    this.gold -= VANGUARD_COST;
    this.vanguardCooldown = VANGUARD_COOLDOWN;
    for (let k = 0; k < 2; k++) {
      const offsetX = k === 0 ? -0.18 : 0.18;
      this.guardians.push({
        id: this.nextEntityId++,
        x: exactX + offsetX,
        y: exactY,
        hp: 260,
        maxHp: 260,
        damage: 26,
        attackCooldown: 0,
        life: 16,
        maxLife: 16,
        blockingCreepId: null,
      });
    }
    this.emitParticles(exactX, exactY, '#38bdf8', 18, 2.5);
    gameAudio.playPlaceHero();
    this.setStatus('Radiant Vanguard Knights hold the lane!');
    return true;
  }

  public toggleBarricadeMode(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.placingBarricadeMode) {
      this.placingBarricadeMode = false;
      return false;
    }
    this.cancelActiveModes();
    this.placingBarricadeMode = true;
    this.setStatus(`Click Lane/Pad to place or reclaim an Arcane Barricade (${BARRICADE_COST}g) without sealing the route.`);
    return true;
  }

  public tryToggleBarricadeAt(col: number, row: number): boolean {
    const existingIdx = this.mazeBarricades.findIndex((b) => b.col === col && b.row === row);
    if (existingIdx >= 0) {
      this.mazeBarricades.splice(existingIdx, 1);
      const refund = this.waveActive ? Math.round(BARRICADE_COST * 0.7) : BARRICADE_COST;
      this.gold += refund;
      this.invalidateBoardCaches();
      this.repathActiveCreeps();
      gameAudio.playGold();
      this.setStatus(`Reclaimed Arcane Barricade (+${refund}g).`);
      return true;
    }

    if (!canAfford(this.gold, BARRICADE_COST)) {
      this.setStatus(`Need ${BARRICADE_COST}g to build an Arcane Barricade.`);
      return false;
    }
    const grid = this.getEffectiveGrid();
    const allowPads = this.isOpenMazing();
    const blocked = this.getBlockedKeysSet(allowPads);
    if (this.getTowerAtTile(col, row) !== null) {
      this.setStatus('Tile already occupied by a Hero.');
      return false;
    }
    if (
      !canPlaceMazeBlocker(
        { grid, lanes: this.activeStage.lanes },
        col,
        row,
        blocked,
        this.getMode().reverseTrack,
        allowPads,
      )
    ) {
      this.setStatus('Cannot block this tile — creeps must keep at least one route to the Ancient!');
      return false;
    }
    this.gold -= BARRICADE_COST;
    this.mazeBarricades.push({ col, row });
    this.invalidateBoardCaches();
    this.repathActiveCreeps();
    this.emitParticles(col + 0.5, row + 0.5, '#60a5fa', 12, 2.0);
    gameAudio.playPlaceHero();
    this.setStatus('Arcane Barricade raised — Dire creep route updated!');
    return true;
  }

  public pullNeutralCamp(col: number, row: number): boolean {
    if (this.phase !== 'playing') return false;
    const camp = this.neutralCamps.find((c) => c.col === col && c.row === row);
    if (!camp || camp.active || camp.cooldown > 0) return false;
    const lanes = this.getEffectiveLanes();
    const lane = lanes[0];
    let bestWpIdx = 1;
    let bestDist = Infinity;
    for (let k = 1; k < lane.length; k++) {
      const d = Math.hypot(lane[k].col - col, lane[k].row - row);
      if (d < bestDist) {
        bestDist = d;
        bestWpIdx = k;
      }
    }
    const spawnPt = lane[Math.max(0, bestWpIdx - 1)];
    camp.cooldown = 28;
    const hpScale = 1 + Math.max(0, this.wave) * 0.25;
    for (let k = 0; k < 2; k++) {
      const neutral = createCreepInstance(
        this.nextEntityId++,
        k === 0 ? 'melee' : 'wolf',
        hpScale * 1.15,
        spawnPt.col + 0.5 + (k === 0 ? -0.15 : 0.15),
        spawnPt.row + 0.5,
        this.difficulty,
        0,
      );
      neutral.name = k === 0 ? 'Neutral Hellbear' : 'Neutral Stalker';
      neutral.isNeutral = true;
      neutral.bounty = Math.round(neutral.bounty * 1.85);
      neutral.waypointIdx = bestWpIdx;
      this.creeps.push(neutral);
    }
    this.emitParticles(col + 0.5, row + 0.5, '#4ade80', 14, 2.2);
    gameAudio.playWaveHorn();
    this.setStatus('Neutral Camp pulled! Defeat bonus creeps for extra gold & XP.');
    return true;
  }

  private tryCollectRuneAt(x: number, y: number): boolean {
    for (let i = this.mapRunes.length - 1; i >= 0; i--) {
      const rune = this.mapRunes[i];
      if (Math.hypot(rune.x - x, rune.y - y) <= 0.72) {
        this.mapRunes.splice(i, 1);
        this.applyRuneEffect(rune);
        return true;
      }
    }
    return false;
  }

  private applyRuneEffect(rune: MapRune) {
    this.emitParticles(rune.x, rune.y, rune.color, 18, 2.8);
    if (rune.type === 'bounty') {
      const bonus = 45 + this.wave * 8;
      this.gold += bonus;
      this.totalEarnedGold += bonus;
      recordWaveGold(this.goldByWave, Math.max(1, this.wave), 'bonus', bonus);
      gameAudio.playGold();
      this.setStatus(`Bounty Rune collected (+${bonus}g)!`);
    } else if (rune.type === 'double_damage') {
      this.activeRuneBuffs.doubleDamage = 12;
      gameAudio.playUpgrade();
      this.setStatus('Double Damage Rune (+50% Hero DMG for 12s)!');
    } else if (rune.type === 'haste') {
      this.activeRuneBuffs.haste = 12;
      gameAudio.playUpgrade();
      this.setStatus('Haste Rune (+45% Attack Speed for 12s)!');
    } else if (rune.type === 'arcane') {
      this.activeRuneBuffs.arcane = 14;
      gameAudio.playUpgrade();
      this.setStatus('Arcane Rune (-45% Ultimate CDs for 14s)!');
    } else if (rune.type === 'regen') {
      this.ancientHp = Math.min(this.maxAncientHp, this.ancientHp + 2);
      gameAudio.playLevelUp(2);
      this.setStatus('Regen Rune restored +2 Ancient HP!');
    }
  }

  private tryCollectRoshanDropAt(x: number, y: number): boolean {
    for (let i = this.roshanDrops.length - 1; i >= 0; i--) {
      const drop = this.roshanDrops[i];
      if (Math.hypot(drop.x - x, drop.y - y) <= 0.8) {
        this.roshanDrops.splice(i, 1);
        this.applyRoshanDrop(drop);
        return true;
      }
    }
    return false;
  }

  private applyRoshanDrop(drop: RoshanDrop) {
    this.emitParticles(drop.x, drop.y, drop.color, 22, 3.2);
    if (drop.type === 'aegis') {
      this.aegisCharges += 1;
      gameAudio.playLevelUp(3);
      this.setStatus('Picked up Aegis of the Immortal (Saves Ancient from fatal breach)!');
    } else if (drop.type === 'cheese') {
      this.ancientHp = Math.min(this.maxAncientHp, this.ancientHp + 5);
      this.gold += 80;
      gameAudio.playGold();
      this.setStatus('Roshan Cheese consumed (+5 Ancient HP & +80g)!');
    } else {
      this.spellCooldowns = { laguna: 0, frost_nova: 0, glyph: 0, voodoo_hex: 0 };
      for (const t of this.towers) t.ultCooldown = 0;
      gameAudio.playUpgrade();
      this.setStatus('Refresher Shard refreshed all Spells & Hero Ultimates!');
    }
  }

  public pickPerk(perkId: PerkId): boolean {
    if (!this.pendingPerkChoices || !this.pendingPerkChoices.includes(perkId)) return false;
    this.pendingPerkChoices = null;
    if (!this.activePerks.includes(perkId)) {
      this.activePerks.push(perkId);
    }
    const def = PERK_BY_ID[perkId];
    if (perkId === 'greed_bank') {
      this.gold += 120;
      this.totalEarnedGold += 120;
      recordWaveGold(this.goldByWave, Math.max(1, this.wave), 'bonus', 120);
      gameAudio.playGold();
    } else if (perkId === 'ancient_ward') {
      this.ancientHp = Math.min(this.maxAncientHp, this.ancientHp + 3);
      this.aegisCharges += 1;
      gameAudio.playLevelUp(2);
    } else {
      gameAudio.playUpgrade();
    }
    this.setStatus(`Citadel Perk Active: ${def.name}!`, 2.6);
    return true;
  }

  public investCitadelCaravan(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.caravanCount >= MAX_CARAVAN_STACKS) {
      this.setStatus(`Max Citadel Caravans reached (${MAX_CARAVAN_STACKS}/${MAX_CARAVAN_STACKS}).`);
      return false;
    }
    if (!canAfford(this.gold, CARAVAN_COST)) {
      this.setStatus(`Need ${CARAVAN_COST}g to commission a Citadel Caravan.`);
      return false;
    }
    this.gold -= CARAVAN_COST;
    this.caravanCount += 1;
    gameAudio.playGold();
    this.setStatus(
      `Citadel Caravan ${this.caravanCount}/${MAX_CARAVAN_STACKS} deployed (+${this.caravanCount * CARAVAN_INCOME_PER_STACK}g/wave)!`,
    );
    return true;
  }

  public sendMercenaryWave(kind: MercenarySendId): boolean {
    if (this.phase !== 'playing') return false;
    if (this.mercenarySendCooldown > 0) {
      this.setStatus(`Bounty Send ready in ${this.mercenarySendCooldown.toFixed(1)}s.`);
      return false;
    }
    this.mercenarySendCooldown = MERCENARY_SEND_COOLDOWN;
    const lanes = this.getEffectiveLanes();
    const lane = lanes[0];
    const start = lane[0];
    const hpScale = 1 + Math.max(0, this.wave) * 0.2;
    const count = kind === 'treasure_courier' ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const c = createCreepInstance(
        this.nextEntityId++,
        kind === 'treasure_courier' ? 'wolf' : 'melee',
        hpScale,
        start.col + 0.5,
        start.row + 0.5,
        this.difficulty,
        0,
      );
      c.name = kind === 'treasure_courier' ? 'Golden Courier' : 'Bounty Raider';
      c.bounty = kind === 'treasure_courier' ? 52 + this.wave * 6 : 32 + this.wave * 4;
      c.isNeutral = true;
      this.creeps.push(c);
    }
    gameAudio.playWaveHorn();
    this.setStatus(
      kind === 'treasure_courier'
        ? 'Golden Couriers dispatched — slay them for huge bounties!'
        : 'Bounty Raiders dispatched — intercept for +gold & XP!',
    );
    return true;
  }

  public toggleEnrageNextWave(): boolean {
    this.enrageNextWave = !this.enrageNextWave;
    this.setStatus(
      this.enrageNextWave
        ? 'Next Wave Enraged: +45% Dire HP & +15% Speed for +55% Gold & XP!'
        : 'Wave Enrage cancelled.',
    );
    return this.enrageNextWave;
  }

  public toggleSandboxMode(): boolean {
    this.sandboxMode = !this.sandboxMode;
    this.setStatus(
      this.sandboxMode ? 'Sandbox Testing Mode Enabled.' : 'Sandbox Testing Mode Disabled.',
    );
    return this.sandboxMode;
  }

  public sandboxAddGold(amount = 1000): boolean {
    if (!this.sandboxMode) return false;
    this.gold += amount;
    gameAudio.playGold();
    this.setStatus(`Sandbox: +${amount}g granted.`);
    return true;
  }

  public sandboxResetCooldowns(): boolean {
    if (!this.sandboxMode) return false;
    this.spellCooldowns = { laguna: 0, frost_nova: 0, glyph: 0, voodoo_hex: 0 };
    this.vanguardCooldown = 0;
    this.mercenarySendCooldown = 0;
    for (const t of this.towers) t.ultCooldown = 0;
    this.setStatus('Sandbox: All Spell & Hero Ultimate cooldowns reset.');
    return true;
  }

  public sandboxSpawnCreep(type: CreepType): boolean {
    if (!this.sandboxMode || this.phase !== 'playing') return false;
    const lanes = this.getEffectiveLanes();
    const start = lanes[0][0];
    const hpScale = 1 + Math.max(0, this.wave) * 0.25;
    const c = createCreepInstance(
      this.nextEntityId++,
      type,
      hpScale,
      start.col + 0.5,
      start.row + 0.5,
      this.difficulty,
      0,
    );
    this.creeps.push(c);
    return true;
  }

  public toggleMutator(mutatorId: ChallengeMutatorId): boolean {
    if (!VALID_MUTATORS.has(mutatorId)) return false;
    const idx = this.activeMutators.indexOf(mutatorId);
    if (idx >= 0) {
      this.activeMutators.splice(idx, 1);
    } else {
      this.activeMutators.push(mutatorId);
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTATORS_KEY, JSON.stringify(this.activeMutators));
      } catch {
        // ignore storage errors
      }
    }
    this.invalidateBoardCaches();
    return idx < 0;
  }

  public toggleFavoriteStage(stageId: StageId): boolean {
    const idx = this.favoriteStages.indexOf(stageId);
    if (idx >= 0) {
      this.favoriteStages.splice(idx, 1);
    } else {
      this.favoriteStages.push(stageId);
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(FAVORITE_STAGES_KEY, JSON.stringify(this.favoriteStages));
      } catch {
        // ignore storage errors
      }
    }
    return idx < 0;
  }

  public setReducedMotion(enabled: boolean): boolean {
    this.reducedMotion = enabled;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(REDUCED_MOTION_KEY, enabled ? '1' : '0');
      } catch {
        // ignore storage errors
      }
    }
    return this.reducedMotion;
  }

  public setColorblindMode(enabled: boolean): boolean {
    this.colorblindMode = enabled;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(COLORBLIND_KEY, enabled ? '1' : '0');
      } catch {
        // ignore storage errors
      }
    }
    return this.colorblindMode;
  }

  public persistSavedRun(): SavedRunSummary | null {
    if (this.phase !== 'playing' && this.phase !== 'paused') return null;
    const mode = this.getMode();
    const summary: SavedRunSummary = {
      stageId: this.stageId,
      gameMode: this.gameMode,
      difficulty: this.difficulty,
      wave: this.wave,
      totalWaves: this.endlessMode ? Math.max(20, this.wave) : mode.totalWaves,
      ancientHp: Math.round(this.ancientHp),
      gold: Math.round(this.gold),
      savedAt: Date.now(),
      mutators: [...this.activeMutators],
    };
    const payload: PersistedRunPayload = {
      summary,
      endlessMode: this.endlessMode,
      towers: this.towers.map((t) => ({ ...t, items: [...t.items], activeSynergies: [...t.activeSynergies] })),
      choppedTrees: Array.from(this.choppedTrees),
      mazeBarricades: this.mazeBarricades.map((b) => ({ ...b })),
      mutators: [...this.activeMutators],
      activePerks: [...this.activePerks],
      aegisCharges: this.aegisCharges,
      enrageNextWave: this.enrageNextWave,
      caravanCount: this.caravanCount,
      goldByWave: this.goldByWave.map((g) => ({ ...g })),
      score: Math.round(this.score),
      kills: this.kills,
      elapsedSeconds: Math.round(this.elapsedSeconds),
    };
    this.savedRunSummary = summary;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(SAVED_RUN_KEY, JSON.stringify(payload));
      } catch {
        // ignore storage errors
      }
    }
    return summary;
  }

  public resumeSavedRun(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const raw = window.localStorage.getItem(SAVED_RUN_KEY);
      if (!raw) return false;
      const payload = JSON.parse(raw) as PersistedRunPayload;
      if (!payload?.summary || !(payload.summary.stageId in STAGE_BY_ID)) return false;

      this.setStage(payload.summary.stageId);
      this.setGameMode(payload.summary.gameMode);
      this.setDifficulty(payload.summary.difficulty);
      this.activeMutators = Array.isArray(payload.mutators)
        ? payload.mutators.filter((m) => VALID_MUTATORS.has(m))
        : [];
      this.resetMatch(true);

      this.gold = payload.summary.gold;
      this.ancientHp = Math.max(1, payload.summary.ancientHp);
      this.wave = payload.summary.wave;
      this.endlessMode = Boolean(payload.endlessMode);
      this.score = payload.score ?? 0;
      this.kills = payload.kills ?? 0;
      this.elapsedSeconds = payload.elapsedSeconds ?? 0;
      this.aegisCharges = payload.aegisCharges ?? 0;
      this.enrageNextWave = Boolean(payload.enrageNextWave);
      this.caravanCount = payload.caravanCount ?? 0;
      this.activePerks = Array.isArray(payload.activePerks) ? [...payload.activePerks] : [];
      this.choppedTrees = new Set(Array.isArray(payload.choppedTrees) ? payload.choppedTrees : []);
      this.mazeBarricades = Array.isArray(payload.mazeBarricades)
        ? payload.mazeBarricades.map((b) => ({ ...b }))
        : [];
      if (Array.isArray(payload.goldByWave)) {
        this.goldByWave = payload.goldByWave.map((g) => ({ ...g }));
      }
      this.towers = (payload.towers ?? []).map((t) => ({
        ...t,
        items: [...(t.items ?? [])],
        activeSynergies: [...(t.activeSynergies ?? [])],
        activeTargetId: null,
      }));
      this.towerById.clear();
      let maxId = this.nextEntityId;
      for (const t of this.towers) {
        this.towerById.set(t.id, t);
        if (t.id >= maxId) maxId = t.id + 1;
      }
      this.nextEntityId = maxId;
      this.rebuildTowerSpatialIndex();
      this.invalidateBoardCaches();
      this.refreshSynergies();
      this.setStatus(`Resumed Wave ${this.wave} Defense!`, 2.6);
      return true;
    } catch {
      return false;
    }
  }

  public discardSavedRun() {
    this.savedRunSummary = null;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(SAVED_RUN_KEY);
      } catch {
        // ignore
      }
    }
  }

  public sellSelectedTower(): boolean {
    const mode = this.getMode();
    if (!mode.allowSelling) {
      this.setStatus(`Selling heroes is locked in ${mode.name}.`);
      return false;
    }
    const idx = this.towers.findIndex((t) => t.id === this.selectedTowerId);
    if (idx === -1) return false;
    const tower = this.towers[idx];
    const hero = HERO_BY_ID[tower.heroId];
    const refund = getSellValue(
      hero,
      tower.level,
      tower.items,
      Boolean(tower.hasScepter),
      Boolean(tower.hasShard),
      Boolean(tower.hasMoonShard),
    );
    this.gold += refund;
    this.towers.splice(idx, 1);
    this.towerById.delete(tower.id);
    this.towerByCoord.delete(`${tower.col},${tower.row}`);
    this.selectedTowerId = null;
    this.refreshSynergies();
    if (this.isOpenMazing()) {
      this.invalidateBoardCaches();
      this.repathActiveCreeps();
    }
    this.emitParticles(tower.col + 0.5, tower.row + 0.5, '#fbbf24', 10, 1.8);
    gameAudio.playGold();
    this.setStatus(`Dismissed ${hero.name} (+${refund}g).`);
    return true;
  }

  public setSelectedTowerPriority(priority: TargetPriority): boolean {
    const tower = this.getTowerById(this.selectedTowerId);
    if (!tower) return false;
    tower.targetPriority = priority;
    return true;
  }

  public cycleSelectedTowerPriority(): TargetPriority | null {
    const tower = this.getTowerById(this.selectedTowerId);
    if (!tower) return null;
    const order: TargetPriority[] = ['first', 'last', 'strong', 'close', 'shielded', 'stealth'];
    const idx = order.indexOf(tower.targetPriority);
    const next = order[(idx + 1) % order.length];
    tower.targetPriority = next;
    return next;
  }

  private queueWaveSpawns(waveNumber: number, gameMode: GameModeId) {
    const plan = createWavePlan(waveNumber, gameMode);
    const enraged = this.enrageNextWave;
    if (enraged) this.enrageNextWave = false;
    for (const entry of plan) {
      for (let i = 0; i < entry.count; i++) {
        this.pendingSpawns.push({
          type: entry.type,
          hpScale: entry.hpScale,
          delay: entry.interval,
          isEnraged: enraged,
        });
      }
    }
  }

  public startNextWave(): boolean {
    if (this.phase !== 'playing') return false;
    const mode = this.getMode();
    if (this.waveActive || (!this.endlessMode && this.wave >= mode.totalWaves)) return false;

    const earlyBonus =
      mode.allowWaveBonusGold && !mode.continuousWaves && this.nextWaveTimer > 0.2
        ? Math.max(2, Math.round(this.nextWaveTimer * 1.5))
        : 0;
    this.nextWaveTimer = 0;
    this.apopalypseGapTimer = 0;
    this.wave += 1;
    this.waveActive = true;
    for (const t of this.towers) {
      t.blinkUsedThisWave = false;
    }

    if (earlyBonus > 0) {
      this.gold += earlyBonus;
      this.score += earlyBonus * 2;
      this.careerProgress.lifetimeGoldEarned += earlyBonus;
      this.totalEarnedGold += earlyBonus;
      recordWaveGold(this.goldByWave, this.wave, 'bonus', earlyBonus);
      gameAudio.playGold();
    }

    this.pendingSpawns = [];
    this.pendingSpawnCursor = 0;
    this.queueWaveSpawns(this.wave, this.gameMode);
    this.spawnTimer = 0.15;
    gameAudio.playWaveHorn();

    const isBossWave =
      mode.bossEveryWave ||
      this.wave === 5 ||
      this.wave === 10 ||
      (mode.id === 'iron' && this.wave === 8) ||
      (this.endlessMode && this.wave % 5 === 0);
    this.setStatus(
      isBossWave
        ? `Wave ${this.wave}: Roshan Approaches!${earlyBonus > 0 ? ` (+${earlyBonus}g Early)` : ''}`
        : `Wave ${this.wave} Incoming${earlyBonus > 0 ? ` · +${earlyBonus}g Early` : ''}`,
      2.6,
    );
    if (this.wave > this.careerProgress.highestWave) {
      this.careerProgress.highestWave = this.wave;
      this.evaluateAndPersistAchievements(true);
    }
    return true;
  }

  public step(rawDt: number) {
    const clampedDt = Math.min(Math.max(rawDt, 0), 0.05);

    if (this.statusMessageTimer > 0) {
      this.statusMessageTimer -= clampedDt;
      if (this.statusMessageTimer <= 0) {
        this.statusMessage = null;
      }
    }

    if (this.recentLevelUp) {
      this.recentLevelUp.remainingSec -= clampedDt;
      if (this.recentLevelUp.remainingSec <= 0) {
        this.recentLevelUp = null;
      }
    }

    for (const t of this.towers) {
      if (t.levelUpTimer > 0) {
        t.levelUpTimer = Math.max(0, t.levelUpTimer - clampedDt);
      }
    }

    // Visual decay (particles, trauma, floating text) continues smoothly even during hitstop
    this.trauma = Math.max(0, this.trauma - clampedDt * 1.9);
    this.updateVisualEffects(clampedDt);

    if (this.phase !== 'playing') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - clampedDt);
      return;
    }

    const simDt = clampedDt * this.speedMultiplier;
    this.elapsedSeconds += simDt;

    // Cooldowns & world buff timers
    const spellRate = this.activePerks.includes('arcane_surge') ? 1.22 : 1;
    this.spellCooldowns.laguna = Math.max(0, this.spellCooldowns.laguna - simDt * spellRate);
    this.spellCooldowns.frost_nova = Math.max(0, this.spellCooldowns.frost_nova - simDt * spellRate);
    this.spellCooldowns.glyph = Math.max(0, this.spellCooldowns.glyph - simDt * spellRate);
    this.spellCooldowns.voodoo_hex = Math.max(0, this.spellCooldowns.voodoo_hex - simDt * spellRate);
    this.glyphActiveTimer = Math.max(0, this.glyphActiveTimer - simDt);
    this.vanguardCooldown = Math.max(0, this.vanguardCooldown - simDt);
    this.mercenarySendCooldown = Math.max(0, this.mercenarySendCooldown - simDt);
    this.activeRuneBuffs.doubleDamage = Math.max(0, this.activeRuneBuffs.doubleDamage - simDt);
    this.activeRuneBuffs.haste = Math.max(0, this.activeRuneBuffs.haste - simDt);
    this.activeRuneBuffs.arcane = Math.max(0, this.activeRuneBuffs.arcane - simDt);

    for (const camp of this.neutralCamps) {
      if (!camp.active && camp.cooldown > 0) {
        camp.cooldown = Math.max(0, camp.cooldown - simDt);
      }
    }

    // Expire Map Runes & Roshan Drops
    for (let i = this.mapRunes.length - 1; i >= 0; i--) {
      this.mapRunes[i].life -= simDt;
      if (this.mapRunes[i].life <= 0) this.mapRunes.splice(i, 1);
    }
    for (let i = this.roshanDrops.length - 1; i >= 0; i--) {
      this.roshanDrops[i].life -= simDt;
      if (this.roshanDrops[i].life <= 0) this.roshanDrops.splice(i, 1);
    }

    // Spawn River / Lane Power Runes periodically during active waves
    if (this.waveActive) {
      this.runeSpawnTimer -= simDt;
      if (this.runeSpawnTimer <= 0 && this.mapRunes.length < 2) {
        this.runeSpawnTimer = 18;
        this.spawnRandomMapRune();
      }
    }

    const mode = this.getMode();
    const lanes = this.getEffectiveLanes();

    // Update Vanguard Guardians & mark blocked creeps
    this.blockedCreepIds.clear();
    for (let gIdx = this.guardians.length - 1; gIdx >= 0; gIdx--) {
      const g = this.guardians[gIdx];
      g.life -= simDt;
      g.attackCooldown = Math.max(0, g.attackCooldown - simDt);
      if (g.life <= 0 || g.hp <= 0) {
        this.guardians.splice(gIdx, 1);
        continue;
      }
      let engaged = 0;
      for (let cIdx = 0; cIdx < this.creeps.length && engaged < 2; cIdx++) {
        const c = this.creeps[cIdx];
        if (c.dead || c.reachedEnd) continue;
        if (Math.hypot(c.x - g.x, c.y - g.y) <= 0.72) {
          this.blockedCreepIds.add(c.id);
          g.blockingCreepId = c.id;
          engaged += 1;
          g.hp -= Math.max(6, c.ancientDamage * 7) * simDt;
          if (g.attackCooldown <= 0) {
            g.attackCooldown = 0.85;
            this.damageCreep(c, g.damage, false, null, { hitSource: 'tower', rawDamage: g.damage });
          }
        }
      }
      if (engaged === 0) g.blockingCreepId = null;
    }

    // Inter-wave countdown -> auto-spawn next enemy wave at 0 (pause countdown while drafting perk)
    if (
      !this.waveActive &&
      this.pendingPerkChoices === null &&
      this.nextWaveTimer > 0 &&
      (this.endlessMode || this.wave < mode.totalWaves)
    ) {
      this.nextWaveTimer = Math.max(0, this.nextWaveTimer - simDt);
      if (this.nextWaveTimer <= 0) {
        this.startNextWave();
      }
    }

    // Spawner (O(1) cursor queue)
    if (this.waveActive && this.getPendingSpawnCount() > 0) {
      this.spawnTimer -= simDt;
      if (this.spawnTimer <= 0) {
        const next = this.pendingSpawns[this.pendingSpawnCursor++];
        if (this.pendingSpawnCursor >= this.pendingSpawns.length) {
          this.pendingSpawns.length = 0;
          this.pendingSpawnCursor = 0;
          if (mode.continuousWaves && (this.endlessMode || this.wave < mode.totalWaves)) {
            this.apopalypseGapTimer = 2.4;
          }
        }
        const routeIdx = this.spawnLaneCursor % lanes.length;
        this.spawnLaneCursor += 1;
        const start = lanes[routeIdx][0];
        const spawned = createCreepInstance(
          this.nextEntityId++,
          next.type,
          next.hpScale,
          start.col + 0.5,
          start.row + 0.5,
          this.difficulty,
          routeIdx,
        );
        if (next.isEnraged) {
          spawned.isEnraged = true;
          spawned.maxHp = Math.round(spawned.maxHp * 1.45);
          spawned.hp = spawned.maxHp;
          spawned.displayHp = spawned.maxHp;
          spawned.speed = Number((spawned.speed * 1.15).toFixed(2));
          spawned.bounty = Math.round(spawned.bounty * 1.55);
        }
        if (this.activeMutators.includes('half_gold')) {
          spawned.bounty = Math.max(1, Math.round(spawned.bounty * 0.8));
        }
        if (this.activeMutators.includes('swift_dire')) {
          spawned.speed = Number((spawned.speed * 1.25).toFixed(2));
        }
        if (
          this.activeMutators.includes('double_boss_hp') &&
          (spawned.type === 'roshan' || spawned.type === 'siege')
        ) {
          spawned.maxHp = Math.round(spawned.maxHp * 1.75);
          spawned.hp = spawned.maxHp;
          spawned.displayHp = spawned.maxHp;
          if (spawned.shieldHp > 0) {
            spawned.shieldHp = Math.round(spawned.shieldHp * 1.75);
            spawned.maxShieldHp = spawned.shieldHp;
          }
        }
        this.creeps.push(spawned);
        this.spawnTimer = next.delay;
      }
    } else if (
      mode.continuousWaves &&
      this.waveActive &&
      this.getPendingSpawnCount() === 0 &&
      (this.endlessMode || this.wave < mode.totalWaves) &&
      this.apopalypseGapTimer > 0
    ) {
      // Apopalypse Rush streams next wave automatically without waiting for stragglers
      this.apopalypseGapTimer = Math.max(0, this.apopalypseGapTimer - simDt);
      if (this.apopalypseGapTimer <= 0) {
        const mastery = this.getMasteryBonuses();
        const clearBonus = mode.allowWaveBonusGold
          ? scaleWaveClearBonus(this.wave, this.difficulty)
          : 0;
        const interestBonus =
          mode.allowWaveBonusGold && mastery.interestPct > 0
            ? calculateInterestGold(this.gold, mastery.interestPct)
            : 0;
        const waveBonus = clearBonus + interestBonus;
        if (waveBonus > 0) {
          this.gold += waveBonus;
          this.score += waveBonus * 2;
          this.careerProgress.lifetimeGoldEarned += waveBonus;
          this.totalEarnedGold += waveBonus;
          recordWaveGold(this.goldByWave, this.wave, 'bonus', waveBonus);
        }
        this.wave += 1;
        this.queueWaveSpawns(this.wave, this.gameMode);
        this.spawnTimer = 0.2;
        gameAudio.playWaveHorn();
        this.setStatus(`Apopalypse Wave ${this.wave} Streaming!`, 2.2);
        if (this.wave > this.careerProgress.highestWave) {
          this.careerProgress.highestWave = this.wave;
          this.evaluateAndPersistAchievements(true);
        }
      }
    }

    // Update creeps
    this.updateCreeps(simDt);

    // Single pass: refresh O(1) creep index & reusable living creeps buffer
    this.creepById.clear();
    this.livingCreepsBuffer.length = 0;
    for (let i = 0; i < this.creeps.length; i++) {
      const c = this.creeps[i];
      if (!c.dead) {
        this.creepById.set(c.id, c);
        if (!c.reachedEnd) {
          this.livingCreepsBuffer.push(c);
        }
      }
    }

    // Update towers using pre-filtered living creeps buffer
    this.updateTowers(simDt);

    // Update projectiles
    this.updateProjectiles(simDt);

    // Post-combat single pass: aggregate living count + boss summary
    let livingCreepCount = 0;
    let bossHpDigest = 0;
    let bossArmorShred = 0;
    let selectedCreepStillAlive = false;
    for (let i = 0; i < this.creeps.length; i++) {
      const c = this.creeps[i];
      if (!c.dead && !c.reachedEnd) {
        livingCreepCount += 1;
        if (c.id === this.selectedCreepId) {
          selectedCreepStillAlive = true;
        }
        if (c.type === 'roshan') {
          bossHpDigest += Math.round(c.hp);
          if (c.armorShred > bossArmorShred) bossArmorShred = c.armorShred;
        }
      }
    }
    if (this.selectedCreepId !== null && !selectedCreepStillAlive) {
      this.selectedCreepId = null;
    }
    this.livingCreepCount = livingCreepCount;
    this.bossHpDigest = bossHpDigest;
    this.bossArmorShred = bossArmorShred;

    const pendingSpawnsCount = this.getPendingSpawnCount();

    // Wave completion check (zero-allocation)
    if (this.waveActive && pendingSpawnsCount === 0 && livingCreepCount === 0) {
      this.waveActive = false;
      this.apopalypseGapTimer = 0;
      const mastery = this.getMasteryBonuses();
      const clearBonus = mode.allowWaveBonusGold
        ? scaleWaveClearBonus(this.wave, this.difficulty)
        : 0;
      const interestBonus =
        mode.allowWaveBonusGold && mastery.interestPct > 0
          ? calculateInterestGold(this.gold, mastery.interestPct)
          : 0;
      const caravanBonus = mode.allowWaveBonusGold
        ? this.caravanCount * CARAVAN_INCOME_PER_STACK
        : 0;
      const totalBonus = clearBonus + interestBonus + caravanBonus;

      if (totalBonus > 0) {
        this.gold += totalBonus;
        this.score += totalBonus * 2;
        this.careerProgress.lifetimeGoldEarned += totalBonus;
        this.totalEarnedGold += totalBonus;
        recordWaveGold(this.goldByWave, this.wave, 'bonus', totalBonus);
        gameAudio.playGold();
      }
      this.evaluateAndPersistAchievements(true);
      if (this.endlessMode || this.wave < mode.totalWaves) {
        this.nextWaveDuration = mode.continuousWaves
          ? 2.4
          : this.autoWave
            ? 1.8
            : INTER_WAVE_COUNTDOWN_SECONDS;
        this.nextWaveTimer = this.nextWaveDuration;

        // Milestone Rogue-lite Perk Draft at Waves 3, 6, 9 (and every 4 Endless waves)
        if (
          !this.pendingPerkChoices &&
          (this.wave === 3 ||
            this.wave === 6 ||
            this.wave === 9 ||
            (this.endlessMode && this.wave > 10 && this.wave % 4 === 0))
        ) {
          const choices = pickPerkDraftChoices(this.activePerks, 3);
          if (choices.length > 0) {
            this.pendingPerkChoices = choices;
          }
        }

        // Auto-save run state between waves
        this.persistSavedRun();

        if (interestBonus > 0 || caravanBonus > 0) {
          const extras: string[] = [];
          if (interestBonus > 0) extras.push(`+${interestBonus}g Interest`);
          if (caravanBonus > 0) extras.push(`+${caravanBonus}g Caravan`);
          this.setStatus(`Wave ${this.wave} Cleared! +${clearBonus}g (${extras.join(' · ')})`);
        } else if (clearBonus > 0) {
          this.setStatus(`Wave ${this.wave} Cleared! +${clearBonus}g Bonus`);
        } else {
          this.setStatus(`Wave ${this.wave} Cleared! (${mode.shortName} · No Bonus)`);
        }
      }
    }

    // Outcome check
    const outcome = checkOutcome({
      ancientHp: this.ancientHp,
      wave: this.wave,
      totalWaves: mode.totalWaves,
      endlessMode: this.endlessMode,
      waveActive: this.waveActive,
      livingCreepsCount: livingCreepCount,
      pendingSpawnsCount,
    });

    if (outcome === 'victory') {
      this.discardSavedRun();
      this.score += this.ancientHp * 50 + this.gold;
      this.saveBestScore();
      const finalScore = Math.round(this.score);
      this.completedStages[this.stageId] = Math.max(
        this.completedStages[this.stageId] ?? 0,
        finalScore,
      );
      const stars = computeEarnedStars(this.ancientHp, this.maxAncientHp);
      this.earnedStars = stars;
      this.stageStars[this.stageId] = Math.max(this.stageStars[this.stageId] ?? 0, stars);
      const existingModes = this.clearedModesByStage[this.stageId] ?? [];
      if (!existingModes.includes(this.gameMode)) {
        this.clearedModesByStage[this.stageId] = [...existingModes, this.gameMode];
      }
      const mutatorBonus = computeMutatorShardBonus(this.activeMutators);
      this.masteryShards += 3 + mutatorBonus;
      this.persistMastery();

      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            COMPLETED_STAGES_KEY,
            JSON.stringify(this.completedStages),
          );
          window.localStorage.setItem(STAGE_STARS_KEY, JSON.stringify(this.stageStars));
          window.localStorage.setItem(
            CLEARED_MODES_KEY,
            JSON.stringify(this.clearedModesByStage),
          );
        } catch {
          // ignore storage quota errors
        }
      }
      this.careerProgress.totalVictories += 1;
      this.evaluateAndPersistAchievements(true);
      this.phase = 'victory';
      gameAudio.playVictory(stars);
    } else if (outcome === 'gameover') {
      this.discardSavedRun();
      this.saveBestScore();
      this.evaluateAndPersistAchievements(true);
      this.phase = 'gameover';
      gameAudio.playDefeat();
    }
  }

  private spawnRandomMapRune() {
    const grid = this.getEffectiveGrid();
    const spots: GridCoord[] = [];
    for (let r = 1; r < GRID_ROWS - 1; r++) {
      for (let c = 1; c < GRID_COLS - 1; c++) {
        if (grid[r]?.[c] === 'river' || grid[r]?.[c] === 'lane') {
          spots.push({ col: c, row: r });
        }
      }
    }
    if (spots.length === 0) return;
    const spot = spots[Math.floor(Math.random() * spots.length)];
    const types: RuneType[] = ['bounty', 'double_damage', 'haste', 'arcane', 'regen'];
    const type = types[Math.floor(Math.random() * types.length)];
    const meta = RUNE_META[type];
    this.mapRunes.push({
      id: this.nextEntityId++,
      type,
      label: meta.label,
      color: meta.color,
      x: spot.col + 0.5,
      y: spot.row + 0.5,
      life: 24,
      maxLife: 24,
    });
  }

  private saveBestScore() {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      }
    }
  }

  private advanceCreepAlongLane(creep: Creep, stepDist: number): boolean {
    const lanes = this.getEffectiveLanes();
    const lane = lanes[creep.routeIdx] ?? lanes[0];
    let remaining = stepDist;

    while (remaining > 0) {
      const wp = lane[creep.waypointIdx];
      if (!wp) {
        return true; // Reached Ancient
      }
      const targetX = wp.col + 0.5;
      const targetY = wp.row + 0.5;
      const dx = targetX - creep.x;
      const dy = targetY - creep.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001) {
        creep.angle = Math.atan2(dy, dx);
      }
      if (dist <= remaining) {
        creep.x = targetX;
        creep.y = targetY;
        creep.waypointIdx += 1;
        remaining -= dist;
      } else {
        creep.x += (dx / dist) * remaining;
        creep.y += (dy / dist) * remaining;
        remaining = 0;
      }
    }

    return !lane[creep.waypointIdx];
  }

  private updateCreeps(dt: number) {
    const healRadiusSq = 1.65 * 1.65;
    const roarRadiusSq = 2.2 * 2.2;
    const slamSilenceRadiusSq = 2.35 * 2.35;

    for (let i = this.creeps.length - 1; i >= 0; i--) {
      const c = this.creeps[i];
      if (c.hitFlashTimer > 0) c.hitFlashTimer = Math.max(0, c.hitFlashTimer - dt);
      if (c.displayHp === undefined) {
        c.displayHp = c.hp;
      } else if (c.displayHp > c.hp) {
        c.displayHp = Math.max(c.hp, c.displayHp - c.maxHp * 0.95 * dt);
      } else {
        c.displayHp = c.hp;
      }

      if (c.dead) {
        c.koTimer -= dt;
        if (c.koTimer <= 0) {
          const last = this.creeps.pop()!;
          if (i < this.creeps.length) this.creeps[i] = last;
        }
        continue;
      }

      c.timeSinceHit += dt;
      if (c.evadeCooldown > 0) c.evadeCooldown = Math.max(0, c.evadeCooldown - dt);
      if (c.hexTimer > 0) c.hexTimer = Math.max(0, c.hexTimer - dt);
      if (c.phaseTimer > 0) c.phaseTimer = Math.max(0, c.phaseTimer - dt);

      if (c.frenzyTimer > 0) {
        c.frenzyTimer = Math.max(0, c.frenzyTimer - dt);
        if (c.frenzyTimer <= 0 && c.fortifyTimer <= 0) {
          c.bonusArmor = 0;
        }
      }
      if (c.fortifyTimer > 0) {
        c.fortifyTimer = Math.max(0, c.fortifyTimer - dt);
        if (c.fortifyTimer <= 0 && c.frenzyTimer <= 0) {
          c.bonusArmor = 0;
        }
      }

      if (c.slowTimer > 0) {
        c.slowTimer -= dt;
        if (c.slowTimer <= 0) c.slowFactor = 1;
      }

      if (c.poisonTimer && c.poisonTimer > 0 && c.poisonDps && c.poisonDps > 0) {
        c.poisonTimer = Math.max(0, c.poisonTimer - dt);
        const tickDmg = Math.max(1, Math.round(c.poisonDps * dt * 2)) * 0.5;
        if (tickDmg > 0) {
          c.hp -= tickDmg;
          if (c.hp <= 0) {
            this.damageCreep(c, 1, false, null, { hitSource: 'spell', spellLabel: 'VENOM', accentColor: '#22c55e' });
            continue;
          }
        }
      }

      if (c.stunTimer > 0) {
        c.stunTimer -= dt;
        continue;
      }

      if (this.blockedCreepIds.has(c.id)) {
        continue;
      }

      const skillsSuppressed = c.hexTimer > 0;
      let moveSpeed = c.speed * c.slowFactor;

      if (skillsSuppressed) {
        moveSpeed *= 0.88;
      } else if (c.type === 'melee') {
        // Dire Ghoul: Unholy Regrow when out of combat + Frenzy speed surge
        if (c.timeSinceHit >= 1.35 && c.hp < c.maxHp) {
          c.hp = Math.min(c.maxHp, c.hp + c.maxHp * 0.055 * dt);
        }
        if (c.frenzyTimer > 0) {
          moveSpeed *= 1.35;
        }
      } else if (c.type === 'wolf') {
        // Night Stalker: Hunter's Sprint + Shadow Phase slow-immunity stride
        c.sprintTimer -= dt;
        if (c.sprintTimer <= 0) {
          c.sprintTimer = 3.0;
        } else if (c.sprintTimer > 1.9) {
          moveSpeed *= 1.55;
        }
        if (c.phaseTimer > 0) {
          c.slowTimer = 0;
          c.slowFactor = 1;
          moveSpeed = c.speed * 1.3;
        }
      } else if (c.type === 'siege') {
        // Dire Catapult: Periodic Iron Bastion (+5 bonus armor & reactive CC-immune shield)
        c.abilityTimer -= dt;
        if (c.abilityTimer <= 0) {
          c.abilityTimer = 5.2;
          c.fortifyTimer = 2.6;
          c.bonusArmor = 5;
          const shieldAmt = Math.round(c.maxHp * 0.28);
          c.shieldHp = Math.max(c.shieldHp, shieldAmt);
          c.maxShieldHp = Math.max(c.maxShieldHp, c.shieldHp);
          this.shockwaves.push({
            x: c.x,
            y: c.y,
            radius: 0.14,
            maxRadius: 0.95,
            color: '#60a5fa',
            life: 0.34,
            maxLife: 0.34,
          });
          this.pushFloatingText({
            x: c.x,
            y: c.y - c.radius - 0.34,
            vy: -0.95,
            text: 'FORTIFY!',
            color: '#93c5fd',
            kind: 'status',
            life: 0.72,
            maxLife: 0.72,
            scale: 0.9,
          });
        }
      } else if (c.type === 'acolyte') {
        // Necro Acolyte: Soul Mend AoE heal + Bone Ward shield on weakest ally
        c.abilityTimer -= dt;
        if (c.abilityTimer <= 0) {
          c.abilityTimer = 3.8;
          this.shockwaves.push({
            x: c.x,
            y: c.y,
            radius: 0.15,
            maxRadius: 1.5,
            color: '#34d399',
            life: 0.35,
            maxLife: 0.35,
          });
          let wardTarget: Creep | null = null;
          let lowestHpRatio = Infinity;
          for (let j = 0; j < this.creeps.length; j++) {
            const ally = this.creeps[j];
            if (ally.dead) continue;
            const dx = ally.x - c.x;
            const dy = ally.y - c.y;
            if (dx * dx + dy * dy <= healRadiusSq) {
              ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * 0.14));
              const ratio = ally.hp / Math.max(1, ally.maxHp);
              if (ratio < lowestHpRatio) {
                lowestHpRatio = ratio;
                wardTarget = ally;
              }
            }
          }
          if (wardTarget) {
            const wardAmt = Math.max(18, Math.round(wardTarget.maxHp * 0.18));
            wardTarget.shieldHp = Math.max(wardTarget.shieldHp, wardAmt);
            wardTarget.maxShieldHp = Math.max(wardTarget.maxShieldHp, wardTarget.shieldHp);
          }
        }
      } else if (c.type === 'roshan') {
        if (c.frenzyTimer > 0) {
          moveSpeed *= 1.2;
        }
        if (c.slamTelegraphTimer > 0) {
          c.slamTelegraphTimer -= dt;
          moveSpeed *= 0.35;
          if (c.slamTelegraphTimer <= 0) {
            this.trauma = Math.min(1, this.trauma + 0.28);
            this.shockwaves.push({
              x: c.x,
              y: c.y,
              radius: 0.25,
              maxRadius: 2.35,
              color: '#f59e0b',
              life: 0.48,
              maxLife: 0.48,
            });
            // Refresh Aegis Shell
            const aegisAmt = Math.round(c.maxHp * 0.2);
            c.shieldHp = Math.max(c.shieldHp, aegisAmt);
            c.maxShieldHp = Math.max(c.maxShieldHp, c.shieldHp);

            // Dispel slows & hasten nearby creeps
            for (let j = 0; j < this.creeps.length; j++) {
              const ally = this.creeps[j];
              if (ally.dead) continue;
              const dx = ally.x - c.x;
              const dy = ally.y - c.y;
              if (dx * dx + dy * dy <= roarRadiusSq) {
                ally.slowTimer = 0;
                ally.slowFactor = 1;
                ally.frenzyTimer = Math.max(ally.frenzyTimer, 1.8);
              }
            }

            // Kingdom Rush-style boss Tower Silence slam (disables nearby towers for 1.6s)
            for (let tIdx = 0; tIdx < this.towers.length; tIdx++) {
              const t = this.towers[tIdx];
              const dx = t.col + 0.5 - c.x;
              const dy = t.row + 0.5 - c.y;
              if (dx * dx + dy * dy <= slamSilenceRadiusSq) {
                t.disabledTimer = Math.max(t.disabledTimer, 1.6);
                this.emitParticles(t.col + 0.5, t.row + 0.5, '#ef4444', 8, 1.8);
                this.pushFloatingText({
                  x: t.col + 0.5,
                  y: t.row + 0.1,
                  vy: -0.85,
                  text: 'SILENCED!',
                  color: '#fca5a5',
                  kind: 'status',
                  life: 0.9,
                  maxLife: 0.9,
                  scale: 0.95,
                });
              }
            }
          }
        } else {
          c.abilityTimer -= dt;
          if (c.abilityTimer <= 0) {
            c.abilityTimer = 5.5;
            c.slamTelegraphTimer = 0.65; // Visible telegraph ring before roar & tower silence
          }
        }
      }

      const stepDist = moveSpeed * dt;
      const reachedAncient = this.advanceCreepAlongLane(c, stepDist);
      if (reachedAncient) {
        c.reachedEnd = true;
        this.ancientHp = Math.max(0, this.ancientHp - c.ancientDamage);
        if (this.ancientHp <= 0 && this.aegisCharges > 0) {
          this.aegisCharges -= 1;
          this.ancientHp = Math.min(
            this.maxAncientHp,
            Math.max(5, Math.round(this.maxAncientHp * 0.4)),
          );
          this.shockwaves.push({
            x: c.x,
            y: c.y,
            radius: 0.25,
            maxRadius: 2.2,
            color: '#facc15',
            life: 0.55,
            maxLife: 0.55,
          });
          this.setStatus('Aegis of the Immortal Saved the Ancient!', 3.2);
        }
        this.trauma = Math.min(1, this.trauma + 0.35);
        gameAudio.playAncientHit();
        this.emitParticles(c.x, c.y, '#ef4444', 14, 2.5);
        const last = this.creeps.pop()!;
        if (i < this.creeps.length) this.creeps[i] = last;
        continue;
      }
      c.walkPhase += stepDist * 6.5;
    }
  }

  private updateTowers(dt: number) {
    const glyphOn = this.glyphActiveTimer > 0;
    const mastery = this.getMasteryBonuses();
    const targets = this.livingCreepsBuffer;
    for (let i = 0; i < this.towers.length; i++) {
      const tower = this.towers[i];
      const hero = HERO_BY_ID[tower.heroId];
      tower.recoil = Math.max(0, tower.recoil - dt * 6);
      if ((tower.ultCastTimer ?? 0) > 0) {
        tower.ultCastTimer = Math.max(0, (tower.ultCastTimer ?? 0) - dt);
      }
      tower.cooldown = Math.max(0, tower.cooldown - dt);
      if (tower.ultActiveTimer > 0) {
        tower.ultActiveTimer = Math.max(0, tower.ultActiveTimer - dt);
      }
      if (tower.ultCooldown > 0) {
        tower.ultCooldown = Math.max(0, tower.ultCooldown - dt);
      }
      if (tower.disabledTimer > 0) {
        tower.disabledTimer = Math.max(0, tower.disabledTimer - dt);
        tower.activeTargetId = null;
        tower.windupProgress = 0;
        const loco = stepTowerLocomotion({
          towerId: tower.id,
          heroId: tower.heroId,
          attackType: hero.attackType,
          dt,
          timeSec: this.elapsedSeconds,
          angle: tower.angle,
          hasTarget: false,
          disabled: true,
          moveOffsetX: tower.moveOffsetX ?? 0,
          moveOffsetY: tower.moveOffsetY ?? 0,
          walkPhase: tower.walkPhase ?? 0,
          idleTimer: tower.idleTimer ?? 0,
          rareIdleTimer: tower.rareIdleTimer ?? 0,
          rareIdleCooldown: tower.rareIdleCooldown ?? 4,
        });
        tower.moveOffsetX = loco.moveOffsetX;
        tower.moveOffsetY = loco.moveOffsetY;
        tower.walkPhase = loco.walkPhase;
        tower.idleTimer = loco.idleTimer;
        tower.rareIdleTimer = loco.rareIdleTimer;
        tower.rareIdleCooldown = loco.rareIdleCooldown;
        continue;
      }

      const stats = calculateTowerStats(
        hero,
        tower.level,
        tower.items,
        glyphOn,
        mastery,
        this.fillTowerStatsContext(tower, this.sharedStatsContext),
      );
      const cdMult = stats.ultCooldownMult * (this.activePerks.includes('arcane_surge') ? 0.78 : 1);
      tower.ultMaxCooldown = Number(Math.max(4, HERO_ULTIMATES[tower.heroId].cooldown * cdMult).toFixed(1));

      const tx = tower.col + 0.5;
      const ty = tower.row + 0.5;

      // Acquire target inside range using the hero's configured TargetPriority
      const bestTarget = selectTowerTarget(
        tx,
        ty,
        stats.range,
        tower.targetPriority,
        targets,
      );
      tower.activeTargetId = bestTarget ? bestTarget.id : null;

      const turnRate = computeHeroTurnRate(tower.heroId, hero.attackType);

      if (bestTarget) {
        if (tower.ultAutoCast && tower.ultCooldown <= 0) {
          this.castTowerUltimate(tower.id);
        }
        const desiredAngle = Math.atan2(bestTarget.y - ty, bestTarget.x - tx);
        tower.targetAngle = desiredAngle;
        if ((tower.attackSeq ?? 0) === 0 && tower.cooldown <= 0) {
          tower.angle = desiredAngle;
        } else {
          tower.angle = turnAngleTowards(tower.angle, desiredAngle, turnRate * dt);
        }

        if (tower.cooldown <= 0) {
          tower.cooldown = 1 / stats.attackRate;
          tower.recoil = 1;
          tower.windupProgress = 0;
          tower.attackSeq = (tower.attackSeq ?? 0) + 1;
          const isCrit = Math.random() < stats.critChance;
          const dmg = Math.round(stats.damage * (isCrit ? stats.critMultiplier : 1));
          gameAudio.playHeroAttack(tower.heroId);
          if (isCrit) gameAudio.playCrit();

          const shieldMult =
            (hero.shieldMultiplier ?? 1) + (this.activePerks.includes('siege_breaker') ? 0.35 : 0);
          const shardPoisonDps = tower.hasShard ? getHeroShardEffect(hero).poisonDps : 0;
          const poisonDps =
            (this.activePerks.includes('venomous_blades') ? 14 : 0) + shardPoisonDps;

          if (hero.attackType === 'melee') {
            this.resolveMeleeStrike(tower, bestTarget, stats, dmg, isCrit, hero, shieldMult, poisonDps);
          } else {
            this.projectiles.push({
              id: this.nextEntityId++,
              heroId: tower.heroId,
              x: tx + (tower.moveOffsetX ?? 0) + Math.cos(tower.angle) * 0.22,
              y: ty + (tower.moveOffsetY ?? 0) + Math.sin(tower.angle) * 0.22,
              targetId: bestTarget.id,
              lastTargetX: bestTarget.x,
              lastTargetY: bestTarget.y,
              speed: hero.projectileSpeed ?? 10.5,
              damage: dmg,
              isCrit,
              splashRadius: stats.splashRadius,
              slowPct: stats.slowPct,
              slowDuration: stats.slowDuration,
              stunDuration: stats.stunDuration,
              armorPierce: stats.armorPierce,
              armorShred: stats.armorShred,
              chainTargets: stats.chainTargets,
              chainDamage: stats.chainDamage,
              trueSight: stats.trueSight,
              shieldMultiplier: shieldMult,
              poisonDps,
              color: isCrit ? '#fb7185' : hero.projectileColor,
              sourceTowerId: tower.id,
            });
          }
        } else {
          const atkPeriod = 1 / Math.max(0.1, stats.attackRate);
          const foreswingSec = atkPeriod * computeHeroForeswingFraction(tower.heroId, hero.attackType);
          tower.windupProgress =
            tower.cooldown <= foreswingSec
              ? Math.max(0, Math.min(1, 1 - tower.cooldown / Math.max(0.001, foreswingSec)))
              : 0;
        }
      } else {
        tower.windupProgress = Math.max(0, (tower.windupProgress ?? 0) - dt * 5);
      }

      const loco = stepTowerLocomotion({
        towerId: tower.id,
        heroId: tower.heroId,
        attackType: hero.attackType,
        dt,
        timeSec: this.elapsedSeconds,
        angle: tower.angle,
        hasTarget: bestTarget !== null,
        disabled: false,
        moveOffsetX: tower.moveOffsetX ?? 0,
        moveOffsetY: tower.moveOffsetY ?? 0,
        walkPhase: tower.walkPhase ?? 0,
        idleTimer: tower.idleTimer ?? 0,
        rareIdleTimer: tower.rareIdleTimer ?? 0,
        rareIdleCooldown: tower.rareIdleCooldown ?? 4,
      });
      tower.moveOffsetX = loco.moveOffsetX;
      tower.moveOffsetY = loco.moveOffsetY;
      tower.walkPhase = loco.walkPhase;
      tower.idleTimer = loco.idleTimer;
      tower.rareIdleTimer = loco.rareIdleTimer;
      tower.rareIdleCooldown = loco.rareIdleCooldown;
      if (!bestTarget && loco.patrolHeading !== null) {
        tower.targetAngle = loco.patrolHeading;
        tower.angle = turnAngleTowards(tower.angle, loco.patrolHeading, turnRate * 0.35 * dt);
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const target = this.creepById.get(p.targetId);
      if (target && !target.dead) {
        p.lastTargetX = target.x;
        p.lastTargetY = target.y;
      }

      const dx = p.lastTargetX - p.x;
      const dy = p.lastTargetY - p.y;
      const dist = Math.hypot(dx, dy);
      const stepDist = p.speed * dt;

      if (dist <= stepDist + 0.12) {
        this.resolveProjectileImpact(p, target && !target.dead ? target : null);
        const last = this.projectiles.pop()!;
        if (i < this.projectiles.length) this.projectiles[i] = last;
      } else {
        p.x += (dx / dist) * stepDist;
        p.y += (dy / dist) * stepDist;
      }
    }
  }

  private resolveMeleeStrike(
    tower: Tower,
    target: Creep,
    stats: ComputedTowerStats,
    damage: number,
    isCrit: boolean,
    hero: HeroDef,
    shieldMultiplier = hero.shieldMultiplier ?? 1,
    poisonDps = 0,
  ) {
    const tx = tower.col + 0.5;
    const ty = tower.row + 0.5;
    const strikeColor = isCrit ? '#fb7185' : hero.projectileColor;
    const slashMaxLife = tower.heroId === 'earthwarden' ? 0.24 : 0.18;

    this.meleeSlashes.push({
      x: tx,
      y: ty,
      targetX: target.x,
      targetY: target.y,
      angle: tower.angle,
      radius: Math.max(1.05, stats.splashRadius > 0 ? stats.splashRadius : stats.range * 0.85),
      heroId: tower.heroId,
      color: strikeColor,
      isCrit,
      life: slashMaxLife,
      maxLife: slashMaxLife,
    });

    if (isCrit && tower.heroId === 'phantom_assassin') {
      this.trauma = Math.min(1, this.trauma + 0.11);
      this.emitParticles(target.x, target.y, '#fb7185', 10, 2.8);
    }

    if (tower.heroId === 'earthwarden') {
      this.trauma = Math.min(1, this.trauma + 0.08);
      const perpX = -Math.sin(tower.angle);
      const perpY = Math.cos(tower.angle);
      this.visualArcs.push({
        points: [
          { x: target.x - perpX * 0.45, y: target.y - perpY * 0.45 },
          { x: target.x, y: target.y },
          { x: target.x + perpX * 0.45, y: target.y + perpY * 0.45 },
        ],
        color: '#fbbf24',
        life: 0.22,
        maxLife: 0.22,
        width: 2.8,
      });
    }

    const meta: StrikeCombatMeta = {
      isCrit,
      splashRadius: stats.splashRadius,
      slowPct: stats.slowPct,
      slowDuration: stats.slowDuration,
      stunDuration: stats.stunDuration,
      armorPierce: stats.armorPierce,
      armorShred: stats.armorShred,
      chainTargets: stats.chainTargets,
      chainDamage: stats.chainDamage,
      trueSight: stats.trueSight,
      shieldMultiplier,
      poisonDps,
      color: strikeColor,
    };

    // Great Cleave hits forward from hero & around primary target; other melee splashes center on target
    const impactX =
      tower.heroId === 'storm_knight'
        ? (tx + target.x) * 0.5 + Math.cos(tower.angle) * 0.48
        : target.x;
    const impactY =
      tower.heroId === 'storm_knight'
        ? (ty + target.y) * 0.5 + Math.sin(tower.angle) * 0.48
        : target.y;

    this.resolveStrikeImpact(impactX, impactY, target, damage, meta, tower);
  }

  private resolveProjectileImpact(p: Projectile, directTarget: Creep | null) {
    const tower = this.getTowerById(p.sourceTowerId);
    this.resolveStrikeImpact(p.lastTargetX, p.lastTargetY, directTarget, p.damage, p, tower);
  }

  private resolveStrikeImpact(
    impactX: number,
    impactY: number,
    directTarget: Creep | null,
    damage: number,
    meta: StrikeCombatMeta,
    tower: Tower | null,
  ) {
    if (meta.splashRadius > 0) {
      this.shockwaves.push({
        x: impactX,
        y: impactY,
        radius: 0.1,
        maxRadius: meta.splashRadius * 0.72,
        color: meta.color,
        life: 0.22,
        maxLife: 0.22,
      });
      this.emitParticles(impactX, impactY, meta.color, 9, 2.2);

      const splashSq = meta.splashRadius * meta.splashRadius;
      for (let i = 0; i < this.creeps.length; i++) {
        const creep = this.creeps[i];
        if (creep.dead) continue;
        const isPrimary = creep.id === directTarget?.id;
        const dx = creep.x - impactX;
        const dy = creep.y - impactY;
        if (isPrimary || dx * dx + dy * dy <= splashSq) {
          const falloff = isPrimary ? 1 : 0.72;
          this.applyHitToCreep(creep, meta, Math.round(damage * falloff), tower, !isPrimary);
        }
      }
    } else if (directTarget && !directTarget.dead) {
      this.emitParticles(directTarget.x, directTarget.y, meta.color, 6, 1.8);
      this.applyHitToCreep(directTarget, meta, damage, tower, false);
    }

    // Maelstrom chain lightning (squared-distance inner scan)
    if (meta.chainTargets > 0) {
      const chainOriginX = directTarget ? directTarget.x : impactX;
      const chainOriginY = directTarget ? directTarget.y : impactY;
      let currentX = chainOriginX;
      let currentY = chainOriginY;
      const hitIds = this.chainHitIds;
      hitIds.clear();
      if (directTarget) hitIds.add(directTarget.id);

      for (let bounce = 0; bounce < meta.chainTargets; bounce++) {
        let nextCreep: Creep | null = null;
        let bestDistSq = 2.6 * 2.6;
        for (let i = 0; i < this.creeps.length; i++) {
          const c = this.creeps[i];
          if (c.dead || hitIds.has(c.id)) continue;
          const dx = c.x - currentX;
          const dy = c.y - currentY;
          const dSq = dx * dx + dy * dy;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            nextCreep = c;
          }
        }
        if (!nextCreep) break;
        hitIds.add(nextCreep.id);
        this.visualArcs.push({
          points: [
            { x: currentX, y: currentY },
            {
              x: (currentX + nextCreep.x) * 0.5 + (Math.random() - 0.5) * 0.28,
              y: (currentY + nextCreep.y) * 0.5 + (Math.random() - 0.5) * 0.28,
            },
            { x: nextCreep.x, y: nextCreep.y },
          ],
          color: '#38bdf8',
          life: 0.16,
          maxLife: 0.16,
          width: 2.2,
        });
        this.damageCreep(nextCreep, meta.chainDamage, false, tower, {
          hitSource: 'lightning',
          rawDamage: meta.chainDamage,
        });
        currentX = nextCreep.x;
        currentY = nextCreep.y;
      }
    }
  }

  private applyHitToCreep(
    creep: Creep,
    meta: StrikeCombatMeta,
    rawDmg: number,
    tower: Tower | null,
    isSplash = false,
  ) {
    // Night Stalker Shadow Blur: evades periodic standard hits unless countered by True Sight, Crit, Hex, or Stun
    if (
      !isSplash &&
      creep.type === 'wolf' &&
      creep.hexTimer <= 0 &&
      creep.stunTimer <= 0 &&
      !meta.isCrit &&
      !meta.trueSight &&
      creep.evadeCooldown <= 0
    ) {
      creep.evadeCooldown = 3.2;
      creep.phaseTimer = Math.max(creep.phaseTimer, 0.45);
      this.emitParticles(creep.x, creep.y, '#c084fc', 7, 2.0);
      this.pushFloatingText({
        x: creep.x,
        y: creep.y - creep.radius - 0.25,
        vy: -1.0,
        text: 'EVADE!',
        color: '#d8b4fe',
        kind: 'status',
        life: 0.65,
        maxLife: 0.65,
        scale: 0.9,
      });
      return;
    }

    if (meta.armorShred > creep.armorShred) {
      creep.armorShred = meta.armorShred;
    }
    const effectiveBaseArmor = creep.armor + creep.bonusArmor;
    const finalDmg = calculateDamageAfterArmor(
      rawDmg,
      effectiveBaseArmor,
      creep.armorShred,
      meta.armorPierce,
    );

    const ccImmune = creep.shieldHp > 0 && creep.hexTimer <= 0;
    if (!ccImmune) {
      if (meta.slowPct > 0) {
        creep.slowFactor = Math.min(creep.slowFactor, 1 - meta.slowPct);
        creep.slowTimer = Math.max(creep.slowTimer, meta.slowDuration);
      }
      if (meta.stunDuration > 0 && Math.random() < 0.35) {
        creep.stunTimer = Math.max(creep.stunTimer, meta.stunDuration);
      }
    }

    if (meta.poisonDps && meta.poisonDps > 0) {
      creep.poisonDps = Math.max(creep.poisonDps ?? 0, meta.poisonDps);
      creep.poisonTimer = Math.max(creep.poisonTimer ?? 0, 3.0);
    }

    this.damageCreep(creep, finalDmg, meta.isCrit, tower, {
      hitSource: isSplash ? 'splash' : 'tower',
      rawDamage: rawDmg,
      shieldMultiplier: meta.shieldMultiplier ?? 1,
    });
  }

  private pushFloatingText(entry: FloatingText) {
    if (this.floatingTexts.length >= MAX_FLOATING_TEXTS) {
      const dropIdx = this.floatingTexts.findIndex(
        (item) => item.kind !== 'crit' && item.kind !== 'gold',
      );
      this.floatingTexts.splice(dropIdx >= 0 ? dropIdx : 0, 1);
    }
    this.floatingTexts.push(entry);
  }

  private spawnDamageFloatingText(
    creep: Creep,
    amount: number,
    isCrit: boolean,
    meta?: {
      hitSource?: 'tower' | 'splash' | 'lightning' | 'spell';
      rawDamage?: number;
      spellLabel?: string;
      accentColor?: string;
    },
  ) {
    if (!this.showDamageNumbers) return;

    const hitSource = meta?.hitSource ?? 'tower';
    const rawDamage = meta?.rawDamage ?? amount;
    const laneJitter = ((this.floatingTexts.length % 5) - 2) * 0.085;
    const spreadVx = laneJitter * 2.2 + (Math.random() - 0.5) * 0.18;

    let kind: FloatingText['kind'] = 'damage';
    let text = `${amount}`;
    let subText: string | undefined;
    let color = '#f8fafc';
    let strokeColor = 'rgba(6, 10, 18, 0.94)';
    let scale = 1.02;
    let life = 0.65;
    let vy = -1.25;

    if (hitSource === 'spell') {
      kind = 'spell';
      color = meta?.accentColor ?? '#fb923c';
      subText = meta?.spellLabel;
      text = isCrit ? `${amount}!` : `${amount}`;
      scale = isCrit ? 1.32 : 1.14;
      life = 0.78;
      vy = -1.4;
    } else if (hitSource === 'lightning') {
      kind = 'lightning';
      color = '#38bdf8';
      text = `⚡${amount}`;
      scale = 0.96;
      life = 0.62;
      vy = -1.32;
    } else if (isCrit) {
      kind = 'crit';
      text = `${amount}!`;
      subText = 'CRIT';
      color = '#fde047';
      strokeColor = 'rgba(127, 29, 29, 0.95)';
      scale = 1.38;
      life = 0.82;
      vy = -1.55;
    } else if (hitSource === 'splash') {
      kind = 'splash';
      text = `${amount}`;
      color = amount > rawDamage ? '#fda4af' : '#cbd5e1';
      scale = 0.86;
      life = 0.56;
      vy = -1.12;
    } else if (amount > rawDamage) {
      kind = 'amplified';
      text = `${amount}↑`;
      subText = 'SHRED';
      color = '#fb7185';
      scale = 1.15;
      life = 0.72;
      vy = -1.38;
    } else if (rawDamage > 0 && amount <= Math.round(rawDamage * 0.78)) {
      kind = 'resisted';
      text = `${amount}↓`;
      subText = 'ARMOR';
      color = '#94a3b8';
      scale = 0.88;
      life = 0.62;
      vy = -1.08;
    }

    this.pushFloatingText({
      x: creep.x + laneJitter * 0.8,
      y: creep.y - creep.radius - 0.16,
      vx: spreadVx,
      vy,
      text,
      subText,
      color,
      strokeColor,
      kind,
      life,
      maxLife: life,
      scale,
    });
  }

  private damageCreep(
    creep: Creep,
    amount: number,
    isCrit: boolean,
    tower: Tower | null,
    meta?: {
      hitSource?: 'tower' | 'splash' | 'lightning' | 'spell';
      rawDamage?: number;
      spellLabel?: string;
      accentColor?: string;
      shieldMultiplier?: number;
    },
  ) {
    if (creep.dead) return;
    const hexMult = creep.hexTimer > 0 ? 1.3 : 1;
    const mastery = this.getMasteryBonuses();
    const isCrowdControlled = creep.slowTimer > 0 || creep.stunTimer > 0 || creep.hexTimer > 0;
    const comboMult =
      tower !== null && isCrowdControlled && mastery.comboBonusMult > 0
        ? 1 + mastery.comboBonusMult
        : 1;
    let remainingDamage = Math.max(1, Math.round(amount * hexMult * comboMult));
    const displayAmount = remainingDamage;

    if (creep.shieldHp > 0) {
      const shieldMult = meta?.shieldMultiplier ?? 1;
      const effectiveShieldDmg = Math.max(1, Math.round(remainingDamage * shieldMult));
      if (effectiveShieldDmg <= creep.shieldHp) {
        creep.shieldHp -= effectiveShieldDmg;
        remainingDamage = 0;
      } else {
        const overflowRatio = (effectiveShieldDmg - creep.shieldHp) / effectiveShieldDmg;
        creep.shieldHp = 0;
        creep.maxShieldHp = 0;
        remainingDamage = Math.max(0, Math.round(remainingDamage * overflowRatio));
        this.emitParticles(creep.x, creep.y, '#60a5fa', 10, 2.4);
        this.pushFloatingText({
          x: creep.x,
          y: creep.y - creep.radius - 0.34,
          vy: -1.0,
          text: 'SHATTER!',
          color: '#7dd3fc',
          kind: 'status',
          life: 0.72,
          maxLife: 0.72,
          scale: 0.92,
        });
      }
    }

    creep.hp -= remainingDamage;
    creep.hitFlashTimer = 0.06;
    creep.timeSinceHit = 0;
    if (tower) tower.totalDamage += displayAmount;

    this.spawnDamageFloatingText(creep, displayAmount, isCrit, meta);

    // Mid-health survival skills when hit without dying
    if (creep.hp > 0 && creep.hexTimer <= 0) {
      if (creep.type === 'melee' && !creep.frenzyTriggered && creep.hp <= creep.maxHp * 0.5) {
        creep.frenzyTriggered = true;
        creep.frenzyTimer = 2.4;
        creep.bonusArmor = Math.max(creep.bonusArmor, 2);
        this.emitParticles(creep.x, creep.y, '#f87171', 8, 2.2);
        this.pushFloatingText({
          x: creep.x,
          y: creep.y - creep.radius - 0.32,
          vy: -0.95,
          text: 'FRENZY!',
          color: '#fca5a5',
          kind: 'status',
          life: 0.7,
          maxLife: 0.7,
          scale: 0.9,
        });
      } else if (
        creep.type === 'wolf' &&
        !creep.blinkTriggered &&
        creep.stunTimer <= 0 &&
        creep.hp <= creep.maxHp * 0.55
      ) {
        creep.blinkTriggered = true;
        creep.phaseTimer = 0.7;
        this.emitParticles(creep.x, creep.y, '#a855f7', 12, 2.6);
        this.advanceCreepAlongLane(creep, 0.85);
        this.emitParticles(creep.x, creep.y, '#e879f9', 8, 2.0);
        this.pushFloatingText({
          x: creep.x,
          y: creep.y - creep.radius - 0.32,
          vy: -1.0,
          text: 'BLINK!',
          color: '#e879f9',
          kind: 'status',
          life: 0.7,
          maxLife: 0.7,
          scale: 0.9,
        });
      }
    }

    if (creep.hp <= 0) {
      creep.hp = 0;
      creep.dead = true;
      creep.koTimer = 0.3;
      this.kills += 1;

      let bounty = creep.bounty;
      if (this.activePerks.includes('greed_bank')) {
        bounty = Math.round(bounty * 1.08);
      }
      if (this.activePerks.includes('midas_touch') && this.kills % 5 === 0) {
        bounty += 4;
      }
      if (tower) {
        bounty += this.getTowerStats(tower).killGoldBonus;
      }

      this.gold += bounty;
      this.score += bounty * 5;
      this.careerProgress.lifetimeKills += 1;
      this.careerProgress.lifetimeGoldEarned += bounty;
      this.totalEarnedGold += bounty;
      recordWaveGold(this.goldByWave, Math.max(1, this.wave), 'bounty', bounty);
      if (tower) {
        tower.kills += 1;
        if (tower.level < 3) {
          const baseXp = CREEP_BASE_STATS[creep.type].xp * (creep.isEnraged ? 1.55 : 1);
          const gainedXp = Math.round(
            baseXp * (this.activePerks.includes('midas_touch') ? 1.35 : 1),
          );
          const next = applyHeroXpGain(tower.level, tower.xp, gainedXp);
          tower.xp = next.xp;
          if (next.leveledUp) {
            this.triggerTowerLevelUp(tower, next.level as 2 | 3, true);
          }
        }
      }
      this.evaluateAndPersistAchievements(this.careerProgress.lifetimeKills % 10 === 0);

      // Necro Acolyte Raise Dead: raises 1 Risen Ghoul unless purged by Crit, Spell, or Hex
      if (
        creep.type === 'acolyte' &&
        !creep.isSummoned &&
        !isCrit &&
        meta?.hitSource !== 'spell' &&
        creep.hexTimer <= 0
      ) {
        const risen = createCreepInstance(
          this.nextEntityId++,
          'melee',
          1,
          creep.x,
          creep.y,
          this.difficulty,
          creep.routeIdx,
        );
        risen.name = 'Risen Ghoul';
        risen.isSummoned = true;
        risen.frenzyTriggered = true;
        risen.maxHp = Math.max(24, Math.round(creep.maxHp * 0.42));
        risen.hp = risen.maxHp;
        risen.displayHp = risen.maxHp;
        risen.speed = Number((risen.speed * 1.15).toFixed(2));
        risen.bounty = Math.max(4, Math.round(risen.bounty * 0.35));
        risen.waypointIdx = creep.waypointIdx;
        risen.angle = creep.angle;
        this.creeps.push(risen);
        this.emitParticles(creep.x, creep.y, '#34d399', 12, 2.4);
        this.pushFloatingText({
          x: creep.x,
          y: creep.y - creep.radius - 0.36,
          vy: -0.95,
          text: 'RAISED!',
          color: '#6ee7b7',
          kind: 'status',
          life: 0.78,
          maxLife: 0.78,
          scale: 0.9,
        });
      }

      if (creep.type === 'roshan') {
        this.masteryShards += 1;
        this.persistMastery();
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
        this.trauma = Math.min(1, this.trauma + 0.45);
        this.emitParticles(creep.x, creep.y, '#fbbf24', 26, 3.8);

        // Spawn collectible Roshan relic drop
        this.roshanDropToggle = !this.roshanDropToggle;
        const dropType: RoshanDropType =
          this.aegisCharges === 0 ? 'aegis' : this.roshanDropToggle ? 'cheese' : 'refresher_shard';
        const dropMeta: Record<RoshanDropType, { label: string; color: string }> = {
          aegis: { label: 'Aegis Drop', color: '#facc15' },
          cheese: { label: 'Roshan Cheese', color: '#fbbf24' },
          refresher_shard: { label: 'Refresher Shard', color: '#c084fc' },
        };
        this.roshanDrops.push({
          id: this.nextEntityId++,
          type: dropType,
          label: dropMeta[dropType].label,
          color: dropMeta[dropType].color,
          x: creep.x,
          y: creep.y,
          life: 30,
          maxLife: 30,
        });
      } else {
        this.emitParticles(creep.x, creep.y, '#ef4444', 10, 2.2);
      }
      this.pushFloatingText({
        x: creep.x + 0.16,
        y: creep.y - creep.radius - 0.32,
        vx: 0.34,
        vy: -1.15,
        text: `+${bounty}g`,
        color: '#facc15',
        kind: 'gold',
        life: 0.85,
        maxLife: 0.85,
        scale: 1.04,
      });
    }
  }

  public emitParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number,
  ) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd;
      p.size = 2 + Math.random() * 3;
      p.color = color;
      p.maxLife = 0.28 + Math.random() * 0.25;
      p.life = p.maxLife;
    }
  }

  private updateVisualEffects(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }

    for (let i = this.visualArcs.length - 1; i >= 0; i--) {
      this.visualArcs[i].life -= dt;
      if (this.visualArcs[i].life <= 0) {
        const last = this.visualArcs.pop()!;
        if (i < this.visualArcs.length) this.visualArcs[i] = last;
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      const progress = 1 - Math.max(0, s.life) / s.maxLife;
      s.radius = s.maxRadius * (0.2 + 0.8 * progress);
      if (s.life <= 0) {
        const last = this.shockwaves.pop()!;
        if (i < this.shockwaves.length) this.shockwaves[i] = last;
      }
    }

    for (let i = this.meleeSlashes.length - 1; i >= 0; i--) {
      const ms = this.meleeSlashes[i];
      ms.life -= dt;
      if (ms.life <= 0) {
        const last = this.meleeSlashes.pop()!;
        if (i < this.meleeSlashes.length) this.meleeSlashes[i] = last;
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.vx !== undefined) {
        ft.x += ft.vx * dt;
        ft.vx *= Math.pow(0.24, dt);
      }
      if (ft.vy !== undefined) {
        ft.y += ft.vy * dt;
        ft.vy = Math.min(-0.22, ft.vy + 1.35 * dt);
      } else {
        ft.y -= dt * 0.65;
      }
      if (ft.life <= 0) {
        const last = this.floatingTexts.pop()!;
        if (i < this.floatingTexts.length) this.floatingTexts[i] = last;
      }
    }

    for (let i = this.tacticalPings.length - 1; i >= 0; i--) {
      this.tacticalPings[i].life -= dt;
      if (this.tacticalPings[i].life <= 0) {
        this.tacticalPings.splice(i, 1);
      }
    }
  }

  public getHudSnapshot(): HudSnapshot {
    const mode = this.getMode();
    const selectedTower = this.getTowerById(this.selectedTowerId);
    let livingCreeps = 0;
    let bossCreep: HudSnapshot['bossCreep'] = null;
    let selectedCreep: InspectedCreepSnapshot | null = null;
    let bestBossWaypoint = -1;

    for (let i = 0; i < this.creeps.length; i++) {
      const c = this.creeps[i];
      if (c.dead || c.reachedEnd) continue;
      livingCreeps += 1;
      if (c.id === this.selectedCreepId) {
        selectedCreep = {
          id: c.id,
          type: c.type,
          name: c.name,
          hp: Math.max(0, Math.round(c.hp)),
          maxHp: Math.round(c.maxHp),
          shieldHp: Math.max(0, Math.round(c.shieldHp)),
          maxShieldHp: Math.max(0, Math.round(c.maxShieldHp)),
          armor: c.armor,
          bonusArmor: c.bonusArmor,
          armorShred: c.armorShred,
          speed: Number((c.speed * (c.slowTimer > 0 ? c.slowFactor : 1) * (c.frenzyTimer > 0 ? 1.4 : 1) * (c.type === 'wolf' && c.sprintTimer > 1.9 ? 1.55 : 1)).toFixed(2)),
          bounty: c.bounty,
          ancientDamage: c.ancientDamage,
          slowTimer: Number(c.slowTimer.toFixed(1)),
          slowFactor: c.slowFactor,
          stunTimer: Number(c.stunTimer.toFixed(1)),
          hexTimer: Number(c.hexTimer.toFixed(1)),
          poisonTimer: Number((c.poisonTimer ?? 0).toFixed(1)),
          frenzyTimer: Number(c.frenzyTimer.toFixed(1)),
          fortifyTimer: Number(c.fortifyTimer.toFixed(1)),
          sprintTimer: Number(c.sprintTimer.toFixed(1)),
          slamTelegraphTimer: Number(c.slamTelegraphTimer.toFixed(1)),
          isSummoned: Boolean(c.isSummoned),
          isNeutral: Boolean(c.isNeutral),
          isEnraged: Boolean(c.isEnraged),
        };
      }
      if (c.type === 'roshan' && c.waypointIdx >= bestBossWaypoint) {
        bestBossWaypoint = c.waypointIdx;
        bossCreep = {
          id: c.id,
          name: c.name,
          hp: Math.max(0, Math.round(c.hp)),
          maxHp: Math.round(c.maxHp),
          shieldHp: Math.max(0, Math.round(c.shieldHp)),
          maxShieldHp: Math.max(0, Math.round(c.maxShieldHp)),
          armor: c.armor + c.bonusArmor,
          armorShred: c.armorShred,
          slamTelegraphTimer: Number(c.slamTelegraphTimer.toFixed(1)),
        };
      }
    }

    let mvpTower: Tower | null = null;
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      if (
        !mvpTower ||
        t.totalDamage > mvpTower.totalDamage ||
        (t.totalDamage === mvpTower.totalDamage && t.kills > mvpTower.kills)
      ) {
        mvpTower = t;
      }
    }
    const mvpHero: HudMvpHero | null = mvpTower
      ? {
          heroId: mvpTower.heroId,
          heroName: HERO_BY_ID[mvpTower.heroId].name,
          level: mvpTower.level,
          kills: mvpTower.kills,
          totalDamage: Math.round(mvpTower.totalDamage),
        }
      : null;

    const clearedModesCopy: Partial<Record<StageId, GameModeId[]>> = {};
    for (const [k, v] of Object.entries(this.clearedModesByStage)) {
      if (v) clearedModesCopy[k as StageId] = [...v];
    }

    const totalTeamDamage = this.towers.reduce((sum, t) => sum + t.totalDamage, 0);
    const towerAnalytics: TowerAnalyticsEntry[] = this.towers.map((t) => {
      const dmg = Math.round(t.totalDamage);
      const invested = Math.max(1, t.goldInvested || HERO_BY_ID[t.heroId].cost);
      return {
        towerId: t.id,
        heroId: t.heroId,
        heroName: HERO_BY_ID[t.heroId].name,
        level: t.level,
        kills: t.kills,
        totalDamage: dmg,
        dps: this.elapsedSeconds > 0 ? Number((dmg / this.elapsedSeconds).toFixed(1)) : 0,
        goldInvested: invested,
        damagePerGold: Number((dmg / invested).toFixed(2)),
        damageSharePct: totalTeamDamage > 0 ? Math.round((t.totalDamage / totalTeamDamage) * 100) : 0,
        items: [...t.items],
        activeSynergies: [...t.activeSynergies],
        isParagon: Boolean(t.isParagon),
        col: t.col,
        row: t.row,
        xp: t.xp,
        hasShard: Boolean(t.hasShard),
        hasMoonShard: Boolean(t.hasMoonShard),
        ultCasts: t.ultCasts ?? 0,
      };
    });

    return {
      phase: this.phase,
      gameMode: this.gameMode,
      gold: Math.round(this.gold),
      ancientHp: Math.round(this.ancientHp),
      maxAncientHp: this.maxAncientHp,
      wave: this.wave,
      totalWaves: this.endlessMode ? Math.max(20, this.wave) : mode.totalWaves,
      endlessMode: this.endlessMode,
      waveActive: this.waveActive,
      autoWave: this.autoWave,
      nextWaveTimer: Number(this.nextWaveTimer.toFixed(1)),
      nextWaveDuration: this.nextWaveDuration,
      creepsRemaining: livingCreeps + this.getPendingSpawnCount(),
      livingCreepCount: livingCreeps,
      bossCreep,
      selectedCreep,
      kills: this.kills,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      speedMultiplier: this.speedMultiplier,
      difficulty: this.difficulty,
      stageId: this.stageId,
      completedStages: { ...this.completedStages },
      stageStars: { ...this.stageStars },
      clearedModesByStage: clearedModesCopy,
      favoriteStages: [...this.favoriteStages],
      masteryShards: this.masteryShards,
      masteryRanks: { ...this.masteryRanks },
      masteryActive: mode.allowMastery,
      muted: this.muted,
      showDamageNumbers: this.showDamageNumbers,
      reducedMotion: this.reducedMotion,
      colorblindMode: this.colorblindMode,
      audioSettings: { ...this.audioSettings },
      selectedBuildHero: this.selectedBuildHero,
      selectedTower: selectedTower ? { ...selectedTower, items: [...selectedTower.items] } : null,
      targetingSpell: this.targetingSpell,
      relocatingTowerId: this.relocatingTowerId,
      tacticalBlinkTowerId: this.tacticalBlinkTowerId,
      choppingTreeMode: this.choppingTreeMode,
      summoningVanguardMode: this.summoningVanguardMode,
      transferringItemSlot: this.transferringItemSlot ? { ...this.transferringItemSlot } : null,
      spellCooldowns: {
        laguna: Number(this.spellCooldowns.laguna.toFixed(1)),
        frost_nova: Number(this.spellCooldowns.frost_nova.toFixed(1)),
        glyph: Number(this.spellCooldowns.glyph.toFixed(1)),
        voodoo_hex: Number(this.spellCooldowns.voodoo_hex.toFixed(1)),
      },
      vanguardCooldown: Number(this.vanguardCooldown.toFixed(1)),
      glyphActiveTimer: Number(this.glyphActiveTimer.toFixed(1)),
      isNightTime: this.isNightActive(),
      enrageNextWave: this.enrageNextWave,
      sandboxMode: this.sandboxMode,
      aegisCharges: this.aegisCharges,
      activeRuneBuffs: { ...this.activeRuneBuffs },
      activePerks: [...this.activePerks],
      pendingPerkChoices: this.pendingPerkChoices ? [...this.pendingPerkChoices] : null,
      activeRunesCount: this.mapRunes.length,
      roshanDropsCount: this.roshanDrops.length,
      guardiansCount: this.guardians.length,
      neutralCampsReady: this.neutralCamps.filter((c) => !c.active && c.cooldown <= 0).length,
      choppedTreesCount: this.choppedTrees.size,
      mazeBarricades: this.mazeBarricades.map((b) => ({ ...b })),
      placingBarricadeMode: this.placingBarricadeMode,
      isMazingActive: this.isMazingActive(),
      activeMutators: [...this.activeMutators],
      caravanCount: this.caravanCount,
      caravanIncomePerWave: this.caravanCount * CARAVAN_INCOME_PER_STACK,
      mercenarySendCooldown: Number(this.mercenarySendCooldown.toFixed(1)),
      customStagesCount: CUSTOM_STAGE_LIST.length,
      towersCount: this.towers.length,
      maxTowers: mode.maxTowers,
      attributeCounts: { ...this.attributeResonanceCounts },
      towerAnalytics,
      mvpHero,
      earnedStars: this.earnedStars,
      elapsedSeconds: Math.round(this.elapsedSeconds),
      statusMessage: this.statusMessage,
      recentLevelUp: this.recentLevelUp ? { ...this.recentLevelUp } : null,
      tacticalPings: this.tacticalPings.length > 0 ? this.tacticalPings.map((p) => ({ ...p })) : [],
      goldByWave: this.goldByWave.map((entry) => ({ ...entry })),
      careerProgress: { ...this.careerProgress },
      unlockedAchievements: { ...this.unlockedAchievements },
      savedRunSummary: this.savedRunSummary ? { ...this.savedRunSummary } : null,
    };
  }
}
