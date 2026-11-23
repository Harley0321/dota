import { EXTRA_HERO_VISUALS, type ExtraHeroId } from './allHeroesData';
import { paintDireCreep } from './creepSprites';
import {
  GRID_COLS,
  GRID_ROWS,
  HERO_BY_ID,
  HERO_SYNERGIES,
  ITEM_BY_ID,
  SPELL_BY_ID,
  TACTICAL_BLINK_RADIUS,
} from './data';
import { GameEngine } from './engine';
import { paintDotaHero } from './heroSprites';
import {
  calculateHeroDps,
  canPlaceMazeBlocker,
  computeBoardViewport,
  countCoveredLaneTiles,
  getProvidedSupportAura,
  getSynergyPadHints,
  getTowerScalingStacks,
  isTileBuildable,
  SUPPORT_AURA_RADIUS,
  type BoardViewport,
} from './rules';
import type {
  ComputedTowerStats,
  Creep,
  GridCoord,
  MeleeSlash,
  Projectile,
  StageDef,
  TacticalPing,
  TileKind,
  Tower,
} from './types';

export { computeBoardViewport, type BoardViewport };

let cachedTerrainKey = '';
let cachedTerrainCanvas: HTMLCanvasElement | null = null;

function getTerrainCache(
  vp: BoardViewport,
  stage: StageDef,
  grid: TileKind[][],
  effectiveLanes: GridCoord[][],
  reverseTrack: boolean,
  cacheSig: string,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${stage.id}x${reverseTrack ? 'rev' : 'std'}x${cacheSig}x${vp.boardWidth}x${vp.boardHeight}x${vp.tileSize}`;
  if (cachedTerrainCanvas && cachedTerrainKey === key) {
    return cachedTerrainCanvas;
  }

  const canvas = document.createElement('canvas');
  canvas.width = vp.boardWidth;
  canvas.height = vp.boardHeight;
  const tctx = canvas.getContext('2d');
  if (!tctx) return null;

  const { theme } = stage;

  // Draw static tiles in board-local coordinates
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const kind = grid[row][col];
      const x = col * vp.tileSize;
      const y = row * vp.tileSize;
      const s = vp.tileSize;

      if (kind === 'lane' || kind === 'spawn' || kind === 'ancient') {
        tctx.fillStyle = (col + row) % 2 === 0 ? theme.laneEven : theme.laneOdd;
        tctx.fillRect(x, y, s, s);
        tctx.strokeStyle = theme.laneBorder;
        tctx.lineWidth = 1;
        tctx.strokeRect(x + 1, y + 1, s - 2, s - 2);
      } else if (kind === 'river') {
        tctx.fillStyle = theme.riverBg;
        tctx.fillRect(x, y, s, s);
        tctx.strokeStyle = theme.riverWave;
        tctx.beginPath();
        tctx.moveTo(x + s * 0.18, y + s * 0.48);
        tctx.quadraticCurveTo(x + s * 0.5, y + s * 0.34, x + s * 0.82, y + s * 0.5);
        tctx.stroke();
      } else if (kind === 'forest') {
        tctx.fillStyle = theme.forestBg;
        tctx.fillRect(x, y, s, s);
        tctx.fillStyle = theme.forestOuter;
        tctx.beginPath();
        tctx.arc(x + s * 0.5, y + s * 0.52, s * 0.37, 0, Math.PI * 2);
        tctx.fill();
        tctx.fillStyle = theme.forestInner;
        tctx.beginPath();
        tctx.arc(x + s * 0.44, y + s * 0.44, s * 0.22, 0, Math.PI * 2);
        tctx.fill();
      } else {
        // Buildable high-ground stone pad
        const isDark = col < 6;
        tctx.fillStyle = isDark ? theme.padDark : theme.padLight;
        tctx.fillRect(x, y, s, s);
        const padMargin = Math.max(3, s * 0.09);
        tctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        tctx.strokeStyle = theme.padStroke;
        tctx.lineWidth = 1;
        tctx.fillRect(x + padMargin, y + padMargin, s - padMargin * 2, s - padMargin * 2);
        tctx.strokeRect(x + padMargin, y + padMargin, s - padMargin * 2, s - padMargin * 2);
        // Subtle center rune dot on buildable pads
        tctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
        tctx.fillRect(x + s * 0.5 - 1.5, y + s * 0.5 - 1.5, 3, 3);
      }
    }
  }

  // Draw lane center guide lines across all stage routes
  tctx.save();
  tctx.strokeStyle = theme.guideLine;
  tctx.lineWidth = Math.max(2, vp.tileSize * 0.075);
  tctx.lineJoin = 'round';
  for (const lane of effectiveLanes) {
    tctx.beginPath();
    lane.forEach((wp, idx) => {
      const px = (wp.col + 0.5) * vp.tileSize;
      const py = (wp.row + 0.5) * vp.tileSize;
      if (idx === 0) tctx.moveTo(px, py);
      else tctx.lineTo(px, py);
    });
    tctx.stroke();
  }
  tctx.restore();

  // Pre-bake static Radiant Ancient pedestal glow at effective ancient endpoint(s)
  const seenAncient = new Set<string>();
  for (const lane of effectiveLanes) {
    const ancientWp = lane[lane.length - 1];
    const aKey = `${ancientWp.col},${ancientWp.row}`;
    if (seenAncient.has(aKey)) continue;
    seenAncient.add(aKey);
    const ax = (ancientWp.col + 0.5) * vp.tileSize;
    const ay = (ancientWp.row + 0.5) * vp.tileSize;
    const ar = vp.tileSize * 0.36;
    const glow = tctx.createRadialGradient(ax, ay, ar * 0.2, ax, ay, ar * 1.45);
  glow.addColorStop(0, 'rgba(16, 185, 129, 0.55)');
  glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
  tctx.fillStyle = glow;
  tctx.beginPath();
  tctx.arc(ax, ay, ar * 1.45, 0, Math.PI * 2);
  tctx.fill();
  }

  cachedTerrainKey = key;
  cachedTerrainCanvas = canvas;
  return canvas;
}

export function renderBattlefield(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  width: number,
  height: number,
  timeSec: number,
  portraitCache: Map<string, HTMLImageElement>,
  hudCollapsed = false,
) {
  ctx.save();

  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, width, height);

  const stage = engine.getStage();
  const reverseTrack = engine.getMode().reverseTrack;
  const mastery = engine.getMasteryBonuses();
  const vp = computeBoardViewport(width, height, hudCollapsed);
  const grid = engine.getEffectiveGrid();
  const effectiveLanes = engine.getEffectiveLanes();

  // Camera shake from decaying trauma^2 (respecting reducedMotion)
  if (engine.trauma > 0 && !engine.reducedMotion) {
    const shake = engine.trauma * engine.trauma * 9;
    ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
  }

  // Board outer stone frame
  ctx.fillStyle = '#070a0f';
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.fillRect(vp.offsetX - 4, vp.offsetY - 4, vp.boardWidth + 8, vp.boardHeight + 8);
  ctx.strokeRect(vp.offsetX - 4, vp.offsetY - 4, vp.boardWidth + 8, vp.boardHeight + 8);

  const mazingOpen = engine.isOpenMazing();
  const barricadeSig = engine.mazeBarricades.map((b) => `${b.col},${b.row}`).join(';');
  const towerSig = mazingOpen ? engine.towers.map((t) => `${t.col},${t.row}`).join(';') : '';
  const cacheSig = `c${engine.choppedTrees.size}_m${mazingOpen ? 1 : 0}_b${barricadeSig}_t${towerSig}`;

  const terrain = getTerrainCache(vp, stage, grid, effectiveLanes, reverseTrack, cacheSig);
  if (terrain) {
    ctx.drawImage(terrain, vp.offsetX, vp.offsetY);
  }

  // Subtle Night atmosphere vignette during Night waves or Eternal Night
  if (engine.isNightActive()) {
    ctx.fillStyle = 'rgba(15, 23, 54, 0.24)';
    ctx.fillRect(vp.offsetX, vp.offsetY, vp.boardWidth, vp.boardHeight);
  }

  // Dire Spawn Portals & Radiant Ancient Crystal
  drawSpawnGate(ctx, vp, effectiveLanes, timeSec);
  drawAncientShrine(ctx, vp, effectiveLanes, engine, timeSec);

  // Between-wave or mazing tactical route chevrons guiding live path awareness
  if ((!engine.waveActive || engine.isMazingActive()) && engine.phase === 'playing') {
    drawRouteChevrons(ctx, vp, effectiveLanes, reverseTrack, timeSec);
  }

  // Draw Arcane Barricades (Dynamic Mazing)
  if (engine.mazeBarricades.length > 0) {
    for (const bar of engine.mazeBarricades) {
      const bx = vp.offsetX + bar.col * vp.tileSize;
      const by = vp.offsetY + bar.row * vp.tileSize;
      const pad = Math.max(3, vp.tileSize * 0.11);
      ctx.save();
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(bx + pad, by + pad, vp.tileSize - pad * 2, vp.tileSize - pad * 2);
      ctx.strokeRect(bx + pad, by + pad, vp.tileSize - pad * 2, vp.tileSize - pad * 2);

      // Runed diamond crystal core inside barricade
      const cx = bx + vp.tileSize * 0.5;
      const cy = by + vp.tileSize * 0.5;
      const cr = vp.tileSize * 0.2;
      ctx.fillStyle = '#60a5fa';
      ctx.beginPath();
      ctx.moveTo(cx, cy - cr);
      ctx.lineTo(cx + cr, cy);
      ctx.lineTo(cx, cy + cr);
      ctx.lineTo(cx - cr, cy);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Draw Neutral Camp Beacons on jungle tiles
  if (engine.neutralCamps.length > 0) {
    for (const camp of engine.neutralCamps) {
      const cx = vp.offsetX + (camp.col + 0.5) * vp.tileSize;
      const cy = vp.offsetY + (camp.row + 0.5) * vp.tileSize;
      const r = vp.tileSize * 0.24;
      const ready = !camp.active && camp.cooldown <= 0;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = ready ? 'rgba(22, 163, 74, 0.78)' : 'rgba(30, 41, 59, 0.72)';
      ctx.fill();
      ctx.strokeStyle = ready ? '#86efac' : '#64748b';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = ready ? '#f0fdf4' : '#94a3b8';
      ctx.font = `700 ${Math.max(8, Math.round(vp.tileSize * 0.17))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ready ? 'CAMP' : `${Math.ceil(camp.cooldown)}`, cx, cy + 0.5);
      ctx.restore();
    }
  }

  // Highlight Stone Pads that unlock a Duo Synergy for the currently selected build hero
  if (engine.phase === 'playing' && engine.selectedBuildHero && !engine.targetingSpell) {
    const synergyPads = getSynergyPadHints(grid, engine.towers, engine.selectedBuildHero);
    if (synergyPads.size > 0) {
      const pulse = 0.55 + Math.sin(timeSec * 4) * 0.2;
      for (const [key, syns] of synergyPads.entries()) {
        const [cStr, rStr] = key.split(',');
        const sc = Number(cStr);
        const sr = Number(rStr);
        const sx = vp.offsetX + sc * vp.tileSize + 4;
        const sy = vp.offsetY + sr * vp.tileSize + 4;
        const sw = vp.tileSize - 8;
        ctx.save();
        ctx.strokeStyle = syns[0].accentColor;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(sx, sy, sw, sw);
        ctx.restore();
      }
    }
  }

  // Highlight valid Tactical Blink pads within 2.6 tiles (0g free wave relocate)
  if (engine.phase === 'playing' && engine.tacticalBlinkTowerId !== null) {
    const blinkTower = engine.getTowerById(engine.tacticalBlinkTowerId);
    if (blinkTower) {
      const bx = vp.offsetX + (blinkTower.col + 0.5) * vp.tileSize;
      const by = vp.offsetY + (blinkTower.row + 0.5) * vp.tileSize;
      ctx.save();
      ctx.beginPath();
      ctx.arc(bx, by, TACTICAL_BLINK_RADIUS * vp.tileSize, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.setLineDash([]);
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          if (!isTileBuildable(grid, c, r, engine.towers)) continue;
          if (engine.mazeBarricades.some((b) => b.col === c && b.row === r)) continue;
          if (Math.hypot(c - blinkTower.col, r - blinkTower.row) <= TACTICAL_BLINK_RADIUS) {
            const px = vp.offsetX + c * vp.tileSize + 4;
            const py = vp.offsetY + r * vp.tileSize + 4;
            const pw = vp.tileSize - 8;
            ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
            ctx.fillRect(px, py, pw, pw);
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.78)';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(px, py, pw, pw);
          }
        }
      }
      ctx.restore();
    }
  }

  // Interactive Mode & Build Hover Previews
  if (engine.phase === 'playing' && engine.hoveredTile && !engine.targetingSpell) {
    const { col, row } = engine.hoveredTile;
    if (col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS) {
      const tile = grid[row]?.[col];
      const cx = vp.offsetX + (col + 0.5) * vp.tileSize;
      const cy = vp.offsetY + (row + 0.5) * vp.tileSize;
      const x = vp.offsetX + col * vp.tileSize + 2;
      const y = vp.offsetY + row * vp.tileSize + 2;
      const w = vp.tileSize - 4;

      if (engine.choppingTreeMode) {
        const canChop = tile === 'forest';
        ctx.fillStyle = canChop ? 'rgba(74, 222, 128, 0.32)' : 'rgba(239, 68, 68, 0.24)';
        ctx.fillRect(x, y, w, w);
        ctx.strokeStyle = canChop ? '#4ade80' : '#ef4444';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, w);
      } else if (engine.placingBarricadeMode) {
        const existingBar = engine.mazeBarricades.some((b) => b.col === col && b.row === row);
        const blocked = new Set<string>(engine.mazeBarricades.map((b) => `${b.col},${b.row}`));
        if (mazingOpen) {
          for (const t of engine.towers) blocked.add(`${t.col},${t.row}`);
        }
        const canPlace =
          existingBar ||
          (!engine.towers.some((t) => t.col === col && t.row === row) &&
            canPlaceMazeBlocker({ grid, lanes: stage.lanes }, col, row, blocked, reverseTrack, mazingOpen));
        ctx.fillStyle = existingBar
          ? 'rgba(251, 191, 36, 0.28)'
          : canPlace
            ? 'rgba(56, 189, 248, 0.28)'
            : 'rgba(239, 68, 68, 0.26)';
        ctx.fillRect(x, y, w, w);
        ctx.strokeStyle = existingBar ? '#fbbf24' : canPlace ? '#38bdf8' : '#ef4444';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, w);
      } else if (engine.summoningVanguardMode) {
        const valid = tile === 'lane' || tile === 'pad';
        ctx.fillStyle = valid ? 'rgba(56, 189, 248, 0.28)' : 'rgba(239, 68, 68, 0.24)';
        ctx.fillRect(x, y, w, w);
        ctx.strokeStyle = valid ? '#38bdf8' : '#ef4444';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, w);
      } else if (engine.tacticalBlinkTowerId !== null) {
        const blinkTower = engine.getTowerById(engine.tacticalBlinkTowerId);
        const inRange =
          blinkTower !== null &&
          Math.hypot(col - blinkTower.col, row - blinkTower.row) <= TACTICAL_BLINK_RADIUS;
        const canBlink =
          inRange &&
          isTileBuildable(grid, col, row, engine.towers) &&
          !engine.mazeBarricades.some((b) => b.col === col && b.row === row);
        ctx.fillStyle = canBlink ? 'rgba(34, 211, 238, 0.34)' : 'rgba(239, 68, 68, 0.24)';
        ctx.fillRect(x, y, w, w);
        ctx.strokeStyle = canBlink ? '#22d3ee' : '#ef4444';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, w);
      } else if (engine.relocatingTowerId !== null) {
        const canMove =
          isTileBuildable(grid, col, row, engine.towers) &&
          !engine.mazeBarricades.some((b) => b.col === col && b.row === row);
        ctx.fillStyle = canMove ? 'rgba(34, 211, 238, 0.28)' : 'rgba(239, 68, 68, 0.24)';
        ctx.fillRect(x, y, w, w);
      } else if (engine.selectedBuildHero) {
        const blocked = new Set<string>(engine.mazeBarricades.map((b) => `${b.col},${b.row}`));
        if (mazingOpen) {
          for (const t of engine.towers) blocked.add(`${t.col},${t.row}`);
        }
        const mazingValid =
          !mazingOpen ||
          canPlaceMazeBlocker({ grid, lanes: stage.lanes }, col, row, blocked, reverseTrack, true);
        const buildable =
          isTileBuildable(grid, col, row, engine.towers) &&
          !engine.mazeBarricades.some((b) => b.col === col && b.row === row) &&
          mazingValid;
        const hero = HERO_BY_ID[engine.selectedBuildHero];
        const previewRange = hero.range + mastery.rangeBonus;

        ctx.fillStyle = buildable ? 'rgba(16, 185, 129, 0.22)' : 'rgba(239, 68, 68, 0.22)';
        ctx.fillRect(x, y, w, w);

        if (buildable) {
          ctx.beginPath();
          ctx.arc(cx, cy, previewRange * vp.tileSize, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.save();
          ctx.globalAlpha = 0.72;
          ctx.translate(cx, cy - vp.tileSize * 0.11);
          paintDotaHero(ctx, {
            heroId: engine.selectedBuildHero,
            u: vp.tileSize * 0.56,
            recoil: 0,
            level: 1,
            timeSec,
            glyphActive: false,
            aimAngle: 0,
          });
          ctx.restore();

          // Preview Duo Synergies that will activate with nearby deployed heroes
          const previewSynergies: string[] = [];
          for (const syn of HERO_SYNERGIES) {
            const [hA, hB] = syn.heroes;
            if (hA !== engine.selectedBuildHero && hB !== engine.selectedBuildHero) continue;
            const partnerId = hA === engine.selectedBuildHero ? hB : hA;
            for (const ally of engine.towers) {
              if (ally.heroId !== partnerId) continue;
              if (Math.hypot(ally.col - col, ally.row - row) <= syn.radius) {
                if (!previewSynergies.includes(syn.name)) {
                  previewSynergies.push(syn.name);
                }
                const ax = vp.offsetX + (ally.col + 0.5) * vp.tileSize;
                const ay = vp.offsetY + (ally.row + 0.5) * vp.tileSize;
                ctx.save();
                ctx.strokeStyle = syn.accentColor;
                ctx.lineWidth = 2.2;
                ctx.setLineDash([5, 4]);
                ctx.lineDashOffset = -timeSec * 16;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.lineTo(ax, ay);
                ctx.stroke();
                ctx.restore();
              }
            }
          }
          const coveredLanes = countCoveredLaneTiles(grid, col, row, previewRange);
          if (previewSynergies.length > 0 || coveredLanes > 0) {
            ctx.save();
            const label =
              previewSynergies.length > 0
                ? `Duo: ${previewSynergies.join(' + ')} · ${coveredLanes} lane`
                : `${coveredLanes} lane tiles`;
            ctx.font = `700 ${Math.max(10, Math.round(vp.tileSize * 0.21))}px ui-sans-serif, system-ui, sans-serif`;
            const tw = ctx.measureText(label).width + 12;
            const bx = Math.max(4, Math.min(width - tw - 4, cx - tw / 2));
            const by = Math.max(4, cy - vp.tileSize * 0.86);
            ctx.fillStyle = 'rgba(10, 15, 26, 0.92)';
            ctx.strokeStyle =
              previewSynergies.length > 0
                ? 'rgba(251, 191, 36, 0.85)'
                : 'rgba(56, 189, 248, 0.72)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.roundRect(bx, by, tw, 18, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = previewSynergies.length > 0 ? '#fde68a' : '#bae6fd';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, bx + tw / 2, by + 9.5);
            ctx.restore();
          }
        }
      }
    }
  }

  // Hovered existing tower subtle range preview (O(1) spatial lookup)
  if (engine.phase === 'playing' && engine.hoveredTile && !engine.targetingSpell) {
    const hoveredTower = engine.getTowerAtTile(engine.hoveredTile.col, engine.hoveredTile.row);
    if (hoveredTower && hoveredTower.id !== engine.selectedTowerId) {
      const stats = engine.getTowerStats(hoveredTower);
      const hx = vp.offsetX + (hoveredTower.col + 0.5) * vp.tileSize;
      const hy = vp.offsetY + (hoveredTower.row + 0.5) * vp.tileSize;
      ctx.beginPath();
      ctx.arc(hx, hy, stats.range * vp.tileSize, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Draw Precomputed Duo Synergy Links between allied Heroes in range
  if (engine.activeSynergyLinks.length > 0) {
    ctx.save();
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 5]);
    ctx.lineDashOffset = -timeSec * 14;
    ctx.globalAlpha = 0.38;
    for (let i = 0; i < engine.activeSynergyLinks.length; i++) {
      const link = engine.activeSynergyLinks[i];
      ctx.strokeStyle = link.color;
      ctx.beginPath();
      ctx.moveTo(vp.offsetX + (link.aCol + 0.5) * vp.tileSize, vp.offsetY + (link.aRow + 0.5) * vp.tileSize);
      ctx.lineTo(vp.offsetX + (link.bCol + 0.5) * vp.tileSize, vp.offsetY + (link.bRow + 0.5) * vp.tileSize);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Selected Tower Range Circle, Localized Support Aura Ring & Active Target Tether (O(1) lookups)
  if (engine.selectedTowerId !== null) {
    const sel = engine.getTowerById(engine.selectedTowerId);
    if (sel) {
      const stats = engine.getTowerStats(sel);
      const selHero = HERO_BY_ID[sel.heroId];
      const providedAura = getProvidedSupportAura(selHero);
      const cx = vp.offsetX + (sel.col + 0.5) * vp.tileSize;
      const cy = vp.offsetY + (sel.row + 0.5) * vp.tileSize;

      // Support Aura radius ring (2.25 tiles) showing allied buff coverage
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, SUPPORT_AURA_RADIUS * vp.tileSize, 0, Math.PI * 2);
      ctx.strokeStyle = providedAura.color;
      ctx.globalAlpha = 0.34;
      ctx.setLineDash([3, 4]);
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Highlight nearby allied towers receiving this Hero's Support Aura
      const auraSq = SUPPORT_AURA_RADIUS * SUPPORT_AURA_RADIUS;
      for (let i = 0; i < engine.towers.length; i++) {
        const ally = engine.towers[i];
        if (ally.id === sel.id) continue;
        const dx = ally.col - sel.col;
        const dy = ally.row - sel.row;
        if (dx * dx + dy * dy <= auraSq) {
          const ax = vp.offsetX + (ally.col + 0.5) * vp.tileSize;
          const ay = vp.offsetY + (ally.row + 0.5) * vp.tileSize;
          ctx.save();
          ctx.beginPath();
          ctx.arc(ax, ay, vp.tileSize * 0.42, 0, Math.PI * 2);
          ctx.strokeStyle = providedAura.color;
          ctx.globalAlpha = 0.65;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.beginPath();
      ctx.arc(cx, cy, stats.range * vp.tileSize, 0, Math.PI * 2);
      ctx.fillStyle = sel.hasScepter ? 'rgba(96, 165, 250, 0.08)' : 'rgba(250, 204, 21, 0.08)';
      ctx.fill();
      ctx.strokeStyle = sel.hasScepter ? 'rgba(96, 165, 250, 0.78)' : 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 1.75;
      ctx.stroke();

      // Ghost Range Preview when hovering Lv2/Lv3/Shard/Scepter/MoonShard/Paragon/Item
      if (engine.upgradeRangePreview && engine.upgradeRangePreview.towerId === sel.id) {
        const preview = engine.upgradeRangePreview;
        const nextLaneTiles = countCoveredLaneTiles(grid, sel.col, sel.row, preview.nextRange);
        const curLaneTiles = countCoveredLaneTiles(grid, sel.col, sel.row, stats.range);
        const deltaTiles = Math.max(0, nextLaneTiles - curLaneTiles);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, preview.nextRange * vp.tileSize, 0, Math.PI * 2);
        ctx.strokeStyle = preview.color;
        ctx.globalAlpha = 0.92;
        ctx.setLineDash([6, 4]);
        ctx.lineDashOffset = -timeSec * 18;
        ctx.lineWidth = 2.1;
        ctx.stroke();
        ctx.setLineDash([]);

        const badgeText =
          deltaTiles > 0 ? `${preview.label} (+${deltaTiles} lane)` : preview.label;
        ctx.font = `700 ${Math.max(10, Math.round(vp.tileSize * 0.2))}px ui-sans-serif, system-ui, sans-serif`;
        const bw = ctx.measureText(badgeText).width + 12;
        const bx = Math.max(4, Math.min(width - bw - 4, cx - bw / 2));
        const by = Math.max(4, cy - preview.nextRange * vp.tileSize - 22);
        ctx.fillStyle = 'rgba(10, 14, 24, 0.94)';
        ctx.strokeStyle = preview.color;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, bx + bw / 2, by + 9.5);
        ctx.restore();
      }

      // Draw targeting tether to current locked creep
      if (sel.activeTargetId != null) {
        const locked = engine.getCreepById(sel.activeTargetId);
        if (locked && !locked.dead) {
          const lx = vp.offsetX + locked.x * vp.tileSize;
          const ly = vp.offsetY + locked.y * vp.tileSize;
          ctx.save();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.52)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 4]);
          ctx.lineDashOffset = -timeSec * 22;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(lx, ly);
          ctx.stroke();
          ctx.setLineDash([]);

          const tr = locked.radius * vp.tileSize * 1.18;
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(lx, ly, tr, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  const glyphOn = engine.glyphActiveTimer > 0;
  // Draw Towers
  let hoveredTowerReadout: { tower: Tower; dps: number } | null = null;
  for (let i = 0; i < engine.towers.length; i++) {
    const tower = engine.towers[i];
    const towerStats = engine.getTowerStats(tower);
    if (
      engine.phase === 'playing' &&
      engine.hoveredTile &&
      !engine.targetingSpell &&
      !engine.selectedBuildHero &&
      tower.col === engine.hoveredTile.col &&
      tower.row === engine.hoveredTile.row &&
      tower.id !== engine.selectedTowerId
    ) {
      hoveredTowerReadout = { tower, dps: calculateHeroDps(towerStats) };
    }
    drawTower(
      ctx,
      vp,
      tower,
      towerStats,
      tower.id === engine.selectedTowerId,
      glyphOn,
      timeSec,
      portraitCache,
    );
  }

  // Crisp floating readout above hovered unselected hero tower
  if (hoveredTowerReadout) {
    const { tower, dps } = hoveredTowerReadout;
    const hero = HERO_BY_ID[tower.heroId];
    const hx = vp.offsetX + (tower.col + 0.5) * vp.tileSize;
    const hy = vp.offsetY + (tower.row + 0.5) * vp.tileSize;
    const tierTag = tower.isParagon ? 'Paragon' : `Lv${tower.level}`;
    const label = `${hero.name} · ${tierTag} · ${dps} DPS`;
    ctx.save();
    ctx.font = `700 ${Math.max(10, Math.round(vp.tileSize * 0.21))}px ui-sans-serif, system-ui, sans-serif`;
    const padX = 8;
    const boxW = ctx.measureText(label).width + padX * 2;
    const boxH = 20;
    const bx = Math.max(4, Math.min(vp.boardWidth - boxW - 4, hx - boxW / 2));
    const by = Math.max(4, hy - vp.tileSize * 0.88);
    ctx.fillStyle = 'rgba(10, 14, 23, 0.94)';
    ctx.strokeStyle = tower.isParagon ? '#e879f9' : '#fbbf24';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + boxW / 2, by + boxH / 2 + 0.5);
    ctx.restore();
  }

  // Draw Radiant Vanguard Guardians
  for (let i = 0; i < engine.guardians.length; i++) {
    const g = engine.guardians[i];
    const gx = vp.offsetX + g.x * vp.tileSize;
    const gy = vp.offsetY + g.y * vp.tileSize;
    const gr = vp.tileSize * 0.22;
    ctx.save();
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fillStyle = '#0284c7';
    ctx.fill();
    ctx.strokeStyle = g.blockingCreepId ? '#fde047' : '#bae6fd';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Shield emblem inside knight
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(gx, gy - gr * 0.52);
    ctx.lineTo(gx + gr * 0.45, gy - gr * 0.15);
    ctx.lineTo(gx, gy + gr * 0.55);
    ctx.lineTo(gx - gr * 0.45, gy - gr * 0.15);
    ctx.closePath();
    ctx.fill();

    // Guardian HP bar
    const hpW = gr * 2.2;
    const hpRatio = Math.max(0, Math.min(1, g.hp / Math.max(1, g.maxHp)));
    ctx.fillStyle = 'rgba(6, 10, 18, 0.85)';
    ctx.fillRect(gx - hpW / 2 - 1, gy - gr - 6, hpW + 2, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(gx - hpW / 2, gy - gr - 5, hpW * hpRatio, 2);
    ctx.restore();
  }

  // Draw Collectible Map Runes
  for (let i = 0; i < engine.mapRunes.length; i++) {
    const rune = engine.mapRunes[i];
    const rx = vp.offsetX + rune.x * vp.tileSize;
    const ry = vp.offsetY + rune.y * vp.tileSize + Math.sin(timeSec * 4 + rune.id) * 2.5;
    const rr = vp.tileSize * 0.21;
    ctx.save();
    ctx.beginPath();
    ctx.arc(rx, ry, rr * 1.35, 0, Math.PI * 2);
    ctx.strokeStyle = rune.color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.fillStyle = '#090d14';
    ctx.fill();
    ctx.strokeStyle = rune.color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = rune.color;
    ctx.font = `800 ${Math.max(7, Math.round(vp.tileSize * 0.14))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rune.label.split(' ')[0].toUpperCase().slice(0, 4), rx, ry + 0.5);
    ctx.restore();
  }

  // Draw Roshan Drops (Aegis / Cheese / Refresher)
  for (let i = 0; i < engine.roshanDrops.length; i++) {
    const drop = engine.roshanDrops[i];
    const dx = vp.offsetX + drop.x * vp.tileSize;
    const dy = vp.offsetY + drop.y * vp.tileSize + Math.cos(timeSec * 3.5) * 2;
    const dr = vp.tileSize * 0.25;
    ctx.save();
    ctx.fillStyle = '#181007';
    ctx.strokeStyle = drop.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(dx, dy - dr);
    ctx.lineTo(dx + dr, dy);
    ctx.lineTo(dx, dy + dr);
    ctx.lineTo(dx - dr, dy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.font = `800 ${Math.max(8, Math.round(vp.tileSize * 0.15))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(drop.type === 'aegis' ? 'AEGIS' : drop.type === 'cheese' ? 'CHZ' : 'REF', dx, dy - dr - 7);
    ctx.restore();
  }

  // Draw Creeps
  for (let i = 0; i < engine.creeps.length; i++) {
    const creep = engine.creeps[i];
    drawCreep(ctx, vp, creep, timeSec, engine.colorblindMode, creep.id === engine.selectedCreepId);
  }

  // Draw Dota 2 Melee Cleaves, Katana Slashes, Phantom Strikes & Totem Slams
  for (let i = 0; i < engine.meleeSlashes.length; i++) {
    drawMeleeSlash(ctx, vp, engine.meleeSlashes[i]);
  }

  // Draw Signature Dota 2 Ranged Projectiles
  for (let i = 0; i < engine.projectiles.length; i++) {
    drawProjectile(ctx, vp, engine.projectiles[i], timeSec);
  }

  // Shockwaves (batched state)
  if (engine.shockwaves.length > 0) {
    ctx.save();
    ctx.lineWidth = 2.5;
    for (const s of engine.shockwaves) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.beginPath();
      ctx.arc(
        vp.offsetX + s.x * vp.tileSize,
        vp.offsetY + s.y * vp.tileSize,
        s.radius * vp.tileSize,
        0,
        Math.PI * 2,
      );
      ctx.strokeStyle = s.color;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Visual Lightning Arcs (batched state)
  if (engine.visualArcs.length > 0) {
    ctx.save();
    for (const arc of engine.visualArcs) {
      ctx.globalAlpha = Math.max(0, arc.life / arc.maxLife);
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = arc.width;
      ctx.beginPath();
      arc.points.forEach((pt, idx) => {
        const sx = vp.offsetX + pt.x * vp.tileSize;
        const sy = vp.offsetY + pt.y * vp.tileSize;
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
    }
    ctx.restore();
  }

  // Pooled Particles (batched state + skip outer save/restore if none active)
  const ox = vp.offsetX;
  const oy = vp.offsetY;
  const ts = vp.tileSize;
  ctx.save();
  for (let i = 0; i < engine.particles.length; i++) {
    const pt = engine.particles[i];
    if (!pt.active) continue;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(ox + pt.x * ts, oy + pt.y * ts, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Active Spell Targeting Reticle
  if (engine.phase === 'playing' && engine.targetingSpell && engine.pointerTilePos) {
    const def = SPELL_BY_ID[engine.targetingSpell];
    const rx = ox + engine.pointerTilePos.x * ts;
    const ry = oy + engine.pointerTilePos.y * ts;
    const rad = def.radius * ts;
    ctx.save();
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.fillStyle =
      engine.targetingSpell === 'laguna'
        ? 'rgba(249, 115, 22, 0.18)'
        : engine.targetingSpell === 'voodoo_hex'
          ? 'rgba(192, 132, 252, 0.2)'
          : 'rgba(34, 211, 238, 0.18)';
    ctx.fill();
    ctx.strokeStyle = def.accentColor;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.restore();
  }

  // Floating Damage / Gold Text Overlays (guard font & skip save/restore when empty)
  if (engine.floatingTexts.length > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    let lastFont = '';
    for (let i = 0; i < engine.floatingTexts.length; i++) {
      const ft = engine.floatingTexts[i];
      const progress = 1 - Math.max(0, ft.life) / Math.max(0.01, ft.maxLife);
      const alpha = progress < 0.6 ? 1 : Math.max(0, (1 - progress) / 0.4);
      const popScale =
        progress < 0.14
          ? 0.72 + (progress / 0.14) * 0.46
          : progress < 0.28
            ? 1.18 - ((progress - 0.14) / 0.14) * 0.18
            : 1;

      ctx.globalAlpha = alpha;
      const fontSize = Math.round(Math.max(11, ts * 0.22 * ft.scale * popScale));
      const fx = ox + ft.x * ts;
      const fy = oy + ft.y * ts;
      const stroke = ft.strokeColor ?? 'rgba(6, 10, 18, 0.94)';

      if (ft.subText) {
        const subSize = Math.max(8, Math.round(fontSize * 0.46));
        const subFont = `700 ${subSize}px "JetBrains Mono", monospace`;
        if (subFont !== lastFont) {
          ctx.font = subFont;
          lastFont = subFont;
        }
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.5;
        const subY = fy - fontSize * 0.72;
        ctx.strokeText(ft.subText, fx, subY);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.subText, fx, subY);
      }

      const mainFont = `700 ${fontSize}px "JetBrains Mono", monospace`;
      if (mainFont !== lastFont) {
        ctx.font = mainFont;
        lastFont = mainFont;
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = ft.kind === 'crit' ? 4 : 3.2;
      ctx.strokeText(ft.text, fx, fy);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, fx, fy);
    }
    ctx.restore();
  }

  // Tactical Strategy Pings (3-second sonar beacon markers)
  if (engine.tacticalPings.length > 0) {
    drawTacticalPings(ctx, vp, engine.tacticalPings, timeSec);
  }

  ctx.restore();
}

function drawSpawnGate(
  ctx: CanvasRenderingContext2D,
  vp: BoardViewport,
  lanes: GridCoord[][],
  timeSec: number,
) {
  const pulse = 0.85 + Math.sin(timeSec * 3) * 0.15;
  const seen = new Set<string>();

  for (const lane of lanes) {
    const wp = lane[0];
    const key = `${wp.col},${wp.row}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const cx = vp.offsetX + (wp.col + 0.5) * vp.tileSize;
    const cy = vp.offsetY + (wp.row + 0.5) * vp.tileSize;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, vp.tileSize * 0.38 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.28)';
    ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fecaca';
    ctx.font = `700 ${Math.max(10, Math.round(vp.tileSize * 0.2))}px "Cinzel", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DIRE', cx, cy);
    ctx.restore();
  }
}

function drawAncientShrine(
  ctx: CanvasRenderingContext2D,
  vp: BoardViewport,
  lanes: GridCoord[][],
  engine: GameEngine,
  timeSec: number,
) {
  const seen = new Set<string>();
  const r = vp.tileSize * 0.36;

  for (const lane of lanes) {
    const wp = lane[lane.length - 1];
    const key = `${wp.col},${wp.row}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const cx = vp.offsetX + (wp.col + 0.5) * vp.tileSize;
    const cy = vp.offsetY + (wp.row + 0.5) * vp.tileSize;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(timeSec * 1.5) * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.72, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
    ctx.fillStyle =
      engine.ancientHp > Math.ceil(engine.maxAncientHp * 0.3) ? '#10b981' : '#f59e0b';
    ctx.fill();
    ctx.strokeStyle = '#d1fae5';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawTower(
  ctx: CanvasRenderingContext2D,
  vp: BoardViewport,
  tower: Tower,
  stats: ComputedTowerStats,
  isSelected: boolean,
  glyphActive: boolean,
  timeSec: number,
  _portraitCache: Map<string, HTMLImageElement>,
) {
  const hero = HERO_BY_ID[tower.heroId];
  const cx = vp.offsetX + (tower.col + 0.5) * vp.tileSize;
  const cy = vp.offsetY + (tower.row + 0.5) * vp.tileSize;
  const radius = vp.tileSize * 0.47;
  const moveX = (tower.moveOffsetX ?? 0) * vp.tileSize;
  const moveY = (tower.moveOffsetY ?? 0) * vp.tileSize;
  const lungeOffset = tower.recoil * vp.tileSize * 0.1 - (tower.windupProgress ?? 0) * vp.tileSize * 0.045;
  const rx = cx + moveX + Math.cos(tower.angle) * lungeOffset;
  const ry = cy + moveY + Math.sin(tower.angle) * lungeOffset;

  ctx.save();

  // Paragon Cosmic Halo & Orbiting Stars
  if (tower.isParagon) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(timeSec * 1.1);
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * radius * 1.24, Math.sin(a) * radius * 1.24, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Ultimate Ready or Active Aura
  if (tower.ultActiveTimer > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * (1.16 + Math.sin(timeSec * 10) * 0.04), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  } else if (tower.ultCooldown <= 0 && tower.disabledTimer <= 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.07, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  // Selection halo ring + attack readiness progress arc
  if (isSelected) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.12)';
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const atkPeriod = 1 / Math.max(0.1, stats.attackRate);
    const readyRatio = Math.max(0, Math.min(1, 1 - tower.cooldown / atkPeriod));
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.04, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * readyRatio);
    ctx.strokeStyle = readyRatio >= 0.98 ? '#34d399' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Celebratory Level-Up Golden Sparkles on the hero
  if (tower.levelUpTimer > 0) {
    const fade = Math.min(1, tower.levelUpTimer / 0.8);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * (1.22 + Math.sin(timeSec * 8) * 0.06), 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = timeSec * 4.2 + (i * Math.PI) / 2;
      const sx = cx + Math.cos(a) * radius * 1.15;
      const sy = cy + Math.sin(a) * radius * 1.15;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 4);
      ctx.lineTo(sx + 2.5, sy);
      ctx.lineTo(sx, sy + 4);
      ctx.lineTo(sx - 2.5, sy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Ground shadow
  ctx.beginPath();
  ctx.ellipse(cx, cy + radius * 0.36, radius * 1.0, radius * 0.74, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.fill();

  // Primary Attribute crest color on outer Dota 2 pedestal ring
  const attrColor =
    hero.primaryAttribute === 'strength'
      ? '#ef4444'
      : hero.primaryAttribute === 'agility'
        ? '#10b981'
        : hero.primaryAttribute === 'universal'
          ? '#f59e0b'
          : '#38bdf8';

  const tierStrokeColor = tower.isParagon
    ? '#e879f9'
    : tower.level === 3
      ? '#fbbf24'
      : tower.level === 2
        ? '#cbd5e1'
        : attrColor;

  // Distinct Dota 2 Tower Pedestal Architecture per Tier:
  // Lv1 = Circular Stone Outpost | Lv2 = Octagonal Steel Bastion + 4 Pylons
  // Lv3 = Octagonal Golden Radiant Sanctum + 6 Obelisks | Paragon = Cosmic Ancient Citadel
  const drawOctagonPath = (r: number, rotOffset = Math.PI / 8) => {
    ctx.beginPath();
    for (let s = 0; s < 8; s++) {
      const a = rotOffset + (s * Math.PI) / 4;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  if (tower.level === 1 && !tower.isParagon) {
    // Tier I: Carved circular Outpost stone pad
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.93, 0, Math.PI * 2);
    const pedGrad = ctx.createRadialGradient(
      cx - radius * 0.18,
      cy - radius * 0.22,
      radius * 0.1,
      cx,
      cy,
      radius * 0.93,
    );
    pedGrad.addColorStop(0, '#202f49');
    pedGrad.addColorStop(1, '#09101c');
    ctx.fillStyle = pedGrad;
    ctx.fill();
    ctx.strokeStyle = tierStrokeColor;
    ctx.lineWidth = 2.1;
    ctx.stroke();
  } else {
    // Tier II / III / Paragon: Faceted Octagonal Bastion / Sanctum / Citadel plinth
    const outerR = tower.isParagon
      ? radius * 1.03
      : tower.level === 3
        ? radius * 0.99
        : radius * 0.96;
    drawOctagonPath(outerR);
    const pedGrad = ctx.createRadialGradient(
      cx - radius * 0.16,
      cy - radius * 0.2,
      radius * 0.08,
      cx,
      cy,
      outerR,
    );
    if (tower.isParagon) {
      pedGrad.addColorStop(0, '#3b1c5a');
      pedGrad.addColorStop(0.6, '#1c1238');
      pedGrad.addColorStop(1, '#090716');
    } else if (tower.level === 3) {
      pedGrad.addColorStop(0, '#3e3015');
      pedGrad.addColorStop(0.6, '#1b2236');
      pedGrad.addColorStop(1, '#090f1b');
    } else {
      pedGrad.addColorStop(0, '#2a3d5c');
      pedGrad.addColorStop(1, '#0a1220');
    }
    ctx.fillStyle = pedGrad;
    ctx.fill();
    ctx.strokeStyle = tierStrokeColor;
    ctx.lineWidth = tower.isParagon ? 2.8 : 2.5;
    ctx.stroke();

    // Inner beveled stone step
    drawOctagonPath(outerR * 0.82);
    ctx.strokeStyle =
      tower.isParagon
        ? 'rgba(240, 171, 252, 0.45)'
        : tower.level === 3
          ? 'rgba(253, 224, 71, 0.45)'
          : 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Corner Rune Pylons / Radiant Obelisks (4 at Lv2, 6 at Lv3, 8 at Paragon)
    const pylonCount = tower.isParagon ? 8 : tower.level === 3 ? 6 : 4;
    const pylonAngles =
      pylonCount === 4
        ? [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]
        : Array.from({ length: pylonCount }, (_, idx) => (idx * Math.PI * 2) / pylonCount - Math.PI / 2);

    for (const a of pylonAngles) {
      const px = cx + Math.cos(a) * (outerR * 0.92);
      const py = cy + Math.sin(a) * (outerR * 0.92);
      // Energy conduit on Lv3 & Paragon
      if (tower.level >= 3 || tower.isParagon) {
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * radius * 0.56, cy + Math.sin(a) * radius * 0.56);
        ctx.lineTo(px, py);
        ctx.strokeStyle = tower.isParagon ? 'rgba(232, 121, 249, 0.5)' : 'rgba(251, 191, 36, 0.48)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      const pR = Math.max(2.3, vp.tileSize * (tower.level >= 3 || tower.isParagon ? 0.062 : 0.052));
      ctx.beginPath();
      ctx.arc(px, py, pR, 0, Math.PI * 2);
      ctx.fillStyle = tower.isParagon ? '#f0abfc' : tower.level === 3 ? '#fde047' : attrColor;
      ctx.fill();
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }

  // Level 3 ascended rotating Radiant rune halo
  if (tower.level === 3 && !tower.isParagon) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(timeSec * 0.65);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.62)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.07, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Inner hero accent rune ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.72, 0, Math.PI * 2);
  ctx.strokeStyle = hero.accentColor;
  ctx.globalAlpha = tower.level >= 2 || tower.isParagon ? 0.62 : 0.46;
  ctx.lineWidth = tower.level >= 2 || tower.isParagon ? 1.6 : 1.3;
  ctx.stroke();
  ctx.globalAlpha = 1;

  const ultCastTimer = tower.ultCastTimer ?? 0;

  // Battlefield movement signature bursts (spin vortex, blink streak, slam ground shock)
  if (
    ultCastTimer > 0 &&
    (tower.heroId === 'juggernaut' || tower.heroId === 'axe' || tower.heroId === 'kez')
  ) {
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(timeSec * 14);
    ctx.strokeStyle = tower.heroId === 'axe' ? 'rgba(239, 68, 68, 0.78)' : 'rgba(251, 191, 36, 0.78)';
    ctx.lineWidth = Math.max(2, vp.tileSize * 0.065);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.15, 0, Math.PI * 1.45);
    ctx.stroke();
    ctx.restore();
  } else if (
    (tower.recoil > 0.45 || ultCastTimer > 0) &&
    (tower.heroId === 'phantom_assassin' ||
      tower.heroId === 'anti_mage' ||
      tower.heroId === 'riki' ||
      tower.heroId === 'void_spirit')
  ) {
    ctx.save();
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.48)';
    ctx.lineWidth = Math.max(2, vp.tileSize * 0.075);
    ctx.beginPath();
    ctx.moveTo(rx - Math.cos(tower.angle) * vp.tileSize * 0.34, ry - Math.sin(tower.angle) * vp.tileSize * 0.34);
    ctx.lineTo(rx, ry);
    ctx.stroke();
    ctx.restore();
  } else if (
    (tower.recoil > 0.45 || ultCastTimer > 0) &&
    (tower.heroId === 'earthwarden' ||
      tower.heroId === 'primal_beast' ||
      tower.heroId === 'centaur_warrunner')
  ) {
    const slamAlpha = Math.max(tower.recoil, ultCastTimer / 0.72) * 0.52;
    ctx.save();
    ctx.strokeStyle = `rgba(251, 191, 36, ${slamAlpha})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(rx, ry + radius * 0.25, radius * 1.12, radius * 0.56, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Upright animated heroic Dota 2 character (standing tall over Rune pedestal, aiming weapon, winding up & lunging on attack)
  const rareIdleRaw = Math.max(0, Math.min(1, (tower.rareIdleTimer ?? 0) / 2.2));
  const rareIdle = rareIdleRaw > 0 ? Math.sin(rareIdleRaw * Math.PI) : 0;
  const isPatrolling = tower.disabledTimer <= 0 && (tower.activeTargetId === null ? rareIdle <= 0.02 : true);
  const moveSpeed = tower.disabledTimer > 0 ? 0 : tower.activeTargetId !== null ? 0.55 : isPatrolling ? 0.42 : 0;
  ctx.save();
  ctx.translate(rx, ry - vp.tileSize * 0.14);
  paintDotaHero(ctx, {
    heroId: tower.heroId,
    u: vp.tileSize * 0.47,
    recoil: tower.recoil,
    windup: tower.windupProgress ?? 0,
    walkPhase: tower.walkPhase ?? 0,
    rareIdle,
    moveSpeed,
    level: tower.level,
    timeSec,
    glyphActive,
    aimAngle: tower.angle,
    ultActive: tower.ultActiveTimer > 0,
    isParagon: Boolean(tower.isParagon),
    attackSeq: tower.attackSeq ?? 0,
    ultCastTimer,
    activeTarget: tower.activeTargetId !== null,
  });
  ctx.restore();

  // Level stars along bottom edge of pedestal + Tier emblem
  const starR = Math.max(3, vp.tileSize * 0.065);
  for (let lvl = 0; lvl < tower.level; lvl++) {
    const sx = cx + (lvl - (tower.level - 1) / 2) * (vp.tileSize * 0.19);
    const sy = cy + radius * 0.94;
    ctx.beginPath();
    ctx.arc(sx, sy, starR, 0, Math.PI * 2);
    ctx.fillStyle = tower.isParagon ? '#f0abfc' : '#fbbf24';
    ctx.fill();
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Unpicked Lv2 / Lv3 Talent Beacon at top-left of pedestal
  const hasPendingTalent =
    (tower.level >= 2 && tower.talentLv2 === null) ||
    (tower.level >= 3 && tower.talentLv3 === null);
  if (hasPendingTalent) {
    const pulse = 1 + Math.sin(timeSec * 6.5) * 0.1;
    const txBadge = cx - radius * 0.78;
    const tyBadge = cy - radius * 0.74;
    const badgeR = Math.max(5.8, vp.tileSize * 0.125) * pulse;
    ctx.save();
    ctx.beginPath();
    ctx.arc(txBadge, tyBadge, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#090d14';
    ctx.font = `800 ${Math.max(7, Math.round(vp.tileSize * 0.15))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+T', txBadge, tyBadge + 0.5);
    ctx.restore();
  }

  // Ultimate Ready indicator gem at bottom-left of pedestal
  if (tower.ultCooldown <= 0 && tower.disabledTimer <= 0 && tower.ultActiveTimer <= 0) {
    const uxBadge = cx - radius * 0.82;
    const uyBadge = cy + radius * 0.56;
    const ur = Math.max(3.1, vp.tileSize * 0.062);
    ctx.beginPath();
    ctx.arc(uxBadge, uyBadge, ur, 0, Math.PI * 2);
    ctx.fillStyle = '#22d3ee';
    ctx.fill();
    ctx.strokeStyle = '#082f49';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Equipped item arcane squares at top-right of pedestal
  tower.items.forEach((itemId, idx) => {
    const ix = cx + radius * 0.78;
    const iy = cy - radius * 0.62 + idx * (vp.tileSize * 0.19);
    const sz = Math.max(6, vp.tileSize * 0.13);
    ctx.beginPath();
    ctx.roundRect(ix - sz * 0.5, iy - sz * 0.5, sz, sz, 2);
    ctx.fillStyle = ITEM_BY_ID[itemId].accentColor;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  });

  // Aghanim's Shard cyan crystal at top-center of pedestal
  if (tower.hasShard) {
    const sx = cx;
    const sy = cy - radius * 0.94;
    const sr = Math.max(4.0, vp.tileSize * 0.088);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr * 1.15);
    ctx.lineTo(sx + sr * 0.8, sy);
    ctx.lineTo(sx, sy + sr * 1.15);
    ctx.lineTo(sx - sr * 0.8, sy);
    ctx.closePath();
    ctx.fillStyle = '#22d3ee';
    ctx.fill();
    ctx.strokeStyle = '#ecfeff';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }

  // Moon Shard violet crescent at left rim of pedestal
  if (tower.hasMoonShard) {
    const mx = cx - radius * 0.9;
    const my = cy - radius * 0.08;
    const mr = Math.max(4.2, vp.tileSize * 0.09);
    ctx.save();
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fillStyle = '#a855f7';
    ctx.fill();
    ctx.strokeStyle = '#f3e8ff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx + mr * 0.35, my - mr * 0.15, mr * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = '#090d14';
    ctx.fill();
    ctx.restore();
  }

  // Veteran Scaling Stacks chevron pip at upper-right-center rim when >= 3 stacks
  const stacks = getTowerScalingStacks(tower);
  if (stacks >= 3) {
    const vx = cx + radius * 0.44;
    const vy = cy - radius * 0.88;
    ctx.save();
    ctx.beginPath();
    ctx.arc(vx, vy, Math.max(3.2, vp.tileSize * 0.068), 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  // Aghanim's Scepter sapphire-violet crest crystal at bottom-right of pedestal
  if (tower.hasScepter) {
    const sx = cx + radius * 0.78;
    const sy = cy + radius * 0.62;
    const sr = Math.max(4.4, vp.tileSize * 0.095);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr * 1.18);
    ctx.lineTo(sx + sr * 0.85, sy);
    ctx.lineTo(sx, sy + sr * 1.18);
    ctx.lineTo(sx - sr * 0.85, sy);
    ctx.closePath();
    ctx.fillStyle = '#3b82f6';
    ctx.fill();
    ctx.strokeStyle = '#c4b5fd';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  // Roshan Tower Silence / Disarm lock indicator
  if (tower.disabledTimer > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.96, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(127, 29, 29, 0.42)';
    ctx.fill();
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    const lockR = Math.max(6, radius * 0.34);
    ctx.strokeStyle = '#fecaca';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - lockR, cy - lockR);
    ctx.lineTo(cx + lockR, cy + lockR);
    ctx.moveTo(cx + lockR, cy - lockR);
    ctx.lineTo(cx - lockR, cy + lockR);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawRouteChevrons(
  ctx: CanvasRenderingContext2D,
  vp: BoardViewport,
  lanes: GridCoord[][],
  reverseTrack: boolean,
  timeSec: number,
) {
  ctx.save();
  const phase = (timeSec * 1.4) % 1;
  ctx.strokeStyle = reverseTrack ? 'rgba(56, 189, 248, 0.42)' : 'rgba(251, 191, 36, 0.34)';
  ctx.lineWidth = Math.max(1.5, vp.tileSize * 0.055);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const lane of lanes) {
    for (let i = 0; i < lane.length - 1; i++) {
      const a = lane[i];
      const b = lane[i + 1];
      const ax = vp.offsetX + (a.col + 0.5) * vp.tileSize;
      const ay = vp.offsetY + (a.row + 0.5) * vp.tileSize;
      const bx = vp.offsetX + (b.col + 0.5) * vp.tileSize;
      const by = vp.offsetY + (b.row + 0.5) * vp.tileSize;
      const angle = Math.atan2(by - ay, bx - ax);
      const t = phase;
      const px = ax + (bx - ax) * t;
      const py = ay + (by - ay) * t;
      const sz = vp.tileSize * 0.15;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-sz * 0.65, -sz * 0.7);
      ctx.lineTo(sz * 0.55, 0);
      ctx.lineTo(-sz * 0.65, sz * 0.7);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawMeleeSlash(
  ctx: CanvasRenderingContext2D,
  vp: BoardViewport,
  slash: MeleeSlash,
) {
  const ratio = Math.max(0, Math.min(1, slash.life / Math.max(0.01, slash.maxLife)));
  const progress = 1 - ratio;
  const ts = vp.tileSize;
  const hx = vp.offsetX + slash.x * ts;
  const hy = vp.offsetY + slash.y * ts;
  const tx = vp.offsetX + slash.targetX * ts;
  const ty = vp.offsetY + slash.targetY * ts;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const weapon = EXTRA_HERO_VISUALS[slash.heroId as ExtraHeroId]?.weapon;

  if (
    slash.heroId === 'storm_knight' ||
    weapon === 'axe' ||
    weapon === 'greatsword' ||
    weapon === 'spear'
  ) {
    // Wide forward sweeping cleave arc cone from Hero toward target
    const cleaveR = Math.max(ts * 0.72, slash.radius * ts * (0.62 + progress * 0.34));
    ctx.translate(hx, hy);
    ctx.rotate(slash.angle);
    ctx.globalAlpha = ratio * 0.4;
    ctx.fillStyle = slash.isCrit ? '#fb7185' : slash.color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, cleaveR, -0.78, 0.78);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = Math.min(1, ratio * 1.15);
    ctx.strokeStyle = slash.isCrit ? '#fde047' : slash.color;
    ctx.lineWidth = Math.max(3, ts * 0.085 * ratio);
    ctx.beginPath();
    ctx.arc(0, 0, cleaveR, -0.76, 0.76);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.4, ts * 0.038 * ratio);
    ctx.beginPath();
    ctx.arc(0, 0, cleaveR * 0.96, -0.64, 0.64);
    ctx.stroke();
  } else if (
    slash.heroId === 'earthwarden' ||
    weapon === 'hammer' ||
    weapon === 'anchor' ||
    weapon === 'flail'
  ) {
    // Heavy blunt slam: radiating shock fissures at impact
    const crackR = ts * (0.48 + progress * 0.55);
    ctx.translate(tx, ty);
    ctx.globalAlpha = Math.min(1, ratio * 1.2);
    ctx.strokeStyle = slash.heroId === 'earthwarden' ? '#f59e0b' : slash.color;
    ctx.lineWidth = Math.max(2.4, ts * 0.07 * ratio);
    for (let k = 0; k < 5; k++) {
      const a = slash.angle + ((k - 2) * Math.PI) / 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * crackR * 0.52, Math.sin(a) * crackR * 0.52);
      ctx.lineTo(Math.cos(a + 0.16) * crackR, Math.sin(a + 0.16) * crackR);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, ts * 0.24 * ratio, 0, Math.PI * 2);
    ctx.fill();
  } else if (slash.heroId === 'juggernaut' || weapon === 'sword') {
    // Crisp curving katana/blade arc across the target
    const r = ts * (0.42 + progress * 0.18);
    ctx.translate(tx, ty);
    ctx.rotate(slash.angle);
    ctx.globalAlpha = Math.min(1, ratio * 1.2);
    ctx.strokeStyle = slash.isCrit ? '#fde047' : slash.color;
    ctx.lineWidth = Math.max(3, ts * (slash.isCrit ? 0.1 : 0.075) * ratio);
    ctx.beginPath();
    ctx.arc(-r * 0.45, 0, r * 1.15, -0.92, 0.92);
    ctx.stroke();

    ctx.strokeStyle = '#fff1f2';
    ctx.lineWidth = Math.max(1.5, ts * 0.036 * ratio);
    ctx.beginPath();
    ctx.arc(-r * 0.35, 0, r * 1.12, -0.75, 0.75);
    ctx.stroke();
  } else {
    // Dual Blades / Claws / Scythe / Phantom Assassin: lethal phantom X-slash on crit or swift diagonal cut
    const arm = ts * (slash.isCrit ? 0.58 : 0.38) * (0.85 + progress * 0.3);
    ctx.translate(tx, ty);
    ctx.rotate(slash.angle);
    ctx.globalAlpha = Math.min(1, ratio * 1.25);

    if (slash.isCrit) {
      ctx.strokeStyle = slash.heroId === 'phantom_assassin' ? '#ef4444' : slash.color;
      ctx.lineWidth = Math.max(3.5, ts * 0.1 * ratio);
      ctx.beginPath();
      ctx.moveTo(-arm, -arm * 0.75);
      ctx.lineTo(arm, arm * 0.75);
      ctx.moveTo(-arm, arm * 0.75);
      ctx.lineTo(arm, -arm * 0.75);
      ctx.stroke();

      ctx.strokeStyle = '#fecdd3';
      ctx.lineWidth = Math.max(1.6, ts * 0.04 * ratio);
      ctx.beginPath();
      ctx.moveTo(-arm * 0.85, -arm * 0.64);
      ctx.lineTo(arm * 0.85, arm * 0.64);
      ctx.moveTo(-arm * 0.85, arm * 0.64);
      ctx.lineTo(arm * 0.85, -arm * 0.64);
      ctx.stroke();
    } else {
      ctx.strokeStyle = slash.heroId === 'phantom_assassin' ? '#2dd4bf' : slash.color;
      ctx.lineWidth = Math.max(2.6, ts * 0.072 * ratio);
      ctx.beginPath();
      ctx.moveTo(-arm * 0.85, -arm * 0.45);
      ctx.lineTo(arm * 0.85, arm * 0.45);
      ctx.stroke();

      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = Math.max(1.2, ts * 0.032 * ratio);
      ctx.beginPath();
      ctx.moveTo(-arm * 0.72, -arm * 0.38);
      ctx.lineTo(arm * 0.72, arm * 0.38);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  vp: BoardViewport,
  p: Projectile,
  timeSec: number,
) {
  const px = vp.offsetX + p.x * vp.tileSize;
  const py = vp.offsetY + p.y * vp.tileSize;
  const angle = Math.atan2(p.lastTargetY - p.y, p.lastTargetX - p.x);
  const scale = p.isCrit ? 1.25 : 1;
  const r = Math.max(3.2, vp.tileSize * 0.11 * scale);
  const weapon = EXTRA_HERO_VISUALS[p.heroId as ExtraHeroId]?.weapon;

  ctx.save();
  ctx.translate(px, py);

  if (p.heroId === 'frost_ranger' || weapon === 'bow' || weapon === 'spear') {
    // Sleek Arrow / Spear aligned with flight angle
    ctx.rotate(angle);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = Math.max(1.8, r * 0.42);
    ctx.beginPath();
    ctx.moveTo(-r * 1.6, 0);
    ctx.lineTo(r * 1.1, 0);
    ctx.stroke();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(r * 1.75, 0);
    ctx.lineTo(r * 0.55, -r * 0.6);
    ctx.lineTo(r * 0.55, r * 0.6);
    ctx.closePath();
    ctx.fill();
  } else if (p.heroId === 'sniper' || weapon === 'rifle') {
    // High-velocity tracer round with long muzzle streak
    ctx.rotate(angle);
    ctx.strokeStyle = p.color;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = Math.max(2, r * 0.52);
    ctx.beginPath();
    ctx.moveTo(-r * 2.8, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(r * 0.45, 0, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.heroId === 'crystal_maiden') {
    // Rotating faceted ice shard diamond
    ctx.rotate(timeSec * 9 + p.id);
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.35);
    ctx.lineTo(r * 0.85, 0);
    ctx.lineTo(0, r * 1.35);
    ctx.lineTo(-r * 0.85, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (p.heroId === 'zeus') {
    // Jagged electric lightning lance
    ctx.rotate(angle);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = Math.max(2.2, r * 0.55);
    ctx.beginPath();
    ctx.moveTo(-r * 1.5, -r * 0.25);
    ctx.lineTo(-r * 0.3, r * 0.35);
    ctx.lineTo(r * 0.4, -r * 0.25);
    ctx.lineTo(r * 1.5, r * 0.1);
    ctx.stroke();
  } else if (
    p.heroId === 'invoker' ||
    p.heroId === 'flame_weaver' ||
    weapon === 'staff' ||
    weapon === 'orb' ||
    weapon === 'lute'
  ) {
    // Glowing arcane energy orb with comet tail
    ctx.rotate(angle);
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(-r * 0.65, 0, r * 1.55, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(r * 0.2, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Spinning glaive / throwing blade / projectile bolt
    ctx.rotate(timeSec * 12 + p.id);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.25, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawCreep(
  ctx: CanvasRenderingContext2D,
  vp: BoardViewport,
  creep: Creep,
  timeSec: number,
  colorblindMode = false,
  isSelected = false,
) {
  const cx = vp.offsetX + creep.x * vp.tileSize;
  const bob = creep.dead || creep.stunTimer > 0 ? 0 : Math.sin(creep.walkPhase) * (vp.tileSize * 0.025);
  const cy = vp.offsetY + creep.y * vp.tileSize + bob;
  const r = creep.radius * vp.tileSize;

  ctx.save();

  if (creep.dead) {
    ctx.globalAlpha = Math.max(0, creep.koTimer / 0.3);
  } else if (creep.phaseTimer > 0) {
    ctx.globalAlpha = 0.62;
  }

  // Enraged Dire Wave crimson jagged ring
  if (creep.isEnraged && !creep.dead) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.38, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Venomous Poison DoT toxic aura
  if ((creep.poisonTimer ?? 0) > 0 && !creep.dead) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.24, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Roshan slam telegraph ring
  if (creep.slamTelegraphTimer > 0 && !creep.dead) {
    ctx.beginPath();
    ctx.arc(cx, cy, vp.tileSize * 1.4, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.8)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Necro Acolyte heal-cast telegraph glow shortly before healing allies
  if (creep.type === 'acolyte' && !creep.dead && creep.hexTimer <= 0 && creep.abilityTimer < 0.75) {
    const pulse = 0.7 + Math.sin(timeSec * 14) * 0.3;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(52, 211, 153, ${0.45 * pulse})`;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // Night Stalker sprint wing-trail aura when sprinting (+55% speed) or Shadow Phasing
  if (creep.type === 'wolf' && !creep.dead && (creep.sprintTimer > 1.9 || creep.phaseTimer > 0)) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(creep.angle);
    ctx.strokeStyle = creep.phaseTimer > 0 ? 'rgba(232, 121, 249, 0.85)' : 'rgba(192, 132, 252, 0.72)';
    ctx.lineWidth = 1.6;
    for (const offsetY of [-r * 0.55, 0, r * 0.55]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, offsetY);
      ctx.lineTo(-r * 1.45, offsetY);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Dire Ghoul Unholy Frenzy crimson surge aura
  if (!creep.dead && creep.frenzyTimer > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.28, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.82)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Iron Fortify steel plating ring
  if (!creep.dead && creep.fortifyTimer > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.32, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Ground shadow + subtle faction underglow so dark Dire armor pops on stone lane
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.65, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fill();

  if (!creep.dead) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
    if (creep.isNeutral) {
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.82)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else if (creep.hexTimer > 0) {
      ctx.strokeStyle = 'rgba(216, 180, 254, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else if (creep.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else if (creep.type === 'roshan') {
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.65)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else {
      ctx.strokeStyle =
        creep.type === 'wolf'
          ? 'rgba(168, 85, 247, 0.46)'
          : creep.type === 'acolyte'
            ? 'rgba(16, 185, 129, 0.42)'
            : 'rgba(220, 38, 38, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // Selected Dire creep target reticle ring on ground
  if (isSelected && !creep.dead) {
    const reticleR = r * 1.48;
    const pulse = 0.8 + Math.sin(timeSec * 8) * 0.2;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.56, reticleR, reticleR * 0.48, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.9 * pulse})`;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Cardinal bracket ticks around target ellipse
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * (reticleR + 1), cy + r * 0.56 + dy * (reticleR * 0.48 + 1));
      ctx.lineTo(cx + dx * (reticleR + 5), cy + r * 0.56 + dy * (reticleR * 0.48 + 3.5));
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Upright 3/4 isometric animated Dota 2 Dire creep sprite with directional facing & KO animation
  const koRatio = creep.dead ? Math.max(0, creep.koTimer / 0.3) : 0;
  ctx.save();
  ctx.translate(cx, cy - r * 0.22);
  paintDireCreep(ctx, {
    type: creep.type,
    u: r * 1.18,
    aimAngle: creep.angle,
    walkPhase: creep.walkPhase,
    timeSec,
    hitFlash: creep.hitFlashTimer > 0,
    isEnraged: Boolean(creep.isEnraged),
    isNeutral: Boolean(creep.isNeutral),
    isSummoned: Boolean(creep.isSummoned),
    isFrenzy: creep.frenzyTimer > 0,
    isFortified: creep.fortifyTimer > 0,
    isSprint: creep.sprintTimer > 1.9,
    isPhased: creep.phaseTimer > 0,
    healCasting: creep.type === 'acolyte' && !creep.dead && creep.hexTimer <= 0 && creep.abilityTimer < 0.75,
    slamTelegraph: creep.slamTelegraphTimer > 0,
    isHexed: creep.hexTimer > 0,
    isDead: creep.dead,
    koRatio,
  });
  ctx.restore();

  // Active Protective Shield Dome (Fortified Barrier / Bone Ward / Aegis Shell)
  if (creep.shieldHp > 0 && !creep.dead) {
    const isAegis = creep.type === 'roshan';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.18, 0, Math.PI * 2);
    ctx.fillStyle = isAegis ? 'rgba(250, 204, 21, 0.14)' : 'rgba(56, 189, 248, 0.14)';
    ctx.fill();
    ctx.strokeStyle = isAegis ? 'rgba(251, 191, 36, 0.85)' : 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // Voodoo Hex curse diamond indicator
  if (creep.hexTimer > 0 && !creep.dead) {
    const hx = cx;
    const hy = cy - r - 17;
    ctx.fillStyle = '#e879f9';
    ctx.beginPath();
    ctx.moveTo(hx, hy - 4);
    ctx.lineTo(hx + 4, hy);
    ctx.lineTo(hx, hy + 4);
    ctx.lineTo(hx - 4, hy);
    ctx.closePath();
    ctx.fill();
  }

  // Frost slow crystal glint
  if (creep.slowTimer > 0 && !creep.dead) {
    ctx.fillStyle = 'rgba(103, 232, 249, 0.78)';
    const sx = cx + r * 0.78;
    const sy = cy - r * 0.35;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 4);
    ctx.lineTo(sx + 3, sy);
    ctx.lineTo(sx, sy + 4);
    ctx.lineTo(sx - 3, sy);
    ctx.closePath();
    ctx.fill();
  }

  // Orbiting stun stars crown indicator (unrotated)
  if (creep.stunTimer > 0 && !creep.dead) {
    ctx.fillStyle = '#fde047';
    for (let s = 0; s < 3; s++) {
      const a = timeSec * 6 + (s * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 6, cy - r - 6 + Math.sin(a) * 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Smart Health & Shield Bar
  if (!creep.dead) {
    const ratio = Math.max(0, Math.min(1, creep.hp / creep.maxHp));
    const displayRatio = Math.max(
      ratio,
      Math.min(1, (creep.displayHp ?? creep.hp) / creep.maxHp),
    );
    const totalArmor = creep.armor + creep.bonusArmor;
    const isImportant =
      creep.hp < creep.maxHp ||
      creep.shieldHp > 0 ||
      creep.type === 'roshan' ||
      creep.armorShred > 0 ||
      creep.bonusArmor > 0 ||
      creep.slowTimer > 0 ||
      creep.stunTimer > 0 ||
      creep.hexTimer > 0;

    const barW = Math.max(24, r * 2.45);
    const barH = creep.type === 'roshan' ? 6 : isImportant ? 4.5 : 2.5;
    const bx = cx - barW / 2;
    const by = cy - r - 10;

    ctx.fillStyle = isImportant ? 'rgba(6, 10, 18, 0.88)' : 'rgba(6, 10, 18, 0.55)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);

    // Trailing white-amber damage ghost bar
    if (displayRatio > ratio) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(bx, by, barW * displayRatio, barH);
    }

    // Dynamic health fill (Green -> Amber -> Crimson)
    ctx.fillStyle =
      creep.type === 'roshan'
        ? '#f59e0b'
        : ratio > 0.55
          ? '#22c55e'
          : ratio > 0.28
            ? '#f59e0b'
            : '#ef4444';
    ctx.fillRect(bx, by, barW * ratio, barH);

    // Reactive Shield Bar stacked directly above HP bar
    if (creep.shieldHp > 0 && creep.maxShieldHp > 0) {
      const shieldRatio = Math.max(0, Math.min(1, creep.shieldHp / creep.maxShieldHp));
      const sy = by - 3.5;
      ctx.fillStyle = 'rgba(6, 10, 18, 0.85)';
      ctx.fillRect(bx - 1, sy - 1, barW + 2, 3);
      ctx.fillStyle = creep.type === 'roshan' ? '#fde047' : '#38bdf8';
      ctx.fillRect(bx, sy, barW * shieldRatio, 2);
    }

    // Dire Ghoul active Regrow pulse dot
    if (
      creep.type === 'melee' &&
      creep.hexTimer <= 0 &&
      creep.timeSinceHit >= 1.35 &&
      creep.hp < creep.maxHp
    ) {
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(bx + barW + 5, by + barH * 0.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Armor shield indicator on armored, fortified, or shredded creeps
    const effectiveArmor = totalArmor - creep.armorShred;
    if (totalArmor >= 5 || creep.armorShred > 0) {
      const shieldX = bx - 8;
      const shieldY = by + barH * 0.5;
      ctx.fillStyle =
        creep.armorShred > 0 ? '#991b1b' : creep.bonusArmor > 0 ? '#1d4ed8' : '#334155';
      ctx.strokeStyle =
        creep.armorShred > 0 ? '#fb7185' : creep.bonusArmor > 0 ? '#93c5fd' : '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(shieldX, shieldY - 4.5);
      ctx.lineTo(shieldX + 4.5, shieldY - 2.5);
      ctx.lineTo(shieldX + 3.5, shieldY + 3);
      ctx.lineTo(shieldX, shieldY + 5);
      ctx.lineTo(shieldX - 3.5, shieldY + 3);
      ctx.lineTo(shieldX - 4.5, shieldY - 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 7px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.round(effectiveArmor)), shieldX, shieldY + 0.5);
    }

    // Colorblind shape indicator tag above special creeps
    if (colorblindMode && creep.type !== 'melee') {
      const tag =
        creep.type === 'wolf'
          ? '▲'
          : creep.type === 'siege'
            ? '■'
            : creep.type === 'acolyte'
              ? '+'
              : '★';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(tag, bx + barW + 7, by + barH * 0.5);
    }
  }

  ctx.restore();
}

function drawTacticalPings(
  ctx: CanvasRenderingContext2D,
  vp: BoardViewport,
  pings: TacticalPing[],
  timeSec: number,
) {
  for (const ping of pings) {
    const px = vp.offsetX + ping.x * vp.tileSize;
    const py = vp.offsetY + ping.y * vp.tileSize;
    const age = Math.max(0, ping.maxLife - ping.life);
    const fadeIn = Math.min(1, age / 0.14);
    const fadeOut = ping.life < 0.55 ? Math.max(0, ping.life / 0.55) : 1;
    const alpha = fadeIn * fadeOut;
    const remainingRatio = Math.max(0, Math.min(1, ping.life / Math.max(0.01, ping.maxLife)));
    const tileR = vp.tileSize * 0.45;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Ground radial beacon glow
    const grad = ctx.createRadialGradient(px, py, 2, px, py, tileR * 1.15);
    grad.addColorStop(0, `${ping.color}55`);
    grad.addColorStop(1, `${ping.color}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, tileR * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Two staggered expanding sonar pulse rings
    for (let ringIdx = 0; ringIdx < 2; ringIdx++) {
      const cycle = (age * 1.25 + ringIdx * 0.5) % 1;
      const ringR = tileR * (0.28 + cycle * 1.25);
      ctx.save();
      ctx.globalAlpha = alpha * (1 - cycle) * 0.85;
      ctx.strokeStyle = ping.color;
      ctx.lineWidth = 2.2 - cycle * 1.1;
      ctx.beginPath();
      ctx.arc(px, py, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp ground crosshair diamond
    const dSize = tileR * (0.42 + Math.sin(timeSec * 6) * 0.04);
    ctx.strokeStyle = ping.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py - dSize);
    ctx.lineTo(px + dSize, py);
    ctx.lineTo(px, py + dSize);
    ctx.lineTo(px - dSize, py);
    ctx.closePath();
    ctx.stroke();

    // Vertical light pillar rising from ground reticle to floating ping badge
    const pillarTopY = py - vp.tileSize * 0.72;
    const beamGrad = ctx.createLinearGradient(px, py, px, pillarTopY);
    beamGrad.addColorStop(0, ping.color);
    beamGrad.addColorStop(1, `${ping.color}20`);
    ctx.strokeStyle = beamGrad;
    ctx.lineWidth = Math.max(2, vp.tileSize * 0.06);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, pillarTopY);
    ctx.stroke();

    // Floating medallion + 3s countdown ring
    const bobY = pillarTopY - Math.abs(Math.sin(timeSec * 5)) * 3.5;
    const badgeR = Math.max(10, vp.tileSize * 0.22);

    ctx.fillStyle = 'rgba(9, 13, 20, 0.92)';
    ctx.beginPath();
    ctx.arc(px, bobY, badgeR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(px, bobY, badgeR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = ping.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, bobY, badgeR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * remainingRatio);
    ctx.stroke();

    // Distinct icon glyph inside badge (non-hue-only affordance)
    ctx.fillStyle = ping.color;
    ctx.strokeStyle = ping.color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (ping.kind === 'danger') {
      ctx.font = `800 ${Math.round(badgeR * 1.15)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', px, bobY + 0.5);
    } else if (ping.kind === 'build') {
      const arm = badgeR * 0.42;
      ctx.beginPath();
      ctx.moveTo(px - arm, bobY);
      ctx.lineTo(px + arm, bobY);
      ctx.moveTo(px, bobY - arm);
      ctx.lineTo(px, bobY + arm);
      ctx.stroke();
    } else if (ping.kind === 'defend') {
      const sr = badgeR * 0.46;
      ctx.beginPath();
      ctx.moveTo(px, bobY - sr);
      ctx.lineTo(px + sr * 0.85, bobY - sr * 0.45);
      ctx.lineTo(px + sr * 0.65, bobY + sr * 0.45);
      ctx.lineTo(px, bobY + sr);
      ctx.lineTo(px - sr * 0.65, bobY + sr * 0.45);
      ctx.lineTo(px - sr * 0.85, bobY - sr * 0.45);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.font = `800 ${Math.round(badgeR * 1.05)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▲', px, bobY + 0.5);
    }

    // Crisp tactical strategy label above medallion
    const labelY = bobY - badgeR - 8;
    ctx.font = `700 ${Math.max(9, Math.round(vp.tileSize * 0.17))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(6, 10, 18, 0.95)';
    ctx.lineWidth = 3.2;
    ctx.strokeText(ping.label, px, labelY);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(ping.label, px, labelY);

    ctx.restore();
  }
}

