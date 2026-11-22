import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { HERO_BY_ID, HERO_LIST, INTER_WAVE_COUNTDOWN_SECONDS, MAP_GRID } from './data';
import {
  ACHIEVEMENT_BY_ID,
  createInitialCareerProgress,
  evaluateAchievements,
  formatAchievementProgress,
} from './achievements';
import { buildLevelUpNotes, gameAudio } from './audio';
import { GameEngine, TACTICAL_PING_DURATION_SECONDS } from './engine';
import { resolveMusicTrack } from './music';
import {
  applyHeroXpGain,
  calculateDamageAfterArmor,
  calculateHeroDps,
  calculateTowerStats,
  canAfford,
  checkOutcome,
  computeBoardViewport,
  createCreepInstance,
  createInitialGoldByWave,
  createWavePlan,
  getNextWavePreview,
  getSellValue,
  getUpgradeCost,
  getXpForNextLevel,
  isTileBuildable,
  recordWaveGold,
  scaleCreepBounty,
  scaleWaveClearBonus,
  selectTowerTarget,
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

  const hitOverlays = engine.floatingTexts.filter((ft) => ft.kind !== 'gold');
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
    engine.floatingTexts.filter((ft) => ft.kind !== 'gold').length,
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

test('roster features 10 canonical Dota 2 heroes with unique hotkeys and innate hero abilities', () => {
  assert.equal(HERO_LIST.length, 10);

  const expectedNames = [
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
    HERO_LIST.map((h) => h.name),
    expectedNames,
  );
  assert.deepEqual(
    HERO_LIST.map((h) => h.hotkey),
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  );

  for (const hero of HERO_LIST) {
    assert.ok(hero.portraitSrc.startsWith('/src/assets/images/hero_'));
    assert.ok(hero.portraitSrc.endsWith('_official.png'));
    const diskPath = path.resolve(process.cwd(), hero.portraitSrc.slice(1));
    assert.ok(fs.existsSync(diskPath), `Missing official portrait asset: ${diskPath}`);
    assert.ok(fs.statSync(diskPath).size > 1024, `Official portrait asset is too small: ${diskPath}`);
    assert.ok(hero.damage > 0 && hero.range > 0 && hero.attackRate > 0);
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





