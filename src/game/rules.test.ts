import test from 'node:test';
import assert from 'node:assert/strict';
import { HERO_BY_ID, MAP_GRID } from './data';
import {
  ACHIEVEMENT_BY_ID,
  createInitialCareerProgress,
  evaluateAchievements,
  formatAchievementProgress,
} from './achievements';
import {
  calculateDamageAfterArmor,
  calculateTowerStats,
  canAfford,
  checkOutcome,
  computeBoardViewport,
  createCreepInstance,
  createInitialGoldByWave,
  createWavePlan,
  getSellValue,
  getUpgradeCost,
  isTileBuildable,
  recordWaveGold,
} from './rules';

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
