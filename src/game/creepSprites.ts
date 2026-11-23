import type { CreepType } from './types';

export interface CachedCreepSpritePair {
  base: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  size: number;
}

export interface CreepSpriteDrawOptions {
  type: CreepType;
  u: number;
  aimAngle?: number;
  walkPhase?: number;
  timeSec?: number;
  hitFlash?: boolean;
  isEnraged?: boolean;
  isNeutral?: boolean;
  isSummoned?: boolean;
  isFrenzy?: boolean;
  isFortified?: boolean;
  isSprint?: boolean;
  isPhased?: boolean;
  healCasting?: boolean;
  slamTelegraph?: boolean;
  isHexed?: boolean;
  isDead?: boolean;
  koRatio?: number;
}

const spriteCache = new Map<string, CachedCreepSpritePair>();

export function getCreepSprite(type: CreepType, radiusPx: number): CachedCreepSpritePair | null {
  if (typeof document === 'undefined') return null;

  // Bucket size to nearest 4px (min 56px canvas for crisp upright 3/4 silhouette detail)
  const rawSize = Math.max(56, Math.round(radiusPx * 3.4));
  const size = Math.ceil(rawSize / 4) * 4;
  const key = `v2_${type}_${size}`;

  const cached = spriteCache.get(key);
  if (cached) return cached;

  const base = document.createElement('canvas');
  base.width = size;
  base.height = size;
  const ctx = base.getContext('2d');
  if (!ctx) return null;

  const cx = size * 0.5;
  const cy = size * 0.52;
  const u = size * 0.34;

  ctx.save();
  ctx.translate(cx, cy);
  paintDireCreep(ctx, {
    type,
    u,
    aimAngle: 0,
    walkPhase: 0.4,
    timeSec: 0,
  });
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

export function paintDireCreep(
  ctx: CanvasRenderingContext2D,
  opts: CreepSpriteDrawOptions,
) {
  const {
    type,
    u,
    aimAngle = 0,
    walkPhase = 0,
    timeSec = 0,
    hitFlash = false,
    isEnraged = false,
    isNeutral = false,
    isSummoned = false,
    isFrenzy = false,
    isFortified = false,
    isSprint = false,
    isPhased = false,
    healCasting = false,
    slamTelegraph = false,
    isHexed = false,
    isDead = false,
    koRatio = 1,
  } = opts;

  const cos = Math.cos(aimAngle);
  const facingLeft = cos < -0.05;
  const stride = isDead ? 0 : Math.sin(walkPhase);
  const bob = isDead ? 0 : Math.abs(Math.cos(walkPhase)) * u * 0.08;
  const lean = isDead
    ? 0.42 * (1 - Math.max(0, Math.min(1, koRatio)))
    : Math.sin(walkPhase * 0.5) * 0.055;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Mirror horizontally cleanly while always keeping positive vertical orientation (sy > 0)
  ctx.scale(facingLeft ? -1 : 1, 1);
  if (isDead) {
    ctx.scale(1.12, 0.72);
  }
  ctx.translate(0, -bob);
  ctx.rotate(lean);

  switch (type) {
    case 'melee':
      paintDireGhoul3Quarter(ctx, u, stride, {
        hitFlash,
        isEnraged,
        isNeutral,
        isSummoned,
        isFrenzy,
      });
      break;
    case 'wolf':
      paintNightStalker3Quarter(ctx, u, stride, walkPhase, timeSec, {
        hitFlash,
        isSprint,
        isPhased,
      });
      break;
    case 'siege':
      paintDireCatapult3Quarter(ctx, u, walkPhase, timeSec, {
        hitFlash,
        isFortified,
      });
      break;
    case 'acolyte':
      paintNecroAcolyte3Quarter(ctx, u, walkPhase, timeSec, {
        hitFlash,
        healCasting,
      });
      break;
    case 'roshan':
      paintRoshan3Quarter(ctx, u, stride, timeSec, {
        hitFlash,
        slamTelegraph,
      });
      break;
  }

  // Hexed sheep/violet shimmer crown cue inside sprite coords
  if (isHexed && !isDead) {
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = Math.max(1.2, u * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, -u * 0.92, u * 0.36, u * 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function paintDireGhoul3Quarter(
  ctx: CanvasRenderingContext2D,
  u: number,
  stride: number,
  flags: {
    hitFlash: boolean;
    isEnraged: boolean;
    isNeutral: boolean;
    isSummoned: boolean;
    isFrenzy: boolean;
  },
) {
  const { hitFlash, isEnraged, isNeutral, isSummoned, isFrenzy } = flags;
  const ink = Math.max(1.1, u * 0.075);

  const armorBase = hitFlash
    ? '#f8fafc'
    : isSummoned
      ? '#334155'
      : isNeutral
        ? '#14532d'
        : '#27272a';
  const pauldronColor = hitFlash
    ? '#e2e8f0'
    : isSummoned
      ? '#475569'
      : isNeutral
        ? '#166534'
        : isEnraged || isFrenzy
          ? '#b91c1c'
          : '#7f1d1d';
  const eyeColor = hitFlash
    ? '#ffffff'
    : isSummoned
      ? '#67e8f9'
      : isFrenzy || isEnraged
        ? '#fb7185'
        : '#bef264';
  const fleshColor = hitFlash
    ? '#f1f5f9'
    : isSummoned
      ? '#64748b'
      : isNeutral
        ? '#3f6212'
        : '#44403c';

  // Striding legs (back + front)
  const legSwing = stride * u * 0.24;
  ctx.fillStyle = fleshColor;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = ink;
  for (const [bx, swing] of [
    [-u * 0.22, -legSwing],
    [u * 0.14, legSwing],
  ]) {
    ctx.beginPath();
    ctx.roundRect(bx + swing * 0.45 - u * 0.12, u * 0.34, u * 0.24, u * 0.56, u * 0.08);
    ctx.fill();
    ctx.stroke();
  }

  // Hunched armored back & crimson spine ridge
  ctx.fillStyle = armorBase;
  ctx.beginPath();
  ctx.ellipse(-u * 0.08, u * 0.05, u * 0.56, u * 0.52, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Back shoulder pauldron
  ctx.fillStyle = pauldronColor;
  ctx.beginPath();
  ctx.moveTo(-u * 0.52, -u * 0.24);
  ctx.lineTo(-u * 0.06, -u * 0.44);
  ctx.lineTo(u * 0.12, u * 0.04);
  ctx.lineTo(-u * 0.48, u * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jagged bone shoulder spike
  ctx.fillStyle = hitFlash ? '#ffffff' : '#e7e5e4';
  ctx.beginPath();
  ctx.moveTo(-u * 0.36, -u * 0.36);
  ctx.lineTo(-u * 0.64, -u * 0.68);
  ctx.lineTo(-u * 0.14, -u * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jagged notched Dire cleaver swinging forward
  const cleaveSwing = stride * 0.26;
  ctx.save();
  ctx.translate(u * 0.3, u * 0.14);
  ctx.rotate(cleaveSwing);
  ctx.fillStyle = hitFlash ? '#ffffff' : '#57534e';
  ctx.beginPath();
  ctx.moveTo(-u * 0.06, -u * 0.1);
  ctx.lineTo(u * 0.78, -u * 0.24);
  ctx.lineTo(u * 0.88, u * 0.08);
  ctx.lineTo(u * 0.6, u * 0.24);
  ctx.lineTo(u * 0.46, u * 0.1);
  ctx.lineTo(u * 0.26, u * 0.22);
  ctx.lineTo(-u * 0.08, u * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp metallic blade edge
  ctx.strokeStyle = hitFlash ? '#ffffff' : isFrenzy ? '#fca5a5' : '#e7e5e4';
  ctx.lineWidth = Math.max(0.9, u * 0.055);
  ctx.beginPath();
  ctx.moveTo(u * 0.24, u * 0.19);
  ctx.lineTo(u * 0.84, u * 0.06);
  ctx.stroke();
  ctx.restore();

  // Front pauldron over sword arm
  ctx.fillStyle = pauldronColor;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.ellipse(u * 0.26, -u * 0.04, u * 0.3, u * 0.24, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hunched Iron Horned Helm
  ctx.fillStyle = hitFlash ? '#ffffff' : '#18181b';
  ctx.beginPath();
  ctx.arc(u * 0.14, -u * 0.42, u * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sweeping curved bone horns
  ctx.fillStyle = hitFlash ? '#ffffff' : '#d6d3d1';
  ctx.beginPath();
  ctx.moveTo(u * 0.12, -u * 0.64);
  ctx.quadraticCurveTo(u * 0.42, -u * 0.96, u * 0.1, -u * 1.04);
  ctx.quadraticCurveTo(u * 0.18, -u * 0.82, -u * 0.04, -u * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Piercing Dire eyes & jagged jaw
  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.ellipse(u * 0.31, -u * 0.44, u * 0.1, u * 0.05, -0.18, 0, Math.PI * 2);
  ctx.fill();
}

function paintNightStalker3Quarter(
  ctx: CanvasRenderingContext2D,
  u: number,
  stride: number,
  walkPhase: number,
  timeSec: number,
  flags: {
    hitFlash: boolean;
    isSprint: boolean;
    isPhased: boolean;
  },
) {
  const { hitFlash, isSprint, isPhased } = flags;
  const ink = Math.max(1.1, u * 0.075);
  const flap = Math.sin(walkPhase * 1.4 + timeSec * (isSprint ? 13 : 7)) * u * 0.22;

  const bodyColor = hitFlash ? '#ffffff' : isPhased ? '#4c1d95' : '#1e1b2e';
  const wingColor = hitFlash ? '#e2e8f0' : isSprint ? '#581c87' : '#3b0764';
  const ridgeColor = hitFlash ? '#ffffff' : '#9333ea';

  // Rear demon wing (swept high)
  ctx.fillStyle = wingColor;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.1, -u * 0.2);
  ctx.lineTo(-u * 0.94, -u * 0.96 + flap * 0.8);
  ctx.lineTo(-u * 0.72, -u * 0.34 + flap * 0.5);
  ctx.lineTo(-u * 0.92, -u * 0.1 + flap * 0.4);
  ctx.lineTo(-u * 0.38, u * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wing bone membrane ribs
  ctx.strokeStyle = hitFlash ? '#ffffff' : '#c084fc';
  ctx.lineWidth = Math.max(0.9, u * 0.05);
  ctx.beginPath();
  ctx.moveTo(-u * 0.14, -u * 0.2);
  ctx.lineTo(-u * 0.9, -u * 0.9 + flap * 0.8);
  ctx.stroke();

  // Digitigrade legs striding
  const legOff = stride * u * 0.28;
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = ink;
  for (const [lx, off] of [
    [-u * 0.2, -legOff],
    [u * 0.16, legOff],
  ]) {
    ctx.beginPath();
    ctx.moveTo(lx, u * 0.24);
    ctx.lineTo(lx - u * 0.14 + off * 0.35, u * 0.54);
    ctx.lineTo(lx + u * 0.1 + off, u * 0.86);
    ctx.lineTo(lx + u * 0.26 + off, u * 0.86);
    ctx.lineTo(lx + u * 0.08 + off * 0.35, u * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Lean predatory torso leaning forward
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.ellipse(0, 0, u * 0.52, u * 0.4, 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing dorsal energy crests
  ctx.fillStyle = ridgeColor;
  ctx.beginPath();
  ctx.moveTo(-u * 0.44, -u * 0.12);
  ctx.lineTo(-u * 0.24, -u * 0.44);
  ctx.lineTo(-u * 0.04, -u * 0.16);
  ctx.closePath();
  ctx.fill();

  // Forward reaching taloned claws
  ctx.fillStyle = hitFlash ? '#ffffff' : '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(u * 0.28, u * 0.08);
  ctx.lineTo(u * 0.86, u * 0.04 + stride * u * 0.1);
  ctx.lineTo(u * 0.62, u * 0.22 + stride * u * 0.1);
  ctx.lineTo(u * 0.82, u * 0.3 + stride * u * 0.1);
  ctx.lineTo(u * 0.28, u * 0.26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Horned Night Stalker demon head
  ctx.fillStyle = hitFlash ? '#ffffff' : '#2e1065';
  ctx.beginPath();
  ctx.moveTo(u * 0.62, -u * 0.36);
  ctx.lineTo(u * 0.18, -u * 0.68);
  ctx.lineTo(-u * 0.04, -u * 0.36);
  ctx.lineTo(u * 0.22, -u * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Swept skull horns
  ctx.fillStyle = hitFlash ? '#ffffff' : '#7c3aed';
  ctx.beginPath();
  ctx.moveTo(u * 0.18, -u * 0.64);
  ctx.lineTo(-u * 0.24, -u * 0.94);
  ctx.lineTo(u * 0.04, -u * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Piercing magenta-crimson predator eye slit
  ctx.fillStyle = hitFlash ? '#ffffff' : '#fb7185';
  ctx.beginPath();
  ctx.ellipse(u * 0.38, -u * 0.38, u * 0.11, u * 0.05, -0.22, 0, Math.PI * 2);
  ctx.fill();
}

function paintDireCatapult3Quarter(
  ctx: CanvasRenderingContext2D,
  u: number,
  walkPhase: number,
  timeSec: number,
  flags: {
    hitFlash: boolean;
    isFortified: boolean;
  },
) {
  const { hitFlash, isFortified } = flags;
  const ink = Math.max(1.1, u * 0.075);
  const armSway = Math.sin(walkPhase * 0.7) * 0.08;

  // Back frame + dark soot-timber chassis (3/4 side view)
  ctx.fillStyle = hitFlash ? '#ffffff' : '#292524';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.84, -u * 0.08, u * 1.56, u * 0.66, u * 0.12);
  ctx.fill();
  ctx.stroke();

  // Iron-fortified top plating ribs when Iron Bastion is active
  ctx.strokeStyle = hitFlash ? '#ffffff' : isFortified ? '#93c5fd' : '#78716c';
  ctx.lineWidth = Math.max(1.1, u * 0.07);
  for (const rx of [-u * 0.48, 0, u * 0.42]) {
    ctx.beginPath();
    ctx.moveTo(rx, -u * 0.08);
    ctx.lineTo(rx, u * 0.54);
    ctx.stroke();
  }

  // Forward spiked iron demon battering prow
  ctx.fillStyle = hitFlash ? '#ffffff' : '#44403c';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(u * 0.66, -u * 0.14);
  ctx.lineTo(u * 1.06, u * 0.22);
  ctx.lineTo(u * 0.66, u * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing demon prow eye
  ctx.fillStyle = hitFlash ? '#ffffff' : '#ef4444';
  ctx.beginPath();
  ctx.arc(u * 0.8, u * 0.2, u * 0.075, 0, Math.PI * 2);
  ctx.fill();

  // Catapult throwing arm & glowing fel-green blight payload orb
  ctx.save();
  ctx.translate(-u * 0.16, -u * 0.08);
  ctx.rotate(-0.42 + armSway);
  ctx.fillStyle = hitFlash ? '#ffffff' : '#3f3f46';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.72, -u * 0.12, u * 1.02, u * 0.22, u * 0.06);
  ctx.fill();
  ctx.stroke();

  // Glowing green blight boulder inside spoon cradle
  const pulse = 1 + Math.sin(timeSec * 6) * 0.06;
  ctx.fillStyle = hitFlash ? '#ffffff' : '#16a34a';
  ctx.strokeStyle = '#052e16';
  ctx.beginPath();
  ctx.arc(-u * 0.54, -u * 0.18, u * 0.26 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hitFlash ? '#ffffff' : '#4ade80';
  ctx.beginPath();
  ctx.arc(-u * 0.5, -u * 0.21, u * 0.16 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Spiked bone crest rising behind cradle
  ctx.fillStyle = hitFlash ? '#ffffff' : '#d6d3d1';
  ctx.strokeStyle = '#09090b';
  ctx.beginPath();
  ctx.moveTo(u * 0.22, -u * 0.08);
  ctx.lineTo(u * 0.34, -u * 0.46);
  ctx.lineTo(u * 0.48, -u * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Two large rotating spiked siege wheels
  for (const wx of [-u * 0.52, u * 0.42]) {
    ctx.save();
    ctx.translate(wx, u * 0.58);
    ctx.rotate(walkPhase * 0.85);

    ctx.fillStyle = hitFlash ? '#ffffff' : '#18181b';
    ctx.strokeStyle = hitFlash ? '#ffffff' : isFortified ? '#93c5fd' : '#71717a';
    ctx.lineWidth = Math.max(1.2, u * 0.075);
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotating wheel spokes
    ctx.beginPath();
    ctx.moveTo(-u * 0.28, 0);
    ctx.lineTo(u * 0.28, 0);
    ctx.moveTo(0, -u * 0.28);
    ctx.lineTo(0, u * 0.28);
    ctx.stroke();

    ctx.fillStyle = hitFlash ? '#ffffff' : '#d6d3d1';
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function paintNecroAcolyte3Quarter(
  ctx: CanvasRenderingContext2D,
  u: number,
  walkPhase: number,
  timeSec: number,
  flags: {
    hitFlash: boolean;
    healCasting: boolean;
  },
) {
  const { hitFlash, healCasting } = flags;
  const ink = Math.max(1.1, u * 0.075);
  const hoverY = Math.sin(timeSec * 3.6 + walkPhase * 0.7) * u * 0.07;

  ctx.save();
  ctx.translate(0, hoverY);

  // Ethereal emerald hover wisp under tattered robes
  ctx.fillStyle = hitFlash
    ? 'rgba(255,255,255,0.65)'
    : healCasting
      ? 'rgba(52, 211, 153, 0.45)'
      : 'rgba(16, 185, 129, 0.26)';
  ctx.beginPath();
  ctx.ellipse(0, u * 0.76, u * 0.44, u * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing tattered necrotic cultist robe
  ctx.fillStyle = hitFlash ? '#ffffff' : '#0f2928';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.2, -u * 0.26);
  ctx.lineTo(u * 0.34, -u * 0.22);
  ctx.lineTo(u * 0.56, u * 0.66);
  ctx.lineTo(u * 0.18, u * 0.54);
  ctx.lineTo(-u * 0.02, u * 0.74);
  ctx.lineTo(-u * 0.28, u * 0.54);
  ctx.lineTo(-u * 0.58, u * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bone rib-corset over chest
  ctx.strokeStyle = hitFlash ? '#ffffff' : '#cbd5e1';
  ctx.lineWidth = Math.max(1, u * 0.06);
  for (const ry of [u * 0.02, u * 0.18]) {
    ctx.beginPath();
    ctx.moveTo(-u * 0.18, ry);
    ctx.quadraticCurveTo(u * 0.08, ry + u * 0.08, u * 0.3, ry - u * 0.02);
    ctx.stroke();
  }

  // Twisted bone staff held upright in front hand
  const castLift = healCasting ? -u * 0.16 : Math.sin(timeSec * 4) * u * 0.04;
  ctx.strokeStyle = hitFlash ? '#ffffff' : '#d6d3d1';
  ctx.lineWidth = Math.max(1.4, u * 0.09);
  ctx.beginPath();
  ctx.moveTo(u * 0.5, u * 0.64 + castLift);
  ctx.lineTo(u * 0.62, -u * 0.64 + castLift);
  ctx.stroke();

  // Glowing necrotic orb on staff tip
  const orbR = u * (healCasting ? 0.24 : 0.18);
  ctx.fillStyle = hitFlash ? '#ffffff' : '#10b981';
  ctx.strokeStyle = '#064e3b';
  ctx.lineWidth = Math.max(1.1, u * 0.065);
  ctx.beginPath();
  ctx.arc(u * 0.62, -u * 0.7 + castLift, orbR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = hitFlash ? '#ffffff' : '#a7f3d0';
  ctx.beginPath();
  ctx.arc(u * 0.64, -u * 0.73 + castLift, orbR * 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Pointed cultist cowl hood
  ctx.fillStyle = hitFlash ? '#ffffff' : '#1e293b';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(u * 0.36, -u * 0.24);
  ctx.lineTo(u * 0.24, -u * 0.74);
  ctx.lineTo(-u * 0.24, -u * 0.86);
  ctx.lineTo(-u * 0.3, -u * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Twin emerald eyes gleaming beneath hood shadow
  ctx.fillStyle = hitFlash ? '#ffffff' : '#6ee7b7';
  ctx.beginPath();
  ctx.arc(u * 0.16, -u * 0.46, u * 0.065, 0, Math.PI * 2);
  ctx.arc(u * 0.29, -u * 0.46, u * 0.055, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function paintRoshan3Quarter(
  ctx: CanvasRenderingContext2D,
  u: number,
  stride: number,
  timeSec: number,
  flags: {
    hitFlash: boolean;
    slamTelegraph: boolean;
  },
) {
  const { hitFlash, slamTelegraph } = flags;
  const ink = Math.max(1.3, u * 0.075);
  const legOff = stride * u * 0.18;
  const fistRaise = slamTelegraph ? -u * 0.48 - Math.abs(Math.sin(timeSec * 14)) * u * 0.12 : stride * u * 0.1;

  // Massive basalt legs
  ctx.fillStyle = hitFlash ? '#ffffff' : '#1c1917';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = ink;
  for (const [lx, off] of [
    [-u * 0.3, -legOff],
    [u * 0.22, legOff],
  ]) {
    ctx.beginPath();
    ctx.roundRect(lx + off * 0.4 - u * 0.18, u * 0.24, u * 0.36, u * 0.62, u * 0.1);
    ctx.fill();
    ctx.stroke();
  }

  // Far giant arm
  ctx.fillStyle = hitFlash ? '#ffffff' : '#292524';
  ctx.beginPath();
  ctx.ellipse(u * 0.56, u * 0.12 + fistRaise * 0.8, u * 0.26, u * 0.34, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Towering jagged volcanic basalt torso
  ctx.fillStyle = hitFlash ? '#ffffff' : '#1c1917';
  ctx.beginPath();
  ctx.moveTo(-u * 0.68, -u * 0.32);
  ctx.lineTo(-u * 0.24, -u * 0.72);
  ctx.lineTo(u * 0.48, -u * 0.54);
  ctx.lineTo(u * 0.58, u * 0.28);
  ctx.lineTo(-u * 0.54, u * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing molten magma veins & Aegis ember core across chest/back
  ctx.strokeStyle = hitFlash ? '#ffffff' : slamTelegraph ? '#fde047' : '#f97316';
  ctx.lineWidth = Math.max(1.3, u * 0.07);
  ctx.beginPath();
  ctx.moveTo(-u * 0.42, -u * 0.24);
  ctx.lineTo(-u * 0.06, -u * 0.06);
  ctx.lineTo(u * 0.26, -u * 0.2);
  ctx.moveTo(-u * 0.06, -u * 0.06);
  ctx.lineTo(u * 0.04, u * 0.24);
  ctx.stroke();

  ctx.fillStyle = hitFlash ? '#ffffff' : '#fde047';
  ctx.beginPath();
  ctx.arc(u * 0.02, -u * 0.08, u * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Rocky hunched head
  ctx.fillStyle = hitFlash ? '#ffffff' : '#292524';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(u * 0.18, -u * 0.56, u * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Twin sweeping obsidian-ivory horns
  for (const side of [-1, 1]) {
    ctx.fillStyle = hitFlash ? '#ffffff' : '#e7e5e4';
    ctx.beginPath();
    ctx.moveTo(u * 0.1 + side * u * 0.14, -u * 0.76);
    ctx.quadraticCurveTo(
      u * 0.05 + side * u * 0.56,
      -u * 1.18,
      -u * 0.06 + side * u * 0.46,
      -u * 0.94,
    );
    ctx.quadraticCurveTo(
      u * 0.08 + side * u * 0.26,
      -u * 0.86,
      u * 0.06 + side * u * 0.04,
      -u * 0.7,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Blazing golden demon eyes
  ctx.fillStyle = hitFlash ? '#ffffff' : '#fbbf24';
  ctx.beginPath();
  ctx.ellipse(u * 0.32, -u * 0.58, u * 0.1, u * 0.055, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Near massive shackled slam forearm
  ctx.fillStyle = hitFlash ? '#ffffff' : '#292524';
  ctx.beginPath();
  ctx.ellipse(-u * 0.34, u * 0.14 + fistRaise, u * 0.28, u * 0.36, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Heavy iron wrist shackle cuff
  ctx.fillStyle = hitFlash ? '#ffffff' : '#78716c';
  ctx.fillRect(-u * 0.54, u * 0.02 + fistRaise, u * 0.38, u * 0.16);
  ctx.strokeRect(-u * 0.54, u * 0.02 + fistRaise, u * 0.38, u * 0.16);
}
