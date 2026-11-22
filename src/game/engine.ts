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
  HERO_BY_ID,
  INITIAL_ANCIENT_HP,
  INITIAL_GOLD,
  ITEM_BY_ID,
  LANE_WAYPOINTS,
  MAP_GRID,
  SPELL_BY_ID,
  TOTAL_WAVES,
} from './data';
import {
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
} from './rules';
import type {
  Creep,
  FloatingText,
  GamePhase,
  HeroId,
  HudSnapshot,
  ItemId,
  Particle,
  Projectile,
  ShockwaveRing,
  SpellId,
  Tower,
  VisualArc,
  WaveGoldEntry,
  WaveSpawnEntry,
} from './types';

const PARTICLE_POOL_SIZE = 256;
const BEST_SCORE_KEY = 'dota_defense_td_best_score';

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
  public kills = 0;
  public score = 0;
  public bestScore = 0;
  public speedMultiplier: 1 | 2 = 1;
  public muted = false;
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

  public hitstopTimer = 0;
  public trauma = 0;
  public statusMessage: string | null = null;
  private statusMessageTimer = 0;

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
    }
  }

  public resetMatch(startImmediately: boolean) {
    this.gold = INITIAL_GOLD;
    this.ancientHp = INITIAL_ANCIENT_HP;
    this.wave = 0;
    this.endlessMode = false;
    this.waveActive = false;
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
      this.floatingTexts.length > 0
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
    this.setStatus('Endless Defense Engaged · Push to Wave 20!', 2.8);
    return true;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    gameAudio.setMuted(this.muted);
    return this.muted;
  }

  public toggleSpeed(): 1 | 2 {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
    return this.speedMultiplier;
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
          this.damageCreep(creep, def.damage, true, null);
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
          this.damageCreep(creep, def.damage, false, null);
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
      items: [],
      cooldown: 0,
      angle: 0,
      recoil: 0,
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
    tower.level = (tower.level + 1) as 2 | 3;
    this.emitParticles(tower.col + 0.5, tower.row + 0.5, '#fbbf24', 16, 2.5);
    gameAudio.playUpgrade();
    this.setStatus(`${hero.name} ascended to Level ${tower.level}!`);
    if (tower.level === 3 && !this.careerProgress.hasAscendedHero) {
      this.careerProgress.hasAscendedHero = true;
      this.evaluateAndPersistAchievements(true);
    }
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

  public startNextWave(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.waveActive || (!this.endlessMode && this.wave >= TOTAL_WAVES)) return false;

    this.wave += 1;
    this.waveActive = true;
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
        ? `Wave ${this.wave}: Roshan Approaches!`
        : `Wave ${this.wave} Incoming`,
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
      const clearBonus = 30 + this.wave * 8;
      this.gold += clearBonus;
      this.score += clearBonus * 2;
      this.careerProgress.lifetimeGoldEarned += clearBonus;
      recordWaveGold(this.goldByWave, this.wave, 'bonus', clearBonus);
      gameAudio.playGold();
      this.evaluateAndPersistAchievements(true);
      if (this.endlessMode || this.wave < TOTAL_WAVES) {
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

      // Acquire furthest-along-lane target inside range
      let bestTarget: Creep | null = null;
      let bestProgress = -1;
      for (const creep of this.creeps) {
        if (creep.dead || creep.reachedEnd) continue;
        const dist = Math.hypot(creep.x - tx, creep.y - ty);
        if (dist <= stats.range) {
          const progress = creep.waypointIdx * 100 - dist;
          if (progress > bestProgress) {
            bestProgress = progress;
            bestTarget = creep;
          }
        }
      }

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
            speed: tower.heroId === 'frost_ranger' ? 10.5 : 8.2,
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
          const falloff = creep.id === directTarget?.id ? 1 : 0.72;
          this.applyHitToCreep(creep, p, Math.round(p.damage * falloff), tower);
        }
      }
    } else if (directTarget && !directTarget.dead) {
      this.emitParticles(directTarget.x, directTarget.y, p.color, 6, 1.8);
      this.applyHitToCreep(directTarget, p, p.damage, tower);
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
        this.damageCreep(nextCreep, p.chainDamage, false, tower);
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
    this.damageCreep(creep, finalDmg, p.isCrit, tower);
  }

  private damageCreep(
    creep: Creep,
    amount: number,
    isCrit: boolean,
    tower: Tower | null,
  ) {
    if (creep.dead) return;
    creep.hp -= amount;
    creep.hitFlashTimer = 0.06;
    if (tower) tower.totalDamage += amount;

    this.floatingTexts.push({
      x: creep.x + (Math.random() - 0.5) * 0.2,
      y: creep.y - 0.25,
      text: isCrit ? `${amount}!` : `${amount}`,
      color: isCrit ? '#fbbf24' : '#f8fafc',
      life: 0.55,
      maxLife: 0.55,
      scale: isCrit ? 1.25 : 1,
    });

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
      if (tower) tower.kills += 1;
      this.evaluateAndPersistAchievements(this.careerProgress.lifetimeKills % 10 === 0);

      if (creep.type === 'roshan') {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
        this.trauma = Math.min(1, this.trauma + 0.45);
        this.emitParticles(creep.x, creep.y, '#fbbf24', 26, 3.8);
      } else {
        this.emitParticles(creep.x, creep.y, '#ef4444', 10, 2.2);
      }
      this.floatingTexts.push({
        x: creep.x,
        y: creep.y - 0.42,
        text: `+${creep.bounty}g`,
        color: '#facc15',
        life: 0.75,
        maxLife: 0.75,
        scale: 1,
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
      ft.y -= dt * 0.65;
      if (ft.life <= 0) {
        const last = this.floatingTexts.pop()!;
        if (i < this.floatingTexts.length) this.floatingTexts[i] = last;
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

    return {
      phase: this.phase,
      gold: Math.round(this.gold),
      ancientHp: Math.round(this.ancientHp),
      maxAncientHp: this.maxAncientHp,
      wave: this.wave,
      totalWaves: this.endlessMode ? Math.max(20, this.wave) : TOTAL_WAVES,
      endlessMode: this.endlessMode,
      waveActive: this.waveActive,
      creepsRemaining: livingCreeps + this.pendingSpawns.length,
      kills: this.kills,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      speedMultiplier: this.speedMultiplier,
      muted: this.muted,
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
      goldByWave: this.goldByWave.map((entry) => ({ ...entry })),
      careerProgress: { ...this.careerProgress },
      unlockedAchievements: { ...this.unlockedAchievements },
    };
  }
}
