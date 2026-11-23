import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AGHANIM_SCEPTER_COST,
  AGHANIM_SHARD_COST,
  BARRICADE_COST,
  CARAVAN_COST,
  CARAVAN_INCOME_PER_STACK,
  CHALLENGE_MUTATORS,
  CREEP_ARCHETYPE_ORDER,
  CREEP_BASE_STATS,
  GAME_MODE_LIST,
  getNextStageId,
  HERO_BY_ID,
  HERO_LIST,
  HERO_RELOCATE_COST,
  HERO_SYNERGIES,
  HERO_TALENT_TREES,
  HERO_ULTIMATES,
  INITIAL_MASTERY_SHARDS,
  INTER_WAVE_COUNTDOWN_SECONDS,
  ITEM_RECIPES,
  MAP_GRID,
  MASTERY_NODE_LIST,
  MAX_CARAVAN_STACKS,
  MOON_SHARD_COST,
  PARAGON_COST,
  PERK_LIST,
  resolveStageId,
  STAGE_BY_ID,
  STAGE_LIST,
  STAGES_BY_TIER,
  TACTICAL_BLINK_RADIUS,
  TALENT_RESPEC_COST,
  TREE_CHOP_COST,
  VANGUARD_COST,
} from './data';
import {
  ACHIEVEMENT_BY_ID,
  createInitialCareerProgress,
  evaluateAchievements,
  formatAchievementProgress,
} from './achievements';
import { buildLevelUpNotes, buildVictoryFanfareNotes, gameAudio } from './audio';
import { GameEngine, TACTICAL_PING_DURATION_SECONDS } from './engine';
import { paintDireCreep } from './creepSprites';
import { EXTRA_HERO_VISUALS } from './allHeroesData';
import { paintHeroPortraitBust } from './heroPortraits';
import { paintDotaHero } from './heroSprites';
import { getHeroPortraitTraits } from './heroVisualTraits';
import { resolveMusicTrack } from './music';
import {
  applyHeroXpGain,
  calculateDamageAfterArmor,
  calculateHeroDps,
  calculateInterestGold,
  calculateTowerStats,
  canAfford,
  canAscendToParagon,
  canPlaceMazeBlocker,
  checkOutcome,
  computeAttributeResonanceCounts,
  computeBoardViewport,
  computeEarnedStars,
  computeHeroForeswingFraction,
  computeHeroSynergies,
  computeHeroTurnRate,
  computeMasteryBonuses,
  computeMazeLanes,
  computeMutatorShardBonus,
  computeSupportAuras,
  countCoveredLaneTiles,
  createCreepInstance,
  createInitialGoldByWave,
  createWavePlan,
  evaluateHeroDraftContext,
  filterAndSortHeroes,
  findBestBatchUpgradeTarget,
  getAvailableItemRecipes,
  getEffectiveStageLanes,
  getHeroShardEffect,
  getHeroTacticalTags,
  getItemSellValue,
  getNextWavePreview,
  getParagonSacrificeIds,
  getProRatedUpgradeCost,
  getSellValue,
  getSuggestedNextItem,
  getSynergyPadHints,
  getTowerScalingStacks,
  getUpgradeCost,
  getXpForNextLevel,
  isNightWave,
  isTileBuildable,
  MAX_SCALING_STACKS,
  normalizeAngle,
  recordWaveGold,
  scaleCreepBounty,
  scaleWaveClearBonus,
  selectTowerTarget,
  stepTowerLocomotion,
  SUPPORT_AURA_RADIUS,
  turnAngleTowards,
  validateStageDefinition,
  type HeroDraftInsight,
} from './rules';
import { buildCustomStageDef, CUSTOM_STAGE_LIST, deleteCustomStage, registerCustomStage } from './stages';

test('isTileBuildable respects pad tiles and occupied towers', () => {
  assert.equal(isTileBuildable(MAP_GRID, 2, 0, []), true); // pad
  assert.equal(isTileBuildable(MAP_GRID, 0, 2, []), false); // spawn
  assert.equal(isTileBuildable(MAP_GRID, 1, 2, []), false); // lane
  assert.equal(isTileBuildable(MAP_GRID, 0, 0, []), false); // forest
  assert.equal(isTileBuildable(MAP_GRID, 13, 4, []), false); // ancient
  assert.equal(isTileBuildable(MAP_GRID, 2, 0, [{ col: 2, row: 0 }]), false); // occupied
});

test('tower stats scale cleanly with level, items, and glyph buff', () => {
  const sven = HERO_BY_ID.storm_knight;
  const base = calculateTowerStats(sven, 1, [], false);
  const upgraded = calculateTowerStats(sven, 3, ['crystalys', 'desolator'], true);

  assert.ok(upgraded.damage > base.damage * 2);
  assert.equal(upgraded.critChance, 0.25);
  assert.equal(upgraded.critMultiplier, 2.2);
  assert.equal(upgraded.armorShred, 5);
  assert.ok(upgraded.attackRate > base.attackRate * 1.5);
});

test('armor mitigation reduces damage on high armor and amplifies on negative shredded armor', () => {
  const highArmorDmg = calculateDamageAfterArmor(100, 10, 0, 0);
  const shreddedDmg = calculateDamageAfterArmor(100, 2, 5, 0);
  assert.ok(highArmorDmg < 70);
  assert.ok(shreddedDmg > 100);
});

test('upgrade cost and sell value reflect 70% refund of total invested gold', () => {
  const lina = HERO_BY_ID.flame_weaver;
  const lv1To2 = getUpgradeCost(lina, 1);
  assert.equal(lv1To2, Math.round(125 * 0.85));
  assert.equal(getUpgradeCost(lina, 3), null);

  const sellVal = getSellValue(lina, 2, ['crystalys']);
  const expectedInvested = 125 + Math.round(125 * 0.85) + 135;
  assert.equal(sellVal, Math.round(expectedInvested * 0.7));
  assert.equal(canAfford(100, 125), false);
  assert.equal(canAfford(125, 125), true);
});

test('wave planner generates boss waves at wave 5, wave 10, and endless wave 20', () => {
  const wave1 = createWavePlan(1);
  assert.equal(wave1[0].type, 'melee');

  const wave5 = createWavePlan(5);
  assert.ok(wave5.some((entry) => entry.type === 'roshan'));

  const wave10 = createWavePlan(10);
  assert.ok(wave10.some((entry) => entry.type === 'roshan' && entry.count === 2));

  const wave20 = createWavePlan(20);
  assert.ok(wave20.some((entry) => entry.type === 'roshan' && entry.count === 4));

  const roshan = createCreepInstance(1, 'roshan', 1, 0.5, 2.5);
  assert.equal(roshan.name, 'Roshan');
  assert.equal(roshan.angle, 0);
  assert.ok(roshan.hp >= 1400);
});

test('checkOutcome detects defeat, victory, and endless continuation accurately', () => {
  assert.equal(
    checkOutcome({
      ancientHp: 0,
      wave: 4,
      waveActive: true,
      livingCreepsCount: 3,
      pendingSpawnsCount: 2,
    }),
    'gameover',
  );

  assert.equal(
    checkOutcome({
      ancientHp: 12,
      wave: 10,
      waveActive: false,
      livingCreepsCount: 0,
      pendingSpawnsCount: 0,
    }),
    'victory',
  );

  assert.equal(
    checkOutcome({
      ancientHp: 12,
      wave: 10,
      endlessMode: true,
      waveActive: false,
      livingCreepsCount: 0,
      pendingSpawnsCount: 0,
    }),
    'playing',
  );

  assert.equal(
    checkOutcome({
      ancientHp: 12,
      wave: 10,
      waveActive: false,
      livingCreepsCount: 1,
      pendingSpawnsCount: 0,
    }),
    'playing',
  );
});

test('computeBoardViewport keeps entire 14x9 map clear of HUD across desktop, tablet, and mobile', () => {
  const viewports = [
    { w: 1440, h: 900 },
    { w: 1280, h: 720 },
    { w: 800, h: 600 },
    { w: 390, h: 844 },
    { w: 844, h: 390 },
  ];

  for (const { w, h } of viewports) {
    const vp = computeBoardViewport(w, h, false);
    assert.ok(vp.offsetX >= 0, `${w}x${h} offsetX >= 0`);
    assert.ok(vp.offsetX + vp.boardWidth <= w, `${w}x${h} right edge within viewport`);
    assert.ok(vp.offsetY >= vp.topPad, `${w}x${h} top clear of HUD`);
    assert.ok(vp.offsetY + vp.boardHeight <= h - vp.bottomPad, `${w}x${h} bottom clear of HUD`);
  }

  const desktopDefault = computeBoardViewport(1440, 900, false);
  const desktopCollapsed = computeBoardViewport(1440, 900, true);
  assert.ok(desktopCollapsed.tileSize >= desktopDefault.tileSize);
});

test('gold income tracking records per-wave creep bounties and extends into endless waves', () => {
  const history = createInitialGoldByWave(10);
  assert.equal(history.length, 10);
  assert.equal(history[0].totalGold, 0);

  recordWaveGold(history, 1, 'bounty', 14);
  recordWaveGold(history, 1, 'bounty', 14);
  recordWaveGold(history, 1, 'bonus', 38);
  recordWaveGold(history, 2, 'bounty', 32);
  recordWaveGold(history, 12, 'bonus', 126);

  assert.equal(history[0].bountyGold, 28);
  assert.equal(history[0].bonusGold, 38);
  assert.equal(history[0].totalGold, 66);
  assert.equal(history[1].totalGold, 32);
  assert.equal(history.length, 12);
  assert.equal(history[11].bonusGold, 126);

  // Out-of-range wave 0 or negative amounts are ignored
  recordWaveGold(history, 0, 'bounty', 50);
  assert.equal(history.reduce((s, e) => s + e.totalGold, 0), 224);
});

test('achievement evaluation unlocks First Blood, Kills Over 1000, Wave 20 Reached, and avoids duplicate unlocks', () => {
  const progress = createInitialCareerProgress();
  const unlocked: Record<string, number> = {};

  assert.deepEqual(evaluateAchievements(progress, unlocked), []);

  // First kill unlocks first_blood
  progress.lifetimeKills = 1;
  const step1 = evaluateAchievements(progress, unlocked);
  assert.deepEqual(step1, ['first_blood']);
  unlocked.first_blood = 1000;

  // Already unlocked achievements are not returned again
  assert.deepEqual(evaluateAchievements(progress, unlocked), []);

  // Progressing past 1000 kills and Wave 20 unlocks both tiers cleanly
  progress.lifetimeKills = 1005;
  progress.highestWave = 20;
  progress.totalVictories = 1;
  progress.maxTowersAtOnce = 4;
  progress.hasAscendedHero = true;
  progress.lifetimeGoldEarned = 1400;

  const step2 = evaluateAchievements(progress, unlocked);
  assert.ok(step2.includes('centurion_slayer'));
  assert.ok(step2.includes('kills_over_1000'));
  assert.ok(step2.includes('wave_5_reached'));
  assert.ok(step2.includes('wave_10_victory'));
  assert.ok(step2.includes('wave_20_reached'));
  assert.ok(step2.includes('full_squad'));
  assert.ok(step2.includes('master_smith'));
  assert.ok(step2.includes('golden_vault'));

  const killsFmt = formatAchievementProgress(ACHIEVEMENT_BY_ID.kills_over_1000, progress, 2000);
  assert.equal(killsFmt.current, 1000);
  assert.equal(killsFmt.target, 1000);
  assert.equal(killsFmt.pct, 100);
  assert.equal(killsFmt.unlocked, true);

  const partial = createInitialCareerProgress();
  partial.highestWave = 5;
  const wave20Fmt = formatAchievementProgress(ACHIEVEMENT_BY_ID.wave_20_reached, partial);
  assert.equal(wave20Fmt.current, 5);
  assert.equal(wave20Fmt.target, 20);
  assert.equal(wave20Fmt.pct, 25);
  assert.equal(wave20Fmt.unlocked, false);
});

test('resolveMusicTrack adapts across waves and honors manual track selections', () => {
  assert.equal(resolveMusicTrack('auto', 0, false), 'radiant_vigil');
  assert.equal(resolveMusicTrack('auto', 3, true), 'radiant_vigil');
  assert.equal(resolveMusicTrack('auto', 4, true), 'dire_approach');
  assert.equal(resolveMusicTrack('auto', 5, true), 'roshan_sanctum');
  assert.equal(resolveMusicTrack('auto', 10, true), 'roshan_sanctum');
  assert.equal(resolveMusicTrack('dire_approach', 1, false), 'dire_approach');
  assert.equal(resolveMusicTrack('radiant_vigil', 5, true), 'radiant_vigil');
});

test('GameEngine audioSettings supports toggling background music, volume clamping, and track selection', () => {
  const engine = new GameEngine();
  assert.equal(engine.audioSettings.musicEnabled, true);
  assert.equal(engine.audioSettings.musicTrack, 'auto');

  const toggledOff = engine.toggleMusic();
  assert.equal(toggledOff, false);
  assert.equal(engine.getHudSnapshot().audioSettings.musicEnabled, false);

  engine.updateAudioSettings({
    musicEnabled: true,
    musicVolume: 1.5,
    musicTrack: 'roshan_sanctum',
    sfxEnabled: false,
  });
  const snap = engine.getHudSnapshot();
  assert.equal(snap.audioSettings.musicEnabled, true);
  assert.equal(snap.audioSettings.musicVolume, 1);
  assert.equal(snap.audioSettings.musicTrack, 'roshan_sanctum');
  assert.equal(snap.audioSettings.sfxEnabled, false);
});

test('difficulty presets scale creep HP, creep bounties, and wave clear gold rewards', () => {
  const easyGhoul = createCreepInstance(1, 'melee', 1, 0.5, 2.5, 'easy');
  const normalGhoul = createCreepInstance(2, 'melee', 1, 0.5, 2.5, 'normal');
  const hardGhoul = createCreepInstance(3, 'melee', 1, 0.5, 2.5, 'hard');

  assert.ok(easyGhoul.maxHp < normalGhoul.maxHp);
  assert.ok(hardGhoul.maxHp > normalGhoul.maxHp);
  assert.ok(easyGhoul.bounty > normalGhoul.bounty);
  assert.ok(hardGhoul.bounty < normalGhoul.bounty);

  assert.ok(scaleCreepBounty(100, 'easy') === 125);
  assert.ok(scaleCreepBounty(100, 'normal') === 100);
  assert.ok(scaleCreepBounty(100, 'hard') === 85);

  assert.ok(scaleWaveClearBonus(1, 'easy') > scaleWaveClearBonus(1, 'normal'));
  assert.ok(scaleWaveClearBonus(1, 'hard') < scaleWaveClearBonus(1, 'normal'));

  const engine = new GameEngine();
  assert.equal(engine.getHudSnapshot().difficulty, 'normal');
  engine.setDifficulty('hard');
  assert.equal(engine.getHudSnapshot().difficulty, 'hard');
  engine.resetMatch(true);
  engine.startNextWave();
  // Step enough time for first creep to spawn (> 0.15s)
  for (let i = 0; i < 6; i++) {
    engine.step(0.05);
  }
  assert.ok(engine.creeps.length >= 1);
  assert.equal(engine.creeps[0].maxHp, hardGhoul.maxHp);
  assert.equal(engine.creeps[0].bounty, hardGhoul.bounty);
});

test('getNextWavePreview identifies primary upcoming enemy threat and respects wave bounds', () => {
  const w1 = getNextWavePreview(0, 10, false);
  assert.equal(w1?.wave, 1);
  assert.equal(w1?.featuredType, 'melee');
  assert.equal(w1?.shortName, 'Ghoul');

  const w2 = getNextWavePreview(1, 10, false);
  assert.equal(w2?.featuredType, 'wolf');
  assert.equal(w2?.shortName, 'Stalker');

  const w3 = getNextWavePreview(2, 10, false);
  assert.equal(w3?.featuredType, 'acolyte');

  const w4 = getNextWavePreview(3, 10, false);
  assert.equal(w4?.featuredType, 'siege');

  const w5 = getNextWavePreview(4, 10, false);
  assert.equal(w5?.featuredType, 'roshan');
  assert.equal(w5?.shortName, 'Roshan');

  assert.equal(getNextWavePreview(10, 10, false), null);

  const w15Endless = getNextWavePreview(14, 20, true);
  assert.equal(w15Endless?.wave, 15);
  assert.equal(w15Endless?.featuredType, 'roshan');
});

