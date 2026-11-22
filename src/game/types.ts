import type { CareerProgress, UnlockedAchievementMap } from './achievements';

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type HeroId =
  | 'storm_knight'
  | 'flame_weaver'
  | 'frost_ranger'
  | 'earthwarden'
  | 'juggernaut'
  | 'crystal_maiden'
  | 'sniper'
  | 'zeus'
  | 'phantom_assassin'
  | 'invoker';

export type ItemId = 'crystalys' | 'desolator' | 'maelstrom' | 'agh_shard';

export type SpellId = 'laguna' | 'frost_nova' | 'glyph';

export type CreepType = 'melee' | 'wolf' | 'siege' | 'acolyte' | 'roshan';

export type TileKind = 'pad' | 'lane' | 'forest' | 'river' | 'spawn' | 'ancient';

export type TargetPriority = 'first' | 'last' | 'strong' | 'close';

export type TacticalPingKind = 'alert' | 'danger' | 'build' | 'defend';

export interface TacticalPing {
  id: number;
  x: number;
  y: number;
  col: number;
  row: number;
  kind: TacticalPingKind;
  label: string;
  color: string;
  life: number;
  maxLife: number;
}

export type DifficultyLevel = 'easy' | 'normal' | 'hard';

export interface DifficultyDef {
  id: DifficultyLevel;
  label: string;
  creepHpMultiplier: number;
  goldMultiplier: number;
  summary: string;
}

export type MusicTrackId = 'auto' | 'radiant_vigil' | 'dire_approach' | 'roshan_sanctum';

export interface AudioSettings {
  musicEnabled: boolean;
  musicVolume: number; // 0..1
  musicTrack: MusicTrackId;
  sfxEnabled: boolean;
}

export interface GridCoord {
  col: number;
  row: number;
}

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  role: string;
  hotkey: string;
  cost: number;
  damage: number;
  range: number; // in grid tiles
  attackRate: number; // attacks per second
  splashRadius: number; // in tiles, 0 for single-target
  slowPct: number; // 0..1
  slowDuration: number;
  stunDuration: number;
  armorPierce: number; // 0..1 fraction ignored
  critChance?: number;
  critMultiplier?: number;
  chainTargets?: number;
  chainDamage?: number;
  accentColor: string;
  projectileColor: string;
  portraitSrc: string;
  abilityHint: string;
}

export interface ItemDef {
  id: ItemId;
  name: string;
  cost: number;
  shortEffect: string;
  accentColor: string;
  bonusDamage: number;
  bonusAttackSpeedPct: number;
  bonusRange: number;
  critChance: number;
  critMultiplier: number;
  armorShred: number;
  chainTargets: number;
  chainDamage: number;
}

export interface SpellDef {
  id: SpellId;
  name: string;
  hotkey: string;
  cooldown: number;
  radius: number; // in tiles (0 for global)
  damage: number;
  description: string;
  accentColor: string;
  requiresTarget: boolean;
}

export interface Tower {
  id: number;
  heroId: HeroId;
  col: number;
  row: number;
  level: 1 | 2 | 3;
  xp: number;
  levelUpTimer: number;
  items: ItemId[];
  cooldown: number;
  angle: number;
  recoil: number; // 0..1 animation decay
  targetPriority: TargetPriority;
  activeTargetId?: number | null;
  kills: number;
  totalDamage: number;
}

export interface Creep {
  id: number;
  type: CreepType;
  name: string;
  x: number; // in tile space (col + 0.5)
  y: number; // in tile space (row + 0.5)
  waypointIdx: number;
  hp: number;
  displayHp?: number;
  maxHp: number;
  armor: number;
  armorShred: number;
  speed: number; // tiles per second
  bounty: number;
  ancientDamage: number;
  radius: number;
  slowTimer: number;
  slowFactor: number;
  stunTimer: number;
  hitFlashTimer: number;
  abilityTimer: number;
  sprintTimer: number;
  slamTelegraphTimer: number;
  dead: boolean;
  koTimer: number; // 0..0.35s KO dissolve
  reachedEnd: boolean;
  walkPhase: number;
  angle: number;
}

export interface Projectile {
  id: number;
  heroId: HeroId;
  x: number;
  y: number;
  targetId: number;
  lastTargetX: number;
  lastTargetY: number;
  speed: number;
  damage: number;
  isCrit: boolean;
  splashRadius: number;
  slowPct: number;
  slowDuration: number;
  stunDuration: number;
  armorPierce: number;
  armorShred: number;
  chainTargets: number;
  chainDamage: number;
  color: string;
  sourceTowerId: number;
}

export interface VisualArc {
  points: Array<{ x: number; y: number }>;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export type FloatingTextKind =
  | 'damage'
  | 'crit'
  | 'amplified'
  | 'resisted'
  | 'splash'
  | 'lightning'
  | 'spell'
  | 'gold';

export interface FloatingText {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  text: string;
  subText?: string;
  color: string;
  strokeColor?: string;
  kind?: FloatingTextKind;
  life: number;
  maxLife: number;
  scale: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface WaveSpawnEntry {
  type: CreepType;
  count: number;
  interval: number;
  hpScale: number;
}

export interface ComputedTowerStats {
  damage: number;
  attackRate: number;
  range: number;
  splashRadius: number;
  slowPct: number;
  slowDuration: number;
  stunDuration: number;
  armorPierce: number;
  critChance: number;
  critMultiplier: number;
  armorShred: number;
  chainTargets: number;
  chainDamage: number;
}

export interface WaveGoldEntry {
  wave: number;
  bountyGold: number;
  bonusGold: number;
  totalGold: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  gold: number;
  ancientHp: number;
  maxAncientHp: number;
  wave: number;
  totalWaves: number;
  endlessMode: boolean;
  waveActive: boolean;
  nextWaveTimer: number;
  nextWaveDuration: number;
  creepsRemaining: number;
  bossCreep: {
    name: string;
    hp: number;
    maxHp: number;
    armor: number;
    armorShred: number;
  } | null;
  kills: number;
  score: number;
  bestScore: number;
  speedMultiplier: 1 | 2;
  difficulty: DifficultyLevel;
  muted: boolean;
  showDamageNumbers: boolean;
  audioSettings: AudioSettings;
  selectedBuildHero: HeroId | null;
  selectedTower: Tower | null;
  targetingSpell: SpellId | null;
  spellCooldowns: Record<SpellId, number>;
  glyphActiveTimer: number;
  towersCount: number;
  elapsedSeconds: number;
  statusMessage: string | null;
  recentLevelUp: HeroLevelUpNotice | null;
  tacticalPings: TacticalPing[];
  goldByWave: WaveGoldEntry[];
  careerProgress: CareerProgress;
  unlockedAchievements: UnlockedAchievementMap;
}

export interface HeroLevelUpNotice {
  towerId: number;
  heroId: HeroId;
  heroName: string;
  newLevel: 2 | 3;
  remainingSec: number;
}

export interface ForgedImage {
  id: string;
  imageDataUrl: string;
  prompt: string;
  model: 'gemini-nano-banana-2.1' | 'gemini-3-pro-image-preview';
  imageSize: '1K' | '2K' | '4K';
  aspectRatio: string;
  createdAt: number;
}
