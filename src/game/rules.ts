import { CREEP_BASE_STATS, GRID_COLS, GRID_ROWS, HERO_BY_ID, ITEM_BY_ID, TOTAL_WAVES } from './data';
import type {
  ComputedTowerStats,
  Creep,
  CreepType,
  HeroDef,
  ItemId,
  TileKind,
  Tower,
  WaveGoldEntry,
  WaveSpawnEntry,
} from './types';

export interface BoardViewport {
  offsetX: number;
  offsetY: number;
  tileSize: number;
  boardWidth: number;
  boardHeight: number;
  topPad: number;
  bottomPad: number;
}

export function isTileBuildable(
  grid: TileKind[][],
  col: number,
  row: number,
  towers: Pick<Tower, 'col' | 'row'>[],
): boolean {
  if (row < 0 || row >= grid.length) return false;
  if (col < 0 || col >= grid[0].length) return false;
  if (grid[row][col] !== 'pad') return false;
  return !towers.some((t) => t.col === col && t.row === row);
}

export function canAfford(gold: number, cost: number): boolean {
  return gold >= cost;
}

export function getUpgradeCost(hero: HeroDef, currentLevel: 1 | 2 | 3): number | null {
  if (currentLevel === 1) return Math.round(hero.cost * 0.85);
  if (currentLevel === 2) return Math.round(hero.cost * 1.35);
  return null;
}

export function getSellValue(hero: HeroDef, level: 1 | 2 | 3, items: ItemId[]): number {
  let invested = hero.cost;
  if (level >= 2) invested += Math.round(hero.cost * 0.85);
  if (level === 3) invested += Math.round(hero.cost * 1.35);
  for (const itemId of items) {
    invested += ITEM_BY_ID[itemId].cost;
  }
  return Math.round(invested * 0.7);
}

export function calculateTowerStats(
  hero: HeroDef,
  level: 1 | 2 | 3,
  items: ItemId[],
  glyphActive: boolean,
): ComputedTowerStats {
  const levelDmgMult = level === 1 ? 1 : level === 2 ? 1.48 : 2.15;
  const levelRateMult = level === 1 ? 1 : level === 2 ? 1.12 : 1.26;
  const levelRangeBonus = level === 1 ? 0 : level === 2 ? 0.25 : 0.55;

  let bonusDamage = 0;
  let bonusAttackSpeedPct = 0;
  let bonusRange = 0;
  let critChance = 0;
  let critMultiplier = 1;
  let armorShred = 0;
  let chainTargets = 0;
  let chainDamage = 0;

  for (const itemId of items) {
    const item = ITEM_BY_ID[itemId];
    bonusDamage += item.bonusDamage;
    bonusAttackSpeedPct += item.bonusAttackSpeedPct;
    bonusRange += item.bonusRange;
    if (item.critChance > 0) {
      critChance = Math.min(0.75, critChance + item.critChance);
      critMultiplier = Math.max(critMultiplier, item.critMultiplier);
    }
    armorShred = Math.max(armorShred, item.armorShred);
    chainTargets += item.chainTargets;
    chainDamage += item.chainDamage;
  }

  const glyphSpeedMult = glyphActive ? 1.55 : 1;

  return {
    damage: Math.round(hero.damage * levelDmgMult + bonusDamage),
    attackRate: Number(
      (hero.attackRate * levelRateMult * (1 + bonusAttackSpeedPct) * glyphSpeedMult).toFixed(2),
    ),
    range: Number((hero.range + levelRangeBonus + bonusRange).toFixed(2)),
    splashRadius: hero.splashRadius,
    slowPct: hero.slowPct,
    slowDuration: hero.slowDuration,
    stunDuration: hero.stunDuration,
    armorPierce: hero.armorPierce,
    critChance,
    critMultiplier,
    armorShred,
    chainTargets,
    chainDamage,
  };
}

