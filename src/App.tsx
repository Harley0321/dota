import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AchievementsModal } from './components/AchievementsModal';
import {
  AchievementToastOverlay,
  type ActiveAchievementToast,
} from './components/AchievementToastOverlay';
import { BattleHud } from './components/BattleHud';
import { OutcomeModal } from './components/OutcomeModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { ACHIEVEMENT_CATALOG, type AchievementId } from './game/achievements';
import { gameAudio } from './game/audio';
import { GRID_COLS, GRID_ROWS, HERO_BY_ID, HERO_LIST } from './game/data';
import { GameEngine } from './game/engine';
import { ambientMusic } from './game/music';
import { computeBoardViewport, renderBattlefield } from './game/renderer';
import type {
  AudioSettings,
  DifficultyLevel,
  HeroId,
  HudSnapshot,
  ItemId,
  SpellId,
  TargetPriority,
} from './game/types';

const ArcaneForgeModal = lazy(() =>
  import('./components/ArcaneForgeModal').then((m) => ({
    default: m.ArcaneForgeModal,
  })),
);

function mapPhaseToBodyState(phase: HudSnapshot['phase']): string {
  if (phase === 'victory' || phase === 'gameover') return 'gameover';
  return phase;
}

function computeHudDigest(engine: GameEngine): string {
  const sel =
    engine.selectedTowerId !== null
      ? engine.towers.find((t) => t.id === engine.selectedTowerId) ?? null
      : null;
  const cdQ = engine.spellCooldowns.laguna > 0 ? engine.spellCooldowns.laguna.toFixed(1) : '0';
  const cdW = engine.spellCooldowns.frost_nova > 0 ? engine.spellCooldowns.frost_nova.toFixed(1) : '0';
  const cdE = engine.spellCooldowns.glyph > 0 ? engine.spellCooldowns.glyph.toFixed(1) : '0';
  const glyphOn = engine.glyphActiveTimer > 0 ? 1 : 0;
  let living = 0;
  for (const c of engine.creeps) {
    if (!c.dead && !c.reachedEnd) living += 1;
  }
  let earnedTotal = 0;
  for (const g of engine.goldByWave) {
    earnedTotal += g.totalGold;
  }
  let bossHpDigest = 0;
  let bossArmorShred = 0;
  for (const c of engine.creeps) {
    if (!c.dead && !c.reachedEnd && c.type === 'roshan') {
      bossHpDigest += Math.round(c.hp);
      bossArmorShred = Math.max(bossArmorShred, c.armorShred);
    }
  }
  const unlockedCount = Object.keys(engine.unlockedAchievements).length;
  const nextWaveCd = engine.nextWaveTimer > 0 ? engine.nextWaveTimer.toFixed(1) : '0';
  const selXp = sel?.xp ?? 0;
  const selLvlUp = sel && sel.levelUpTimer > 0 ? 1 : 0;
  const recentLvlUp = engine.recentLevelUp
    ? `${engine.recentLevelUp.towerId}:${engine.recentLevelUp.newLevel}`
    : '';
  const pingDigest = engine.tacticalPings
    .map((p) => `${p.id}:${Math.ceil(p.life)}`)
    .join(',');
  const { musicEnabled, musicVolume, musicTrack, sfxEnabled } = engine.audioSettings;
  return `${engine.phase}|${engine.gold}|${earnedTotal}|${engine.ancientHp}|${engine.wave}|${engine.endlessMode ? 1 : 0}|${engine.waveActive}|${nextWaveCd}|${living}|${bossHpDigest}|${bossArmorShred}|${engine.kills}|${engine.careerProgress.lifetimeKills}|${unlockedCount}|${engine.towers.length}|${engine.selectedTowerId}|${sel?.level ?? 0}|${selXp}|${selLvlUp}|${recentLvlUp}|${pingDigest}|${sel?.targetPriority ?? ''}|${sel?.items.length ?? 0}|${sel?.kills ?? 0}|${Math.round(sel?.totalDamage ?? 0)}|${engine.selectedBuildHero}|${engine.targetingSpell}|${engine.speedMultiplier}|${engine.difficulty}|${engine.muted}|${engine.showDamageNumbers ? 1 : 0}|${musicEnabled ? 1 : 0}|${musicVolume.toFixed(2)}|${musicTrack}|${sfxEnabled ? 1 : 0}|${cdQ}|${cdW}|${cdE}|${glyphOn}|${engine.statusMessage ?? ''}`;
}

