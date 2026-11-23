import {
  AGHANIM_SCEPTER_COST,
  AGHANIM_SHARD_COST,
  CHALLENGE_MUTATOR_BY_ID,
  CREEP_BASE_STATS,
  DIFFICULTY_BY_ID,
  GRID_COLS,
  GRID_ROWS,
  HERO_BY_ID,
  HERO_SYNERGIES,
  HERO_TALENT_TREES,
  HERO_ULTIMATES,
  ITEM_BY_ID,
  ITEM_RECIPES,
  MOON_SHARD_COST,
  PERK_LIST,
  TOTAL_WAVES,
} from './data';
import type {
  ChallengeMutatorId,
  ComputedTowerStats,
  Creep,
  CreepType,
  DifficultyLevel,
  GameModeId,
  GridCoord,
  HeroAttackType,
  HeroDef,
  HeroId,
  HeroPrimaryAttribute,
  HeroSynergyDef,
  ItemId,
  ItemRecipeDef,
  MythicItemId,
  MasteryRanks,
  PerkId,
  StageDef,
  TalentBranchChoice,
  TargetPriority,
  TileKind,
  Tower,
  WaveGoldEntry,
  WaveSpawnEntry,
} from './types';

export function validateStageDefinition(stage: StageDef): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (stage.rawMap.length !== GRID_ROWS || stage.grid.length !== GRID_ROWS) {
    errors.push(`Stage ${stage.id}: expected ${GRID_ROWS} rows`);
  }
  for (let r = 0; r < stage.rawMap.length; r++) {
    if (stage.rawMap[r].length !== GRID_COLS || stage.grid[r]?.length !== GRID_COLS) {
      errors.push(`Stage ${stage.id}: row ${r} expected ${GRID_COLS} cols`);
    }
  }
  if (stage.lanes.length === 0) {
    errors.push(`Stage ${stage.id}: must define at least 1 lane`);
  }
  stage.lanes.forEach((lane, laneIdx) => {
    if (lane.length < 2) {
      errors.push(`Stage ${stage.id} lane ${laneIdx}: needs >= 2 waypoints`);
      return;
    }
    const start = lane[0];
    const end = lane[lane.length - 1];
    if (stage.grid[start.row]?.[start.col] !== 'spawn') {
      errors.push(`Stage ${stage.id} lane ${laneIdx}: start (${start.col},${start.row}) is not spawn`);
    }
    if (stage.grid[end.row]?.[end.col] !== 'ancient') {
      errors.push(`Stage ${stage.id} lane ${laneIdx}: end (${end.col},${end.row}) is not ancient`);
    }
    for (let i = 0; i < lane.length - 1; i++) {
      const a = lane[i];
      const b = lane[i + 1];
      const dx = Math.sign(b.col - a.col);
      const dy = Math.sign(b.row - a.row);
      if (dx !== 0 && dy !== 0) {
        errors.push(`Stage ${stage.id} lane ${laneIdx}: diagonal segment ${i} -> ${i + 1}`);
        continue;
      }
      if (dx === 0 && dy === 0) {
        errors.push(`Stage ${stage.id} lane ${laneIdx}: zero-length segment ${i}`);
        continue;
      }
      let c = a.col;
      let r = a.row;
      while (true) {
        const tile = stage.grid[r]?.[c];
        if (tile !== 'lane' && tile !== 'spawn' && tile !== 'ancient') {
          errors.push(`Stage ${stage.id} lane ${laneIdx}: tile (${c},${r}) is '${tile}', expected lane/spawn/ancient`);
        }
        if (c === b.col && r === b.row) break;
        c += dx;
        r += dy;
      }
    }
  });
  return { ok: errors.length === 0, errors };
}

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

export function getProRatedUpgradeCost(
  hero: HeroDef,
  currentLevel: 1 | 2 | 3,
  currentXp: number,
): number | null {
  const baseCost = getUpgradeCost(hero, currentLevel);
  if (baseCost === null) return null;
  const reqXp = getXpForNextLevel(currentLevel);
  if (reqXp <= 0 || currentXp <= 0) return baseCost;
  const ratio = Math.max(0, Math.min(1, currentXp / reqXp));
  return Math.max(15, Math.round(baseCost * (1 - 0.75 * ratio)));
}

export function getXpForNextLevel(currentLevel: 1 | 2 | 3): number {
  if (currentLevel === 1) return 140;
  if (currentLevel === 2) return 320;
  return 0;
}

export function applyHeroXpGain(
  currentLevel: 1 | 2 | 3,
  currentXp: number,
  gainedXp: number,
): { level: 1 | 2 | 3; xp: number; leveledUp: boolean } {
  if (currentLevel >= 3) {
    return { level: 3, xp: 0, leveledUp: false };
  }
  let level: 1 | 2 | 3 = currentLevel;
  let xp = Math.max(0, currentXp) + Math.max(0, gainedXp);
  let leveledUp = false;

  while (level < 3) {
    const req = getXpForNextLevel(level);
    if (req <= 0 || xp < req) break;
    xp -= req;
    level = (level + 1) as 2 | 3;
    leveledUp = true;
  }

  if (level >= 3) {
    xp = 0;
  }

  return { level, xp, leveledUp };
}

export function getSellValue(
  hero: HeroDef,
  level: 1 | 2 | 3,
  items: ItemId[],
  hasScepter = false,
  hasShard = false,
  hasMoonShard = false,
): number {
  let invested = hero.cost;
  if (level >= 2) invested += Math.round(hero.cost * 0.85);
  if (level === 3) invested += Math.round(hero.cost * 1.35);
  for (const itemId of items) {
    invested += ITEM_BY_ID[itemId].cost;
  }
  if (hasScepter) {
    invested += AGHANIM_SCEPTER_COST;
  }
  if (hasShard) {
    invested += AGHANIM_SHARD_COST;
  }
  if (hasMoonShard) {
    invested += MOON_SHARD_COST;
  }
  return Math.round(invested * 0.7);
}

export function getItemSellValue(itemId: ItemId): number {
  return Math.round(ITEM_BY_ID[itemId].cost * 0.7);
}

export function getAvailableItemRecipes(items: ItemId[]): ItemRecipeDef[] {
  if (items.length < 2) return [];
  const matches: ItemRecipeDef[] = [];
  for (const recipe of ITEM_RECIPES) {
    const [a, b] = recipe.ingredients;
    if ((items.includes(a) && items.includes(b))) {
      matches.push(recipe);
    }
  }
  return matches;
}

export function isNightWave(wave: number): boolean {
  if (wave <= 0) return false;
  return Math.floor((wave - 1) / 2) % 2 === 1;
}

export function computeHeroSynergies(
  towers: Pick<Tower, 'id' | 'heroId' | 'col' | 'row'>[],
): Map<number, HeroSynergyDef[]> {
  const result = new Map<number, HeroSynergyDef[]>();
  for (const t of towers) {
    result.set(t.id, []);
  }
  for (const syn of HERO_SYNERGIES) {
    const [hA, hB] = syn.heroes;
    const radSq = syn.radius * syn.radius;
    for (let i = 0; i < towers.length; i++) {
      const t1 = towers[i];
      if (t1.heroId !== hA && t1.heroId !== hB) continue;
      const partnerId = t1.heroId === hA ? hB : hA;
      let hasPartner = false;
      for (let j = 0; j < towers.length; j++) {
        if (i === j) continue;
        const t2 = towers[j];
        if (t2.heroId !== partnerId) continue;
        const dx = t2.col - t1.col;
        const dy = t2.row - t1.row;
        if (dx * dx + dy * dy <= radSq) {
          hasPartner = true;
          break;
        }
      }
      if (hasPartner) {
        result.get(t1.id)!.push(syn);
      }
    }
  }
  return result;
}

export function computeAttributeResonanceCounts(
  towers: Pick<Tower, 'heroId'>[],
): Record<HeroPrimaryAttribute, number> {
  const counts: Record<HeroPrimaryAttribute, number> = {
    strength: 0,
    agility: 0,
    intelligence: 0,
    universal: 0,
  };
  for (let i = 0; i < towers.length; i++) {
    const hero = HERO_BY_ID[towers[i].heroId];
    if (hero) {
      counts[hero.primaryAttribute] += 1;
    }
  }
  return counts;
}

export function pickPerkDraftChoices(activePerks: PerkId[], count = 3): PerkId[] {
  const owned = new Set(activePerks);
  const pool = PERK_LIST.filter((p) => !owned.has(p.id)).map((p) => p.id);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, count);
}

export function getNeutralCampSpots(grid: TileKind[][]): GridCoord[] {
  const candidates: GridCoord[] = [];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (let r = 1; r < GRID_ROWS - 1; r++) {
    for (let c = 1; c < GRID_COLS - 1; c++) {
      if (grid[r]?.[c] !== 'forest') continue;
      const nearPadOrLane = dirs.some(([dc, dr]) => {
        const t = grid[r + dr]?.[c + dc];
        return t === 'lane' || t === 'pad';
      });
      if (nearPadOrLane) {
        candidates.push({ col: c, row: r });
      }
    }
  }
  if (candidates.length === 0) return [];
  if (candidates.length === 1) return [candidates[0]];
  return [candidates[0], candidates[candidates.length - 1]];
}

export interface MasteryBonuses {
  damageMult: number;
  speedMult: number;
  rangeBonus: number;
  startingGoldBonus: number;
  startingHpBonus: number;
  spellCooldownMult: number;
  spellDamageMult: number;
  interestPct: number;
  comboBonusMult: number;
}