export function calculateDamageAfterArmor(
  rawDamage: number,
  armor: number,
  armorShred: number,
  armorPierce: number,
): number {
  const effectiveArmor = Math.max(-4, (armor - armorShred) * (1 - armorPierce));
  // Classic Dota-style armor multiplier: 1 - (0.06 * armor) / (1 + 0.06 * |armor|)
  const mitigation = (0.06 * effectiveArmor) / (1 + 0.06 * Math.abs(effectiveArmor));
  const multiplier = Math.max(0.25, Math.min(1.4, 1 - mitigation));
  return Math.max(1, Math.round(rawDamage * multiplier));
}

export function createWavePlan(waveNumber: number): WaveSpawnEntry[] {
  const hpScale = 1 + (waveNumber - 1) * 0.24;

  if (waveNumber === 1) {
    return [{ type: 'melee', count: 8, interval: 0.9, hpScale }];
  }
  if (waveNumber === 2) {
    return [
      { type: 'melee', count: 7, interval: 0.85, hpScale },
      { type: 'wolf', count: 4, interval: 0.65, hpScale },
    ];
  }
  if (waveNumber === 3) {
    return [
      { type: 'melee', count: 8, interval: 0.8, hpScale },
      { type: 'acolyte', count: 3, interval: 1.0, hpScale },
      { type: 'wolf', count: 4, interval: 0.6, hpScale },
    ];
  }
  if (waveNumber === 4) {
    return [
      { type: 'melee', count: 8, interval: 0.75, hpScale },
      { type: 'siege', count: 2, interval: 1.6, hpScale },
      { type: 'acolyte', count: 3, interval: 0.95, hpScale },
    ];
  }
  if (waveNumber === 5) {
    return [
      { type: 'melee', count: 6, interval: 0.75, hpScale },
      { type: 'acolyte', count: 3, interval: 0.9, hpScale },
      { type: 'roshan', count: 1, interval: 1.2, hpScale: hpScale * 0.9 },
    ];
  }
  if (waveNumber === 10) {
    return [
      { type: 'siege', count: 3, interval: 1.25, hpScale },
      { type: 'acolyte', count: 5, interval: 0.85, hpScale },
      { type: 'wolf', count: 8, interval: 0.5, hpScale },
      { type: 'roshan', count: 2, interval: 2.8, hpScale: hpScale * 1.15 },
    ];
  }

  if (waveNumber > 10) {
    const endlessScale = 1 + (waveNumber - 1) * 0.28;
    const isBossWave = waveNumber % 5 === 0;
    const roshanCount = isBossWave ? Math.min(4, Math.floor(waveNumber / 5)) : 0;
    const plan: WaveSpawnEntry[] = [
      { type: 'melee', count: 10 + waveNumber, interval: 0.56, hpScale: endlessScale },
      { type: 'wolf', count: 5 + Math.floor(waveNumber / 2), interval: 0.45, hpScale: endlessScale },
      { type: 'acolyte', count: 3 + Math.floor(waveNumber / 3), interval: 0.78, hpScale: endlessScale },
      { type: 'siege', count: 2 + Math.floor(waveNumber / 4), interval: 1.15, hpScale: endlessScale },
    ];
    if (roshanCount > 0) {
      plan.push({
        type: 'roshan',
        count: roshanCount,
        interval: 2.4,
        hpScale: endlessScale * 1.2,
      });
    }
    return plan;
  }

  return [
    { type: 'melee', count: 6 + waveNumber, interval: 0.68, hpScale },
    { type: 'wolf', count: 3 + Math.floor(waveNumber / 2), interval: 0.55, hpScale },
    { type: 'acolyte', count: 2 + Math.floor(waveNumber / 3), interval: 0.9, hpScale },
    { type: 'siege', count: Math.floor(waveNumber / 2), interval: 1.35, hpScale },
  ];
}