test('floating damage text overlays reflect tower hits, armor effectiveness, and settings toggle', () => {
  const engine = new GameEngine();
  engine.resetMatch(true);
  assert.equal(engine.getHudSnapshot().showDamageNumbers, true);

  // Deploy Frost Ranger on pad (1,2 is lane -> 2,1 is pad)
  const placed = engine.tryDeployHero('frost_ranger', 2, 1);
  assert.equal(placed, true);

  // Spawn an armored Siege Catapult within range of (2,1) -> lane tile (2,2)
  const catapult = createCreepInstance(900, 'siege', 1, 2.5, 2.5, 'normal');
  engine.creeps.push(catapult);

  // Advance simulation until Frost Ranger fires and projectile impacts
  for (let i = 0; i < 20; i++) {
    engine.step(0.05);
  }

  const hitOverlays = engine.floatingTexts.filter(
    (ft) => ft.kind !== 'gold' && ft.kind !== 'status',
  );
  assert.ok(hitOverlays.length >= 1, 'Expected floating damage overlay after tower hit');
  assert.equal(hitOverlays[0].kind, 'resisted');
  assert.equal(hitOverlays[0].subText, 'ARMOR');
  assert.ok(hitOverlays[0].text.includes('↓'));

  // Equip Desolator (-5 armor shred) and test amplified/shredded hit on a low-armor wolf
  engine.gold = 500;
  engine.selectTower(engine.towers[0].id);
  assert.equal(engine.equipItemOnSelectedTower('desolator'), true);
  engine.creeps = [];
  engine.projectiles = [];
  engine.floatingTexts = [];
  engine.towers[0].cooldown = 0;

  const wolf = createCreepInstance(901, 'wolf', 1, 2.5, 2.5, 'normal');
  engine.creeps.push(wolf);
  for (let i = 0; i < 12; i++) {
    engine.step(0.05);
  }

  const shredOverlay = engine.floatingTexts.find((ft) => ft.kind === 'amplified');
  assert.ok(shredOverlay, 'Expected amplified/shred floating damage overlay with Desolator');
  assert.equal(shredOverlay.subText, 'SHRED');
  assert.ok(shredOverlay.text.includes('↑'));

  // Toggling floating damage numbers off suppresses damage popups while still dealing damage
  engine.setShowDamageNumbers(false);
  assert.equal(engine.getHudSnapshot().showDamageNumbers, false);
  engine.floatingTexts = [];
  engine.projectiles = [];
  engine.towers[0].cooldown = 0;
  const hpBefore = wolf.hp;
  for (let i = 0; i < 12; i++) {
    engine.step(0.05);
  }
  assert.ok(wolf.hp < hpBefore, 'Tower still deals damage when damage numbers are toggled off');
  assert.equal(
    engine.floatingTexts.filter((ft) => ft.kind !== 'gold' && ft.kind !== 'status').length,
    0,
  );
});

test('between-wave countdown timer starts after wave clear, ticks down, and auto-spawns next wave', () => {
  const engine = new GameEngine();
  engine.resetMatch(true);
  assert.equal(engine.getHudSnapshot().nextWaveTimer, 0);

  // Start Wave 1 and simulate clearing all creeps
  assert.equal(engine.startNextWave(), true);
  assert.equal(engine.wave, 1);
  assert.equal(engine.waveActive, true);
  assert.equal(engine.getHudSnapshot().nextWaveTimer, 0);

  // Clear pending spawns & creeps so wave 1 completes on next step
  (engine as unknown as { pendingSpawns: unknown[] }).pendingSpawns = [];
  engine.creeps = [];
  engine.step(0.05);

  const afterClear = engine.getHudSnapshot();
  assert.equal(afterClear.waveActive, false);
  assert.equal(afterClear.nextWaveDuration, INTER_WAVE_COUNTDOWN_SECONDS);
  assert.equal(afterClear.nextWaveTimer, INTER_WAVE_COUNTDOWN_SECONDS);

  // Step forward 5 seconds (100 * 0.05s)
  for (let i = 0; i < 100; i++) {
    engine.step(0.05);
  }
  const midCountdown = engine.getHudSnapshot();
  assert.equal(midCountdown.wave, 1);
  assert.equal(midCountdown.waveActive, false);
  assert.ok(midCountdown.nextWaveTimer > 6.5 && midCountdown.nextWaveTimer < 7.5);

  // Sending early clears the timer immediately and begins Wave 2
  assert.equal(engine.startNextWave(), true);
  assert.equal(engine.wave, 2);
  assert.equal(engine.waveActive, true);
  assert.equal(engine.getHudSnapshot().nextWaveTimer, 0);

  // Clear Wave 2 and let the full countdown expire naturally to auto-spawn Wave 3
  (engine as unknown as { pendingSpawns: unknown[] }).pendingSpawns = [];
  engine.creeps = [];
  engine.step(0.05);
  assert.equal(engine.getHudSnapshot().nextWaveTimer, INTER_WAVE_COUNTDOWN_SECONDS);

  const stepsNeeded = Math.ceil(INTER_WAVE_COUNTDOWN_SECONDS / 0.05) + 2;
  for (let i = 0; i < stepsNeeded; i++) {
    engine.step(0.05);
  }

  const autoSpawned = engine.getHudSnapshot();
  assert.equal(autoSpawned.wave, 3);
  assert.equal(autoSpawned.waveActive, true);
  assert.equal(autoSpawned.nextWaveTimer, 0);
});

test('roster features all 127 canonical Dota 2 heroes with 10 flagship hotkeys and innate hero abilities', () => {
  assert.equal(HERO_LIST.length, 127);

  const uniqueIds = new Set(HERO_LIST.map((h) => h.id));
  const uniqueNames = new Set(HERO_LIST.map((h) => h.name));
  assert.equal(uniqueIds.size, 127, 'All 127 hero IDs must be unique');
  assert.equal(uniqueNames.size, 127, 'All 127 hero names must be unique');

  const expectedFlagshipNames = [
    'Sven',
    'Lina',
    'Drow Ranger',
    'Earthshaker',
    'Juggernaut',
    'Crystal Maiden',
    'Sniper',
    'Zeus',
    'Phantom Assassin',
    'Invoker',
  ];
  assert.deepEqual(
    HERO_LIST.slice(0, 10).map((h) => h.name),
    expectedFlagshipNames,
  );
  assert.deepEqual(
    HERO_LIST.slice(0, 10).map((h) => h.hotkey),
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  );

  for (const hero of HERO_LIST.slice(0, 10)) {
    assert.ok(hero.portraitSrc.startsWith('/src/assets/images/hero_'));
    assert.ok(hero.portraitSrc.endsWith('_official.png'));
    const diskPath = path.resolve(process.cwd(), hero.portraitSrc.slice(1));
    assert.ok(fs.existsSync(diskPath), `Missing official portrait asset: ${diskPath}`);
    assert.ok(fs.statSync(diskPath).size > 1024, `Official portrait asset is too small: ${diskPath}`);
  }

  for (const hero of HERO_LIST) {
    assert.ok(hero.portraitSrc.length > 0, `${hero.name} must define portraitSrc`);
    const diskPath = hero.portraitSrc.startsWith('/assets/')
      ? path.resolve(process.cwd(), 'public', hero.portraitSrc.slice(1))
      : path.resolve(process.cwd(), hero.portraitSrc.slice(1));
    assert.ok(fs.existsSync(diskPath), `Missing hero portrait asset for ${hero.name}: ${diskPath}`);
    assert.ok(fs.statSync(diskPath).size > 1024, `Hero portrait asset too small for ${hero.name}: ${diskPath}`);
    assert.ok(
      ['strength', 'agility', 'intelligence', 'universal'].includes(hero.primaryAttribute),
      `${hero.name} must have valid primaryAttribute`,
    );
    assert.ok(hero.damage > 0 && hero.range > 0 && hero.attackRate > 0, `${hero.name} combat stats`);
    assert.ok(hero.dotaAttackRange > 0, `${hero.name} dotaAttackRange`);
    assert.ok(HERO_TALENT_TREES[hero.id], `${hero.name} talent tree`);
    assert.ok(HERO_ULTIMATES[hero.id], `${hero.name} ultimate`);
  }

  // Innate crits (Juggernaut & Phantom Assassin) and innate chain lightning (Zeus)
  const paBase = calculateTowerStats(HERO_BY_ID.phantom_assassin, 1, [], false);
  assert.equal(paBase.critChance, 0.18);
  assert.equal(paBase.critMultiplier, 3.2);

  const juggBase = calculateTowerStats(HERO_BY_ID.juggernaut, 1, [], false);
  assert.equal(juggBase.critChance, 0.28);
  assert.equal(juggBase.critMultiplier, 1.9);

  const zeusBase = calculateTowerStats(HERO_BY_ID.zeus, 1, [], false);
  assert.equal(zeusBase.chainTargets, 3);
  assert.equal(zeusBase.chainDamage, 28);

  const zeusWithMaelstrom = calculateTowerStats(HERO_BY_ID.zeus, 1, ['maelstrom'], false);
  assert.equal(zeusWithMaelstrom.chainTargets, 6);
  assert.equal(zeusWithMaelstrom.chainDamage, 32);

  // Zeus chains Arc Lightning across nearby creeps even without Maelstrom equipped
  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.gold = 500;
  assert.equal(engine.tryDeployHero('zeus', 2, 1), true);
  const c1 = createCreepInstance(1, 'melee', 1, 2.5, 2.5, 'normal');
  const c2 = createCreepInstance(2, 'melee', 1, 3.0, 2.5, 'normal');
  const c3 = createCreepInstance(3, 'melee', 1, 3.4, 2.5, 'normal');
  engine.creeps.push(c1, c2, c3);

  for (let i = 0; i < 16; i++) {
    engine.step(0.05);
  }
  assert.ok(c1.hp < c1.maxHp);
  assert.ok(c2.hp < c2.maxHp || c3.hp < c3.maxHp, 'Zeus Arc Lightning should chain to nearby creeps');
});

test('selectTowerTarget respects first, last, strong, and close priorities and calculateHeroDps accounts for crits', () => {
  const towerX = 2.5;
  const towerY = 1.5;
  const range = 3.5;

  const front = createCreepInstance(1, 'melee', 1, 3.4, 2.5, 'normal');
  front.waypointIdx = 3; // furthest along lane

  const back = createCreepInstance(2, 'wolf', 1, 1.2, 2.5, 'normal');
  back.waypointIdx = 1; // closest to spawn

  const strong = createCreepInstance(3, 'siege', 2, 2.6, 2.5, 'normal');
  strong.waypointIdx = 2; // highest HP & armor, also closest to (2.5, 1.5)

  const creeps = [back, strong, front];

  assert.equal(selectTowerTarget(towerX, towerY, range, 'first', creeps)?.id, front.id);
  assert.equal(selectTowerTarget(towerX, towerY, range, 'last', creeps)?.id, back.id);
  assert.equal(selectTowerTarget(towerX, towerY, range, 'strong', creeps)?.id, strong.id);
  assert.equal(selectTowerTarget(towerX, towerY, range, 'close', creeps)?.id, strong.id);

  // DPS calculation accounts for innate crits
  const paStats = calculateTowerStats(HERO_BY_ID.phantom_assassin, 1, [], false);
  const paDps = calculateHeroDps(paStats);
  assert.ok(paDps > Math.round(paStats.damage * paStats.attackRate));

  // Engine priority cycling, bossCreep snapshot, and early-wave call gold bonus
  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.tryDeployHero('storm_knight', 2, 1);
  engine.selectTower(engine.towers[0].id);
  assert.equal(engine.towers[0].targetPriority, 'first');
  assert.equal(engine.cycleSelectedTowerPriority(), 'last');
  assert.equal(engine.cycleSelectedTowerPriority(), 'strong');
  assert.equal(engine.setSelectedTowerPriority('close'), true);
  assert.equal(engine.getHudSnapshot().selectedTower?.targetPriority, 'close');

  const roshan = createCreepInstance(77, 'roshan', 1, 3.0, 2.5, 'normal');
  engine.creeps.push(roshan);
  const bossSnap = engine.getHudSnapshot().bossCreep;
  assert.ok(bossSnap);
  assert.equal(bossSnap.name, 'Roshan');
  assert.equal(bossSnap.hp, roshan.hp);

  // Calling next wave early during countdown grants bonus gold
  engine.waveActive = false;
  engine.wave = 1;
  engine.nextWaveTimer = 10;
  const goldBefore = engine.gold;
  assert.equal(engine.startNextWave(), true);
  assert.ok(engine.gold > goldBefore);
});

test('heroes earn combat XP from creep kills, auto-level up with carry-over, and trigger level-up celebration', () => {
  assert.equal(getXpForNextLevel(1), 140);
  assert.equal(getXpForNextLevel(2), 320);
  assert.equal(getXpForNextLevel(3), 0);

  const partial = applyHeroXpGain(1, 50, 60);
  assert.deepEqual(partial, { level: 1, xp: 110, leveledUp: false });

  const levelTwoCarry = applyHeroXpGain(1, 110, 50);
  assert.deepEqual(levelTwoCarry, { level: 2, xp: 20, leveledUp: true });

  const levelThreeCap = applyHeroXpGain(2, 300, 100);
  assert.deepEqual(levelThreeCap, { level: 3, xp: 0, leveledUp: true });

  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.gold = 500;
  assert.equal(engine.tryDeployHero('storm_knight', 2, 1), true);
  const sven = engine.towers[0];
  engine.selectTower(sven.id);
  assert.equal(sven.level, 1);
  assert.equal(sven.xp, 0);

  // Feed low-HP creeps to Sven until he accumulates >= 140 XP (18 XP per melee ghoul -> 8 kills)
  for (let k = 0; k < 8; k++) {
    const creep = createCreepInstance(1000 + k, 'melee', 1, 2.5, 2.5, 'normal');
    creep.hp = 10;
    engine.creeps.push(creep);
    sven.cooldown = 0;
    for (let stepIdx = 0; stepIdx < 6; stepIdx++) {
      engine.step(0.05);
    }
  }

  const snap = engine.getHudSnapshot();
  assert.equal(sven.level, 2);
  assert.equal(sven.xp, 4); // 8 * 18 = 144 -> 140 threshold -> 4 carry-over XP
  assert.ok(sven.levelUpTimer > 0, 'Expected levelUpTimer sparkle window after auto level-up');
  assert.ok(snap.recentLevelUp, 'Expected recentLevelUp banner in HUD snapshot');
  assert.equal(snap.recentLevelUp?.towerId, sven.id);
  assert.equal(snap.recentLevelUp?.heroName, 'Sven');
  assert.equal(snap.recentLevelUp?.newLevel, 2);

  // Manual gold upgrade to Lv3 resets XP cleanly to 0 and refreshes celebration
  assert.equal(engine.upgradeSelectedTower(), true);
  assert.equal(sven.level, 3);
  assert.equal(sven.xp, 0);
  assert.equal(engine.getHudSnapshot().recentLevelUp?.newLevel, 3);
});

test('tactical ping system creates contextual strategy markers that remain visible for 3 seconds and expire', () => {
  assert.equal(TACTICAL_PING_DURATION_SECONDS, 3);

  const engine = new GameEngine();
  engine.resetMatch(true);

  // Buildable pad tile (2, 0) -> BUILD HERE
  const buildPing = engine.placeTacticalPing(2.5, 0.5);
  assert.ok(buildPing);
  assert.equal(buildPing.kind, 'build');
  assert.equal(buildPing.label, 'BUILD HERE');
  assert.equal(buildPing.life, 3);

  // Deployed tower tile -> DEFEND
  assert.equal(engine.tryDeployHero('storm_knight', 2, 1), true);
  const defendPing = engine.placeTacticalPing(2.5, 1.5);
  assert.equal(defendPing?.kind, 'defend');
  assert.equal(defendPing?.label, 'DEFEND');

  // Living creep nearby -> FOCUS!
  const creep = createCreepInstance(444, 'melee', 1, 5.5, 2.5, 'normal');
  engine.creeps.push(creep);
  const focusPing = engine.placeTacticalPing(5.5, 2.5);
  assert.equal(focusPing?.kind, 'danger');
  assert.equal(focusPing?.label, 'FOCUS!');

  // Forced Shift+Right-Click danger ping
  const forcedDanger = engine.placeTacticalPing(4.5, 1.5, 'danger');
  assert.equal(forcedDanger?.kind, 'danger');
  assert.equal(forcedDanger?.label, 'DANGER!');

  assert.equal(engine.getHudSnapshot().tacticalPings.length, 4);

  // Still visible at 2.90 seconds (58 * 0.05s)
  for (let i = 0; i < 58; i++) {
    engine.step(0.05);
  }
  const nearEndSnap = engine.getHudSnapshot();
  assert.equal(nearEndSnap.tacticalPings.length, 4);
  assert.ok(nearEndSnap.tacticalPings[0].life > 0.05 && nearEndSnap.tacticalPings[0].life < 0.2);

  // Expired after passing 3.0 seconds
  for (let i = 0; i < 4; i++) {
    engine.step(0.05);
  }
  assert.equal(engine.getHudSnapshot().tacticalPings.length, 0);
});