export function computeMasteryBonuses(
  ranks: MasteryRanks | null | undefined,
  enabled: boolean,
): MasteryBonuses {
  if (!enabled || !ranks) {
    return {
      damageMult: 1,
      speedMult: 1,
      rangeBonus: 0,
      startingGoldBonus: 0,
      startingHpBonus: 0,
      spellCooldownMult: 1,
      spellDamageMult: 1,
      interestPct: 0,
      comboBonusMult: 0,
    };
  }
  const combatRank = ranks.combat_training ?? 0;
  const eagleRank = ranks.eagle_eye ?? 0;
  const interestRank = ranks.treasury_interest ?? 0;
  const warchestRank = ranks.war_chest ?? 0;
  const arcaneRank = ranks.arcane_cdr ?? 0;
  const comboRank = ranks.elemental_combo ?? 0;

  return {
    damageMult: 1 + combatRank * 0.08,
    speedMult: 1 + eagleRank * 0.07,
    rangeBonus: Number((eagleRank * 0.15).toFixed(2)),
    startingGoldBonus: warchestRank * 45,
    startingHpBonus: warchestRank,
    spellCooldownMult: Math.max(0.55, 1 - arcaneRank * 0.12),
    spellDamageMult: 1 + arcaneRank * 0.15,
    interestPct: interestRank === 1 ? 0.04 : interestRank === 2 ? 0.07 : interestRank >= 3 ? 0.1 : 0,
    comboBonusMult: comboRank === 1 ? 0.12 : comboRank === 2 ? 0.2 : comboRank >= 3 ? 0.28 : 0,
  };
}

export function calculateInterestGold(bankedGold: number, interestPct: number): number {
  if (interestPct <= 0 || bankedGold <= 0) return 0;
  return Math.min(60, Math.floor(bankedGold * interestPct));
}

export function computeEarnedStars(ancientHp: number, maxAncientHp: number): number {
  if (ancientHp <= 0) return 0;
  if (ancientHp >= maxAncientHp) return 3;
  if (ancientHp >= Math.ceil(maxAncientHp * 0.5)) return 2;
  return 1;
}

export function getEffectiveStageLanes(
  stage: StageDef,
  reverseTrack: boolean,
): GridCoord[][] {
  if (!reverseTrack) return stage.lanes;
  return stage.lanes.map((lane) => [...lane].reverse());
}

const TOWER_STATS_CACHE = new Map<string, ComputedTowerStats>();
const TOWER_STATS_CACHE_LIMIT = 1024;
const TOWER_STATS_CACHE_EVICT_COUNT = 256;

export const MAX_SCALING_STACKS = 15;

export interface TowerStatsContext {
  talentLv2?: TalentBranchChoice | null;
  talentLv3?: TalentBranchChoice | null;
  synergies?: HeroSynergyDef[];
  perks?: PerkId[];
  doubleDamageActive?: boolean;
  hasteRuneActive?: boolean;
  arcaneRuneActive?: boolean;
  isNightTime?: boolean;
  godStrengthActive?: boolean;
  isParagon?: boolean;
  hasScepter?: boolean;
  hasShard?: boolean;
  hasMoonShard?: boolean;
  supportAuraDmgPct?: number;
  supportAuraSpdPct?: number;
  supportAuraRange?: number;
  supportAuraPierce?: number;
  supportAuraUltCdrPct?: number;
  scalingStacks?: number;
  attributeResonanceCount?: number;
}

