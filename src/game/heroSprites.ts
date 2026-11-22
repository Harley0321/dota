import {
  EXTRA_HERO_VISUALS,
  type ExtraHeroId,
  type HeroVisualSpec,
} from './allHeroesData';
import { getHeroPortraitTraits } from './heroVisualTraits';
import type { HeroId } from './types';

export interface HeroSpriteDrawOptions {
  heroId: HeroId;
  u: number; // base unit size (~tileSize * 0.56)
  recoil: number; // 0..1 attack decay
  level: 1 | 2 | 3;
  timeSec: number;
  glyphActive: boolean;
  aimAngle?: number; // world-space aim angle in radians (0 = +X right)
  ultActive?: boolean;
  isParagon?: boolean;
}

interface PaintContext {
  u: number;
  recoil: number;
  level: 1 | 2 | 3;
  timeSec: number;
  localAim: number; // normalized weapon aim angle in [-PI/2, PI/2] inside facing-right space
  ink: number;
  bob: number;
  ultActive: boolean;
  isParagon: boolean;
}

export function paintDotaHero(
  ctx: CanvasRenderingContext2D,
  opts: HeroSpriteDrawOptions,
) {
  const {
    heroId,
    u,
    recoil,
    level,
    timeSec,
    glyphActive,
    aimAngle = 0,
    ultActive = false,
    isParagon = false,
  } = opts;

  const levelScale = isParagon
    ? 1.32
    : level === 1
      ? 1.04
      : level === 2
        ? 1.14
        : 1.24;
  const normAim = Math.atan2(Math.sin(aimAngle), Math.cos(aimAngle));
  const facingLeft = Math.cos(normAim) < -0.02;
  const rawLocalAim = facingLeft
    ? Math.atan2(Math.sin(normAim), -Math.cos(normAim))
    : normAim;
  const localAim = Math.max(-1.05, Math.min(1.05, rawLocalAim));
  const bob = Math.sin(timeSec * 3.6) * u * 0.028;

  ctx.save();
  ctx.scale(levelScale, levelScale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Glyph Overcharge emerald aura beneath hero
  if (glyphActive) {
    const pulse = 0.88 + Math.sin(timeSec * 8) * 0.12;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.82)';
    ctx.lineWidth = Math.max(1.6, u * 0.075);
    ctx.beginPath();
    ctx.ellipse(0, u * 0.68, u * 0.96 * pulse, u * 0.3 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Paragon cosmic crest + astral shoulder wings behind hero
  if (isParagon) {
    const pPulse = 0.94 + Math.sin(timeSec * 5) * 0.06;
    ctx.fillStyle = 'rgba(217, 70, 239, 0.24)';
    ctx.strokeStyle = 'rgba(240, 171, 252, 0.78)';
    ctx.lineWidth = Math.max(1.2, u * 0.055);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * u * 0.16, -u * 0.08 + bob);
      ctx.quadraticCurveTo(
        side * u * 0.92 * pPulse,
        -u * 0.56 + bob,
        side * u * 0.88 * pPulse,
        -u * 0.14 + bob,
      );
      ctx.quadraticCurveTo(side * u * 0.68, u * 0.06 + bob, side * u * 0.2, u * 0.08 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(232, 121, 249, 0.75)';
    ctx.lineWidth = Math.max(1.4, u * 0.065);
    ctx.beginPath();
    ctx.arc(0, -u * 0.28 + bob, u * 0.8 * pPulse, Math.PI * 1.04, Math.PI * 1.96);
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    for (let k = -1; k <= 1; k++) {
      const a = -Math.PI * 0.5 + k * 0.55;
      const sx = Math.cos(a) * u * 0.84 * pPulse;
      const sy = -u * 0.28 + bob + Math.sin(a) * u * 0.84 * pPulse;
      ctx.beginPath();
      ctx.arc(sx, sy, u * 0.068, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (level === 3) {
    // Level 3 ascended golden Radiant shoulder laurels + crown halo arc
    ctx.fillStyle = 'rgba(251, 191, 36, 0.18)';
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = Math.max(1.2, u * 0.055);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * u * 0.24, -u * 0.08 + bob);
      ctx.quadraticCurveTo(side * u * 0.72, -u * 0.42 + bob, side * u * 0.66, -u * 0.12 + bob);
      ctx.quadraticCurveTo(side * u * 0.48, u * 0.04 + bob, side * u * 0.24, u * 0.02 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, -u * 0.34 + bob, u * 0.7, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  } else if (level === 2) {
    // Level 2 fortified steel-silver bastion aura arc behind shoulders
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.52)';
    ctx.lineWidth = Math.max(1.1, u * 0.048);
    ctx.beginPath();
    ctx.arc(0, -u * 0.24 + bob, u * 0.62, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // Ultimate active flaring aura behind hero
  if (ultActive) {
    const uPulse = 0.92 + Math.sin(timeSec * 12) * 0.08;
    ctx.fillStyle =
      heroId === 'storm_knight'
        ? 'rgba(220, 38, 38, 0.32)'
        : 'rgba(251, 191, 36, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, u * 0.05 + bob, u * 0.74 * uPulse, u * 0.82 * uPulse, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tier ground sigil arc beneath greaves for upgraded heroes (Lv2+)
  if (level >= 2 || isParagon) {
    ctx.strokeStyle = isParagon
      ? 'rgba(240, 171, 252, 0.75)'
      : level === 3
        ? 'rgba(251, 191, 36, 0.68)'
        : 'rgba(148, 163, 184, 0.58)';
    ctx.lineWidth = Math.max(1.1, u * 0.05);
    ctx.beginPath();
    ctx.ellipse(0, u * 0.74, u * 0.68, u * 0.21, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  // Ground contact shadow under hero
  ctx.fillStyle = 'rgba(5, 8, 15, 0.58)';
  ctx.beginPath();
  ctx.ellipse(0, u * 0.76, u * 0.62, u * 0.2, 0, 0, Math.PI * 2);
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
    ink: Math.max(1.15, u * 0.066),
    bob,
    ultActive,
    isParagon,
  };

  switch (heroId) {
    case 'storm_knight':
      paintHeroSven(ctx, p);
      break;
    case 'flame_weaver':
      paintHeroLina(ctx, p);
      break;
    case 'frost_ranger':
      paintHeroDrowRanger(ctx, p);
      break;
    case 'earthwarden':
      paintHeroEarthshaker(ctx, p);
      break;
    case 'juggernaut':
      paintHeroJuggernaut(ctx, p);
      break;
    case 'crystal_maiden':
      paintHeroCrystalMaiden(ctx, p);
      break;
    case 'sniper':
      paintHeroSniper(ctx, p);
      break;
    case 'zeus':
      paintHeroZeus(ctx, p);
      break;
    case 'phantom_assassin':
      paintHeroPhantomAssassin(ctx, p);
      break;
    case 'invoker':
      paintHeroInvoker(ctx, p);
      break;
    default: {
      const extraId = heroId as ExtraHeroId;
      const spec = EXTRA_HERO_VISUALS[extraId];
      if (spec) {
        paintParameterizedDotaHero(ctx, p, extraId, spec);
      } else {
        paintHeroSven(ctx, p);
      }
      break;
    }
  }

  // Ascended Tier Crown Sparkle / Weapon Enchantment Gleam above hero
  if (isParagon || level === 3) {
    const sparklePulse = 0.85 + Math.sin(timeSec * 6.2) * 0.15;
    const crownY = -u * 0.96 + bob;
    const sr = u * (isParagon ? 0.13 : 0.1) * sparklePulse;
    ctx.fillStyle = isParagon ? '#f5d0fe' : '#fef08a';
    ctx.strokeStyle = isParagon ? '#d946ef' : '#d97706';
    ctx.lineWidth = Math.max(0.9, u * 0.036);
    ctx.beginPath();
    ctx.moveTo(0, crownY - sr);
    ctx.lineTo(sr * 0.34, crownY - sr * 0.34);
    ctx.lineTo(sr, crownY);
    ctx.lineTo(sr * 0.34, crownY + sr * 0.34);
    ctx.lineTo(0, crownY + sr);
    ctx.lineTo(-sr * 0.34, crownY + sr * 0.34);
    ctx.lineTo(-sr, crownY);
    ctx.lineTo(-sr * 0.34, crownY - sr * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawHeroGreaves(
  ctx: CanvasRenderingContext2D,
  u: number,
  ink: number,
  fill: string,
  trim?: string,
  kneeAccent?: string,
) {
  ctx.lineWidth = ink * 0.88;
  for (const sx of [-0.22, 0.2]) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = trim ?? '#090d14';
    ctx.beginPath();
    ctx.roundRect(u * (sx - 0.125), u * 0.36, u * 0.25, u * 0.38, u * 0.07);
    ctx.fill();
    ctx.stroke();

    if (kneeAccent) {
      ctx.fillStyle = kneeAccent;
      ctx.beginPath();
      ctx.roundRect(u * (sx - 0.135), u * 0.34, u * 0.27, u * 0.11, u * 0.04);
      ctx.fill();
      ctx.stroke();
    }
  }
}

/**
 * 1. SVEN (Rogue Knight)
 * Valve model accuracy: Cobalt-blue under-armor & neck collar, tattered dark-red/charcoal cape,
 * carved ivory-bone Vigil pauldrons with rune trim, solid full-face ivory-bone Vigil Helm (no open visor!)
 * with outward horizontal segmented horns & glowing cyan eyes, and massive notched Outcast Blade.
 * During God's Strength (ultActive), body/armor/eyes/blade shift crimson-scarlet.
 */
function paintHeroSven(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive, isParagon } = p;
  const flutter = Math.sin(timeSec * 4.2) * u * 0.055;
  const god = ultActive;
  const underArmor = god ? '#7f1d1d' : '#1d4ed8';
  const slatePlate = god ? '#991b1b' : '#1e3a8a';
  const bone = god ? '#fecaca' : level >= 3 ? '#f5eedc' : '#e5dcc5';
  const runeGlow = god ? '#ef4444' : isParagon ? '#f0abfc' : '#38bdf8';

  // Tattered Rogue Knight war-cape
  ctx.fillStyle = god ? '#991b1b' : '#334155';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.28, -u * 0.18 + bob);
  ctx.quadraticCurveTo(-u * 0.92, u * 0.18 + flutter, -u * 0.8, u * 0.72 + flutter * 0.5);
  ctx.lineTo(-u * 0.55, u * 0.6 + flutter * 0.3);
  ctx.lineTo(-u * 0.38, u * 0.73);
  ctx.lineTo(-u * 0.14, u * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Heavy steel-blue greaves
  drawHeroGreaves(ctx, u, ink, '#1e293b', level >= 2 ? '#fbbf24' : '#090d14', slatePlate);

  // Broad towering chestplate & blue collar
  ctx.fillStyle = slatePlate;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.44, -u * 0.18 + bob);
  ctx.lineTo(u * 0.44, -u * 0.18 + bob);
  ctx.lineTo(u * 0.32, u * 0.44 + bob);
  ctx.lineTo(-u * 0.32, u * 0.44 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // High blue Rogue Knight neck collar (visible in official portrait)
  ctx.fillStyle = underArmor;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.8;
  ctx.beginPath();
  ctx.roundRect(-u * 0.24, -u * 0.28 + bob, u * 0.48, u * 0.16, u * 0.05);
  ctx.fill();
  ctx.stroke();

  // Heavy ivory-bone Vigil shoulder pauldrons with carved dark rune lines
  for (const side of [-1, 1]) {
    ctx.fillStyle = bone;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink * 0.95;
    ctx.beginPath();
    ctx.ellipse(side * u * 0.44, -u * 0.08 + bob, u * 0.24, u * 0.16, side * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = Math.max(1, u * 0.045);
    ctx.beginPath();
    ctx.arc(side * u * 0.44, -u * 0.08 + bob, u * 0.13, 0.4, Math.PI * 1.4);
    ctx.stroke();
  }

  // Carved Ivory-Bone Vigil Helm (full solid carved mask + horizontal outward segmented horns)
  ctx.save();
  ctx.translate(0, -u * 0.44 + bob);

  // Outward horizontal segmented horns tapering cleanly to the sides
  ctx.fillStyle = bone;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * u * 0.22, -u * 0.12);
    ctx.quadraticCurveTo(side * u * 0.56, -u * 0.08, side * u * 0.78, u * 0.08);
    ctx.quadraticCurveTo(side * u * 0.5, u * 0.08, side * u * 0.22, u * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Horn segment grooves
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = Math.max(1, u * 0.04);
    ctx.beginPath();
    ctx.moveTo(side * u * 0.42, -u * 0.07);
    ctx.lineTo(side * u * 0.4, u * 0.05);
    ctx.moveTo(side * u * 0.56, -u * 0.02);
    ctx.lineTo(side * u * 0.53, u * 0.06);
    ctx.stroke();
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink;
  }

  // Solid angular bone faceplate (no open mouth or dark T-slit!)
  ctx.fillStyle = bone;
  ctx.beginPath();
  ctx.moveTo(-u * 0.24, -u * 0.24);
  ctx.quadraticCurveTo(0, -u * 0.36, u * 0.24, -u * 0.24);
  ctx.lineTo(u * 0.28, u * 0.06);
  ctx.lineTo(u * 0.14, u * 0.3);
  ctx.lineTo(0, u * 0.34);
  ctx.lineTo(-u * 0.14, u * 0.3);
  ctx.lineTo(-u * 0.28, u * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark carved brow/temple trim + nose ridge seam
  ctx.strokeStyle = '#57534e';
  ctx.lineWidth = Math.max(1, u * 0.045);
  ctx.beginPath();
  ctx.moveTo(0, -u * 0.28);
  ctx.lineTo(0, u * 0.28);
  ctx.stroke();

  // Glowing cyan Vigil eyes set high on the ivory mask
  ctx.fillStyle = god ? '#ef4444' : '#22d3ee';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.45;
  ctx.beginPath();
  ctx.arc(-u * 0.09, -u * 0.06, u * 0.056, 0, Math.PI * 2);
  ctx.arc(u * 0.11, -u * 0.06, u * 0.056, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Colossal Outcast Blade greatsword
  ctx.save();
  ctx.translate(u * 0.32, u * 0.14 + bob);
  ctx.rotate(localAim * 0.5 - 0.38 + recoil * 1.45);

  ctx.fillStyle = god ? '#fca5a5' : '#94a3b8';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.moveTo(u * 0.06, -u * 0.13);
  ctx.lineTo(u * 0.72, -u * 0.16);
  ctx.lineTo(u * 0.82, -u * 0.2);
  ctx.lineTo(u * 1.14, -u * 0.15);
  ctx.lineTo(u * 1.34, 0);
  ctx.lineTo(u * 1.14, u * 0.15);
  ctx.lineTo(u * 0.82, u * 0.2);
  ctx.lineTo(u * 0.72, u * 0.16);
  ctx.lineTo(u * 0.06, u * 0.13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing fuller rune down blade core
  ctx.strokeStyle = runeGlow;
  ctx.lineWidth = Math.max(1.6, u * 0.08);
  ctx.beginPath();
  ctx.moveTo(u * 0.16, 0);
  ctx.lineTo(u * 1.08, 0);
  ctx.stroke();

  // Ornate steel/gold crossguard
  ctx.fillStyle = level >= 2 ? '#d97706' : '#475569';
  ctx.strokeStyle = '#090d14';
  ctx.beginPath();
  ctx.roundRect(-u * 0.02, -u * 0.26, u * 0.12, u * 0.52, u * 0.04);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * 2. LINA (The Slayer)
 * Valve model accuracy: Levitates gracefully, sleeveless crimson & gold asymmetrical Slayer bodice
 * + split flowing red skirt, crisp upturned crimson mandarin collar, smooth parted flowing fiery-orange hair
 * (NOT spiky triangles), white under-eye cheek lines + white chin dot, blazing open-hand fire orbs.
 */
function paintHeroLina(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive } = p;
  const hover = Math.sin(timeSec * 3.2) * u * 0.06 - u * 0.06;
  const flicker = Math.sin(timeSec * 10) * u * 0.04;
  const reach = recoil * u * 0.22;

  // Flame levitation glow beneath her feet
  ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, u * 0.68, u * 0.42, u * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, hover);

  drawHeroGreaves(ctx, u, ink, '#7f1d1d', '#fbbf24', '#b91c1c');

  // Flowing crimson-gold Slayer split skirt & bodice
  ctx.fillStyle = '#b91c1c';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.22, -u * 0.18 + bob);
  ctx.lineTo(u * 0.22, -u * 0.18 + bob);
  ctx.lineTo(u * 0.35, u * 0.62);
  ctx.lineTo(u * 0.08, u * 0.46);
  ctx.lineTo(0, u * 0.62);
  ctx.lineTo(-u * 0.08, u * 0.46);
  ctx.lineTo(-u * 0.36, u * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden sash & Slayer waist wrap
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.72;
  ctx.beginPath();
  ctx.moveTo(-u * 0.18, u * 0.06 + bob);
  ctx.lineTo(u * 0.18, u * 0.06 + bob);
  ctx.stroke();

  // Crisp crimson mandarin-style collar
  ctx.fillStyle = '#991b1b';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.75;
  ctx.beginPath();
  ctx.roundRect(-u * 0.2, -u * 0.26 + bob, u * 0.4, u * 0.14, u * 0.04);
  ctx.fill();
  ctx.stroke();

  // Long sweeping fiery-orange/red hair flowing back smoothly (faithful to official Slayer portrait)
  ctx.fillStyle = ultActive ? '#fb923c' : '#ea580c';
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = ink * 0.75;
  ctx.beginPath();
  ctx.moveTo(-u * 0.28, -u * 0.5 + bob);
  ctx.quadraticCurveTo(-u * 0.62, -u * 0.68 + flicker * 0.4, -u * 0.68, -u * 0.12 + flicker * 0.5);
  ctx.quadraticCurveTo(-u * 0.42, u * 0.04, -u * 0.18, -u * 0.14 + bob);
  ctx.lineTo(u * 0.26, -u * 0.22 + bob);
  ctx.quadraticCurveTo(u * 0.34, -u * 0.66, 0, -u * 0.74 + bob);
  ctx.quadraticCurveTo(-u * 0.24, -u * 0.72, -u * 0.28, -u * 0.5 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fair face + center-parted crimson bangs + white cheek markings & chin dot
  ctx.save();
  ctx.translate(0, -u * 0.44 + bob);
  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.88;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Swept parted orange-red hair framing both cheeks
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(-u * 0.04, -u * 0.06, u * 0.27, Math.PI * 0.9, Math.PI * 1.6);
  ctx.arc(u * 0.04, -u * 0.06, u * 0.27, Math.PI * 1.4, Math.PI * 2.1);
  ctx.fill();

  // Signature white under-eye markings & white chin dot
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1, u * 0.045);
  ctx.beginPath();
  ctx.moveTo(-u * 0.12, u * 0.07);
  ctx.lineTo(-u * 0.04, u * 0.1);
  ctx.moveTo(u * 0.09, u * 0.1);
  ctx.lineTo(u * 0.18, u * 0.07);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(u * 0.02, u * 0.19, u * 0.028, 0, Math.PI * 2);
  ctx.fill();

  // Amber-gold Slayer eyes
  ctx.fillStyle = ultActive ? '#fef08a' : '#f59e0b';
  ctx.beginPath();
  ctx.arc(-u * 0.06, 0, u * 0.045, 0, Math.PI * 2);
  ctx.arc(u * 0.12, 0, u * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Off-hand flame wisp
  ctx.fillStyle = 'rgba(251, 146, 60, 0.5)';
  ctx.beginPath();
  ctx.arc(-u * 0.38, u * 0.02 + bob - flicker * 0.4, u * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(-u * 0.38, u * 0.02 + bob - flicker * 0.4, u * 0.07, 0, Math.PI * 2);
  ctx.fill();

  // Casting arm + blazing solar fire orb
  ctx.save();
  ctx.translate(u * 0.2, u * 0.02 + bob);
  ctx.rotate(localAim * 0.65);

  ctx.strokeStyle = '#fed7aa';
  ctx.lineWidth = Math.max(2, u * 0.12);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(u * 0.42 + reach, 0);
  ctx.stroke();

  const orbX = u * 0.56 + reach;
  const orbR = u * (0.2 + (level - 1) * 0.03 + (ultActive ? 0.06 : 0)) + flicker * 0.35;
  ctx.fillStyle = ultActive ? 'rgba(239, 68, 68, 0.5)' : 'rgba(249, 115, 22, 0.42)';
  ctx.beginPath();
  ctx.arc(orbX, 0, orbR * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = ultActive ? '#fb7185' : '#f97316';
  ctx.beginPath();
  ctx.arc(orbX, 0, orbR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(orbX, 0, orbR * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

/**
 * 3. DROW RANGER (Traxex — 2019 Mars Update Remodel)
 * Valve model accuracy: Sleek midnight-blue/slate hooded cloak with geometric silver fretwork trim,
 * long sweeping ice-silver hair, pale lavender-purple skin, glowing ice-blue eyes, dark plum cheek war-paint,
 * quiver over back shoulder, midnight-blue armored pauldron, and sleek Frost Recurve Bow.
 */
function paintHeroDrowRanger(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive } = p;
  const cloakWave = Math.sin(timeSec * 4) * u * 0.045;

  // Quiver with feathered arrows over back shoulder
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.roundRect(-u * 0.42, -u * 0.46 + bob, u * 0.2, u * 0.52, u * 0.05);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.arc(-u * 0.36, -u * 0.51 + bob, u * 0.05, 0, Math.PI * 2);
  ctx.arc(-u * 0.27, -u * 0.49 + bob, u * 0.05, 0, Math.PI * 2);
  ctx.fill();

  // Midnight-indigo Drow Ranger cloak
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.24, -u * 0.16 + bob);
  ctx.quadraticCurveTo(-u * 0.82, u * 0.16 + cloakWave, -u * 0.68, u * 0.7);
  ctx.lineTo(-u * 0.12, u * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawHeroGreaves(ctx, u, ink, '#1e293b', '#38bdf8', '#334155');

  // Sleek midnight-slate armored tunic
  ctx.fillStyle = '#1e3a5f';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.3, -u * 0.16 + bob);
  ctx.lineTo(u * 0.3, -u * 0.16 + bob);
  ctx.lineTo(u * 0.24, u * 0.44 + bob);
  ctx.lineTo(-u * 0.24, u * 0.44 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Silver shoulder armor plate
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = ink * 0.75;
  ctx.beginPath();
  ctx.ellipse(-u * 0.28, -u * 0.1 + bob, u * 0.17, u * 0.12, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hooded Head + Flowing Ice-Silver Hair + Pale Lavender Skin + Plum Cheek Markings
  ctx.save();
  ctx.translate(0, -u * 0.44 + bob);

  // Dark indigo pointed hood with silver fretwork trim
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = level >= 2 || ultActive ? '#67e8f9' : '#cbd5e1';
  ctx.lineWidth = ink * 1.05;
  ctx.beginPath();
  ctx.moveTo(-u * 0.4, u * 0.14);
  ctx.quadraticCurveTo(-u * 0.38, -u * 0.44, 0, -u * 0.46);
  ctx.quadraticCurveTo(u * 0.36, -u * 0.4, u * 0.34, u * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Flowing ice-silver/white hair locks sweeping outward
  ctx.fillStyle = '#e0f2fe';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = ink * 0.55;
  ctx.beginPath();
  ctx.moveTo(-u * 0.18, -u * 0.18);
  ctx.quadraticCurveTo(-u * 0.44, u * 0.04, -u * 0.34, u * 0.32);
  ctx.quadraticCurveTo(-u * 0.16, u * 0.2, -u * 0.12, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pale icy-lavender Drow face
  ctx.fillStyle = '#d8b4fe';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.8;
  ctx.beginPath();
  ctx.arc(u * 0.04, u * 0.04, u * 0.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle dark-plum cheek war-paint stripe
  ctx.fillStyle = 'rgba(88, 28, 135, 0.5)';
  ctx.beginPath();
  ctx.moveTo(u * 0.04, u * 0.06);
  ctx.lineTo(u * 0.12, u * 0.18);
  ctx.lineTo(u * 0.18, u * 0.1);
  ctx.closePath();
  ctx.fill();

  // Glowing frost-blue Ranger eyes
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(-u * 0.02, u * 0.02, u * 0.048, 0, Math.PI * 2);
  ctx.arc(u * 0.14, u * 0.02, u * 0.048, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Sleek Frost Recurve Bow
  const pull = Math.max(0, 1 - recoil) * u * 0.16;
  ctx.save();
  ctx.translate(u * 0.26, u * 0.08 + bob);
  ctx.rotate(localAim);

  ctx.strokeStyle = level >= 2 || ultActive ? '#67e8f9' : '#38bdf8';
  ctx.lineWidth = Math.max(2.2, u * 0.115);
  ctx.beginPath();
  ctx.moveTo(u * 0.04, -u * 0.66);
  ctx.quadraticCurveTo(u * 0.56, 0, u * 0.04, u * 0.66);
  ctx.stroke();

  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = Math.max(1, u * 0.042);
  ctx.beginPath();
  ctx.moveTo(u * 0.04, -u * 0.64);
  ctx.lineTo(-u * 0.04 - pull, 0);
  ctx.lineTo(u * 0.04, u * 0.64);
  ctx.stroke();

  ctx.strokeStyle = '#cffafe';
  ctx.lineWidth = Math.max(1.4, u * 0.07);
  ctx.beginPath();
  ctx.moveTo(-u * 0.04 - pull, 0);
  ctx.lineTo(u * 0.74 + recoil * u * 0.18, 0);
  ctx.stroke();
  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.moveTo(u * 0.88 + recoil * u * 0.18, 0);
  ctx.lineTo(u * 0.66 + recoil * u * 0.18, -u * 0.1);
  ctx.lineTo(u * 0.66 + recoil * u * 0.18, u * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * 4. EARTHSHAKER (Raigor Stonehoof)
 * Valve model accuracy: NO BULL HORNS! Hulking ochre-chestnut furry beast-spirit (ape/bear-like)
 * with shaggy furred brow ridges, pointed furry side-ears, dark snub nose, intense teal-cyan eyes,
 * thick pointed tan-chestnut beard, crimson harness straps, and colossal red-and-stone carved Enchant Totem.
 */
function paintHeroEarthshaker(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive } = p;
  const magmaGlow = ultActive ? 1 : 0.7 + Math.sin(timeSec * 4.5) * 0.3;

  drawHeroGreaves(ctx, u, ink, '#57534e', '#f59e0b', '#78350f');

  // Broad hulking furry beast torso (ochre-chestnut)
  ctx.fillStyle = '#784824';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.48, -u * 0.2 + bob, u * 0.96, u * 0.68, u * 0.24);
  ctx.fill();
  ctx.stroke();

  // Shaggy ochre furred shoulders
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#a1622a';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink * 0.85;
    ctx.beginPath();
    ctx.ellipse(side * u * 0.44, -u * 0.08 + bob, u * 0.22, u * 0.18, side * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Crimson-and-wood Totem Shoulder Harness & magma core
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = Math.max(2.4, u * 0.13);
  ctx.beginPath();
  ctx.moveTo(-u * 0.36, -u * 0.14 + bob);
  ctx.lineTo(u * 0.34, u * 0.36 + bob);
  ctx.stroke();

  ctx.fillStyle = level >= 2 || ultActive ? '#fde047' : '#d97706';
  ctx.beginPath();
  ctx.arc(0, u * 0.14 + bob, u * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Furry Earthshaker head: shaggy furred brow, pointed furred ears, snub dark nose, chestnut beard (NO HORNS!)
  ctx.save();
  ctx.translate(0, -u * 0.42 + bob);

  // Shaggy furred side tufts / ears
  ctx.fillStyle = '#b47436';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * u * 0.22, -u * 0.14);
    ctx.lineTo(side * u * 0.48, -u * 0.24);
    ctx.lineTo(side * u * 0.34, u * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Broad furry ochre-tan head & heavy brow
  ctx.fillStyle = '#c48f50';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Thick shaggy chestnut chin beard tapering down onto chest
  ctx.fillStyle = '#925a2f';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.moveTo(-u * 0.24, u * 0.06);
  ctx.lineTo(u * 0.26, u * 0.06);
  ctx.lineTo(u * 0.14, u * 0.44);
  ctx.lineTo(-u * 0.1, u * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark snub bear/ape nose
  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.ellipse(u * 0.05, u * 0.03, u * 0.09, u * 0.065, 0, 0, Math.PI * 2);
  ctx.fill();

  // Intense teal-cyan Spirit-of-Earth eyes under heavy furrowed brow
  ctx.fillStyle = ultActive ? '#fef08a' : '#2dd4bf';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.45;
  ctx.beginPath();
  ctx.arc(-u * 0.07, -u * 0.07, u * 0.054, 0, Math.PI * 2);
  ctx.arc(u * 0.15, -u * 0.07, u * 0.054, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Colossal red-and-stone Enchant Totem slamming down on recoil
  ctx.save();
  ctx.translate(u * 0.32, u * 0.12 + bob);
  ctx.rotate(localAim * 0.4 - 0.85 + recoil * 1.5);

  ctx.fillStyle = '#57534e';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.16, -u * 1.08, u * 0.38, u * 1.26, u * 0.08);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(-u * 0.14, -u * 0.92, u * 0.34, u * 0.24);
  ctx.fillRect(-u * 0.14, -u * 0.44, u * 0.34, u * 0.22);

  // Glowing molten fissure core down the totem
  ctx.strokeStyle = `rgba(251, 191, 36, ${magmaGlow})`;
  ctx.lineWidth = Math.max(1.5, u * 0.085);
  ctx.beginPath();
  ctx.moveTo(u * 0.03, -u * 1.0);
  ctx.lineTo(u * 0.03, u * 0.04);
  ctx.stroke();
  ctx.restore();
}

/**
 * 5. JUGGERNAUT (Yurnero)
 * Valve model accuracy: Bare muscular bronze-tanned chest with diagonal leather sash, dark samurai hakama & crimson waist wrap,
 * one crimson-gold samurai shoulder sode, thick spiky orange fur mane around neck/head,
 * elongated tapered shield-shaped ivory-bone Yurnero mask with flaring ear-horns, crimson forehead spiral & cheek streaks,
 * glowing pure-white eyes, and curved Katana.
 */
function paintHeroJuggernaut(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive } = p;
  const sashSway = Math.sin(timeSec * 4.8) * u * 0.06;

  // Flowing crimson ronin waist sash
  ctx.fillStyle = '#991b1b';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.9;
  ctx.beginPath();
  ctx.moveTo(-u * 0.22, u * 0.16 + bob);
  ctx.quadraticCurveTo(-u * 0.8, u * 0.32 + sashSway, -u * 0.7, u * 0.68);
  ctx.lineTo(-u * 0.14, u * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawHeroGreaves(ctx, u, ink, '#1c1917', '#fbbf24', '#991b1b');

  // Bare muscular bronze-tanned Yurnero chest + dark samurai hakama waist
  ctx.fillStyle = '#c27b48';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.35, -u * 0.14 + bob);
  ctx.lineTo(u * 0.35, -u * 0.14 + bob);
  ctx.lineTo(u * 0.28, u * 0.44 + bob);
  ctx.lineTo(-u * 0.28, u * 0.44 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crimson samurai waist belt / hakama fold
  ctx.fillStyle = '#7f1d1d';
  ctx.beginPath();
  ctx.roundRect(-u * 0.29, u * 0.22 + bob, u * 0.58, u * 0.24, u * 0.06);
  ctx.fill();
  ctx.stroke();

  // Diagonal dark leather sword-belt strap across bare chest
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = Math.max(2, u * 0.11);
  ctx.beginPath();
  ctx.moveTo(-u * 0.26, -u * 0.12 + bob);
  ctx.lineTo(u * 0.24, u * 0.24 + bob);
  ctx.stroke();

  // Left crimson-gold samurai sode shoulder plate
  ctx.fillStyle = '#b91c1c';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.roundRect(-u * 0.42, -u * 0.14 + bob, u * 0.3, u * 0.26, u * 0.06);
  ctx.fill();
  ctx.stroke();

  // Fiery orange fur mane + Elongated Tapered Ivory Mask with flaring temple fins
  ctx.save();
  ctx.translate(0, -u * 0.43 + bob);

  // Spiky fiery-orange fur collar behind mask
  ctx.fillStyle = '#ea580c';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.48, u * 0.16);
  ctx.lineTo(-u * 0.54, -u * 0.18);
  ctx.lineTo(-u * 0.32, -u * 0.28);
  ctx.lineTo(-u * 0.16, -u * 0.48);
  ctx.lineTo(0, -u * 0.36);
  ctx.lineTo(u * 0.18, -u * 0.48);
  ctx.lineTo(u * 0.38, -u * 0.22);
  ctx.lineTo(u * 0.46, u * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Elongated tapered shield-shaped ceramic ivory mask + flaring temple ear-fins
  ctx.fillStyle = '#f1ece1';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.22, -u * 0.32);
  ctx.lineTo(u * 0.24, -u * 0.32);
  ctx.lineTo(u * 0.44, -u * 0.14); // right temple fin
  ctx.lineTo(u * 0.25, -u * 0.04);
  ctx.lineTo(u * 0.18, u * 0.34); // tapered chin
  ctx.lineTo(-u * 0.16, u * 0.34);
  ctx.lineTo(-u * 0.23, -u * 0.04);
  ctx.lineTo(-u * 0.42, -u * 0.14); // left temple fin
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crimson tribal forehead spiral & vertical cheek streaks
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = Math.max(1.3, u * 0.068);
  ctx.beginPath();
  ctx.arc(u * 0.01, -u * 0.18, u * 0.09, 0.3, Math.PI * 1.7);
  ctx.moveTo(-u * 0.08, -u * 0.02);
  ctx.lineTo(-u * 0.06, u * 0.28);
  ctx.moveTo(u * 0.12, -u * 0.02);
  ctx.lineTo(u * 0.12, u * 0.28);
  ctx.stroke();

  // Glowing pure-white Yurnero eyes
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.45;
  ctx.beginPath();
  ctx.arc(-u * 0.07, -u * 0.03, u * 0.048, 0, Math.PI * 2);
  ctx.arc(u * 0.12, -u * 0.03, u * 0.048, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Curved Katana / Odachi
  ctx.save();
  ctx.translate(u * 0.28, u * 0.1 + bob);
  ctx.rotate(localAim * 0.5 - 0.45 + recoil * 1.6);

  ctx.strokeStyle = level >= 2 || ultActive ? '#fb7185' : '#e2e8f0';
  ctx.lineWidth = Math.max(2.6, u * 0.135);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(u * 0.64, -u * 0.22, u * 1.22, -u * 0.05);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.1, u * 0.055);
  ctx.beginPath();
  ctx.moveTo(u * 0.08, 0);
  ctx.quadraticCurveTo(u * 0.64, -u * 0.18, u * 1.18, -u * 0.05);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.7;
  ctx.beginPath();
  ctx.roundRect(-u * 0.03, -u * 0.16, u * 0.09, u * 0.32, u * 0.03);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * 6. CRYSTAL MAIDEN (Rylai)
 * Valve model accuracy: V-arched sapphire winter hood with thick jagged white fur mantle flaring out over shoulders,
 * golden-blonde wavy locks framing her face, glowing cyan forehead diamond gem, ice-blue robes, and Snowflake Scepter.
 */
function paintHeroCrystalMaiden(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive } = p;
  const pulse = 0.85 + Math.sin(timeSec * 4) * 0.15;

  drawHeroGreaves(ctx, u, ink, '#1e3a8a', '#f8fafc');

  // Sky-sapphire winter robes with thick white fur hem
  ctx.fillStyle = '#0284c7';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.26, -u * 0.15 + bob);
  ctx.lineTo(u * 0.26, -u * 0.15 + bob);
  ctx.lineTo(u * 0.42, u * 0.62);
  ctx.lineTo(-u * 0.42, u * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = Math.max(2.2, u * 0.115);
  ctx.beginPath();
  ctx.moveTo(-u * 0.38, u * 0.58);
  ctx.lineTo(u * 0.38, u * 0.58);
  ctx.stroke();

  // Flared white Arctic fur shoulder mantle
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = ink * 0.7;
  ctx.beginPath();
  ctx.moveTo(-u * 0.5, -u * 0.24 + bob);
  ctx.lineTo(-u * 0.32, -u * 0.04 + bob);
  ctx.lineTo(u * 0.32, -u * 0.04 + bob);
  ctx.lineTo(u * 0.5, -u * 0.24 + bob);
  ctx.lineTo(u * 0.26, -u * 0.26 + bob);
  ctx.lineTo(-u * 0.26, -u * 0.26 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pointed sapphire hood + wavy blonde locks + cyan forehead diamond
  ctx.save();
  ctx.translate(0, -u * 0.44 + bob);

  // V-arched sapphire hood
  ctx.fillStyle = '#1d4ed8';
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = ink * 0.9;
  ctx.beginPath();
  ctx.moveTo(-u * 0.38, u * 0.2);
  ctx.lineTo(-u * 0.28, -u * 0.22);
  ctx.lineTo(0, -u * 0.42);
  ctx.lineTo(u * 0.28, -u * 0.22);
  ctx.lineTo(u * 0.38, u * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wavy golden-blonde locks framing both sides of her face down onto shoulders
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = ink * 0.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * u * 0.19, u * 0.1, u * 0.085, u * 0.24, side * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Fair face
  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.75;
  ctx.beginPath();
  ctx.arc(u * 0.01, u * 0.03, u * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Signature glowing cyan diamond forehead gem
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = ink * 0.45;
  ctx.beginPath();
  ctx.moveTo(u * 0.02, -u * 0.22);
  ctx.lineTo(u * 0.08, -u * 0.14);
  ctx.lineTo(u * 0.02, -u * 0.06);
  ctx.lineTo(-u * 0.04, -u * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Frost-blue eyes
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.arc(-u * 0.05, u * 0.03, u * 0.044, 0, Math.PI * 2);
  ctx.arc(u * 0.1, u * 0.03, u * 0.044, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Snowflake Crystal Staff
  ctx.save();
  ctx.translate(u * 0.36, u * 0.14 + bob);
  ctx.rotate(localAim * 0.35 + recoil * 0.24);

  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = Math.max(2, u * 0.095);
  ctx.beginPath();
  ctx.moveTo(0, u * 0.5);
  ctx.lineTo(u * 0.2, -u * 0.84);
  ctx.stroke();

  const tipX = u * 0.2;
  const tipY = -u * 0.88;
  ctx.fillStyle = ultActive ? 'rgba(103, 232, 249, 0.55)' : 'rgba(56, 189, 248, 0.42)';
  ctx.beginPath();
  ctx.arc(tipX, tipY, u * (0.28 + level * 0.03) * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = Math.max(1.3, u * 0.068);
  for (let a = 0; a < 3; a++) {
    const ang = (a * Math.PI) / 3 + timeSec * 1.25;
    const r = u * 0.21;
    ctx.beginPath();
    ctx.moveTo(tipX - Math.cos(ang) * r, tipY - Math.sin(ang) * r);
    ctx.lineTo(tipX + Math.cos(ang) * r, tipY + Math.sin(ang) * r);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 7. SNIPER (Kardel Sharpeye)
 * Valve model accuracy: Stout Keen sharpshooter with rosy-pink skin, bulbous nose, pointed pink Keen ears,
 * white beard & brows, leather strapped aviator cap, asymmetrical dual brass GREEN-lensed goggles,
 * yellow-mustard & olive explorer armor + dark red cape, and long brass-scoped Keen rifle.
 */
function paintHeroSniper(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, localAim, ink, bob, ultActive } = p;
  const kickBack = recoil * u * 0.15;

  // Rust-red Keen explorer back-cape
  ctx.fillStyle = '#7f1d1d';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.moveTo(-u * 0.2, -u * 0.06 + bob);
  ctx.quadraticCurveTo(-u * 0.68, u * 0.18, -u * 0.58, u * 0.64);
  ctx.lineTo(-u * 0.14, u * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawHeroGreaves(ctx, u, ink, '#451a03', '#ca8a04');

  // Olive-brown explorer coat + yellow-mustard Keen shoulder guard
  ctx.fillStyle = '#57534e';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.36, -u * 0.06 + bob, u * 0.72, u * 0.52, u * 0.16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ca8a04';
  ctx.beginPath();
  ctx.ellipse(-u * 0.34, 0 + bob, u * 0.15, u * 0.12, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head: Pointed pink Keen ears, rosy skin, bulbous nose, white beard & asymmetrical green goggles
  ctx.save();
  ctx.translate(0, -u * 0.36 + bob);

  ctx.fillStyle = '#f472b6';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.75;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * u * 0.24, -u * 0.02);
    ctx.lineTo(side * u * 0.44, -u * 0.14);
    ctx.lineTo(side * u * 0.27, u * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Rosy-pink Keen face
  ctx.fillStyle = '#f9a8d4';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(0, u * 0.02, u * 0.29, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Strapped brown leather Keen cap
  ctx.fillStyle = '#78350f';
  ctx.beginPath();
  ctx.arc(0, -u * 0.06, u * 0.3, Math.PI * 0.95, Math.PI * 2.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Thick white Keen beard
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = ink * 0.6;
  ctx.beginPath();
  ctx.arc(u * 0.02, u * 0.12, u * 0.21, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Asymmetrical dual brass GREEN sniper goggles (larger left eye lens + multi-ring right sight)
  ctx.fillStyle = '#15803d';
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = Math.max(1.3, u * 0.065);
  ctx.beginPath();
  ctx.arc(-u * 0.07, -u * 0.03, u * 0.095, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#4ade80';
  ctx.strokeStyle = level >= 2 ? '#fde047' : '#a16207';
  ctx.beginPath();
  ctx.arc(u * 0.15, -u * 0.04, u * 0.115, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bulbous pink nose between goggles
  ctx.fillStyle = '#ec4899';
  ctx.beginPath();
  ctx.arc(u * 0.04, u * 0.04, u * 0.065, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Long Brass-Scoped Keen Rifle
  ctx.save();
  ctx.translate(u * 0.08, u * 0.12 + bob);
  ctx.rotate(localAim);
  ctx.translate(-kickBack, 0);

  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.roundRect(-u * 0.24, -u * 0.08, u * 0.72, u * 0.16, u * 0.04);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.roundRect(u * 0.42, -u * 0.045, u * 0.84, u * 0.09, u * 0.03);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = level >= 2 ? '#fde047' : '#d97706';
  ctx.beginPath();
  ctx.roundRect(u * 0.16, -u * 0.15, u * 0.38, u * 0.1, u * 0.03);
  ctx.fill();
  ctx.stroke();

  if (ultActive) {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
    ctx.lineWidth = Math.max(1.2, u * 0.045);
    ctx.beginPath();
    ctx.moveTo(u * 1.26, 0);
    ctx.lineTo(u * 1.88, 0);
    ctx.stroke();
  }

  if (recoil > 0.3) {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(u * 1.32, 0, u * 0.22 * recoil, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * 8. ZEUS (Lord of Olympia — 6.86 Remodel + Classic Portrait)
 * Valve model accuracy: Muscular SHIRTLESS Olympian chest with glowing SKY-BLUE lightning tattoos,
 * blue Greek meander-patterned shoulder mantle, GOLDEN Greek pteruges kilt/waistwrap + bronze-gold bracers,
 * pointed divine ears, wild swept silver-white hair, thick curled white mustache & sideburns, electric cyan eyes.
 */
function paintHeroZeus(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive } = p;
  const crackle = Math.sin(timeSec * 14) * u * 0.06;
  const reach = recoil * u * 0.22;

  // Royal blue Greek mantle cape with gold meander trim
  ctx.fillStyle = '#1e3a8a';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.moveTo(-u * 0.24, -u * 0.16 + bob);
  ctx.quadraticCurveTo(-u * 0.78, u * 0.18, -u * 0.62, u * 0.66);
  ctx.lineTo(-u * 0.14, u * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawHeroGreaves(ctx, u, ink, '#b45309', '#fde047');

  // Shirtless muscular tanned Olympian chest (6.86 remodel!)
  ctx.fillStyle = '#d99b66';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.38, -u * 0.16 + bob);
  ctx.lineTo(u * 0.38, -u * 0.16 + bob);
  ctx.lineTo(u * 0.28, u * 0.28 + bob);
  ctx.lineTo(-u * 0.28, u * 0.28 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing cyan lightning rune tattoos across his bare chest
  ctx.strokeStyle = ultActive ? '#fef08a' : '#38bdf8';
  ctx.lineWidth = Math.max(1.3, u * 0.06);
  ctx.beginPath();
  ctx.moveTo(-u * 0.2, -u * 0.04 + bob);
  ctx.lineTo(-u * 0.06, u * 0.06 + bob);
  ctx.lineTo(-u * 0.14, u * 0.16 + bob);
  ctx.moveTo(u * 0.2, -u * 0.04 + bob);
  ctx.lineTo(u * 0.06, u * 0.06 + bob);
  ctx.lineTo(u * 0.14, u * 0.16 + bob);
  ctx.stroke();

  // Golden Greek pteruges kilt / waist armor
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = ink * 0.8;
  ctx.beginPath();
  ctx.roundRect(-u * 0.32, u * 0.22 + bob, u * 0.64, u * 0.24, u * 0.05);
  ctx.fill();
  ctx.stroke();

  // Blue Greek meander collar wrap over shoulders
  ctx.fillStyle = '#1d4ed8';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = ink * 0.75;
  ctx.beginPath();
  ctx.roundRect(-u * 0.36, -u * 0.2 + bob, u * 0.72, u * 0.12, u * 0.04);
  ctx.fill();
  ctx.stroke();

  // Head: Pointed divine ears, wild swept silver-white hair, thick curled white mustache & sideburns
  ctx.save();
  ctx.translate(0, -u * 0.44 + bob);

  // Pointed divine ear
  ctx.fillStyle = '#d99b66';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.7;
  ctx.beginPath();
  ctx.moveTo(-u * 0.24, -u * 0.02);
  ctx.lineTo(-u * 0.4, -u * 0.18);
  ctx.lineTo(-u * 0.24, u * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wild swept white hair mane
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.44, -u * 0.12);
  ctx.lineTo(-u * 0.24, -u * 0.44);
  ctx.lineTo(0, -u * 0.36);
  ctx.lineTo(u * 0.24, -u * 0.46);
  ctx.lineTo(u * 0.36, -u * 0.12);
  ctx.lineTo(u * 0.24, u * 0.2);
  ctx.lineTo(-u * 0.26, u * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tanned Olympus face
  ctx.fillStyle = '#d99b66';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.arc(u * 0.02, u * 0.02, u * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bushy white brows & curled walrus mustache
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = ink * 0.5;
  ctx.beginPath();
  ctx.ellipse(-u * 0.08, u * 0.13, u * 0.15, u * 0.065, -0.25, 0, Math.PI * 2);
  ctx.ellipse(u * 0.16, u * 0.13, u * 0.15, u * 0.065, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing electric cyan-white eyes
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(-u * 0.05, -u * 0.02, u * 0.055, 0, Math.PI * 2);
  ctx.arc(u * 0.14, -u * 0.02, u * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outstretched muscular arm crackling with Arc Lightning
  ctx.save();
  ctx.translate(u * 0.28, u * 0.02 + bob);
  ctx.rotate(localAim * 0.65);

  ctx.strokeStyle = '#d99b66';
  ctx.lineWidth = Math.max(2.2, u * 0.15);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(u * 0.36 + reach, 0);
  ctx.stroke();

  const orbX = u * 0.58 + reach;
  ctx.strokeStyle = ultActive ? '#fef08a' : '#7dd3fc';
  ctx.lineWidth = Math.max(1.5, u * 0.08);
  ctx.beginPath();
  ctx.moveTo(u * 0.32 + reach, 0);
  ctx.lineTo(u * 0.44 + reach, crackle);
  ctx.lineTo(orbX, 0);
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(orbX, 0, u * (0.17 + (level - 1) * 0.025 + recoil * 0.07 + (ultActive ? 0.05 : 0)), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * 9. PHANTOM ASSASSIN (Mortred)
 * Valve model accuracy: Sleek nocturnal dark-teal armor, high curved barbed collar behind shoulders,
 * pale icy-teal face framed by OPEN-JAW silver-steel assassin helm (nose & mouth visible between cheek plates),
 * glowing chartreuse-green eyes, high dark ponytail, and twin-pronged Executioner's Edge curved glaive.
 */
function paintHeroPhantomAssassin(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive } = p;
  const cloakWave = Math.sin(timeSec * 5.2) * u * 0.055;

  if (level >= 2 || ultActive) {
    ctx.fillStyle = 'rgba(45, 212, 191, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-u * 0.22, -u * 0.06 + bob, u * 0.42, u * 0.58, -0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark nocturnal tattered Veil cape
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.moveTo(-u * 0.2, -u * 0.16 + bob);
  ctx.quadraticCurveTo(-u * 0.84, u * 0.12 + cloakWave, -u * 0.7, u * 0.68);
  ctx.lineTo(-u * 0.38, u * 0.52);
  ctx.lineTo(-u * 0.14, u * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawHeroGreaves(ctx, u, ink, '#115e59', '#5eead4');

  // Sleek dark-teal Assassin bodysuit
  ctx.fillStyle = '#0f766e';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.3, -u * 0.14 + bob);
  ctx.lineTo(u * 0.3, -u * 0.14 + bob);
  ctx.lineTo(u * 0.24, u * 0.46 + bob);
  ctx.lineTo(-u * 0.24, u * 0.46 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // High swept barbed dark-teal & silver shoulder collar wings
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = ink * 0.85;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * u * 0.18, -u * 0.08 + bob);
    ctx.lineTo(side * u * 0.58, -u * 0.36 + bob);
    ctx.lineTo(side * u * 0.44, u * 0.06 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Head: Dark high ponytail, pale icy-teal skin, OPEN-JAW silver-steel Assassin helm
  ctx.save();
  ctx.translate(0, -u * 0.44 + bob);

  // Flowing dark high ponytail behind helm
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = ink * 0.7;
  ctx.beginPath();
  ctx.moveTo(-u * 0.16, -u * 0.3);
  ctx.quadraticCurveTo(-u * 0.66, -u * 0.34 + cloakWave, -u * 0.54, u * 0.18);
  ctx.quadraticCurveTo(-u * 0.32, -u * 0.06, -u * 0.14, -u * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pale icy-teal Mortred face
  ctx.fillStyle = '#99f6e4';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Silver-steel Assassin helm dome with nose-bridge apex
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.arc(0, -u * 0.05, u * 0.29, Math.PI * 0.96, Math.PI * 2.04);
  ctx.lineTo(u * 0.04, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Open-jaw silver cheek-guards framing her visible pale chin/lips
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(-u * 0.27, -u * 0.02);
  ctx.lineTo(-u * 0.2, u * 0.26);
  ctx.lineTo(-u * 0.08, u * 0.26);
  ctx.lineTo(-u * 0.15, u * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(u * 0.27, -u * 0.02);
  ctx.lineTo(u * 0.2, u * 0.26);
  ctx.lineTo(u * 0.08, u * 0.26);
  ctx.lineTo(u * 0.15, u * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing chartreuse-green Mortred eyes
  ctx.fillStyle = '#bef264';
  ctx.beginPath();
  ctx.arc(-u * 0.07, 0, u * 0.046, 0, Math.PI * 2);
  ctx.arc(u * 0.11, 0, u * 0.046, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Executioner's Edge curved twin-pronged glaive
  ctx.save();
  ctx.translate(u * 0.26, u * 0.08 + bob);
  ctx.rotate(localAim * 0.5 - 0.32 + recoil * 1.5);

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = Math.max(1.8, u * 0.085);
  ctx.beginPath();
  ctx.moveTo(-u * 0.14, u * 0.06);
  ctx.lineTo(u * 0.34, -u * 0.04);
  ctx.stroke();

  ctx.fillStyle = level >= 2 || ultActive ? '#5eead4' : '#e2e8f0';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.8;
  ctx.beginPath();
  ctx.moveTo(u * 0.26, -u * 0.04);
  ctx.quadraticCurveTo(u * 0.72, -u * 0.34, u * 1.18, -u * 0.16);
  ctx.quadraticCurveTo(u * 0.9, u * 0.1, u * 0.36, u * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = level >= 3 || ultActive ? '#fb7185' : '#2dd4bf';
  ctx.lineWidth = Math.max(1.3, u * 0.06);
  ctx.beginPath();
  ctx.moveTo(u * 0.42, -u * 0.12);
  ctx.quadraticCurveTo(u * 0.78, -u * 0.26, u * 1.14, -u * 0.14);
  ctx.stroke();
  ctx.restore();
}

/**
 * 10. INVOKER (Carl — Arsenal Magus)
 * Valve model accuracy: Sleek straight ash-blonde/platinum hair swept back from high aristocratic forehead,
 * pointed high-elf ears, deep shadowed eye sockets with glowing pure-white arcane eyes,
 * dramatic upturned IVORY-WHITE & GOLD-trimmed collar over a deep MAGENTA-PLUM inner cape,
 * crimson/maroon Magus robes, and 3 orbiting Quas/Wex/Exort spheres.
 */
function paintHeroInvoker(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive } = p;
  const reach = recoil * u * 0.22;

  // Deep magenta-plum Archmage cape
  ctx.fillStyle = '#701a75';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.moveTo(-u * 0.24, -u * 0.16 + bob);
  ctx.quadraticCurveTo(-u * 0.84, u * 0.16, -u * 0.68, u * 0.68);
  ctx.lineTo(-u * 0.12, u * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawHeroGreaves(ctx, u, ink, '#581c87', '#fbbf24');

  // Maroon & gold Magus robes
  ctx.fillStyle = '#7f1d1d';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.9;
  ctx.beginPath();
  ctx.moveTo(-u * 0.32, -u * 0.14 + bob);
  ctx.lineTo(u * 0.32, -u * 0.14 + bob);
  ctx.lineTo(u * 0.38, u * 0.56);
  ctx.lineTo(-u * 0.38, u * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Signature tall upturned IVORY-WHITE & GOLD-trimmed collar over plum cape backing
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = ink * 0.9;
  ctx.beginPath();
  ctx.moveTo(-u * 0.46, -u * 0.5 + bob);
  ctx.lineTo(-u * 0.22, -u * 0.04 + bob);
  ctx.lineTo(u * 0.22, -u * 0.04 + bob);
  ctx.lineTo(u * 0.46, -u * 0.48 + bob);
  ctx.lineTo(0, -u * 0.24 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head: Pointed high-elf ears, straight swept-back ash-blonde/platinum hair, shadowed pure-white eyes
  ctx.save();
  ctx.translate(0, -u * 0.44 + bob);

  ctx.fillStyle = '#fdba74';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.75;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * u * 0.2, -u * 0.01);
    ctx.lineTo(side * u * 0.36, -u * 0.11);
    ctx.lineTo(side * u * 0.22, u * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Sleek straight ash-blonde hair swept back smoothly (not spiky)
  ctx.fillStyle = '#f3e8c8';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.moveTo(-u * 0.32, u * 0.1);
  ctx.quadraticCurveTo(-u * 0.34, -u * 0.44, 0, -u * 0.42);
  ctx.quadraticCurveTo(u * 0.34, -u * 0.42, u * 0.32, u * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Aristocratic high-elf face
  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.arc(0, u * 0.04, u * 0.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Deep shadowed eye sockets + glowing pure-white arcane eyes
  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.ellipse(-u * 0.06, u * 0.02, u * 0.075, u * 0.042, 0.15, 0, Math.PI * 2);
  ctx.ellipse(u * 0.11, u * 0.02, u * 0.075, u * 0.042, -0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-u * 0.06, u * 0.02, u * 0.04, 0, Math.PI * 2);
  ctx.arc(u * 0.11, u * 0.02, u * 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Casting hand
  ctx.save();
  ctx.translate(u * 0.24, u * 0.04 + bob);
  ctx.rotate(localAim * 0.6);
  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.7;
  ctx.beginPath();
  ctx.arc(u * 0.28 + reach, 0, u * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Iconic orbiting Quas (cyan), Wex (violet), Exort (orange) spheres
  const orbColors = ['#38bdf8', '#c084fc', '#fb923c'];
  const orbGlows = [
    'rgba(56, 189, 248, 0.36)',
    'rgba(192, 132, 252, 0.36)',
    'rgba(251, 146, 60, 0.36)',
  ];
  const orbR = u * (0.145 + (level - 1) * 0.02 + (ultActive ? 0.04 : 0));
  for (let idx = 0; idx < 3; idx++) {
    const ang = timeSec * (ultActive ? 4.2 : 2.5) + (idx * Math.PI * 2) / 3;
    const ox = Math.cos(ang) * u * 0.86;
    const oy = -u * 0.28 + Math.sin(ang) * u * 0.36 + bob;

    ctx.fillStyle = orbGlows[idx];
    ctx.beginPath();
    ctx.arc(ox, oy, orbR * 1.45, 0, Math.PI * 2);
    ctx.fill();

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

/**
 * Parameterized Valve-inspired stylized Dota 2 hero renderer for all 117 roster heroes.
 * Strictly uses fakeCtx-safe Canvas2D primitives so headless unit tests and canvas rendering match.
 */
function paintParameterizedDotaHero(
  ctx: CanvasRenderingContext2D,
  p: PaintContext,
  heroId: ExtraHeroId,
  spec: HeroVisualSpec,
) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive, isParagon } = p;
  const traits = getHeroPortraitTraits(heroId, spec, 'universal');
  const flutter = Math.sin(timeSec * 4.4) * u * 0.05;
  const reach = recoil * u * 0.22;
  const primary = ultActive ? spec.glowColor : spec.primary;
  const secondary = isParagon ? '#fde047' : spec.secondary;

  // Special full-entity wisp hero (Io)
  if (traits.facial === 'wisp_star') {
    const pulse = 1 + Math.sin(timeSec * 6) * 0.08;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.beginPath();
    ctx.arc(0, -u * 0.1 + bob, u * 0.56 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = spec.glowColor;
    ctx.lineWidth = ink;
    ctx.beginPath();
    ctx.arc(0, -u * 0.1 + bob, u * 0.32 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-u * 0.06, -u * 0.16 + bob, u * 0.14, 0, Math.PI * 2);
    ctx.fill();
    for (let k = 0; k < 3; k++) {
      const a = timeSec * 3.2 + (k * Math.PI * 2) / 3;
      const sx = Math.cos(a) * u * 0.68;
      const sy = -u * 0.1 + bob + Math.sin(a) * u * 0.42;
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.arc(sx, sy, u * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // 1. Wings or Cloak behind torso
  if (spec.hasWings) {
    ctx.fillStyle = spec.cloak ?? primary;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink * 0.9;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * u * 0.14, -u * 0.1 + bob);
      ctx.quadraticCurveTo(
        side * u * 0.96,
        -u * 0.62 + flutter,
        side * u * 0.78,
        u * 0.16 + flutter * 0.6,
      );
      ctx.quadraticCurveTo(side * u * 0.5, u * 0.22, side * u * 0.18, u * 0.14 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (spec.cloak) {
    ctx.fillStyle = spec.cloak;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink * 0.9;
    ctx.beginPath();
    ctx.moveTo(-u * 0.24, -u * 0.2 + bob);
    ctx.quadraticCurveTo(-u * 0.76, u * 0.18 + flutter, -u * 0.62, u * 0.7 + flutter * 0.5);
    ctx.lineTo(-u * 0.16, u * 0.64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 2. Lower stance (hovering spirit tail vs greaves/legs)
  if (spec.body === 'spirit') {
    ctx.fillStyle = primary;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink * 0.9;
    ctx.beginPath();
    ctx.moveTo(-u * 0.3, u * 0.28 + bob);
    ctx.quadraticCurveTo(0, u * 0.85, u * 0.3, u * 0.28 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (traits.facial === 'cosmic_nebula') {
      // Enigma orbiting void ring
      ctx.strokeStyle = spec.glowColor;
      ctx.lineWidth = Math.max(1.3, u * 0.055);
      ctx.beginPath();
      ctx.ellipse(0, u * 0.08 + bob, u * 0.68, u * 0.22, -0.22, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (spec.body === 'mage') {
    ctx.fillStyle = primary;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink * 0.92;
    ctx.beginPath();
    ctx.moveTo(-u * 0.28, -u * 0.12 + bob);
    ctx.lineTo(u * 0.28, -u * 0.12 + bob);
    ctx.lineTo(u * 0.42, u * 0.72);
    ctx.lineTo(-u * 0.42, u * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    drawHeroGreaves(
      ctx,
      u,
      ink,
      '#1e293b',
      level >= 2 ? secondary : '#090d14',
      secondary,
    );
  }

  // 3. Torso silhouette by archetype
  const chestW = spec.body === 'knight' || spec.body === 'beast' || spec.body === 'mech' ? 0.4 : 0.32;
  ctx.fillStyle = traits.facial === 'demon_shadow' ? '#0f172a' : primary;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * chestW, -u * 0.18 + bob);
  ctx.lineTo(u * chestW, -u * 0.18 + bob);
  ctx.lineTo(u * (chestW * 0.76), u * 0.42 + bob);
  ctx.lineTo(-u * (chestW * 0.76), u * 0.42 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Armor / Chest Core emblem (or Pudge strap / Shadow Fiend ribs / Ringmaster bowtie)
  if (traits.facial === 'stitched_butcher') {
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = Math.max(1.8, u * 0.11);
    ctx.beginPath();
    ctx.moveTo(-u * 0.26, -u * 0.12 + bob);
    ctx.lineTo(u * 0.24, u * 0.36 + bob);
    ctx.stroke();
  } else if (traits.facial === 'demon_shadow') {
    ctx.strokeStyle = spec.glowColor;
    ctx.lineWidth = Math.max(1.3, u * 0.06);
    for (const ry of [0.02, 0.14, 0.26]) {
      ctx.beginPath();
      ctx.moveTo(-u * 0.2, u * ry + bob);
      ctx.quadraticCurveTo(0, u * (ry + 0.08) + bob, u * 0.2, u * ry + bob);
      ctx.stroke();
    }
  } else if (traits.facial === 'puppet_jaw') {
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = Math.max(1, u * 0.04);
    ctx.beginPath();
    ctx.moveTo(0, -u * 0.08 + bob);
    ctx.lineTo(-u * 0.16, -u * 0.15 + bob);
    ctx.lineTo(-u * 0.16, -u * 0.01 + bob);
    ctx.closePath();
    ctx.moveTo(0, -u * 0.08 + bob);
    ctx.lineTo(u * 0.16, -u * 0.15 + bob);
    ctx.lineTo(u * 0.16, -u * 0.01 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = secondary;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = Math.max(1, u * 0.04);
    ctx.beginPath();
    ctx.arc(0, u * 0.1 + bob, u * (level >= 2 ? 0.14 : 0.11), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Fur collar or neck scarf
  if (traits.furCollar || traits.scarfColor) {
    ctx.fillStyle = traits.furCollar ?? traits.scarfColor ?? secondary;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink * 0.75;
    ctx.beginPath();
    ctx.roundRect(-u * 0.34, -u * 0.24 + bob, u * 0.68, u * 0.14, u * 0.06);
    ctx.fill();
    ctx.stroke();
  }

  // Pauldrons (amplified at Lv2/Lv3)
  if (spec.body !== 'spirit' || level >= 2) {
    const pRadius = u * (spec.body === 'knight' || spec.body === 'beast' ? 0.2 : 0.15);
    for (const side of [-1, 1]) {
      ctx.fillStyle = secondary;
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = ink * 0.85;
      ctx.beginPath();
      ctx.ellipse(side * u * (chestW + 0.02), -u * 0.08 + bob, pRadius, pRadius * 0.72, side * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Optional offhand shield on left side
  if (spec.hasShield) {
    ctx.fillStyle = secondary;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink * 0.9;
    ctx.beginPath();
    ctx.ellipse(-u * 0.42, u * 0.12 + bob, u * 0.16, u * 0.28, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = spec.glowColor;
    ctx.beginPath();
    ctx.arc(-u * 0.42, u * 0.12 + bob, u * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Head & Headgear (supports dual_heads & twin_dragon!)
  ctx.save();
  ctx.translate(0, -u * 0.42 + bob);

  if (traits.facial === 'dual_heads' || traits.facial === 'twin_dragon') {
    const isDragon = traits.facial === 'twin_dragon';
    const isTwinDragon = !isDragon || spec.secondary !== '#bae6fd';
    const heads = isDragon && !isTwinDragon
      ? [{ ox: 0, skin: spec.skin, eye: spec.glowColor }]
      : isDragon
        ? [
            { ox: -u * 0.17, skin: '#38bdf8', eye: '#e0f2fe' },
            { ox: u * 0.17, skin: '#ea580c', eye: '#fde047' },
          ]
        : [
            { ox: -u * 0.16, skin: spec.skin, eye: '#fef08a' },
            { ox: u * 0.16, skin: spec.skin, eye: '#fde047' },
          ];
    for (const hObj of heads) {
      ctx.fillStyle = hObj.skin;
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = ink * 0.9;
      ctx.beginPath();
      ctx.arc(hObj.ox, 0, u * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hObj.eye;
      ctx.beginPath();
      ctx.arc(hObj.ox - u * 0.05, 0, u * 0.04, 0, Math.PI * 2);
      ctx.arc(hObj.ox + u * 0.07, 0, u * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else {
    // Hair back-silhouette behind head
    if ((traits.hairStyle === 'long' || traits.hairStyle === 'wild') && traits.hairColor) {
      ctx.fillStyle = traits.hairColor;
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = ink * 0.75;
      ctx.beginPath();
      ctx.ellipse(0, u * 0.02, u * 0.3, u * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (traits.hairStyle === 'ponytail' && traits.hairColor) {
      ctx.fillStyle = traits.hairColor;
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = ink * 0.7;
      ctx.beginPath();
      ctx.moveTo(-u * 0.12, -u * 0.18);
      ctx.quadraticCurveTo(-u * 0.52, -u * 0.22, -u * 0.42, u * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if ((traits.hairStyle === 'mohawk' || traits.hairStyle === 'flame_crest') && traits.hairColor) {
      ctx.fillStyle = traits.hairColor;
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = ink * 0.75;
      ctx.beginPath();
      ctx.moveTo(-u * 0.08, -u * 0.18);
      ctx.lineTo(0, -u * 0.48);
      ctx.lineTo(u * 0.12, -u * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (traits.hairStyle === 'medusa_snakes') {
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = Math.max(1.4, u * 0.07);
      for (const ang of [-2.4, -1.8, -1.2, -0.6]) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * u * 0.2, Math.sin(ang) * u * 0.2);
        ctx.lineTo(Math.cos(ang) * u * 0.42, Math.sin(ang) * u * 0.42);
        ctx.stroke();
      }
    }

    // Base skull / face
    ctx.fillStyle =
      traits.facial === 'skull' || spec.head === 'skull'
        ? '#e2e8f0'
        : traits.facial === 'demon_shadow'
          ? '#0f172a'
          : spec.skin;
    ctx.strokeStyle = traits.facial === 'cosmic_nebula' ? spec.glowColor : '#090d14';
    ctx.lineWidth = ink;
    ctx.beginPath();
    if (traits.facial === 'frog_bard') {
      ctx.ellipse(0, 0, u * 0.29, u * 0.22, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(0, 0, u * 0.25, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    // Beard / Mustache
    if (traits.beard === 'full' && traits.beardColor) {
      ctx.fillStyle = traits.beardColor;
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = ink * 0.65;
      ctx.beginPath();
      ctx.moveTo(-u * 0.18, u * 0.06);
      ctx.quadraticCurveTo(0, u * 0.42, u * 0.18, u * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (traits.beard === 'mustache' && traits.beardColor) {
      ctx.fillStyle = traits.beardColor;
      ctx.beginPath();
      ctx.ellipse(-u * 0.06, u * 0.1, u * 0.1, u * 0.04, -0.2, 0, Math.PI * 2);
      ctx.ellipse(u * 0.1, u * 0.1, u * 0.1, u * 0.04, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eyes (omitted for Faceless Void / Bane!)
    if (traits.facial !== 'void_faceless') {
      const eyeY = traits.facial === 'frog_bard' ? -u * 0.16 : u * 0.02;
      ctx.fillStyle = traits.facial === 'frog_bard' ? '#fde047' : spec.glowColor;
      for (const ex of [-0.08, 0.1]) {
        ctx.beginPath();
        ctx.ellipse(u * ex, eyeY, u * 0.055, u * 0.036, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Avian Beak (Kez / Phoenix) or Ninja Mask (AM / TA / BH) or Puppet Grin
    if (traits.facial === 'avian_beak') {
      ctx.fillStyle = traits.hairColor === '#fde047' ? '#fef08a' : '#f59e0b';
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = ink * 0.7;
      ctx.beginPath();
      ctx.moveTo(u * 0.1, u * 0.02);
      ctx.lineTo(u * 0.34, u * 0.08);
      ctx.lineTo(u * 0.08, u * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (traits.facial === 'masked_ninja') {
      ctx.fillStyle = traits.scarfColor ?? primary;
      ctx.beginPath();
      ctx.arc(0, u * 0.03, u * 0.23, 0.15, Math.PI - 0.15);
      ctx.closePath();
      ctx.fill();
    } else if (traits.facial === 'orc_tusks') {
      ctx.fillStyle = '#fef9c3';
      for (const tx of [-0.06, 0.12]) {
        ctx.beginPath();
        ctx.moveTo(u * (tx - 0.03), u * 0.18);
        ctx.lineTo(u * tx, u * 0.08);
        ctx.lineTo(u * (tx + 0.03), u * 0.18);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Hat / Headgear overlays
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink * 0.85;
    if (traits.hatStyle === 'top_hat') {
      ctx.fillStyle = '#1e1b2e';
      ctx.beginPath();
      ctx.ellipse(0, -u * 0.18, u * 0.4, u * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-u * 0.22, -u * 0.56, u * 0.44, u * 0.38, u * 0.04);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-u * 0.21, -u * 0.26, u * 0.42, u * 0.08);
    } else if (traits.hatStyle === 'conical') {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-u * 0.46, -u * 0.12);
      ctx.lineTo(0, -u * 0.46);
      ctx.lineTo(u * 0.46, -u * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      switch (spec.head) {
        case 'horns':
          ctx.fillStyle = secondary;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(side * u * 0.16, -u * 0.12);
            ctx.quadraticCurveTo(side * u * 0.48, -u * 0.42, side * u * 0.36, -u * 0.56);
            ctx.quadraticCurveTo(side * u * 0.28, -u * 0.3, side * u * 0.08, -u * 0.18);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
          break;
        case 'antlers':
          ctx.strokeStyle = spec.weaponColor;
          ctx.lineWidth = Math.max(1.4, u * 0.07);
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(side * u * 0.14, -u * 0.16);
            ctx.lineTo(side * u * 0.38, -u * 0.52);
            ctx.moveTo(side * u * 0.26, -u * 0.34);
            ctx.lineTo(side * u * 0.48, -u * 0.36);
            ctx.stroke();
          }
          break;
        case 'hood':
          ctx.fillStyle = primary;
          ctx.beginPath();
          ctx.arc(0, -u * 0.04, u * 0.29, Math.PI * 0.88, Math.PI * 2.12);
          ctx.lineTo(0, -u * 0.42);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        case 'crown':
          ctx.fillStyle = secondary;
          ctx.beginPath();
          ctx.moveTo(-u * 0.22, -u * 0.16);
          ctx.lineTo(-u * 0.26, -u * 0.42);
          ctx.lineTo(-u * 0.08, -u * 0.28);
          ctx.lineTo(0, -u * 0.48);
          ctx.lineTo(u * 0.08, -u * 0.28);
          ctx.lineTo(u * 0.26, -u * 0.42);
          ctx.lineTo(u * 0.22, -u * 0.16);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        case 'helm':
          ctx.fillStyle = secondary;
          ctx.beginPath();
          ctx.arc(0, -u * 0.05, u * 0.28, Math.PI, Math.PI * 2);
          ctx.lineTo(u * 0.28, u * 0.08);
          ctx.lineTo(-u * 0.28, u * 0.08);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        case 'hat':
          ctx.fillStyle = primary;
          ctx.beginPath();
          ctx.ellipse(0, -u * 0.18, u * 0.42, u * 0.09, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.roundRect(-u * 0.2, -u * 0.44, u * 0.4, u * 0.26, u * 0.05);
          ctx.fill();
          ctx.stroke();
          break;
        case 'goggles':
          ctx.fillStyle = '#38bdf8';
          for (const gx of [-0.09, 0.11]) {
            ctx.beginPath();
            ctx.arc(u * gx, 0, u * 0.08, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          break;
        case 'halo':
          ctx.strokeStyle = spec.glowColor;
          ctx.lineWidth = Math.max(1.4, u * 0.065);
          ctx.beginPath();
          ctx.ellipse(0, -u * 0.36, u * 0.26, u * 0.08, 0, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'crest':
          ctx.fillStyle = secondary;
          ctx.beginPath();
          ctx.moveTo(-u * 0.06, -u * 0.2);
          ctx.lineTo(0, -u * 0.52);
          ctx.lineTo(u * 0.16, -u * 0.18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        case 'bandana':
          ctx.fillStyle = secondary;
          ctx.beginPath();
          ctx.roundRect(-u * 0.26, -u * 0.24, u * 0.52, u * 0.12, u * 0.04);
          ctx.fill();
          ctx.stroke();
          break;
        default:
          break;
      }
    }
    ctx.restore();
  }

  // 5. Right Aiming Arm & Iconic Weapon
  ctx.save();
  ctx.translate(u * 0.28 + reach, u * 0.04 + bob);
  ctx.rotate(localAim + recoil * 0.28);
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.9;

  switch (spec.weapon) {
    case 'axe':
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(-u * 0.04, -u * 0.52, u * 0.09, u * 0.82, u * 0.03);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = spec.weaponColor;
      ctx.beginPath();
      ctx.moveTo(u * 0.04, -u * 0.48);
      ctx.quadraticCurveTo(u * 0.48, -u * 0.56, u * 0.44, -u * 0.12);
      ctx.lineTo(u * 0.04, -u * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'greatsword':
    case 'sword':
      ctx.fillStyle = spec.weaponColor;
      ctx.beginPath();
      ctx.moveTo(0, -u * (spec.weapon === 'greatsword' ? 0.85 : 0.65));
      ctx.lineTo(u * (spec.weapon === 'greatsword' ? 0.14 : 0.1), u * 0.08);
      ctx.lineTo(-u * (spec.weapon === 'greatsword' ? 0.08 : 0.05), u * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'dual_blades':
      ctx.fillStyle = spec.weaponColor;
      for (const rot of [-0.35, 0.35]) {
        ctx.save();
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.moveTo(0, -u * 0.62);
        ctx.lineTo(u * 0.09, u * 0.08);
        ctx.lineTo(-u * 0.06, u * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    case 'staff':
    case 'scythe':
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(u * 0.08, -u * 0.64, u * 0.08, u * 1.15, u * 0.03);
      ctx.fill();
      ctx.stroke();
      if (spec.weapon === 'scythe') {
        ctx.fillStyle = spec.weaponColor;
        ctx.beginPath();
        ctx.moveTo(u * 0.12, -u * 0.64);
        ctx.quadraticCurveTo(u * 0.64, -u * 0.62, u * 0.52, -u * 0.24);
        ctx.quadraticCurveTo(u * 0.42, -u * 0.45, u * 0.12, -u * 0.46);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = spec.glowColor;
        ctx.beginPath();
        ctx.arc(u * 0.12, -u * 0.68, u * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'bow':
      ctx.strokeStyle = spec.weaponColor;
      ctx.lineWidth = Math.max(1.8, u * 0.09);
      ctx.beginPath();
      ctx.arc(u * 0.06, -u * 0.04, u * 0.44, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(1, u * 0.035);
      ctx.beginPath();
      ctx.moveTo(u * 0.13, -u * 0.47);
      ctx.lineTo(u * 0.13, u * 0.39);
      ctx.stroke();
      break;
    case 'rifle':
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-u * 0.08, -u * 0.06, u * 0.72, u * 0.14, u * 0.04);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = spec.glowColor;
      ctx.beginPath();
      ctx.arc(u * 0.64, 0, u * 0.065, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'hammer':
    case 'anchor':
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(-u * 0.04, -u * 0.52, u * 0.09, u * 0.82, u * 0.03);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = spec.weaponColor;
      ctx.beginPath();
      ctx.roundRect(-u * 0.22, -u * 0.68, u * 0.46, u * 0.24, u * 0.06);
      ctx.fill();
      ctx.stroke();
      break;
    case 'spear':
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(0, -u * 0.56, u * 0.075, u * 1.12, u * 0.03);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = spec.weaponColor;
      ctx.beginPath();
      ctx.moveTo(u * 0.038, -u * 0.82);
      ctx.lineTo(u * 0.14, -u * 0.54);
      ctx.lineTo(-u * 0.06, -u * 0.54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'hook':
      ctx.strokeStyle = spec.weaponColor;
      ctx.lineWidth = Math.max(1.8, u * 0.09);
      ctx.beginPath();
      ctx.arc(u * 0.22, -u * 0.18, u * 0.24, Math.PI * 0.6, Math.PI * 2.15);
      ctx.stroke();
      break;
    case 'flail':
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = Math.max(1.4, u * 0.055);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(u * 0.34, -u * 0.34);
      ctx.stroke();
      ctx.fillStyle = spec.glowColor;
      ctx.beginPath();
      ctx.arc(u * 0.36, -u * 0.36, u * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'lute':
      ctx.fillStyle = spec.weaponColor;
      ctx.beginPath();
      ctx.ellipse(u * 0.16, 0, u * 0.22, u * 0.16, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(u * 0.26, -u * 0.34, u * 0.08, u * 0.34, u * 0.02);
      ctx.fill();
      ctx.stroke();
      break;
    case 'claws':
      ctx.fillStyle = spec.weaponColor;
      for (const cy of [-0.1, 0, 0.1]) {
        ctx.beginPath();
        ctx.moveTo(u * 0.08, u * cy);
        ctx.lineTo(u * 0.42, u * (cy - 0.04));
        ctx.lineTo(u * 0.12, u * (cy + 0.06));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'orb':
    default:
      ctx.fillStyle = spec.glowColor;
      ctx.beginPath();
      ctx.arc(u * 0.26, -u * 0.08, u * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
  }

  ctx.restore();
}