export default function App() {
  const engineRef = useRef<GameEngine | null>(null);
  if (!engineRef.current) {
    const engine = new GameEngine();
    const autostart =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1';
    if (autostart) {
      engine.resetMatch(true);
    }
    engineRef.current = engine;
  }

  const [hud, setHud] = useState<HudSnapshot>(() =>
    engineRef.current!.getHudSnapshot(),
  );
  const [forgeOpen, setForgeOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [achievementToasts, setAchievementToasts] = useState<ActiveAchievementToast[]>([]);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [customPortraits, setCustomPortraits] = useState<
    Partial<Record<HeroId, string>>
  >({});

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const portraitCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const forgeOpenRef = useRef(forgeOpen);
  forgeOpenRef.current = forgeOpen;
  const achievementsOpenRef = useRef(achievementsOpen);
  achievementsOpenRef.current = achievementsOpen;
  const settingsOpenRef = useRef(settingsOpen);
  settingsOpenRef.current = settingsOpen;
  const pausedBySettingsRef = useRef(false);
  const hudCollapsedRef = useRef(hudCollapsed);
  const needsStaticRedrawRef = useRef(true);
  const seenUnlockedRef = useRef<Set<AchievementId>>(
    new Set(Object.keys(engineRef.current!.unlockedAchievements) as AchievementId[]),
  );
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  if (hudCollapsedRef.current !== hudCollapsed) {
    hudCollapsedRef.current = hudCollapsed;
    needsStaticRedrawRef.current = true;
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

  // Preload default hero portraits into canvas image cache
  useEffect(() => {
    for (const hero of HERO_LIST) {
      if (!portraitCacheRef.current.has(hero.portraitSrc)) {
        const img = new Image();
        img.src = hero.portraitSrc;
        portraitCacheRef.current.set(hero.portraitSrc, img);
      }
    }
  }, []);

  // Equip custom forged artwork on a hero and update canvas image cache
  const handleEquipPortrait = useCallback(
    (heroId: HeroId, dataUrl: string) => {
      const img = new Image();
      img.src = dataUrl;
      portraitCacheRef.current.set(dataUrl, img);
      portraitCacheRef.current.set(HERO_BY_ID[heroId].portraitSrc, img);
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
      syncHud();
    }
    setForgeOpen(true);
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
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      needsStaticRedrawRef.current = true;
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(document.documentElement);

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
        (isPlaying && now - lastDrawTime >= drawInterval) ||
        hasVfx;

      if (needsRedraw) {
        lastDrawTime = now;
        lastRenderedPhase = engine.phase;
        needsStaticRedrawRef.current = false;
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
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (forgeOpenRef.current) {
        if (e.key === 'Escape') {
          setForgeOpen(false);
        }
        return;
      }

      if (achievementsOpenRef.current) {
        if (e.key === 'Escape') {
          setAchievementsOpen(false);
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

      if (engine.phase === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartBattle();
        }
        return;
      }

      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (engine.targetingSpell) {
          engine.targetingSpell = null;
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

      const hotkeyHero = HERO_LIST.find((h) => h.hotkey === e.key);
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
      } else if ((e.key === 't' || e.key === 'T') && engine.selectedTowerId !== null) {
        engine.cycleSelectedTowerPriority();
        syncHud();
      } else if (e.key === ' ') {
        e.preventDefault();
        engine.startNextWave();
        syncHud();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCloseSettings, handlePauseToggle, handleStartBattle, syncHud]);

  const screenToTile = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const vp = computeBoardViewport(rect.width, rect.height, hudCollapsedRef.current);
    const exactX = (x - vp.offsetX) / vp.tileSize;
    const exactY = (y - vp.offsetY) / vp.tileSize;
    const col = Math.floor(exactX);
    const row = Math.floor(exactY);
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) {
      return null;
    }
    return { col, row, exactX, exactY };
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#090d14]">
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
          if (tileChanged || engine.targetingSpell) {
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
          unlockedAchievementsCount={Object.keys(hud.unlockedAchievements).length}
          totalAchievementsCount={ACHIEVEMENT_CATALOG.length}
          onStart={handleStartBattle}
          onOpenForge={handleOpenForge}
          onOpenAchievements={() => setAchievementsOpen(true)}
          onOpenSettings={handleOpenSettings}
        />
      )}

      {hud.phase !== 'title' && (
        <BattleHud
          hud={hud}
          customPortraits={customPortraits}
          hudCollapsed={hudCollapsed}
          onToggleHudCollapsed={() => setHudCollapsed((prev) => !prev)}
          onSelectBuildHero={(heroId: HeroId | null) => {
            engineRef.current!.selectHeroToBuild(heroId);
            syncHud();
          }}
          onSelectSpell={(spellId: SpellId) => {
            engineRef.current!.beginSpellTargeting(spellId);
            syncHud();
          }}
          onStartWave={() => {
            engineRef.current!.startNextWave();
            syncHud();
          }}
          onToggleSpeed={() => {
            engineRef.current!.toggleSpeed();
            syncHud();
          }}
          onToggleMute={() => {
            engineRef.current!.toggleMute();
            syncHud();
          }}
          onPause={handlePauseToggle}
          onRestart={handleStartBattle}
          onOpenForge={handleOpenForge}
          onOpenAchievements={() => setAchievementsOpen(true)}
          onOpenSettings={handleOpenSettings}
          onUpgradeTower={() => {
            engineRef.current!.upgradeSelectedTower();
            syncHud();
          }}
          onEquipItem={(itemId: ItemId) => {
            engineRef.current!.equipItemOnSelectedTower(itemId);
            syncHud();
          }}
          onSellTower={() => {
            engineRef.current!.sellSelectedTower();
            syncHud();
          }}
          onSetTowerPriority={(priority: TargetPriority) => {
            engineRef.current!.setSelectedTowerPriority(priority);
            syncHud();
          }}
          onFocusTower={(towerId: number) => {
            engineRef.current!.selectTower(towerId);
            syncHud();
          }}
          onCloseTowerInspector={() => {
            engineRef.current!.selectTower(null);
            syncHud();
          }}
        />
      )}

      <AchievementToastOverlay
        toasts={achievementToasts}
        onDismiss={dismissAchievementToast}
        onOpenModal={() => setAchievementsOpen(true)}
      />

      <OutcomeModal
        hud={hud}
        onResume={handlePauseToggle}
        onRestart={handleStartBattle}
        onContinueEndless={() => {
          engineRef.current!.continueEndless();
          syncHud();
        }}
        onOpenSettings={handleOpenSettings}
        onBackToTitle={() => {
          engineRef.current!.resetMatch(false);
          syncHud();
        }}
      />

      <AchievementsModal
        open={achievementsOpen}
        progress={hud.careerProgress}
        unlocked={hud.unlockedAchievements}
        onClose={() => setAchievementsOpen(false)}
      />

      <SettingsModal
        open={settingsOpen}
        phase={hud.phase}
        wave={hud.wave}
        waveActive={hud.waveActive}
        difficulty={hud.difficulty}
        muted={hud.muted}
        showDamageNumbers={hud.showDamageNumbers}
        audioSettings={hud.audioSettings}
        onChangeDifficulty={handleChangeDifficulty}
        onUpdateAudioSettings={handleUpdateAudioSettings}
        onToggleMute={() => {
          engineRef.current!.toggleMute();
          syncHud();
        }}
        onToggleDamageNumbers={() => {
          engineRef.current!.setShowDamageNumbers(!engineRef.current!.showDamageNumbers);
          syncHud();
        }}
        onClose={handleCloseSettings}
      />

      {forgeOpen && (
        <Suspense fallback={null}>
          <ArcaneForgeModal
            open={forgeOpen}
            customPortraits={customPortraits}
            onEquipPortrait={handleEquipPortrait}
            onClose={() => setForgeOpen(false)}
          />
        </Suspense>
      )}
    </main>
  );
}