export function calculateTowerStats(
  hero: HeroDef,
  level: 1 | 2 | 3,
  items: ItemId[],
  glyphActive: boolean,
  mastery?: Pick<MasteryBonuses, 'damageMult' | 'speedMult' | 'rangeBonus'>,
  context?: TowerStatsContext,
): ComputedTowerStats {
  const dmgMult = mastery?.damageMult ?? 1;
  const spdMult = mastery?.speedMult ?? 1;
  const rngBonus = mastery?.rangeBonus ?? 0;

  const t2 = level >= 2 ? (context?.talentLv2 ?? null) : null;
  const t3 = level >= 3 ? (context?.talentLv3 ?? null) : null;
  const synList = context?.synergies;
  const synKey =
    synList && synList.length > 0
      ? synList.length === 1
        ? synList[0].id
        : synList.map((s) => s.id).join(',')
      : '';
  const perkList = context?.perks;
  const perkKey =
    perkList && perkList.length > 0
      ? perkList.length === 1
        ? perkList[0]
        : perkList.join(',')
      : '';
  const dd = context?.doubleDamageActive ? 1 : 0;
  const haste = context?.hasteRuneActive ? 1 : 0;
  const arc = context?.arcaneRuneActive ? 1 : 0;
  const night = context?.isNightTime === undefined ? -1 : context.isNightTime ? 1 : 0;
  const godStr = context?.godStrengthActive ? 1 : 0;
  const paragon = context?.isParagon ? 1 : 0;
  const scepter = context?.hasScepter ? 1 : 0;
  const shard = context?.hasShard ? 1 : 0;
  const moonShard = context?.hasMoonShard ? 1 : 0;
  const auraDmg = Number((context?.supportAuraDmgPct ?? 0).toFixed(2));
  const auraSpd = Number((context?.supportAuraSpdPct ?? 0).toFixed(2));
  const auraRng = Number((context?.supportAuraRange ?? 0).toFixed(2));
  const auraPierce = Number((context?.supportAuraPierce ?? 0).toFixed(2));
  const auraUlt = Number((context?.supportAuraUltCdrPct ?? 0).toFixed(2));
  const stacks = Math.max(0, Math.min(MAX_SCALING_STACKS, Math.floor(context?.scalingStacks ?? 0)));
  const rawAttrCount = context?.attributeResonanceCount ?? 0;
  const attrTier = rawAttrCount >= 4 ? 2 : rawAttrCount >= 2 ? 1 : 0;

  const cacheKey = `${hero.id}|${level}|${items[0] ?? ''}|${items[1] ?? ''}|${glyphActive ? 1 : 0}|${dmgMult.toFixed(2)}|${spdMult.toFixed(2)}|${rngBonus.toFixed(2)}|${t2 ?? ''}|${t3 ?? ''}|${synKey}|${perkKey}|${dd}|${haste}|${arc}|${night}|${godStr}|${paragon}|${scepter}|${shard}|${moonShard}|${auraDmg}|${auraSpd}|${auraRng}|${auraPierce}|${auraUlt}|${stacks}|${attrTier}`;
  const cached = TOWER_STATS_CACHE.get(cacheKey);
  if (cached) {
    return cached;
  }

  const levelDmgMult = level === 1 ? 1 : level === 2 ? 1.48 : 2.15;
  const levelRateMult = level === 1 ? 1 : level === 2 ? 1.12 : 1.26;
  const levelRangeBonus = level === 1 ? 0 : level === 2 ? 0.25 : 0.55;

  let bonusDamage = 0;
  let bonusDamagePct = 0;
  let bonusAttackSpeedPct = 0;
  let bonusRange = 0;
  let bonusSplashRadius = 0;
  let bonusSlowPct = 0;
  let slowDuration = hero.slowDuration;
  let stunDuration = hero.stunDuration;
  let armorPierce = hero.armorPierce;
  let critChance = hero.critChance ?? 0;
  let critMultiplier = hero.critMultiplier ?? 1;
  let armorShred = 0;
  let chainTargets = hero.chainTargets ?? 0;
  let chainDamage = hero.chainDamage ?? 0;
  let trueSight = Boolean(hero.trueSight);
  let ultCooldownMult = 1;
  let killGoldBonus = 0;

  for (let i = 0; i < items.length; i++) {
    const item = ITEM_BY_ID[items[i]];
    if (!item) continue;
    bonusDamage += item.bonusDamage;
    bonusAttackSpeedPct += item.bonusAttackSpeedPct;
    bonusRange += item.bonusRange;
    if (item.critChance > 0) {
      critChance = Math.min(0.8, critChance + item.critChance);
      critMultiplier = Math.max(critMultiplier, item.critMultiplier);
    }
    if (item.armorShred > armorShred) armorShred = item.armorShred;
    chainTargets += item.chainTargets;
    if (item.chainDamage > chainDamage) chainDamage = item.chainDamage;
    if (item.armorPierce) armorPierce = Math.min(0.95, armorPierce + item.armorPierce);
    if (item.trueStrike) trueSight = true;
    if (item.killGoldBonus) killGoldBonus += item.killGoldBonus;
    if (item.ultCdrPct) ultCooldownMult *= Math.max(0.5, 1 - item.ultCdrPct);
  }

  // Apply branching Level 2 & Level 3 Talents
  const tree = HERO_TALENT_TREES[hero.id];
  const activeTalents = [
    t2 ? tree.lv2[t2] : null,
    t3 ? tree.lv3[t3] : null,
  ];
  for (const tal of activeTalents) {
    if (!tal) continue;
    if (tal.bonusDamagePct) bonusDamagePct += tal.bonusDamagePct;
    if (tal.bonusAttackSpeedPct) bonusAttackSpeedPct += tal.bonusAttackSpeedPct;
    if (tal.bonusRange) bonusRange += tal.bonusRange;
    if (tal.bonusSplashRadius) bonusSplashRadius += tal.bonusSplashRadius;
    if (tal.bonusSlowPct) {
      bonusSlowPct += tal.bonusSlowPct;
      if (slowDuration <= 0) slowDuration = 1.6;
    }
    if (tal.bonusStunDuration) stunDuration += tal.bonusStunDuration;
    if (tal.bonusCritChance) {
      critChance = Math.min(0.85, critChance + tal.bonusCritChance);
      if (tal.bonusCritMultiplier) {
        critMultiplier = Math.max(critMultiplier, tal.bonusCritMultiplier);
      } else if (critMultiplier < 1.8) {
        critMultiplier = 1.8;
      }
    }
    if (tal.bonusArmorPierce) armorPierce = Math.min(0.95, armorPierce + tal.bonusArmorPierce);
    if (tal.bonusChainTargets) chainTargets += tal.bonusChainTargets;
    if (tal.bonusChainDamage) {
      chainDamage = chainDamage > 0 ? chainDamage + tal.bonusChainDamage : tal.bonusChainDamage;
    }
    if (tal.grantTrueSight) trueSight = true;
    if (tal.ultCooldownMult) ultCooldownMult *= tal.ultCooldownMult;
  }

  // Apply Duo Synergies
  if (context?.synergies) {
    for (const syn of context.synergies) {
      bonusDamagePct += syn.bonusDamagePct;
      bonusAttackSpeedPct += syn.bonusAttackSpeedPct;
      bonusRange += syn.bonusRange;
      bonusSplashRadius += syn.bonusSplashRadius;
      critChance = Math.min(0.85, critChance + syn.bonusCritChance);
      if (syn.bonusCritChance > 0 && critMultiplier < 1.8) critMultiplier = 1.8;
      armorPierce = Math.min(0.95, armorPierce + syn.bonusArmorPierce);
      if (syn.ultCdrPct > 0) ultCooldownMult *= 1 - syn.ultCdrPct;
    }
  }

  // Apply Roguelike Wave Perks
  if (context?.perks) {
    for (const perkId of context.perks) {
      if (perkId === 'precision_aura') {
        bonusDamagePct += 0.18;
        bonusRange += 0.25;
      } else if (perkId === 'arcane_surge') {
        ultCooldownMult *= 0.78;
      } else if (perkId === 'siege_breaker') {
        armorPierce = Math.min(0.95, armorPierce + 0.25);
      } else if (perkId === 'true_sight_beacon') {
        trueSight = true;
      } else if (perkId === 'crit_mastery') {
        critChance = Math.min(0.85, critChance + 0.14);
        critMultiplier = Math.max(critMultiplier, 2.0);
      } else if (perkId === 'lightning_rod') {
        chainTargets += 1;
        chainDamage = Math.max(chainDamage, 24);
      } else if (perkId === 'frostbite_aura') {
        bonusSlowPct = Math.max(bonusSlowPct, 0.2);
        slowDuration = Math.max(slowDuration, 1.8);
      } else if (perkId === 'tactical_haste') {
        bonusAttackSpeedPct += 0.22;
      }
    }
  }

  if (context?.doubleDamageActive) bonusDamagePct += 0.5;
  if (context?.godStrengthActive) bonusDamagePct += 0.85;
  if (context?.hasteRuneActive) bonusAttackSpeedPct += 0.45;
  if (context?.arcaneRuneActive) ultCooldownMult *= 0.55;
  if (context?.isParagon) {
    bonusDamagePct += 1.4;
    bonusAttackSpeedPct += 0.45;
    bonusRange += 0.9;
    bonusSplashRadius += 0.45;
    armorPierce = Math.min(0.95, armorPierce + 0.25);
    trueSight = true;
    critChance = Math.min(0.85, critChance + 0.15);
    if (critMultiplier < 2.4) critMultiplier = 2.4;
  }
  if (scepter === 1) {
    bonusDamagePct += 0.24;
    bonusAttackSpeedPct += 0.18;
    bonusRange += 0.45;
    ultCooldownMult *= 0.8;
    trueSight = true;
  }
  if (shard === 1) {
    const se = getHeroShardEffect(hero);
    bonusDamagePct += se.bonusDamagePct;
    bonusAttackSpeedPct += se.bonusAttackSpeedPct;
    bonusRange += se.bonusRange;
    bonusSplashRadius += se.bonusSplashRadius;
    bonusSlowPct += se.bonusSlowPct;
    if (se.bonusSlowPct > 0 && slowDuration <= 0) slowDuration = 1.6;
    stunDuration += se.bonusStunDuration;
    armorPierce = Math.min(0.95, armorPierce + se.bonusArmorPierce);
    if (se.bonusCritChance > 0) {
      critChance = Math.min(0.85, critChance + se.bonusCritChance);
      if (critMultiplier < 1.9) critMultiplier = 1.9;
    }
    chainTargets += se.bonusChainTargets;
    if (se.bonusChainDamage > 0) {
      chainDamage = chainDamage > 0 ? chainDamage + se.bonusChainDamage : se.bonusChainDamage;
    }
    if (se.grantTrueSight) trueSight = true;
    if (se.ultCdrPct > 0) ultCooldownMult *= Math.max(0.5, 1 - se.ultCdrPct);
  }
  if (moonShard === 1) {
    bonusAttackSpeedPct += 0.35;
    bonusRange += 0.35;
  }
  if (auraDmg > 0) bonusDamagePct += auraDmg;
  if (auraSpd > 0) bonusAttackSpeedPct += auraSpd;
  if (auraRng > 0) bonusRange += auraRng;
  if (auraPierce > 0) armorPierce = Math.min(0.95, armorPierce + auraPierce);
  if (auraUlt > 0) ultCooldownMult *= Math.max(0.55, 1 - auraUlt);
  if (stacks > 0) {
    bonusDamagePct += stacks * 0.02;
    bonusAttackSpeedPct += stacks * 0.01;
  }
  if (attrTier > 0) {
    if (hero.primaryAttribute === 'strength') {
      bonusDamagePct += attrTier === 2 ? 0.22 : 0.12;
      bonusSplashRadius += attrTier === 2 ? 0.35 : 0.2;
    } else if (hero.primaryAttribute === 'agility') {
      bonusAttackSpeedPct += attrTier === 2 ? 0.25 : 0.14;
      critChance = Math.min(0.85, critChance + (attrTier === 2 ? 0.12 : 0.06));
      if (critMultiplier < 1.8) critMultiplier = 1.8;
    } else if (hero.primaryAttribute === 'intelligence') {
      armorPierce = Math.min(0.95, armorPierce + (attrTier === 2 ? 0.28 : 0.15));
      ultCooldownMult *= attrTier === 2 ? 0.78 : 0.88;
    } else if (hero.primaryAttribute === 'universal') {
      bonusDamagePct += attrTier === 2 ? 0.2 : 0.1;
      bonusAttackSpeedPct += attrTier === 2 ? 0.2 : 0.1;
      bonusRange += attrTier === 2 ? 0.6 : 0.35;
    }
  }

  // Day/Night cycle range adjustment (Day +8%, Night -10% unless True Sight or Moon Shard)
  const dayNightRangeMult =
    context?.isNightTime === undefined
      ? 1
      : context.isNightTime
        ? trueSight || moonShard === 1
          ? 1
          : 0.9
        : 1.08;

  const glyphSpeedMult = glyphActive ? 1.55 : 1;
  const baseRange = hero.range + levelRangeBonus + bonusRange + rngBonus;

  const computed: ComputedTowerStats = Object.freeze({
    damage: Math.round((hero.damage * levelDmgMult + bonusDamage) * dmgMult * (1 + bonusDamagePct)),
    attackRate: Number(
      (hero.attackRate * levelRateMult * (1 + bonusAttackSpeedPct) * glyphSpeedMult * spdMult).toFixed(2),
    ),
    range: Number((baseRange * dayNightRangeMult).toFixed(2)),
    splashRadius: Number((hero.splashRadius + bonusSplashRadius).toFixed(2)),
    slowPct: Math.min(0.75, hero.slowPct + bonusSlowPct),
    slowDuration,
    stunDuration,
    armorPierce,
    critChance,
    critMultiplier,
    armorShred,
    chainTargets,
    chainDamage,
    trueSight,
    ultCooldownMult: Number(Math.max(0.4, ultCooldownMult).toFixed(2)),
    killGoldBonus,
  });

  if (TOWER_STATS_CACHE.size >= TOWER_STATS_CACHE_LIMIT) {
    let evicted = 0;
    for (const oldestKey of TOWER_STATS_CACHE.keys()) {
      TOWER_STATS_CACHE.delete(oldestKey);
      evicted++;
      if (evicted >= TOWER_STATS_CACHE_EVICT_COUNT) break;
    }
  }
  TOWER_STATS_CACHE.set(cacheKey, computed);
  return computed;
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

export function calculateHeroDps(stats: ComputedTowerStats): number {
  const critFactor = 1 + stats.critChance * Math.max(0, stats.critMultiplier - 1);
  const directDps = stats.damage * critFactor * stats.attackRate;
  const chainBonusDps =
    stats.chainTargets > 0 ? stats.chainDamage * stats.chainTargets * 0.45 * stats.attackRate : 0;
  return Math.round(directDps + chainBonusDps);
}

export function selectTowerTarget(
  towerX: number,
  towerY: number,
  range: number,
  priority: TargetPriority,
  creeps: Creep[],
): Creep | null {
  let bestTarget: Creep | null = null;
  let bestScore = -Infinity;
  const rangeSq = range * range;

  for (let i = 0; i < creeps.length; i++) {
    const creep = creeps[i];
    if (creep.dead || creep.reachedEnd) continue;

    const dx = creep.x - towerX;
    if (dx > range || dx < -range) continue;
    const dy = creep.y - towerY;
    if (dy > range || dy < -range) continue;

    const distSq = dx * dx + dy * dy;
    if (distSq > rangeSq) continue;

    let score: number;
    if (priority === 'close') {
      score = -distSq;
    } else {
      const dist = Math.sqrt(distSq);
      const laneProgress = creep.waypointIdx * 100 - dist;
      if (priority === 'last') {
        score = -laneProgress;
      } else if (priority === 'strong') {
        score =
          (creep.type === 'roshan' ? 1_000_000 : 0) +
          creep.hp * 10 +
          creep.armor * 50 +
          laneProgress * 0.01;
      } else if (priority === 'shielded') {
        score =
          (creep.shieldHp > 0 ? 1_000_000 + creep.shieldHp * 10 : 0) +
          laneProgress;
      } else if (priority === 'stealth') {
        score =
          (creep.type === 'wolf' ? 1_000_000 : creep.type === 'acolyte' ? 250_000 : 0) +
          creep.speed * 1000 +
          laneProgress;
      } else {
        score = laneProgress;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestTarget = creep;
    }
  }

  return bestTarget;
}

export function createWavePlan(
  waveNumber: number,
  gameMode: GameModeId = 'standard',
): WaveSpawnEntry[] {
  if (gameMode === 'boss_rush') {
    const hpScale = 1 + (waveNumber - 1) * 0.28;
    const roshanScale = waveNumber === 1 ? 0.55 : waveNumber === 2 ? 0.8 : waveNumber === 3 ? 1.05 : 1.2 + (waveNumber - 4) * 0.28;
    const roshanCount = waveNumber >= 4 ? 2 : 1;
    const plan: WaveSpawnEntry[] = [
      { type: 'melee', count: 4 + waveNumber, interval: 0.72, hpScale },
      { type: 'acolyte', count: 2 + Math.floor(waveNumber / 2), interval: 0.85, hpScale },
    ];
    if (waveNumber >= 2) {
      plan.push({ type: 'siege', count: Math.min(3, waveNumber - 1), interval: 1.2, hpScale });
    }
    plan.push({
      type: 'roshan',
      count: roshanCount,
      interval: 2.0,
      hpScale: roshanScale,
    });
    return plan;
  }

  const cadenceMult = gameMode === 'apopalypse' ? 0.84 : 1;
  const hpScale = 1 + (waveNumber - 1) * 0.24;

  let basePlan: WaveSpawnEntry[];
  if (waveNumber === 1) {
    basePlan = [{ type: 'melee', count: 8, interval: 0.9, hpScale }];
  } else if (waveNumber === 2) {
    basePlan = [
      { type: 'melee', count: 7, interval: 0.85, hpScale },
      { type: 'wolf', count: 4, interval: 0.65, hpScale },
    ];
  } else if (waveNumber === 3) {
    basePlan = [
      { type: 'melee', count: 8, interval: 0.8, hpScale },
      { type: 'acolyte', count: 3, interval: 1.0, hpScale },
      { type: 'wolf', count: 4, interval: 0.6, hpScale },
    ];
  } else if (waveNumber === 4) {
    basePlan = [
      { type: 'melee', count: 8, interval: 0.75, hpScale },
      { type: 'siege', count: 2, interval: 1.6, hpScale },
      { type: 'acolyte', count: 3, interval: 0.95, hpScale },
    ];
  } else if (waveNumber === 5) {
    basePlan = [
      { type: 'melee', count: 6, interval: 0.75, hpScale },
      { type: 'acolyte', count: 3, interval: 0.9, hpScale },
      { type: 'roshan', count: 1, interval: 1.2, hpScale: hpScale * 0.9 },
    ];
  } else if (waveNumber === 8 && gameMode === 'iron') {
    basePlan = [
      { type: 'siege', count: 3, interval: 1.25, hpScale },
      { type: 'acolyte', count: 4, interval: 0.85, hpScale },
      { type: 'wolf', count: 6, interval: 0.52, hpScale },
      { type: 'roshan', count: 1, interval: 1.8, hpScale: hpScale * 1.1 },
    ];
  } else if (waveNumber === 10) {
    basePlan = [
      { type: 'siege', count: 3, interval: 1.25, hpScale },
      { type: 'acolyte', count: 5, interval: 0.85, hpScale },
      { type: 'wolf', count: 8, interval: 0.5, hpScale },
      { type: 'roshan', count: 2, interval: 2.8, hpScale: hpScale * 1.15 },
    ];
  } else if (waveNumber > 10) {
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
    basePlan = plan;
  } else {
    basePlan = [
      { type: 'melee', count: 6 + waveNumber, interval: 0.68, hpScale },
      { type: 'wolf', count: 3 + Math.floor(waveNumber / 2), interval: 0.55, hpScale },
      { type: 'acolyte', count: 2 + Math.floor(waveNumber / 3), interval: 0.9, hpScale },
      { type: 'siege', count: Math.floor(waveNumber / 2), interval: 1.35, hpScale },
    ];
  }

  if (cadenceMult === 1) return basePlan;
  return basePlan.map((entry) => ({
    ...entry,
    interval: Number((entry.interval * cadenceMult).toFixed(2)),
  }));
}

export interface WaveCompositionEntry {
  type: CreepType;
  count: number;
  scaledHp: number;
  armor: number;
  speed: number;
  bounty: number;
}

export interface NextWavePreview {
  wave: number;
  featuredType: CreepType;
  featuredName: string;
  shortName: string;
  traitHint: string;
  counterTip: string;
  compositionText: string;
  compositionEntries: WaveCompositionEntry[];
  totalCreeps: number;
}

const CREEP_THREAT_PRIORITY: CreepType[] = ['roshan', 'siege', 'acolyte', 'wolf', 'melee'];

const CREEP_SHORT_LABEL: Record<
  CreepType,
  { shortName: string; traitHint: string; counterTip: string }
> = {
  melee: {
    shortName: 'Ghoul',
    traitHint: 'Regrow & Frenzy',
    counterTip:
      'Regrows out of combat & enters Frenzy below 50% HP. Focus fire or cleave with Sven & Lina.',
  },
  wolf: {
    shortName: 'Stalker',
    traitHint: 'Shadow Blur & Blink',
    counterTip:
      'Evades standard hits & blinks past choke points. Counter with Sniper/Zeus/CM True Sight or Voodoo Hex [F].',
  },
  acolyte: {
    shortName: 'Acolyte',
    traitHint: 'Mend, Ward & Raise Dead',
    counterTip:
      'Heals allies, grants Bone Ward shields & raises a Risen Ghoul on death unless slain by Crits, Spells or Hex.',
  },
  siege: {
    shortName: 'Catapult',
    traitHint: 'Fortified Shield (CC Immune)',
    counterTip:
      'Raises an Iron Bastion shield blocking slows/stuns. Shatter with Lina, Invoker, Sven, Desolator or Hex [F].',
  },
  roshan: {
    shortName: 'Roshan',
    traitHint: 'Aegis Shield & Tower Silence',
    counterTip:
      'Shields with Aegis & slams to silence nearby towers! Spread ranged DPS (Sniper/Drow) and strip with Hex [F].',
  },
};

export function getWaveCounterTip(featuredType: CreepType): string {
  return CREEP_SHORT_LABEL[featuredType].counterTip;
}

export function getNextWavePreview(
  currentWave: number,
  totalWaves = TOTAL_WAVES,
  endlessMode = false,
  gameMode: GameModeId = 'standard',
  difficulty: DifficultyLevel = 'normal',
): NextWavePreview | null {
  const nextWave = currentWave + 1;
  if (!endlessMode && nextWave > totalWaves) {
    return null;
  }

  const plan = createWavePlan(nextWave, gameMode);
  const diff = DIFFICULTY_BY_ID[difficulty];
  const counts = new Map<CreepType, { count: number; maxHpScale: number }>();
  let totalCreeps = 0;
  for (const entry of plan) {
    if (entry.count <= 0) continue;
    const prev = counts.get(entry.type);
    counts.set(entry.type, {
      count: (prev?.count ?? 0) + entry.count,
      maxHpScale: Math.max(prev?.maxHpScale ?? 0, entry.hpScale),
    });
    totalCreeps += entry.count;
  }

  const featuredType =
    CREEP_THREAT_PRIORITY.find((type) => (counts.get(type)?.count ?? 0) > 0) ?? 'melee';
  const meta = CREEP_SHORT_LABEL[featuredType];
  const entriesList = Array.from(counts.entries());
  const compositionText = entriesList
    .map(([type, info]) => `${info.count}x ${CREEP_BASE_STATS[type].name}`)
    .join(' · ');

  const compositionEntries: WaveCompositionEntry[] = entriesList
    .sort((a, b) => CREEP_THREAT_PRIORITY.indexOf(a[0]) - CREEP_THREAT_PRIORITY.indexOf(b[0]))
    .map(([type, info]) => {
      const base = CREEP_BASE_STATS[type];
      return {
        type,
        count: info.count,
        scaledHp: Math.max(1, Math.round(base.hp * info.maxHpScale * diff.creepHpMultiplier)),
        armor: base.armor,
        speed: base.speed,
        bounty: scaleCreepBounty(base.bounty, difficulty),
      };
    });

  return {
    wave: nextWave,
    featuredType,
    featuredName: CREEP_BASE_STATS[featuredType].name,
    shortName: meta.shortName,
    traitHint: meta.traitHint,
    counterTip: meta.counterTip,
    compositionText,
    compositionEntries,
    totalCreeps,
  };
}

export function scaleCreepBounty(
  baseBounty: number,
  difficulty: DifficultyLevel = 'normal',
): number {
  const mult = DIFFICULTY_BY_ID[difficulty].goldMultiplier;
  return Math.max(1, Math.round(baseBounty * mult));
}

export function scaleWaveClearBonus(
  waveNumber: number,
  difficulty: DifficultyLevel = 'normal',
): number {
  const baseBonus = 30 + waveNumber * 8;
  const mult = DIFFICULTY_BY_ID[difficulty].goldMultiplier;
  return Math.max(1, Math.round(baseBonus * mult));
}

export function createCreepInstance(
  id: number,
  type: CreepType,
  hpScale: number,
  startX: number,
  startY: number,
  difficulty: DifficultyLevel = 'normal',
  routeIdx = 0,
): Creep {
  const base = CREEP_BASE_STATS[type];
  const diff = DIFFICULTY_BY_ID[difficulty];
  const maxHp = Math.max(1, Math.round(base.hp * hpScale * diff.creepHpMultiplier));
  const bounty = scaleCreepBounty(base.bounty, difficulty);
  const initialShield = type === 'roshan' ? Math.round(maxHp * 0.2) : 0;
  return {
    id,
    type,
    name: base.name,
    x: startX,
    y: startY,
    routeIdx,
    waypointIdx: 1,
    hp: maxHp,
    displayHp: maxHp,
    maxHp,
    shieldHp: initialShield,
    maxShieldHp: initialShield,
    armor: base.armor,
    bonusArmor: 0,
    armorShred: 0,
    speed: base.speed,
    bounty,
    ancientDamage: base.ancientDamage,
    radius: base.radius,
    slowTimer: 0,
    slowFactor: 1,
    stunTimer: 0,
    hexTimer: 0,
    hitFlashTimer: 0,
    timeSinceHit: 0,
    abilityTimer:
      type === 'acolyte'
        ? 2.4
        : type === 'roshan'
          ? 4.2
          : type === 'siege'
            ? 0.65
            : 0,
    sprintTimer: type === 'wolf' ? 1.8 : 0,
    frenzyTimer: 0,
    frenzyTriggered: false,
    phaseTimer: 0,
    blinkTriggered: false,
    evadeCooldown: type === 'wolf' ? 1.6 : 0,
    fortifyTimer: 0,
    slamTelegraphTimer: 0,
    isSummoned: false,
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
  const isCompactHud = width < 1280;

  const topPad = isShortHeight
    ? hudCollapsed
      ? 42
      : 46
    : isCompactHud
      ? 48
      : hudCollapsed
        ? 46
        : 74;
  const bottomPad = hudCollapsed
    ? isShortHeight
      ? 10
      : 12
    : isShortHeight
      ? 96
      : isCompactHud
        ? width < 640
          ? 122
          : 132
        : 162;
  const sidePad = width < 640 ? 2 : isShortHeight ? 6 : isCompactHud ? 8 : 14;
  const marginScale = width < 640 ? 0.995 : isCompactHud || isShortHeight ? 0.985 : 0.965;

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

export function getParagonSacrificeIds(
  tower: Pick<Tower, 'id' | 'level' | 'isParagon' | 'col' | 'row'>,
  allTowers: Pick<Tower, 'id' | 'level' | 'isParagon' | 'col' | 'row'>[],
): number[] {
  if (tower.level < 3 || tower.isParagon) return [];
  const candidates = allTowers
    .filter((t) => t.id !== tower.id && t.level === 3 && !t.isParagon)
    .sort((a, b) => {
      const da = Math.hypot(a.col - tower.col, a.row - tower.row);
      const db = Math.hypot(b.col - tower.col, b.row - tower.row);
      return da - db;
    });
  if (candidates.length < 2) return [];
  return [candidates[0].id, candidates[1].id];
}

export function canAscendToParagon(
  tower: Pick<Tower, 'id' | 'level' | 'isParagon' | 'col' | 'row'>,
  allTowers: Pick<Tower, 'id' | 'level' | 'isParagon' | 'col' | 'row'>[],
): boolean {
  return getParagonSacrificeIds(tower, allTowers).length === 2;
}

export function computeMazeLanes(
  stage: Pick<StageDef, 'grid' | 'lanes'>,
  blockedKeys: Set<string>,
  reverseTrack: boolean,
  allowPadsAsPath: boolean,
): GridCoord[][] | null {
  const baseLanes = getEffectiveStageLanes(stage as StageDef, reverseTrack);
  if (blockedKeys.size === 0 && !allowPadsAsPath) {
    return baseLanes;
  }

  const ancientTargets = new Set<string>();
  const spawnStarts: GridCoord[] = [];
  const seenSpawn = new Set<string>();

  for (const lane of baseLanes) {
    const s = lane[0];
    const e = lane[lane.length - 1];
    const sKey = `${s.col},${s.row}`;
    if (!seenSpawn.has(sKey)) {
      seenSpawn.add(sKey);
      spawnStarts.push(s);
    }
    ancientTargets.add(`${e.col},${e.row}`);
  }

  const rows = stage.grid.length;
  const cols = stage.grid[0]?.length ?? GRID_COLS;
  const dirs = [
    { dc: 1, dr: 0 },
    { dc: -1, dr: 0 },
    { dc: 0, dr: 1 },
    { dc: 0, dr: -1 },
  ];

  const computedLanes: GridCoord[][] = [];
  for (const spawn of spawnStarts) {
    const queue: GridCoord[] = [spawn];
    let qIdx = 0;
    const parent = new Map<string, GridCoord | null>();
    parent.set(`${spawn.col},${spawn.row}`, null);
    let foundAncient: GridCoord | null = null;

    while (qIdx < queue.length) {
      const curr = queue[qIdx++];
      const key = `${curr.col},${curr.row}`;
      if (ancientTargets.has(key)) {
        foundAncient = curr;
        break;
      }
      for (const { dc, dr } of dirs) {
        const nc = curr.col + dc;
        const nr = curr.row + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nKey = `${nc},${nr}`;
        if (parent.has(nKey)) continue;
        const tile = stage.grid[nr]?.[nc];
        const isSpawnOrAncient = tile === 'spawn' || tile === 'ancient';
        if (!isSpawnOrAncient && blockedKeys.has(nKey)) continue;
        const walkable =
          tile === 'lane' ||
          tile === 'spawn' ||
          tile === 'ancient' ||
          (allowPadsAsPath && tile === 'pad');
        if (!walkable) continue;
        parent.set(nKey, curr);
        queue.push({ col: nc, row: nr });
      }
    }

    if (!foundAncient) {
      return null; // Placement would seal a Spawn -> Ancient route
    }

    const rawPath: GridCoord[] = [];
    let cur: GridCoord | null = foundAncient;
    while (cur) {
      rawPath.push(cur);
      cur = parent.get(`${cur.col},${cur.row}`) ?? null;
    }
    rawPath.reverse();

    const simplified: GridCoord[] = [];
    for (let i = 0; i < rawPath.length; i++) {
      if (i === 0 || i === rawPath.length - 1) {
        simplified.push(rawPath[i]);
        continue;
      }
      const prev = rawPath[i - 1];
      const curr = rawPath[i];
      const next = rawPath[i + 1];
      const dx1 = Math.sign(curr.col - prev.col);
      const dy1 = Math.sign(curr.row - prev.row);
      const dx2 = Math.sign(next.col - curr.col);
      const dy2 = Math.sign(next.row - curr.row);
      if (dx1 !== dx2 || dy1 !== dy2) {
        simplified.push(curr);
      }
    }
    if (simplified.length >= 2) {
      computedLanes.push(simplified);
    }
  }

  return computedLanes.length > 0 ? computedLanes : null;
}

export function canPlaceMazeBlocker(
  stage: Pick<StageDef, 'grid' | 'lanes'>,
  col: number,
  row: number,
  existingBlockedKeys: Set<string>,
  reverseTrack: boolean,
  allowPadsAsPath: boolean,
): boolean {
  const tile = stage.grid[row]?.[col];
  if (!tile || tile === 'spawn' || tile === 'ancient' || tile === 'forest' || tile === 'river') {
    return false;
  }
  if (tile === 'pad' && !allowPadsAsPath) {
    return false;
  }
  const key = `${col},${row}`;
  if (existingBlockedKeys.has(key)) return false;
  const nextBlocked = new Set(existingBlockedKeys);
  nextBlocked.add(key);
  return computeMazeLanes(stage, nextBlocked, reverseTrack, allowPadsAsPath) !== null;
}

export function computeMutatorShardBonus(mutators: ChallengeMutatorId[]): number {
  let total = 0;
  for (const id of mutators) {
    total += CHALLENGE_MUTATOR_BY_ID[id]?.shardBonus ?? 0;
  }
  return total;
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

export function turnAngleTowards(current: number, target: number, maxDelta: number): number {
  if (maxDelta <= 0) return normalizeAngle(current);
  const diff = normalizeAngle(target - current);
  if (Math.abs(diff) <= maxDelta) return normalizeAngle(target);
  return normalizeAngle(current + Math.sign(diff) * maxDelta);
}

const FAST_TURN_HEROES = new Set<string>([
  'sniper',
  'phantom_assassin',
  'anti_mage',
  'juggernaut',
  'shadow_fiend',
  'bristleback',
  'io',
  'riki',
  'slark',
  'puck',
  'weaver',
  'kez',
]);

const HEAVY_TURN_HEROES = new Set<string>([
  'storm_knight',
  'earthwarden',
  'pudge',
  'tidehunter',
  'tiny',
  'axe',
  'centaur_warrunner',
  'magnus',
  'primal_beast',
  'doom',
  'underlord',
  'treant_protector',
]);

export function computeHeroTurnRate(heroId: HeroId, attackType: HeroAttackType): number {
  if (FAST_TURN_HEROES.has(heroId)) return 12.5;
  if (HEAVY_TURN_HEROES.has(heroId)) return 7.4;
  return attackType === 'melee' ? 9.6 : 10.6;
}

const HEAVY_FORESWING_HEROES = new Set<string>([
  'storm_knight',
  'earthwarden',
  'tidehunter',
  'tiny',
  'pudge',
  'axe',
  'wraith_king',
  'centaur_warrunner',
  'magnus',
  'primal_beast',
  'doom',
  'treant_protector',
  'elder_titan',
]);

const QUICK_FORESWING_HEROES = new Set<string>([
  'sniper',
  'zeus',
  'gyrocopter',
  'tinker',
  'juggernaut',
  'phantom_assassin',
  'anti_mage',
  'kez',
  'riki',
  'slark',
  'weaver',
]);

export function computeHeroForeswingFraction(heroId: HeroId, attackType: HeroAttackType): number {
  if (HEAVY_FORESWING_HEROES.has(heroId)) return 0.42;
  if (QUICK_FORESWING_HEROES.has(heroId)) return 0.28;
  if (heroId === 'frost_ranger' || heroId === 'windranger' || heroId === 'clinkz' || heroId === 'medusa') {
    return 0.36;
  }
  return attackType === 'melee' ? 0.35 : 0.32;
}

export interface TowerLocomotionResult {
  moveOffsetX: number;
  moveOffsetY: number;
  walkPhase: number;
  idleTimer: number;
  rareIdleTimer: number;
  rareIdleCooldown: number;
  patrolHeading: number | null;
}

export function stepTowerLocomotion(params: {
  towerId: number;
  heroId: HeroId;
  attackType: HeroAttackType;
  dt: number;
  timeSec: number;
  angle: number;
  hasTarget: boolean;
  disabled: boolean;
  moveOffsetX: number;
  moveOffsetY: number;
  walkPhase: number;
  idleTimer: number;
  rareIdleTimer: number;
  rareIdleCooldown: number;
}): TowerLocomotionResult {
  const {
    towerId,
    attackType,
    dt,
    timeSec,
    angle,
    hasTarget,
    disabled,
    moveOffsetX,
    moveOffsetY,
    walkPhase,
    idleTimer,
    rareIdleTimer,
    rareIdleCooldown,
  } = params;

  let desiredX = 0;
  let desiredY = 0;
  let nextIdleTimer = idleTimer;
  let nextRareIdleTimer = Math.max(0, rareIdleTimer - dt);
  let nextRareIdleCooldown = Math.max(0, rareIdleCooldown - dt);
  let patrolHeading: number | null = null;

  if (disabled) {
    nextIdleTimer = 0;
    nextRareIdleTimer = 0;
  } else if (hasTarget) {
    nextIdleTimer = 0;
    nextRareIdleTimer = 0;
    const stepForward = attackType === 'melee' ? 0.068 : 0.032;
    const weave = Math.sin(timeSec * 2.4 + towerId * 1.1) * 0.015;
    const perpX = -Math.sin(angle);
    const perpY = Math.cos(angle);
    desiredX = Math.cos(angle) * stepForward + perpX * weave;
    desiredY = Math.sin(angle) * stepForward + perpY * weave;
  } else {
    nextIdleTimer += dt;
    if (nextIdleTimer >= 3.4 && nextRareIdleCooldown <= 0 && nextRareIdleTimer <= 0) {
      nextRareIdleTimer = 2.2;
      nextRareIdleCooldown = 7.2 + ((towerId * 1.37) % 4.5);
    }

    // Subtle figure-8 sentry patrol on the stone pad when idle so heroes stay alive & alert
    const patrolPhase = timeSec * 0.9 + towerId * 1.618;
    const radiusX = nextRareIdleTimer > 0 ? 0.012 : 0.042;
    const radiusY = nextRareIdleTimer > 0 ? 0.008 : 0.028;
    desiredX = Math.cos(patrolPhase) * radiusX;
    desiredY = Math.sin(patrolPhase * 2) * radiusY * 0.72;
    const vx = -Math.sin(patrolPhase) * radiusX;
    const vy = Math.cos(patrolPhase * 2) * radiusY * 1.44;
    if (Math.hypot(vx, vy) > 0.008 && nextRareIdleTimer <= 0) {
      patrolHeading = Math.atan2(vy, vx);
    }
  }

  const blend = Math.min(1, dt * (hasTarget ? 5.5 : 2.8));
  const nextX = moveOffsetX + (desiredX - moveOffsetX) * blend;
  const nextY = moveOffsetY + (desiredY - moveOffsetY) * blend;
  const distMoved = Math.hypot(nextX - moveOffsetX, nextY - moveOffsetY);
  const nextWalkPhase =
    distMoved > 0.0002 ? (walkPhase + distMoved * 26) % (Math.PI * 2) : walkPhase;

  return {
    moveOffsetX: nextX,
    moveOffsetY: nextY,
    walkPhase: nextWalkPhase,
    idleTimer: nextIdleTimer,
    rareIdleTimer: nextRareIdleTimer,
    rareIdleCooldown: nextRareIdleCooldown,
    patrolHeading,
  };
}

export type HeroTacticalTag =
  | 'aoe'
  | 'control'
  | 'true_sight'
  | 'pierce'
  | 'crit'
  | 'chain'
  | 'dot';

export type HeroAttrFilter = 'featured' | 'pinned' | 'all' | HeroPrimaryAttribute;
export type HeroTacticalFilter =
  | 'all'
  | HeroTacticalTag
  | 'synergy'
  | 'affordable';
export type HeroSortOption =
  | 'recommended'
  | 'default'
  | 'cost'
  | 'dps'
  | 'dps_per_gold'
  | 'range';

export const HERO_TACTICAL_TAG_META: Record<
  HeroTacticalTag,
  { label: string; shortLabel: string; colorClass: string }
> = {
  aoe: { label: 'AoE / Cleave', shortLabel: 'AoE', colorClass: 'text-amber-300' },
  control: { label: 'Slow / Stun', shortLabel: 'Control', colorClass: 'text-cyan-300' },
  true_sight: { label: 'True Sight', shortLabel: 'True Sight', colorClass: 'text-sky-300' },
  pierce: { label: 'Armor / Shield Break', shortLabel: 'Pierce', colorClass: 'text-orange-300' },
  crit: { label: 'Crit Burst', shortLabel: 'Crit', colorClass: 'text-rose-300' },
  chain: { label: 'Chain Bounce', shortLabel: 'Chain', colorClass: 'text-indigo-300' },
  dot: { label: 'Poison / Burn DoT', shortLabel: 'DoT', colorClass: 'text-emerald-300' },
};

export function getHeroTacticalTags(hero: HeroDef): HeroTacticalTag[] {
  const tags: HeroTacticalTag[] = [];
  if (hero.splashRadius >= 0.45) tags.push('aoe');
  if (hero.slowPct > 0 || hero.stunDuration > 0) tags.push('control');
  if (hero.trueSight) tags.push('true_sight');
  if (hero.armorPierce >= 0.25 || (hero.shieldMultiplier ?? 1) > 1.05) tags.push('pierce');
  if ((hero.critChance ?? 0) > 0) tags.push('crit');
  if ((hero.chainTargets ?? 0) > 0) tags.push('chain');
  const ultEffect = HERO_ULTIMATES[hero.id]?.shortEffect ?? '';
  const dotSource = `${hero.role} ${hero.abilityHint} ${ultEffect}`;
  if (/(poison|burn|venom|bleed|acid|ignite|rot|toxic|corrosive|plague|curse|rupture)/i.test(dotSource)) {
    tags.push('dot');
  }
  return tags;
}

export interface HeroDraftInsight {
  baseDps: number;
  dpsPer100Gold: number;
  tags: HeroTacticalTag[];
  readySynergies: HeroSynergyDef[];
  nextAttrTierReached: 0 | 1 | 2;
  waveCounterReasons: string[];
  recommendedScore: number;
  affordable: boolean;
}

export function evaluateHeroDraftContext(
  hero: HeroDef,
  options: {
    gold: number;
    deployedHeroIds: HeroId[];
    attributeCounts: Partial<Record<HeroPrimaryAttribute, number>>;
    nextWaveCreepTypes: CreepType[];
    mastery?: MasteryBonuses;
  },
): HeroDraftInsight {
  const stats = calculateTowerStats(hero, 1, [], false, options.mastery);
  const baseDps = calculateHeroDps(stats);
  const dpsPer100Gold = hero.cost > 0 ? Math.round((baseDps / hero.cost) * 100) : baseDps;
  const tags = getHeroTacticalTags(hero);
  const deployedSet = new Set<HeroId>(options.deployedHeroIds);

  const readySynergies = HERO_SYNERGIES.filter((syn) => {
    const [a, b] = syn.heroes;
    if (a !== hero.id && b !== hero.id) return false;
    const partner = a === hero.id ? b : a;
    return deployedSet.has(partner);
  });

  const curAttrCount = options.attributeCounts[hero.primaryAttribute] ?? 0;
  const nextAttrTierReached: 0 | 1 | 2 =
    curAttrCount === 1 ? 1 : curAttrCount === 3 ? 2 : 0;

  const nextTypes = new Set<CreepType>(options.nextWaveCreepTypes);
  const waveCounterReasons: string[] = [];

  if (nextTypes.has('wolf')) {
    if (hero.trueSight) {
      waveCounterReasons.push('True Sight vs Stalker');
    } else if (hero.slowPct >= 0.25 || hero.stunDuration > 0) {
      waveCounterReasons.push('Control vs Stalker');
    }
  }
  if (nextTypes.has('siege')) {
    if ((hero.shieldMultiplier ?? 1) > 1.05 || hero.armorPierce >= 0.28) {
      waveCounterReasons.push('Shield/Armor Break vs Siege');
    }
  }
  if (nextTypes.has('melee') || nextTypes.has('acolyte')) {
    if (hero.splashRadius >= 0.65 || (hero.chainTargets ?? 0) >= 3) {
      waveCounterReasons.push('AoE Clear vs Dire Pack');
    }
  }
  if (nextTypes.has('roshan')) {
    if (hero.stunDuration >= 0.3 || (hero.critChance ?? 0) >= 0.2 || baseDps >= 75) {
      waveCounterReasons.push('Burst/Stun vs Roshan');
    } else if (hero.armorPierce >= 0.25) {
      waveCounterReasons.push('Armor Pierce vs Roshan');
    }
  }

  const affordable = options.gold >= hero.cost;
  let recommendedScore = dpsPer100Gold;
  if (affordable) recommendedScore += 28;
  recommendedScore += readySynergies.length * 48;
  recommendedScore += waveCounterReasons.length * 36;
  if (nextAttrTierReached === 2) recommendedScore += 26;
  else if (nextAttrTierReached === 1) recommendedScore += 16;
  if (hero.trueSight) recommendedScore += 8;

  return {
    baseDps,
    dpsPer100Gold,
    tags,
    readySynergies,
    nextAttrTierReached,
    waveCounterReasons,
    recommendedScore,
    affordable,
  };
}

export function filterAndSortHeroes(
  heroes: HeroDef[],
  options: {
    featuredIds: Set<HeroId>;
    pinnedIds: Set<HeroId>;
    attrFilter: HeroAttrFilter;
    attackFilter: 'all' | HeroAttackType;
    tacticalFilter: HeroTacticalFilter;
    sortBy: HeroSortOption;
    search: string;
    insightsByHeroId: Partial<Record<HeroId, HeroDraftInsight>>;
  },
): HeroDef[] {
  const q = options.search.trim().toLowerCase();
  const filtered = heroes.filter((h) => {
    if (options.attrFilter === 'featured' && !options.featuredIds.has(h.id)) {
      return false;
    }
    if (options.attrFilter === 'pinned' && !options.pinnedIds.has(h.id)) {
      return false;
    }
    if (
      options.attrFilter !== 'featured' &&
      options.attrFilter !== 'pinned' &&
      options.attrFilter !== 'all' &&
      h.primaryAttribute !== options.attrFilter
    ) {
      return false;
    }
    if (options.attackFilter !== 'all' && h.attackType !== options.attackFilter) {
      return false;
    }

    const insight = options.insightsByHeroId[h.id];
    if (options.tacticalFilter !== 'all') {
      if (options.tacticalFilter === 'synergy') {
        if (!insight || insight.readySynergies.length === 0) return false;
      } else if (options.tacticalFilter === 'affordable') {
        if (!insight || !insight.affordable) return false;
      } else {
        const tags = insight ? insight.tags : getHeroTacticalTags(h);
        if (!tags.includes(options.tacticalFilter)) return false;
      }
    }

    if (q) {
      const ultName = HERO_ULTIMATES[h.id]?.name.toLowerCase() ?? '';
      return (
        h.name.toLowerCase().includes(q) ||
        h.title.toLowerCase().includes(q) ||
        h.role.toLowerCase().includes(q) ||
        h.abilityHint.toLowerCase().includes(q) ||
        ultName.includes(q) ||
        (h.shortName?.toLowerCase().includes(q) ?? false)
      );
    }

    return true;
  });

  if (options.sortBy === 'default') {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    const insA = options.insightsByHeroId[a.id];
    const insB = options.insightsByHeroId[b.id];
    if (options.sortBy === 'cost') {
      return a.cost - b.cost || (insB?.baseDps ?? 0) - (insA?.baseDps ?? 0);
    }
    if (options.sortBy === 'dps') {
      return (insB?.baseDps ?? 0) - (insA?.baseDps ?? 0) || a.cost - b.cost;
    }
    if (options.sortBy === 'dps_per_gold') {
      return (insB?.dpsPer100Gold ?? 0) - (insA?.dpsPer100Gold ?? 0) || a.cost - b.cost;
    }
    if (options.sortBy === 'range') {
      return b.range - a.range || (insB?.baseDps ?? 0) - (insA?.baseDps ?? 0);
    }
    // 'recommended'
    return (
      (insB?.recommendedScore ?? 0) - (insA?.recommendedScore ?? 0) ||
      (insB?.baseDps ?? 0) - (insA?.baseDps ?? 0)
    );
  });
}

export function countCoveredLaneTiles(
  grid: TileKind[][],
  col: number,
  row: number,
  range: number,
): number {
  const cx = col + 0.5;
  const cy = row + 0.5;
  const rSq = range * range;
  let count = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < (grid[r]?.length ?? 0); c++) {
      const tile = grid[r][c];
      if (tile !== 'lane' && tile !== 'spawn' && tile !== 'ancient') continue;
      const dx = c + 0.5 - cx;
      const dy = r + 0.5 - cy;
      if (dx * dx + dy * dy <= rSq) {
        count++;
      }
    }
  }
  return count;
}

export function getSynergyPadHints(
  grid: TileKind[][],
  towers: Pick<Tower, 'heroId' | 'col' | 'row'>[],
  selectedHeroId: HeroId,
): Map<string, HeroSynergyDef[]> {
  const hints = new Map<string, HeroSynergyDef[]>();
  const relevantSynergies = HERO_SYNERGIES.filter(
    (syn) => syn.heroes[0] === selectedHeroId || syn.heroes[1] === selectedHeroId,
  );
  if (relevantSynergies.length === 0 || towers.length === 0) {
    return hints;
  }

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < (grid[r]?.length ?? 0); c++) {
      if (!isTileBuildable(grid, c, r, towers)) continue;
      const matched: HeroSynergyDef[] = [];
      for (const syn of relevantSynergies) {
        const partnerId = syn.heroes[0] === selectedHeroId ? syn.heroes[1] : syn.heroes[0];
        const hasPartnerNear = towers.some(
          (t) => t.heroId === partnerId && Math.hypot(t.col - c, t.row - r) <= syn.radius,
        );
        if (hasPartnerNear) {
          matched.push(syn);
        }
      }
      if (matched.length > 0) {
        hints.set(`${c},${r}`, matched);
      }
    }
  }

  return hints;
}

