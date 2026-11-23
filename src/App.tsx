import { useCallback, useEffect, useRef, useState } from 'react';
import { AchievementsModal } from './components/AchievementsModal';
import {
  AchievementToastOverlay,
  type ActiveAchievementToast,
} from './components/AchievementToastOverlay';
import { AnalyticsSandboxModal } from './components/AnalyticsSandboxModal';
import { ArcaneForgeModal } from './components/ArcaneForgeModal';
import { BattleHud } from './components/BattleHud';
import { DireBestiaryModal } from './components/DireBestiaryModal';
import { MapWorkshopModal } from './components/MapWorkshopModal';
import { MasteryModal } from './components/MasteryModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OutcomeModal } from './components/OutcomeModal';
import { PerkDraftModal } from './components/PerkDraftModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { ACHIEVEMENT_CATALOG, type AchievementId } from './game/achievements';
import { gameAudio } from './game/audio';
import {
  CREEP_BASE_STATS,
  DEFAULT_STAGE_ID,
  GAME_MODE_BY_ID,
  GRID_COLS,
  GRID_ROWS,
  HERO_BY_ID,
  HERO_LIST,
  resolveStageId,
  STAGE_BY_ID,
} from './game/data';
import { GameEngine } from './game/engine';
import { ambientMusic } from './game/music';
import { computeBoardViewport, renderBattlefield } from './game/renderer';
import { CUSTOM_STAGE_LIST } from './game/stages';
import type {
  AudioSettings,
  ChallengeMutatorId,
  CreepType,
  DifficultyLevel,
  GameModeId,
  HeroId,
  HudSnapshot,
  ItemId,
  MasteryId,
  MercenarySendId,
  PerkId,
  SpellId,
  StageId,
  TalentBranchChoice,
  TargetPriority,
  UpgradeRangePreview,
} from './game/types';

function mapPhaseToBodyState(phase: HudSnapshot['phase']): string {
  if (phase === 'victory' || phase === 'gameover') return 'gameover';
  return phase;
}

function computeHudDigest(engine: GameEngine): string {
  const sel = engine.getTowerById(engine.selectedTowerId);
  const cdQ = engine.spellCooldowns.laguna > 0 ? engine.spellCooldowns.laguna.toFixed(1) : '0';
  const cdW = engine.spellCooldowns.frost_nova > 0 ? engine.spellCooldowns.frost_nova.toFixed(1) : '0';
  const cdE = engine.spellCooldowns.glyph > 0 ? engine.spellCooldowns.glyph.toFixed(1) : '0';
  const cdF = engine.spellCooldowns.voodoo_hex > 0 ? engine.spellCooldowns.voodoo_hex.toFixed(1) : '0';
  const glyphOn = engine.glyphActiveTimer > 0 ? 1 : 0;
  const selSilenced = sel && sel.disabledTimer > 0 ? 1 : 0;
  const unlockedCount = Object.keys(engine.unlockedAchievements).length;
  const nextWaveCd = engine.nextWaveTimer > 0 ? engine.nextWaveTimer.toFixed(1) : '0';
  const selXp = sel?.xp ?? 0;
  const selLvlUp = sel && sel.levelUpTimer > 0 ? 1 : 0;
  const recentLvlUp = engine.recentLevelUp
    ? `${engine.recentLevelUp.towerId}:${engine.recentLevelUp.newLevel}`
    : '';
  let pingDigest = '';
  if (engine.tacticalPings.length > 0) {
    for (let i = 0; i < engine.tacticalPings.length; i++) {
      const p = engine.tacticalPings[i];
      pingDigest += `${i > 0 ? ',' : ''}${p.id}:${Math.ceil(p.life)}`;
    }
  }
  const elapsedWhole = Math.round(engine.elapsedSeconds);
  const masteryDigest = `${engine.masteryShards}:${engine.masteryRanks.combat_training},${engine.masteryRanks.eagle_eye},${engine.masteryRanks.treasury_interest},${engine.masteryRanks.war_chest},${engine.masteryRanks.arcane_cdr},${engine.masteryRanks.elemental_combo}`;
  const { musicEnabled, musicVolume, musicTrack, sfxEnabled } = engine.audioSettings;
  const runeDigest = `${Math.ceil(engine.activeRuneBuffs.doubleDamage)},${Math.ceil(engine.activeRuneBuffs.haste)},${Math.ceil(engine.activeRuneBuffs.arcane)}`;
  const selCreep =
    engine.selectedCreepId !== null
      ? engine.creeps.find((c) => c.id === engine.selectedCreepId && !c.dead) ?? null
      : null;
  const roshanSlamming = engine.creeps.some(
    (c) => !c.dead && c.type === 'roshan' && c.slamTelegraphTimer > 0,
  )
    ? 1
    : 0;
  const selCreepDigest = selCreep
    ? `${selCreep.id}:${Math.round(selCreep.hp)}:${Math.round(selCreep.shieldHp)}:${Math.round(selCreep.armorShred)}:${selCreep.fortifyTimer > 0 ? 1 : 0}:${selCreep.frenzyTimer > 0 ? 1 : 0}:${selCreep.hexTimer.toFixed(1)}:${selCreep.stunTimer.toFixed(1)}:${selCreep.slowTimer > 0 ? 1 : 0}:${(selCreep.poisonTimer ?? 0).toFixed(1)}:${selCreep.slamTelegraphTimer.toFixed(1)}`
    : '';
  const extraDigest = [
    engine.choppedTrees.size,
    engine.mazeBarricades.length,
    engine.placingBarricadeMode ? 1 : 0,
    engine.activeMutators.join(','),
    engine.caravanCount,
    engine.mercenarySendCooldown.toFixed(1),
    engine.guardians.length,
    engine.mapRunes.length,
    engine.roshanDrops.length,
    engine.aegisCharges,
    engine.activePerks.join(','),
    engine.pendingPerkChoices?.join(',') ?? '',
    engine.enrageNextWave ? 1 : 0,
    engine.sandboxMode ? 1 : 0,
    engine.isNightActive() ? 1 : 0,
    engine.reducedMotion ? 1 : 0,
    engine.colorblindMode ? 1 : 0,
    engine.favoriteStages.length,
    engine.savedRunSummary?.savedAt ?? 0,
    sel?.talentLv2 ?? '',
    sel?.talentLv3 ?? '',
    sel ? sel.ultCooldown.toFixed(1) : '',
    sel?.ultAutoCast ? 1 : 0,
    sel?.isParagon ? 1 : 0,
    sel?.hasScepter ? 1 : 0,
    sel?.hasShard ? 1 : 0,
    sel?.hasMoonShard ? 1 : 0,
    sel?.ultCasts ?? 0,
    sel?.blinkUsedThisWave ? 1 : 0,
    engine.towers.reduce((sum, t) => sum + t.level * 100 + Math.floor(t.xp / 20), 0),
    `${engine.attributeResonanceCounts.strength},${engine.attributeResonanceCounts.agility},${engine.attributeResonanceCounts.intelligence},${engine.attributeResonanceCounts.universal}`,
    engine.relocatingTowerId ?? '',
    engine.tacticalBlinkTowerId ?? '',
    engine.choppingTreeMode ? 1 : 0,
    engine.summoningVanguardMode ? 1 : 0,
    engine.transferringItemSlot ? `${engine.transferringItemSlot.towerId}:${engine.transferringItemSlot.slotIdx}` : '',
    engine.vanguardCooldown.toFixed(1),
    CUSTOM_STAGE_LIST.length,
    runeDigest,
    roshanSlamming,
    selCreepDigest,
  ].join('|');
  return `${engine.phase}|${engine.stageId}|${engine.gameMode}|${engine.autoWave ? 1 : 0}|${masteryDigest}|${elapsedWhole}|${engine.gold}|${engine.totalEarnedGold}|${engine.ancientHp}|${engine.maxAncientHp}|${engine.earnedStars}|${engine.wave}|${engine.endlessMode ? 1 : 0}|${engine.waveActive}|${nextWaveCd}|${engine.livingCreepCount}|${engine.bossHpDigest}|${engine.bossArmorShred}|${engine.kills}|${engine.careerProgress.lifetimeKills}|${unlockedCount}|${engine.towers.length}|${engine.selectedTowerId}|${sel?.level ?? 0}|${selXp}|${selLvlUp}|${selSilenced}|${recentLvlUp}|${pingDigest}|${sel?.targetPriority ?? ''}|${sel?.items.join(',') ?? ''}|${sel?.kills ?? 0}|${Math.round(sel?.totalDamage ?? 0)}|${engine.selectedBuildHero}|${engine.targetingSpell}|${engine.speedMultiplier}|${engine.difficulty}|${engine.muted}|${engine.showDamageNumbers ? 1 : 0}|${musicEnabled ? 1 : 0}|${musicVolume.toFixed(2)}|${musicTrack}|${sfxEnabled ? 1 : 0}|${cdQ}|${cdW}|${cdE}|${cdF}|${glyphOn}|${engine.statusMessage ?? ''}|${extraDigest}`;
}

