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
  CREEP_BASE_STATS,
  DIFFICULTY_BY_ID,
  GRID_COLS,
  GRID_ROWS,
  HERO_BY_ID,
  INITIAL_ANCIENT_HP,
  INITIAL_GOLD,
  INTER_WAVE_COUNTDOWN_SECONDS,
  ITEM_BY_ID,
  LANE_WAYPOINTS,
  MAP_GRID,
  SPELL_BY_ID,
  TOTAL_WAVES,
} from './data';
import {
  applyHeroXpGain,
  calculateDamageAfterArmor,
  calculateTowerStats,
  canAfford,
  checkOutcome,
  createCreepInstance,
  createInitialGoldByWave,
  createWavePlan,
  getSellValue,
  getUpgradeCost,
  isTileBuildable,
  recordWaveGold,
  scaleWaveClearBonus,
  selectTowerTarget,
} from './rules';
import type {
  AudioSettings,
  Creep,
  DifficultyLevel,
  FloatingText,
  GamePhase,
  HeroId,
  HeroLevelUpNotice,
  HudSnapshot,
  ItemId,
  MusicTrackId,
  Particle,
  Projectile,
  ShockwaveRing,
  SpellId,
  TacticalPing,
  TacticalPingKind,
  TargetPriority,
  Tower,
  VisualArc,
  WaveGoldEntry,
  WaveSpawnEntry,
} from './types';

export const TACTICAL_PING_DURATION_SECONDS = 3.0;
const MAX_TACTICAL_PINGS = 6;
const PARTICLE_POOL_SIZE = 256;
const MAX_FLOATING_TEXTS = 84;
const BEST_SCORE_KEY = 'dota_defense_td_best_score';
const AUDIO_SETTINGS_KEY = 'dota_defense_td_audio_settings';
const DIFFICULTY_KEY = 'dota_defense_td_difficulty';
const DAMAGE_NUMBERS_KEY = 'dota_defense_td_damage_numbers';
const VALID_DIFFICULTIES = new Set<DifficultyLevel>(['easy', 'normal', 'hard']);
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
}