export interface HeroShardEffect {
  name: string;
  shortEffect: string;
  bonusDamagePct: number;
  bonusAttackSpeedPct: number;
  bonusRange: number;
  bonusSplashRadius: number;
  bonusSlowPct: number;
  bonusStunDuration: number;
  bonusArmorPierce: number;
  bonusCritChance: number;
  bonusChainTargets: number;
  bonusChainDamage: number;
  grantTrueSight: boolean;
  ultCdrPct: number;
  poisonDps: number;
}

export function getHeroShardEffect(hero: HeroDef): HeroShardEffect {
  if (hero.splashRadius > 0) {
    return {
      name: 'Shatter Wave',
      shortEffect: '+0.35 AoE · +12% DMG · +10% Pierce',
      bonusDamagePct: 0.12,
      bonusAttackSpeedPct: 0,
      bonusRange: 0,
      bonusSplashRadius: 0.35,
      bonusSlowPct: 0,
      bonusStunDuration: 0,
      bonusArmorPierce: 0.1,
      bonusCritChance: 0,
      bonusChainTargets: 0,
      bonusChainDamage: 0,
      grantTrueSight: false,
      ultCdrPct: 0,
      poisonDps: 0,
    };
  }
  if ((hero.chainTargets ?? 0) > 0 || hero.primaryAttribute === 'intelligence') {
    return {
      name: 'Storm Conduit',
      shortEffect: '+1 Arc · +22 Arc DMG · -12% Ult CD',
      bonusDamagePct: 0.08,
      bonusAttackSpeedPct: 0,
      bonusRange: 0.2,
      bonusSplashRadius: 0,
      bonusSlowPct: 0,
      bonusStunDuration: 0,
      bonusArmorPierce: 0,
      bonusCritChance: 0,
      bonusChainTargets: 1,
      bonusChainDamage: 22,
      grantTrueSight: false,
      ultCdrPct: 0.12,
      poisonDps: 0,
    };
  }
  if (hero.stunDuration > 0 || hero.slowPct > 0) {
    return {
      name: 'Cryo Impact',
      shortEffect: '+0.30s Stun · +14% Slow · True Sight',
      bonusDamagePct: 0.08,
      bonusAttackSpeedPct: 0,
      bonusRange: 0.2,
      bonusSplashRadius: 0,
      bonusSlowPct: 0.14,
      bonusStunDuration: 0.3,
      bonusArmorPierce: 0,
      bonusCritChance: 0,
      bonusChainTargets: 0,
      bonusChainDamage: 0,
      grantTrueSight: true,
      ultCdrPct: 0,
      poisonDps: 0,
    };
  }
  if (hero.primaryAttribute === 'agility') {
    return {
      name: 'Venom Edge',
      shortEffect: '+10% Crit · +14 Poison DPS · True Sight',
      bonusDamagePct: 0.08,
      bonusAttackSpeedPct: 0.08,
      bonusRange: 0,
      bonusSplashRadius: 0,
      bonusSlowPct: 0,
      bonusStunDuration: 0,
      bonusArmorPierce: 0,
      bonusCritChance: 0.1,
      bonusChainTargets: 0,
      bonusChainDamage: 0,
      grantTrueSight: true,
      ultCdrPct: 0,
      poisonDps: 14,
    };
  }
  return {
    name: 'Tactical Lens',
    shortEffect: '+0.40 RNG · +14% SPD · +12% Pierce',
    bonusDamagePct: 0,
    bonusAttackSpeedPct: 0.14,
    bonusRange: 0.4,
    bonusSplashRadius: 0,
    bonusSlowPct: 0,
    bonusStunDuration: 0,
    bonusArmorPierce: 0.12,
    bonusCritChance: 0,
    bonusChainTargets: 0,
    bonusChainDamage: 0,
    grantTrueSight: false,
    ultCdrPct: 0,
    poisonDps: 0,
  };
}

