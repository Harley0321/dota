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
  createDefaultMasteryRanks,
  CREEP_BASE_STATS,
  DEFAULT_STAGE_ID,
  DIFFICULTY_BY_ID,
  GAME_MODE_BY_ID,
  GRID_COLS,
  GRID_ROWS,
  HERO_BY_ID,
  HERO_RELOCATE_COST,
  HERO_TALENT_TREES,
  HERO_ULTIMATES,
  INITIAL_ANCIENT_HP,
  INITIAL_GOLD,
  INITIAL_MASTERY_SHARDS,
  INTER_WAVE_COUNTDOWN_SECONDS,
  ITEM_BY_ID,
  ITEM_RECIPES,
  MASTERY_NODE_BY_ID,
  PERK_BY_ID,
  RUNE_META,
  SPELL_BY_ID,
  STAGE_BY_ID,
  TOTAL_WAVES,
  TREE_CHOP_COST,
  VANGUARD_COOLDOWN,
  VANGUARD_COST,
} from './data';
import {
  applyHeroXpGain,
  calculateDamageAfterArmor,
  calculateInterestGold,
  calculateTowerStats,
  canAfford,
  checkOutcome,
  computeEarnedStars,
  computeHeroSynergies,
  computeMasteryBonuses,
  createCreepInstance,
  createInitialGoldByWave,
  createWavePlan,
  getAvailableItemRecipes,
  getEffectiveStageLanes,
  getItemSellValue,
  getNeutralCampSpots,
  getSellValue,
  getUpgradeCost,
  isNightWave,
  isTileBuildable,
  pickPerkDraftChoices,
  recordWaveGold,
  scaleWaveClearBonus,
  selectTowerTarget,
  type MasteryBonuses,
  type TowerStatsContext,
} from './rules';
import type {
  AudioSettings,
  ComputedTowerStats,
  Creep,
  CreepType,
  DifficultyLevel,
  FloatingText,
  GameModeDef,
  GameModeId,
  GamePhase,
  HeroDef,
  HeroId,
  HeroLevelUpNotice,
  HeroSynergyDef,
  HudMvpHero,
  HudSnapshot,
  ItemId,
  MapRune,
  MasteryId,
  MasteryRanks,
  MeleeSlash,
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
const VALID_DIFFICULTIES = new Set<DifficultyLevel>(['easy', 'normal', 'hard']);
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
  activePerks: PerkId[];
  aegisCharges: number;
  enrageNextWave: boolean;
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

  public hitstopTimer = 0;
  public trauma = 0;
  public statusMessage: string | null = null;
  private statusMessageTimer = 0;
  public recentLevelUp: HeroLevelUpNotice | null = null;
  public livingCreepCount = 0;
  public bossHpDigest = 0;
  public bossArmorShred = 0;
  public totalEarnedGold = 0;

  private activeStage: StageDef = STAGE_BY_ID[DEFAULT_STAGE_ID];
  private effectiveGridCache: TileKind[][] | null = null;
  private towerSynergies = new Map<number, HeroSynergyDef[]>();
  private pendingSpawns: PendingSpawn[] = [];
  private pendingSpawnCursor = 0;
  private spawnTimer = 0;
  private apopalypseGapTimer = 0;
  private spawnLaneCursor = 0;
  private nextEntityId = 1;
  private particleCursor = 0;
  private creepById = new Map<number, Creep>();
  private towerById = new Map<number, Tower>();
  private livingCreepsBuffer: Creep[] = [];
  private chainHitIds = new Set<number>();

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
    return computeMasteryBonuses(this.masteryRanks, this.isMasteryActive());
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
      this.persistMastery();
      gameAudio.playGold();
      this.setStatus(`Mastery Reset · Refunded ${refunded} Shards.`, 2.2);
    }
    return refunded;
  }

  public resetMatch(startImmediately: boolean) {
    const mode = this.getMode();
    const mastery = this.getMasteryBonuses();
    this.gold = mode.startingGold + mastery.startingGoldBonus;
    this.maxAncientHp = mode.startingAncientHp + mastery.startingHpBonus;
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
    this.targetingSpell = null;
    this.spellCooldowns = { laguna: 0, frost_nova: 0, glyph: 0, voodoo_hex: 0 };
    this.glyphActiveTimer = 0;
    this.towers = [];
    this.creeps = [];
    this.projectiles = [];
    this.visualArcs = [];
    this.shockwaves = [];
    this.meleeSlashes = [];
    this.floatingTexts = [];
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
    this.livingCreepsBuffer.length = 0;
    this.livingCreepCount = 0;
    this.bossHpDigest = 0;
    this.bossArmorShred = 0;
    this.totalEarnedGold = 0;
    this.chainHitIds.clear();
    this.goldByWave = createInitialGoldByWave(mode.totalWaves);
    for (let i = 0; i < this.particles.length; i++) this.particles[i].active = false;
    this.phase = startImmediately ? 'playing' : 'title';
    if (startImmediately && mode.id !== 'standard') {
      this.setStatus(`${mode.name} · ${mode.rulesHint}`, 3.0);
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
    this.selectedBuildHero = heroId;
  }

  public selectTower(towerId: number | null) {
    this.selectedTowerId = towerId;
    if (towerId !== null) {
      this.selectedBuildHero = null;
      this.targetingSpell = null;
    }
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

  public handleTileClick(col: number, row: number, exactX: number, exactY: number) {
    if (this.phase !== 'playing') return;

    if (this.targetingSpell) {
      this.castTargetedSpellAt(exactX, exactY);
      return;
    }

    const existing = this.towers.find((t) => t.col === col && t.row === row);
    if (existing) {
      this.selectTower(existing.id);
      return;
    }

    if (this.selectedBuildHero) {
      this.tryDeployHero(this.selectedBuildHero, col, row);
    } else {
      this.selectedTowerId = null;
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
      const hasTower = this.towers.some((t) => t.col === col && t.row === row);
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
    if (!isTileBuildable(this.activeStage.grid, col, row, this.towers)) {
      this.setStatus('Select an open stone pad beside the lane.');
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
      items: [],
      cooldown: 0,
      disabledTimer: 0,
      angle: 0,
      recoil: 0,
      targetPriority: 'first',
      activeTargetId: null,
      kills: 0,
      totalDamage: 0,
    };
    this.towers.push(tower);
    this.towerById.set(tower.id, tower);
    this.selectedTowerId = null;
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

  public upgradeSelectedTower(): boolean {
    const tower = this.getTowerById(this.selectedTowerId);
    if (!tower) return false;
    const hero = HERO_BY_ID[tower.heroId];
    const cost = getUpgradeCost(hero, tower.level);
    if (cost === null) {
      this.setStatus(`${hero.name} is already max Level 3.`);
      return false;
    }
    if (!canAfford(this.gold, cost)) {
      this.setStatus(`Need ${cost}g to upgrade ${hero.name}.`);
      return false;
    }
    this.gold -= cost;
    tower.xp = 0;
    this.triggerTowerLevelUp(tower, (tower.level + 1) as 2 | 3, false);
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
    const refund = getSellValue(hero, tower.level, tower.items);
    this.gold += refund;
    this.towers.splice(idx, 1);
    this.towerById.delete(tower.id);
    this.selectedTowerId = null;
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
    const order: TargetPriority[] = ['first', 'last', 'strong', 'close'];
    const idx = order.indexOf(tower.targetPriority);
    const next = order[(idx + 1) % order.length];
    tower.targetPriority = next;
    return next;
  }

  private queueWaveSpawns(waveNumber: number, gameMode: GameModeId) {
    const plan = createWavePlan(waveNumber, gameMode);
    for (const entry of plan) {
      for (let i = 0; i < entry.count; i++) {
        this.pendingSpawns.push({
          type: entry.type,
          hpScale: entry.hpScale,
          delay: entry.interval,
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

    // Cooldowns
    this.spellCooldowns.laguna = Math.max(0, this.spellCooldowns.laguna - simDt);
    this.spellCooldowns.frost_nova = Math.max(0, this.spellCooldowns.frost_nova - simDt);
    this.spellCooldowns.glyph = Math.max(0, this.spellCooldowns.glyph - simDt);
    this.spellCooldowns.voodoo_hex = Math.max(0, this.spellCooldowns.voodoo_hex - simDt);
    this.glyphActiveTimer = Math.max(0, this.glyphActiveTimer - simDt);

    const mode = this.getMode();
    const lanes = getEffectiveStageLanes(this.activeStage, mode.reverseTrack);

    // Inter-wave countdown -> auto-spawn next enemy wave at 0
    if (!this.waveActive && this.nextWaveTimer > 0 && (this.endlessMode || this.wave < mode.totalWaves)) {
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
        this.creeps.push(
          createCreepInstance(
            this.nextEntityId++,
            next.type,
            next.hpScale,
            start.col + 0.5,
            start.row + 0.5,
            this.difficulty,
            routeIdx,
          ),
        );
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
    for (let i = 0; i < this.creeps.length; i++) {
      const c = this.creeps[i];
      if (!c.dead && !c.reachedEnd) {
        livingCreepCount += 1;
        if (c.type === 'roshan') {
          bossHpDigest += Math.round(c.hp);
          if (c.armorShred > bossArmorShred) bossArmorShred = c.armorShred;
        }
      }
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
      const totalBonus = clearBonus + interestBonus;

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
        if (interestBonus > 0) {
          this.setStatus(`Wave ${this.wave} Cleared! +${clearBonus}g (+${interestBonus}g Interest)`);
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
      this.masteryShards += 3;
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
      this.saveBestScore();
      this.evaluateAndPersistAchievements(true);
      this.phase = 'gameover';
      gameAudio.playDefeat();
    }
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
    const lanes = getEffectiveStageLanes(this.activeStage, this.getMode().reverseTrack);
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

      if (c.stunTimer > 0) {
        c.stunTimer -= dt;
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
      tower.recoil = Math.max(0, tower.recoil - dt * 6);
      tower.cooldown = Math.max(0, tower.cooldown - dt);
      if (tower.disabledTimer > 0) {
        tower.disabledTimer = Math.max(0, tower.disabledTimer - dt);
        tower.activeTargetId = null;
        continue;
      }

      const hero = HERO_BY_ID[tower.heroId];
      const stats = calculateTowerStats(hero, tower.level, tower.items, glyphOn, mastery);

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

      if (bestTarget) {
        tower.angle = Math.atan2(bestTarget.y - ty, bestTarget.x - tx);
        if (tower.cooldown <= 0) {
          tower.cooldown = 1 / stats.attackRate;
          tower.recoil = 1;
          const isCrit = Math.random() < stats.critChance;
          const dmg = Math.round(stats.damage * (isCrit ? stats.critMultiplier : 1));
          gameAudio.playHeroAttack(tower.heroId);
          if (isCrit) gameAudio.playCrit();

          if (hero.attackType === 'melee') {
            this.resolveMeleeStrike(tower, bestTarget, stats, dmg, isCrit, hero);
          } else {
            this.projectiles.push({
              id: this.nextEntityId++,
              heroId: tower.heroId,
              x: tx + Math.cos(tower.angle) * 0.22,
              y: ty + Math.sin(tower.angle) * 0.22,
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
              trueSight: hero.trueSight ?? false,
              shieldMultiplier: hero.shieldMultiplier ?? 1,
              color: isCrit ? '#fb7185' : hero.projectileColor,
              sourceTowerId: tower.id,
            });
          }
        }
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
      trueSight: hero.trueSight ?? false,
      shieldMultiplier: hero.shieldMultiplier ?? 1,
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
      this.gold += creep.bounty;
      this.kills += 1;
      this.score += creep.bounty * 5;
      this.careerProgress.lifetimeKills += 1;
      this.careerProgress.lifetimeGoldEarned += creep.bounty;
      this.totalEarnedGold += creep.bounty;
      recordWaveGold(this.goldByWave, this.wave, 'bounty', creep.bounty);
      if (tower) {
        tower.kills += 1;
        if (tower.level < 3) {
          const gainedXp = CREEP_BASE_STATS[creep.type].xp;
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
      } else {
        this.emitParticles(creep.x, creep.y, '#ef4444', 10, 2.2);
      }
      this.pushFloatingText({
        x: creep.x + 0.16,
        y: creep.y - creep.radius - 0.32,
        vx: 0.34,
        vy: -1.15,
        text: `+${creep.bounty}g`,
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
    let bestBossWaypoint = -1;

    for (let i = 0; i < this.creeps.length; i++) {
      const c = this.creeps[i];
      if (c.dead || c.reachedEnd) continue;
      livingCreeps += 1;
      if (c.type === 'roshan' && c.waypointIdx >= bestBossWaypoint) {
        bestBossWaypoint = c.waypointIdx;
        bossCreep = {
          name: c.name,
          hp: Math.max(0, Math.round(c.hp)),
          maxHp: Math.round(c.maxHp),
          shieldHp: Math.max(0, Math.round(c.shieldHp)),
          maxShieldHp: Math.max(0, Math.round(c.maxShieldHp)),
          armor: c.armor + c.bonusArmor,
          armorShred: c.armorShred,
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
      bossCreep,
      kills: this.kills,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      speedMultiplier: this.speedMultiplier,
      difficulty: this.difficulty,
      stageId: this.stageId,
      completedStages: { ...this.completedStages },
      stageStars: { ...this.stageStars },
      clearedModesByStage: clearedModesCopy,
      masteryShards: this.masteryShards,
      masteryRanks: { ...this.masteryRanks },
      masteryActive: mode.allowMastery,
      muted: this.muted,
      showDamageNumbers: this.showDamageNumbers,
      audioSettings: { ...this.audioSettings },
      selectedBuildHero: this.selectedBuildHero,
      selectedTower: selectedTower ? { ...selectedTower, items: [...selectedTower.items] } : null,
      targetingSpell: this.targetingSpell,
      spellCooldowns: {
        laguna: Number(this.spellCooldowns.laguna.toFixed(1)),
        frost_nova: Number(this.spellCooldowns.frost_nova.toFixed(1)),
        glyph: Number(this.spellCooldowns.glyph.toFixed(1)),
        voodoo_hex: Number(this.spellCooldowns.voodoo_hex.toFixed(1)),
      },
      glyphActiveTimer: Number(this.glyphActiveTimer.toFixed(1)),
      towersCount: this.towers.length,
      maxTowers: mode.maxTowers,
      mvpHero,
      earnedStars: this.earnedStars,
      elapsedSeconds: Math.round(this.elapsedSeconds),
      statusMessage: this.statusMessage,
      recentLevelUp: this.recentLevelUp ? { ...this.recentLevelUp } : null,
      tacticalPings: this.tacticalPings.length > 0 ? this.tacticalPings.map((p) => ({ ...p })) : [],
      goldByWave: this.goldByWave.map((entry) => ({ ...entry })),
      careerProgress: { ...this.careerProgress },
      unlockedAchievements: { ...this.unlockedAchievements },
    };
  }
}