export class GameEngine {
  public phase: GamePhase = 'title';
  public gold = INITIAL_GOLD;
  public ancientHp = INITIAL_ANCIENT_HP;
  public maxAncientHp = INITIAL_ANCIENT_HP;
  public wave = 0;
  public endlessMode = false;
  public waveActive = false;
  public nextWaveTimer = 0;
  public nextWaveDuration = INTER_WAVE_COUNTDOWN_SECONDS;
  public kills = 0;
  public score = 0;
  public bestScore = 0;
  public speedMultiplier: 1 | 2 = 1;
  public difficulty: DifficultyLevel = 'normal';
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
  };
  public glyphActiveTimer = 0;

  public towers: Tower[] = [];
  public creeps: Creep[] = [];
  public projectiles: Projectile[] = [];
  public visualArcs: VisualArc[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public floatingTexts: FloatingText[] = [];
  public particles: Particle[] = [];
  public tacticalPings: TacticalPing[] = [];

  public hitstopTimer = 0;
  public trauma = 0;
  public statusMessage: string | null = null;
  private statusMessageTimer = 0;
  public recentLevelUp: HeroLevelUpNotice | null = null;

  private pendingSpawns: PendingSpawn[] = [];
  private spawnTimer = 0;
  private nextEntityId = 1;
  private particleCursor = 0;
  private creepById = new Map<number, Creep>();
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
    }
  }

  public resetMatch(startImmediately: boolean) {
    this.gold = INITIAL_GOLD;
    this.ancientHp = INITIAL_ANCIENT_HP;
    this.wave = 0;
    this.endlessMode = false;
    this.waveActive = false;
    this.nextWaveTimer = 0;
    this.kills = 0;
    this.score = 0;
    this.elapsedSeconds = 0;
    this.selectedBuildHero = 'storm_knight';
    this.selectedTowerId = null;
    this.targetingSpell = null;
    this.spellCooldowns = { laguna: 0, frost_nova: 0, glyph: 0 };
    this.glyphActiveTimer = 0;
    this.towers = [];
    this.creeps = [];
    this.projectiles = [];
    this.visualArcs = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.pendingSpawns = [];
    this.spawnTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.statusMessage = null;
    this.statusMessageTimer = 0;
    this.recentLevelUp = null;
    this.tacticalPings = [];
    this.creepById.clear();
    this.chainHitIds.clear();
    this.goldByWave = createInitialGoldByWave();
    for (const p of this.particles) p.active = false;
    this.phase = startImmediately ? 'playing' : 'title';
  }

  public hasActiveVisualEffects(): boolean {
    if (
      this.trauma > 0 ||
      this.visualArcs.length > 0 ||
      this.shockwaves.length > 0 ||
      this.floatingTexts.length > 0 ||
      this.tacticalPings.length > 0
    ) {
      return true;
    }
    for (const p of this.particles) {
      if (p.active) return true;
    }
    return false;
  }

  private countLivingCreeps(): number {
    let count = 0;
    for (const c of this.creeps) {
      if (!c.dead && !c.reachedEnd) count += 1;
    }
    return count;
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

  public toggleSpeed(): 1 | 2 {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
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
    this.spellCooldowns.glyph = SPELL_BY_ID.glyph.cooldown;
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
    const def = SPELL_BY_ID[spellId];
    if (this.spellCooldowns[spellId] > 0) {
      this.targetingSpell = null;
      return;
    }

    this.spellCooldowns[spellId] = def.cooldown;
    this.targetingSpell = null;
    gameAudio.playSpell(spellId === 'laguna' ? 'laguna' : 'frost_nova');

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

      for (const creep of this.creeps) {
        if (creep.dead) continue;
        const dist = Math.hypot(creep.x - tileX, creep.y - tileY);
        if (dist <= def.radius) {
          this.damageCreep(creep, def.damage, true, null, {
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

      for (const creep of this.creeps) {
        if (creep.dead) continue;
        const dist = Math.hypot(creep.x - tileX, creep.y - tileY);
        if (dist <= def.radius) {
          this.damageCreep(creep, def.damage, false, null, {
            hitSource: 'spell',
            spellLabel: 'NOVA',
            accentColor: '#67e8f9',
          });
          creep.slowFactor = 0.35;
          creep.slowTimer = Math.max(creep.slowTimer, 3.5);
          creep.stunTimer = Math.max(creep.stunTimer, 0.8);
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
    const tileKind = MAP_GRID[row]?.[col] ?? 'forest';

    let kind: TacticalPingKind;
    if (forcedKind) {
      kind = forcedKind;
    } else {
      const nearCreep = this.creeps.some(
        (c) => !c.dead && !c.reachedEnd && Math.hypot(c.x - clampedX, c.y - clampedY) <= 0.85,
      );
      const hasTower = this.towers.some((t) => t.col === col && t.row === row);
      if (nearCreep || tileKind === 'spawn') {
        kind = 'danger';
      } else if (hasTower || tileKind === 'ancient') {
        kind = 'defend';
      } else if (isTileBuildable(MAP_GRID, col, row, this.towers)) {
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
    const hero = HERO_BY_ID[heroId];
    if (!isTileBuildable(MAP_GRID, col, row, this.towers)) {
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
      angle: 0,
      recoil: 0,
      targetPriority: 'first',
      activeTargetId: null,
      kills: 0,
      totalDamage: 0,
    };
    this.towers.push(tower);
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
    const tower = this.towers.find((t) => t.id === this.selectedTowerId);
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
    const tower = this.towers.find((t) => t.id === this.selectedTowerId);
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
    const idx = this.towers.findIndex((t) => t.id === this.selectedTowerId);
    if (idx === -1) return false;
    const tower = this.towers[idx];
    const hero = HERO_BY_ID[tower.heroId];
    const refund = getSellValue(hero, tower.level, tower.items);
    this.gold += refund;
    this.towers.splice(idx, 1);
    this.selectedTowerId = null;
    this.emitParticles(tower.col + 0.5, tower.row + 0.5, '#fbbf24', 10, 1.8);
    gameAudio.playGold();
    this.setStatus(`Dismissed ${hero.name} (+${refund}g).`);
    return true;
  }

  public setSelectedTowerPriority(priority: TargetPriority): boolean {
    const tower = this.towers.find((t) => t.id === this.selectedTowerId);
    if (!tower) return false;
    tower.targetPriority = priority;
    return true;
  }

  public cycleSelectedTowerPriority(): TargetPriority | null {
    const tower = this.towers.find((t) => t.id === this.selectedTowerId);
    if (!tower) return null;
    const order: TargetPriority[] = ['first', 'last', 'strong', 'close'];
    const idx = order.indexOf(tower.targetPriority);
    const next = order[(idx + 1) % order.length];
    tower.targetPriority = next;
    return next;
  }

  public startNextWave(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.waveActive || (!this.endlessMode && this.wave >= TOTAL_WAVES)) return false;

    const earlyBonus =
      this.nextWaveTimer > 0.2 ? Math.max(2, Math.round(this.nextWaveTimer * 1.5)) : 0;
    this.nextWaveTimer = 0;
    this.wave += 1;
    this.waveActive = true;

    if (earlyBonus > 0) {
      this.gold += earlyBonus;
      this.score += earlyBonus * 2;
      this.careerProgress.lifetimeGoldEarned += earlyBonus;
      recordWaveGold(this.goldByWave, this.wave, 'bonus', earlyBonus);
      gameAudio.playGold();
    }

    const plan = createWavePlan(this.wave);
    this.pendingSpawns = [];
    for (const entry of plan) {
      for (let i = 0; i < entry.count; i++) {
        this.pendingSpawns.push({
          type: entry.type,
          hpScale: entry.hpScale,
          delay: entry.interval,
        });
      }
    }
    this.spawnTimer = 0.15;
    gameAudio.playWaveHorn();
    this.setStatus(
      this.wave % 5 === 0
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
    this.glyphActiveTimer = Math.max(0, this.glyphActiveTimer - simDt);

    // Inter-wave countdown -> auto-spawn next enemy wave at 0
    if (!this.waveActive && this.nextWaveTimer > 0 && (this.endlessMode || this.wave < TOTAL_WAVES)) {
      this.nextWaveTimer = Math.max(0, this.nextWaveTimer - simDt);
      if (this.nextWaveTimer <= 0) {
        this.startNextWave();
      }
    }

    // Spawner
    if (this.waveActive && this.pendingSpawns.length > 0) {
      this.spawnTimer -= simDt;
      if (this.spawnTimer <= 0) {
        const next = this.pendingSpawns.shift()!;
        const start = LANE_WAYPOINTS[0];
        this.creeps.push(
          createCreepInstance(
            this.nextEntityId++,
            next.type,
            next.hpScale,
            start.col + 0.5,
            start.row + 0.5,
            this.difficulty,
          ),
        );
        this.spawnTimer = next.delay;
      }
    }

    // Update creeps
    this.updateCreeps(simDt);

    // Refresh living creep index for O(1) projectile tracking
    this.creepById.clear();
    for (const c of this.creeps) {
      if (!c.dead) this.creepById.set(c.id, c);
    }

    // Update towers
    this.updateTowers(simDt);

    // Update projectiles
    this.updateProjectiles(simDt);

    // Wave completion check (zero-allocation)
    const livingCreepCount = this.countLivingCreeps();
    if (this.waveActive && this.pendingSpawns.length === 0 && livingCreepCount === 0) {
      this.waveActive = false;
      const clearBonus = scaleWaveClearBonus(this.wave, this.difficulty);
      this.gold += clearBonus;
      this.score += clearBonus * 2;
      this.careerProgress.lifetimeGoldEarned += clearBonus;
      recordWaveGold(this.goldByWave, this.wave, 'bonus', clearBonus);
      gameAudio.playGold();
      this.evaluateAndPersistAchievements(true);
      if (this.endlessMode || this.wave < TOTAL_WAVES) {
        this.nextWaveTimer = this.nextWaveDuration;
        this.setStatus(`Wave ${this.wave} Cleared! +${clearBonus}g Bonus`);
      }
    }

    // Outcome check
    const outcome = checkOutcome({
      ancientHp: this.ancientHp,
      wave: this.wave,
      totalWaves: TOTAL_WAVES,
      endlessMode: this.endlessMode,
      waveActive: this.waveActive,
      livingCreepsCount: livingCreepCount,
      pendingSpawnsCount: this.pendingSpawns.length,
    });

    if (outcome === 'victory') {
      this.score += this.ancientHp * 50 + this.gold;
      this.saveBestScore();
      this.careerProgress.totalVictories += 1;
      this.evaluateAndPersistAchievements(true);
      this.phase = 'victory';
      gameAudio.playVictory();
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

  private updateCreeps(dt: number) {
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
          this.creeps.splice(i, 1);
        }
        continue;
      }

      if (c.slowTimer > 0) {
        c.slowTimer -= dt;
        if (c.slowTimer <= 0) c.slowFactor = 1;
      }

      if (c.stunTimer > 0) {
        c.stunTimer -= dt;
        continue;
      }

      // Archetype distinct behavior policies
      let moveSpeed = c.speed * c.slowFactor;
      if (c.type === 'wolf') {
        c.sprintTimer -= dt;
        if (c.sprintTimer <= 0) {
          c.sprintTimer = 3.0;
        } else if (c.sprintTimer > 1.9) {
          moveSpeed *= 1.55;
        }
      } else if (c.type === 'acolyte') {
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
          for (const ally of this.creeps) {
            if (ally.dead) continue;
            if (Math.hypot(ally.x - c.x, ally.y - c.y) <= 1.65) {
              ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * 0.14));
            }
          }
        }
      } else if (c.type === 'roshan') {
        if (c.slamTelegraphTimer > 0) {
          c.slamTelegraphTimer -= dt;
          moveSpeed *= 0.35;
          if (c.slamTelegraphTimer <= 0) {
            this.trauma = Math.min(1, this.trauma + 0.25);
            this.shockwaves.push({
              x: c.x,
              y: c.y,
              radius: 0.25,
              maxRadius: 2.2,
              color: '#f59e0b',
              life: 0.45,
              maxLife: 0.45,
            });
            for (const ally of this.creeps) {
              if (!ally.dead && Math.hypot(ally.x - c.x, ally.y - c.y) <= 2.2) {
                ally.slowTimer = 0;
                ally.slowFactor = 1;
              }
            }
          }
        } else {
          c.abilityTimer -= dt;
          if (c.abilityTimer <= 0) {
            c.abilityTimer = 5.5;
            c.slamTelegraphTimer = 0.65; // Visible telegraph ring before roar
          }
        }
      }

      // Move toward next waypoint
      const wp = LANE_WAYPOINTS[c.waypointIdx];
      if (!wp) {
        c.reachedEnd = true;
        this.ancientHp = Math.max(0, this.ancientHp - c.ancientDamage);
        this.trauma = Math.min(1, this.trauma + 0.35);
        gameAudio.playAncientHit();
        this.emitParticles(c.x, c.y, '#ef4444', 14, 2.5);
        this.creeps.splice(i, 1);
        continue;
      }

      const targetX = wp.col + 0.5;
      const targetY = wp.row + 0.5;
      const dx = targetX - c.x;
      const dy = targetY - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001) {
        c.angle = Math.atan2(dy, dx);
      }
      const stepDist = moveSpeed * dt;

      if (dist <= stepDist) {
        c.x = targetX;
        c.y = targetY;
        c.waypointIdx += 1;
      } else {
        c.x += (dx / dist) * stepDist;
        c.y += (dy / dist) * stepDist;
      }
      c.walkPhase += stepDist * 6.5;
    }
  }

  private updateTowers(dt: number) {
    const glyphOn = this.glyphActiveTimer > 0;
    for (const tower of this.towers) {
      tower.recoil = Math.max(0, tower.recoil - dt * 6);
      tower.cooldown = Math.max(0, tower.cooldown - dt);

      const hero = HERO_BY_ID[tower.heroId];
      const stats = calculateTowerStats(hero, tower.level, tower.items, glyphOn);

      const tx = tower.col + 0.5;
      const ty = tower.row + 0.5;

      // Acquire target inside range using the hero's configured TargetPriority
      const bestTarget = selectTowerTarget(
        tx,
        ty,
        stats.range,
        tower.targetPriority,
        this.creeps,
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

          this.projectiles.push({
            id: this.nextEntityId++,
            heroId: tower.heroId,
            x: tx + Math.cos(tower.angle) * 0.22,
            y: ty + Math.sin(tower.angle) * 0.22,
            targetId: bestTarget.id,
            lastTargetX: bestTarget.x,
            lastTargetY: bestTarget.y,
            speed:
              tower.heroId === 'sniper'
                ? 15.0
                : tower.heroId === 'frost_ranger' || tower.heroId === 'zeus'
                  ? 11.0
                  : tower.heroId === 'juggernaut' || tower.heroId === 'phantom_assassin'
                    ? 9.8
                    : 8.4,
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
            color: isCrit ? '#fb7185' : hero.projectileColor,
            sourceTowerId: tower.id,
          });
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

  private resolveProjectileImpact(p: Projectile, directTarget: Creep | null) {
    const tower = this.towers.find((t) => t.id === p.sourceTowerId) ?? null;

    if (p.splashRadius > 0) {
      this.shockwaves.push({
        x: p.lastTargetX,
        y: p.lastTargetY,
        radius: 0.1,
        maxRadius: p.splashRadius * 0.72,
        color: p.color,
        life: 0.22,
        maxLife: 0.22,
      });
      this.emitParticles(p.lastTargetX, p.lastTargetY, p.color, 9, 2.2);

      for (const creep of this.creeps) {
        if (creep.dead) continue;
        const d = Math.hypot(creep.x - p.lastTargetX, creep.y - p.lastTargetY);
        if (d <= p.splashRadius) {
          const isPrimary = creep.id === directTarget?.id;
          const falloff = isPrimary ? 1 : 0.72;
          this.applyHitToCreep(creep, p, Math.round(p.damage * falloff), tower, !isPrimary);
        }
      }
    } else if (directTarget && !directTarget.dead) {
      this.emitParticles(directTarget.x, directTarget.y, p.color, 6, 1.8);
      this.applyHitToCreep(directTarget, p, p.damage, tower, false);
    }

    // Maelstrom chain lightning
    if (p.chainTargets > 0) {
      let currentX = p.lastTargetX;
      let currentY = p.lastTargetY;
      const hitIds = this.chainHitIds;
      hitIds.clear();
      if (directTarget) hitIds.add(directTarget.id);

      for (let bounce = 0; bounce < p.chainTargets; bounce++) {
        let nextCreep: Creep | null = null;
        let bestDist = 2.6;
        for (const c of this.creeps) {
          if (c.dead || hitIds.has(c.id)) continue;
          const d = Math.hypot(c.x - currentX, c.y - currentY);
          if (d < bestDist) {
            bestDist = d;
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
        this.damageCreep(nextCreep, p.chainDamage, false, tower, {
          hitSource: 'lightning',
          rawDamage: p.chainDamage,
        });
        currentX = nextCreep.x;
        currentY = nextCreep.y;
      }
    }
  }

  private applyHitToCreep(
    creep: Creep,
    p: Projectile,
    rawDmg: number,
    tower: Tower | null,
    isSplash = false,
  ) {
    if (p.armorShred > creep.armorShred) {
      creep.armorShred = p.armorShred;
    }
    const finalDmg = calculateDamageAfterArmor(
      rawDmg,
      creep.armor,
      creep.armorShred,
      p.armorPierce,
    );
    if (p.slowPct > 0) {
      creep.slowFactor = Math.min(creep.slowFactor, 1 - p.slowPct);
      creep.slowTimer = Math.max(creep.slowTimer, p.slowDuration);
    }
    if (p.stunDuration > 0 && Math.random() < 0.35) {
      creep.stunTimer = Math.max(creep.stunTimer, p.stunDuration);
    }
    this.damageCreep(creep, finalDmg, p.isCrit, tower, {
      hitSource: isSplash ? 'splash' : 'tower',
      rawDamage: rawDmg,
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
    },
  ) {
    if (creep.dead) return;
    creep.hp -= amount;
    creep.hitFlashTimer = 0.06;
    if (tower) tower.totalDamage += amount;

    this.spawnDamageFloatingText(creep, amount, isCrit, meta);

    if (creep.hp <= 0) {
      creep.hp = 0;
      creep.dead = true;
      creep.koTimer = 0.3;
      this.gold += creep.bounty;
      this.kills += 1;
      this.score += creep.bounty * 5;
      this.careerProgress.lifetimeKills += 1;
      this.careerProgress.lifetimeGoldEarned += creep.bounty;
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

      if (creep.type === 'roshan') {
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
    const selectedTower =
      this.towers.find((t) => t.id === this.selectedTowerId) ?? null;
    const livingCreeps = this.creeps.reduce(
      (acc, c) => (c.dead || c.reachedEnd ? acc : acc + 1),
      0,
    );

    let bossCreep: HudSnapshot['bossCreep'] = null;
    let bestBossWaypoint = -1;
    for (const c of this.creeps) {
      if (!c.dead && !c.reachedEnd && c.type === 'roshan' && c.waypointIdx >= bestBossWaypoint) {
        bestBossWaypoint = c.waypointIdx;
        bossCreep = {
          name: c.name,
          hp: Math.max(0, Math.round(c.hp)),
          maxHp: Math.round(c.maxHp),
          armor: c.armor,
          armorShred: c.armorShred,
        };
      }
    }

    return {
      phase: this.phase,
      gold: Math.round(this.gold),
      ancientHp: Math.round(this.ancientHp),
      maxAncientHp: this.maxAncientHp,
      wave: this.wave,
      totalWaves: this.endlessMode ? Math.max(20, this.wave) : TOTAL_WAVES,
      endlessMode: this.endlessMode,
      waveActive: this.waveActive,
      nextWaveTimer: Number(this.nextWaveTimer.toFixed(1)),
      nextWaveDuration: this.nextWaveDuration,
      creepsRemaining: livingCreeps + this.pendingSpawns.length,
      bossCreep,
      kills: this.kills,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      speedMultiplier: this.speedMultiplier,
      difficulty: this.difficulty,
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
      },
      glyphActiveTimer: Number(this.glyphActiveTimer.toFixed(1)),
      towersCount: this.towers.length,
      elapsedSeconds: Math.round(this.elapsedSeconds),
      statusMessage: this.statusMessage,
      recentLevelUp: this.recentLevelUp ? { ...this.recentLevelUp } : null,
      tacticalPings: this.tacticalPings.map((p) => ({ ...p })),
      goldByWave: this.goldByWave.map((entry) => ({ ...entry })),
      careerProgress: { ...this.careerProgress },
      unlockedAchievements: { ...this.unlockedAchievements },
    };
  }
}