export function getTowerScalingStacks(
  tower: Pick<Tower, 'kills' | 'ultCasts'>,
): number {
  const fromKills = Math.floor(Math.max(0, tower.kills) / 8);
  const fromUlts = Math.floor(Math.max(0, tower.ultCasts ?? 0) / 2);
  return Math.min(MAX_SCALING_STACKS, fromKills + fromUlts);
}

export const SUPPORT_AURA_RADIUS = 2.25;
export type SupportAuraKind = 'vanguard' | 'precision' | 'arcane' | 'cosmic';

export interface SupportAuraDef {
  kind: SupportAuraKind;
  name: string;
  shortEffect: string;
  color: string;
  bonusDamagePct: number;
  bonusAttackSpeedPct: number;
  bonusRange: number;
  bonusArmorPierce: number;
  ultCdrPct: number;
}

export const SUPPORT_AURA_BY_ATTR: Record<HeroPrimaryAttribute, SupportAuraDef> = {
  strength: {
    kind: 'vanguard',
    name: 'Vanguard Aura',
    shortEffect: '+12% Pierce · +10% SPD',
    color: '#fb7185',
    bonusDamagePct: 0,
    bonusAttackSpeedPct: 0.1,
    bonusRange: 0,
    bonusArmorPierce: 0.12,
    ultCdrPct: 0,
  },
  agility: {
    kind: 'precision',
    name: 'Precision Aura',
    shortEffect: '+15% DMG · +0.20 RNG',
    color: '#34d399',
    bonusDamagePct: 0.15,
    bonusAttackSpeedPct: 0,
    bonusRange: 0.2,
    bonusArmorPierce: 0,
    ultCdrPct: 0,
  },
  intelligence: {
    kind: 'arcane',
    name: 'Arcane Aura',
    shortEffect: '-14% Ult CD · +8% SPD',
    color: '#38bdf8',
    bonusDamagePct: 0,
    bonusAttackSpeedPct: 0.08,
    bonusRange: 0,
    bonusArmorPierce: 0,
    ultCdrPct: 0.14,
  },
  universal: {
    kind: 'cosmic',
    name: 'Cosmic Aura',
    shortEffect: '+10% DMG · +8% SPD · +0.15 RNG',
    color: '#fbbf24',
    bonusDamagePct: 0.1,
    bonusAttackSpeedPct: 0.08,
    bonusRange: 0.15,
    bonusArmorPierce: 0,
    ultCdrPct: 0,
  },
};