test('hero level-up plays a distinct ascending harmonic sound effect for Lv2 and Lv3', () => {
  const lv2Notes = buildLevelUpNotes(2);
  const lv3Notes = buildLevelUpNotes(3);

  assert.ok(lv2Notes.length >= 4);
  assert.ok(lv3Notes.length > lv2Notes.length);
  assert.ok(lv2Notes[2].startFreq > lv2Notes[0].startFreq);
  assert.ok(lv3Notes[lv3Notes.length - 1].startFreq > lv2Notes[lv2Notes.length - 1].startFreq);

  const levelUpSpy = mock.method(gameAudio, 'playLevelUp');
  try {
    const engine = new GameEngine();
    engine.resetMatch(true);
    engine.gold = 600;
    assert.equal(engine.tryDeployHero('storm_knight', 2, 1), true);
    const sven = engine.towers[0];
    engine.selectTower(sven.id);

    // Earn Lv2 via creep kill XP
    for (let k = 0; k < 8; k++) {
      const creep = createCreepInstance(1200 + k, 'melee', 1, 2.5, 2.5, 'normal');
      creep.hp = 10;
      engine.creeps.push(creep);
      sven.cooldown = 0;
      for (let s = 0; s < 6; s++) {
        engine.step(0.05);
      }
    }
    assert.equal(sven.level, 2);
    assert.equal(levelUpSpy.mock.callCount(), 1);
    assert.deepEqual(levelUpSpy.mock.calls[0].arguments, [2]);

    // Ascend to Lv3 via upgrade
    assert.equal(engine.upgradeSelectedTower(), true);
    assert.equal(sven.level, 3);
    assert.equal(levelUpSpy.mock.callCount(), 2);
    assert.deepEqual(levelUpSpy.mock.calls[1].arguments, [3]);
  } finally {
    levelUpSpy.mock.restore();
  }
});

test('all 100 stages (25 per difficulty tier) have unique maps and pass validateStageDefinition', () => {
  assert.equal(STAGE_LIST.length, 100);
  const seenIds = new Set<string>();
  const seenMaps = new Set<string>();
  const tierCounts = {
    Beginner: 0,
    Intermediate: 0,
    Advanced: 0,
    Expert: 0,
  };

  STAGE_LIST.forEach((stage, idx) => {
    assert.equal(stage.stageNumber, idx + 1);
    assert.equal(seenIds.has(stage.id), false, `Duplicate stage id: ${stage.id}`);
    seenIds.add(stage.id);

    const mapSig = stage.rawMap.join('\n');
    assert.equal(seenMaps.has(mapSig), false, `Duplicate map layout at stage ${stage.stageNumber}`);
    seenMaps.add(mapSig);

    tierCounts[stage.difficultyLabel] += 1;

    const validation = validateStageDefinition(stage);
    assert.equal(validation.ok, true, `Stage ${stage.id} errors: ${validation.errors.join('; ')}`);
    assert.equal(validation.errors.length, 0);

    let padCount = 0;
    for (const row of stage.grid) {
      for (const tile of row) {
        if (tile === 'pad') padCount += 1;
      }
    }
    assert.ok(padCount >= 30, `Stage ${stage.id} has only ${padCount} pads`);
  });

  assert.deepEqual(tierCounts, {
    Beginner: 25,
    Intermediate: 25,
    Advanced: 25,
    Expert: 25,
  });

  assert.equal(STAGE_BY_ID.radiant_highground.stageNumber, 1);
  assert.equal(STAGE_BY_ID.emerald_loop.stageNumber, 26);
  assert.equal(STAGE_BY_ID.serpents_switchback.stageNumber, 51);
  assert.equal(STAGE_BY_ID.muddy_puddles_twin.stageNumber, 76);
  assert.equal(STAGE_BY_ID.muddy_puddles_twin.lanes.length, 2);
  assert.equal(STAGE_BY_ID.stage_100.lanes.length, 3);

  assert.equal(getNextStageId('radiant_highground'), 'stage_2');
  assert.equal(getNextStageId('stage_25'), 'emerald_loop');
  assert.equal(getNextStageId('stage_50'), 'serpents_switchback');
  assert.equal(getNextStageId('stage_75'), 'muddy_puddles_twin');
  assert.equal(getNextStageId('stage_100'), null);

  assert.equal(resolveStageId('1'), 'radiant_highground');
  assert.equal(resolveStageId('26'), 'emerald_loop');
  assert.equal(resolveStageId('51'), 'serpents_switchback');
  assert.equal(resolveStageId('76'), 'muddy_puddles_twin');
  assert.equal(resolveStageId('100'), 'stage_100');
  assert.equal(resolveStageId('stage_42'), 'stage_42');
});

test('GameEngine switches stages, enforces stage-specific pads, and rotates dual & triple spawn gates', () => {
  const engine = new GameEngine();
  engine.setStage('emerald_loop', true);
  assert.equal(engine.stageId, 'emerald_loop');
  assert.equal(engine.phase, 'playing');

  // (4,4) is a pad in Stage 26 (emerald_loop center island),
  // whereas (6,7) is lane in Stage 26.
  assert.equal(engine.tryDeployHero('storm_knight', 6, 7), false);
  assert.equal(engine.tryDeployHero('storm_knight', 4, 4), true);

  // Switch to Stage 76 Twin Puddles Split (two Dire spawn gates at (0,1) and (0,7))
  engine.setStage('muddy_puddles_twin', true);
  assert.equal(engine.stageId, 'muddy_puddles_twin');
  assert.equal(engine.towers.length, 0);

  engine.startNextWave();
  assert.equal(engine.waveActive, true);
  assert.equal(engine.wave, 1);

  for (let i = 0; i < 60; i++) {
    engine.step(0.05);
  }
  assert.ok(engine.creeps.length >= 4, `Expected >=4 spawned creeps, got ${engine.creeps.length}`);
  const routeIndices = new Set(engine.creeps.map((c) => c.routeIdx));
  assert.deepEqual([...routeIndices].sort((a, b) => a - b), [0, 1]);

  // Switch to Stage 100 Triple-Gate Siege (three Dire spawn gates at rows 1, 4, 7)
  engine.setStage('stage_100', true);
  assert.equal(engine.stageId, 'stage_100');
  engine.startNextWave();
  for (let i = 0; i < 75; i++) {
    engine.step(0.05);
  }
  const tripleRoutes = new Set(engine.creeps.map((c) => c.routeIdx));
  assert.deepEqual([...tripleRoutes].sort((a, b) => a - b), [0, 1, 2]);
});

test('system optimizations: stage tier index, memoized tower stats, O(1) engine lookups, and fast wave simulation', () => {
  // 1. Precomputed tier buckets preserve exact 25/25/25/25 counts
  assert.equal(STAGES_BY_TIER.Beginner.length, 25);
  assert.equal(STAGES_BY_TIER.Intermediate.length, 25);
  assert.equal(STAGES_BY_TIER.Advanced.length, 25);
  assert.equal(STAGES_BY_TIER.Expert.length, 25);

  // 2. calculateTowerStats returns a frozen memoized reference on repeated calls
  const s1 = calculateTowerStats(HERO_BY_ID.storm_knight, 2, ['crystalys', 'desolator'], false);
  const s2 = calculateTowerStats(HERO_BY_ID.storm_knight, 2, ['crystalys', 'desolator'], false);
  assert.strictEqual(s1, s2);
  assert.equal(Object.isFrozen(s1), true);

  // 3. Engine O(1) tower/creep lookup, cursor spawn queue, and incremental gold tracking
  const engine = new GameEngine();
  engine.setStage('stage_100', true);
  engine.gold = 2000;
  const stage = engine.getStage();
  assert.equal(stage.id, 'stage_100');

  const padCoords: Array<{ col: number; row: number }> = [];
  for (let row = 0; row < stage.grid.length; row++) {
    for (let col = 0; col < stage.grid[row].length; col++) {
      if (stage.grid[row][col] === 'pad') {
        padCoords.push({ col, row });
      }
    }
  }
  assert.ok(padCoords.length >= 4);

  assert.equal(engine.tryDeployHero('storm_knight', padCoords[0].col, padCoords[0].row), true);
  const deployed = engine.towers[0];
  assert.strictEqual(engine.getTowerById(deployed.id), deployed);

  // Deploy additional towers for multi-route wave coverage
  const heroPool = ['flame_weaver', 'frost_ranger', 'zeus'] as const;
  for (let i = 1; i < Math.min(4, padCoords.length); i++) {
    engine.tryDeployHero(heroPool[(i - 1) % heroPool.length], padCoords[i].col, padCoords[i].row);
  }

  engine.startNextWave();
  assert.ok(engine.getPendingSpawnCount() > 0);

  const startMs = performance.now();
  for (let i = 0; i < 600 && engine.wave === 1 && engine.waveActive; i++) {
    engine.step(0.05);
  }
  const elapsedMs = performance.now() - startMs;

  assert.ok(elapsedMs < 500, `Expected Stage 100 wave 1 simulation <500ms, got ${elapsedMs.toFixed(1)}ms`);
  assert.equal(engine.getPendingSpawnCount(), 0);
  assert.ok(engine.kills > 0, `Expected kills > 0, got ${engine.kills}`);
  assert.ok(engine.totalEarnedGold > 0, `Expected totalEarnedGold > 0, got ${engine.totalEarnedGold}`);

  // Selling clears towerById lookup
  engine.selectedTowerId = deployed.id;
  assert.equal(engine.sellSelectedTower(), true);
  assert.equal(engine.getTowerById(deployed.id), null);
});

test('Dota 2 melee vs ranged accuracy: hero ranges, instant melee slashes, and ranged projectiles', () => {
  const meleeIds = ['storm_knight', 'earthwarden', 'juggernaut', 'phantom_assassin'] as const;
  const rangedIds = [
    'flame_weaver',
    'frost_ranger',
    'crystal_maiden',
    'sniper',
    'zeus',
    'invoker',
  ] as const;

  for (const id of meleeIds) {
    const hero = HERO_BY_ID[id];
    assert.equal(hero.attackType, 'melee', `${hero.name} must be melee`);
    assert.equal(hero.dotaAttackRange, 150, `${hero.name} canonical Dota 2 range is 150`);
    assert.ok(hero.range < 1.8, `${hero.name} tile range (${hero.range}) should be close-quarters`);
  }

  for (const id of rangedIds) {
    const hero = HERO_BY_ID[id];
    assert.equal(hero.attackType, 'ranged', `${hero.name} must be ranged`);
    assert.ok(hero.dotaAttackRange >= 365, `${hero.name} Dota 2 range >= 365`);
    assert.ok((hero.projectileSpeed ?? 0) > 0, `${hero.name} must define projectileSpeed`);
    assert.ok(hero.range > 2.5, `${hero.name} tile range (${hero.range}) must exceed melee`);
  }

  // Canonical Dota 2 relative range order: Sniper (950) > Drow/Lina/CM/Invoker > Zeus (365) > Melee (150)
  assert.equal(HERO_BY_ID.sniper.dotaAttackRange, 950);
  assert.equal(HERO_BY_ID.zeus.dotaAttackRange, 365);
  assert.ok(HERO_BY_ID.sniper.range > HERO_BY_ID.frost_ranger.range);
  assert.ok(HERO_BY_ID.flame_weaver.range > HERO_BY_ID.zeus.range);
  assert.ok(HERO_BY_ID.zeus.range > HERO_BY_ID.storm_knight.range);

  // 1. Melee hero (Phantom Assassin) executes instant melee strike with slash VFX and 0 projectiles
  const meleeEngine = new GameEngine();
  meleeEngine.resetMatch(true);
  meleeEngine.gold = 500;
  assert.equal(meleeEngine.tryDeployHero('phantom_assassin', 2, 1), true);
  const nearCreep = createCreepInstance(1, 'melee', 1, 2.5, 2.5, 'normal');
  const farCreep = createCreepInstance(2, 'melee', 1, 5.5, 2.5, 'normal');
  meleeEngine.creeps.push(nearCreep, farCreep);

  meleeEngine.step(0.05);
  assert.equal(meleeEngine.projectiles.length, 0, 'Melee hero must not spawn flying projectiles');
  assert.equal(meleeEngine.meleeSlashes.length, 1, 'Melee hero must create instant MeleeSlash VFX');
  assert.ok(nearCreep.hp < nearCreep.maxHp, 'Melee hit damages target on the attack tick');
  assert.equal(farCreep.hp, farCreep.maxHp, 'Far creep outside 150 melee reach stays untouched');

  // 2. Sven Great Cleave cleaves nearby lane creeps instantly without projectiles
  const cleaveEngine = new GameEngine();
  cleaveEngine.resetMatch(true);
  assert.equal(cleaveEngine.tryDeployHero('storm_knight', 2, 1), true);
  const frontCreep = createCreepInstance(10, 'melee', 1, 2.5, 2.5, 'normal');
  const cleaveBuddy = createCreepInstance(11, 'melee', 1, 3.1, 2.5, 'normal');
  cleaveEngine.creeps.push(frontCreep, cleaveBuddy);
  cleaveEngine.step(0.05);
  assert.equal(cleaveEngine.projectiles.length, 0);
  assert.equal(cleaveEngine.meleeSlashes.length, 1);
  assert.ok(frontCreep.hp < frontCreep.maxHp);
  assert.ok(cleaveBuddy.hp < cleaveBuddy.maxHp, 'Sven Great Cleave should cleave adjacent creep');

  // 3. Ranged hero (Drow Ranger) spawns a flying Frost Arrow projectile across long distance
  const rangedEngine = new GameEngine();
  rangedEngine.resetMatch(true);
  assert.equal(rangedEngine.tryDeployHero('frost_ranger', 2, 1), true);
  const distantCreep = createCreepInstance(20, 'melee', 1, 5.2, 2.5, 'normal');
  rangedEngine.creeps.push(distantCreep);
  rangedEngine.step(0.05);
  assert.equal(rangedEngine.meleeSlashes.length, 0, 'Ranged hero must not emit melee slash');
  assert.equal(rangedEngine.projectiles.length, 1, 'Ranged hero must launch a projectile');
  assert.equal(distantCreep.hp, distantCreep.maxHp, 'Ranged projectile has flight travel time');
});

test('TD player abilities: True Sight, Shieldbreaker, and Voodoo Hex [F] counterplay', () => {
  // True Sight & Shieldbreaker assignments
  assert.equal(HERO_BY_ID.sniper.trueSight, true);
  assert.equal(HERO_BY_ID.zeus.trueSight, true);
  assert.equal(HERO_BY_ID.crystal_maiden.trueSight, true);
  assert.equal(HERO_BY_ID.frost_ranger.trueSight, undefined);

  assert.equal(HERO_BY_ID.storm_knight.shieldMultiplier, 1.45);
  assert.equal(HERO_BY_ID.flame_weaver.shieldMultiplier, 1.45);
  assert.equal(HERO_BY_ID.earthwarden.shieldMultiplier, 1.45);
  assert.equal(HERO_BY_ID.zeus.shieldMultiplier, 1.45);
  assert.equal(HERO_BY_ID.invoker.shieldMultiplier, 1.45);

  // Voodoo Hex strips shield, bonusArmor, fortify, phase, frenzy, and amplifies incoming damage by 1.3x
  const engine = new GameEngine();
  engine.resetMatch(true);
  const target = createCreepInstance(501, 'siege', 1, 4.5, 2.5, 'normal');
  target.shieldHp = 120;
  target.maxShieldHp = 120;
  target.bonusArmor = 5;
  target.fortifyTimer = 2.0;
  target.phaseTimer = 1.0;
  target.frenzyTimer = 2.0;
  engine.creeps.push(target);

  const hpBeforeHex = target.hp;
  engine.beginSpellTargeting('voodoo_hex');
  assert.equal(engine.targetingSpell, 'voodoo_hex');
  engine.castTargetedSpellAt(4.5, 2.5);
  assert.equal(engine.targetingSpell, null);
  assert.ok(engine.spellCooldowns.voodoo_hex > 15);
  assert.equal(target.shieldHp, 0);
  assert.equal(target.bonusArmor, 0);
  assert.equal(target.fortifyTimer, 0);
  assert.equal(target.phaseTimer, 0);
  assert.equal(target.frenzyTimer, 0);
  assert.ok(target.hexTimer >= 3.0);
  assert.ok(target.slowTimer >= 3.0);
  // 45 base spell damage * 1.3 hex amplification = 59
  assert.equal(hpBeforeHex - target.hp, 59);
  assert.ok(
    engine.floatingTexts.some((ft) => ft.text === 'HEXED!'),
    'Voodoo Hex should display HEXED! status text',
  );
});