export default function App() {
  const engineRef = useRef<GameEngine | null>(null);
  if (!engineRef.current) {
    const engine = new GameEngine();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const resolvedStage = resolveStageId(params.get('stage'));
      if (resolvedStage && resolvedStage in STAGE_BY_ID) {
        engine.setStage(resolvedStage);
      }
      const modeParam = params.get('mode') as GameModeId | null;
      if (modeParam && modeParam in GAME_MODE_BY_ID) {
        engine.setGameMode(modeParam);
      }
      if (params.get('autostart') === '1') {
        engine.resetMatch(true);
      }
    }
    engineRef.current = engine;
  }

  const [hud, setHud] = useState<HudSnapshot>(() =>
    engineRef.current!.getHudSnapshot(),
  );
  const [forgeOpen, setForgeOpen] = useState(false);
  const [masteryOpen, setMasteryOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [bestiaryOpen, setBestiaryOpen] = useState(false);
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [achievementToasts, setAchievementToasts] = useState<ActiveAchievementToast[]>([]);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [customPortraits, setCustomPortraits] = useState<
    Partial<Record<HeroId, string>>
  >({});

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardMetricsRef = useRef<{
    left: number;
    top: number;
    width: number;
    height: number;
    collapsed: boolean;
    vp: ReturnType<typeof computeBoardViewport>;
  } | null>(null);
  const portraitCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const forgeOpenRef = useRef(forgeOpen);
  forgeOpenRef.current = forgeOpen;
  const masteryOpenRef = useRef(masteryOpen);
  masteryOpenRef.current = masteryOpen;
  const achievementsOpenRef = useRef(achievementsOpen);
  achievementsOpenRef.current = achievementsOpen;
  const settingsOpenRef = useRef(settingsOpen);
  settingsOpenRef.current = settingsOpen;
  const analyticsOpenRef = useRef(analyticsOpen);
  analyticsOpenRef.current = analyticsOpen;
  const bestiaryOpenRef = useRef(bestiaryOpen);
  bestiaryOpenRef.current = bestiaryOpen;
  const workshopOpenRef = useRef(workshopOpen);
  workshopOpenRef.current = workshopOpen;
  const pausedBySettingsRef = useRef(false);
  const pausedByForgeRef = useRef(false);
  const hudCollapsedRef = useRef(hudCollapsed);
  const needsStaticRedrawRef = useRef(true);
  const seenUnlockedRef = useRef<Set<AchievementId>>(
    new Set(Object.keys(engineRef.current!.unlockedAchievements) as AchievementId[]),
  );
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  if (hudCollapsedRef.current !== hudCollapsed) {
    hudCollapsedRef.current = hudCollapsed;
    needsStaticRedrawRef.current = true;
    boardMetricsRef.current = null;
  }

  const syncHud = useCallback(() => {
    const engine = engineRef.current!;
    const snap = engine.getHudSnapshot();
    document.body.dataset.state = mapPhaseToBodyState(snap.phase);
    needsStaticRedrawRef.current = true;
    setHud(snap);
  }, []);

  // Sync body state on mount and clean up pending toast timers on unmount
  useEffect(() => {
    document.body.dataset.state = mapPhaseToBodyState(engineRef.current!.phase);
    const timers = toastTimersRef.current;
    return () => {
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  const dismissAchievementToast = useCallback((uid: string) => {
    const existing = toastTimersRef.current.get(uid);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      toastTimersRef.current.delete(uid);
    }
    setAchievementToasts((prev) => prev.filter((t) => t.uid !== uid));
  }, []);

  // Watch unlocked achievements and trigger screen notification overlay on new unlocks
  useEffect(() => {
    const ids = Object.keys(hud.unlockedAchievements) as AchievementId[];
    const fresh: ActiveAchievementToast[] = [];
    for (const id of ids) {
      if (!seenUnlockedRef.current.has(id)) {
        seenUnlockedRef.current.add(id);
        fresh.push({ uid: `${id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, id });
      }
    }
    if (fresh.length === 0) return;

    setAchievementToasts((prev) => [...prev, ...fresh]);
    for (const item of fresh) {
      const timerId = window.setTimeout(() => {
        toastTimersRef.current.delete(item.uid);
        setAchievementToasts((prev) => prev.filter((t) => t.uid !== item.uid));
      }, 4800);
      toastTimersRef.current.set(item.uid, timerId);
    }
  }, [hud.unlockedAchievements]);

  // Preload default hero & Dire creep portraits into canvas/browser image cache
  useEffect(() => {
    for (const hero of HERO_LIST) {
      if (hero.portraitSrc && !portraitCacheRef.current.has(hero.portraitSrc)) {
        const img = new Image();
        img.src = hero.portraitSrc;
        portraitCacheRef.current.set(hero.portraitSrc, img);
      }
    }
    for (const creep of Object.values(CREEP_BASE_STATS)) {
      if (creep.portraitSrc && !portraitCacheRef.current.has(creep.portraitSrc)) {
        const img = new Image();
        img.src = creep.portraitSrc;
        portraitCacheRef.current.set(creep.portraitSrc, img);
      }
    }
  }, []);

  // Equip custom forged artwork on a hero and update canvas image cache
  const handleEquipPortrait = useCallback(
    (heroId: HeroId, dataUrl: string) => {
      const img = new Image();
      img.src = dataUrl;
      portraitCacheRef.current.set(dataUrl, img);
      const baseSrc = HERO_BY_ID[heroId].portraitSrc;
      if (baseSrc) {
        portraitCacheRef.current.set(baseSrc, img);
      }
      needsStaticRedrawRef.current = true;
      setCustomPortraits((prev) => ({ ...prev, [heroId]: dataUrl }));
    },
    [],
  );

  const handleStartBattle = useCallback(() => {
    const engine = engineRef.current!;
    gameAudio.unlock();
    pausedBySettingsRef.current = false;
    engine.resetMatch(true);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    canvasRef.current?.focus();
    syncHud();
  }, [syncHud]);

  const handlePauseToggle = useCallback(() => {
    const engine = engineRef.current!;
    pausedBySettingsRef.current = false;
    if (engine.phase === 'playing') {
      engine.phase = 'paused';
    } else if (engine.phase === 'paused') {
      engine.phase = 'playing';
      canvasRef.current?.focus();
    }
    syncHud();
  }, [syncHud]);

  const handleOpenForge = useCallback(() => {
    const engine = engineRef.current!;
    if (engine.phase === 'playing') {
      engine.phase = 'paused';
      pausedByForgeRef.current = true;
      syncHud();
    } else {
      pausedByForgeRef.current = false;
    }
    setForgeOpen(true);
  }, [syncHud]);

  const handleCloseForge = useCallback(() => {
    const engine = engineRef.current!;
    setForgeOpen(false);
    if (pausedByForgeRef.current && engine.phase === 'paused') {
      pausedByForgeRef.current = false;
      engine.phase = 'playing';
      canvasRef.current?.focus();
      syncHud();
    } else {
      pausedByForgeRef.current = false;
    }
  }, [syncHud]);

  const handleOpenSettings = useCallback(() => {
    const engine = engineRef.current!;
    gameAudio.unlock();
    if (engine.phase === 'playing') {
      engine.phase = 'paused';
      pausedBySettingsRef.current = true;
      syncHud();
    } else {
      pausedBySettingsRef.current = false;
    }
    setSettingsOpen(true);
  }, [syncHud]);

  const handleCloseSettings = useCallback(() => {
    const engine = engineRef.current!;
    setSettingsOpen(false);
    if (pausedBySettingsRef.current && engine.phase === 'paused') {
      pausedBySettingsRef.current = false;
      engine.phase = 'playing';
      canvasRef.current?.focus();
      syncHud();
    } else {
      pausedBySettingsRef.current = false;
    }
  }, [syncHud]);

  const handleUpdateAudioSettings = useCallback(
    (patch: Partial<AudioSettings>) => {
      gameAudio.unlock();
      engineRef.current!.updateAudioSettings(patch);
      syncHud();
    },
    [syncHud],
  );

  const handleChangeDifficulty = useCallback(
    (difficulty: DifficultyLevel) => {
      engineRef.current!.setDifficulty(difficulty);
      syncHud();
    },
    [syncHud],
  );

  const handleSelectStage = useCallback(
    (stageId: StageId, restartImmediately?: boolean) => {
      const engine = engineRef.current!;
      const shouldRestart =
        restartImmediately !== undefined
          ? restartImmediately
          : engine.phase === 'playing' || engine.phase === 'paused';
      if (shouldRestart) {
        pausedBySettingsRef.current = false;
        setSettingsOpen(false);
        engine.setStage(stageId, true);
        canvasRef.current?.focus();
      } else {
        engine.setStage(stageId);
      }
      syncHud();
    },
    [syncHud],
  );

  const handleSelectGameMode = useCallback(
    (modeId: GameModeId, restartImmediately?: boolean) => {
      const engine = engineRef.current!;
      const shouldRestart =
        restartImmediately !== undefined
          ? restartImmediately
          : engine.phase === 'playing' || engine.phase === 'paused';
      if (shouldRestart) {
        pausedBySettingsRef.current = false;
        setSettingsOpen(false);
        engine.setGameMode(modeId, true);
        canvasRef.current?.focus();
      } else {
        engine.setGameMode(modeId);
      }
      syncHud();
    },
    [syncHud],
  );

  // Sync ambient background music loop with gameplay state & settings
  useEffect(() => {
    const shouldPlay =
      !hud.muted &&
      hud.audioSettings.musicEnabled &&
      (hud.phase === 'playing' || hud.phase === 'paused' || settingsOpen);

    const syncMusic = () => {
      ambientMusic.sync({
        shouldPlay,
        ducked: hud.phase === 'paused' && !settingsOpen,
        trackId: hud.audioSettings.musicTrack,
        volume: hud.audioSettings.musicVolume,
        wave: hud.wave,
        waveActive: hud.waveActive,
      });
    };

    syncMusic();

    if (!shouldPlay) return;

    const unlockAndSync = () => {
      const ctx = gameAudio.unlock();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().then(syncMusic).catch(() => {});
      } else {
        syncMusic();
      }
    };

    window.addEventListener('pointerdown', unlockAndSync, { passive: true });
    window.addEventListener('keydown', unlockAndSync);
    return () => {
      window.removeEventListener('pointerdown', unlockAndSync);
      window.removeEventListener('keydown', unlockAndSync);
    };
  }, [
    hud.muted,
    hud.audioSettings.musicEnabled,
    hud.audioSettings.musicVolume,
    hud.audioSettings.musicTrack,
    hud.phase,
    hud.wave,
    hud.waveActive,
    settingsOpen,
  ]);

  useEffect(() => {
    return () => {
      ambientMusic.stop();
    };
  }, []);

  // Main 60Hz simulation & canvas render loop (mounted once)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const parent = canvas.parentElement;
      width = Math.max(1, Math.round(parent?.clientWidth || window.innerWidth));
      height = Math.max(1, Math.round(parent?.clientHeight || window.innerHeight));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rect = canvas.getBoundingClientRect();
      boardMetricsRef.current = {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        collapsed: hudCollapsedRef.current,
        vp: computeBoardViewport(rect.width, rect.height, hudCollapsedRef.current),
      };
      needsStaticRedrawRef.current = true;
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(document.documentElement);
    if (canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('orientationchange', resizeCanvas);
    window.visualViewport?.addEventListener('resize', resizeCanvas);

    let rafId = 0;
    let lastTime = performance.now();
    let lastDrawTime = 0;
    let lastKeyDigest = '';
    let lastRenderedPhase = '';

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      const engine = engineRef.current!;
      const isPlaying = engine.phase === 'playing';
      const hasVfx = engine.hasActiveVisualEffects();
      const hasCombatMotion =
        engine.waveActive ||
        engine.creeps.length > 0 ||
        engine.projectiles.length > 0 ||
        hasVfx;

      if (isPlaying || hasVfx || engine.statusMessage !== null) {
        engine.step(rawDt);
      }

      const drawInterval = hasCombatMotion ? 32 : 280;
      const needsRedraw =
        needsStaticRedrawRef.current ||
        engine.phase !== lastRenderedPhase ||
        (isPlaying && (now - lastDrawTime >= drawInterval || hasVfx));

      if (needsRedraw) {
        lastDrawTime = now;
        lastRenderedPhase = engine.phase;
        needsStaticRedrawRef.current = false;
        if (engine.phase !== 'title') {
          renderBattlefield(
            ctx,
            engine,
            width,
            height,
            now / 1000,
            portraitCacheRef.current,
            hudCollapsedRef.current,
          );
        }
      }

      const digest = computeHudDigest(engine);
      if (digest !== lastKeyDigest) {
        lastKeyDigest = digest;
        const snap = engine.getHudSnapshot();
        document.body.dataset.state = mapPhaseToBodyState(snap.phase);
        setHud(snap);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('orientationchange', resizeCanvas);
      window.visualViewport?.removeEventListener('resize', resizeCanvas);
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (forgeOpenRef.current) {
        if (e.key === 'Escape') {
          handleCloseForge();
        }
        return;
      }

      if (masteryOpenRef.current) {
        if (e.key === 'Escape') {
          setMasteryOpen(false);
        }
        return;
      }

      if (achievementsOpenRef.current) {
        if (e.key === 'Escape') {
          setAchievementsOpen(false);
        }
        return;
      }

      if (analyticsOpenRef.current) {
        if (e.key === 'Escape') {
          setAnalyticsOpen(false);
        }
        return;
      }

      if (bestiaryOpenRef.current) {
        if (e.key === 'Escape') {
          setBestiaryOpen(false);
        }
        return;
      }

      if (workshopOpenRef.current) {
        if (e.key === 'Escape') {
          setWorkshopOpen(false);
        }
        return;
      }

      if (settingsOpenRef.current) {
        if (e.key === 'Escape') {
          handleCloseSettings();
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      const engine = engineRef.current!;

      if (engine.pendingPerkChoices && engine.pendingPerkChoices.length > 0) {
        return;
      }

      if (engine.phase === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartBattle();
        }
        return;
      }

      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (e.key === 'Escape' && engine.hasPendingInteractiveMode()) {
          engine.cancelActiveModes();
          syncHud();
          return;
        }
        if (e.key === 'Escape' && engine.selectedCreepId !== null) {
          engine.selectCreep(null);
          syncHud();
          return;
        }
        if (engine.phase === 'playing' || engine.phase === 'paused') {
          e.preventDefault();
          handlePauseToggle();
        }
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        engine.toggleMute();
        syncHud();
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        setHudCollapsed((prev) => !prev);
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        handleStartBattle();
        return;
      }

      if (engine.phase !== 'playing') return;

      const hotkeyHero = HERO_LIST.find((h) => h.hotkey !== '' && h.hotkey === e.key);
      if (hotkeyHero) {
        engine.selectHeroToBuild(hotkeyHero.id);
        syncHud();
      } else if (e.key === 'q' || e.key === 'Q') {
        engine.beginSpellTargeting('laguna');
        syncHud();
      } else if (e.key === 'w' || e.key === 'W') {
        engine.beginSpellTargeting('frost_nova');
        syncHud();
      } else if (e.key === 'e' || e.key === 'E') {
        engine.beginSpellTargeting('glyph');
        syncHud();
      } else if (e.key === 'f' || e.key === 'F') {
        engine.beginSpellTargeting('voodoo_hex');
        syncHud();
      } else if ((e.key === 'u' || e.key === 'U') && engine.selectedTowerId !== null) {
        engine.castTowerUltimate(engine.selectedTowerId);
        syncHud();
      } else if ((e.key === 'g' || e.key === 'G') && e.shiftKey) {
        engine.upgradeLowestReadyTower();
        syncHud();
      } else if ((e.key === 'g' || e.key === 'G') && engine.selectedTowerId !== null) {
        const selected = engine.getTowerById(engine.selectedTowerId);
        if (selected) {
          if (selected.level < 3) {
            engine.upgradeSelectedTower();
          } else if (!selected.isParagon) {
            engine.ascendSelectedTowerToParagon();
          }
          syncHud();
        }
      } else if ((e.key === 's' || e.key === 'S') && engine.selectedTowerId !== null) {
        engine.upgradeSelectedTowerScepter();
        syncHud();
      } else if (e.key === 'Tab' && engine.selectedTowerId !== null && engine.towers.length > 0) {
        e.preventDefault();
        engine.cycleSelectedTower(e.shiftKey ? -1 : 1);
        syncHud();
      } else if ((e.key === 't' || e.key === 'T') && engine.selectedTowerId !== null) {
        engine.cycleSelectedTowerPriority();
        syncHud();
      } else if (e.key === 'a' || e.key === 'A') {
        engine.toggleAutoWave();
        syncHud();
      } else if (e.key === ' ') {
        e.preventDefault();
        engine.startNextWave();
        syncHud();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCloseForge, handleCloseSettings, handlePauseToggle, handleStartBattle, syncHud]);

  const screenToTile = useCallback((clientX: number, clientY: number) => {
    let metrics = boardMetricsRef.current;
    const collapsed = hudCollapsedRef.current;
    if (!metrics || metrics.collapsed !== collapsed) {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      metrics = {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        collapsed,
        vp: computeBoardViewport(rect.width, rect.height, collapsed),
      };
      boardMetricsRef.current = metrics;
    }
    const x = clientX - metrics.left;
    const y = clientY - metrics.top;
    const { vp } = metrics;
    const exactX = (x - vp.offsetX) / vp.tileSize;
    const exactY = (y - vp.offsetY) / vp.tileSize;
    const col = Math.floor(exactX);
    const row = Math.floor(exactY);
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) {
      return null;
    }
    return { col, row, exactX, exactY };
  }, []);

  const handleToggleHudCollapsed = useCallback(() => {
    setHudCollapsed((prev) => !prev);
  }, []);

  const handleSelectBuildHero = useCallback(
    (heroId: HeroId | null) => {
      engineRef.current!.selectHeroToBuild(heroId);
      syncHud();
    },
    [syncHud],
  );

  const handleSelectSpell = useCallback(
    (spellId: SpellId) => {
      engineRef.current!.beginSpellTargeting(spellId);
      syncHud();
    },
    [syncHud],
  );

  const handleStartWave = useCallback(() => {
    engineRef.current!.startNextWave();
    syncHud();
  }, [syncHud]);

  const handleToggleAutoWave = useCallback(() => {
    engineRef.current!.toggleAutoWave();
    syncHud();
  }, [syncHud]);

  const handleToggleSpeed = useCallback(() => {
    engineRef.current!.toggleSpeed();
    syncHud();
  }, [syncHud]);

  const handleToggleMute = useCallback(() => {
    engineRef.current!.toggleMute();
    syncHud();
  }, [syncHud]);

  const handleToggleDamageNumbers = useCallback(() => {
    engineRef.current!.setShowDamageNumbers(!engineRef.current!.showDamageNumbers);
    syncHud();
  }, [syncHud]);

  const handleUpgradeTower = useCallback(() => {
    engineRef.current!.upgradeSelectedTower();
    syncHud();
  }, [syncHud]);

  const handleUpgradeLowestReadyHero = useCallback(() => {
    engineRef.current!.upgradeLowestReadyTower();
    syncHud();
  }, [syncHud]);

  const handleUpgradeScepter = useCallback(() => {
    engineRef.current!.upgradeSelectedTowerScepter();
    syncHud();
  }, [syncHud]);

  const handleUpgradeShard = useCallback(() => {
    engineRef.current!.upgradeSelectedTowerShard();
    syncHud();
  }, [syncHud]);

  const handleConsumeMoonShard = useCallback(() => {
    engineRef.current!.consumeMoonShardOnSelectedTower();
    syncHud();
  }, [syncHud]);

  const handleRespecTalents = useCallback(() => {
    engineRef.current!.respecSelectedTowerTalents();
    syncHud();
  }, [syncHud]);

  const handleCycleTower = useCallback(
    (direction: 1 | -1) => {
      engineRef.current!.cycleSelectedTower(direction);
      syncHud();
    },
    [syncHud],
  );

  const handleEquipItem = useCallback(
    (itemId: ItemId) => {
      engineRef.current!.equipItemOnSelectedTower(itemId);
      syncHud();
    },
    [syncHud],
  );

  const handleSellTower = useCallback(() => {
    engineRef.current!.sellSelectedTower();
    syncHud();
  }, [syncHud]);

  const handleSetTowerPriority = useCallback(
    (priority: TargetPriority) => {
      engineRef.current!.setSelectedTowerPriority(priority);
      syncHud();
    },
    [syncHud],
  );

  const handleFocusTower = useCallback(
    (towerId: number) => {
      engineRef.current!.selectTower(towerId);
      syncHud();
    },
    [syncHud],
  );

  const handleCloseTowerInspector = useCallback(() => {
    engineRef.current!.selectTower(null);
    syncHud();
  }, [syncHud]);

  const handleContinueEndless = useCallback(() => {
    engineRef.current!.continueEndless();
    syncHud();
  }, [syncHud]);

  const handleBackToTitle = useCallback(() => {
    engineRef.current!.resetMatch(false);
    syncHud();
  }, [syncHud]);

  const handleTitleSelectStage = useCallback(
    (stageId: StageId) => handleSelectStage(stageId, false),
    [handleSelectStage],
  );

  const handleTitleSelectMode = useCallback(
    (modeId: GameModeId) => handleSelectGameMode(modeId, false),
    [handleSelectGameMode],
  );

  const handleNextStage = useCallback(
    (nextStageId: StageId) => handleSelectStage(nextStageId, true),
    [handleSelectStage],
  );

  const handleSettingsSelectStage = useCallback(
    (stageId: StageId) => handleSelectStage(stageId),
    [handleSelectStage],
  );

  const handleSettingsSelectMode = useCallback(
    (modeId: GameModeId) => handleSelectGameMode(modeId),
    [handleSelectGameMode],
  );

  const handleOpenMastery = useCallback(() => setMasteryOpen(true), []);
  const handleCloseMastery = useCallback(() => setMasteryOpen(false), []);
  const handleUpgradeMastery = useCallback(
    (nodeId: MasteryId) => {
      engineRef.current!.upgradeMasteryNode(nodeId);
      syncHud();
    },
    [syncHud],
  );
  const handleRespecMastery = useCallback(() => {
    engineRef.current!.respecMastery();
    syncHud();
  }, [syncHud]);

  const handleOpenAchievements = useCallback(() => setAchievementsOpen(true), []);
  const handleCloseAchievements = useCallback(() => setAchievementsOpen(false), []);
  const handleOpenAnalytics = useCallback(() => setAnalyticsOpen(true), []);
  const handleCloseAnalytics = useCallback(() => setAnalyticsOpen(false), []);
  const handleOpenBestiary = useCallback(() => setBestiaryOpen(true), []);
  const handleCloseBestiary = useCallback(() => setBestiaryOpen(false), []);
  const handleSelectCreep = useCallback(
    (creepId: number | null) => {
      engineRef.current!.selectCreep(creepId);
      syncHud();
    },
    [syncHud],
  );
  const handleCycleCreep = useCallback(
    (direction: 1 | -1) => {
      engineRef.current!.cycleSelectedCreep(direction);
      syncHud();
    },
    [syncHud],
  );
  const handleCloseCreepInspector = useCallback(() => {
    engineRef.current!.selectCreep(null);
    syncHud();
  }, [syncHud]);
  const handleOpenWorkshop = useCallback(() => setWorkshopOpen(true), []);
  const handleCloseWorkshop = useCallback(() => setWorkshopOpen(false), []);
  const handleStagesChanged = useCallback(() => {
    const engine = engineRef.current!;
    if (!(engine.stageId in STAGE_BY_ID)) {
      engine.setStage(DEFAULT_STAGE_ID);
    }
    syncHud();
  }, [syncHud]);

  const handleToggleFavoriteStage = useCallback(
    (stageId: StageId) => {
      engineRef.current!.toggleFavoriteStage(stageId);
      syncHud();
    },
    [syncHud],
  );

  const handleToggleMutator = useCallback(
    (mutatorId: ChallengeMutatorId) => {
      engineRef.current!.toggleMutator(mutatorId);
      syncHud();
    },
    [syncHud],
  );

  const handleResumeRun = useCallback(() => {
    gameAudio.unlock();
    engineRef.current!.resumeSavedRun();
    canvasRef.current?.focus();
    syncHud();
  }, [syncHud]);

  const handleDiscardSavedRun = useCallback(() => {
    engineRef.current!.discardSavedRun();
    syncHud();
  }, [syncHud]);

  const handlePlayCustomStage = useCallback(
    (stageId: StageId) => {
      setWorkshopOpen(false);
      handleSelectStage(stageId, true);
    },
    [handleSelectStage],
  );

  const handleSelectTalent = useCallback(
    (towerId: number, level: 2 | 3, branch: TalentBranchChoice) => {
      engineRef.current!.selectTowerTalent(towerId, level, branch);
      syncHud();
    },
    [syncHud],
  );

  const handleCastUltimate = useCallback(
    (towerId: number) => {
      engineRef.current!.castTowerUltimate(towerId);
      syncHud();
    },
    [syncHud],
  );

  const handleToggleUltAutoCast = useCallback(
    (towerId: number) => {
      engineRef.current!.toggleTowerUltAutoCast(towerId);
      syncHud();
    },
    [syncHud],
  );

  const handleCraftMythicItem = useCallback(
    (recipeIndex = 0) => {
      engineRef.current!.craftMythicItemOnSelectedTower(recipeIndex);
      syncHud();
    },
    [syncHud],
  );

  const handleSellTowerItem = useCallback(
    (slotIdx: number) => {
      engineRef.current!.sellSelectedTowerItem(slotIdx);
      syncHud();
    },
    [syncHud],
  );

  const handleBeginTransferItem = useCallback(
    (towerId: number, slotIdx: number) => {
      engineRef.current!.beginTransferItem(towerId, slotIdx);
      syncHud();
    },
    [syncHud],
  );

  const handleBeginRelocateTower = useCallback(
    (towerId: number) => {
      engineRef.current!.beginRelocateTower(towerId);
      syncHud();
    },
    [syncHud],
  );

  const handleBeginTacticalBlink = useCallback(
    (towerId: number) => {
      engineRef.current!.beginTacticalBlink(towerId);
      syncHud();
    },
    [syncHud],
  );

  const handleSetUpgradeRangePreview = useCallback(
    (preview: UpgradeRangePreview | null) => {
      const engine = engineRef.current!;
      const prev = engine.upgradeRangePreview;
      const same =
        (prev === null && preview === null) ||
        (prev !== null &&
          preview !== null &&
          prev.towerId === preview.towerId &&
          prev.nextRange === preview.nextRange &&
          prev.label === preview.label);
      if (same) return;
      engine.setUpgradeRangePreview(preview);
      needsStaticRedrawRef.current = true;
    },
    [],
  );

  const handleAscendParagon = useCallback(() => {
    engineRef.current!.ascendSelectedTowerToParagon();
    syncHud();
  }, [syncHud]);

  const handleBeginChopTree = useCallback(() => {
    engineRef.current!.beginChopTreeMode();
    syncHud();
  }, [syncHud]);

  const handleBeginSummonVanguard = useCallback(() => {
    engineRef.current!.beginSummonVanguard();
    syncHud();
  }, [syncHud]);

  const handleToggleBarricadeMode = useCallback(() => {
    engineRef.current!.toggleBarricadeMode();
    syncHud();
  }, [syncHud]);

  const handleCancelActiveModes = useCallback(() => {
    engineRef.current!.cancelActiveModes();
    syncHud();
  }, [syncHud]);

  const handleInvestCaravan = useCallback(() => {
    engineRef.current!.investCitadelCaravan();
    syncHud();
  }, [syncHud]);

  const handleSendMercenary = useCallback(
    (kind: MercenarySendId) => {
      engineRef.current!.sendMercenaryWave(kind);
      syncHud();
    },
    [syncHud],
  );

  const handleToggleEnrageWave = useCallback(() => {
    engineRef.current!.toggleEnrageNextWave();
    syncHud();
  }, [syncHud]);

  const handlePickPerk = useCallback(
    (perkId: PerkId) => {
      engineRef.current!.pickPerk(perkId);
      syncHud();
    },
    [syncHud],
  );

  const handleToggleSandbox = useCallback(() => {
    engineRef.current!.toggleSandboxMode();
    syncHud();
  }, [syncHud]);

  const handleSandboxAddGold = useCallback(
    (amount: number) => {
      engineRef.current!.sandboxAddGold(amount);
      syncHud();
    },
    [syncHud],
  );

  const handleSandboxResetCooldowns = useCallback(() => {
    engineRef.current!.sandboxResetCooldowns();
    syncHud();
  }, [syncHud]);

  const handleSandboxSpawnCreep = useCallback(
    (type: CreepType) => {
      engineRef.current!.sandboxSpawnCreep(type);
      syncHud();
    },
    [syncHud],
  );

  const handleToggleReducedMotion = useCallback(() => {
    const eng = engineRef.current!;
    eng.setReducedMotion(!eng.reducedMotion);
    syncHud();
  }, [syncHud]);

  const handleToggleColorblindMode = useCallback(() => {
    const eng = engineRef.current!;
    eng.setColorblindMode(!eng.colorblindMode);
    syncHud();
  }, [syncHud]);

  return (
    <main className="fixed inset-0 h-[100dvh] w-full overflow-hidden bg-[#090d14]">
      <canvas
        ref={canvasRef}
        data-testid="battlefield-canvas"
        tabIndex={0}
        onPointerMove={(e) => {
          const hit = screenToTile(e.clientX, e.clientY);
          const engine = engineRef.current!;
          const prev = engine.hoveredTile;
          const tileChanged =
            (hit === null) !== (prev === null) ||
            (hit !== null && prev !== null && (hit.col !== prev.col || hit.row !== prev.row));
          engine.hoveredTile = hit ? { col: hit.col, row: hit.row } : null;
          engine.pointerTilePos = hit ? { x: hit.exactX, y: hit.exactY } : null;
          if (
            tileChanged ||
            engine.targetingSpell ||
            engine.choppingTreeMode ||
            engine.summoningVanguardMode ||
            engine.placingBarricadeMode ||
            engine.relocatingTowerId !== null
          ) {
            needsStaticRedrawRef.current = true;
          }
        }}
        onPointerLeave={() => {
          const engine = engineRef.current!;
          if (engine.hoveredTile !== null || engine.pointerTilePos !== null) {
            engine.hoveredTile = null;
            engine.pointerTilePos = null;
            needsStaticRedrawRef.current = true;
          }
        }}
        onClick={(e) => {
          const hit = screenToTile(e.clientX, e.clientY);
          if (!hit) return;
          engineRef.current!.handleTileClick(hit.col, hit.row, hit.exactX, hit.exactY);
          syncHud();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          gameAudio.unlock();
          const hit = screenToTile(e.clientX, e.clientY);
          if (!hit) return;
          engineRef.current!.placeTacticalPing(
            hit.exactX,
            hit.exactY,
            e.shiftKey ? 'danger' : undefined,
          );
          needsStaticRedrawRef.current = true;
          syncHud();
        }}
        className="block h-full w-full outline-none cursor-crosshair"
      />

      {hud.phase === 'title' && (
        <TitleScreen
          bestScore={hud.bestScore}
          stageId={hud.stageId}
          gameMode={hud.gameMode}
          completedStages={hud.completedStages}
          stageStars={hud.stageStars}
          clearedModesByStage={hud.clearedModesByStage}
          favoriteStages={hud.favoriteStages}
          activeMutators={hud.activeMutators}
          savedRunSummary={hud.savedRunSummary}
          customStagesCount={hud.customStagesCount}
          masteryShards={hud.masteryShards}
          unlockedAchievementsCount={Object.keys(hud.unlockedAchievements).length}
          totalAchievementsCount={ACHIEVEMENT_CATALOG.length}
          onSelectStage={handleTitleSelectStage}
          onSelectGameMode={handleTitleSelectMode}
          onToggleFavoriteStage={handleToggleFavoriteStage}
          onToggleMutator={handleToggleMutator}
          onResumeRun={handleResumeRun}
          onDiscardSavedRun={handleDiscardSavedRun}
          onStart={handleStartBattle}
          onOpenMastery={handleOpenMastery}
          onOpenWorkshop={handleOpenWorkshop}
          onOpenForge={handleOpenForge}
          onOpenAchievements={handleOpenAchievements}
          onOpenSettings={handleOpenSettings}
        />
      )}

      {hud.phase !== 'title' && (
        <BattleHud
          hud={hud}
          customPortraits={customPortraits}
          hudCollapsed={hudCollapsed}
          onToggleHudCollapsed={handleToggleHudCollapsed}
          onSelectBuildHero={handleSelectBuildHero}
          onSelectSpell={handleSelectSpell}
          onStartWave={handleStartWave}
          onToggleAutoWave={handleToggleAutoWave}
          onToggleSpeed={handleToggleSpeed}
          onToggleMute={handleToggleMute}
          onPause={handlePauseToggle}
          onRestart={handleStartBattle}
          onOpenMastery={handleOpenMastery}
          onOpenForge={handleOpenForge}
          onOpenAchievements={handleOpenAchievements}
          onOpenSettings={handleOpenSettings}
          onOpenAnalytics={handleOpenAnalytics}
          onOpenBestiary={handleOpenBestiary}
          onSelectCreep={handleSelectCreep}
          onCycleCreep={handleCycleCreep}
          onCloseCreepInspector={handleCloseCreepInspector}
          onUpgradeTower={handleUpgradeTower}
          onUpgradeLowestReadyHero={handleUpgradeLowestReadyHero}
          onUpgradeScepter={handleUpgradeScepter}
          onUpgradeShard={handleUpgradeShard}
          onConsumeMoonShard={handleConsumeMoonShard}
          onRespecTalents={handleRespecTalents}
          onCycleTower={handleCycleTower}
          onSelectTalent={handleSelectTalent}
          onCastUltimate={handleCastUltimate}
          onToggleUltAutoCast={handleToggleUltAutoCast}
          onEquipItem={handleEquipItem}
          onCraftMythicItem={handleCraftMythicItem}
          onSellTowerItem={handleSellTowerItem}
          onBeginTransferItem={handleBeginTransferItem}
          onBeginRelocateTower={handleBeginRelocateTower}
          onBeginTacticalBlink={handleBeginTacticalBlink}
          onSetUpgradeRangePreview={handleSetUpgradeRangePreview}
          onAscendParagon={handleAscendParagon}
          onBeginChopTree={handleBeginChopTree}
          onBeginSummonVanguard={handleBeginSummonVanguard}
          onToggleBarricadeMode={handleToggleBarricadeMode}
          onCancelActiveModes={handleCancelActiveModes}
          onInvestCaravan={handleInvestCaravan}
          onSendMercenary={handleSendMercenary}
          onToggleEnrageWave={handleToggleEnrageWave}
          onSellTower={handleSellTower}
          onSetTowerPriority={handleSetTowerPriority}
          onFocusTower={handleFocusTower}
          onCloseTowerInspector={handleCloseTowerInspector}
        />
      )}

      <AchievementToastOverlay
        toasts={achievementToasts}
        onDismiss={dismissAchievementToast}
        onOpenModal={handleOpenAchievements}
      />

      <PerkDraftModal
        wave={hud.wave}
        choices={hud.pendingPerkChoices}
        activePerks={hud.activePerks}
        onPickPerk={handlePickPerk}
      />

      <AnalyticsSandboxModal
        open={analyticsOpen}
        hud={hud}
        onToggleSandbox={handleToggleSandbox}
        onAddGold={handleSandboxAddGold}
        onResetCooldowns={handleSandboxResetCooldowns}
        onSpawnCreep={handleSandboxSpawnCreep}
        onFocusTower={handleFocusTower}
        onClose={handleCloseAnalytics}
      />

      <DireBestiaryModal
        open={bestiaryOpen}
        sandboxMode={hud.sandboxMode}
        onSpawnCreep={handleSandboxSpawnCreep}
        onClose={handleCloseBestiary}
      />

      <MapWorkshopModal
        open={workshopOpen}
        onPlayCustomStage={handlePlayCustomStage}
        onStagesChanged={handleStagesChanged}
        onClose={handleCloseWorkshop}
      />

      <OutcomeModal
        hud={hud}
        onResume={handlePauseToggle}
        onRestart={handleStartBattle}
        onNextStage={handleNextStage}
        onContinueEndless={handleContinueEndless}
        onOpenSettings={handleOpenSettings}
        onBackToTitle={handleBackToTitle}
      />

      <AchievementsModal
        open={achievementsOpen}
        progress={hud.careerProgress}
        unlocked={hud.unlockedAchievements}
        onClose={handleCloseAchievements}
      />

      <MasteryModal
        open={masteryOpen}
        masteryShards={hud.masteryShards}
        masteryRanks={hud.masteryRanks}
        masteryActive={hud.masteryActive}
        gameMode={hud.gameMode}
        onUpgradeNode={handleUpgradeMastery}
        onRespec={handleRespecMastery}
        onClose={handleCloseMastery}
      />

      <SettingsModal
        open={settingsOpen}
        phase={hud.phase}
        wave={hud.wave}
        waveActive={hud.waveActive}
        difficulty={hud.difficulty}
        gameMode={hud.gameMode}
        stageId={hud.stageId}
        muted={hud.muted}
        showDamageNumbers={hud.showDamageNumbers}
        reducedMotion={hud.reducedMotion}
        colorblindMode={hud.colorblindMode}
        audioSettings={hud.audioSettings}
        onChangeDifficulty={handleChangeDifficulty}
        onSelectGameMode={handleSettingsSelectMode}
        onSelectStage={handleSettingsSelectStage}
        onUpdateAudioSettings={handleUpdateAudioSettings}
        onToggleMute={handleToggleMute}
        onToggleDamageNumbers={handleToggleDamageNumbers}
        onToggleReducedMotion={handleToggleReducedMotion}
        onToggleColorblindMode={handleToggleColorblindMode}
        onClose={handleCloseSettings}
      />

      {forgeOpen && (
        <ArcaneForgeModal
          open={forgeOpen}
          customPortraits={customPortraits}
          onEquipPortrait={handleEquipPortrait}
          onClose={handleCloseForge}
        />
      )}

      <OfflineIndicator phase={hud.phase} />
    </main>
  );
}