export function createCreepInstance(
  id: number,
  type: CreepType,
  hpScale: number,
  startX: number,
  startY: number,
): Creep {
  const base = CREEP_BASE_STATS[type];
  const maxHp = Math.round(base.hp * hpScale);
  return {
    id,
    type,
    name: base.name,
    x: startX,
    y: startY,
    waypointIdx: 1,
    hp: maxHp,
    maxHp,
    armor: base.armor,
    armorShred: 0,
    speed: base.speed,
    bounty: base.bounty,
    ancientDamage: base.ancientDamage,
    radius: base.radius,
    slowTimer: 0,
    slowFactor: 1,
    stunTimer: 0,
    hitFlashTimer: 0,
    abilityTimer: type === 'acolyte' ? 2.4 : type === 'roshan' ? 4.2 : 0,
    sprintTimer: type === 'wolf' ? 1.8 : 0,
    slamTelegraphTimer: 0,
    dead: false,
    koTimer: 0,
    reachedEnd: false,
    walkPhase: (id * 0.7) % (Math.PI * 2),
    angle: 0,
  };
}

export function checkOutcome(params: {
  ancientHp: number;
  wave: number;
  totalWaves?: number;
  endlessMode?: boolean;
  waveActive: boolean;
  livingCreepsCount: number;
  pendingSpawnsCount: number;
}): 'playing' | 'victory' | 'gameover' {
  const totalWaves = params.totalWaves ?? TOTAL_WAVES;
  if (params.ancientHp <= 0) {
    return 'gameover';
  }
  if (
    !params.endlessMode &&
    params.wave >= totalWaves &&
    !params.waveActive &&
    params.livingCreepsCount === 0 &&
    params.pendingSpawnsCount === 0
  ) {
    return 'victory';
  }
  return 'playing';
}

export function getHeroSummaryStats(tower: Tower, glyphActive: boolean): ComputedTowerStats {
  return calculateTowerStats(HERO_BY_ID[tower.heroId], tower.level, tower.items, glyphActive);
}

export function computeBoardViewport(
  width: number,
  height: number,
  hudCollapsed = false,
): BoardViewport {
  const isShortHeight = height < 520;
  const isNarrow = width < 768;

  const topPad = isShortHeight || isNarrow ? 42 : 48;
  const bottomPad = hudCollapsed
    ? 14
    : isShortHeight
      ? 58
      : isNarrow
        ? 104
        : 68;
  const sidePad = isNarrow ? 8 : 24;
  const marginScale = isNarrow || isShortHeight ? 0.97 : 0.93;

  const availW = Math.max(224, width - sidePad * 2);
  const availH = Math.max(144, height - topPad - bottomPad);
  const rawTile = Math.min(availW / GRID_COLS, availH / GRID_ROWS) * marginScale;
  const tileSize = Math.max(16, Math.floor(rawTile));
  const boardWidth = tileSize * GRID_COLS;
  const boardHeight = tileSize * GRID_ROWS;
  const offsetX = Math.floor((width - boardWidth) / 2);
  const offsetY = Math.floor(topPad + (availH - boardHeight) / 2);

  return { offsetX, offsetY, tileSize, boardWidth, boardHeight, topPad, bottomPad };
}

export function createInitialGoldByWave(totalWaves = TOTAL_WAVES): WaveGoldEntry[] {
  return Array.from({ length: totalWaves }, (_, i) => ({
    wave: i + 1,
    bountyGold: 0,
    bonusGold: 0,
    totalGold: 0,
  }));
}

export function recordWaveGold(
  history: WaveGoldEntry[],
  waveNumber: number,
  source: 'bounty' | 'bonus',
  amount: number,
): void {
  if (waveNumber < 1 || amount <= 0) return;
  while (history.length < waveNumber) {
    history.push({
      wave: history.length + 1,
      bountyGold: 0,
      bonusGold: 0,
      totalGold: 0,
    });
  }
  const entry = history[waveNumber - 1];
  if (!entry) return;
  if (source === 'bounty') {
    entry.bountyGold += amount;
  } else {
    entry.bonusGold += amount;
  }
  entry.totalGold = entry.bountyGold + entry.bonusGold;
}