test('Dire Creep skills: Ghoul Regrow/Frenzy, Stalker Shadow Blur/Blink, Catapult Iron Bastion', () => {
  // 1. Dire Ghoul: Unholy Regrow after 1.35s unharmed + Frenzy <= 50% HP
  const ghoulEngine = new GameEngine();
  ghoulEngine.resetMatch(true);
  const ghoul = createCreepInstance(601, 'melee', 1, 1.5, 2.5, 'normal');
  ghoul.hp = Math.round(ghoul.maxHp * 0.65);
  ghoul.timeSinceHit = 1.4;
  ghoulEngine.creeps.push(ghoul);
  const hpBeforeRegrow = ghoul.hp;
  ghoulEngine.step(0.4);
  assert.ok(ghoul.hp > hpBeforeRegrow, 'Ghoul should regenerate HP after 1.35s out of combat');

  // Hit Ghoul below 50% HP using Lina (no towers need crits)
  ghoulEngine.tryDeployHero('flame_weaver', 2, 1);
  ghoul.hp = Math.round(ghoul.maxHp * 0.52);
  ghoul.x = 2.5;
  ghoul.y = 2.5;
  for (let i = 0; i < 20 && !ghoul.frenzyTriggered; i++) {
    ghoulEngine.step(0.05);
  }
  assert.equal(ghoul.frenzyTriggered, true, 'Ghoul should trigger Frenzy when battered <= 50% HP');
  assert.ok(ghoul.frenzyTimer > 0);
  assert.ok(ghoul.bonusArmor >= 2);

  // 2. Night Stalker: Shadow Blur evades Drow (non-True-Sight), while Sniper (True Sight) hits reliably
  const blurEngine = new GameEngine();
  blurEngine.resetMatch(true);
  assert.equal(blurEngine.tryDeployHero('frost_ranger', 2, 1), true);
  const stalkerEvade = createCreepInstance(602, 'wolf', 2, 2.5, 2.5, 'normal');
  stalkerEvade.evadeCooldown = 0;
  blurEngine.creeps.push(stalkerEvade);
  const stalkerStartHp = stalkerEvade.hp;
  // Step until Drow arrow impacts
  for (let i = 0; i < 10; i++) {
    blurEngine.step(0.05);
  }
  assert.equal(stalkerEvade.hp, stalkerStartHp, 'Drow non-crit arrow should be evaded by Shadow Blur');
  assert.ok(
    blurEngine.floatingTexts.some((ft) => ft.text === 'EVADE!'),
    'Shadow Blur should emit EVADE! status popup',
  );

  // Test Sniper True Sight bypasses ready Shadow Blur
  const trueSightEngine = new GameEngine();
  trueSightEngine.resetMatch(true);
  assert.equal(trueSightEngine.tryDeployHero('sniper', 2, 1), true);
  const stalkerSniper = createCreepInstance(603, 'wolf', 2, 2.5, 2.5, 'normal');
  stalkerSniper.evadeCooldown = 0;
  trueSightEngine.creeps.push(stalkerSniper);
  for (let i = 0; i < 10; i++) {
    trueSightEngine.step(0.05);
  }
  assert.ok(stalkerSniper.hp < stalkerSniper.maxHp, 'Sniper True Sight must pierce Shadow Blur');

  // Test Phase Blink trigger cleanly without Sniper stun luck using Zeus (also True Sight, 0 stun)
  const blinkEngine = new GameEngine();
  blinkEngine.resetMatch(true);
  assert.equal(blinkEngine.tryDeployHero('zeus', 2, 1), true);
  const stalkerBlink = createCreepInstance(605, 'wolf', 2, 2.5, 2.5, 'normal');
  stalkerBlink.evadeCooldown = 0;
  stalkerBlink.hp = Math.round(stalkerBlink.maxHp * 0.65);
  blinkEngine.creeps.push(stalkerBlink);
  const xBefore = stalkerBlink.x;
  for (let i = 0; i < 12; i++) {
    blinkEngine.step(0.05);
  }
  assert.equal(stalkerBlink.blinkTriggered, true, 'Stalker below 55% HP triggers Phase Blink');
  assert.ok(stalkerBlink.x > xBefore + 0.5, 'Phase Blink teleports Stalker forward along lane');

  // 3. Dire Catapult: Iron Bastion raises bonusArmor & CC-immune shield + Shieldbreaker shatters faster
  const siegeEngine = new GameEngine();
  siegeEngine.resetMatch(true);
  const siege = createCreepInstance(604, 'siege', 1, 2.5, 2.5, 'normal');
  siege.abilityTimer = 0.05;
  siegeEngine.creeps.push(siege);
  siegeEngine.step(0.1);
  assert.ok(siege.fortifyTimer > 0, 'Catapult should activate Iron Bastion');
  assert.equal(siege.bonusArmor, 5);
  assert.ok(siege.shieldHp > 0);

  // Drow Frost Arrow should not slow shielded Catapult
  assert.equal(siegeEngine.tryDeployHero('frost_ranger', 2, 1), true);
  for (let i = 0; i < 10; i++) {
    siegeEngine.step(0.05);
  }
  assert.equal(siege.slowTimer, 0, 'Shielded Catapult resists slows while barrier holds');
});

test('Dire Creep skills: Acolyte Bone Ward & Raise Dead, Roshan Aegis & Tower Silence', () => {
  // 1. Necro Acolyte casts Soul Mend + Bone Ward shield on injured ally
  const acoEngine = new GameEngine();
  acoEngine.resetMatch(true);
  const aco = createCreepInstance(701, 'acolyte', 1, 2.5, 2.5, 'normal');
  aco.abilityTimer = 0.05;
  const injuredBuddy = createCreepInstance(702, 'melee', 1, 2.9, 2.5, 'normal');
  injuredBuddy.hp = Math.round(injuredBuddy.maxHp * 0.4);
  acoEngine.creeps.push(aco, injuredBuddy);
  const buddyHpBefore = injuredBuddy.hp;
  acoEngine.step(0.1);
  assert.ok(injuredBuddy.hp > buddyHpBefore, 'Acolyte Soul Mend heals nearby ally');
  assert.ok(injuredBuddy.shieldHp > 0, 'Acolyte grants Bone Ward shield to weakest ally');

  // Standard non-crit tower kill raises 1 Risen Ghoul
  const raiseEngine = new GameEngine();
  raiseEngine.resetMatch(true);
  assert.equal(raiseEngine.tryDeployHero('frost_ranger', 2, 1), true);
  const weakAco = createCreepInstance(703, 'acolyte', 1, 2.5, 2.5, 'normal');
  weakAco.hp = 10;
  raiseEngine.creeps.push(weakAco);
  for (let i = 0; i < 12; i++) {
    raiseEngine.step(0.05);
  }
  assert.equal(weakAco.dead, true);
  const risen = raiseEngine.creeps.find((c) => c.isSummoned && c.name === 'Risen Ghoul');
  assert.ok(risen, 'Acolyte killed by standard physical attack should raise a Risen Ghoul');

  // Killing a Hexed Acolyte suppresses Raise Dead
  const hexEngine = new GameEngine();
  hexEngine.resetMatch(true);
  const hexedAco = createCreepInstance(704, 'acolyte', 1, 4.5, 2.5, 'normal');
  hexedAco.hp = 40;
  hexEngine.creeps.push(hexedAco);
  hexEngine.beginSpellTargeting('voodoo_hex');
  hexEngine.castTargetedSpellAt(4.5, 2.5);
  assert.equal(hexedAco.dead, true);
  assert.equal(
    hexEngine.creeps.some((c) => c.isSummoned),
    false,
    'Voodoo Hexed Acolyte must not raise a Risen Ghoul',
  );

  // 2. Roshan spawns with Aegis Shield and Tower Silence slam disables nearby towers only
  const bossEngine = new GameEngine();
  bossEngine.resetMatch(true);
  bossEngine.gold = 1000;
  assert.equal(bossEngine.tryDeployHero('juggernaut', 2, 1), true); // near Roshan (dist ~1.0, 0 stun RNG)
  let farPad: { col: number; row: number } | null = null;
  const stageGrid = bossEngine.getStage().grid;
  for (let r = 0; r < stageGrid.length && !farPad; r++) {
    for (let c = 9; c < stageGrid[r].length && !farPad; c++) {
      if (stageGrid[r][c] === 'pad') farPad = { col: c, row: r };
    }
  }
  assert.ok(farPad, 'Expected far pad tile on Stage 1');
  assert.equal(bossEngine.tryDeployHero('sniper', farPad.col, farPad.row), true); // far from Roshan (dist > 6)
  const nearHero = bossEngine.towers[0];
  const farSniper = bossEngine.towers[1];

  const roshan = createCreepInstance(705, 'roshan', 1, 2.5, 2.5, 'normal');
  assert.ok(roshan.shieldHp > 0, 'Roshan spawns with Aegis Shield');
  roshan.shieldHp = 0;
  roshan.abilityTimer = 0.05;
  bossEngine.creeps.push(roshan);

  // Step through ability trigger (0.05s) + 0.65s slam telegraph
  for (let i = 0; i < 20; i++) {
    bossEngine.step(0.05);
  }
  assert.ok(roshan.shieldHp > 0, 'Roshan Slam refreshes Aegis Shield');
  assert.ok(nearHero.disabledTimer > 0, 'Roshan Slam silences nearby tower within 2.35 tiles');
  assert.equal(farSniper.disabledTimer, 0, 'Distant Sniper stays unaffected by Roshan Slam');
  assert.ok((bossEngine.getHudSnapshot().bossCreep?.shieldHp ?? 0) > 0);
});

test('Top-10 TD modes catalog and Reverse Track inverted lanes behave accurately', () => {
  assert.equal(GAME_MODE_LIST.length, 6);
  assert.equal(MASTERY_NODE_LIST.length, 6);

  const stage = STAGE_LIST[0];
  const normalLanes = getEffectiveStageLanes(stage, false);
  const reversedLanes = getEffectiveStageLanes(stage, true);
  assert.equal(reversedLanes.length, normalLanes.length);
  assert.deepEqual(reversedLanes[0][0], normalLanes[0][normalLanes[0].length - 1]);
  assert.deepEqual(reversedLanes[0][reversedLanes[0].length - 1], normalLanes[0][0]);

  const engine = new GameEngine();
  engine.setGameMode('reverse', true);
  assert.equal(engine.startNextWave(), true);
  // Step enough for first creep spawn (spawnTimer starts at 0.15s)
  for (let i = 0; i < 6; i++) engine.step(0.05);
  assert.ok(engine.creeps.length >= 1, 'Reverse Track spawns Dire creep on Wave 1');
  const firstCreep = engine.creeps[0];
  const expectedStart = reversedLanes[0][0];
  assert.ok(
    Math.hypot(firstCreep.x - (expectedStart.col + 0.5), firstCreep.y - (expectedStart.row + 0.5)) < 1.0,
    'Reverse Track spawns creep at the Ancient tile',
  );
  // Step further and ensure creep advances toward the original spawn (decreasing col on stage 1)
  const xStart = firstCreep.x;
  for (let i = 0; i < 16; i++) engine.step(0.05);
  assert.ok(firstCreep.x < xStart, 'Reverse Track creep marches backward along inverted lane');
});

test('CHIMPS Mastery enforces 1 HP, no selling, no spells, no Mastery, and 0 bonus gold', () => {
  const engine = new GameEngine();
  assert.equal(engine.upgradeMasteryNode('combat_training'), true);
  assert.equal(engine.upgradeMasteryNode('war_chest'), true);
  engine.setGameMode('chimps', true);

  assert.equal(engine.ancientHp, 1);
  assert.equal(engine.maxAncientHp, 1);
  assert.equal(engine.gold, 410, 'Warchest mastery gold bonus must be suspended in CHIMPS');
  assert.equal(engine.isMasteryActive(), false);
  assert.equal(engine.getMasteryBonuses().damageMult, 1);

  const stageGrid = engine.getStage().grid;
  let pad: { col: number; row: number } | null = null;
  for (let r = 0; r < stageGrid.length && !pad; r++) {
    for (let c = 0; c < stageGrid[r].length && !pad; c++) {
      if (stageGrid[r][c] === 'pad') pad = { col: c, row: r };
    }
  }
  assert.ok(pad);
  assert.equal(engine.tryDeployHero('storm_knight', pad.col, pad.row), true);
  engine.selectTower(engine.towers[0].id);
  assert.equal(engine.sellSelectedTower(), false, 'Selling heroes is locked in CHIMPS');
  assert.equal(engine.towers.length, 1);

  engine.beginSpellTargeting('laguna');
  assert.equal(engine.targetingSpell, null, 'Global spells are disabled in CHIMPS');
  engine.beginSpellTargeting('glyph');
  assert.equal(engine.glyphActiveTimer, 0, 'Glyph is disabled in CHIMPS');

  // Wave completion awards 0 clear/early/interest bonus gold in CHIMPS
  const goldBeforeWave = engine.gold;
  engine.nextWaveTimer = 8;
  assert.equal(engine.startNextWave(), true);
  assert.equal(engine.gold, goldBeforeWave, 'Early wave send gives 0 bonus gold in CHIMPS');
  // Clear pending spawns & creeps manually and step once to trigger wave clear
  (engine as unknown as { pendingSpawns: unknown[]; pendingSpawnCursor: number }).pendingSpawns = [];
  (engine as unknown as { pendingSpawnCursor: number }).pendingSpawnCursor = 0;
  engine.creeps = [];
  engine.step(0.05);
  assert.equal(engine.waveActive, false);
  assert.equal(engine.gold, goldBeforeWave, 'Wave clear awards 0 bonus gold in CHIMPS');
});

test('Iron Citadel enforces 4-Hero cap & 8 waves, Boss Rush spawns Roshan every wave, and Apopalypse streams waves', () => {
  // 1. Iron Citadel
  const iron = new GameEngine();
  iron.setGameMode('iron', true);
  assert.equal(iron.gold, 650);
  assert.equal(iron.ancientHp, 1);
  assert.equal(iron.getMode().totalWaves, 8);
  const pads: { col: number; row: number }[] = [];
  const grid = iron.getStage().grid;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === 'pad') pads.push({ col: c, row: r });
    }
  }
  assert.ok(pads.length >= 5);
  for (let i = 0; i < 4; i++) {
    assert.equal(iron.tryDeployHero('storm_knight', pads[i].col, pads[i].row), true);
  }
  assert.equal(iron.tryDeployHero('storm_knight', pads[4].col, pads[4].row), false, '5th hero blocked by Iron 4-hero cap');
  const ironW8 = createWavePlan(8, 'iron');
  assert.ok(ironW8.some((e) => e.type === 'roshan'), 'Iron Citadel final Wave 8 features Roshan');

  // 2. Boss Rush
  for (let w = 1; w <= 5; w++) {
    const plan = createWavePlan(w, 'boss_rush');
    assert.ok(plan.some((e) => e.type === 'roshan'), `Boss Rush wave ${w} spawns Roshan`);
  }
  const bossEngine = new GameEngine();
  bossEngine.setGameMode('boss_rush', true);
  assert.equal(bossEngine.getMode().totalWaves, 5);
  assert.equal(bossEngine.gold, 550);
  assert.equal(bossEngine.ancientHp, 15);

  // 3. Apopalypse Rush continuous streaming
  const apo = new GameEngine();
  apo.setGameMode('apopalypse', true);
  assert.equal(apo.gold, 395);
  assert.equal(apo.startNextWave(), true);
  // Drain wave 1 spawn queue rapidly into living creeps while keeping at least 1 alive
  for (let i = 0; i < 200 && apo.wave === 1; i++) {
    apo.step(0.05);
  }
  assert.equal(apo.wave, 2, 'Apopalypse Rush streams Wave 2 automatically while Wave 1 creeps remain');
  assert.ok(apo.livingCreepCount > 0);
});