export interface TowerSupportAuraSummary {
  auraKinds: SupportAuraKind[];
  auraNames: string[];
  bonusDamagePct: number;
  bonusAttackSpeedPct: number;
  bonusRange: number;
  bonusArmorPierce: number;
  ultCdrPct: number;
}

export function getProvidedSupportAura(hero: HeroDef): SupportAuraDef {
  return SUPPORT_AURA_BY_ATTR[hero.primaryAttribute];
}

export function computeSupportAuras(
  towers: Array<Pick<Tower, 'id' | 'heroId' | 'col' | 'row'>>,
): Map<number, TowerSupportAuraSummary> {
  const result = new Map<number, TowerSupportAuraSummary>();
  if (towers.length < 2) return result;
  const rSq = SUPPORT_AURA_RADIUS * SUPPORT_AURA_RADIUS;

  for (let i = 0; i < towers.length; i++) {
    const receiver = towers[i];
    const activeKinds: SupportAuraKind[] = [];
    const activeNames: string[] = [];
    let bonusDamagePct = 0;
    let bonusAttackSpeedPct = 0;
    let bonusRange = 0;
    let bonusArmorPierce = 0;
    let ultCdrPct = 0;

    for (let j = 0; j < towers.length; j++) {
      if (i === j) continue;
      const source = towers[j];
      const dx = source.col - receiver.col;
      const dy = source.row - receiver.row;
      if (dx * dx + dy * dy > rSq) continue;
      const hero = HERO_BY_ID[source.heroId];
      if (!hero) continue;
      const aura = SUPPORT_AURA_BY_ATTR[hero.primaryAttribute];
      if (activeKinds.includes(aura.kind)) continue;
      activeKinds.push(aura.kind);
      activeNames.push(aura.name);
      bonusDamagePct += aura.bonusDamagePct;
      bonusAttackSpeedPct += aura.bonusAttackSpeedPct;
      bonusRange += aura.bonusRange;
      bonusArmorPierce += aura.bonusArmorPierce;
      ultCdrPct = Math.min(0.35, ultCdrPct + aura.ultCdrPct);
    }

    if (activeKinds.length > 0) {
      result.set(receiver.id, {
        auraKinds: activeKinds,
        auraNames: activeNames,
        bonusDamagePct: Number(bonusDamagePct.toFixed(2)),
        bonusAttackSpeedPct: Number(bonusAttackSpeedPct.toFixed(2)),
        bonusRange: Number(bonusRange.toFixed(2)),
        bonusArmorPierce: Number(bonusArmorPierce.toFixed(2)),
        ultCdrPct: Number(ultCdrPct.toFixed(2)),
      });
    }
  }

  return result;
}

