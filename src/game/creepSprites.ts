import type { CreepType } from './types';

export interface CachedCreepSpritePair {
  base: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  size: number;
}

const spriteCache = new Map<string, CachedCreepSpritePair>();

export function getCreepSprite(type: CreepType, radiusPx: number): CachedCreepSpritePair | null {
  if (typeof document === 'undefined') return null;

  // Bucket size to nearest 4px (min 48px canvas for crisp silhouette detail)
  const rawSize = Math.max(48, Math.round(radiusPx * 3.2));
  const size = Math.ceil(rawSize / 4) * 4;
  const key = `${type}_${size}`;

  const cached = spriteCache.get(key);
  if (cached) return cached;

  const base = document.createElement('canvas');
  base.width = size;
  base.height = size;
  const ctx = base.getContext('2d');
  if (!ctx) return null;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const u = size * 0.34; // unit radius (~1.0 in local sprite coords)

  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (type) {
    case 'melee':
      paintDireGhoul(ctx, u);
      break;
    case 'wolf':
      paintNightStalker(ctx, u);
      break;
    case 'siege':
      paintDireCatapult(ctx, u);
      break;
    case 'acolyte':
      paintNecroAcolyte(ctx, u);
      break;
    case 'roshan':
      paintRoshanBoss(ctx, u);
      break;
  }
  ctx.restore();

  // Pre-bake white silhouette flash canvas matching exact unit contour
  const flash = document.createElement('canvas');
  flash.width = size;
  flash.height = size;
  const fctx = flash.getContext('2d');
  if (fctx) {
    fctx.drawImage(base, 0, 0);
    fctx.globalCompositeOperation = 'source-in';
    fctx.fillStyle = '#ffffff';
    fctx.fillRect(0, 0, size, size);
  }

  const pair = { base, flash, size };
  spriteCache.set(key, pair);
  return pair;
}