test('3x Turbo speed, Auto-Wave toggle, Citadel Mastery, Shatter Combo, Interest, Stars, and MVP tracking', () => {
  // Pure helpers
  assert.equal(computeEarnedStars(20, 20), 3);
  assert.equal(computeEarnedStars(10, 20), 2);
  assert.equal(computeEarnedStars(9, 20), 1);
  assert.equal(computeEarnedStars(0, 20), 0);
  assert.equal(calculateInterestGold(500, 0.1), 50);
  assert.equal(calculateInterestGold(900, 0.1), 60, 'Defense Grid interest caps at +60g per wave');

  const bonuses = computeMasteryBonuses(
    {
      combat_training: 2,
      eagle_eye: 1,
      treasury_interest: 3,
      war_chest: 1,
      arcane_cdr: 1,
      elemental_combo: 2,
    },
    true,
  );
  assert.ok(Math.abs(bonuses.damageMult - 1.16) < 0.001);
  assert.ok(Math.abs(bonuses.speedMult - 1.07) < 0.001);
  assert.equal(bonuses.rangeBonus, 0.15);
  assert.equal(bonuses.startingGoldBonus, 45);
  assert.equal(bonuses.startingHpBonus, 1);
  assert.equal(bonuses.interestPct, 0.1);
  assert.equal(bonuses.comboBonusMult, 0.2);

  const sven = HERO_BY_ID.storm_knight;
  const baseStats = calculateTowerStats(sven, 1, [], false);
  const masteredStats = calculateTowerStats(sven, 1, [], false, bonuses);
  assert.ok(masteredStats.damage > baseStats.damage);
  assert.ok(masteredStats.range > baseStats.range);

  // Engine speed cycle + auto-wave
  const engine = new GameEngine();
  assert.equal(engine.masteryShards, INITIAL_MASTERY_SHARDS);
  assert.equal(engine.toggleSpeed(), 2);
  assert.equal(engine.toggleSpeed(), 3);
  assert.equal(engine.toggleSpeed(), 1);

  assert.equal(engine.upgradeMasteryNode('combat_training'), true);
  assert.equal(engine.upgradeMasteryNode('treasury_interest'), true);
  assert.equal(engine.upgradeMasteryNode('elemental_combo'), true);
  assert.equal(engine.masteryShards, 0);

  engine.resetMatch(true);
  assert.equal(engine.toggleAutoWave(), true);
  engine.nextWaveTimer = 1.9;
  for (let i = 0; i < 42 && engine.wave === 0; i++) {
    engine.step(0.05);
  }
  assert.equal(engine.wave, 1, 'Auto-Wave launches Wave 1 automatically after countdown');

  // Deploy hero first so Shatter Combo (tower !== null) & MVP tracking both use real tower
  const stageGrid = engine.getStage().grid;
  let pad: { col: number; row: number } | null = null;
  for (let r = 0; r < stageGrid.length && !pad; r++) {
    for (let c = 0; c < stageGrid[r].length && !pad; c++) {
      if (stageGrid[r][c] === 'pad') pad = { col: c, row: r };
    }
  }
  assert.ok(pad);
  assert.equal(engine.tryDeployHero('sniper', pad.col, pad.row), true);
  const attackerTower = engine.towers[0];

  // Shatter Combo amplifies damage on slowed creep & Roshan kill grants +1 Shard
  const normalCreep = createCreepInstance(801, 'melee', 1, 3, 2.5, 'normal');
  const slowedCreep = createCreepInstance(802, 'melee', 1, 3, 2.5, 'normal');
  slowedCreep.slowTimer = 3.0;
  slowedCreep.slowFactor = 0.5;
  const hpNormalBefore = normalCreep.hp;
  const hpSlowedBefore = slowedCreep.hp;
  (engine as unknown as { damageCreep: Function }).damageCreep(normalCreep, 50, true, attackerTower);
  (engine as unknown as { damageCreep: Function }).damageCreep(slowedCreep, 50, true, attackerTower);
  const dmgNormal = hpNormalBefore - normalCreep.hp;
  const dmgSlowed = hpSlowedBefore - slowedCreep.hp;
  assert.ok(dmgSlowed > dmgNormal, 'Shatter Combo mastery increases damage on slowed creeps');

  const shardsBeforeBoss = engine.masteryShards;
  const roshan = createCreepInstance(803, 'roshan', 1, 3, 2.5, 'normal');
  roshan.shieldHp = 0;
  roshan.hp = 10;
  engine.creeps.push(roshan);
  (engine as unknown as { damageCreep: Function }).damageCreep(roshan, 50, true, attackerTower);
  assert.equal(engine.masteryShards, shardsBeforeBoss + 1, 'Slaying Roshan awards +1 Mastery Shard');

  // Free Respec refunds full invested shards
  assert.equal(engine.respecMastery(), 3);
  assert.equal(engine.masteryShards, shardsBeforeBoss + 4);

  // Victory awards +3 Shards, stars, clearedModesByStage, and MVP Hero
  attackerTower.kills = 12;
  attackerTower.totalDamage = 4200;
  engine.wave = engine.getMode().totalWaves;
  engine.waveActive = true;
  (engine as unknown as { pendingSpawns: unknown[]; pendingSpawnCursor: number }).pendingSpawns = [];
  (engine as unknown as { pendingSpawnCursor: number }).pendingSpawnCursor = 0;
  engine.creeps = [];
  const shardsBeforeWin = engine.masteryShards;
  for (let i = 0; i < 4 && engine.phase === 'playing'; i++) {
    engine.step(0.05);
  }
  assert.equal(engine.phase, 'victory');
  assert.equal(engine.earnedStars, 3);
  assert.equal(engine.masteryShards, shardsBeforeWin + 3);
  const snap = engine.getHudSnapshot();
  assert.equal(snap.mvpHero?.heroName, 'Sniper');
  assert.ok(snap.mvpHero && snap.mvpHero.totalDamage >= 4200);
  assert.ok(snap.clearedModesByStage[engine.stageId]?.includes('standard'));
});

test('stage completion triggers a triumphant multi-voice fanfare scaled by earned stars', () => {
  const star1Notes = buildVictoryFanfareNotes(1);
  const star2Notes = buildVictoryFanfareNotes(2);
  const star3Notes = buildVictoryFanfareNotes(3);

  assert.ok(star1Notes.length >= 10, 'Fanfare includes rising call and full D Major resolution chord');
  assert.ok(star2Notes.length > star1Notes.length, '2-star clear adds radiant octave chime');
  assert.ok(star3Notes.length > star2Notes.length, '3-star clear adds grand arpeggio crown');

  // Rising arpeggio motif before final resolution chord, finishing concisely (~1.5s)
  assert.ok(star3Notes[3].startFreq > star3Notes[0].startFreq);
  const maxEndSec = Math.max(...star3Notes.map((n) => n.delaySec + n.durationSec));
  assert.ok(maxEndSec > 1.2 && maxEndSec <= 1.65, `Fanfare duration ${maxEndSec.toFixed(2)}s should be concise and triumphant`);

  const victorySpy = mock.method(gameAudio, 'playVictory');
  try {
    const engine = new GameEngine();
    engine.resetMatch(true);
    engine.ancientHp = Math.max(1, Math.floor(engine.maxAncientHp * 0.4)); // 1-star clear
    engine.wave = engine.getMode().totalWaves;
    engine.waveActive = true;
    (engine as unknown as { pendingSpawns: unknown[]; pendingSpawnCursor: number }).pendingSpawns = [];
    (engine as unknown as { pendingSpawnCursor: number }).pendingSpawnCursor = 0;
    engine.creeps = [];
    engine.step(0.05);

    assert.equal(engine.phase, 'victory');
    assert.equal(victorySpy.mock.callCount(), 1);
    assert.deepEqual(victorySpy.mock.calls[0].arguments, [1]);

    // 3-star clear on full Ancient HP
    engine.resetMatch(true);
    engine.wave = engine.getMode().totalWaves;
    engine.waveActive = true;
    (engine as unknown as { pendingSpawns: unknown[]; pendingSpawnCursor: number }).pendingSpawns = [];
    (engine as unknown as { pendingSpawnCursor: number }).pendingSpawnCursor = 0;
    engine.creeps = [];
    engine.step(0.05);

    assert.equal(engine.phase, 'victory');
    assert.equal(victorySpy.mock.callCount(), 2);
    assert.deepEqual(victorySpy.mock.calls[1].arguments, [3]);
  } finally {
    victorySpy.mock.restore();
  }
});

test('Group A1: branching hero talents, signature ultimates, auto-cast, mythic crafting, and item sell/transfer', () => {
  assert.equal(Object.keys(HERO_TALENT_TREES).length, HERO_LIST.length);
  assert.equal(Object.keys(HERO_ULTIMATES).length, HERO_LIST.length);
  assert.equal(ITEM_RECIPES.length, 4);

  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.gold = 3000;

  assert.equal(engine.tryDeployHero('storm_knight', 2, 1), true);
  assert.equal(engine.tryDeployHero('flame_weaver', 4, 1), true);
  const sven = engine.towers[0];
  const lina = engine.towers[1];

  // Upgrade Sven to Lv3 & choose talents
  engine.selectTower(sven.id);
  assert.equal(engine.upgradeSelectedTower(), true);
  assert.equal(engine.upgradeSelectedTower(), true);
  assert.equal(sven.level, 3);

  assert.equal(engine.selectTowerTalent(sven.id, 2, 'a'), true);
  assert.equal(engine.selectTowerTalent(sven.id, 2, 'b'), false, 'Cannot pick Lv2 talent twice');
  assert.equal(engine.selectTowerTalent(sven.id, 3, 'a'), true);

  const baseSven = calculateTowerStats(HERO_BY_ID.storm_knight, 3, [], false);
  const talentedSven = calculateTowerStats(HERO_BY_ID.storm_knight, 3, [], false, undefined, {
    talentLv2: 'a',
    talentLv3: 'a',
  });
  assert.ok(talentedSven.damage > baseSven.damage);
  assert.ok(talentedSven.splashRadius > baseSven.splashRadius);

  // Cast Ultimate + Auto-cast toggle
  assert.equal(engine.castTowerUltimate(sven.id), true);
  assert.ok(sven.ultActiveTimer > 0);
  assert.ok(sven.ultCooldown > 0);
  assert.equal(engine.castTowerUltimate(sven.id), false, 'Cannot cast while on cooldown');
  assert.equal(engine.toggleTowerUltAutoCast(sven.id), true);

  // Equip Crystalys + Desolator -> Mythic Stygian Daedalus forge
  assert.equal(engine.equipItemOnSelectedTower('crystalys'), true);
  assert.equal(engine.equipItemOnSelectedTower('desolator'), true);
  const recipes = getAvailableItemRecipes(sven.items);
  assert.equal(recipes.length, 1);
  assert.equal(recipes[0].resultId, 'stygian_reaver');
  assert.equal(engine.craftMythicItemOnSelectedTower(0), true);
  assert.deepEqual(sven.items, ['stygian_reaver']);

  // Transfer mythic item to Lina, then sell
  assert.equal(engine.beginTransferItem(sven.id, 0), true);
  engine.handleTileClick(lina.col, lina.row, lina.col + 0.5, lina.row + 0.5);
  assert.deepEqual(sven.items, []);
  assert.deepEqual(lina.items, ['stygian_reaver']);
  engine.selectTower(lina.id);
  const goldBeforeSell = engine.gold;
  const expectedSell = getItemSellValue('stygian_reaver');
  assert.equal(engine.sellSelectedTowerItem(0), true);
  assert.equal(engine.gold, goldBeforeSell + expectedSell);
  assert.deepEqual(lina.items, []);
});

test('Group A2: milestone perk draft, vanguard barracks, chop tree, relocate, day/night, synergies, enrage & sandbox', () => {
  assert.equal(PERK_LIST.length, 12);
  assert.equal(HERO_SYNERGIES.length, 11);
  assert.equal(isNightWave(1), false);
  assert.equal(isNightWave(3), true);

  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.gold = 2000;

  // Milestone wave 3 clear opens perk draft
  engine.wave = 3;
  engine.waveActive = true;
  (engine as unknown as { pendingSpawns: unknown[]; pendingSpawnCursor: number }).pendingSpawns = [];
  (engine as unknown as { pendingSpawnCursor: number }).pendingSpawnCursor = 0;
  engine.creeps = [];
  engine.step(0.05);
  assert.ok(engine.pendingPerkChoices && engine.pendingPerkChoices.length === 3);
  const chosenPerk = engine.pendingPerkChoices[0];
  assert.equal(engine.pickPerk(chosenPerk), true);
  assert.equal(engine.pendingPerkChoices, null);
  assert.ok(engine.activePerks.includes(chosenPerk));

  // Duo Hero Synergy detection
  assert.equal(engine.tryDeployHero('crystal_maiden', 2, 1), true);
  assert.equal(engine.tryDeployHero('flame_weaver', 3, 1), true);
  assert.ok(engine.towers[0].activeSynergies.includes('arcane_sisters'));
  assert.ok(engine.towers[1].activeSynergies.includes('arcane_sisters'));
  const synMap = computeHeroSynergies(engine.towers);
  assert.equal(synMap.get(engine.towers[0].id)?.[0].id, 'arcane_sisters');

  // Relocate hero
  const cm = engine.towers[0];
  assert.equal(engine.beginRelocateTower(cm.id), true);
  const goldPreRelocate = engine.gold;
  engine.handleTileClick(4, 1, 4.5, 1.5);
  assert.equal(cm.col, 4);
  assert.equal(cm.row, 1);
  assert.equal(engine.gold, goldPreRelocate - HERO_RELOCATE_COST);

  // Chop forest tree into buildable pad
  const forestTile = (() => {
    const grid = engine.getEffectiveGrid();
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (grid[r][c] === 'forest') return { col: c, row: r };
      }
    }
    return null;
  })();
  assert.ok(forestTile);
  assert.equal(engine.beginChopTreeMode(), true);
  const goldPreChop = engine.gold;
  assert.equal(engine.tryChopTreeAt(forestTile.col, forestTile.row), true);
  assert.equal(engine.gold, goldPreChop - TREE_CHOP_COST);
  assert.equal(engine.getEffectiveGrid()[forestTile.row][forestTile.col], 'pad');

  // Vanguard Barracks
  assert.equal(engine.beginSummonVanguard(), true);
  assert.equal(engine.trySummonVanguardAt(2.5, 2.5, 2, 2), true);
  assert.equal(engine.guardians.length, 2);

  // Enrage Next Wave & Sandbox Mode & Analytics
  assert.equal(engine.toggleEnrageNextWave(), true);
  assert.equal(engine.startNextWave(), true);
  for (let i = 0; i < 6; i++) engine.step(0.05);
  assert.ok(engine.creeps.some((c) => c.isEnraged), 'Enraged wave stamps creeps as isEnraged');

  assert.equal(engine.toggleSandboxMode(), true);
  const gBeforeSandbox = engine.gold;
  assert.equal(engine.sandboxAddGold(1000), true);
  assert.equal(engine.gold, gBeforeSandbox + 1000);
  assert.equal(engine.sandboxResetCooldowns(), true);
  assert.equal(engine.sandboxSpawnCreep('roshan'), true);
  assert.ok(engine.getHudSnapshot().towerAnalytics.length === 2);
});

test('Group B: dynamic mazing, paragon ascension fusion, caravans, mercenaries, workshop, mutators & run persistence', () => {
  assert.equal(CHALLENGE_MUTATORS.length, 6);

  // 1. Dynamic Mazing & anti-seal BFS validation
  const baseStage = STAGE_LIST[0];
  const openBlocked = new Set<string>(['3,1']);
  const mazeLanes = computeMazeLanes(baseStage, openBlocked, false, true);
  assert.ok(mazeLanes && mazeLanes.length >= 1, 'Open pad tile can be blocked when alternative pads remain');
  assert.equal(
    canPlaceMazeBlocker(baseStage, 1, 2, new Set<string>(), false, false),
    false,
    'Single-file lane tile cannot be sealed when open mazing is off',
  );

  // Open Mazing mutator allows placing barricades and towers to reroute creeps
  const mazeEngine = new GameEngine();
  mazeEngine.toggleMutator('open_mazing');
  mazeEngine.resetMatch(true);
  mazeEngine.gold = 2000;
  assert.equal(mazeEngine.isMazingActive(), true);
  assert.equal(mazeEngine.toggleBarricadeMode(), true);
  assert.equal(mazeEngine.tryToggleBarricadeAt(2, 1), true);
  assert.equal(mazeEngine.mazeBarricades.length, 1);

  // 2. Paragon Ascension Fusion (Lv3 Hero + 2 Lv3 sacrifices + 360g)
  const pads: Array<{ col: number; row: number }> = [];
  const grid = mazeEngine.getEffectiveGrid();
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === 'pad' && !mazeEngine.mazeBarricades.some((b) => b.col === c && b.row === r)) {
        pads.push({ col: c, row: r });
      }
    }
  }
  assert.ok(pads.length >= 3);
  assert.equal(mazeEngine.tryDeployHero('storm_knight', pads[0].col, pads[0].row), true);
  assert.equal(mazeEngine.tryDeployHero('juggernaut', pads[1].col, pads[1].row), true);
  assert.equal(mazeEngine.tryDeployHero('earthwarden', pads[2].col, pads[2].row), true);
  for (const t of mazeEngine.towers) {
    mazeEngine.selectTower(t.id);
    mazeEngine.upgradeSelectedTower();
    mazeEngine.upgradeSelectedTower();
  }
  const primary = mazeEngine.towers[0];
  mazeEngine.selectTower(primary.id);
  assert.equal(canAscendToParagon(primary, mazeEngine.towers), true);
  assert.equal(getParagonSacrificeIds(primary, mazeEngine.towers).length, 2);
  assert.equal(mazeEngine.ascendSelectedTowerToParagon(), true);
  assert.equal(primary.isParagon, true);
  assert.equal(mazeEngine.towers.length, 1, 'Paragon fusion absorbs the 2 sacrificed Lv3 champions');

  // 3. Citadel Caravans & Mercenary Sends
  assert.equal(mazeEngine.investCitadelCaravan(), true);
  assert.equal(mazeEngine.caravanCount, 1);
  assert.equal(mazeEngine.getHudSnapshot().caravanIncomePerWave, CARAVAN_INCOME_PER_STACK);
  assert.equal(mazeEngine.sendMercenaryWave('treasure_courier'), true);
  assert.ok(mazeEngine.creeps.some((c) => c.name === 'Golden Courier'));

  // 4. Custom Map Workshop builder + registration (including dual-spawn Twin Serpent)
  const customRaw = [
    'FFPPPPPPPPPPFF',
    'SLLLLPPPPPPPFF',
    'FFPPLPPPPLLLLA',
    'FFPPLLLLLLPPFF',
    'RRRRRRRRRLRRRR',
    'FFPPPPPPPLPPFF',
    'SLLLLLLLLLPPPF',
    'FFPPPPPPPPPPFF',
    'FFFFFFFFFFFFFF',
  ];
  const built = buildCustomStageDef({
    id: 'custom_test_arena',
    name: 'Test Citadel',
    difficultyLabel: 'Intermediate',
    themeIdx: 0,
    rawMap: customRaw,
  });
  assert.equal(built.error, null);
  assert.ok(built.stage);
  assert.equal(built.stage.lanes.length, 2);
  registerCustomStage(built.stage);
  assert.ok(CUSTOM_STAGE_LIST.some((s) => s.id === 'custom_test_arena'));
  deleteCustomStage('custom_test_arena');

  // 5. Challenge Mutators + Aegis Fatal Save + Neutral Camp Pull + Favorites & Accessibility
  assert.equal(computeMutatorShardBonus(['half_gold', 'fragile_ancient', 'open_mazing']), 2);
  const mutEngine = new GameEngine();
  mutEngine.toggleMutator('half_gold');
  mutEngine.toggleMutator('fragile_ancient');
  mutEngine.resetMatch(true);
  assert.equal(mutEngine.maxAncientHp, 5);
  assert.equal(mutEngine.ancientHp, 5);
  assert.ok(mutEngine.gold < 350);

  // Aegis charge saves Ancient from fatal creep breach
  mutEngine.aegisCharges = 1;
  mutEngine.ancientHp = 1;
  const finalLane = mutEngine.getEffectiveLanes()[0];
  const finalWp = finalLane[finalLane.length - 1];
  const leaker = createCreepInstance(
    9001,
    'roshan',
    1,
    finalWp.col + 0.48,
    finalWp.row + 0.5,
    'normal',
    0,
  );
  leaker.waypointIdx = finalLane.length - 1;
  mutEngine.creeps.push(leaker);
  mutEngine.step(0.05);
  assert.equal(mutEngine.phase, 'playing', 'Aegis must prevent gameover on fatal breach');
  assert.equal(mutEngine.aegisCharges, 0);
  assert.ok(mutEngine.ancientHp >= 3);

  // Neutral Camp pull spawns bonus neutral creeps
  if (mutEngine.neutralCamps.length > 0) {
    const camp = mutEngine.neutralCamps[0];
    assert.equal(mutEngine.pullNeutralCamp(camp.col, camp.row), true);
    assert.ok(mutEngine.creeps.some((c) => c.isNeutral));
  }

  // Accessibility & Favorites
  assert.equal(mutEngine.toggleFavoriteStage('radiant_highground'), true);
  assert.ok(mutEngine.favoriteStages.includes('radiant_highground'));
  assert.equal(mutEngine.setReducedMotion(true), true);
  assert.equal(mutEngine.setColorblindMode(true), true);
  assert.equal(BARRICADE_COST, 25);
  assert.equal(PARAGON_COST, 360);
  assert.equal(CARAVAN_COST, 110);
  assert.equal(MAX_CARAVAN_STACKS, 4);
  assert.equal(VANGUARD_COST, 40);
});