export interface SuggestedItemPick {
  itemId: ItemId;
  reason: string;
  completesMythic?: MythicItemId;
}

export function getSuggestedNextItem(
  hero: HeroDef,
  equipped: ItemId[],
): SuggestedItemPick | null {
  if (equipped.length >= 2) return null;
  if (equipped.length === 1) {
    const held = equipped[0];
    const matching = ITEM_RECIPES.find(
      (r) => r.ingredients[0] === held || r.ingredients[1] === held,
    );
    if (matching) {
      const partner = matching.ingredients[0] === held ? matching.ingredients[1] : matching.ingredients[0];
      return {
        itemId: partner,
        reason: `Forges ${ITEM_BY_ID[matching.resultId].name}`,
        completesMythic: matching.resultId,
      };
    }
  }
  if ((hero.chainTargets ?? 0) > 0 || hero.attackRate >= 1.4) {
    return { itemId: 'maelstrom', reason: 'Rapid Chain Lightning' };
  }
  if ((hero.critChance ?? 0) > 0 || hero.primaryAttribute === 'agility') {
    return { itemId: 'crystalys', reason: 'Crit Burst Scaling' };
  }
  if (hero.splashRadius >= 1.1 || hero.armorPierce < 0.2) {
    return { itemId: 'desolator', reason: 'Armor Shred Spike' };
  }
  if (hero.primaryAttribute === 'intelligence') {
    return { itemId: 'octarine_core', reason: '-22% Ult Cooldown' };
  }
  return { itemId: 'monkey_king_bar', reason: 'Pierce + True Strike' };
}

