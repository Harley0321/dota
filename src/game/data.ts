import type {
  CreepType,
  GridCoord,
  HeroDef,
  HeroId,
  ItemDef,
  ItemId,
  SpellDef,
  SpellId,
  TileKind,
} from './types';

export const GRID_COLS = 14;
export const GRID_ROWS = 9;
export const TOTAL_WAVES = 10;
export const INITIAL_GOLD = 350;
export const INITIAL_ANCIENT_HP = 20;

// Winding Radiant-to-Dire lane from West Gate (0,2) to Radiant Ancient (13,4)
export const LANE_WAYPOINTS: GridCoord[] = [
  { col: 0, row: 2 },
  { col: 3, row: 2 },
  { col: 3, row: 6 },
  { col: 7, row: 6 },
  { col: 7, row: 2 },
  { col: 10, row: 2 },
  { col: 10, row: 4 },
  { col: 13, row: 4 },
];

// Explicit map layout: 9 rows x 14 cols
// P = buildable stone pad, L = lane, F = impassable ancient trees, R = river bank, S = spawn, A = ancient
const RAW_MAP: string[] = [
  'FFPPPPFPPPPPFF',
  'FPPPPPFPPRPPPF',
  'SLLLPPPLLLLPPF',
  'FPPLPPPLPPLPPF',
  'FPPLPPPLPPLLLA',
  'FPRLPPPLPPRPPF',
  'FPRLLLLLPPPPRF',
  'FPPPPPRPPPPPFF',
  'FFPPPPPPPPFFFF',
];

const CHAR_TO_TILE: Record<string, TileKind> = {
  P: 'pad',
  L: 'lane',
  F: 'forest',
  R: 'river',
  S: 'spawn',
  A: 'ancient',
};

export const MAP_GRID: TileKind[][] = RAW_MAP.map((rowStr) =>
  rowStr.split('').map((ch) => CHAR_TO_TILE[ch] ?? 'forest'),
);

export const HERO_LIST: HeroDef[] = [
  {
    id: 'storm_knight',
    name: 'Storm Knight',
    title: 'Sven',
    role: 'Cleave Vanguard',
    hotkey: '1',
    cost: 100,
    damage: 42,
    range: 1.9,
    attackRate: 1.05,
    splashRadius: 1.25,
    slowPct: 0,
    slowDuration: 0,
    stunDuration: 0.45,
    armorPierce: 0.1,
    accentColor: '#3b82f6',
    projectileColor: '#60a5fa',
    portraitSrc: '/src/assets/images/hero_sven_1795323666204.jpg',
    abilityHint: 'Great Cleave splash + Storm Hammer micro-stun',
  },
  {
    id: 'flame_weaver',
    name: 'Flame Weaver',
    title: 'Lina',
    role: 'Arcane Burst',
    hotkey: '2',
    cost: 125,
    damage: 34,
    range: 3.1,
    attackRate: 1.65,
    splashRadius: 0.65,
    slowPct: 0,
    slowDuration: 0,
    stunDuration: 0,
    armorPierce: 0.35,
    accentColor: '#ef4444',
    projectileColor: '#fb923c',
    portraitSrc: '/src/assets/images/hero_lina_1795323666911.jpg',
    abilityHint: 'Rapid fiery bolts piercing creep armor',
  },
  {
    id: 'frost_ranger',
    name: 'Frost Ranger',
    title: 'Traxex',
    role: 'Long-Range Slow',
    hotkey: '3',
    cost: 110,
    damage: 28,
    range: 3.9,
    attackRate: 1.35,
    splashRadius: 0,
    slowPct: 0.42,
    slowDuration: 2.2,
    stunDuration: 0,
    armorPierce: 0.25,
    accentColor: '#06b6d4',
    projectileColor: '#67e8f9',
    portraitSrc: '/src/assets/images/hero_drow_1795323666384.jpg',
    abilityHint: '42% Frost Arrow slow + long siege reach',
  },
  {
    id: 'earthwarden',
    name: 'Earthwarden',
    title: 'Raigor',
    role: 'Seismic Stunner',
    hotkey: '4',
    cost: 150,
    damage: 58,
    range: 2.25,
    attackRate: 0.72,
    splashRadius: 1.55,
    slowPct: 0.25,
    slowDuration: 1.4,
    stunDuration: 0.95,
    armorPierce: 0.2,
    accentColor: '#f59e0b',
    projectileColor: '#fbbf24',
    portraitSrc: '/src/assets/images/hero_earthshaker_1795323666038.jpg',
    abilityHint: 'Heavy Echo Slam AoE stun around impact',
  },
];

