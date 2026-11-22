import { getCreepSprite } from './creepSprites';
import { GRID_COLS, GRID_ROWS, HERO_BY_ID, ITEM_BY_ID, LANE_WAYPOINTS, MAP_GRID, SPELL_BY_ID } from './data';
import { GameEngine } from './engine';
import { paintDotaHero } from './heroSprites';
import { calculateTowerStats, computeBoardViewport, isTileBuildable, type BoardViewport } from './rules';
import type { Creep, Projectile, TacticalPing, Tower } from './types';

export { computeBoardViewport, type BoardViewport };

let cachedTerrainKey = '';
let cachedTerrainCanvas: HTMLCanvasElement | null = null;

function getTerrainCache(vp: BoardViewport): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${vp.boardWidth}x${vp.boardHeight}x${vp.tileSize}`;
  if (cachedTerrainCanvas && cachedTerrainKey === key) {
    return cachedTerrainCanvas;
  }

  const canvas = document.createElement('canvas');
  canvas.width = vp.boardWidth;
  canvas.height = vp.boardHeight;
  const tctx = canvas.getContext('2d');
  if (!tctx) return null;

  // Draw static tiles in board-local coordinates
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const kind = MAP_GRID[row][col];
      const x = col * vp.tileSize;
      const y = row * vp.tileSize;
      const s = vp.tileSize;

      if (kind === 'lane' || kind === 'spawn' || kind === 'ancient') {
        // Warm weathered stone road so the creep path reads instantaneously
        tctx.fillStyle = (col + row) % 2 === 0 ? '#322b26' : '#2b2521';
        tctx.fillRect(x, y, s, s);
        tctx.strokeStyle = 'rgba(217, 179, 108, 0.14)';
        tctx.lineWidth = 1;
        tctx.strokeRect(x + 1, y + 1, s - 2, s - 2);
      } else if (kind === 'river') {
        tctx.fillStyle = '#0f364c';
        tctx.fillRect(x, y, s, s);
        tctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        tctx.beginPath();
        tctx.moveTo(x + s * 0.18, y + s * 0.48);
        tctx.quadraticCurveTo(x + s * 0.5, y + s * 0.34, x + s * 0.82, y + s * 0.5);
        tctx.stroke();
      } else if (kind === 'forest') {
        tctx.fillStyle = '#0c1517';
        tctx.fillRect(x, y, s, s);
        tctx.fillStyle = '#132420';
        tctx.beginPath();
        tctx.arc(x + s * 0.5, y + s * 0.52, s * 0.37, 0, Math.PI * 2);
        tctx.fill();
        tctx.fillStyle = '#1d362d';
        tctx.beginPath();
        tctx.arc(x + s * 0.44, y + s * 0.44, s * 0.22, 0, Math.PI * 2);
        tctx.fill();
      } else {
        // Buildable high-ground stone pad
        const isDark = col < 6;
        tctx.fillStyle = isDark ? '#141c27' : '#16202b';
        tctx.fillRect(x, y, s, s);
        const padMargin = Math.max(3, s * 0.09);
        tctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        tctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
        tctx.lineWidth = 1;
        tctx.fillRect(x + padMargin, y + padMargin, s - padMargin * 2, s - padMargin * 2);
        tctx.strokeRect(x + padMargin, y + padMargin, s - padMargin * 2, s - padMargin * 2);
        // Subtle center rune dot on buildable pads
        tctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
        tctx.fillRect(x + s * 0.5 - 1.5, y + s * 0.5 - 1.5, 3, 3);
      }
    }
  }

  // Draw lane center guide line
  tctx.save();
  tctx.strokeStyle = 'rgba(245, 208, 138, 0.18)';
  tctx.lineWidth = Math.max(2, vp.tileSize * 0.075);
  tctx.lineJoin = 'round';
  tctx.beginPath();
  LANE_WAYPOINTS.forEach((wp, idx) => {
    const px = (wp.col + 0.5) * vp.tileSize;
    const py = (wp.row + 0.5) * vp.tileSize;
    if (idx === 0) tctx.moveTo(px, py);
    else tctx.lineTo(px, py);
  });
  tctx.stroke();
  tctx.restore();

  // Pre-bake static Radiant Ancient pedestal glow into terrain cache
  const ancientWp = LANE_WAYPOINTS[LANE_WAYPOINTS.length - 1];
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

  const vp = computeBoardViewport(width, height, hudCollapsed);

  // Camera shake from decaying trauma^2
  if (engine.trauma > 0) {
    const shake = engine.trauma * engine.trauma * 9;
    ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
  }

  // Board outer stone frame
  ctx.fillStyle = '#070a0f';
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.fillRect(vp.offsetX - 4, vp.offsetY - 4, vp.boardWidth + 8, vp.boardHeight + 8);
  ctx.strokeRect(vp.offsetX - 4, vp.offsetY - 4, vp.boardWidth + 8, vp.boardHeight + 8);

  const terrain = getTerrainCache(vp);
  if (terrain) {
    ctx.drawImage(terrain, vp.offsetX, vp.offsetY);
  }

  // Dire Spawn Portal & Radiant Ancient Crystal
  drawSpawnGate(ctx, vp, timeSec);
  drawAncientShrine(ctx, vp, engine, timeSec);

  // Between-wave tactical route chevrons guiding path awareness
  if (!engine.waveActive && engine.phase === 'playing') {
    drawRouteChevrons(ctx, vp, timeSec);
  }

  // Hover build preview & range ring
  if (engine.phase === 'playing' && engine.hoveredTile && engine.selectedBuildHero && !engine.targetingSpell) {
    const { col, row } = engine.hoveredTile;
    if (col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS) {
      const buildable = isTileBuildable(MAP_GRID, col, row, engine.towers);
      const hero = HERO_BY_ID[engine.selectedBuildHero];
      const cx = vp.offsetX + (col + 0.5) * vp.tileSize;
      const cy = vp.offsetY + (row + 0.5) * vp.tileSize;

      ctx.fillStyle = buildable ? 'rgba(16, 185, 129, 0.22)' : 'rgba(239, 68, 68, 0.22)';
      ctx.fillRect(
        vp.offsetX + col * vp.tileSize + 2,
        vp.offsetY + row * vp.tileSize + 2,
        vp.tileSize - 4,
        vp.tileSize - 4,
      );

      if (buildable) {
        ctx.beginPath();
        ctx.arc(cx, cy, hero.range * vp.tileSize, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);

        // Ghost preview of the actual Dota 2 hero sprite on the hovered buildable pad
        ctx.save();
        ctx.globalAlpha = 0.62;
        ctx.translate(cx, cy);
        paintDotaHero(ctx, {
          heroId: engine.selectedBuildHero,
          u: vp.tileSize * 0.39,
          recoil: 0,
          level: 1,
          timeSec,
          glyphActive: false,
        });
        ctx.restore();
      }
    }
  }

  // Hovered existing tower subtle range preview (when not selected or targeting spell)
  if (engine.phase === 'playing' && engine.hoveredTile && !engine.targetingSpell) {
    const hoveredTower = engine.towers.find(
      (t) =>
        t.col === engine.hoveredTile!.col &&
        t.row === engine.hoveredTile!.row &&
        t.id !== engine.selectedTowerId,
    );
    if (hoveredTower) {
      const stats = calculateTowerStats(
        HERO_BY_ID[hoveredTower.heroId],
        hoveredTower.level,
        hoveredTower.items,
        engine.glyphActiveTimer > 0,
      );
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

  // Selected Tower Range Circle & Active Target Tether
  if (engine.selectedTowerId !== null) {
    const sel = engine.towers.find((t) => t.id === engine.selectedTowerId);
    if (sel) {
      const stats = calculateTowerStats(
        HERO_BY_ID[sel.heroId],
        sel.level,
        sel.items,
        engine.glyphActiveTimer > 0,
      );
      const cx = vp.offsetX + (sel.col + 0.5) * vp.tileSize;
      const cy = vp.offsetY + (sel.row + 0.5) * vp.tileSize;
      ctx.beginPath();
      ctx.arc(cx, cy, stats.range * vp.tileSize, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 1.75;
      ctx.stroke();

      // Draw targeting tether to current locked creep
      if (sel.activeTargetId != null) {
        const locked = engine.creeps.find((c) => c.id === sel.activeTargetId && !c.dead);
        if (locked) {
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

  // Draw Towers
  for (const tower of engine.towers) {
    drawTower(
      ctx,
      vp,
      tower,
      tower.id === engine.selectedTowerId,
      engine.glyphActiveTimer > 0,
      timeSec,
      portraitCache,
    );
  }

  // Draw Creeps
  for (const creep of engine.creeps) {
    drawCreep(ctx, vp, creep, timeSec);
  }

  // Draw Signature Dota 2 Projectiles
  for (const p of engine.projectiles) {
    drawProjectile(ctx, vp, p, timeSec);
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

  // Pooled Particles (batched state)
  ctx.save();
  for (const pt of engine.particles) {
    if (!pt.active) continue;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(
      vp.offsetX + pt.x * vp.tileSize,
      vp.offsetY + pt.y * vp.tileSize,
      pt.size,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();

  // Active Spell Targeting Reticle
  if (engine.phase === 'playing' && engine.targetingSpell && engine.pointerTilePos) {
    const def = SPELL_BY_ID[engine.targetingSpell];
    const rx = vp.offsetX + engine.pointerTilePos.x * vp.tileSize;
    const ry = vp.offsetY + engine.pointerTilePos.y * vp.tileSize;
    const rad = def.radius * vp.tileSize;
    ctx.save();
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.fillStyle =
      engine.targetingSpell === 'laguna'
        ? 'rgba(249, 115, 22, 0.18)'
        : 'rgba(34, 211, 238, 0.18)';
    ctx.fill();
    ctx.strokeStyle = def.accentColor;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.restore();
  }

  // Floating Damage / Gold Text Overlays
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const ft of engine.floatingTexts) {
    const progress = 1 - Math.max(0, ft.life) / Math.max(0.01, ft.maxLife);
    const alpha = progress < 0.6 ? 1 : Math.max(0, (1 - progress) / 0.4);
    const popScale =
      progress < 0.14
        ? 0.72 + (progress / 0.14) * 0.46
        : progress < 0.28
          ? 1.18 - ((progress - 0.14) / 0.14) * 0.18
          : 1;

    ctx.globalAlpha = alpha;
    const fontSize = Math.round(
      Math.max(11, vp.tileSize * 0.22 * ft.scale * popScale),
    );
    const fx = vp.offsetX + ft.x * vp.tileSize;
    const fy = vp.offsetY + ft.y * vp.tileSize;
    const stroke = ft.strokeColor ?? 'rgba(6, 10, 18, 0.94)';

    if (ft.subText) {
      const subSize = Math.max(8, Math.round(fontSize * 0.46));
      ctx.font = `700 ${subSize}px "JetBrains Mono", monospace`;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.5;
      const subY = fy - fontSize * 0.72;
      ctx.strokeText(ft.subText, fx, subY);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.subText, fx, subY);
    }

    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = ft.kind === 'crit' ? 4 : 3.2;
    ctx.strokeText(ft.text, fx, fy);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, fx, fy);
  }
  ctx.restore();

  // Tactical Strategy Pings (3-second sonar beacon markers)
  if (engine.tacticalPings.length > 0) {
    drawTacticalPings(ctx, vp, engine.tacticalPings, timeSec);
  }

  ctx.restore();
}

function drawSpawnGate(
  ctx: CanvasRenderingContext2D,
  vp: BoardViewport,
  timeSec: number,
) {
  const wp = LANE_WAYPOINTS[0];
  const cx = vp.offsetX + (wp.col + 0.5) * vp.tileSize;
  const cy = vp.offsetY + (wp.row + 0.5) * vp.tileSize;
  const pulse = 0.85 + Math.sin(timeSec * 3) * 0.15;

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

function drawAncientShrine(
  ctx: CanvasRenderingContext2D,
  vp: BoardViewport,
  engine: GameEngine,
  timeSec: number,
) {
  const wp = LANE_WAYPOINTS[LANE_WAYPOINTS.length - 1];
  const cx = vp.offsetX + (wp.col + 0.5) * vp.tileSize;
  const cy = vp.offsetY + (wp.row + 0.5) * vp.tileSize;
  const r = vp.tileSize * 0.36;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(timeSec * 1.5) * 0.08);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.72, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.72, 0);
  ctx.closePath();
  ctx.fillStyle = engine.ancientHp > 6 ? '#10b981' : '#f59e0b';
  ctx.fill();
  ctx.strokeStyle = '#d1fae5';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawTower(
  ctx: CanvasRenderingContext2D,
  vp: BoardViewport,
  tower: Tower,
  isSelected: boolean,
  glyphActive: boolean,
  timeSec: number,
  _portraitCache: Map<string, HTMLImageElement>,
) {
  const hero = HERO_BY_ID[tower.heroId];
  const cx = vp.offsetX + (tower.col + 0.5) * vp.tileSize;
  const cy = vp.offsetY + (tower.row + 0.5) * vp.tileSize;
  const radius = vp.tileSize * 0.43;
  const lungeOffset = tower.recoil * vp.tileSize * 0.08;
  const rx = cx + Math.cos(tower.angle) * lungeOffset;
  const ry = cy + Math.sin(tower.angle) * lungeOffset;

  ctx.save();

  // Selection halo ring + attack readiness progress arc
  if (isSelected) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.12)';
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const stats = calculateTowerStats(hero, tower.level, tower.items, glyphActive);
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
  ctx.ellipse(cx, cy + radius * 0.34, radius * 0.96, radius * 0.72, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fill();

  // Ornate Radiant rune pedestal beneath the hero
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.92, 0, Math.PI * 2);
  ctx.fillStyle = '#0e1726';
  ctx.fill();
  ctx.strokeStyle =
    tower.level === 3
      ? '#fbbf24'
      : tower.level === 2
        ? '#cbd5e1'
        : hero.accentColor;
  ctx.lineWidth = tower.level >= 2 ? 2.4 : 1.8;
  ctx.stroke();

  // Level 3 ascended rotating Radiant rune halo
  if (tower.level === 3) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(timeSec * 0.65);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.03, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Inner hero accent rune ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.74, 0, Math.PI * 2);
  ctx.strokeStyle = hero.accentColor;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Full animated Dota 2 hero character sprite (rotates toward target, lunges on attack)
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(tower.angle);
  paintDotaHero(ctx, {
    heroId: tower.heroId,
    u: vp.tileSize * 0.39,
    recoil: tower.recoil,
    level: tower.level,
    timeSec,
    glyphActive,
  });
  ctx.restore();

  // Level stars along bottom edge of pedestal
  for (let lvl = 0; lvl < tower.level; lvl++) {
    const sx = cx + (lvl - (tower.level - 1) / 2) * (vp.tileSize * 0.18);
    const sy = cy + radius * 0.94;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(2.8, vp.tileSize * 0.06), 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Equipped item arcane gems at top-right of pedestal
  tower.items.forEach((itemId, idx) => {
    const ix = cx + radius * 0.78;
    const iy = cy - radius * 0.62 + idx * (vp.tileSize * 0.18);
    ctx.beginPath();
    ctx.arc(ix, iy, Math.max(3.4, vp.tileSize * 0.07), 0, Math.PI * 2);
    ctx.fillStyle = ITEM_BY_ID[itemId].accentColor;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  });

  ctx.restore();
}

function drawRouteChevrons(
  ctx: CanvasRenderingContext2D,
  vp: BoardViewport,
  timeSec: number,
) {
  ctx.save();
  const phase = (timeSec * 1.4) % 1;
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.34)';
  ctx.lineWidth = Math.max(1.5, vp.tileSize * 0.055);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < LANE_WAYPOINTS.length - 1; i++) {
    const a = LANE_WAYPOINTS[i];
    const b = LANE_WAYPOINTS[i + 1];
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

  ctx.save();
  ctx.translate(px, py);

  if (p.heroId === 'frost_ranger') {
    // Sleek cyan Frost Arrow aligned with flight angle
    ctx.rotate(angle);
    ctx.strokeStyle = '#cffafe';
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
  } else if (p.heroId === 'sniper') {
    // High-velocity golden tracer bullet with muzzle streak
    ctx.rotate(angle);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
    ctx.lineWidth = Math.max(2, r * 0.52);
    ctx.beginPath();
    ctx.moveTo(-r * 2.4, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(r * 0.45, 0, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.heroId === 'phantom_assassin') {
    // Spinning phantom teal Stifling Dagger
    ctx.rotate(timeSec * 18 + p.id);
    ctx.fillStyle = p.isCrit ? '#fb7185' : '#2dd4bf';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(r * 1.65, 0);
    ctx.lineTo(-r * 0.4, -r * 0.55);
    ctx.lineTo(-r * 1.1, 0);
    ctx.lineTo(-r * 0.4, r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (p.heroId === 'juggernaut' || p.heroId === 'storm_knight') {
    // Sweeping crescent blade slash / Storm Hammer arc
    ctx.rotate(angle);
    ctx.strokeStyle = p.isCrit ? '#fde047' : p.color;
    ctx.lineWidth = Math.max(2.6, r * 0.72);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-r * 0.35, 0, r * 1.35, -0.95, 0.95);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-r * 0.2, 0, r * 1.32, -0.7, 0.7);
    ctx.stroke();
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
  } else if (p.heroId === 'invoker' || p.heroId === 'flame_weaver') {
    // Glowing solar/chaos meteor fireball with ember trail
    ctx.rotate(angle);
    ctx.fillStyle = p.heroId === 'invoker' ? 'rgba(168, 85, 247, 0.45)' : 'rgba(249, 115, 22, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.6, 0, r * 1.55, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(r * 0.2, 0, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Earthshaker molten fissure stone
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  ctx.restore();
}

function drawCreep(ctx: CanvasRenderingContext2D, vp: BoardViewport, creep: Creep, timeSec: number) {
  const cx = vp.offsetX + creep.x * vp.tileSize;
  const bob = creep.dead || creep.stunTimer > 0 ? 0 : Math.sin(creep.walkPhase) * (vp.tileSize * 0.025);
  const cy = vp.offsetY + creep.y * vp.tileSize + bob;
  const r = creep.radius * vp.tileSize;

  ctx.save();

  if (creep.dead) {
    ctx.globalAlpha = Math.max(0, creep.koTimer / 0.3);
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
  if (creep.type === 'acolyte' && !creep.dead && creep.abilityTimer < 0.75) {
    const pulse = 0.7 + Math.sin(timeSec * 14) * 0.3;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(52, 211, 153, ${0.45 * pulse})`;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // Night Stalker sprint wing-trail aura when sprinting (+55% speed)
  if (creep.type === 'wolf' && !creep.dead && creep.sprintTimer > 1.9) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(creep.angle);
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.72)';
    ctx.lineWidth = 1.6;
    for (const offsetY of [-r * 0.55, 0, r * 0.55]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, offsetY);
      ctx.lineTo(-r * 1.45, offsetY);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Ground shadow + subtle faction underglow so dark Dire armor pops on stone lane
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.65, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fill();

  if (!creep.dead) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
    if (creep.slowTimer > 0) {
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

  // Directional Dota 2 Dire sprite with gait sway & KO topple
  const spritePair = getCreepSprite(creep.type, r);
  if (spritePair) {
    const drawSize = r * 3.15;
    const sway =
      creep.dead
        ? 0.45 * (1 - Math.max(0, creep.koTimer / 0.3))
        : creep.stunTimer > 0
          ? 0
          : Math.sin(creep.walkPhase * 0.5) * 0.07;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(creep.angle + sway);
    if (creep.dead) {
      ctx.scale(1.12, 0.72);
    }
    const img = creep.hitFlashTimer > 0 ? spritePair.flash : spritePair.base;
    ctx.drawImage(img, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
    ctx.restore();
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

  // Smart Health Bar (Clean-Screen: subtle slim bar when untouched, detailed segmented bar + trailing damage ghost when damaged/debuffed/boss)
  if (!creep.dead) {
    const ratio = Math.max(0, Math.min(1, creep.hp / creep.maxHp));
    const displayRatio = Math.max(
      ratio,
      Math.min(1, (creep.displayHp ?? creep.hp) / creep.maxHp),
    );
    const isImportant =
      creep.hp < creep.maxHp ||
      creep.type === 'roshan' ||
      creep.armorShred > 0 ||
      creep.slowTimer > 0 ||
      creep.stunTimer > 0;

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

    // Armor shield indicator on armored or shredded creeps
    const effectiveArmor = creep.armor - creep.armorShred;
    if (creep.armor >= 5 || creep.armorShred > 0) {
      const shieldX = bx - 8;
      const shieldY = by + barH * 0.5;
      ctx.fillStyle = creep.armorShred > 0 ? '#991b1b' : '#334155';
      ctx.strokeStyle = creep.armorShred > 0 ? '#fb7185' : '#cbd5e1';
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