test('canonical Dota 2 hero requirements and upright miniature sprite rendering across all 10 heroes', () => {
  const expectedSpecs = {
    storm_knight: { attr: 'strength', type: 'melee', range: 150 },
    flame_weaver: { attr: 'intelligence', type: 'ranged', range: 670 },
    frost_ranger: { attr: 'agility', type: 'ranged', range: 625 },
    earthwarden: { attr: 'strength', type: 'melee', range: 150 },
    juggernaut: { attr: 'agility', type: 'melee', range: 150 },
    crystal_maiden: { attr: 'intelligence', type: 'ranged', range: 600 },
    sniper: { attr: 'agility', type: 'ranged', range: 950 },
    zeus: { attr: 'intelligence', type: 'ranged', range: 365 },
    phantom_assassin: { attr: 'agility', type: 'melee', range: 150 },
    invoker: { attr: 'intelligence', type: 'ranged', range: 600 },
  } as const;

  for (const [id, spec] of Object.entries(expectedSpecs)) {
    const hero = HERO_BY_ID[id as keyof typeof HERO_BY_ID];
    assert.equal(hero.primaryAttribute, spec.attr, `${hero.name} primary attribute`);
    assert.equal(hero.attackType, spec.type, `${hero.name} attack type`);
    assert.equal(hero.dotaAttackRange, spec.range, `${hero.name} Liquipedia base range`);
  }

  assert.equal(HERO_BY_ID.invoker.title, 'Arsenal Magus');
  assert.ok(HERO_BY_ID.sniper.abilityHint.includes('550 + Take Aim 950'));
  assert.equal(HERO_ULTIMATES.phantom_assassin.name, 'Phantom Strike');
  assert.equal(HERO_TALENT_TREES.earthwarden.lv2.b.name, 'Enchant Totem');
  assert.equal(HERO_TALENT_TREES.crystal_maiden.lv2.b.name, 'Arcane Aura');

  const scaleCalls: Array<[number, number]> = [];
  const noop = () => {};
  const fakeCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'round',
    lineCap: 'round',
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: (sx: number, sy: number) => {
      scaleCalls.push([sx, sy]);
    },
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    roundRect: noop,
    fillRect: noop,
    fill: noop,
    stroke: noop,
  } as unknown as CanvasRenderingContext2D;

  for (const hero of HERO_LIST) {
    for (const level of [1, 2, 3] as const) {
      scaleCalls.length = 0;
      paintDotaHero(fakeCtx, {
        heroId: hero.id,
        u: 20,
        recoil: 0.4,
        level,
        timeSec: 1.25,
        glyphActive: true,
        aimAngle: Math.PI, // left-facing must mirror horizontally (-1, 1), never flip Y
      });
      assert.ok(
        scaleCalls.some(([sx, sy]) => sx === -1 && sy === 1),
        `${hero.name} Lv${level} mirrors horizontally when facing left`,
      );
      assert.equal(
        scaleCalls.some(([, sy]) => sy < 0),
        false,
        `${hero.name} Lv${level} must remain upright (never negative Y scale)`,
      );
    }

    scaleCalls.length = 0;
    paintDotaHero(fakeCtx, {
      heroId: hero.id,
      u: 28,
      recoil: 0.8,
      level: 3,
      timeSec: 2.5,
      glyphActive: true,
      aimAngle: Math.PI,
      ultActive: true,
      isParagon: true,
    });
    assert.ok(
      scaleCalls.some(([sx, sy]) => sx === -1 && sy === 1),
      `${hero.name} Paragon+Ult mirrors horizontally when facing left`,
    );
    assert.equal(
      scaleCalls.some(([, sy]) => sy < 0),
      false,
      `${hero.name} Paragon+Ult must remain upright`,
    );
  }
});

test('all 127 Dota 2 heroes including Ringmaster, Kez, Largo, Axe, and Enigma deploy and cast ultimates cleanly', () => {
  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.gold = 2000;

  assert.equal(HERO_BY_ID.axe.primaryAttribute, 'strength');
  assert.equal(HERO_BY_ID.kez.primaryAttribute, 'agility');
  assert.equal(HERO_BY_ID.ringmaster.primaryAttribute, 'intelligence');
  assert.equal(HERO_BY_ID.largo.primaryAttribute, 'strength');
  assert.equal(HERO_BY_ID.enigma.primaryAttribute, 'universal');

  const pads: Array<{ col: number; row: number }> = [];
  const grid = STAGE_BY_ID[engine.stageId].grid;
  for (let r = 0; r < grid.length && pads.length < 4; r++) {
    for (let c = 0; c < grid[r].length && pads.length < 4; c++) {
      if (grid[r][c] === 'pad') pads.push({ col: c, row: r });
    }
  }
  assert.equal(pads.length, 4);
  assert.equal(engine.tryDeployHero('axe', pads[0].col, pads[0].row), true);
  assert.equal(engine.tryDeployHero('enigma', pads[1].col, pads[1].row), true);
  assert.equal(engine.tryDeployHero('largo', pads[2].col, pads[2].row), true);
  assert.equal(engine.tryDeployHero('ringmaster', pads[3].col, pads[3].row), true);

  const creep = createCreepInstance(901, 'siege', 3, 4.5, 2.5, 'normal');
  const hpBefore = creep.hp;
  engine.creeps.push(creep);

  for (const t of engine.towers) {
    t.ultCooldown = 0;
    assert.equal(engine.castTowerUltimate(t.id), true);
  }

  assert.ok(creep.hp < hpBefore, 'Non-flagship Dota 2 hero ultimates must damage creeps');
  const largoTower = engine.towers.find((t) => t.heroId === 'largo');
  assert.ok(largoTower && largoTower.ultActiveTimer > 0, 'Largo Amphibian Rhapsody rage buff activates');
});

test('all 127 Dota 2 hero bust portraits render cleanly with distinct YouTube/Valve traits', () => {
  assert.equal(getHeroPortraitTraits('ringmaster', EXTRA_HERO_VISUALS.ringmaster, 'intelligence').facial, 'puppet_jaw');
  assert.equal(getHeroPortraitTraits('ringmaster', EXTRA_HERO_VISUALS.ringmaster, 'intelligence').hatStyle, 'top_hat');
  assert.equal(getHeroPortraitTraits('kez', EXTRA_HERO_VISUALS.kez, 'agility').facial, 'avian_beak');
  assert.equal(getHeroPortraitTraits('largo', EXTRA_HERO_VISUALS.largo, 'strength').facial, 'frog_bard');
  assert.equal(getHeroPortraitTraits('ogre_magi', EXTRA_HERO_VISUALS.ogre_magi, 'strength').facial, 'dual_heads');
  assert.equal(getHeroPortraitTraits('faceless_void', EXTRA_HERO_VISUALS.faceless_void, 'agility').facial, 'void_faceless');
  assert.equal(getHeroPortraitTraits('io', EXTRA_HERO_VISUALS.io, 'universal').facial, 'wisp_star');
  assert.equal(getHeroPortraitTraits('enigma', EXTRA_HERO_VISUALS.enigma, 'universal').facial, 'cosmic_nebula');

  const noop = () => {};
  const fakeGrad = { addColorStop: noop };
  let drawCalls = 0;
  const fullCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'round',
    lineCap: 'round',
    globalAlpha: 1,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    roundRect: noop,
    fillRect: () => {
      drawCalls++;
    },
    strokeRect: noop,
    fill: () => {
      drawCalls++;
    },
    stroke: noop,
    createLinearGradient: () => fakeGrad,
    createRadialGradient: () => fakeGrad,
  } as unknown as CanvasRenderingContext2D;

  for (const hero of HERO_LIST) {
    drawCalls = 0;
    paintHeroPortraitBust(fullCtx, hero.id, 192, 144, 1, false);
    assert.ok(drawCalls >= 4, `${hero.name} Lv1 bust portrait must issue rich draw calls`);

    drawCalls = 0;
    paintHeroPortraitBust(fullCtx, hero.id, 192, 144, 3, true);
    assert.ok(drawCalls >= 4, `${hero.name} Paragon bust portrait must issue rich draw calls`);
  }
});

test('Aghanim Scepter upgrades hero tower stats, sell value, and empowers ultimates', () => {
  const lina = HERO_BY_ID.flame_weaver;
  const baseStats = calculateTowerStats(lina, 2, [], false);
  const scepterStats = calculateTowerStats(lina, 2, [], false, undefined, { hasScepter: true });

  assert.ok(scepterStats.damage > baseStats.damage * 1.2, 'Scepter increases hero damage by +24%');
  assert.ok(scepterStats.attackRate > baseStats.attackRate * 1.15, 'Scepter increases attack rate by +18%');
  assert.ok(scepterStats.range > baseStats.range + 0.4, 'Scepter increases range by +0.45');
  assert.equal(scepterStats.trueSight, true, 'Scepter grants True Sight');

  const normalSell = getSellValue(lina, 2, [], false);
  const scepterSell = getSellValue(lina, 2, [], true);
  assert.equal(scepterSell - normalSell, Math.round(AGHANIM_SCEPTER_COST * 0.7));

  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.gold = 3000;

  const pads: Array<{ col: number; row: number }> = [];
  const grid = STAGE_BY_ID[engine.stageId].grid;
  for (let r = 0; r < grid.length && pads.length < 2; r++) {
    for (let c = 0; c < grid[r].length && pads.length < 2; c++) {
      if (grid[r][c] === 'pad') pads.push({ col: c, row: r });
    }
  }
  assert.equal(pads.length, 2);

  // Deploy Sven (rage_buff) and Zeus (global spell)
  assert.equal(engine.tryDeployHero('storm_knight', pads[0].col, pads[0].row), true);
  const svenTower = engine.towers[0];
  engine.selectedTowerId = svenTower.id;
  assert.equal(engine.upgradeSelectedTowerScepter(), true);
  assert.equal(svenTower.hasScepter, true);
  // Duplicate upgrade is rejected cleanly without spending gold
  const goldAfterScepter = engine.gold;
  assert.equal(engine.upgradeSelectedTowerScepter(), false);
  assert.equal(engine.gold, goldAfterScepter);

  // Scepter extends rage_buff duration (+2.2s beyond base 4.5s)
  svenTower.ultCooldown = 0;
  assert.equal(engine.castTowerUltimate(svenTower.id), true);
  assert.ok(svenTower.ultActiveTimer >= 6.5, 'Scepter extends rage_buff duration');

  // Spell ultimate with Scepter deals extra damage
  assert.equal(engine.tryDeployHero('zeus', pads[1].col, pads[1].row), true);
  const zeusTower = engine.towers[1];
  const creepA = createCreepInstance(950, 'siege', 3, 4.5, 2.5, 'normal');
  const creepB = createCreepInstance(951, 'siege', 3, 5.0, 2.5, 'normal');
  engine.creeps.push(creepA, creepB);

  zeusTower.ultCooldown = 0;
  assert.equal(engine.castTowerUltimate(zeusTower.id), true);
  const dmgNoScepter = creepA.maxHp - creepA.hp;

  creepA.hp = creepA.maxHp;
  creepB.hp = creepB.maxHp;
  zeusTower.hasScepter = true;
  zeusTower.ultCooldown = 0;
  assert.equal(engine.castTowerUltimate(zeusTower.id), true);
  const dmgWithScepter = creepA.maxHp - creepA.hp;
  assert.ok(dmgWithScepter > dmgNoScepter, 'Scepter amplifies ultimate spell damage');
});

test('Attribute Squad Resonance scales at 2+ and 4+ deployed heroes per attribute', () => {
  const sven = HERO_BY_ID.storm_knight; // strength
  const drow = HERO_BY_ID.frost_ranger; // agility
  const lina = HERO_BY_ID.flame_weaver; // intelligence
  const enigma = HERO_BY_ID.enigma; // universal

  // 1 hero gives zero resonance bonus (preserves solo hero baselines)
  const soloStr = calculateTowerStats(sven, 1, [], false, undefined, { attributeResonanceCount: 1 });
  const baselineStr = calculateTowerStats(sven, 1, [], false);
  assert.deepEqual(soloStr, baselineStr);

  // Tier I (2+) and Tier II (4+) across all 4 attributes
  const strTier1 = calculateTowerStats(sven, 1, [], false, undefined, { attributeResonanceCount: 2 });
  const strTier2 = calculateTowerStats(sven, 1, [], false, undefined, { attributeResonanceCount: 4 });
  assert.ok(strTier1.damage > baselineStr.damage && strTier2.damage > strTier1.damage);
  assert.ok(strTier1.splashRadius > baselineStr.splashRadius && strTier2.splashRadius > strTier1.splashRadius);

  const agiBase = calculateTowerStats(drow, 1, [], false);
  const agiTier2 = calculateTowerStats(drow, 1, [], false, undefined, { attributeResonanceCount: 4 });
  assert.ok(agiTier2.attackRate > agiBase.attackRate * 1.2);
  assert.ok(agiTier2.critChance >= agiBase.critChance + 0.11);

  const intBase = calculateTowerStats(lina, 1, [], false);
  const intTier2 = calculateTowerStats(lina, 1, [], false, undefined, { attributeResonanceCount: 4 });
  assert.ok(intTier2.armorPierce >= intBase.armorPierce + 0.27);
  assert.ok(intTier2.ultCooldownMult < intBase.ultCooldownMult * 0.82);

  const uniBase = calculateTowerStats(enigma, 1, [], false);
  const uniTier2 = calculateTowerStats(enigma, 1, [], false, undefined, { attributeResonanceCount: 4 });
  assert.ok(uniTier2.damage > uniBase.damage * 1.18);
  assert.ok(uniTier2.range >= uniBase.range + 0.59);

  // computeAttributeResonanceCounts aggregates tower roster accurately
  const counts = computeAttributeResonanceCounts([
    { heroId: 'storm_knight' },
    { heroId: 'axe' },
    { heroId: 'frost_ranger' },
    { heroId: 'enigma' },
  ]);
  assert.equal(counts.strength, 2);
  assert.equal(counts.agility, 1);
  assert.equal(counts.intelligence, 0);
  assert.equal(counts.universal, 1);
});