export const HERO_BY_ID: Record<HeroId, HeroDef> = {
  storm_knight: HERO_LIST[0],
  flame_weaver: HERO_LIST[1],
  frost_ranger: HERO_LIST[2],
  earthwarden: HERO_LIST[3],
};

export const ITEM_LIST: ItemDef[] = [
  {
    id: 'crystalys',
    name: 'Crystalys',
    cost: 135,
    shortEffect: '25% Crit (2.2x)',
    accentColor: '#f43f5e',
    bonusDamage: 14,
    bonusAttackSpeedPct: 0,
    bonusRange: 0,
    critChance: 0.25,
    critMultiplier: 2.2,
    armorShred: 0,
    chainTargets: 0,
    chainDamage: 0,
  },
  {
    id: 'desolator',
    name: 'Desolator',
    cost: 185,
    shortEffect: '+24 Dmg · -5 Armor',
    accentColor: '#dc2626',
    bonusDamage: 24,
    bonusAttackSpeedPct: 0,
    bonusRange: 0,
    critChance: 0,
    critMultiplier: 1,
    armorShred: 5,
    chainTargets: 0,
    chainDamage: 0,
  },
  {
    id: 'maelstrom',
    name: 'Maelstrom',
    cost: 165,
    shortEffect: 'Chain Lightning x3',
    accentColor: '#38bdf8',
    bonusDamage: 10,
    bonusAttackSpeedPct: 0.15,
    bonusRange: 0,
    critChance: 0,
    critMultiplier: 1,
    armorShred: 0,
    chainTargets: 3,
    chainDamage: 32,
  },
  {
    id: 'agh_shard',
    name: "Aghanim's Shard",
    cost: 210,
    shortEffect: '+22% Speed · +0.65 Range',
    accentColor: '#a855f7',
    bonusDamage: 16,
    bonusAttackSpeedPct: 0.22,
    bonusRange: 0.65,
    critChance: 0.1,
    critMultiplier: 1.75,
    armorShred: 0,
    chainTargets: 0,
    chainDamage: 0,
  },
];

export const ITEM_BY_ID: Record<ItemId, ItemDef> = {
  crystalys: ITEM_LIST[0],
  desolator: ITEM_LIST[1],
  maelstrom: ITEM_LIST[2],
  agh_shard: ITEM_LIST[3],
};

export const SPELL_LIST: SpellDef[] = [
  {
    id: 'laguna',
    name: 'Laguna Strike',
    hotkey: 'Q',
    cooldown: 14,
    radius: 1.5,
    damage: 240,
    description: 'Call a blinding lightning bolt at target point for massive burst.',
    accentColor: '#f97316',
    requiresTarget: true,
  },
  {
    id: 'frost_nova',
    name: 'Frost Nova',
    hotkey: 'W',
    cooldown: 17,
    radius: 2.35,
    damage: 95,
    description: 'Shatter an icy blast that freezes & slows creeps for 3.5s.',
    accentColor: '#22d3ee',
    requiresTarget: true,
  },
  {
    id: 'glyph',
    name: 'Glyph',
    hotkey: 'E',
    cooldown: 26,
    radius: 0,
    damage: 0,
    description: 'Overcharge all allied heroes (+55% attack speed for 5s).',
    accentColor: '#10b981',
    requiresTarget: false,
  },
];

export const SPELL_BY_ID: Record<SpellId, SpellDef> = {
  laguna: SPELL_LIST[0],
  frost_nova: SPELL_LIST[1],
  glyph: SPELL_LIST[2],
};

export interface CreepBaseStats {
  name: string;
  hp: number;
  armor: number;
  speed: number;
  bounty: number;
  ancientDamage: number;
  radius: number;
}

export const CREEP_BASE_STATS: Record<CreepType, CreepBaseStats> = {
  melee: {
    name: 'Dire Ghoul',
    hp: 115,
    armor: 2,
    speed: 1.45,
    bounty: 14,
    ancientDamage: 1,
    radius: 0.24,
  },
  wolf: {
    name: 'Night Stalker',
    hp: 85,
    armor: 1,
    speed: 2.25,
    bounty: 16,
    ancientDamage: 1,
    radius: 0.22,
  },
  siege: {
    name: 'Dire Catapult',
    hp: 310,
    armor: 7,
    speed: 0.92,
    bounty: 34,
    ancientDamage: 3,
    radius: 0.34,
  },
  acolyte: {
    name: 'Necro Acolyte',
    hp: 165,
    armor: 3,
    speed: 1.32,
    bounty: 24,
    ancientDamage: 2,
    radius: 0.26,
  },
  roshan: {
    name: 'Roshan',
    hp: 1450,
    armor: 8,
    speed: 0.78,
    bounty: 160,
    ancientDamage: 6,
    radius: 0.44,
  },
};
