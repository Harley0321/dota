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
  | 'invoker'
  // Strength (31)
  | 'alchemist'
  | 'axe'
  | 'bristleback'
  | 'centaur_warrunner'
  | 'chaos_knight'
  | 'dawnbreaker'
  | 'doom'
  | 'dragon_knight'
  | 'earth_spirit'
  | 'elder_titan'
  | 'huskar'
  | 'kunkka'
  | 'largo'
  | 'legion_commander'
  | 'lifestealer'
  | 'mars'
  | 'night_stalker'
  | 'ogre_magi'
  | 'omniknight'
  | 'primal_beast'
  | 'pudge'
  | 'slardar'
  | 'spirit_breaker'
  | 'tidehunter'
  | 'timbersaw'
  | 'tiny'
  | 'treant_protector'
  | 'tusk'
  | 'underlord'
  | 'undying'
  | 'wraith_king'
  // Agility (32)
  | 'anti_mage'
  | 'arc_warden'
  | 'bloodseeker'
  | 'bounty_hunter'
  | 'broodmother'
  | 'clinkz'
  | 'ember_spirit'
  | 'faceless_void'
  | 'gyrocopter'
  | 'hoodwink'
  | 'kez'
  | 'lone_druid'
  | 'luna'
  | 'medusa'
  | 'meepo'
  | 'mirana'
  | 'monkey_king'
  | 'morphling'
  | 'naga_siren'
  | 'phantom_lancer'
  | 'razor'
  | 'riki'
  | 'shadow_fiend'
  | 'slark'
  | 'spectre'
  | 'templar_assassin'
  | 'terrorblade'
  | 'troll_warlord'
  | 'ursa'
  | 'vengeful_spirit'
  | 'viper'
  | 'weaver'
  // Intelligence (31)
  | 'ancient_apparition'
  | 'chen'
  | 'dark_seer'
  | 'dark_willow'
  | 'death_prophet'
  | 'disruptor'
  | 'enchantress'
  | 'grimstroke'
  | 'jakiro'
  | 'keeper_of_the_light'
  | 'leshrac'
  | 'lich'
  | 'lion'
  | 'muerta'
  | 'necrophos'
  | 'oracle'
  | 'outworld_destroyer'
  | 'puck'
  | 'pugna'
  | 'queen_of_pain'
  | 'ringmaster'
  | 'rubick'
  | 'shadow_demon'
  | 'shadow_shaman'
  | 'silencer'
  | 'skywrath_mage'
  | 'storm_spirit'
  | 'tinker'
  | 'warlock'
  | 'winter_wyvern'
  | 'witch_doctor'
  // Universal (23)
  | 'abaddon'
  | 'bane'
  | 'batrider'
  | 'beastmaster'
  | 'brewmaster'
  | 'clockwerk'
  | 'dazzle'
  | 'enigma'
  | 'io'
  | 'lycan'
  | 'magnus'
  | 'marci'
  | 'natures_prophet'
  | 'nyx_assassin'
  | 'pangolier'
  | 'phoenix'
  | 'sand_king'
  | 'snapfire'
  | 'techies'
  | 'venomancer'
  | 'visage'
  | 'void_spirit'
  | 'windranger';

export type BaseItemId =
  | 'crystalys'
  | 'desolator'
  | 'maelstrom'
  | 'agh_shard'
  | 'monkey_king_bar'
  | 'hand_of_midas'
  | 'octarine_core'
  | 'bloodthorn';

export type MythicItemId =
  | 'stygian_reaver'
  | 'mjollnir_scepter'
  | 'divine_bloodthorn'
  | 'philosophers_crown';

export type ItemId = BaseItemId | MythicItemId;

export type SpellId = 'laguna' | 'frost_nova' | 'glyph' | 'voodoo_hex';

export type CreepType = 'melee' | 'wolf' | 'siege' | 'acolyte' | 'roshan';

export type TileKind = 'pad' | 'lane' | 'forest' | 'river' | 'spawn' | 'ancient';

export type StageId = string;

export type StageDifficultyTier = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';

export type GameModeId =
  | 'standard'
  | 'reverse'
  | 'apopalypse'
  | 'chimps'
  | 'iron'
  | 'boss_rush';

export interface GameModeDef {
  id: GameModeId;
  name: string;
  shortName: string;
  inspiredBy: string;
  badgeColor: string;
  summary: string;
  rulesHint: string;
  startingGold: number;
  startingAncientHp: number;
  totalWaves: number;
  maxTowers: number | null;
  allowSelling: boolean;
  allowSpells: boolean;
  allowMastery: boolean;
  allowWaveBonusGold: boolean;
  reverseTrack: boolean;
  continuousWaves: boolean;
  bossEveryWave: boolean;
}