test('Talent Respec, Squad Cycling, and new Duo Synergies work cleanly in GameEngine', () => {
  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.gold = 3000;

  // Use adjacent pad tiles so Duo Synergy radius covers both pairs
  assert.equal(engine.tryDeployHero('ringmaster', 2, 1), true);
  assert.equal(engine.tryDeployHero('largo', 3, 1), true);
  assert.equal(engine.tryDeployHero('axe', 4, 1), true);
  assert.equal(engine.tryDeployHero('centaur_warrunner', 5, 1), true);

  assert.ok(engine.towers[0].activeSynergies.includes('carnival_encore'), 'Ringmaster + Largo synergy activates');
  assert.ok(engine.towers[2].activeSynergies.includes('crimson_vanguard'), 'Axe + Centaur synergy activates');
  assert.ok(engine.activeSynergyLinks.length >= 2, 'Precomputed synergy links exist for renderer');

  // Squad cycling wraps forward & backward across all 4 deployed towers
  engine.selectedTowerId = engine.towers[0].id;
  assert.equal(engine.cycleSelectedTower(1)?.id, engine.towers[1].id);
  assert.equal(engine.selectedTowerId, engine.towers[1].id);
  assert.equal(engine.cycleSelectedTower(-1)?.id, engine.towers[0].id);
  assert.equal(engine.selectedTowerId, engine.towers[0].id);
  assert.equal(engine.cycleSelectedTower(-1)?.id, engine.towers[3].id);
  assert.equal(engine.selectedTowerId, engine.towers[3].id);

  // Talent learning & respec
  const target = engine.towers[0];
  engine.selectedTowerId = target.id;
  assert.equal(engine.upgradeSelectedTower(), true);
  assert.equal(engine.upgradeSelectedTower(), true);
  assert.equal(target.level, 3);
  assert.ok(HERO_TALENT_TREES[target.heroId]);
  assert.equal(engine.selectTowerTalent(target.id, 2, 'a'), true);
  assert.equal(engine.selectTowerTalent(target.id, 3, 'b'), true);
  assert.equal(target.talentLv2, 'a');
  assert.equal(target.talentLv3, 'b');

  const goldBeforeRespec = engine.gold;
  assert.equal(engine.respecSelectedTowerTalents(), true);
  assert.equal(target.talentLv2, null);
  assert.equal(target.talentLv3, null);
  assert.equal(engine.gold, goldBeforeRespec - TALENT_RESPEC_COST);
  assert.equal(engine.respecSelectedTowerTalents(), false, 'Cannot respec when no talents are learned');
});

test('Optimization invariants: spatial tower index, bounded stats cache, and mastery cache invalidation', () => {
  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.gold = 3000;

  assert.equal(engine.tryDeployHero('axe', 2, 1), true);
  const axeTower = engine.towers[0];
  assert.equal(engine.getTowerAtTile(2, 1)?.id, axeTower.id);

  // Relocate updates spatial index
  assert.equal(engine.beginRelocateTower(axeTower.id), true);
  engine.handleTileClick(3, 1, 3.5, 1.5);
  assert.equal(engine.getTowerAtTile(2, 1), null);
  assert.equal(engine.getTowerAtTile(3, 1)?.id, axeTower.id);

  // Sell clears spatial index
  engine.selectedTowerId = axeTower.id;
  assert.equal(engine.sellSelectedTower(), true);
  assert.equal(engine.getTowerAtTile(3, 1), null);

  // Mastery bonus cache invalidates immediately on upgrade/respec
  engine.masteryShards = 20;
  const beforeDmgBonus = engine.getMasteryBonuses().damageMult;
  const firstNode = MASTERY_NODE_LIST[0];
  assert.equal(engine.upgradeMasteryNode(firstNode.id), true);
  const afterDmgBonus = engine.getMasteryBonuses().damageMult;
  assert.notEqual(afterDmgBonus, beforeDmgBonus);
  assert.ok(engine.respecMastery() > 0);
  assert.equal(engine.getMasteryBonuses().damageMult, beforeDmgBonus);

  // Stats cache handles >1200 distinct inputs cleanly with partial eviction
  const sampleHero = HERO_BY_ID.storm_knight;
  for (let i = 0; i < 1200; i++) {
    const res = calculateTowerStats(sampleHero, ((i % 3) + 1) as 1 | 2 | 3, [], i % 2 === 0, undefined, {
      hasScepter: i % 5 === 0,
      attributeResonanceCount: (i % 5) + 1,
      doubleDamageActive: i % 3 === 0,
      isNightTime: i % 4 === 0,
    });
    assert.ok(res.damage > 0);
  }
});

test('all 127 Dota 2 hero body forms and dynamic strike/ult animations render upright across all forms', () => {
  assert.equal(HERO_LIST.length, 127);

  // Confirm authentic non-biped forms are assigned across Dota 2 mounts/quadrupeds/arachnids/serpents/flyers/mechs
  assert.equal(EXTRA_HERO_VISUALS.alchemist.form, 'double_ogre');
  assert.equal(EXTRA_HERO_VISUALS.chaos_knight.form, 'mounted');
  assert.equal(EXTRA_HERO_VISUALS.centaur_warrunner.form, 'quadruped');
  assert.equal(EXTRA_HERO_VISUALS.broodmother.form, 'arachnid');
  assert.equal(EXTRA_HERO_VISUALS.medusa.form, 'serpent');
  assert.equal(EXTRA_HERO_VISUALS.jakiro.form, 'flying');
  assert.equal(EXTRA_HERO_VISUALS.timbersaw.form, 'mech_walker');

  const scaleCalls: Array<[number, number]> = [];
  let drawOps = 0;
  const noop = () => {};
  const fakeCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'round',
    lineCap: 'round',
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: (sx: number, sy: number) => {
      scaleCalls.push([sx, sy]);
    },
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    roundRect: noop,
    fillRect: () => {
      drawOps++;
    },
    fill: () => {
      drawOps++;
    },
    stroke: () => {
      drawOps++;
    },
  } as unknown as CanvasRenderingContext2D;

  for (const hero of HERO_LIST) {
    for (const seq of [0, 1]) {
      scaleCalls.length = 0;
      drawOps = 0;
      paintDotaHero(fakeCtx, {
        heroId: hero.id,
        u: 26,
        recoil: 0.72,
        level: seq === 0 ? 1 : 3,
        timeSec: 1.85,
        glyphActive: true,
        aimAngle: Math.PI,
        ultActive: seq === 1,
        isParagon: seq === 1,
        attackSeq: seq,
        ultCastTimer: seq === 1 ? 0.55 : 0,
        activeTarget: true,
      });
      assert.ok(drawOps >= 6, `${hero.name} seq=${seq} issues rich draw geometry`);
      assert.ok(
        scaleCalls.some(([sx, sy]) => sx === -1 && sy === 1),
        `${hero.name} seq=${seq} mirrors left horizontally`,
      );
      assert.equal(
        scaleCalls.some(([, sy]) => sy < 0),
        false,
        `${hero.name} seq=${seq} must keep sy positive`,
      );
    }
  }
});

test('GameEngine increments attackSeq on each strike and decays ultCastTimer on castTowerUltimate', () => {
  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.gold = 2000;

  assert.equal(engine.tryDeployHero('storm_knight', 2, 1), true);
  const sven = engine.towers[0];
  assert.equal(sven.attackSeq ?? 0, 0);
  assert.equal(sven.ultCastTimer ?? 0, 0);

  // Place stunned high-HP creep in Sven melee strike range (tile center 2.5, 1.5)
  const creep = createCreepInstance(777, 'roshan', 5, 2.8, 1.5, 'normal');
  creep.hp = 50000;
  creep.maxHp = 50000;
  creep.stunTimer = 5;
  engine.creeps.push(creep);

  // Step simulation so tower fires multiple attacks
  assert.equal(engine.phase, 'playing');
  for (let k = 0; k < 60; k++) {
    engine.step(0.05);
  }
  assert.ok((sven.attackSeq ?? 0) >= 2, 'attackSeq increments across strikes for alternating forehand/backhand animations');

  // Cast ultimate -> triggers ultCastTimer = 0.72 which decays smoothly
  sven.ultCooldown = 0;
  assert.equal(engine.castTowerUltimate(sven.id), true);
  assert.ok((sven.ultCastTimer ?? 0) > 0.65, 'ultCastTimer activates on ultimate cast');

  for (let k = 0; k < 8; k++) {
    engine.step(0.05);
  }
  assert.ok((sven.ultCastTimer ?? 0) > 0 && (sven.ultCastTimer ?? 0) < 0.4, 'ultCastTimer decays smoothly over time');
});

test('Dota 2 hero turn-rate, foreswing windup, and pad sentry locomotion math behave authentically', () => {
  // Shortest-arc angle normalization & turn-rate clamping
  assert.ok(Math.abs(normalizeAngle(Math.PI * 3) - Math.PI) < 1e-6 || Math.abs(normalizeAngle(Math.PI * 3) + Math.PI) < 1e-6);
  const turned = turnAngleTowards(Math.PI - 0.1, -Math.PI + 0.1, 0.3);
  assert.ok(Math.abs(normalizeAngle(turned - (-Math.PI + 0.1))) < 1e-6, 'turns shortest arc across -PI/PI seam');
  const clampedTurn = turnAngleTowards(0, Math.PI * 0.8, 0.25);
  assert.ok(Math.abs(clampedTurn - 0.25) < 1e-6, 'clamps turn per tick by maxDelta');

  // Turn rates & foreswings distinguish agile vs heavy Dota 2 heroes
  assert.ok(computeHeroTurnRate('phantom_assassin', 'melee') > computeHeroTurnRate('storm_knight', 'melee'));
  assert.ok(computeHeroForeswingFraction('earthwarden', 'melee') > computeHeroForeswingFraction('sniper', 'ranged'));

  // Idle pad patrol accumulates idleTimer -> triggers rareIdleTimer >= 3.4s -> disabled clears offsets
  let state = {
    moveOffsetX: 0,
    moveOffsetY: 0,
    walkPhase: 0,
    idleTimer: 0,
    rareIdleTimer: 0,
    rareIdleCooldown: 0,
  };
  let triggeredRareIdle = false;
  for (let i = 0; i < 45; i++) {
    const next = stepTowerLocomotion({
      towerId: 1,
      heroId: 'storm_knight',
      attackType: 'melee',
      dt: 0.1,
      timeSec: i * 0.1,
      angle: 0,
      hasTarget: false,
      disabled: false,
      ...state,
    });
    state = next;
    if (next.rareIdleTimer > 0) triggeredRareIdle = true;
  }
  assert.ok(triggeredRareIdle, 'rareIdleTimer triggers after sustained idle on stone pad');
  assert.ok(state.walkPhase > 0, 'sentry pad patrol advances gait walkPhase');

  // Combat step lunges forward along aim angle and clears idle/rareIdle timers
  const combatStep = stepTowerLocomotion({
    towerId: 1,
    heroId: 'storm_knight',
    attackType: 'melee',
    dt: 0.2,
    timeSec: 5.0,
    angle: 0,
    hasTarget: true,
    disabled: false,
    ...state,
  });
  assert.equal(combatStep.idleTimer, 0);
  assert.equal(combatStep.rareIdleTimer, 0);
  assert.ok(combatStep.moveOffsetX > 0.02, 'melee combat stance steps forward toward target');
});

test('GameEngine drives windupProgress, smooth turn interpolation on re-target, and idle flourishes', () => {
  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.gold = 2000;

  assert.equal(engine.tryDeployHero('earthwarden', 2, 1), true);
  const es = engine.towers[0];

  // Trigger first attack against right-hand creep (tile 2.5, 1.5 -> creep 3.2, 1.5)
  const creep1 = createCreepInstance(888, 'roshan', 5, 3.2, 1.5, 'normal');
  creep1.hp = 50000;
  creep1.maxHp = 50000;
  creep1.stunTimer = 10;
  engine.creeps.push(creep1);

  engine.step(0.05);
  assert.equal(es.attackSeq, 1, 'first strike fires immediately');
  assert.ok(Math.abs(es.angle) < 0.05, 'snaps toward initial creep on first strike');

  // Move target behind Earthshaker (-X direction) and step partway through cooldown:
  // Earthshaker turns smoothly instead of snapping instantaneously, and windupProgress builds before next strike
  creep1.x = 1.8;
  let sawIntermediateTurn = false;
  let sawWindup = false;
  for (let i = 0; i < 20; i++) {
    engine.step(0.05);
    if (Math.abs(es.angle) > 0.1 && Math.abs(es.angle) < Math.PI - 0.15) {
      sawIntermediateTurn = true;
    }
    if ((es.windupProgress ?? 0) > 0.05 && (es.windupProgress ?? 0) < 1) {
      sawWindup = true;
    }
  }
  assert.ok(sawIntermediateTurn, 're-targeting interpolates facing angle smoothly using hero turn rate');
  assert.ok(sawWindup, 'foreswing windupProgress ramps smoothly prior to strike');

  // Remove creeps -> tower enters idle sentry patrol and triggers rareIdleTimer after ~3.4-4.0s
  engine.creeps = [];
  let sawRareIdle = false;
  for (let i = 0; i < 90; i++) {
    engine.step(0.05);
    if ((es.rareIdleTimer ?? 0) > 0) sawRareIdle = true;
  }
  assert.ok(sawRareIdle, 'idle tower triggers rareIdle flourish animation in engine');
});

test('all 127 Dota 2 heroes render cleanly with windup, walkPhase, rareIdle, and moveSpeed under fakeCtx', () => {
  const scaleCalls: Array<[number, number]> = [];
  let drawOps = 0;
  const noop = () => {};
  const fakeCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'round',
    lineCap: 'round',
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: (sx: number, sy: number) => {
      scaleCalls.push([sx, sy]);
    },
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    roundRect: noop,
    fillRect: () => {
      drawOps++;
    },
    fill: () => {
      drawOps++;
    },
    stroke: () => {
      drawOps++;
    },
  } as unknown as CanvasRenderingContext2D;

  for (const hero of HERO_LIST) {
    for (const aimAngle of [0, Math.PI]) {
      scaleCalls.length = 0;
      drawOps = 0;
      paintDotaHero(fakeCtx, {
        heroId: hero.id,
        u: 26,
        recoil: 0.25,
        level: 2,
        timeSec: 3.4,
        glyphActive: true,
        aimAngle,
        ultActive: false,
        isParagon: false,
        attackSeq: 1,
        ultCastTimer: 0.4,
        activeTarget: true,
        windup: 0.78,
        walkPhase: 1.65,
        rareIdle: 0.85,
        moveSpeed: 0.75,
      });
      assert.ok(drawOps >= 6, `${hero.name} (aim=${aimAngle}) renders full articulated geometry`);
      assert.equal(
        scaleCalls.some(([, sy]) => sy < 0),
        false,
        `${hero.name} keeps positive vertical scale`,
      );
      if (aimAngle === Math.PI) {
        assert.ok(
          scaleCalls.some(([sx, sy]) => sx === -1 && sy === 1),
          `${hero.name} mirrors upright when facing left`,
        );
      }
    }
  }
});

test('all 5 Dire creep archetypes have valid portraits on disk and complete bestiary metadata', () => {
  assert.equal(CREEP_ARCHETYPE_ORDER.length, 5);
  for (const type of CREEP_ARCHETYPE_ORDER) {
    const meta = CREEP_BASE_STATS[type];
    assert.ok(meta.name.length > 0 && meta.shortName.length > 0, `${type} has names`);
    assert.ok(meta.role.length > 0 && meta.threatTag.length > 0, `${type} has role & threatTag`);
    assert.ok(meta.abilityName.length > 0 && meta.abilityDesc.length > 10, `${type} has ability lore`);
    assert.ok(meta.counterTip.length > 10, `${type} has counter playbook`);
    assert.ok(meta.portraitSrc.startsWith('/src/assets/images/creep_'), `${type} portrait path matches generated asset`);
    const diskPath = path.join(process.cwd(), meta.portraitSrc.slice(1));
    assert.ok(fs.existsSync(diskPath), `${type} portrait exists at ${diskPath}`);
    const stat = fs.statSync(diskPath);
    assert.ok(stat.size > 10_000, `${type} portrait has non-trivial image bytes (${stat.size})`);
  }
});

test('getNextWavePreview computes difficulty-scaled compositionEntries sorted by threat priority', () => {
  const normalW5 = getNextWavePreview(4, 10, false, 'standard', 'normal');
  const hardW5 = getNextWavePreview(4, 10, false, 'standard', 'hard');
  assert.ok(normalW5 && hardW5);
  assert.equal(normalW5.featuredType, 'roshan');
  assert.equal(normalW5.compositionEntries[0].type, 'roshan');
  const normalBoss = normalW5.compositionEntries[0];
  const hardBoss = hardW5.compositionEntries[0];
  assert.ok(hardBoss.scaledHp > normalBoss.scaledHp, 'Hard mode increases preview creep HP');
  assert.ok(hardBoss.bounty < normalBoss.bounty, 'Hard mode scales preview gold bounty');
});

