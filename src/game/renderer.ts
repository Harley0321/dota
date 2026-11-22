import { getCreepSprite } from './creepSprites';
import { GRID_COLS, GRID_ROWS, HERO_BY_ID, ITEM_BY_ID, LANE_WAYPOINTS, MAP_GRID, SPELL_BY_ID } from './data';
import { GameEngine } from './engine';
import { calculateTowerStats, computeBoardViewport, isTileBuildable, type BoardViewport } from './rules';
import type { Creep, Tower } from './types';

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
      }
    }
  }

  // Selected Tower Range Circle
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
      ctx.fillStyle = 'rgba(250, 204, 21, 0.07)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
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
      portraitCache,
    );
  }

  // Draw Creeps
  for (const creep of engine.creeps) {
    drawCreep(ctx, vp, creep);
  }

  // Draw Projectiles
  for (const p of engine.projectiles) {
    const px = vp.offsetX + p.x * vp.tileSize;
    const py = vp.offsetY + p.y * vp.tileSize;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(3, vp.tileSize * (p.isCrit ? 0.13 : 0.095)), 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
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

  // Floating Damage / Gold Numbers
  ctx.save();
  ctx.textAlign = 'center';
  for (const ft of engine.floatingTexts) {
    const alpha = Math.max(0, ft.life / ft.maxLife);
    ctx.globalAlpha = alpha;
    const fontSize = Math.round(Math.max(11, vp.tileSize * 0.22 * ft.scale));
    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    const fx = vp.offsetX + ft.x * vp.tileSize;
    const fy = vp.offsetY + ft.y * vp.tileSize;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.lineWidth = 3;
    ctx.strokeText(ft.text, fx, fy);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, fx, fy);
  }
  ctx.restore();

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
  portraitCache: Map<string, HTMLImageElement>,
) {
  const hero = HERO_BY_ID[tower.heroId];
  const cx = vp.offsetX + (tower.col + 0.5) * vp.tileSize;
  const cy = vp.offsetY + (tower.row + 0.5) * vp.tileSize;
  const radius = vp.tileSize * 0.36;
  const recoilOffset = tower.recoil * vp.tileSize * 0.06;
  const rx = cx - Math.cos(tower.angle) * recoilOffset;
  const ry = cy - Math.sin(tower.angle) * recoilOffset;

  ctx.save();

  if (isSelected) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.24, 0, Math.PI * 2);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  if (glyphActive) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.18, 0, Math.PI * 2);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Stone base pedestal
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#111827';
  ctx.fill();
  ctx.strokeStyle = hero.accentColor;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Clip portrait image inside tower token
  const img = portraitCache.get(hero.portraitSrc);
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(rx, ry, radius * 0.86, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(
      img,
      rx - radius * 0.86,
      ry - radius * 0.86,
      radius * 1.72,
      radius * 1.72,
    );
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(rx, ry, radius * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = hero.accentColor;
    ctx.fill();
  }

  // Direction indicator tip
  const tipX = rx + Math.cos(tower.angle) * (radius * 0.98);
  const tipY = ry + Math.sin(tower.angle) * (radius * 0.98);
  ctx.beginPath();
  ctx.arc(tipX, tipY, Math.max(3, vp.tileSize * 0.06), 0, Math.PI * 2);
  ctx.fillStyle = hero.projectileColor;
  ctx.fill();

  // Level stars along bottom of pedestal
  for (let lvl = 0; lvl < tower.level; lvl++) {
    const sx = cx + (lvl - (tower.level - 1) / 2) * (vp.tileSize * 0.16);
    const sy = cy + radius * 0.95;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(2.5, vp.tileSize * 0.055), 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Equipped item dots at top-right
  tower.items.forEach((itemId, idx) => {
    const ix = cx + radius * 0.72;
    const iy = cy - radius * 0.55 + idx * (vp.tileSize * 0.16);
    ctx.beginPath();
    ctx.arc(ix, iy, Math.max(3, vp.tileSize * 0.065), 0, Math.PI * 2);
    ctx.fillStyle = ITEM_BY_ID[itemId].accentColor;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  ctx.restore();
}

function drawCreep(ctx: CanvasRenderingContext2D, vp: BoardViewport, creep: Creep) {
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

  // Ground shadow + subtle faction underglow so dark Dire armor pops on stone lane
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.65, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fill();

  if (!creep.dead) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
    if (creep.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else if (creep.type === 'roshan') {
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.strokeStyle =
        creep.type === 'wolf'
          ? 'rgba(168, 85, 247, 0.42)'
          : creep.type === 'acolyte'
            ? 'rgba(16, 185, 129, 0.38)'
            : 'rgba(220, 38, 38, 0.38)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // Directional Dota 2 Dire sprite with gait sway & KO topple
  const spritePair = getCreepSprite(creep.type, r);
  if (spritePair) {
    const drawSize = r * 3.1;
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

  // Stun stars crown indicator (unrotated)
  if (creep.stunTimer > 0 && !creep.dead) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(cx - 4, cy - r - 4, 2.5, 0, Math.PI * 2);
    ctx.arc(cx + 4, cy - r - 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp horizontal HP bar above creep
  if (!creep.dead) {
    const barW = Math.max(22, r * 2.35);
    const barH = creep.type === 'roshan' ? 6 : 4;
    const bx = cx - barW / 2;
    const by = cy - r - 9;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    const ratio = Math.max(0, Math.min(1, creep.hp / creep.maxHp));
    ctx.fillStyle = creep.type === 'roshan' ? '#f59e0b' : '#22c55e';
    ctx.fillRect(bx, by, barW * ratio, barH);
  }

  ctx.restore();
}