export type MasteryId =
  | 'combat_training'
  | 'eagle_eye'
  | 'treasury_interest'
  | 'war_chest'
  | 'arcane_cdr'
  | 'elemental_combo';

export interface MasteryNodeDef {
  id: MasteryId;
  name: string;
  branch: 'Heroes' | 'Economy' | 'Arcane';
  maxRank: number;
  costPerRank: number;
  summary: string;
  rankEffectLabel: (rank: number) => string;
}

export type MasteryRanks = Record<MasteryId, number>;

export type SpeedMultiplier = 1 | 2 | 3;

export interface StageTheme {
  name: string;
  laneEven: string;
  laneOdd: string;
  laneBorder: string;
  guideLine: string;
  forestBg: string;
  forestOuter: string;
  forestInner: string;
  riverBg: string;
  riverWave: string;
  padDark: string;
  padLight: string;
  padStroke: string;
}

export interface StageDef {
  id: StageId;
  stageNumber: number;
  name: string;
  shortName: string;
  archetype: string;
  inspiredBy: string;
  difficultyLabel: StageDifficultyTier;
  description: string;
  rawMap: string[];
  grid: TileKind[][];
  lanes: GridCoord[][];
  theme: StageTheme;
  isCustom?: boolean;
}

export type TargetPriority = 'first' | 'last' | 'strong' | 'close' | 'shielded' | 'stealth';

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

export type HeroAttackType = 'melee' | 'ranged';

export type TalentBranchChoice = 'a' | 'b';

export interface HeroTalentOption {
  branch: TalentBranchChoice;
  name: string;
  shortEffect: string;
  bonusDamagePct?: number;
  bonusAttackSpeedPct?: number;
  bonusRange?: number;
  bonusSplashRadius?: number;
  bonusSlowPct?: number;
  bonusStunDuration?: number;
  bonusCritChance?: number;
  bonusCritMultiplier?: number;
  bonusArmorPierce?: number;
  bonusChainTargets?: number;
  bonusChainDamage?: number;
  grantTrueSight?: boolean;
  ultCooldownMult?: number;
}

export interface HeroTalentTree {
  lv2: { a: HeroTalentOption; b: HeroTalentOption };
  lv3: { a: HeroTalentOption; b: HeroTalentOption };
}

export type HeroUltEffectKind =
  | 'rage_buff'
  | 'multi_burst'
  | 'frost_volley'
  | 'echo_stun'
  | 'omni_crit'
  | 'blizzard_nova'
  | 'assassinate_snipe'
  | 'global_wrath'
  | 'phantom_flurry'
  | 'cataclysm_top3';

export interface HeroUltimateDef {
  name: string;
  cooldown: number;
  duration: number;
  shortEffect: string;
  accentColor: string;
  effectKind?: HeroUltEffectKind;
}

export interface HeroSynergyDef {
  id: string;
  name: string;
  heroes: [HeroId, HeroId];
  radius: number;
  shortEffect: string;
  accentColor: string;
  bonusDamagePct: number;
  bonusAttackSpeedPct: number;
  bonusRange: number;
  bonusSplashRadius: number;
  bonusCritChance: number;
  bonusArmorPierce: number;
  ultCdrPct: number;
}

export interface ItemRecipeDef {
  resultId: MythicItemId;
  ingredients: [BaseItemId, BaseItemId];
  combineCost: number;
}

export type PerkId =
  | 'precision_aura'
  | 'venomous_blades'
  | 'greed_bank'
  | 'arcane_surge'
  | 'siege_breaker'
  | 'true_sight_beacon'
  | 'crit_mastery'
  | 'ancient_ward'
  | 'lightning_rod'
  | 'frostbite_aura'
  | 'tactical_haste'
  | 'midas_touch';

export interface PerkDef {
  id: PerkId;
  name: string;
  category: 'Offense' | 'Arcane' | 'Economy' | 'Defense';
  summary: string;
  accentColor: string;
}

export type RuneType = 'bounty' | 'double_damage' | 'haste' | 'arcane' | 'regen';