function paintDireGhoul(ctx: CanvasRenderingContext2D, u: number) {
  // Jagged rusted Dire cleaver protruding forward-right
  ctx.fillStyle = '#57534e';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.2, u * 0.09);
  ctx.beginPath();
  ctx.moveTo(u * 0.15, u * 0.38);
  ctx.lineTo(u * 1.18, u * 0.28);
  ctx.lineTo(u * 1.24, u * 0.56);
  ctx.lineTo(u * 0.92, u * 0.68);
  ctx.lineTo(u * 0.78, u * 0.54);
  ctx.lineTo(u * 0.58, u * 0.65);
  ctx.lineTo(u * 0.15, u * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp metallic highlight along cleaver edge
  ctx.strokeStyle = '#d6d3d1';
  ctx.lineWidth = Math.max(1, u * 0.06);
  ctx.beginPath();
  ctx.moveTo(u * 0.45, u * 0.62);
  ctx.lineTo(u * 1.22, u * 0.54);
  ctx.stroke();

  // Broad hunched charcoal-iron body
  ctx.fillStyle = '#27272a';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.4, u * 0.1);
  ctx.beginPath();
  ctx.ellipse(-u * 0.08, 0, u * 0.72, u * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Spiked crimson-iron shoulder pauldrons (left & right shoulders)
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#7f1d1d';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = Math.max(1.2, u * 0.08);
    ctx.beginPath();
    ctx.moveTo(-u * 0.35, side * u * 0.42);
    ctx.lineTo(u * 0.25, side * u * 0.48);
    ctx.lineTo(u * 0.18, side * u * 0.92);
    ctx.lineTo(-u * 0.38, side * u * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Jagged bone shoulder spike
    ctx.fillStyle = '#e7e5e4';
    ctx.beginPath();
    ctx.moveTo(-u * 0.16, side * u * 0.78);
    ctx.lineTo(-u * 0.36, side * u * 1.12);
    ctx.lineTo(u * 0.02, side * u * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Corrupted toxic-green dorsal armor fissure & Dire crimson back-plate
  ctx.fillStyle = '#3f3f46';
  ctx.beginPath();
  ctx.ellipse(-u * 0.2, 0, u * 0.36, u * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#84cc16';
  ctx.lineWidth = Math.max(1.2, u * 0.09);
  ctx.beginPath();
  ctx.moveTo(-u * 0.56, 0);
  ctx.lineTo(-u * 0.08, 0);
  ctx.moveTo(-u * 0.32, -u * 0.18);
  ctx.lineTo(-u * 0.16, 0);
  ctx.lineTo(-u * 0.32, u * 0.18);
  ctx.stroke();

  // Horned iron helm
  ctx.fillStyle = '#18181b';
  ctx.strokeStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(u * 0.22, 0, u * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Twin sweeping bone horns
  ctx.fillStyle = '#d6d3d1';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(u * 0.18, side * u * 0.24);
    ctx.quadraticCurveTo(-u * 0.05, side * u * 0.62, -u * 0.35, side * u * 0.52);
    ctx.quadraticCurveTo(-u * 0.05, side * u * 0.42, u * 0.06, side * u * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Piercing glowing toxic-green / crimson eyes
  ctx.fillStyle = '#bef264';
  ctx.beginPath();
  ctx.ellipse(u * 0.44, -u * 0.14, u * 0.11, u * 0.06, 0.25, 0, Math.PI * 2);
  ctx.ellipse(u * 0.44, u * 0.14, u * 0.11, u * 0.06, -0.25, 0, Math.PI * 2);
  ctx.fill();
}

function paintNightStalker(ctx: CanvasRenderingContext2D, u: number) {
  // Swept obsidian bat-wings
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#3b0764';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = Math.max(1.2, u * 0.08);
    ctx.beginPath();
    ctx.moveTo(u * 0.1, side * u * 0.22);
    ctx.lineTo(-u * 0.25, side * u * 1.18);
    ctx.lineTo(-u * 0.56, side * u * 0.84);
    ctx.lineTo(-u * 0.78, side * u * 0.96);
    ctx.lineTo(-u * 0.64, side * u * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wing bone rib
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = Math.max(1, u * 0.06);
    ctx.beginPath();
    ctx.moveTo(u * 0.05, side * u * 0.28);
    ctx.lineTo(-u * 0.26, side * u * 1.12);
    ctx.stroke();

    // Forward predator claws
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = Math.max(1, u * 0.07);
    ctx.beginPath();
    ctx.moveTo(u * 0.35, side * u * 0.25);
    ctx.lineTo(u * 0.95, side * u * 0.48);
    ctx.lineTo(u * 0.48, side * u * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Sleek crouched predatory torso
  ctx.fillStyle = '#1e1b2e';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.3, u * 0.09);
  ctx.beginPath();
  ctx.ellipse(-u * 0.1, 0, u * 0.76, u * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Jagged dorsal spine ridge
  ctx.fillStyle = '#7e22ce';
  ctx.beginPath();
  ctx.moveTo(-u * 0.88, 0);
  ctx.lineTo(-u * 0.45, -u * 0.14);
  ctx.lineTo(-u * 0.05, 0);
  ctx.lineTo(-u * 0.45, u * 0.14);
  ctx.closePath();
  ctx.fill();

  // Horned beast snout facing forward
  ctx.fillStyle = '#2e1065';
  ctx.beginPath();
  ctx.moveTo(u * 0.88, 0);
  ctx.lineTo(u * 0.25, -u * 0.36);
  ctx.lineTo(u * 0.12, 0);
  ctx.lineTo(u * 0.25, u * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Piercing predator crimson-magenta eyes
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.ellipse(u * 0.46, -u * 0.13, u * 0.12, u * 0.055, 0.3, 0, Math.PI * 2);
  ctx.ellipse(u * 0.46, u * 0.13, u * 0.12, u * 0.055, -0.3, 0, Math.PI * 2);
  ctx.fill();
}

function paintDireCatapult(ctx: CanvasRenderingContext2D, u: number) {
  // 4 heavy iron-spiked siege wheels
  ctx.fillStyle = '#18181b';
  ctx.strokeStyle = '#52525b';
  ctx.lineWidth = Math.max(1.2, u * 0.08);
  const wheelCoords = [
    [-u * 0.56, -u * 0.86],
    [u * 0.42, -u * 0.86],
    [-u * 0.56, u * 0.86],
    [u * 0.42, u * 0.86],
  ];
  for (const [wx, wy] of wheelCoords) {
    ctx.beginPath();
    ctx.roundRect(wx - u * 0.26, wy - u * 0.14, u * 0.52, u * 0.28, u * 0.05);
    ctx.fill();
    ctx.stroke();
  }

  // Dark soot-stained timber + blackened iron chassis
  ctx.fillStyle = '#292524';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.4, u * 0.09);
  ctx.beginPath();
  ctx.roundRect(-u * 0.86, -u * 0.64, u * 1.62, u * 1.28, u * 0.14);
  ctx.fill();
  ctx.stroke();

  // Iron-reinforced framing & bone rib accents along sides
  ctx.strokeStyle = '#d6d3d1';
  ctx.lineWidth = Math.max(1.2, u * 0.08);
  for (const bx of [-u * 0.48, -u * 0.12, u * 0.24]) {
    ctx.beginPath();
    ctx.moveTo(bx, -u * 0.62);
    ctx.lineTo(bx, -u * 0.36);
    ctx.moveTo(bx, u * 0.36);
    ctx.lineTo(bx, u * 0.62);
    ctx.stroke();
  }

  // Forward spiked iron battering ram prow
  ctx.fillStyle = '#44403c';
  ctx.strokeStyle = '#09090b';
  ctx.beginPath();
  ctx.moveTo(u * 0.72, -u * 0.48);
  ctx.lineTo(u * 1.08, 0);
  ctx.lineTo(u * 0.72, u * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing red demon prow eyes
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(u * 0.82, -u * 0.16, u * 0.07, 0, Math.PI * 2);
  ctx.arc(u * 0.82, u * 0.16, u * 0.07, 0, Math.PI * 2);
  ctx.fill();

  // Catapult dark-iron throwing arm
  ctx.fillStyle = '#3f3f46';
  ctx.strokeStyle = '#09090b';
  ctx.beginPath();
  ctx.roundRect(-u * 0.72, -u * 0.14, u * 1.05, u * 0.28, u * 0.08);
  ctx.fill();
  ctx.stroke();

  // Glowing fel-green blight payload orb in catapult cradle with volcanic cracks
  ctx.fillStyle = '#16a34a';
  ctx.strokeStyle = '#052e16';
  ctx.lineWidth = Math.max(1.1, u * 0.07);
  ctx.beginPath();
  ctx.arc(-u * 0.42, 0, u * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4ade80';
  ctx.beginPath();
  ctx.arc(-u * 0.42, 0, u * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ecfccb';
  ctx.beginPath();
  ctx.arc(-u * 0.36, -u * 0.07, u * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function paintNecroAcolyte(ctx: CanvasRenderingContext2D, u: number) {
  // Twisted bone staff held forward-right
  ctx.strokeStyle = '#d6d3d1';
  ctx.lineWidth = Math.max(1.5, u * 0.11);
  ctx.beginPath();
  ctx.moveTo(-u * 0.1, u * 0.42);
  ctx.lineTo(u * 1.02, u * 0.46);
  ctx.stroke();

  // Glowing necrotic green staff orb
  ctx.fillStyle = '#10b981';
  ctx.strokeStyle = '#064e3b';
  ctx.lineWidth = Math.max(1.2, u * 0.07);
  ctx.beginPath();
  ctx.arc(u * 1.04, u * 0.46, u * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#a7f3d0';
  ctx.beginPath();
  ctx.arc(u * 1.08, u * 0.42, u * 0.09, 0, Math.PI * 2);
  ctx.fill();

  // Angular tattered robe mantle
  ctx.fillStyle = '#0f2928';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.3, u * 0.09);
  ctx.beginPath();
  ctx.moveTo(u * 0.35, -u * 0.56);
  ctx.lineTo(-u * 0.85, -u * 0.44);
  ctx.lineTo(-u * 0.65, 0);
  ctx.lineTo(-u * 0.85, u * 0.44);
  ctx.lineTo(u * 0.35, u * 0.56);
  ctx.lineTo(u * 0.52, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bone corset ribs
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = Math.max(1, u * 0.06);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-u * 0.05, side * u * 0.22);
    ctx.lineTo(-u * 0.35, side * u * 0.48);
    ctx.stroke();
  }

  // Deep pointed cultist hood
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#09090b';
  ctx.beginPath();
  ctx.moveTo(u * 0.66, 0);
  ctx.lineTo(u * 0.08, -u * 0.42);
  ctx.lineTo(-u * 0.36, 0);
  ctx.lineTo(u * 0.08, u * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Twin glowing emerald eyes beneath cowl shadow
  ctx.fillStyle = '#6ee7b7';
  ctx.beginPath();
  ctx.arc(u * 0.36, -u * 0.11, u * 0.075, 0, Math.PI * 2);
  ctx.arc(u * 0.36, u * 0.11, u * 0.075, 0, Math.PI * 2);
  ctx.fill();
}

function paintRoshanBoss(ctx: CanvasRenderingContext2D, u: number) {
  // Massive hunched forearms reaching forward with heavy iron shackles
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#292524';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = Math.max(1.6, u * 0.08);
    ctx.beginPath();
    ctx.ellipse(u * 0.48, side * u * 0.7, u * 0.42, u * 0.28, side * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Iron shackle cuffs bolted on wrists
    ctx.fillStyle = '#78716c';
    ctx.fillRect(u * 0.32, side * u * 0.56 - u * 0.14, u * 0.18, u * 0.28);
    ctx.strokeRect(u * 0.32, side * u * 0.56 - u * 0.14, u * 0.18, u * 0.28);
  }

  // Colossal jagged basalt torso
  ctx.fillStyle = '#1c1917';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.8, u * 0.09);
  ctx.beginPath();
  ctx.moveTo(u * 0.66, -u * 0.42);
  ctx.lineTo(u * 0.25, -u * 0.88);
  ctx.lineTo(-u * 0.55, -u * 0.72);
  ctx.lineTo(-u * 0.92, 0);
  ctx.lineTo(-u * 0.55, u * 0.72);
  ctx.lineTo(u * 0.25, u * 0.88);
  ctx.lineTo(u * 0.66, u * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rugged dorsal rock armor ridge & fiery amber magma fissures + Aegis crest
  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.moveTo(u * 0.18, 0);
  ctx.lineTo(-u * 0.18, -u * 0.38);
  ctx.lineTo(-u * 0.54, 0);
  ctx.lineTo(-u * 0.18, u * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = Math.max(1.6, u * 0.08);
  ctx.beginPath();
  ctx.moveTo(-u * 0.72, 0);
  ctx.lineTo(-u * 0.12, 0);
  ctx.lineTo(u * 0.1, -u * 0.36);
  ctx.moveTo(-u * 0.12, 0);
  ctx.lineTo(u * 0.1, u * 0.36);
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(-u * 0.18, 0, u * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Hulking rocky brow / head
  ctx.fillStyle = '#292524';
  ctx.strokeStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(u * 0.4, 0, u * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Twin huge curling obsidian-ivory horns
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#e7e5e4';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = Math.max(1.4, u * 0.07);
    ctx.beginPath();
    ctx.moveTo(u * 0.34, side * u * 0.24);
    ctx.quadraticCurveTo(u * 0.92, side * u * 0.52, u * 0.72, side * u * 1.06);
    ctx.quadraticCurveTo(u * 0.66, side * u * 0.68, u * 0.18, side * u * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Blazing amber/gold demonic eyes
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.ellipse(u * 0.62, -u * 0.15, u * 0.12, u * 0.065, 0.25, 0, Math.PI * 2);
  ctx.ellipse(u * 0.62, u * 0.15, u * 0.12, u * 0.065, -0.25, 0, Math.PI * 2);
  ctx.fill();
}