export interface BatchUpgradeTarget {
  towerId: number;
  heroId: HeroId;
  nextLevel: 2 | 3;
  cost: number;
  baseCost: number;
  xpDiscount: number;
}

export function findBestBatchUpgradeTarget(
  towers: Array<Pick<Tower, 'id' | 'heroId' | 'level' | 'xp'>>,
  gold: number,
): BatchUpgradeTarget | null {
  let best: BatchUpgradeTarget | null = null;
  for (const t of towers) {
    if (t.level >= 3) continue;
    const hero = HERO_BY_ID[t.heroId];
    if (!hero) continue;
    const baseCost = getUpgradeCost(hero, t.level);
    const cost = getProRatedUpgradeCost(hero, t.level, t.xp);
    if (baseCost === null || cost === null || cost > gold) continue;
    const candidate: BatchUpgradeTarget = {
      towerId: t.id,
      heroId: t.heroId,
      nextLevel: (t.level + 1) as 2 | 3,
      cost,
      baseCost,
      xpDiscount: Math.max(0, baseCost - cost),
    };
    if (
      !best ||
      candidate.nextLevel < best.nextLevel ||
      (candidate.nextLevel === best.nextLevel && candidate.cost < best.cost)
    ) {
      best = candidate;
    }
  }
  return best;
}