export interface MapRune {
  id: number;
  type: RuneType;
  label: string;
  color: string;
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export type RoshanDropType = 'aegis' | 'cheese' | 'refresher_shard';

export interface RoshanDrop {
  id: number;
  type: RoshanDropType;
  label: string;
  color: string;
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export interface RadiantGuardian {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  damage: number;
  attackCooldown: number;
  life: number;
  maxLife: number;
  blockingCreepId: number | null;
}

export interface NeutralCampSpot {
  col: number;
  row: number;
  cooldown: number;
  active: boolean;
}

export type HeroPrimaryAttribute = 'strength' | 'agility' | 'intelligence' | 'universal';

export interface HeroDef {
  id: HeroId;
  name: string;
  shortName?: string;
  title: string;
  role: string;
  hotkey: string;
  primaryAttribute: HeroPrimaryAttribute;
  attackType: HeroAttackType;
  dotaAttackRange: number; // Canonical Dota 2 attack range (150 melee, 365-950 ranged)
  projectileSpeed?: number; // Tiles/sec for ranged projectiles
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
  trueSight?: boolean; // Never evaded by Shadow Blur / Stealth
  shieldMultiplier?: number; // Bonus damage multiplier vs creep shields/barriers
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
  armorPierce?: number;
  trueStrike?: boolean;
  killGoldBonus?: number;
  ultCdrPct?: number;
  isMythic?: boolean;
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
  talentLv2: TalentBranchChoice | null;
  talentLv3: TalentBranchChoice | null;
  items: ItemId[];
  cooldown: number;
  ultCooldown: number;
  ultMaxCooldown: number;
  ultActiveTimer: number;
  ultAutoCast: boolean;
  disabledTimer: number; // Silenced/stunned by boss skills
  angle: number;
  targetAngle?: number;
  recoil: number; // 0..1 attack backswing decay
  windupProgress?: number; // 0..1 foreswing windup right before strike
  attackSeq?: number; // increments each attack for alternating swings/casts
  ultCastTimer?: number; // burst ultimate cast animation decay
  walkPhase?: number; // distance-synced gait/hover cycle phase
  moveOffsetX?: number; // pad patrol / combat step X offset (in tiles)
  moveOffsetY?: number; // pad patrol / combat step Y offset (in tiles)
  idleTimer?: number; // seconds spent without an active target
  rareIdleTimer?: number; // >0 while performing a Dota 2 rare idle animation
  rareIdleCooldown?: number; // cooldown before next rare idle flourish
  targetPriority: TargetPriority;
  activeTargetId?: number | null;
  kills: number;
  totalDamage: number;
  goldInvested: number;
  activeSynergies: string[];
  hasScepter?: boolean;
  hasShard?: boolean;
  hasMoonShard?: boolean;
  ultCasts?: number;
  blinkUsedThisWave?: boolean;
  isParagon?: boolean;
  paragonSacrifices?: number;
}

export interface UpgradeRangePreview {
  towerId: number;
  nextRange: number;
  label: string;
  color: string;
}

export interface Creep {
  id: number;
  type: CreepType;
  name: string;
  x: number; // in tile space (col + 0.5)
  y: number; // in tile space (row + 0.5)
  routeIdx: number;
  waypointIdx: number;
  hp: number;
  displayHp?: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  armor: number;
  bonusArmor: number;
  armorShred: number;
  speed: number; // tiles per second
  bounty: number;
  ancientDamage: number;
  radius: number;
  slowTimer: number;
  slowFactor: number;
  stunTimer: number;
  hexTimer: number;
  poisonTimer?: number;
  poisonDps?: number;
  hitFlashTimer: number;
  timeSinceHit: number;
  abilityTimer: number;
  sprintTimer: number;
  frenzyTimer: number;
  frenzyTriggered: boolean;
  phaseTimer: number;
  blinkTriggered: boolean;
  evadeCooldown: number;
  fortifyTimer: number;
  slamTelegraphTimer: number;
  isSummoned?: boolean;
  isNeutral?: boolean;
  isEnraged?: boolean;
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
  trueSight?: boolean;
  shieldMultiplier?: number;
  poisonDps?: number;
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

export interface MeleeSlash {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  angle: number;
  radius: number;
  heroId: HeroId;
  color: string;
  isCrit: boolean;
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
  | 'gold'
  | 'status';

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
  trueSight: boolean;
  ultCooldownMult: number;
  killGoldBonus: number;
}

export interface WaveGoldEntry {
  wave: number;
  bountyGold: number;
  bonusGold: number;
  totalGold: number;
}

export interface HudMvpHero {
  heroId: HeroId;
  heroName: string;
  level: 1 | 2 | 3;
  kills: number;
  totalDamage: number;
}

export interface TowerAnalyticsEntry {
  towerId: number;
  heroId: HeroId;
  heroName: string;
  level: 1 | 2 | 3;
  kills: number;
  totalDamage: number;
  dps: number;
  goldInvested: number;
  damagePerGold: number;
  damageSharePct: number;
  items: ItemId[];
  activeSynergies: string[];
  isParagon?: boolean;
  col?: number;
  row?: number;
  xp?: number;
  hasShard?: boolean;
  hasMoonShard?: boolean;
  ultCasts?: number;
}

export type ChallengeMutatorId =
  | 'half_gold'
  | 'double_boss_hp'
  | 'eternal_night'
  | 'swift_dire'
  | 'fragile_ancient'
  | 'open_mazing';

export interface ChallengeMutatorDef {
  id: ChallengeMutatorId;
  name: string;
  shortName: string;
  summary: string;
  shardBonus: number;
  accentColor: string;
}

export interface ActiveSynergyLink {
  aCol: number;
  aRow: number;
  bCol: number;
  bRow: number;
  color: string;
  name: string;
}

export type MercenarySendId = 'treasure_courier' | 'dire_bounty_pack';

export interface SavedRunSummary {
  stageId: StageId;
  gameMode: GameModeId;
  difficulty: DifficultyLevel;
  wave: number;
  totalWaves: number;
  ancientHp: number;
  gold: number;
  savedAt: number;
  mutators?: ChallengeMutatorId[];
}

export interface InspectedCreepSnapshot {
  id: number;
  type: CreepType;
  name: string;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  armor: number;
  bonusArmor: number;
  armorShred: number;
  speed: number;
  bounty: number;
  ancientDamage: number;
  slowTimer: number;
  slowFactor: number;
  stunTimer: number;
  hexTimer: number;
  poisonTimer: number;
  frenzyTimer: number;
  fortifyTimer: number;
  sprintTimer: number;
  slamTelegraphTimer: number;
  isSummoned: boolean;
  isNeutral: boolean;
  isEnraged: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  gameMode: GameModeId;
  gold: number;
  ancientHp: number;
  maxAncientHp: number;
  wave: number;
  totalWaves: number;
  endlessMode: boolean;
  waveActive: boolean;
  autoWave: boolean;
  nextWaveTimer: number;
  nextWaveDuration: number;
  creepsRemaining: number;
  livingCreepCount: number;
  bossCreep: {
    id: number;
    name: string;
    hp: number;
    maxHp: number;
    shieldHp: number;
    maxShieldHp: number;
    armor: number;
    armorShred: number;
    slamTelegraphTimer: number;
  } | null;
  selectedCreep: InspectedCreepSnapshot | null;
  kills: number;
  score: number;
  bestScore: number;
  speedMultiplier: SpeedMultiplier;
  difficulty: DifficultyLevel;
  stageId: StageId;
  completedStages: Partial<Record<StageId, number>>;
  stageStars: Partial<Record<StageId, number>>;
  clearedModesByStage: Partial<Record<StageId, GameModeId[]>>;
  favoriteStages: StageId[];
  masteryShards: number;
  masteryRanks: MasteryRanks;
  masteryActive: boolean;
  muted: boolean;
  showDamageNumbers: boolean;
  reducedMotion: boolean;
  colorblindMode: boolean;
  audioSettings: AudioSettings;
  selectedBuildHero: HeroId | null;
  selectedTower: Tower | null;
  targetingSpell: SpellId | null;
  relocatingTowerId: number | null;
  tacticalBlinkTowerId: number | null;
  choppingTreeMode: boolean;
  summoningVanguardMode: boolean;
  transferringItemSlot: { towerId: number; slotIdx: number } | null;
  spellCooldowns: Record<SpellId, number>;
  vanguardCooldown: number;
  glyphActiveTimer: number;
  isNightTime: boolean;
  enrageNextWave: boolean;
  sandboxMode: boolean;
  aegisCharges: number;
  activeRuneBuffs: {
    doubleDamage: number;
    haste: number;
    arcane: number;
  };
  activePerks: PerkId[];
  pendingPerkChoices: PerkId[] | null;
  activeRunesCount: number;
  roshanDropsCount: number;
  guardiansCount: number;
  neutralCampsReady: number;
  choppedTreesCount: number;
  mazeBarricades: GridCoord[];
  placingBarricadeMode: boolean;
  isMazingActive: boolean;
  activeMutators: ChallengeMutatorId[];
  caravanCount: number;
  caravanIncomePerWave: number;
  mercenarySendCooldown: number;
  customStagesCount: number;
  towersCount: number;
  maxTowers: number | null;
  attributeCounts?: Record<HeroPrimaryAttribute, number>;
  towerAnalytics: TowerAnalyticsEntry[];
  mvpHero: HudMvpHero | null;
  earnedStars: number;
  elapsedSeconds: number;
  statusMessage: string | null;
  recentLevelUp: HeroLevelUpNotice | null;
  tacticalPings: TacticalPing[];
  goldByWave: WaveGoldEntry[];
  careerProgress: CareerProgress;
  unlockedAchievements: UnlockedAchievementMap;
  savedRunSummary: SavedRunSummary | null;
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