test('GameEngine supports clicking Dire creeps to inspect, cycling living creeps, boss slam tracking, and auto-clearing on death', () => {
  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.toggleSandboxMode();

  assert.equal(engine.sandboxSpawnCreep('melee'), true);
  assert.equal(engine.sandboxSpawnCreep('roshan'), true);
  const ghoul = engine.creeps.find((c) => c.type === 'melee')!;
  const roshan = engine.creeps.find((c) => c.type === 'roshan')!;
  assert.ok(ghoul && roshan);

  roshan.slamTelegraphTimer = 0.7;

  // Clicking on the lane near the ghoul selects it when no hero build is pending
  engine.handleTileClick(Math.floor(ghoul.x), Math.floor(ghoul.y), ghoul.x, ghoul.y);
  let snap = engine.getHudSnapshot();
  assert.equal(snap.selectedCreep?.id, ghoul.id);
  assert.equal(snap.livingCreepCount, 2);
  assert.equal(snap.bossCreep?.id, roshan.id);
  assert.ok((snap.bossCreep?.slamTelegraphTimer ?? 0) > 0);

  // Cycle to next living creep (Roshan)
  const cycledId = engine.cycleSelectedCreep(1);
  assert.equal(cycledId, roshan.id);
  snap = engine.getHudSnapshot();
  assert.equal(snap.selectedCreep?.type, 'roshan');

  // Selecting a build hero clears inspected creep so build flow stays unambiguous
  engine.selectHeroToBuild('storm_knight');
  assert.equal(engine.selectedCreepId, null);

  // Re-select ghoul then kill it -> step() automatically clears selectedCreepId
  engine.selectHeroToBuild(null);
  engine.selectCreep(ghoul.id);
  ghoul.hp = 0;
  ghoul.dead = true;
  ghoul.koTimer = 0.01;
  engine.step(0.05);
  assert.equal(engine.selectedCreepId, null);
});

test('all 5 Dire creep archetypes render upright articulated geometry cleanly under fakeCtx', () => {
  const scaleCalls: Array<[number, number]> = [];
  let drawOps = 0;
  const noop = () => {};
  const fakeCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'round',
    lineCap: 'round',
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: (sx: number, sy: number) => {
      scaleCalls.push([sx, sy]);
    },
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    roundRect: noop,
    fillRect: () => {
      drawOps++;
    },
    strokeRect: () => {
      drawOps++;
    },
    fill: () => {
      drawOps++;
    },
    stroke: () => {
      drawOps++;
    },
  } as unknown as CanvasRenderingContext2D;

  for (const type of CREEP_ARCHETYPE_ORDER) {
    for (const aimAngle of [0, Math.PI]) {
      scaleCalls.length = 0;
      drawOps = 0;
      paintDireCreep(fakeCtx, {
        type,
        u: 24,
        aimAngle,
        walkPhase: 1.4,
        timeSec: 2.1,
        hitFlash: false,
        isEnraged: true,
        isFrenzy: type === 'melee',
        isFortified: type === 'siege',
        isSprint: type === 'wolf',
        healCasting: type === 'acolyte',
        slamTelegraph: type === 'roshan',
        isHexed: false,
        isDead: false,
      });
      assert.ok(drawOps >= 8, `${type} (aim=${aimAngle}) renders articulated isometric geometry`);
      assert.equal(
        scaleCalls.some(([, sy]) => sy < 0),
        false,
        `${type} keeps positive vertical scale`,
      );
      if (aimAngle === Math.PI) {
        assert.ok(
          scaleCalls.some(([sx, sy]) => sx === -1 && sy === 1),
          `${type} mirrors upright when facing left`,
        );
      }
    }
  }
});

test('hero selection optimization: tactical tags, wave counters, synergy insights, filtering, and pad coverage', () => {
  const svenTags = getHeroTacticalTags(HERO_BY_ID.storm_knight);
  assert.ok(svenTags.includes('aoe'));
  assert.ok(svenTags.includes('control'));
  assert.ok(svenTags.includes('pierce'));

  const cmTags = getHeroTacticalTags(HERO_BY_ID.crystal_maiden);
  assert.ok(cmTags.includes('true_sight'));
  assert.ok(cmTags.includes('control'));
  assert.ok(cmTags.includes('aoe'));

  // With Sven + Lina deployed and upcoming Night Stalker + Siege wave, Crystal Maiden triggers Duo Synergy (with Lina) + True Sight counter
  const cmInsight = evaluateHeroDraftContext(HERO_BY_ID.crystal_maiden, {
    gold: 200,
    deployedHeroIds: ['storm_knight', 'flame_weaver'],
    attributeCounts: { strength: 1, agility: 0, intelligence: 1, universal: 0 },
    nextWaveCreepTypes: ['wolf', 'siege'],
  });
  assert.equal(cmInsight.affordable, true);
  assert.ok(cmInsight.readySynergies.length >= 1, 'Crystal Maiden detects ready Duo Synergy with Lina');
  assert.ok(
    cmInsight.waveCounterReasons.some((r) => r.includes('True Sight')),
    'Crystal Maiden recommends True Sight counter vs Stalker',
  );
  assert.equal(cmInsight.nextAttrTierReached, 1, 'Advancing INT from 1 to 2 hits Tier I Resonance');

  const insightsByHeroId: Partial<Record<(typeof HERO_LIST)[number]['id'], HeroDraftInsight>> = {};
  for (const h of HERO_LIST) {
    insightsByHeroId[h.id] = evaluateHeroDraftContext(h, {
      gold: 130,
      deployedHeroIds: ['storm_knight'],
      attributeCounts: { strength: 1 },
      nextWaveCreepTypes: ['wolf'],
    });
  }

  const featuredSet = new Set(HERO_LIST.slice(0, 10).map((h) => h.id));
  const pinnedSet = new Set(['axe', 'enigma'] as const);

  const pinnedOnly = filterAndSortHeroes(HERO_LIST, {
    featuredIds: featuredSet,
    pinnedIds: new Set(pinnedSet),
    attrFilter: 'pinned',
    attackFilter: 'all',
    tacticalFilter: 'all',
    sortBy: 'default',
    search: '',
    insightsByHeroId,
  });
  assert.deepEqual(
    pinnedOnly.map((h) => h.id),
    ['axe', 'enigma'],
  );

  const trueSightAffordable = filterAndSortHeroes(HERO_LIST, {
    featuredIds: featuredSet,
    pinnedIds: new Set(),
    attrFilter: 'all',
    attackFilter: 'ranged',
    tacticalFilter: 'true_sight',
    sortBy: 'dps_per_gold',
    search: '',
    insightsByHeroId,
  });
  assert.ok(trueSightAffordable.length > 0);
  assert.ok(trueSightAffordable.every((h) => h.trueSight && h.attackType === 'ranged'));

  const synergyReady = filterAndSortHeroes(HERO_LIST, {
    featuredIds: featuredSet,
    pinnedIds: new Set(),
    attrFilter: 'all',
    attackFilter: 'all',
    tacticalFilter: 'synergy',
    sortBy: 'recommended',
    search: '',
    insightsByHeroId,
  });
  assert.ok(synergyReady.some((h) => h.id === 'earthwarden'));

  // Ultimate name search ("Black Hole" finds Enigma)
  const ultSearch = filterAndSortHeroes(HERO_LIST, {
    featuredIds: featuredSet,
    pinnedIds: new Set(),
    attrFilter: 'all',
    attackFilter: 'all',
    tacticalFilter: 'all',
    sortBy: 'default',
    search: 'black hole',
    insightsByHeroId,
  });
  assert.ok(ultSearch.some((h) => h.id === 'enigma'));

  // Lane coverage and Duo Synergy pad hints on Stage 1
  const svenPadCoverage = countCoveredLaneTiles(MAP_GRID, 2, 1, HERO_BY_ID.storm_knight.range);
  assert.ok(svenPadCoverage >= 2, 'Pad adjacent to lane covers lane tiles');

  const synergyHints = getSynergyPadHints(
    MAP_GRID,
    [{ heroId: 'storm_knight', col: 2, row: 1 }],
    'earthwarden',
  );
  assert.ok(synergyHints.size > 0, 'Finds buildable pads near Sven that activate Earthshaker synergy');
});

test('pro-rated XP upgrade discount, Shard/MoonShard sell refund, and engine upgrade spend', () => {
  const sven = HERO_BY_ID.storm_knight;
  const fullLv2 = getUpgradeCost(sven, 1)!;
  const xpNeeded = getXpForNextLevel(1)!;

  assert.equal(getProRatedUpgradeCost(sven, 1, 0), fullLv2);
  assert.equal(getProRatedUpgradeCost(sven, 3, 10), null);

  // At 50% XP toward Lv2, cost drops linearly (~62.5% of full cost, up to 75% discount max at 100% XP)
  const halfCost = getProRatedUpgradeCost(sven, 1, Math.floor(xpNeeded / 2))!;
  assert.ok(halfCost < fullLv2 && halfCost >= 15);

  // At >=100% XP, pro-rated cost hits max 75% discount or floor 15g
  const nearlyDoneCost = getProRatedUpgradeCost(sven, 1, xpNeeded)!;
  assert.equal(nearlyDoneCost, Math.max(15, Math.round(fullLv2 * 0.25)));

  // getSellValue preserves 3-arg compatibility & accounts for Shard/MoonShard
  const baseSell = getSellValue(sven, 1, []);
  const shardSell = getSellValue(sven, 1, [], false, true, false);
  const moonSell = getSellValue(sven, 3, [], true, true, true);
  assert.equal(shardSell - baseSell, Math.round(AGHANIM_SHARD_COST * 0.7));
  assert.ok(moonSell > shardSell);

  // Engine upgrade consumes gold using pro-rated cost & resets xp
  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.gold = 500;
  assert.equal(engine.tryDeployHero('storm_knight', 2, 1), true);
  const tower = engine.towers[0];
  tower.xp = Math.floor(xpNeeded * 0.8);
  const expectedCost = getProRatedUpgradeCost(sven, 1, tower.xp)!;
  assert.ok(expectedCost < fullLv2);
  const goldBefore = engine.gold;
  engine.selectTower(tower.id);
  assert.equal(engine.upgradeSelectedTower(), true);
  assert.equal(tower.level, 2);
  assert.equal(tower.xp, 0);
  assert.equal(goldBefore - engine.gold, expectedCost);
});

test('Aghanim Shard, Moon Shard night immunity, Support Auras, and Scaling Stacks affect stats & cache safely', () => {
  const sven = HERO_BY_ID.storm_knight;
  const drow = HERO_BY_ID.frost_ranger;

  // Shard kits specialize per hero archetype
  const svenShard = getHeroShardEffect(sven);
  assert.ok(svenShard.bonusSplashRadius > 0);
  const drowShard = getHeroShardEffect(drow);
  assert.equal(drowShard.grantTrueSight, true);

  // Nightfall (-10% RNG) is bypassed by Moon Shard (+35% SPD, +0.35 RNG) and cache differentiates keys
  const baseNight = calculateTowerStats(sven, 3, [], false, undefined, { isNightTime: true });
  const shardNight = calculateTowerStats(sven, 3, [], false, undefined, {
    isNightTime: true,
    hasShard: true,
  });
  const moonNight = calculateTowerStats(sven, 3, [], false, undefined, {
    isNightTime: true,
    hasShard: true,
    hasMoonShard: true,
  });
  assert.ok(shardNight.damage > baseNight.damage);
  assert.ok(shardNight.splashRadius > baseNight.splashRadius);
  assert.ok(moonNight.attackRate > shardNight.attackRate);
  assert.ok(moonNight.range > shardNight.range + 0.35, 'Moon Shard adds +0.35 RNG and removes -10% night penalty');

  // Scaling stacks: 1 per 8 kills + 1 per 2 ult casts, capped at MAX_SCALING_STACKS (15)
  assert.equal(getTowerScalingStacks({ kills: 0, ultCasts: 0 }), 0);
  assert.equal(getTowerScalingStacks({ kills: 16, ultCasts: 4 }), 4);
  assert.equal(getTowerScalingStacks({ kills: 200, ultCasts: 50 }), MAX_SCALING_STACKS);

  const zeroStacks = calculateTowerStats(drow, 1, [], false, undefined, { scalingStacks: 0 });
  const tenStacks = calculateTowerStats(drow, 1, [], false, undefined, { scalingStacks: 10 });
  assert.ok(tenStacks.damage > zeroStacks.damage);
  assert.ok(tenStacks.attackRate > zeroStacks.attackRate);

  // Support Auras: allies within SUPPORT_AURA_RADIUS (2.25) grant non-stacking attribute aura; distant allies do not
  const aurasNear = computeSupportAuras([
    { id: 1, heroId: 'storm_knight', col: 2, row: 1 }, // Strength Vanguard Aura
    { id: 2, heroId: 'frost_ranger', col: 3, row: 1 }, // Agility Precision Aura (dist = 1 <= 2.25)
    { id: 3, heroId: 'axe', col: 3, row: 2 }, // Another Strength near #2 -> should not double-stack Vanguard
    { id: 4, heroId: 'zeus', col: 10, row: 7 }, // Far away -> receives 0 aura
  ]);
  const drowAura = aurasNear.get(2)!;
  assert.deepEqual(drowAura.auraKinds, ['vanguard'], 'Receives Vanguard Aura without duplicate stacking');
  assert.equal(drowAura.bonusAttackSpeedPct, 0.1, 'Vanguard Aura grants +10% SPD without duplicate stacking');
  assert.equal(drowAura.bonusArmorPierce, 0.12, 'Vanguard Aura grants +12% Pierce');
  assert.equal(aurasNear.get(4), undefined, 'Out-of-range tower receives no support aura');

  // Engine integration: ultCasts increments on cast & getTowerSupportAura reflects nearby allies
  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.gold = 2000;
  engine.tryDeployHero('storm_knight', 2, 1);
  engine.tryDeployHero('frost_ranger', 3, 1);
  const tSven = engine.towers[0];
  const tDrow = engine.towers[1];
  assert.ok((engine.getTowerSupportAura(tSven.id)?.auraKinds.length ?? 0) >= 1);
  assert.ok((engine.getTowerSupportAura(tDrow.id)?.bonusArmorPierce ?? 0) >= 0.12);
  assert.equal(engine.castTowerUltimate(tSven.id), true);
  assert.equal(tSven.ultCasts, 1);

  engine.selectTower(tSven.id);
  assert.equal(engine.upgradeSelectedTowerShard(), true);
  assert.equal(tSven.hasShard, true);
  assert.equal(engine.consumeMoonShardOnSelectedTower(), false, 'Moon Shard requires Lv3');
  engine.upgradeSelectedTower(); // Lv2
  engine.upgradeSelectedTower(); // Lv3
  assert.equal(engine.consumeMoonShardOnSelectedTower(), true);
  assert.equal(tSven.hasMoonShard, true);
});

test('Tactical Blink, Suggested Next Item, and Batch Upgrade Shortcut work end-to-end', () => {
  // Suggested Next Item prioritizes Mythic recipe completion first
  const mythicPick = getSuggestedNextItem(HERO_BY_ID.storm_knight, ['crystalys']);
  assert.ok(mythicPick?.completesMythic, 'Suggests partner item that completes a Mythic forge');
  const fullPick = getSuggestedNextItem(HERO_BY_ID.storm_knight, ['crystalys', 'desolator']);
  assert.equal(fullPick, null);

  // Batch upgrade prioritizes lowest level / cheapest pro-rated upgrade
  const batchTarget = findBestBatchUpgradeTarget(
    [
      { id: 1, heroId: 'invoker', level: 2, xp: 0 },
      { id: 2, heroId: 'frost_ranger', level: 1, xp: 0 },
    ],
    150,
  );
  assert.equal(batchTarget?.towerId, 2);
  assert.equal(batchTarget?.nextLevel, 2);

  // Engine Tactical Blink: free 0g move within TACTICAL_BLINK_RADIUS, blocked outside, resets on startNextWave
  const engine = new GameEngine();
  engine.resetMatch(true);
  engine.gold = 600;
  assert.equal(engine.tryDeployHero('storm_knight', 2, 1), true);
  const sven = engine.towers[0];
  const goldAfterDeploy = engine.gold;

  // Attempt blink outside range (2,1) -> (12,7) fails
  engine.selectTower(sven.id);
  assert.equal(engine.beginTacticalBlink(sven.id), true);
  engine.handleTileClick(12, 7, 12.5, 7.5);
  assert.equal(sven.col, 2);
  assert.equal(sven.row, 1);

  // Blink to adjacent pad (3,1) within TACTICAL_BLINK_RADIUS succeeds for 0g
  assert.equal(engine.beginTacticalBlink(sven.id), true);
  engine.handleTileClick(3, 1, 3.5, 1.5);
  assert.equal(sven.col, 3);
  assert.equal(sven.row, 1);
  assert.equal(engine.gold, goldAfterDeploy, 'Tactical Blink costs 0g');
  assert.equal(sven.blinkUsedThisWave, true);
  assert.equal(engine.beginTacticalBlink(sven.id), false, 'Cannot blink twice in same wave');

  // Next wave resets Tactical Blink cooldown
  engine.startNextWave();
  assert.equal(sven.blinkUsedThisWave, false);
  assert.equal(engine.beginTacticalBlink(sven.id), true);

  // Batch upgrade shortcut upgrades deployed Lv1 hero directly
  engine.cancelActiveModes();
  assert.equal(engine.upgradeLowestReadyTower(), true);
  assert.equal(sven.level, 2);
});


















