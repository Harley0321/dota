import type { HeroId } from './types';

export interface HeroSpriteDrawOptions {
  heroId: HeroId;
  u: number; // unit radius (~tileSize * 0.39)
  recoil: number; // 0..1 attack decay
  level: 1 | 2 | 3;
  timeSec: number;
  glyphActive: boolean;
  aimAngle?: number; // world-space aim angle in radians (0 = +X right)
}

interface PaintContext {
  u: number;
  recoil: number;
  level: 1 | 2 | 3;
  timeSec: number;
  localAim: number; // normalized weapon aim angle in [-PI/2, PI/2] inside facing-right space
  ink: number;
  bob: number;
}

export function paintDotaHero(
  ctx: CanvasRenderingContext2D,
  opts: HeroSpriteDrawOptions,
) {
  const { heroId, u, recoil, level, timeSec, glyphActive, aimAngle = 0 } = opts;
  const levelScale = level === 1 ? 1 : level === 2 ? 1.06 : 1.12;
  const normAim = Math.atan2(Math.sin(aimAngle), Math.cos(aimAngle));
  const facingLeft = Math.cos(normAim) < -0.02;
  const rawLocalAim = facingLeft
    ? Math.atan2(Math.sin(normAim), -Math.cos(normAim))
    : normAim;
  const localAim = Math.max(-1.05, Math.min(1.05, rawLocalAim));
  const bob = Math.sin(timeSec * 3.8) * u * 0.03;

  ctx.save();
  ctx.scale(levelScale, levelScale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Glyph Overcharge emerald aura beneath hero
  if (glyphActive) {
    const pulse = 0.88 + Math.sin(timeSec * 8) * 0.12;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.78)';
    ctx.lineWidth = Math.max(1.5, u * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, u * 0.56, u * 0.96 * pulse, u * 0.32 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Level 3 golden crown sheen behind the miniature hero
  if (level === 3) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
    ctx.lineWidth = Math.max(1.2, u * 0.06);
    ctx.beginPath();
    ctx.arc(0, -u * 0.36 + bob, u * 0.62, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }

  // Ground contact shadow under miniature hero's boots
  ctx.fillStyle = 'rgba(5, 8, 15, 0.52)';
  ctx.beginPath();
  ctx.ellipse(0, u * 0.72, u * 0.58, u * 0.19, 0, 0, Math.PI * 2);
  ctx.fill();

  // Keep hero upright and mirror horizontally when aiming left
  if (facingLeft) {
    ctx.scale(-1, 1);
  }

  const p: PaintContext = {
    u,
    recoil,
    level,
    timeSec,
    localAim,
    ink: Math.max(1.15, u * 0.075),
    bob,
  };

  switch (heroId) {
    case 'storm_knight':
      paintMiniSven(ctx, p);
      break;
    case 'flame_weaver':
      paintMiniLina(ctx, p);
      break;
    case 'frost_ranger':
      paintMiniDrowRanger(ctx, p);
      break;
    case 'earthwarden':
      paintMiniEarthshaker(ctx, p);
      break;
    case 'juggernaut':
      paintMiniJuggernaut(ctx, p);
      break;
    case 'crystal_maiden':
      paintMiniCrystalMaiden(ctx, p);
      break;
    case 'sniper':
      paintMiniSniper(ctx, p);
      break;
    case 'zeus':
      paintMiniZeus(ctx, p);
      break;
    case 'phantom_assassin':
      paintMiniPhantomAssassin(ctx, p);
      break;
    case 'invoker':
      paintMiniInvoker(ctx, p);
      break;
  }

  ctx.restore();
}

function drawMiniBoots(
  ctx: CanvasRenderingContext2D,
  u: number,
  ink: number,
  fill: string,
  trim?: string,
) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = trim ?? '#090d14';
  ctx.lineWidth = ink * 0.9;
  for (const sx of [-0.22, 0.2]) {
    ctx.beginPath();
    ctx.roundRect(u * (sx - 0.14), u * 0.48, u * 0.28, u * 0.24, u * 0.08);
    ctx.fill();
    ctx.stroke();
  }
}

function paintMiniSven(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob } = p;
  const flutter = Math.sin(timeSec * 3.8) * u * 0.05;

  // Flowing crimson Rogue Knight war-cape behind torso
  ctx.fillStyle = '#991b1b';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.24, -u * 0.04 + bob);
  ctx.quadraticCurveTo(-u * 0.84, u * 0.22 + flutter, -u * 0.72, u * 0.66 + flutter * 0.5);
  ctx.lineTo(-u * 0.12, u * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (level >= 2) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = ink * 0.55;
    ctx.beginPath();
    ctx.moveTo(-u * 0.68, u * 0.62 + flutter * 0.5);
    ctx.lineTo(-u * 0.16, u * 0.58);
    ctx.stroke();
  }

  // Heavy cobalt Vigil greaves & chestplate
  drawMiniBoots(ctx, u, ink, '#1e293b', level >= 2 ? '#60a5fa' : '#090d14');

  ctx.fillStyle = '#1e3a8a';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.36, -u * 0.02 + bob, u * 0.72, u * 0.56, u * 0.16);
  ctx.fill();
  ctx.stroke();

  // Gold & ivory chest crest
  ctx.fillStyle = level >= 2 ? '#fbbf24' : '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(0, u * 0.08 + bob);
  ctx.lineTo(u * 0.14, u * 0.24 + bob);
  ctx.lineTo(0, u * 0.42 + bob);
  ctx.lineTo(-u * 0.14, u * 0.24 + bob);
  ctx.closePath();
  ctx.fill();

  // Iconic Vigil blue/gold shoulder pauldrons
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2563eb';
    ctx.strokeStyle = level >= 2 ? '#fbbf24' : '#090d14';
    ctx.lineWidth = ink * 0.9;
    ctx.beginPath();
    ctx.ellipse(side * u * 0.38, u * 0.08 + bob, u * 0.22, u * 0.15, side * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Carved Ivory/Bone Vigil Helm (faithful to Valve official model)
  ctx.save();
  ctx.translate(0, -u * 0.34 + bob);

  // Sweeping segmented ivory-bone horns
  ctx.fillStyle = level >= 3 ? '#fef08a' : '#efe6cf';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * u * 0.26, -u * 0.06);
    ctx.quadraticCurveTo(side * u * 0.68, -u * 0.18, side * u * 0.54, -u * 0.56);
    ctx.quadraticCurveTo(side * u * 0.44, -u * 0.24, side * u * 0.18, -u * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Carved bone helm dome
  ctx.fillStyle = '#e7dec8';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.37, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Recessed dark T-visor & nose ridge
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(-u * 0.24, -u * 0.1);
  ctx.lineTo(u * 0.28, -u * 0.1);
  ctx.lineTo(u * 0.22, u * 0.08);
  ctx.lineTo(u * 0.07, u * 0.08);
  ctx.lineTo(u * 0.07, u * 0.28);
  ctx.lineTo(-u * 0.04, u * 0.28);
  ctx.lineTo(-u * 0.04, u * 0.08);
  ctx.lineTo(-u * 0.2, u * 0.08);
  ctx.closePath();
  ctx.fill();

  // Glowing cyan Vigil eyes inside visor
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(-u * 0.09, -u * 0.01, u * 0.055, 0, Math.PI * 2);
  ctx.arc(u * 0.14, -u * 0.01, u * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outcast Blade greatsword aiming toward target and cleaving on recoil
  ctx.save();
  ctx.translate(u * 0.28, u * 0.24 + bob);
  ctx.rotate(localAim * 0.5 - 0.35 + recoil * 1.35);

  ctx.fillStyle = level >= 3 ? '#e0f2fe' : '#cbd5e1';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.moveTo(u * 0.06, -u * 0.11);
  ctx.lineTo(u * 0.96, -u * 0.15);
  ctx.lineTo(u * 1.15, 0);
  ctx.lineTo(u * 0.96, u * 0.15);
  ctx.lineTo(u * 0.06, u * 0.11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Azure rune core down greatsword center
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = Math.max(1.3, u * 0.07);
  ctx.beginPath();
  ctx.moveTo(u * 0.16, 0);
  ctx.lineTo(u * 0.92, 0);
  ctx.stroke();

  // Golden hilt crossguard
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#090d14';
  ctx.beginPath();
  ctx.roundRect(-u * 0.02, -u * 0.23, u * 0.12, u * 0.46, u * 0.04);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function paintMiniLina(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob } = p;
  const flicker = Math.sin(timeSec * 9.5) * u * 0.04;
  const reach = recoil * u * 0.2;

  // Flowing crimson-gold Slayer skirt & boots
  drawMiniBoots(ctx, u, ink, '#7f1d1d', '#fbbf24');

  ctx.fillStyle = '#991b1b';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.24, 0 + bob);
  ctx.lineTo(u * 0.24, 0 + bob);
  ctx.lineTo(u * 0.36, u * 0.62);
  ctx.lineTo(-u * 0.36, u * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold robe trim
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.65;
  ctx.beginPath();
  ctx.moveTo(-u * 0.32, u * 0.56);
  ctx.lineTo(u * 0.32, u * 0.56);
  ctx.stroke();

  // High upturned crimson-and-gold collar framing her head
  ctx.fillStyle = '#b91c1c';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.moveTo(-u * 0.42, -u * 0.34 + bob);
  ctx.lineTo(-u * 0.28, u * 0.06 + bob);
  ctx.lineTo(u * 0.28, u * 0.06 + bob);
  ctx.lineTo(u * 0.4, -u * 0.32 + bob);
  ctx.lineTo(0, -u * 0.12 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Blazing copper-orange flame-swept Slayer hair back halo
  ctx.fillStyle = '#f97316';
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = ink * 0.8;
  ctx.beginPath();
  ctx.moveTo(-u * 0.34, -u * 0.44 + bob);
  ctx.lineTo(-u * 0.56, -u * 0.72 + flicker);
  ctx.lineTo(-u * 0.24, -u * 0.66 + bob);
  ctx.lineTo(-u * 0.04, -u * 0.92 + flicker * 0.5);
  ctx.lineTo(u * 0.16, -u * 0.68 + bob);
  ctx.lineTo(u * 0.44, -u * 0.7 + bob);
  ctx.lineTo(u * 0.32, -u * 0.26 + bob);
  ctx.lineTo(-u * 0.32, -u * 0.1 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head & fair skin
  ctx.save();
  ctx.translate(0, -u * 0.36 + bob);
  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.33, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Swept fiery bangs & gold tiara gem
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.arc(0, -u * 0.12, u * 0.33, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(u * 0.04, -u * 0.24, u * 0.065, 0, Math.PI * 2);
  ctx.fill();

  // Lina's signature white under-eye face markings & fiery eyes
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1, u * 0.055);
  ctx.beginPath();
  ctx.moveTo(-u * 0.12, u * 0.08);
  ctx.lineTo(-u * 0.05, u * 0.13);
  ctx.moveTo(u * 0.16, u * 0.08);
  ctx.lineTo(u * 0.22, u * 0.12);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(-u * 0.07, 0, u * 0.055, 0, Math.PI * 2);
  ctx.arc(u * 0.15, 0, u * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outstretched casting arm + solar flame orb aiming along localAim
  ctx.save();
  ctx.translate(u * 0.24, u * 0.14 + bob);
  ctx.rotate(localAim * 0.65);

  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = Math.max(2.2, u * 0.16);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(u * 0.42 + reach, 0);
  ctx.stroke();

  const orbX = u * 0.56 + reach;
  const orbR = u * (0.21 + (level - 1) * 0.03) + flicker * 0.4;
  ctx.fillStyle = 'rgba(249, 115, 22, 0.42)';
  ctx.beginPath();
  ctx.arc(orbX, 0, orbR * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(orbX, 0, orbR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(orbX, 0, orbR * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintMiniDrowRanger(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob } = p;
  const cloakWave = Math.sin(timeSec * 4) * u * 0.04;

  // Midnight-indigo Drow Ranger cloak & arrow quiver on back
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.roundRect(-u * 0.42, -u * 0.36 + bob, u * 0.22, u * 0.5, u * 0.05);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.arc(-u * 0.36, -u * 0.41 + bob, u * 0.055, 0, Math.PI * 2);
  ctx.arc(-u * 0.26, -u * 0.39 + bob, u * 0.055, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e1b4b';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.22, -u * 0.06 + bob);
  ctx.quadraticCurveTo(-u * 0.72, u * 0.22 + cloakWave, -u * 0.6, u * 0.65);
  ctx.lineTo(-u * 0.1, u * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawMiniBoots(ctx, u, ink, '#1e293b', '#38bdf8');

  // Indigo leather tunic
  ctx.fillStyle = '#312e81';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.3, -u * 0.02 + bob, u * 0.6, u * 0.54, u * 0.14);
  ctx.fill();
  ctx.stroke();

  // Hooded Head + Pale Icy-Lavender Skin + Silver Trim Hood
  ctx.save();
  ctx.translate(0, -u * 0.35 + bob);

  // Dark indigo pointed hood
  ctx.fillStyle = '#1e1b4b';
  ctx.strokeStyle = level >= 2 ? '#67e8f9' : '#94a3b8';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.44, u * 0.1);
  ctx.quadraticCurveTo(-u * 0.42, -u * 0.46, 0, -u * 0.46);
  ctx.quadraticCurveTo(u * 0.4, -u * 0.42, u * 0.38, u * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pale icy-lavender Drow face
  ctx.fillStyle = '#c7d2fe';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.8;
  ctx.beginPath();
  ctx.arc(u * 0.04, u * 0.04, u * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pale silver-blue hair locks
  ctx.fillStyle = '#93c5fd';
  ctx.beginPath();
  ctx.ellipse(-u * 0.18, u * 0.12, u * 0.08, u * 0.18, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Glowing cyan Ranger eyes
  ctx.fillStyle = '#22d3ee';
  ctx.beginPath();
  ctx.arc(-u * 0.02, u * 0.02, u * 0.052, 0, Math.PI * 2);
  ctx.arc(u * 0.16, u * 0.02, u * 0.052, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crystalline Ice Bow aiming cleanly along localAim
  const pull = Math.max(0, 1 - recoil) * u * 0.14;
  ctx.save();
  ctx.translate(u * 0.24, u * 0.16 + bob);
  ctx.rotate(localAim);

  // Curved cyan bow limbs
  ctx.strokeStyle = level >= 2 ? '#67e8f9' : '#22d3ee';
  ctx.lineWidth = Math.max(2, u * 0.12);
  ctx.beginPath();
  ctx.moveTo(u * 0.08, -u * 0.56);
  ctx.quadraticCurveTo(u * 0.52, 0, u * 0.08, u * 0.56);
  ctx.stroke();

  // Bowstring
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = Math.max(1, u * 0.045);
  ctx.beginPath();
  ctx.moveTo(u * 0.08, -u * 0.54);
  ctx.lineTo(-u * 0.02 - pull, 0);
  ctx.lineTo(u * 0.08, u * 0.54);
  ctx.stroke();

  // Nocked Frost Arrow
  ctx.strokeStyle = '#cffafe';
  ctx.lineWidth = Math.max(1.3, u * 0.07);
  ctx.beginPath();
  ctx.moveTo(-u * 0.02 - pull, 0);
  ctx.lineTo(u * 0.66 + recoil * u * 0.16, 0);
  ctx.stroke();
  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.moveTo(u * 0.78 + recoil * u * 0.16, 0);
  ctx.lineTo(u * 0.58 + recoil * u * 0.16, -u * 0.1);
  ctx.lineTo(u * 0.58 + recoil * u * 0.16, u * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintMiniEarthshaker(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob } = p;
  const magmaGlow = 0.68 + Math.sin(timeSec * 4.5) * 0.32;

  drawMiniBoots(ctx, u, ink, '#57534e', '#f59e0b');

  // Broad furry beast chest with red & gold harness straps
  ctx.fillStyle = '#784824';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.44, -u * 0.06 + bob, u * 0.88, u * 0.62, u * 0.22);
  ctx.fill();
  ctx.stroke();

  // Crimson & gold chest harness + molten belt buckle
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = Math.max(2, u * 0.12);
  ctx.beginPath();
  ctx.moveTo(-u * 0.32, -u * 0.02 + bob);
  ctx.lineTo(u * 0.3, u * 0.44 + bob);
  ctx.stroke();

  ctx.fillStyle = level >= 2 ? '#fbbf24' : '#d97706';
  ctx.beginPath();
  ctx.arc(0, u * 0.24 + bob, u * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Furry Earthshaker head with thick tan-brown mane/beard & curved horns
  ctx.save();
  ctx.translate(0, -u * 0.34 + bob);

  // Curved pale stone-ivory horns
  ctx.fillStyle = '#e7dec8';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * u * 0.28, -u * 0.12);
    ctx.quadraticCurveTo(side * u * 0.64, -u * 0.26, side * u * 0.5, -u * 0.52);
    ctx.quadraticCurveTo(side * u * 0.38, -u * 0.26, side * u * 0.16, -u * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Thick furry tan-brown mane & braided beard
  ctx.fillStyle = '#c48f50';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(0, 0.04 * u, u * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dark rugged beast brow & snout
  ctx.fillStyle = '#4a321d';
  ctx.beginPath();
  ctx.ellipse(u * 0.04, -u * 0.03, u * 0.26, u * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Braided tan beard lock hanging forward
  ctx.fillStyle = '#d6a360';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.8;
  ctx.beginPath();
  ctx.roundRect(-u * 0.1, u * 0.12, u * 0.22, u * 0.34, u * 0.08);
  ctx.fill();
  ctx.stroke();

  // Glowing cyan-amber beast eyes (high contrast against dark brow)
  ctx.fillStyle = '#fef08a';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.45;
  ctx.beginPath();
  ctx.arc(-u * 0.06, -u * 0.06, u * 0.065, 0, Math.PI * 2);
  ctx.arc(u * 0.16, -u * 0.06, u * 0.065, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Colossal red-and-stone Enchant Totem slamming down on recoil
  ctx.save();
  ctx.translate(u * 0.28, u * 0.2 + bob);
  ctx.rotate(localAim * 0.4 - 0.85 + recoil * 1.45);

  // Red & carved granite totem shaft
  ctx.fillStyle = '#57534e';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.14, -u * 0.96, u * 0.34, u * 1.12, u * 0.08);
  ctx.fill();
  ctx.stroke();

  // Red totem bands
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(-u * 0.13, -u * 0.82, u * 0.32, u * 0.2);
  ctx.fillRect(-u * 0.13, -u * 0.38, u * 0.32, u * 0.18);

  // Glowing molten amber fissure runes
  ctx.strokeStyle = `rgba(251, 191, 36, ${magmaGlow})`;
  ctx.lineWidth = Math.max(1.3, u * 0.075);
  ctx.beginPath();
  ctx.moveTo(u * 0.03, -u * 0.9);
  ctx.lineTo(u * 0.03, -u * 0.02);
  ctx.stroke();
  ctx.restore();
}

function paintMiniJuggernaut(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob } = p;
  const sashSway = Math.sin(timeSec * 4.5) * u * 0.05;

  // Flowing crimson ronin waist sash
  ctx.fillStyle = '#991b1b';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.9;
  ctx.beginPath();
  ctx.moveTo(-u * 0.2, u * 0.24 + bob);
  ctx.quadraticCurveTo(-u * 0.72, u * 0.38 + sashSway, -u * 0.62, u * 0.66);
  ctx.lineTo(-u * 0.12, u * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawMiniBoots(ctx, u, ink, '#292524', '#fbbf24');

  // Muscular torso & crimson-gold samurai shoulder pauldrons
  ctx.fillStyle = '#7f1d1d';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.34, 0 + bob, u * 0.68, u * 0.54, u * 0.16);
  ctx.fill();
  ctx.stroke();

  for (const side of [-1, 1]) {
    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = ink * 0.85;
    ctx.beginPath();
    ctx.roundRect(side * u * 0.2 - u * 0.16, -u * 0.02 + bob, u * 0.32, u * 0.24, u * 0.06);
    ctx.fill();
    ctx.stroke();
  }

  // Fiery orange spiky neck mane + Carved Ivory Ceramic Mask (official Yurnero look)
  ctx.save();
  ctx.translate(0, -u * 0.34 + bob);

  // Spiky orange fur mane collar behind head
  ctx.fillStyle = '#ea580c';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.48, u * 0.18);
  ctx.lineTo(-u * 0.52, -u * 0.16);
  ctx.lineTo(-u * 0.32, -u * 0.28);
  ctx.lineTo(-u * 0.16, -u * 0.48);
  ctx.lineTo(0, -u * 0.38);
  ctx.lineTo(u * 0.18, -u * 0.48);
  ctx.lineTo(u * 0.38, -u * 0.24);
  ctx.lineTo(u * 0.48, u * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Carved ivory ceramic mask
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(0, 0.02 * u, u * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crimson tribal spiral & vertical eye-slash stripes
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = Math.max(1.3, u * 0.075);
  ctx.beginPath();
  ctx.arc(0, -u * 0.14, u * 0.11, 0.3, Math.PI * 1.7);
  ctx.moveTo(-u * 0.13, -u * 0.12);
  ctx.lineTo(-u * 0.09, u * 0.18);
  ctx.moveTo(u * 0.15, -u * 0.12);
  ctx.lineTo(u * 0.19, u * 0.18);
  ctx.stroke();

  // Glowing white-orange eyes
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.arc(-u * 0.09, -u * 0.01, u * 0.055, 0, Math.PI * 2);
  ctx.arc(u * 0.15, -u * 0.01, u * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Curved Katana / Odachi sweeping forward in Blade Dance arc
  ctx.save();
  ctx.translate(u * 0.26, u * 0.22 + bob);
  ctx.rotate(localAim * 0.5 - 0.45 + recoil * 1.55);

  ctx.strokeStyle = level >= 2 ? '#fb7185' : '#e2e8f0';
  ctx.lineWidth = Math.max(2.3, u * 0.13);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(u * 0.56, -u * 0.18, u * 1.06, -u * 0.04);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1, u * 0.055);
  ctx.beginPath();
  ctx.moveTo(u * 0.08, 0);
  ctx.quadraticCurveTo(u * 0.56, -u * 0.15, u * 1.02, -u * 0.04);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.7;
  ctx.beginPath();
  ctx.roundRect(-u * 0.03, -u * 0.15, u * 0.09, u * 0.3, u * 0.03);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function paintMiniCrystalMaiden(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob } = p;
  const pulse = 0.84 + Math.sin(timeSec * 4) * 0.16;

  drawMiniBoots(ctx, u, ink, '#1e3a8a', '#f8fafc');

  // Dark sapphire winter robe with thick white ermine fur hem
  ctx.fillStyle = '#1d4ed8';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.26, 0 + bob);
  ctx.lineTo(u * 0.26, 0 + bob);
  ctx.lineTo(u * 0.4, u * 0.62);
  ctx.lineTo(-u * 0.4, u * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White fur mantle & hem trim
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = Math.max(2, u * 0.11);
  ctx.beginPath();
  ctx.moveTo(-u * 0.36, u * 0.58);
  ctx.lineTo(u * 0.36, u * 0.58);
  ctx.stroke();

  // Sapphire cloak hood with white fur collar + golden blonde locks + cyan forehead gem
  ctx.save();
  ctx.translate(0, -u * 0.35 + bob);

  // Outer fur-trimmed hood
  ctx.fillStyle = '#1e40af';
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = ink * 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.39, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden blonde wavy hair locks framing face
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = ink * 0.65;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * u * 0.24, u * 0.14, u * 0.09, u * 0.22, side * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Fair face
  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.75;
  ctx.beginPath();
  ctx.arc(u * 0.02, u * 0.03, u * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Blonde bangs
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(u * 0.02, -u * 0.1, u * 0.25, Math.PI * 1.08, Math.PI * 1.92);
  ctx.fill();

  // Signature glowing cyan diamond forehead gem
  ctx.fillStyle = '#67e8f9';
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = ink * 0.5;
  ctx.beginPath();
  ctx.moveTo(u * 0.04, -u * 0.22);
  ctx.lineTo(u * 0.1, -u * 0.15);
  ctx.lineTo(u * 0.04, -u * 0.08);
  ctx.lineTo(-u * 0.02, -u * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sky-blue eyes
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.arc(-u * 0.05, u * 0.04, u * 0.048, 0, Math.PI * 2);
  ctx.arc(u * 0.12, u * 0.04, u * 0.048, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Snowflake Crystal Staff held upright/forward aiming slightly with localAim
  ctx.save();
  ctx.translate(u * 0.34, u * 0.22 + bob);
  ctx.rotate(localAim * 0.35 + recoil * 0.22);

  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = Math.max(1.8, u * 0.095);
  ctx.beginPath();
  ctx.moveTo(0, u * 0.42);
  ctx.lineTo(u * 0.18, -u * 0.72);
  ctx.stroke();

  const tipX = u * 0.18;
  const tipY = -u * 0.76;
  ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
  ctx.beginPath();
  ctx.arc(tipX, tipY, u * (0.25 + level * 0.025) * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = Math.max(1.2, u * 0.065);
  for (let a = 0; a < 3; a++) {
    const ang = (a * Math.PI) / 3 + timeSec * 1.1;
    const r = u * 0.18;
    ctx.beginPath();
    ctx.moveTo(tipX - Math.cos(ang) * r, tipY - Math.sin(ang) * r);
    ctx.lineTo(tipX + Math.cos(ang) * r, tipY + Math.sin(ang) * r);
    ctx.stroke();
  }
  ctx.restore();
}

function paintMiniSniper(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, localAim, ink, bob } = p;
  const kickBack = recoil * u * 0.14;

  drawMiniBoots(ctx, u, ink, '#451a03', '#ca8a04');

  // Compact stout explorer tan/olive coat & yellow-gold trim
  ctx.fillStyle = '#854d0e';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.36, 0.04 * u + bob, u * 0.72, u * 0.48, u * 0.16);
  ctx.fill();
  ctx.stroke();

  // Yellow-tan Keen shoulder armor trim
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = ink * 0.7;
  ctx.beginPath();
  ctx.moveTo(-u * 0.3, u * 0.08 + bob);
  ctx.lineTo(u * 0.3, u * 0.08 + bob);
  ctx.stroke();

  // Head: Pointed Keen ears, strapped leather cap, rosy skin, white-gray beard & GREEN brass goggles
  ctx.save();
  ctx.translate(0, -u * 0.3 + bob);

  // Pointed Keen ears peeking sideways
  ctx.fillStyle = '#fca5a5';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.75;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * u * 0.28, -u * 0.02);
    ctx.lineTo(side * u * 0.46, -u * 0.14);
    ctx.lineTo(side * u * 0.3, u * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Rosy Keen face
  ctx.fillStyle = '#fdba74';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(0, u * 0.02, u * 0.33, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Strapped brown leather Keen cap
  ctx.fillStyle = '#78350f';
  ctx.beginPath();
  ctx.arc(0, -u * 0.06, u * 0.34, Math.PI * 0.95, Math.PI * 2.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Thick white-gray beard & bushy mustache
  ctx.fillStyle = '#f1f5f9';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = ink * 0.6;
  ctx.beginPath();
  ctx.arc(u * 0.03, u * 0.14, u * 0.23, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iconic brass GREEN-tinted dual sniper goggles (faithful to official Kardel Sharpeye)
  for (const ox of [-0.08, 0.16]) {
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = level >= 2 ? '#fde047' : '#d97706';
    ctx.lineWidth = Math.max(1.3, u * 0.075);
    ctx.beginPath();
    ctx.arc(u * ox, -u * 0.04, u * 0.115, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Specular green lens glint
    ctx.fillStyle = '#bbf7d0';
    ctx.beginPath();
    ctx.arc(u * (ox + 0.03), -u * 0.07, u * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Oversized Brass-Scoped Keen Long Rifle aiming directly along localAim
  ctx.save();
  ctx.translate(u * 0.08, u * 0.16 + bob);
  ctx.rotate(localAim);
  ctx.translate(-kickBack, 0);

  // Wooden rifle stock & receiver
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.roundRect(-u * 0.22, -u * 0.08, u * 0.68, u * 0.16, u * 0.04);
  ctx.fill();
  ctx.stroke();

  // Long steel sniper barrel
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.roundRect(u * 0.4, -u * 0.045, u * 0.72, u * 0.09, u * 0.03);
  ctx.fill();
  ctx.stroke();

  // Golden brass scope
  ctx.fillStyle = level >= 2 ? '#fde047' : '#d97706';
  ctx.beginPath();
  ctx.roundRect(u * 0.16, -u * 0.14, u * 0.36, u * 0.1, u * 0.03);
  ctx.fill();
  ctx.stroke();

  // Muzzle flash
  if (recoil > 0.32) {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(u * 1.18, 0, u * 0.2 * recoil, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function paintMiniZeus(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob } = p;
  const crackle = Math.sin(timeSec * 14) * u * 0.05;
  const reach = recoil * u * 0.2;

  // Royal blue & gold divine cape
  ctx.fillStyle = '#1e3a8a';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.moveTo(-u * 0.22, -u * 0.04 + bob);
  ctx.quadraticCurveTo(-u * 0.72, u * 0.22, -u * 0.58, u * 0.64);
  ctx.lineTo(-u * 0.12, u * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawMiniBoots(ctx, u, ink, '#b45309', '#fde047');

  // Royal blue Greek battle tunic & gold belt trim
  ctx.fillStyle = '#1d4ed8';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.34, 0 + bob, u * 0.68, u * 0.54, u * 0.15);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.75;
  ctx.beginPath();
  ctx.moveTo(-u * 0.3, u * 0.34 + bob);
  ctx.lineTo(u * 0.3, u * 0.34 + bob);
  ctx.stroke();

  // Bronze-gold Olympus pauldron
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = ink * 0.75;
  ctx.beginPath();
  ctx.ellipse(-u * 0.32, u * 0.08 + bob, u * 0.18, u * 0.14, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head: Tanned face, wild swept silver-white hair & curled white mustache, electric eyes
  ctx.save();
  ctx.translate(0, -u * 0.35 + bob);

  // Wild swept silver-white mane
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.46, -u * 0.14);
  ctx.lineTo(-u * 0.26, -u * 0.44);
  ctx.lineTo(0, -u * 0.36);
  ctx.lineTo(u * 0.24, -u * 0.46);
  ctx.lineTo(u * 0.38, -u * 0.14);
  ctx.lineTo(u * 0.28, u * 0.18);
  ctx.lineTo(-u * 0.3, u * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tanned Olympus face
  ctx.fillStyle = '#d99b66';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.arc(u * 0.02, u * 0.02, u * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden Olympus headband / laurel accent across brow
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = Math.max(1.4, u * 0.075);
  ctx.beginPath();
  ctx.arc(u * 0.02, -u * 0.08, u * 0.28, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // Bold curled silver-white Zeus mustache & chin beard
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = ink * 0.55;
  ctx.beginPath();
  ctx.ellipse(-u * 0.09, u * 0.14, u * 0.16, u * 0.072, -0.25, 0, Math.PI * 2);
  ctx.ellipse(u * 0.17, u * 0.14, u * 0.16, u * 0.072, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing electric cyan-white eyes
  ctx.fillStyle = '#bae6fd';
  ctx.beginPath();
  ctx.arc(-u * 0.06, -u * 0.02, u * 0.06, 0, Math.PI * 2);
  ctx.arc(u * 0.15, -u * 0.02, u * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outstretched muscular arm crackling with Arc Lightning along localAim
  ctx.save();
  ctx.translate(u * 0.26, u * 0.14 + bob);
  ctx.rotate(localAim * 0.65);

  ctx.strokeStyle = '#d99b66';
  ctx.lineWidth = Math.max(2.2, u * 0.16);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(u * 0.34 + reach, 0);
  ctx.stroke();

  // Crackling electric bolt & orb
  const orbX = u * 0.54 + reach;
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = Math.max(1.4, u * 0.075);
  ctx.beginPath();
  ctx.moveTo(u * 0.3 + reach, 0);
  ctx.lineTo(u * 0.42 + reach, crackle);
  ctx.lineTo(orbX, 0);
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(orbX, 0, u * (0.16 + (level - 1) * 0.025 + recoil * 0.07), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintMiniPhantomAssassin(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob } = p;
  const cloakWave = Math.sin(timeSec * 5) * u * 0.05;

  // Dark nocturnal tattered Veil cape with crisp teal border highlight
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = ink * 0.9;
  ctx.beginPath();
  ctx.moveTo(-u * 0.18, -u * 0.04 + bob);
  ctx.quadraticCurveTo(-u * 0.78, u * 0.16 + cloakWave, -u * 0.66, u * 0.64);
  ctx.lineTo(-u * 0.36, u * 0.5);
  ctx.lineTo(-u * 0.12, u * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawMiniBoots(ctx, u, ink, '#115e59', '#5eead4');

  // High-contrast teal-steel Phantom Assassin armor so torso pops off dark stone pedestal
  ctx.fillStyle = '#0f766e';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.3, 0 + bob, u * 0.6, u * 0.52, u * 0.15);
  ctx.fill();
  ctx.stroke();

  // Silver chest harness chevron
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = Math.max(1.2, u * 0.065);
  ctx.beginPath();
  ctx.moveTo(-u * 0.22, u * 0.12 + bob);
  ctx.lineTo(0, u * 0.3 + bob);
  ctx.lineTo(u * 0.22, u * 0.12 + bob);
  ctx.stroke();

  // High swept silver-steel shoulder collar wings
  ctx.fillStyle = '#94a3b8';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * u * 0.18, u * 0.06 + bob);
    ctx.lineTo(side * u * 0.54, -u * 0.2 + bob);
    ctx.lineTo(side * u * 0.42, u * 0.16 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Head: Dark ponytail, pale icy-teal skin, silver-steel crescent Assassin helm & chin veil
  ctx.save();
  ctx.translate(0, -u * 0.35 + bob);

  // Flowing dark high ponytail behind helm with aqua highlight
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = ink * 0.7;
  ctx.beginPath();
  ctx.moveTo(-u * 0.16, -u * 0.32);
  ctx.quadraticCurveTo(-u * 0.64, -u * 0.36 + cloakWave, -u * 0.52, u * 0.16);
  ctx.quadraticCurveTo(-u * 0.32, -u * 0.08, -u * 0.14, -u * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pale icy-teal Mortred face
  ctx.fillStyle = '#99f6e4';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Silver-steel Assassin helm crest & pointed apex + lower jaw veil
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.arc(0, -u * 0.05, u * 0.34, Math.PI * 0.96, Math.PI * 2.04);
  ctx.lineTo(u * 0.04, -u * 0.02);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(-u * 0.24, u * 0.11);
  ctx.lineTo(0, u * 0.34);
  ctx.lineTo(u * 0.26, u * 0.11);
  ctx.lineTo(0, u * 0.17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing chartreuse Veil eyes
  ctx.fillStyle = '#d9f99d';
  ctx.beginPath();
  ctx.arc(-u * 0.08, u * 0.01, u * 0.05, 0, Math.PI * 2);
  ctx.arc(u * 0.14, u * 0.01, u * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Signature Phantom Assassin Executioner's Edge curved twin-pronged glaive
  ctx.save();
  ctx.translate(u * 0.24, u * 0.18 + bob);
  ctx.rotate(localAim * 0.5 - 0.32 + recoil * 1.45);

  // Dark hilt grip
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = Math.max(1.8, u * 0.085);
  ctx.beginPath();
  ctx.moveTo(-u * 0.12, u * 0.06);
  ctx.lineTo(u * 0.32, -u * 0.04);
  ctx.stroke();

  // Sweeping crescent steel + aqua Phantasm blade
  ctx.fillStyle = level >= 2 ? '#5eead4' : '#e2e8f0';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.8;
  ctx.beginPath();
  ctx.moveTo(u * 0.24, -u * 0.04);
  ctx.quadraticCurveTo(u * 0.66, -u * 0.3, u * 1.06, -u * 0.14);
  ctx.quadraticCurveTo(u * 0.82, u * 0.08, u * 0.34, u * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Coup de Grace crimson-teal lethal edge highlight
  ctx.strokeStyle = level >= 3 ? '#fb7185' : '#2dd4bf';
  ctx.lineWidth = Math.max(1.2, u * 0.055);
  ctx.beginPath();
  ctx.moveTo(u * 0.38, -u * 0.1);
  ctx.quadraticCurveTo(u * 0.72, -u * 0.24, u * 1.02, -u * 0.13);
  ctx.stroke();
  ctx.restore();
}

function paintMiniInvoker(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob } = p;
  const reach = recoil * u * 0.2;

  // Regal plum-maroon Archmage cape
  ctx.fillStyle = '#581c87';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.moveTo(-u * 0.22, -u * 0.02 + bob);
  ctx.quadraticCurveTo(-u * 0.74, u * 0.2, -u * 0.62, u * 0.64);
  ctx.lineTo(-u * 0.1, u * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawMiniBoots(ctx, u, ink, '#581c87', '#fbbf24');

  // Maroon & gold Archmage robe
  ctx.fillStyle = '#7f1d1d';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.9;
  ctx.beginPath();
  ctx.roundRect(-u * 0.32, 0 + bob, u * 0.64, u * 0.54, u * 0.15);
  ctx.fill();
  ctx.stroke();

  // Signature tall Archmage Collar with rich plum inner shadow & crisp ivory-gold outer lapels
  ctx.fillStyle = '#3b0764';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.9;
  ctx.beginPath();
  ctx.moveTo(-u * 0.44, -u * 0.44 + bob);
  ctx.lineTo(-u * 0.22, u * 0.08 + bob);
  ctx.lineTo(u * 0.22, u * 0.08 + bob);
  ctx.lineTo(u * 0.44, -u * 0.42 + bob);
  ctx.lineTo(0, -u * 0.16 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head: Pointed high-elf ears, swept golden-blonde hair, crisp glowing white arcane eyes
  ctx.save();
  ctx.translate(0, -u * 0.36 + bob);

  // Pointed high-elf ears peeking past swept hair
  ctx.fillStyle = '#fdba74';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.75;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * u * 0.22, -u * 0.01);
    ctx.lineTo(side * u * 0.4, -u * 0.12);
    ctx.lineTo(side * u * 0.24, u * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Swept golden-blonde hair silhouette rising cleanly above collar
  ctx.fillStyle = '#fde68a';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.34, -u * 0.06);
  ctx.lineTo(-u * 0.28, -u * 0.54);
  ctx.lineTo(-u * 0.04, -u * 0.4);
  ctx.lineTo(u * 0.12, -u * 0.58);
  ctx.lineTo(u * 0.34, -u * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fair high-elf face
  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.arc(0, u * 0.04, u * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sharp golden brow line
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = Math.max(1, u * 0.042);
  ctx.beginPath();
  ctx.moveTo(-u * 0.13, -u * 0.03);
  ctx.lineTo(-u * 0.02, -u * 0.01);
  ctx.moveTo(u * 0.06, -u * 0.01);
  ctx.lineTo(u * 0.18, -u * 0.03);
  ctx.stroke();

  // Clean glowing pure-white arcane eyes (no heavy goggle ring)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-u * 0.07, u * 0.04, u * 0.044, 0, Math.PI * 2);
  ctx.arc(u * 0.12, u * 0.04, u * 0.044, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Casting hand reaching toward target
  ctx.save();
  ctx.translate(u * 0.22, u * 0.14 + bob);
  ctx.rotate(localAim * 0.6);
  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.7;
  ctx.beginPath();
  ctx.arc(u * 0.26 + reach, 0, u * 0.115, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Iconic orbiting Quas (ice blue), Wex (storm violet), Exort (solar orange) spheres
  const orbColors = ['#38bdf8', '#c084fc', '#fb923c'];
  const orbR = u * (0.145 + (level - 1) * 0.02);
  for (let idx = 0; idx < 3; idx++) {
    const ang = timeSec * 2.5 + (idx * Math.PI * 2) / 3;
    const ox = Math.cos(ang) * u * 0.82;
    const oy = -u * 0.2 + Math.sin(ang) * u * 0.34 + bob;
    ctx.fillStyle = orbColors[idx];
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = Math.max(1, u * 0.055);
    ctx.beginPath();
    ctx.arc(ox, oy, orbR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ox - orbR * 0.25, oy - orbR * 0.25, orbR * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }
}
