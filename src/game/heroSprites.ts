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
  attackSeq?: number; // increments each strike to alternate forehand/backhand
  ultCastTimer?: number; // 0..0.72s post-cast signature pose burst
  activeTarget?: boolean; // true when locked onto an enemy creep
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
  attackSeq: number;
  ultCast: number; // 0..1 normalized ult cast window
  activeTarget: boolean;
  swingDir: 1 | -1;
  atkPhase: number; // 0..1..0 smooth swing envelope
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
    attackSeq = 0,
    ultCastTimer = 0,
    activeTarget = false,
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
  const bob = Math.sin(timeSec * 3.8) * u * 0.028;
  const clampedRecoil = Math.max(0, Math.min(1, recoil));
  const atkPhase = Math.sin(clampedRecoil * Math.PI * 0.9);
  const ultCast = Math.max(0, Math.min(1, ultCastTimer / 0.72));
  const swingDir: 1 | -1 = attackSeq % 2 === 0 ? 1 : -1;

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
  if (ultActive || ultCast > 0) {
    const uPulse = 0.92 + Math.sin(timeSec * 12) * 0.08 + ultCast * 0.16;
    ctx.fillStyle =
      heroId === 'storm_knight'
        ? 'rgba(220, 38, 38, 0.34)'
        : ultCast > 0
          ? 'rgba(56, 189, 248, 0.26)'
          : 'rgba(251, 191, 36, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, u * 0.05 + bob, u * 0.78 * uPulse, u * 0.84 * uPulse, 0, 0, Math.PI * 2);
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
  ctx.ellipse(0, u * 0.76, u * 0.64, u * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Keep hero upright and mirror horizontally when aiming left
  if (facingLeft) {
    ctx.scale(-1, 1);
  }

  const p: PaintContext = {
    u,
    recoil: clampedRecoil,
    level,
    timeSec,
    localAim,
    ink: Math.max(1.15, u * 0.066),
    bob,
    ultActive,
    isParagon,
    attackSeq,
    ultCast,
    activeTarget,
    swingDir,
    atkPhase,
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
    const crownY = -u * 0.98 + bob;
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

interface StanceLegOpts {
  stance?: 'wide' | 'crouch' | 'hover' | 'standard';
  bootColor?: string;
}

/**
 * Articulated Dota 2 stance legs with dynamic combat stride, knee armor, & boot grounding.
 */
function drawHeroStanceLegs(
  ctx: CanvasRenderingContext2D,
  p: PaintContext,
  fill: string,
  trim?: string,
  kneeAccent?: string,
  opts?: StanceLegOpts,
) {
  const { u, ink, atkPhase, timeSec, bob } = p;
  const stance = opts?.stance ?? 'standard';
  const bootColor = opts?.bootColor ?? '#0f172a';
  const baseSpread = stance === 'crouch' ? 0.29 : stance === 'wide' ? 0.25 : 0.19;
  const lungeStep = atkPhase * u * (stance === 'crouch' ? 0.12 : 0.08);
  const idleSway = Math.sin(timeSec * 3.8) * u * 0.025;
  const hipY = u * (stance === 'crouch' ? 0.42 : 0.36) + bob * 0.5;
  const footY = stance === 'hover' ? u * 0.64 + bob * 0.8 : u * 0.74;

  const legs = [
    {
      hipX: -u * (baseSpread * 0.68),
      footX: -u * (baseSpread + 0.06) - lungeStep * 0.45 - idleSway * 0.4,
      kneeBend: -u * 0.04,
      ang: -0.22 - atkPhase * 0.14,
    },
    {
      hipX: u * (baseSpread * 0.68),
      footX: u * (baseSpread + 0.04) + lungeStep + idleSway * 0.4,
      kneeBend: u * 0.08,
      ang: 0.16 + atkPhase * 0.22,
    },
  ];

  ctx.lineWidth = ink * 0.85;
  for (const leg of legs) {
    const kneeX = (leg.hipX + leg.footX) * 0.5 + leg.kneeBend;
    const kneeY = (hipY + footY) * 0.5;

    // Upper thigh & greave
    ctx.strokeStyle = trim ?? '#090d14';
    ctx.fillStyle = fill;
    ctx.save();
    ctx.translate(leg.hipX, hipY);
    ctx.rotate(leg.ang * 0.5);
    ctx.beginPath();
    ctx.roundRect(-u * 0.105, -u * 0.03, u * 0.21, (footY - hipY) * 0.56, u * 0.06);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Lower shin greave
    ctx.save();
    ctx.translate(kneeX, kneeY);
    ctx.rotate(leg.ang * 0.25);
    ctx.beginPath();
    ctx.roundRect(-u * 0.095, -u * 0.02, u * 0.19, (footY - kneeY) + u * 0.04, u * 0.05);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Articulated kneecap armor
    if (kneeAccent) {
      ctx.fillStyle = kneeAccent;
      ctx.strokeStyle = '#090d14';
      ctx.beginPath();
      ctx.ellipse(kneeX, kneeY, u * 0.125, u * 0.072, leg.ang * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Grounded boot / sabaton
    ctx.fillStyle = bootColor;
    ctx.strokeStyle = trim ?? '#090d14';
    ctx.beginPath();
    ctx.ellipse(leg.footX + u * 0.04, footY, u * 0.135, u * 0.068, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/**
 * 1. SVEN (Rogue Knight)
 * Full-body Dota 2 silhouette: Cobalt-blue under-armor & neck collar, tattered dark-red/slate war-cape,
 * carved ivory-bone Vigil pauldrons + full-face Vigil helm with horizontal horns & cyan eyes,
 * wide warrior stride leaning into alternating 2-handed Outcast Blade cleaves, and crimson God's Strength flare.
 */
function paintHeroSven(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive, isParagon, atkPhase, swingDir, ultCast } = p;
  const flutter = Math.sin(timeSec * 4.8 + atkPhase * 2) * u * (0.06 + atkPhase * 0.05);
  const god = ultActive;
  const underArmor = god ? '#7f1d1d' : '#1d4ed8';
  const slatePlate = god ? '#991b1b' : '#1e3a8a';
  const bone = god ? '#fecaca' : level >= 3 ? '#f5eedc' : '#e5dcc5';
  const runeGlow = god ? '#ef4444' : isParagon ? '#f0abfc' : '#38bdf8';
  const bodyTilt = atkPhase * 0.16 * swingDir - ultCast * 0.12;
  const lungeX = atkPhase * u * 0.1;

  // Tattered Rogue Knight war-cape whipping violently with strikes
  ctx.fillStyle = god ? '#991b1b' : '#334155';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.26, -u * 0.18 + bob);
  ctx.quadraticCurveTo(-u * (0.94 + atkPhase * 0.16), u * 0.16 + flutter, -u * 0.84, u * 0.72 + flutter * 0.5);
  ctx.lineTo(-u * 0.56, u * 0.58 + flutter * 0.3);
  ctx.lineTo(-u * 0.38, u * 0.73);
  ctx.lineTo(-u * 0.14, u * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wide warrior stride greaves
  drawHeroStanceLegs(ctx, p, '#1e293b', level >= 2 ? '#fbbf24' : '#090d14', slatePlate, { stance: 'wide' });

  // Upper body leans dynamically into swings
  ctx.save();
  ctx.translate(lungeX, 0);
  ctx.rotate(bodyTilt);
  if (god) {
    ctx.scale(1.06, 1.06);
  }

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

  // High blue Rogue Knight neck collar
  ctx.fillStyle = underArmor;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.8;
  ctx.beginPath();
  ctx.roundRect(-u * 0.24, -u * 0.28 + bob, u * 0.48, u * 0.16, u * 0.05);
  ctx.fill();
  ctx.stroke();

  // Heavy ivory-bone Vigil shoulder pauldrons with carved rune lines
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

  // Carved Ivory-Bone Vigil Helm + horizontal segmented horns
  ctx.save();
  ctx.translate(0, -u * 0.44 + bob);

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

  ctx.strokeStyle = '#57534e';
  ctx.lineWidth = Math.max(1, u * 0.045);
  ctx.beginPath();
  ctx.moveTo(0, -u * 0.28);
  ctx.lineTo(0, u * 0.28);
  ctx.stroke();

  ctx.fillStyle = god ? '#ef4444' : '#22d3ee';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.45;
  ctx.beginPath();
  ctx.arc(-u * 0.09, -u * 0.06, u * 0.056, 0, Math.PI * 2);
  ctx.arc(u * 0.11, -u * 0.06, u * 0.056, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Colossal Outcast Blade: alternating forehand/backhand cleave + God's Strength roar lift
  const cleaveSweep =
    ultCast > 0
      ? -1.35 + Math.sin(ultCast * Math.PI) * -0.35
      : recoil > 0.02
        ? swingDir * (-1.2 + (1 - recoil) * 2.3)
        : -0.46 + Math.sin(timeSec * 3.8) * 0.06;

  // Crescent slash motion ribbon during active swing
  if (recoil > 0.14 && ultCast <= 0) {
    ctx.strokeStyle = god ? 'rgba(248, 113, 113, 0.78)' : 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = Math.max(2.2, u * 0.13 * recoil);
    ctx.beginPath();
    ctx.arc(u * 0.32, u * 0.14 + bob, u * 1.15, localAim - 0.85, localAim + 0.85);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(u * 0.32, u * 0.14 + bob);
  ctx.rotate(localAim * 0.55 + cleaveSweep);

  ctx.fillStyle = god ? '#fca5a5' : '#94a3b8';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.moveTo(u * 0.06, -u * 0.13);
  ctx.lineTo(u * 0.72, -u * 0.16);
  ctx.lineTo(u * 0.82, -u * 0.2);
  ctx.lineTo(u * 1.14, -u * 0.15);
  ctx.lineTo(u * 1.36, 0);
  ctx.lineTo(u * 1.14, u * 0.15);
  ctx.lineTo(u * 0.82, u * 0.2);
  ctx.lineTo(u * 0.72, u * 0.16);
  ctx.lineTo(u * 0.06, u * 0.13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = runeGlow;
  ctx.lineWidth = Math.max(1.6, u * 0.08);
  ctx.beginPath();
  ctx.moveTo(u * 0.16, 0);
  ctx.lineTo(u * 1.08, 0);
  ctx.stroke();

  ctx.fillStyle = level >= 2 ? '#d97706' : '#475569';
  ctx.strokeStyle = '#090d14';
  ctx.beginPath();
  ctx.roundRect(-u * 0.02, -u * 0.26, u * 0.12, u * 0.52, u * 0.04);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // end upper torso tilt
}

/**
 * 2. LINA (The Slayer)
 * Levitating fire mage with asymmetrical crimson/gold dress, smooth parted fiery-orange hair,
 * alternating open-palm Dragon Slave fire casts, and twin raised hands Laguna Blade lightning arc on Ult cast.
 */
function paintHeroLina(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive, atkPhase, swingDir, ultCast } = p;
  const hover = Math.sin(timeSec * 3.4) * u * 0.07 - u * 0.07 - ultCast * u * 0.12;
  const flicker = Math.sin(timeSec * 10) * u * 0.04;
  const reach = atkPhase * u * 0.24;

  // Flame levitation glow beneath her feet
  ctx.fillStyle = ultActive || ultCast > 0 ? 'rgba(239, 68, 68, 0.42)' : 'rgba(249, 115, 22, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, u * 0.68, u * (0.42 + ultCast * 0.2), u * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, hover);

  drawHeroStanceLegs(ctx, p, '#7f1d1d', '#fbbf24', '#b91c1c', { stance: 'hover' });

  // Flowing crimson-gold Slayer split skirt & bodice (sways gracefully with hover)
  const skirtSway = Math.sin(timeSec * 4.4) * u * 0.05;
  ctx.fillStyle = '#b91c1c';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.22, -u * 0.18 + bob);
  ctx.lineTo(u * 0.22, -u * 0.18 + bob);
  ctx.lineTo(u * 0.35 + skirtSway, u * 0.62);
  ctx.lineTo(u * 0.08, u * 0.46);
  ctx.lineTo(0, u * 0.62);
  ctx.lineTo(-u * 0.08, u * 0.46);
  ctx.lineTo(-u * 0.36 + skirtSway, u * 0.62);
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

  // Long sweeping fiery-orange/red hair flowing smoothly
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

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(-u * 0.04, -u * 0.06, u * 0.27, Math.PI * 0.9, Math.PI * 1.6);
  ctx.arc(u * 0.04, -u * 0.06, u * 0.27, Math.PI * 1.4, Math.PI * 2.1);
  ctx.fill();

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

  ctx.fillStyle = ultActive || ultCast > 0 ? '#fef08a' : '#f59e0b';
  ctx.beginPath();
  ctx.arc(-u * 0.06, 0, u * 0.045, 0, Math.PI * 2);
  ctx.arc(u * 0.12, 0, u * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (ultCast > 0) {
    // Laguna Blade dual-hand overhead plasma arc
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#fed7aa';
      ctx.lineWidth = Math.max(2, u * 0.11);
      ctx.beginPath();
      ctx.moveTo(side * u * 0.18, -u * 0.06 + bob);
      ctx.lineTo(side * u * 0.42, -u * 0.58 + bob);
      ctx.stroke();
    }
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = Math.max(2.2, u * 0.11 * ultCast);
    ctx.beginPath();
    ctx.moveTo(-u * 0.42, -u * 0.6 + bob);
    ctx.lineTo(-u * 0.12, -u * 0.8 + bob + flicker);
    ctx.lineTo(u * 0.14, -u * 0.66 + bob - flicker);
    ctx.lineTo(u * 0.42, -u * 0.6 + bob);
    ctx.stroke();
  } else {
    // Off-hand flame wisp (alternates thrusting forward on backhand casts!)
    const leftForward = swingDir < 0 ? reach * 1.15 : 0;
    const rightForward = swingDir > 0 ? reach * 1.15 : 0;

    ctx.strokeStyle = '#fed7aa';
    ctx.lineWidth = Math.max(1.8, u * 0.1);
    ctx.beginPath();
    ctx.moveTo(-u * 0.2, 0 + bob);
    ctx.lineTo(-u * 0.36 + leftForward * 0.6, u * 0.02 + bob - flicker * 0.3);
    ctx.stroke();

    ctx.fillStyle = 'rgba(251, 146, 60, 0.5)';
    ctx.beginPath();
    ctx.arc(-u * 0.38 + leftForward * 0.8, u * 0.02 + bob - flicker * 0.4, u * (0.14 + (swingDir < 0 ? recoil * 0.06 : 0)), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-u * 0.38 + leftForward * 0.8, u * 0.02 + bob - flicker * 0.4, u * 0.075, 0, Math.PI * 2);
    ctx.fill();

    // Casting arm + blazing solar fire orb
    ctx.save();
    ctx.translate(u * 0.2, u * 0.02 + bob);
    ctx.rotate(localAim * 0.65);

    ctx.strokeStyle = '#fed7aa';
    ctx.lineWidth = Math.max(2, u * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(u * 0.42 + rightForward, 0);
    ctx.stroke();

    const orbX = u * 0.56 + rightForward;
    const orbR = u * (0.2 + (level - 1) * 0.03 + (ultActive ? 0.06 : 0) + (swingDir > 0 ? recoil * 0.06 : 0)) + flicker * 0.35;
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
  }

  ctx.restore();
}

/**
 * 3. DROW RANGER (Traxex)
 * Agile archer stance, quiver, midnight-indigo hooded cloak with silver trim, ice-silver locks,
 * dynamic bow draw & crisp snap-release, plus triple Multishot frost-arrow fan on Ult cast.
 */
function paintHeroDrowRanger(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive, activeTarget, ultCast } = p;
  const cloakWave = Math.sin(timeSec * 4.2 + recoil * 2) * u * 0.05;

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
  ctx.quadraticCurveTo(-u * 0.84, u * 0.16 + cloakWave, -u * 0.68, u * 0.7);
  ctx.lineTo(-u * 0.12, u * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawHeroStanceLegs(ctx, p, '#1e293b', '#38bdf8', '#334155', { stance: 'wide' });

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

  ctx.fillStyle = '#d8b4fe';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.8;
  ctx.beginPath();
  ctx.arc(u * 0.04, u * 0.04, u * 0.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(88, 28, 135, 0.5)';
  ctx.beginPath();
  ctx.moveTo(u * 0.04, u * 0.06);
  ctx.lineTo(u * 0.12, u * 0.18);
  ctx.lineTo(u * 0.18, u * 0.1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(-u * 0.02, u * 0.02, u * 0.048, 0, Math.PI * 2);
  ctx.arc(u * 0.14, u * 0.02, u * 0.048, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Dynamic Frost Recurve Bow draw & snap
  const drawAmt =
    recoil > 0.65
      ? (1 - recoil) * 0.25
      : activeTarget
        ? 0.62 + (1 - recoil) * 0.35
        : 0.22 + Math.sin(timeSec * 2.5) * 0.06;
  const pull = drawAmt * u * 0.22;
  const bowFlex = drawAmt * u * 0.08;

  ctx.save();
  ctx.translate(u * 0.26, u * 0.08 + bob);
  ctx.rotate(localAim);

  ctx.strokeStyle = level >= 2 || ultActive ? '#67e8f9' : '#38bdf8';
  ctx.lineWidth = Math.max(2.2, u * 0.115);
  ctx.beginPath();
  ctx.moveTo(u * 0.04 - bowFlex, -u * 0.66);
  ctx.quadraticCurveTo(u * 0.56, 0, u * 0.04 - bowFlex, u * 0.66);
  ctx.stroke();

  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = Math.max(1, u * 0.042);
  ctx.beginPath();
  ctx.moveTo(u * 0.04 - bowFlex, -u * 0.64);
  ctx.lineTo(-u * 0.02 - pull, 0);
  ctx.lineTo(u * 0.04 - bowFlex, u * 0.64);
  ctx.stroke();

  // Triple Frost Multishot arrows on Ult cast, single frost arrow normally
  const arrowAngles = ultCast > 0 ? [-0.26, 0, 0.26] : [0];
  for (const ang of arrowAngles) {
    ctx.save();
    ctx.rotate(ang);
    ctx.strokeStyle = '#cffafe';
    ctx.lineWidth = Math.max(1.4, u * 0.07);
    ctx.beginPath();
    ctx.moveTo(-u * 0.02 - pull, 0);
    ctx.lineTo(u * 0.74 + recoil * u * 0.2, 0);
    ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.moveTo(u * 0.88 + recoil * u * 0.2, 0);
    ctx.lineTo(u * 0.66 + recoil * u * 0.2, -u * 0.1);
    ctx.lineTo(u * 0.66 + recoil * u * 0.2, u * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * 4. EARTHSHAKER (Raigor Stonehoof)
 * Hornless shaggy furry beast-spirit gripping colossal Enchant Totem in 2 hands;
 * hoists totem overhead on windup and slams it down with amber ground shock fissures on strike / Echo Slam.
 */
function paintHeroEarthshaker(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive, atkPhase, ultCast } = p;
  const magmaGlow = ultActive || ultCast > 0 ? 1 : 0.7 + Math.sin(timeSec * 4.5) * 0.3;
  const slamRise = ultCast > 0 ? -Math.sin(ultCast * Math.PI) * u * 0.16 : 0;

  // Impact fissures on ground when totem slams down or Echo Slam fires
  if (recoil > 0.35 || ultCast > 0.2) {
    const crackPower = Math.max(recoil, ultCast);
    ctx.strokeStyle = `rgba(251, 191, 36, ${crackPower * 0.85})`;
    ctx.lineWidth = Math.max(1.5, u * 0.07);
    ctx.beginPath();
    ctx.ellipse(u * 0.35, u * 0.7, u * 0.56 * crackPower, u * 0.17 * crackPower, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(0, slamRise);

  drawHeroStanceLegs(ctx, p, '#57534e', '#f59e0b', '#78350f', { stance: 'crouch' });

  ctx.save();
  ctx.rotate(atkPhase * 0.15);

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

  ctx.fillStyle = level >= 2 || ultActive || ultCast > 0 ? '#fde047' : '#d97706';
  ctx.beginPath();
  ctx.arc(0, u * 0.14 + bob, u * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Hornless furry Earthshaker head: shaggy furred brow, pointed furred ears, snub dark nose, chestnut beard
  ctx.save();
  ctx.translate(0, -u * 0.42 + bob);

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

  ctx.fillStyle = '#c48f50';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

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

  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.ellipse(u * 0.05, u * 0.03, u * 0.09, u * 0.065, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = ultActive || ultCast > 0 ? '#fef08a' : '#2dd4bf';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.45;
  ctx.beginPath();
  ctx.arc(-u * 0.07, -u * 0.07, u * 0.054, 0, Math.PI * 2);
  ctx.arc(u * 0.15, -u * 0.07, u * 0.054, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Colossal Enchant Totem slams down dramatically on strike / Echo Slam
  const totemRot =
    ultCast > 0
      ? -0.95 + (1 - ultCast) * 2.15
      : recoil > 0.02
        ? -1.1 + (1 - recoil) * 1.95
        : -0.78 + Math.sin(timeSec * 3.8) * 0.05;
  ctx.save();
  ctx.translate(u * 0.32, u * 0.12 + bob);
  ctx.rotate(localAim * 0.35 + totemRot);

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

  ctx.strokeStyle = `rgba(251, 191, 36, ${magmaGlow})`;
  ctx.lineWidth = Math.max(1.5, u * 0.085);
  ctx.beginPath();
  ctx.moveTo(u * 0.03, -u * 1.0);
  ctx.lineTo(u * 0.03, u * 0.04);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

/**
 * 5. JUGGERNAUT (Yurnero)
 * Samurai crouch, crimson ronin waist sash, elongated tapered ivory mask + orange fur mane,
 * alternating iaido forehand/backhand katana slashes, and whirling Blade Fury / Omnislash sword-vortex on Ult!
 */
function paintHeroJuggernaut(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive, atkPhase, swingDir, ultCast } = p;
  const sashSway = Math.sin(timeSec * 5 + atkPhase * 2) * u * 0.07;
  const spinning = ultActive || ultCast > 0;

  // Spinning Blade Fury / Omnislash sword-vortex ring
  if (spinning) {
    const spinBase = timeSec * 18;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
    ctx.lineWidth = Math.max(2.2, u * 0.12);
    ctx.beginPath();
    ctx.ellipse(0, u * 0.15 + bob, u * 1.05, u * 0.38, 0, spinBase, spinBase + Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, u * 0.15 + bob, u * 0.92, u * 0.32, 0, spinBase + Math.PI, spinBase + Math.PI * 2.4);
    ctx.stroke();
  }

  // Flowing crimson ronin waist sash
  ctx.fillStyle = '#991b1b';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.9;
  ctx.beginPath();
  ctx.moveTo(-u * 0.22, u * 0.16 + bob);
  ctx.quadraticCurveTo(-u * 0.82, u * 0.32 + sashSway, -u * 0.7, u * 0.68);
  ctx.lineTo(-u * 0.14, u * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawHeroStanceLegs(ctx, p, '#1c1917', '#fbbf24', '#991b1b', { stance: 'crouch' });

  ctx.save();
  ctx.rotate(atkPhase * 0.14 * swingDir);

  // Bare muscular bronze-tanned chest + dark samurai hakama waist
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

  ctx.fillStyle = '#7f1d1d';
  ctx.beginPath();
  ctx.roundRect(-u * 0.29, u * 0.22 + bob, u * 0.58, u * 0.24, u * 0.06);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = Math.max(2, u * 0.11);
  ctx.beginPath();
  ctx.moveTo(-u * 0.26, -u * 0.12 + bob);
  ctx.lineTo(u * 0.24, u * 0.24 + bob);
  ctx.stroke();

  // Crimson-gold samurai sode shoulder plate
  ctx.fillStyle = '#b91c1c';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.roundRect(-u * 0.42, -u * 0.14 + bob, u * 0.3, u * 0.26, u * 0.06);
  ctx.fill();
  ctx.stroke();

  // Fiery orange fur mane + Tapered Ivory Mask with flaring temple fins
  ctx.save();
  ctx.translate(0, -u * 0.43 + bob);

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

  ctx.fillStyle = '#f1ece1';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.22, -u * 0.32);
  ctx.lineTo(u * 0.24, -u * 0.32);
  ctx.lineTo(u * 0.44, -u * 0.14);
  ctx.lineTo(u * 0.25, -u * 0.04);
  ctx.lineTo(u * 0.18, u * 0.34);
  ctx.lineTo(-u * 0.16, u * 0.34);
  ctx.lineTo(-u * 0.23, -u * 0.04);
  ctx.lineTo(-u * 0.42, -u * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = Math.max(1.3, u * 0.068);
  ctx.beginPath();
  ctx.arc(u * 0.01, -u * 0.18, u * 0.09, 0.3, Math.PI * 1.7);
  ctx.moveTo(-u * 0.08, -u * 0.02);
  ctx.lineTo(-u * 0.06, u * 0.28);
  ctx.moveTo(u * 0.12, -u * 0.02);
  ctx.lineTo(u * 0.12, u * 0.28);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.45;
  ctx.beginPath();
  ctx.arc(-u * 0.07, -u * 0.03, u * 0.048, 0, Math.PI * 2);
  ctx.arc(u * 0.12, -u * 0.03, u * 0.048, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Katana slash ribbon during swing
  if (recoil > 0.15 && !spinning) {
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.78)';
    ctx.lineWidth = Math.max(2, u * 0.1 * recoil);
    ctx.beginPath();
    ctx.arc(u * 0.28, u * 0.1 + bob, u * 1.08, localAim - 0.85, localAim + 0.85);
    ctx.stroke();
  }

  // Curved Katana / Odachi
  const bladeRot = spinning
    ? timeSec * 18
    : recoil > 0.02
      ? swingDir * (-1.1 + (1 - recoil) * 2.25)
      : -0.45 + Math.sin(timeSec * 4) * 0.05;
  ctx.save();
  ctx.translate(u * 0.28, u * 0.1 + bob);
  ctx.rotate(localAim * 0.5 + bladeRot);

  ctx.strokeStyle = level >= 2 || spinning ? '#fb7185' : '#e2e8f0';
  ctx.lineWidth = Math.max(2.6, u * 0.135);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(u * 0.64, -u * 0.22, u * 1.24, -u * 0.05);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.1, u * 0.055);
  ctx.beginPath();
  ctx.moveTo(u * 0.08, 0);
  ctx.quadraticCurveTo(u * 0.64, -u * 0.18, u * 1.2, -u * 0.05);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.7;
  ctx.beginPath();
  ctx.roundRect(-u * 0.03, -u * 0.16, u * 0.09, u * 0.32, u * 0.03);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * 6. CRYSTAL MAIDEN (Rylai)
 * Snow-gliding robes, flared white fur mantle, V-arched sapphire hood, blonde locks,
 * Snowflake Scepter sweep on attack, and overhead Freezing Field 6-crystal halo on Ult cast.
 */
function paintHeroCrystalMaiden(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive, ultCast } = p;
  const pulse = 0.85 + Math.sin(timeSec * 4) * 0.15;
  const glide = Math.sin(timeSec * 3.1) * u * 0.045;

  ctx.save();
  ctx.translate(0, glide);

  drawHeroStanceLegs(ctx, p, '#1e3a8a', '#f8fafc', undefined, { stance: 'hover' });

  // Freezing Field rotating crystal halo overhead during ult cast
  if (ultCast > 0) {
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = ink * 0.55;
    for (let k = 0; k < 6; k++) {
      const a = timeSec * 5 + (k * Math.PI) / 3;
      const fx = Math.cos(a) * u * 0.75;
      const fy = -u * 0.85 + Math.sin(a) * u * 0.24 + bob;
      ctx.beginPath();
      ctx.moveTo(fx, fy - u * 0.11);
      ctx.lineTo(fx + u * 0.07, fy);
      ctx.lineTo(fx, fy + u * 0.11);
      ctx.lineTo(fx - u * 0.07, fy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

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

  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = ink * 0.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * u * 0.19, u * 0.1, u * 0.085, u * 0.24, side * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.75;
  ctx.beginPath();
  ctx.arc(u * 0.01, u * 0.03, u * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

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

  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.arc(-u * 0.05, u * 0.03, u * 0.044, 0, Math.PI * 2);
  ctx.arc(u * 0.1, u * 0.03, u * 0.044, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Off-hand frost sparkle
  ctx.fillStyle = 'rgba(125, 211, 252, 0.5)';
  ctx.beginPath();
  ctx.arc(-u * 0.36, -u * 0.02 + bob, u * 0.12 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Snowflake Crystal Staff sweeping forward on cast or raised on Ult
  ctx.save();
  ctx.translate(u * 0.36, u * 0.14 + bob);
  ctx.rotate(ultCast > 0 ? -0.15 : localAim * 0.38 + recoil * 0.45);

  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = Math.max(2, u * 0.095);
  ctx.beginPath();
  ctx.moveTo(0, u * 0.5);
  ctx.lineTo(u * 0.2, -u * 0.84);
  ctx.stroke();

  const tipX = u * 0.2;
  const tipY = -u * 0.88;
  ctx.fillStyle = ultActive || ultCast > 0 ? 'rgba(103, 232, 249, 0.58)' : 'rgba(56, 189, 248, 0.42)';
  ctx.beginPath();
  ctx.arc(tipX, tipY, u * (0.28 + level * 0.03 + recoil * 0.08) * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = Math.max(1.3, u * 0.068);
  for (let a = 0; a < 3; a++) {
    const ang = (a * Math.PI) / 3 + timeSec * 1.6;
    const r = u * 0.21;
    ctx.beginPath();
    ctx.moveTo(tipX - Math.cos(ang) * r, tipY - Math.sin(ang) * r);
    ctx.lineTo(tipX + Math.cos(ang) * r, tipY + Math.sin(ang) * r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

/**
 * 7. SNIPER (Kardel Sharpeye)
 * Braced Keen crouch, asymmetrical green brass goggles, pointed pink Keen ears, white beard,
 * sharp rifle kickback + muzzle flash + ejecting spinning brass shell casing on shot,
 * and crimson Assassinate laser sight when Ult is active/cast.
 */
function paintHeroSniper(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, localAim, ink, bob, ultActive, ultCast } = p;
  const kickBack = recoil * u * 0.18;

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

  drawHeroStanceLegs(ctx, p, '#451a03', '#ca8a04', undefined, { stance: 'crouch' });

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

  // Head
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

  ctx.fillStyle = '#f9a8d4';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(0, u * 0.02, u * 0.29, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#78350f';
  ctx.beginPath();
  ctx.arc(0, -u * 0.06, u * 0.3, Math.PI * 0.95, Math.PI * 2.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = ink * 0.6;
  ctx.beginPath();
  ctx.arc(u * 0.02, u * 0.12, u * 0.21, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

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

  ctx.fillStyle = '#ec4899';
  ctx.beginPath();
  ctx.arc(u * 0.04, u * 0.04, u * 0.065, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Long Brass-Scoped Keen Rifle + ejected brass shell on fire
  ctx.save();
  ctx.translate(u * 0.08, u * 0.12 + bob);
  ctx.rotate(localAim - recoil * 0.14);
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

  // Ejected spinning brass shell casing arcing backward
  if (recoil > 0.2) {
    const shellT = 1 - recoil;
    const sx = u * 0.2 - shellT * u * 0.52;
    const sy = -u * 0.16 - Math.sin(shellT * Math.PI) * u * 0.32;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = Math.max(0.8, u * 0.03);
    ctx.beginPath();
    ctx.ellipse(sx, sy, u * 0.07, u * 0.03, shellT * 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (ultActive || ultCast > 0) {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.88)';
    ctx.lineWidth = Math.max(1.4, u * 0.05);
    ctx.beginPath();
    ctx.moveTo(u * 1.26, 0);
    ctx.lineTo(u * 2.0, 0);
    ctx.stroke();
  }

  if (recoil > 0.3) {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(u * 1.32, 0, u * 0.24 * recoil, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * 8. ZEUS (Lord of Olympia — 6.86 Remodel)
 * Shirtless muscular Olympian with glowing cyan chest lightning tattoos, golden pteruges kilt,
 * alternating left/right Arc Lightning casts, and dual raised arms summoning sky-bolts on Ult cast!
 */
function paintHeroZeus(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive, atkPhase, swingDir, ultCast } = p;
  const crackle = Math.sin(timeSec * 14) * u * 0.06;
  const hover = Math.sin(timeSec * 3.8) * u * 0.045 - u * 0.04;
  const reach = atkPhase * u * 0.24;

  ctx.save();
  ctx.translate(0, hover);

  // Royal blue Greek mantle cape with cyan trim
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

  drawHeroStanceLegs(ctx, p, '#b45309', '#fde047', '#d97706', { stance: 'hover' });

  // Shirtless muscular tanned Olympian chest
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

  // Glowing cyan lightning rune tattoos across chest
  ctx.strokeStyle = ultActive || ultCast > 0 ? '#fef08a' : '#38bdf8';
  ctx.lineWidth = Math.max(1.3, u * 0.06);
  ctx.beginPath();
  ctx.moveTo(-u * 0.2, -u * 0.04 + bob);
  ctx.lineTo(-u * 0.06, u * 0.06 + bob);
  ctx.lineTo(-u * 0.14, u * 0.16 + bob);
  ctx.moveTo(u * 0.2, -u * 0.04 + bob);
  ctx.lineTo(u * 0.06, u * 0.06 + bob);
  ctx.lineTo(u * 0.14, u * 0.16 + bob);
  ctx.stroke();

  // Golden Greek pteruges kilt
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

  // Head
  ctx.save();
  ctx.translate(0, -u * 0.44 + bob);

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

  ctx.fillStyle = '#d99b66';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.arc(u * 0.02, u * 0.02, u * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = ink * 0.5;
  ctx.beginPath();
  ctx.ellipse(-u * 0.08, u * 0.13, u * 0.15, u * 0.065, -0.25, 0, Math.PI * 2);
  ctx.ellipse(u * 0.16, u * 0.13, u * 0.15, u * 0.065, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(-u * 0.05, -u * 0.02, u * 0.055, 0, Math.PI * 2);
  ctx.arc(u * 0.14, -u * 0.02, u * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (ultCast > 0) {
    // Thundergod's Wrath: Both muscular arms raised summoning jagged sky bolts!
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#d99b66';
      ctx.lineWidth = Math.max(2.2, u * 0.14);
      ctx.beginPath();
      ctx.moveTo(side * u * 0.28, -u * 0.04 + bob);
      ctx.lineTo(side * u * 0.52, -u * 0.56 + bob);
      ctx.stroke();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = Math.max(2, u * 0.09);
      ctx.beginPath();
      ctx.moveTo(side * u * 0.52, -u * 0.58 + bob);
      ctx.lineTo(side * u * 0.44, -u * 0.88 + bob + crackle);
      ctx.lineTo(side * u * 0.62, -u * 1.15 + bob);
      ctx.stroke();
    }
  } else {
    // Alternating left/right crackling Arc Lightning casts
    const leftPush = swingDir < 0 ? reach : 0;
    const rightPush = swingDir > 0 ? reach : 0;

    // Off-hand crackling palm
    ctx.strokeStyle = '#d99b66';
    ctx.lineWidth = Math.max(2, u * 0.12);
    ctx.beginPath();
    ctx.moveTo(-u * 0.28, -u * 0.02 + bob);
    ctx.lineTo(-u * 0.46 + leftPush * 0.7, u * 0.06 + bob);
    ctx.stroke();
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.arc(-u * 0.5 + leftPush * 0.9, u * 0.06 + bob, u * (0.1 + (swingDir < 0 ? recoil * 0.06 : 0)), 0, Math.PI * 2);
    ctx.fill();

    // Primary casting arm + jagged lightning bolt
    ctx.save();
    ctx.translate(u * 0.28, u * 0.02 + bob);
    ctx.rotate(localAim * 0.65);

    ctx.strokeStyle = '#d99b66';
    ctx.lineWidth = Math.max(2.2, u * 0.15);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(u * 0.36 + rightPush, 0);
    ctx.stroke();

    const orbX = u * 0.58 + rightPush;
    ctx.strokeStyle = ultActive ? '#fef08a' : '#7dd3fc';
    ctx.lineWidth = Math.max(1.5, u * 0.08);
    ctx.beginPath();
    ctx.moveTo(u * 0.32 + rightPush, 0);
    ctx.lineTo(u * 0.44 + rightPush, crackle);
    ctx.lineTo(orbX, 0);
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(orbX, 0, u * (0.17 + (level - 1) * 0.025 + (swingDir > 0 ? recoil * 0.08 : 0) + (ultActive ? 0.05 : 0)), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * 9. PHANTOM ASSASSIN (Mortred)
 * Nocturnal assassin crouch, high barbed shoulder collar, open-jaw steel helm, dark ponytail,
 * trailing teal-shadow Coup de Grace blur ghost during strikes / Phantom Strike, & rapid twin-pronged glaive sweep!
 */
function paintHeroPhantomAssassin(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive, atkPhase, swingDir, ultCast } = p;
  const cloakWave = Math.sin(timeSec * 5.2 + atkPhase * 2) * u * 0.06;
  const dashOffset = atkPhase * u * 0.16;

  // Phantom Blur afterimage silhouette during strike lunge or Phantom Strike Ult!
  if (recoil > 0.25 || ultCast > 0 || ultActive) {
    const blurShift = -u * (0.28 + ultCast * 0.18 + atkPhase * 0.12);
    ctx.fillStyle = ultCast > 0 ? 'rgba(94, 234, 212, 0.34)' : 'rgba(45, 212, 191, 0.24)';
    ctx.beginPath();
    ctx.ellipse(blurShift, -u * 0.02 + bob, u * 0.34, u * 0.52, -0.14, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(dashOffset, 0);

  // Dark nocturnal tattered Veil cape
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.moveTo(-u * 0.2, -u * 0.16 + bob);
  ctx.quadraticCurveTo(-u * 0.86, u * 0.12 + cloakWave, -u * 0.72, u * 0.68);
  ctx.lineTo(-u * 0.38, u * 0.52);
  ctx.lineTo(-u * 0.14, u * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawHeroStanceLegs(ctx, p, '#115e59', '#5eead4', '#0f766e', { stance: 'crouch' });

  ctx.save();
  ctx.rotate(atkPhase * 0.16);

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

  // Head
  ctx.save();
  ctx.translate(0, -u * 0.44 + bob);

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

  ctx.fillStyle = '#99f6e4';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.arc(0, -u * 0.05, u * 0.29, Math.PI * 0.96, Math.PI * 2.04);
  ctx.lineTo(u * 0.04, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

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

  ctx.fillStyle = '#bef264';
  ctx.beginPath();
  ctx.arc(-u * 0.07, 0, u * 0.046, 0, Math.PI * 2);
  ctx.arc(u * 0.11, 0, u * 0.046, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Glaive motion arc
  if (recoil > 0.15) {
    ctx.strokeStyle = ultActive || ultCast > 0 ? 'rgba(244, 63, 94, 0.8)' : 'rgba(94, 234, 212, 0.72)';
    ctx.lineWidth = Math.max(2, u * 0.095 * recoil);
    ctx.beginPath();
    ctx.arc(u * 0.26, u * 0.08 + bob, u * 1.05, localAim - 0.85, localAim + 0.85);
    ctx.stroke();
  }

  // Executioner's Edge curved twin-pronged glaive
  const glaiveRot = recoil > 0.02 ? swingDir * (-1.05 + (1 - recoil) * 2.2) : -0.32;
  ctx.save();
  ctx.translate(u * 0.26, u * 0.08 + bob);
  ctx.rotate(localAim * 0.5 + glaiveRot);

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

  ctx.restore();
  ctx.restore();
}

/**
 * 10. INVOKER (Carl — Arsenal Magus)
 * High-elf Magus robes, upturned ivory-gold collar + plum cape, straight ash-blonde hair,
 * 3 orbiting Quas/Wex/Exort orbs that accelerate and rise into an invoked Cataclysm triangle on strike/ult!
 */
function paintHeroInvoker(ctx: CanvasRenderingContext2D, p: PaintContext) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive, atkPhase, swingDir, ultCast } = p;
  const hover = Math.sin(timeSec * 3.2) * u * 0.055 - u * 0.04;
  const reach = atkPhase * u * 0.24;

  ctx.save();
  ctx.translate(0, hover);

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

  drawHeroStanceLegs(ctx, p, '#581c87', '#fbbf24', undefined, { stance: 'hover' });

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

  // Tall upturned IVORY-WHITE & GOLD-trimmed collar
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

  // Head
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

  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.arc(0, u * 0.04, u * 0.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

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

  // Casting hands (raised during Ult Cataclysm, alternating thrust on attacks)
  if (ultCast > 0) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#fed7aa';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = ink * 0.7;
      ctx.beginPath();
      ctx.arc(side * u * 0.42, -u * 0.42 + bob, u * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    ctx.save();
    ctx.translate(u * 0.24, u * 0.04 + bob);
    ctx.rotate(localAim * 0.6);
    ctx.fillStyle = '#fed7aa';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = ink * 0.7;
    ctx.beginPath();
    ctx.arc(u * 0.28 + (swingDir > 0 ? reach : reach * 0.4), 0, u * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (swingDir < 0 && recoil > 0.15) {
      ctx.fillStyle = '#fed7aa';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = ink * 0.7;
      ctx.beginPath();
      ctx.arc(-u * 0.3 + reach * 0.8, -u * 0.04 + bob, u * 0.105, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Orbiting Quas (cyan), Wex (violet), Exort (orange) spheres — converge into Cataclysm triangle on cast!
  const orbColors = ['#38bdf8', '#c084fc', '#fb923c'];
  const orbGlows = [
    'rgba(56, 189, 248, 0.36)',
    'rgba(192, 132, 252, 0.36)',
    'rgba(251, 146, 60, 0.36)',
  ];
  const orbR = u * (0.145 + (level - 1) * 0.02 + (ultActive || ultCast > 0 ? 0.045 : 0));
  const orbRise = ultCast * u * 0.46 + atkPhase * u * 0.14;
  const rx = u * (0.86 - ultCast * 0.22);
  const ry = u * (0.36 - ultCast * 0.12);
  const spinSpeed = ultActive || ultCast > 0 ? 5.6 : 2.6 + recoil * 2.4;

  const orbCoords: Array<[number, number]> = [];
  for (let idx = 0; idx < 3; idx++) {
    const ang = timeSec * spinSpeed + (idx * Math.PI * 2) / 3;
    const ox = Math.cos(ang) * rx;
    const oy = -u * 0.28 - orbRise + Math.sin(ang) * ry + bob;
    orbCoords.push([ox, oy]);
  }

  // Invoked arcane triangle beam connecting Q-W-E on Ult / attack snap
  if (ultCast > 0.1 || recoil > 0.35) {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = Math.max(1.2, u * 0.055);
    ctx.beginPath();
    ctx.moveTo(orbCoords[0][0], orbCoords[0][1]);
    ctx.lineTo(orbCoords[1][0], orbCoords[1][1]);
    ctx.lineTo(orbCoords[2][0], orbCoords[2][1]);
    ctx.closePath();
    ctx.stroke();
  }

  for (let idx = 0; idx < 3; idx++) {
    const [ox, oy] = orbCoords[idx];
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

  ctx.restore();
}

// =============================================================================
// NON-BIPED & SPECIALIZED DOTA 2 FORM RENDERERS FOR ALL 117 ROSTER HEROES
// Strictly fakeCtx-safe primitives only!
// =============================================================================

function paintHeroWings(
  ctx: CanvasRenderingContext2D,
  p: PaintContext,
  fill: string,
  accent: string,
  spanScale = 1,
) {
  const { u, ink, timeSec, bob, atkPhase, ultCast } = p;
  const flap = Math.sin(timeSec * 6.5) * u * 0.12 - (atkPhase + ultCast) * u * 0.16;
  ctx.fillStyle = fill;
  ctx.strokeStyle = accent;
  ctx.lineWidth = ink * 0.85;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * u * 0.14, -u * 0.1 + bob);
    ctx.quadraticCurveTo(
      side * u * 1.04 * spanScale,
      -u * 0.72 * spanScale + flap,
      side * u * 0.84 * spanScale,
      u * 0.16 + flap * 0.5,
    );
    ctx.quadraticCurveTo(side * u * 0.52 * spanScale, u * 0.22, side * u * 0.18, u * 0.14 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function paintHeroCloak(ctx: CanvasRenderingContext2D, p: PaintContext, cloakColor: string) {
  const { u, ink, timeSec, bob, atkPhase } = p;
  const flutter = Math.sin(timeSec * 4.6 + atkPhase * 2) * u * 0.06;
  ctx.fillStyle = cloakColor;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.9;
  ctx.beginPath();
  ctx.moveTo(-u * 0.24, -u * 0.2 + bob);
  ctx.quadraticCurveTo(-u * 0.78, u * 0.18 + flutter, -u * 0.64, u * 0.7 + flutter * 0.5);
  ctx.lineTo(-u * 0.16, u * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/**
 * Animated 4-legged mount bases for mounted heroes (Luna Nova, Mirana Sagan, Chaos Knight,
 * Abaddon, Batrider, Snapfire Mortimer, KOTL, Chen, Disruptor Stryder).
 * Returns vertical offset applied to rider so rider sits naturally in the saddle.
 */
function paintHeroMountBase(
  ctx: CanvasRenderingContext2D,
  p: PaintContext,
  heroId: ExtraHeroId,
  spec: HeroVisualSpec,
): number {
  const { u, ink, timeSec, atkPhase, ultCast, bob } = p;
  const mountFill = spec.mountColor ?? spec.secondary;
  const mountTrim = spec.mountAccent ?? spec.glowColor;
  const rearAngle = -atkPhase * 0.18 - ultCast * 0.22;
  const stride = Math.sin(timeSec * 6.5) * u * 0.09 + atkPhase * u * 0.12;

  if (heroId === 'batrider') {
    const hover = Math.sin(timeSec * 5.2) * u * 0.08 - u * 0.12;
    const flap = Math.sin(timeSec * 8.5) * u * 0.2;
    ctx.save();
    ctx.translate(0, hover);
    // Giant leather fiery bat wings
    ctx.fillStyle = mountFill;
    ctx.strokeStyle = mountTrim;
    ctx.lineWidth = ink * 0.9;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * u * 0.12, u * 0.18);
      ctx.lineTo(side * u * 1.08, -u * 0.28 + flap);
      ctx.lineTo(side * u * 0.84, u * 0.34 + flap * 0.4);
      ctx.lineTo(side * u * 0.52, u * 0.26);
      ctx.lineTo(side * u * 0.2, u * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Bat body & horned ears
    ctx.fillStyle = mountFill;
    ctx.strokeStyle = '#090d14';
    ctx.beginPath();
    ctx.ellipse(0, u * 0.32, u * 0.42, u * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(u * 0.36, u * 0.24, u * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = mountTrim;
    ctx.beginPath();
    ctx.arc(u * 0.42, u * 0.21, u * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return -u * 0.16 + hover * 0.6;
  }

  ctx.save();
  ctx.translate(0, u * 0.24);
  ctx.rotate(rearAngle);

  const isCat = heroId === 'luna' || heroId === 'mirana';
  const isToad = heroId === 'snapfire';
  const isStryder = heroId === 'disruptor';

  // Animated 4 mount legs
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  const legPositions = [-0.38, -0.22, 0.22, 0.38];
  legPositions.forEach((lx, idx) => {
    const dir = idx < 2 ? -1 : 1;
    const legLift = idx >= 2 ? -atkPhase * u * 0.16 : 0;
    const swing = (idx % 2 === 0 ? stride : -stride) * 0.65;
    ctx.fillStyle = idx % 2 === 0 ? mountFill : '#1e293b';
    ctx.beginPath();
    ctx.roundRect(
      u * lx + swing * dir - u * 0.06,
      u * 0.1 + legLift,
      u * (isToad ? 0.16 : 0.12),
      u * (isToad ? 0.28 : 0.38),
      u * 0.05,
    );
    ctx.fill();
    ctx.stroke();
  });

  // Tail (panther/lion tail vs steed plume)
  ctx.strokeStyle = mountTrim;
  ctx.lineWidth = Math.max(1.8, u * (isCat ? 0.08 : 0.12));
  ctx.beginPath();
  ctx.moveTo(-u * 0.44, u * 0.02);
  ctx.quadraticCurveTo(-u * 0.78, -u * 0.12 + bob * 1.4, -u * 0.72, u * 0.18);
  ctx.stroke();

  // Mount barrel body
  ctx.fillStyle = mountFill;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.ellipse(0, u * 0.08, u * (isToad ? 0.56 : 0.52), u * (isToad ? 0.28 : 0.23), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Saddle & armor barding accent
  ctx.fillStyle = mountTrim;
  ctx.beginPath();
  ctx.roundRect(-u * 0.22, -u * 0.14, u * 0.44, u * 0.16, u * 0.05);
  ctx.fill();
  ctx.stroke();

  // Mount Neck + Head
  ctx.fillStyle = mountFill;
  ctx.beginPath();
  if (isToad) {
    // Mortimer bulbous fiery lizard head
    ctx.ellipse(u * 0.54, -u * 0.04, u * 0.26, u * 0.2, 0.12, 0, Math.PI * 2);
  } else {
    // Neck + Steed / Panther / Stryder head
    ctx.moveTo(u * 0.3, -u * 0.02);
    ctx.lineTo(u * 0.48, -u * 0.34);
    ctx.lineTo(u * 0.72, -u * 0.22);
    ctx.lineTo(u * 0.52, u * 0.08);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Mount ears / horns / lion mane
  ctx.fillStyle = mountTrim;
  ctx.beginPath();
  if (isStryder) {
    // Disruptor's horned Stryder crest
    ctx.moveTo(u * 0.5, -u * 0.32);
    ctx.lineTo(u * 0.76, -u * 0.48);
    ctx.lineTo(u * 0.6, -u * 0.22);
  } else {
    ctx.moveTo(u * 0.44, -u * 0.32);
    ctx.lineTo(u * 0.48, -u * 0.48);
    ctx.lineTo(u * 0.58, -u * 0.3);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mount glowing eye
  ctx.fillStyle = spec.glowColor;
  ctx.beginPath();
  ctx.arc(u * (isToad ? 0.6 : 0.58), -u * (isToad ? 0.1 : 0.26), u * 0.045, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return -u * 0.22;
}

/**
 * 4-legged quadruped lower torso (Centaur Warrunner, Magnus, Enchantress, Leshrac, Underlord).
 */
function paintHeroQuadrupedBase(
  ctx: CanvasRenderingContext2D,
  p: PaintContext,
  heroId: ExtraHeroId,
  spec: HeroVisualSpec,
): number {
  const { u, ink, timeSec, atkPhase, ultCast } = p;
  const bodyColor = spec.mountColor ?? spec.primary;
  const trimColor = spec.mountAccent ?? spec.secondary;
  const rear = -atkPhase * 0.16 - ultCast * 0.2;
  const trot = Math.sin(timeSec * 6) * u * 0.08 + atkPhase * u * 0.1;

  ctx.save();
  ctx.translate(0, u * 0.28);
  ctx.rotate(rear);

  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  [-0.4, -0.22, 0.2, 0.38].forEach((lx, idx) => {
    const legLift = idx >= 2 ? -atkPhase * u * 0.16 : 0;
    const shift = (idx % 2 === 0 ? trot : -trot) * 0.7;
    ctx.fillStyle = idx % 2 === 0 ? bodyColor : '#1e293b';
    ctx.beginPath();
    ctx.roundRect(u * lx + shift - u * 0.065, u * 0.08 + legLift, u * 0.13, u * 0.38, u * 0.05);
    ctx.fill();
    ctx.stroke();
  });

  // Tail
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = Math.max(1.8, u * 0.09);
  ctx.beginPath();
  ctx.moveTo(-u * 0.46, u * 0.02);
  ctx.quadraticCurveTo(-u * 0.74, -u * 0.08, -u * 0.66, u * 0.18);
  ctx.stroke();

  // Quadruped body barrel
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.ellipse(-u * 0.04, u * 0.08, u * 0.5, u * 0.23, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fawn spots (Enchantress) or Magno-horn plates (Magnus / Underlord / Centaur)
  if (heroId === 'enchantress') {
    ctx.fillStyle = trimColor;
    for (const [sx, sy] of [[-0.24, 0.04], [-0.1, 0.12], [-0.3, 0.14]]) {
      ctx.beginPath();
      ctx.arc(u * sx, u * sy, u * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = Math.max(1.4, u * 0.065);
    ctx.beginPath();
    ctx.arc(-u * 0.04, u * 0.06, u * 0.32, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  }

  ctx.restore();
  return -u * 0.16;
}

/**
 * 6-legged scuttling arachnid/insect base (Broodmother, Sand King, Nyx Assassin, Weaver).
 */
function paintHeroArachnidBody(
  ctx: CanvasRenderingContext2D,
  p: PaintContext,
  heroId: ExtraHeroId,
  spec: HeroVisualSpec,
): number {
  const { u, ink, timeSec, atkPhase, ultCast } = p;
  const carapace = spec.mountColor ?? spec.primary;
  const accent = spec.mountAccent ?? spec.secondary;
  const lunge = atkPhase * u * 0.12;

  ctx.save();
  ctx.translate(lunge, u * 0.24);

  // Scuttling articulated spider/insect legs (3 pairs)
  ctx.strokeStyle = carapace;
  ctx.lineWidth = Math.max(2.2, u * 0.095);
  for (let i = 0; i < 3; i++) {
    const wave = Math.sin(timeSec * 8 + i * 2.1 + atkPhase * 3) * u * 0.09;
    const baseX = (i - 1) * u * 0.22;
    for (const side of [-1, 1]) {
      const kneeX = baseX + side * u * (0.48 + (i === 1 ? 0.12 : 0));
      const kneeY = -u * 0.12 + wave * side;
      const footX = kneeX + side * u * 0.26;
      const footY = u * 0.44 + (i === 2 ? -atkPhase * u * 0.12 : 0);

      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = Math.max(3, u * 0.13);
      ctx.beginPath();
      ctx.moveTo(baseX, u * 0.04);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1.5, u * 0.065);
      ctx.beginPath();
      ctx.moveTo(baseX, u * 0.04);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();
    }
  }

  // Posterior abdomen / Sand King scorpion stinger tail
  if (heroId === 'sand_king') {
    const stingSwing = atkPhase * 0.35 + ultCast * 0.4;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = Math.max(4, u * 0.2);
    ctx.beginPath();
    ctx.moveTo(-u * 0.25, u * 0.04);
    ctx.quadraticCurveTo(-u * 0.72, -u * 0.36, -u * 0.32 + stingSwing * u * 0.5, -u * 0.78);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(2.4, u * 0.12);
    ctx.stroke();

    ctx.fillStyle = spec.glowColor;
    ctx.beginPath();
    ctx.arc(-u * 0.3 + stingSwing * u * 0.5, -u * 0.8, u * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Bulging arachnid abdomen / carapace sac
    ctx.fillStyle = carapace;
    ctx.strokeStyle = accent;
    ctx.lineWidth = ink * 0.9;
    ctx.beginPath();
    ctx.ellipse(-u * 0.36, u * 0.02, u * 0.34, u * 0.24, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Thorax shell
  ctx.fillStyle = spec.primary;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.ellipse(u * 0.06, u * 0.04, u * 0.32, u * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
  return -u * 0.14;
}

/**
 * Sinuous S-curved serpent/naga tail (Medusa, Naga Siren, Slardar, Venomancer, Viper).
 */
function paintHeroSerpentLower(
  ctx: CanvasRenderingContext2D,
  p: PaintContext,
  heroId: ExtraHeroId,
  spec: HeroVisualSpec,
) {
  const { u, ink, timeSec, bob, atkPhase } = p;
  const tailFill = spec.mountColor ?? spec.primary;
  const scaleAccent = spec.mountAccent ?? spec.secondary;
  const slither = Math.sin(timeSec * 4.8 + atkPhase * 2.5) * u * 0.14;

  // Slithering coiled tail segments
  ctx.fillStyle = tailFill;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.22, u * 0.34 + bob);
  ctx.quadraticCurveTo(-u * 0.62 + slither, u * 0.68, -u * 0.18 + slither * 0.6, u * 0.74);
  ctx.quadraticCurveTo(u * 0.32 - slither, u * 0.76, u * 0.42 + slither * 0.4, u * 0.56);
  ctx.quadraticCurveTo(u * 0.2, u * 0.52, u * 0.22, u * 0.34 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shimmering scale stripe along serpent tail
  ctx.strokeStyle = scaleAccent;
  ctx.lineWidth = Math.max(1.3, u * 0.055);
  ctx.beginPath();
  ctx.moveTo(-u * 0.08, u * 0.42 + bob);
  ctx.quadraticCurveTo(-u * 0.3 + slither * 0.7, u * 0.66, u * 0.28 + slither * 0.3, u * 0.62);
  ctx.stroke();

  // Naga Siren / Slardar splayed tail fin at tip
  if (heroId === 'naga_siren' || heroId === 'slardar') {
    ctx.fillStyle = scaleAccent;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink * 0.7;
    ctx.beginPath();
    ctx.moveTo(u * 0.4 + slither * 0.4, u * 0.56);
    ctx.lineTo(u * 0.68 + slither * 0.5, u * 0.42);
    ctx.lineTo(u * 0.62 + slither * 0.5, u * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

/**
 * Full airborne winged form (Jakiro Twin-Head Dragon, Winter Wyvern, Phoenix, Puck, Outworld Destroyer, Visage).
 */
function paintHeroFlyingRig(
  ctx: CanvasRenderingContext2D,
  p: PaintContext,
  heroId: ExtraHeroId,
  spec: HeroVisualSpec,
) {
  const { u, ink, timeSec, recoil, atkPhase, ultCast, localAim } = p;
  const hover = Math.sin(timeSec * 4.5) * u * 0.08 - u * 0.14;
  const scaleFill = spec.mountColor ?? spec.primary;
  const accent = spec.mountAccent ?? spec.secondary;

  ctx.save();
  ctx.translate(0, hover);

  // Sweeping dragon/avian tail beneath hovering body
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = Math.max(3.2, u * 0.16);
  ctx.beginPath();
  ctx.moveTo(-u * 0.16, u * 0.28);
  ctx.quadraticCurveTo(-u * 0.62, u * 0.54, -u * 0.48, u * 0.78);
  ctx.stroke();
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(1.8, u * 0.09);
  ctx.stroke();

  // Expansive flapping wings
  paintHeroWings(ctx, p, scaleFill, accent, 1.15);

  if (heroId === 'jakiro') {
    // Jakiro: Twin-headed Ice & Fire dragon body + dual breath cones on attack!
    ctx.fillStyle = '#1e3a8a';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink;
    ctx.beginPath();
    ctx.ellipse(0, u * 0.12, u * 0.34, u * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ice Neck & Head (left/upper) + Fire Neck & Head (right)
    const heads = [
      { dx: -u * 0.22, dy: -u * 0.42, fill: '#38bdf8', eye: '#e0f2fe', breath: 'rgba(125, 211, 252, 0.7)' },
      { dx: u * 0.22, dy: -u * 0.38, fill: '#ea580c', eye: '#fef08a', breath: 'rgba(251, 146, 60, 0.7)' },
    ];
    for (const h of heads) {
      ctx.strokeStyle = h.fill;
      ctx.lineWidth = Math.max(3, u * 0.18);
      ctx.beginPath();
      ctx.moveTo(0, -u * 0.08);
      ctx.lineTo(h.dx, h.dy);
      ctx.stroke();

      ctx.fillStyle = h.fill;
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = ink * 0.85;
      ctx.beginPath();
      ctx.ellipse(h.dx + u * 0.06, h.dy, u * 0.22, u * 0.16, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = h.eye;
      ctx.beginPath();
      ctx.arc(h.dx + u * 0.12, h.dy - u * 0.03, u * 0.045, 0, Math.PI * 2);
      ctx.fill();

      // Dual Frost + Flame Breath Cone on strike / Macropyre Ult!
      if (recoil > 0.2 || ultCast > 0) {
        const bLen = u * (0.65 + (ultCast + recoil) * 0.45);
        ctx.save();
        ctx.translate(h.dx + u * 0.24, h.dy);
        ctx.rotate(localAim * 0.5);
        ctx.fillStyle = h.breath;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(bLen, -u * 0.18);
        ctx.lineTo(bLen, u * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
    return;
  }

  // Thorax & Head for Phoenix / Winter Wyvern / Puck / OD / Visage
  ctx.fillStyle = spec.primary;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.ellipse(0, u * 0.1, u * 0.3, u * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing arcane/solar chest core
  ctx.fillStyle = spec.glowColor;
  ctx.beginPath();
  ctx.arc(0, u * 0.12, u * (0.14 + atkPhase * 0.05), 0, Math.PI * 2);
  ctx.fill();

  // Head + Crest/Beak/Horns
  ctx.save();
  ctx.translate(0, -u * 0.36);
  ctx.fillStyle = spec.skin;
  ctx.strokeStyle = '#090d14';
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (heroId === 'phoenix') {
    // Solar fire crest & golden beak
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(u * 0.12, -u * 0.04);
    ctx.lineTo(u * 0.38, u * 0.06);
    ctx.lineTo(u * 0.1, u * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Wyvern / OD / Visage / Puck horns/crest
    ctx.fillStyle = accent;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * u * 0.12, -u * 0.14);
      ctx.lineTo(side * u * 0.36, -u * 0.42);
      ctx.lineTo(side * u * 0.22, -u * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.fillStyle = spec.glowColor;
  ctx.beginPath();
  ctx.arc(-u * 0.07, 0, u * 0.048, 0, Math.PI * 2);
  ctx.arc(u * 0.11, 0, u * 0.048, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

/**
 * Dedicated mechanical Dota 2 contraptions (Gyrocopter, Timbersaw, Tinker, Clockwerk, Techies).
 */
function paintHeroMechRig(
  ctx: CanvasRenderingContext2D,
  p: PaintContext,
  heroId: ExtraHeroId,
  spec: HeroVisualSpec,
) {
  const { u, ink, timeSec, bob, recoil, localAim, atkPhase, ultCast } = p;
  const chassis = spec.mountColor ?? spec.primary;
  const trim = spec.mountAccent ?? spec.secondary;

  if (heroId === 'gyrocopter') {
    const hover = Math.sin(timeSec * 5) * u * 0.06 - u * 0.12;
    ctx.save();
    ctx.translate(0, hover);

    // Spinning dual helicopter propeller blades overhead!
    const bladeSpan = Math.max(0.18, Math.abs(Math.cos(timeSec * 22))) * u * 0.88;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(2.2, u * 0.085);
    ctx.beginPath();
    ctx.moveTo(-bladeSpan, -u * 0.72);
    ctx.lineTo(bladeSpan, -u * 0.72);
    ctx.stroke();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = Math.max(1.8, u * 0.075);
    ctx.beginPath();
    ctx.moveTo(0, -u * 0.45);
    ctx.lineTo(0, -u * 0.72);
    ctx.stroke();

    // Brass-red gyro-plane fuselage
    ctx.fillStyle = chassis;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink;
    ctx.beginPath();
    ctx.ellipse(0, u * 0.16, u * 0.56, u * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pilot Aurel in open cockpit wearing glowing blue goggles
    ctx.fillStyle = spec.skin;
    ctx.beginPath();
    ctx.arc(u * 0.04, -u * 0.2, u * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    for (const gx of [-0.04, 0.13]) {
      ctx.beginPath();
      ctx.arc(u * gx, -u * 0.22, u * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Dual Flak/Gatling wing cannon + muzzle flash
    ctx.save();
    ctx.translate(u * 0.34, u * 0.14);
    ctx.rotate(localAim * 0.7);
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(0, -u * 0.08, u * 0.58 - recoil * u * 0.08, u * 0.16, u * 0.04);
    ctx.fill();
    ctx.stroke();
    if (recoil > 0.25) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(u * 0.64, 0, u * 0.16 * recoil, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
    return;
  }

  if (heroId === 'techies') {
    const roll = Math.sin(timeSec * 4) * u * 0.04;
    // Wheeled TNT powder cart
    ctx.fillStyle = chassis;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink;
    ctx.beginPath();
    ctx.roundRect(-u * 0.46, u * 0.08 + bob, u * 0.92, u * 0.44, u * 0.08);
    ctx.fill();
    ctx.stroke();

    // Squee & Spleen peaking out of cart + fizzing lit bomb fuse!
    for (const gx of [-0.18, 0.16]) {
      ctx.fillStyle = spec.skin;
      ctx.beginPath();
      ctx.arc(u * gx, -u * 0.1 + bob, u * 0.19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(u * gx + u * 0.04, -u * 0.12 + bob, u * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lit bomb barrel cannon aiming toward creeps
    ctx.save();
    ctx.translate(u * 0.32, u * 0.12 + bob);
    ctx.rotate(localAim * 0.6 - recoil * 0.18);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(0, -u * 0.12, u * 0.52, u * 0.24, u * 0.06);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(u * 0.14, -u * 0.2, u * (0.08 + Math.sin(timeSec * 16) * 0.03), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Spoked wooden cart wheels
    for (const wx of [-0.3, 0.3]) {
      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = ink * 0.85;
      ctx.beginPath();
      ctx.arc(u * wx + roll, u * 0.56, u * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    return;
  }

  // Articulated Mech Walker legs for Timbersaw, Tinker, Clockwerk
  drawHeroStanceLegs(ctx, p, '#334155', trim, '#94a3b8', { stance: 'wide' });

  // Heavy Mech Chassis / Exo-Harness
  ctx.fillStyle = chassis;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.44, -u * 0.22 + bob, u * 0.88, u * 0.66, u * 0.14);
  ctx.fill();
  ctx.stroke();

  if (heroId === 'tinker') {
    // Twin shoulder-mounted Heat-Seeking Missile pods!
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = trim;
      ctx.lineWidth = ink * 0.8;
      ctx.beginPath();
      ctx.roundRect(side * u * 0.42 - u * 0.12, -u * 0.56 + bob, u * 0.24, u * 0.34, u * 0.05);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(side * u * 0.42, -u * 0.44 + bob, u * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (heroId === 'timbersaw') {
    // Armored roll-cage bars around Rizzrack
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(1.8, u * 0.075);
    ctx.beginPath();
    ctx.arc(0, -u * 0.38 + bob, u * 0.34, Math.PI * 0.95, Math.PI * 2.05);
    ctx.stroke();
  }

  // Keen Pilot / Clockwerk Automaton Helm Head
  ctx.save();
  ctx.translate(0, -u * 0.42 + bob);
  ctx.fillStyle = heroId === 'clockwerk' ? chassis : spec.skin;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing Keen visor/goggles
  ctx.fillStyle = heroId === 'clockwerk' ? '#f59e0b' : '#38bdf8';
  for (const gx of [-0.08, 0.1]) {
    ctx.beginPath();
    ctx.arc(u * gx, -u * 0.02, u * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Mech Weapon Arm: Spinning Sawblade (Timbersaw), Laser Rifle (Tinker), Extending Hookshot (Clockwerk)
  ctx.save();
  ctx.translate(u * 0.36, u * 0.04 + bob);
  ctx.rotate(localAim * 0.75 + atkPhase * 0.25);
  if (heroId === 'timbersaw') {
    const sawR = u * (0.3 + ultCast * 0.08);
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink * 0.85;
    ctx.beginPath();
    ctx.arc(u * 0.32, 0, sawR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = Math.max(1.4, u * 0.06);
    for (let k = 0; k < 4; k++) {
      const a = timeSec * 16 + (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(u * 0.32 - Math.cos(a) * sawR * 0.85, -Math.sin(a) * sawR * 0.85);
      ctx.lineTo(u * 0.32 + Math.cos(a) * sawR * 0.85, Math.sin(a) * sawR * 0.85);
      ctx.stroke();
    }
  } else if (heroId === 'clockwerk') {
    const ext = recoil * u * 0.42;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = Math.max(1.8, u * 0.085);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(u * 0.44 + ext, 0);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(u * 0.44 + ext, -u * 0.14);
    ctx.lineTo(u * 0.68 + ext, 0);
    ctx.lineTo(u * 0.44 + ext, u * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Tinker laser servo-cannon
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(0, -u * 0.08, u * 0.66, u * 0.16, u * 0.04);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(u * 0.68, 0, u * (0.09 + recoil * 0.08), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Dual-character Ogre + Razzil Goblin rider (Alchemist).
 */
function paintHeroDoubleOgre(
  ctx: CanvasRenderingContext2D,
  p: PaintContext,
  spec: HeroVisualSpec,
) {
  const { u, ink, bob, recoil, localAim, swingDir, ultActive, atkPhase } = p;
  const ogreSkin = ultActive ? '#dc2626' : '#d97706';

  drawHeroStanceLegs(ctx, p, '#78350f', spec.secondary, '#a16207', { stance: 'wide' });

  // Green Chemical Rage alchemy vat strapped on Ogre's back
  ctx.fillStyle = '#22c55e';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.85;
  ctx.beginPath();
  ctx.roundRect(-u * 0.56, -u * 0.24 + bob, u * 0.26, u * 0.48, u * 0.08);
  ctx.fill();
  ctx.stroke();

  // Hulking Ogre broad torso
  ctx.fillStyle = ogreSkin;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink;
  ctx.beginPath();
  ctx.roundRect(-u * 0.44, -u * 0.22 + bob, u * 0.88, u * 0.66, u * 0.2);
  ctx.fill();
  ctx.stroke();

  // Ogre head (lower front)
  ctx.fillStyle = ogreSkin;
  ctx.beginPath();
  ctx.arc(u * 0.06, -u * 0.26 + bob, u * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(u * 0.14, -u * 0.29 + bob, u * 0.042, 0, Math.PI * 2);
  ctx.fill();

  // Razzil Darkbrew Goblin perched high on Ogre's shoulders wearing golden alchemy goggles!
  ctx.save();
  ctx.translate(-u * 0.06, -u * 0.6 + bob);
  ctx.fillStyle = '#a855f7';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.8;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pointed goblin ears
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * u * 0.16, -u * 0.02);
    ctx.lineTo(side * u * 0.34, -u * 0.14);
    ctx.lineTo(side * u * 0.18, u * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Bright yellow glowing alchemy goggles
  ctx.fillStyle = '#facc15';
  for (const gx of [-0.07, 0.09]) {
    ctx.beginPath();
    ctx.arc(u * gx, -u * 0.02, u * 0.065, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Heavy swinging Ogre fists / club strikes
  ctx.save();
  ctx.translate(u * 0.36, u * 0.04 + bob);
  ctx.rotate(localAim * 0.5 + swingDir * (-0.75 + (1 - recoil) * 1.6) + atkPhase * 0.2);
  ctx.fillStyle = ogreSkin;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = ink * 0.9;
  ctx.beginPath();
  ctx.roundRect(0, -u * 0.13, u * 0.52, u * 0.26, u * 0.09);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Parameterized Valve-inspired stylized Dota 2 hero renderer for all 117 roster heroes.
 * Switches faithfully across all 8 HeroBodyForm silhouettes and animates weapons, limbs, wings & ult casts.
 */
function paintParameterizedDotaHero(
  ctx: CanvasRenderingContext2D,
  p: PaintContext,
  heroId: ExtraHeroId,
  spec: HeroVisualSpec,
) {
  const { u, recoil, level, timeSec, localAim, ink, bob, ultActive, isParagon, atkPhase, swingDir, ultCast } = p;
  const traits = getHeroPortraitTraits(heroId, spec, 'universal');
  const reach = atkPhase * u * 0.22;
  const primary = ultActive ? spec.glowColor : spec.primary;
  const secondary = isParagon ? '#fde047' : spec.secondary;
  const form = spec.form ?? 'biped';

  // Special full-entity wisp hero (Io)
  if (traits.facial === 'wisp_star') {
    const pulse = 1 + Math.sin(timeSec * 6) * 0.08 + atkPhase * 0.14;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.beginPath();
    ctx.arc(0, -u * 0.1 + bob, u * 0.58 * pulse, 0, Math.PI * 2);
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
      const a = timeSec * (3.2 + ultCast * 4) + (k * Math.PI * 2) / 3;
      const sx = Math.cos(a) * u * 0.68;
      const sy = -u * 0.1 + bob + Math.sin(a) * u * 0.42;
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.arc(sx, sy, u * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // Dedicated Flying & Mech Walker & Double Ogre complete rigs
  if (form === 'flying') {
    paintHeroFlyingRig(ctx, p, heroId, spec);
    return;
  }
  if (form === 'mech_walker') {
    paintHeroMechRig(ctx, p, heroId, spec);
    return;
  }
  if (form === 'double_ogre') {
    paintHeroDoubleOgre(ctx, p, spec);
    return;
  }

  // Non-biped lower mounts / quadrupeds / arachnids / serpents
  let riderYOffset = 0;
  if (form === 'mounted') {
    riderYOffset = paintHeroMountBase(ctx, p, heroId, spec);
  } else if (form === 'quadruped') {
    riderYOffset = paintHeroQuadrupedBase(ctx, p, heroId, spec);
  } else if (form === 'arachnid') {
    riderYOffset = paintHeroArachnidBody(ctx, p, heroId, spec);
  }

  ctx.save();
  ctx.translate(0, riderYOffset);

  // Winged / Cloaked backs for bipeds, mounted riders, or Viper (serpent+wings)
  if (spec.hasWings) {
    paintHeroWings(ctx, p, spec.cloak ?? primary, secondary);
  } else if (spec.cloak) {
    paintHeroCloak(ctx, p, spec.cloak);
  }

  // Lower stance for biped / serpent forms
  if (form === 'serpent') {
    paintHeroSerpentLower(ctx, p, heroId, spec);
  } else if (form === 'biped') {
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
        ctx.strokeStyle = spec.glowColor;
        ctx.lineWidth = Math.max(1.3, u * 0.055);
        ctx.beginPath();
        ctx.ellipse(0, u * 0.08 + bob, u * 0.68, u * 0.22, -0.22 + Math.sin(timeSec * 2) * 0.1, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (spec.body === 'mage') {
      drawHeroStanceLegs(ctx, p, '#1e293b', secondary, undefined, { stance: 'hover' });
      ctx.fillStyle = primary;
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = ink * 0.92;
      ctx.beginPath();
      ctx.moveTo(-u * 0.28, -u * 0.12 + bob);
      ctx.lineTo(u * 0.28, -u * 0.12 + bob);
      ctx.lineTo(u * 0.42, u * 0.7);
      ctx.lineTo(-u * 0.42, u * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      const stance =
        spec.weapon === 'dual_blades' || spec.weapon === 'claws' || spec.weapon === 'rifle'
          ? 'crouch'
          : spec.body === 'knight' || spec.body === 'beast'
            ? 'wide'
            : 'standard';
      drawHeroStanceLegs(
        ctx,
        p,
        '#1e293b',
        level >= 2 ? secondary : '#090d14',
        secondary,
        { stance },
      );
    }
  }

  // Torso lean into melee/cast strikes
  ctx.save();
  ctx.rotate(atkPhase * 0.12 * swingDir - ultCast * 0.08);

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

  // Signature torso detail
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

  // Pauldrons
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

  // Shield on left arm
  if (spec.hasShield) {
    ctx.fillStyle = secondary;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = ink * 0.9;
    ctx.beginPath();
    ctx.ellipse(-u * 0.42, u * 0.12 + bob, u * 0.16, u * 0.28, 0.1 - atkPhase * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = spec.glowColor;
    ctx.beginPath();
    ctx.arc(-u * 0.42, u * 0.12 + bob, u * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head & Headgear (dual_heads for Ogre Magi!)
  ctx.save();
  ctx.translate(0, -u * 0.42 + bob);

  if (traits.facial === 'dual_heads' || traits.facial === 'twin_dragon') {
    const heads = [
      { ox: -u * 0.16, skin: spec.skin, eye: '#fef08a', horn: true },
      { ox: u * 0.16, skin: spec.skin, eye: '#fde047', horn: false },
    ];
    for (const hObj of heads) {
      ctx.fillStyle = hObj.skin;
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = ink * 0.9;
      ctx.beginPath();
      ctx.arc(hObj.ox, 0, u * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (hObj.horn) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(hObj.ox - u * 0.05, -u * 0.18);
        ctx.lineTo(hObj.ox, -u * 0.36);
        ctx.lineTo(hObj.ox + u * 0.06, -u * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = hObj.eye;
      ctx.beginPath();
      ctx.arc(hObj.ox - u * 0.05, 0, u * 0.04, 0, Math.PI * 2);
      ctx.arc(hObj.ox + u * 0.07, 0, u * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else {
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
        const wriggle = Math.sin(timeSec * 7 + ang * 3) * 0.16;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * u * 0.2, Math.sin(ang) * u * 0.2);
        ctx.lineTo(Math.cos(ang + wriggle) * u * 0.44, Math.sin(ang + wriggle) * u * 0.44);
        ctx.stroke();
      }
    }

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

    if (traits.facial !== 'void_faceless') {
      const eyeY = traits.facial === 'frog_bard' ? -u * 0.16 : u * 0.02;
      ctx.fillStyle = traits.facial === 'frog_bard' ? '#fde047' : spec.glowColor;
      for (const ex of [-0.08, 0.1]) {
        ctx.beginPath();
        ctx.ellipse(u * ex, eyeY, u * 0.055, u * 0.036, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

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

  // Weapon swing ribbon for melee heroes on active strike
  const isMeleeWeapon =
    spec.weapon === 'axe' ||
    spec.weapon === 'greatsword' ||
    spec.weapon === 'sword' ||
    spec.weapon === 'dual_blades' ||
    spec.weapon === 'hammer' ||
    spec.weapon === 'anchor' ||
    spec.weapon === 'flail' ||
    spec.weapon === 'claws' ||
    spec.weapon === 'scythe' ||
    spec.weapon === 'hook';

  if (isMeleeWeapon && recoil > 0.16) {
    ctx.strokeStyle = spec.glowColor;
    ctx.lineWidth = Math.max(1.8, u * 0.09 * recoil);
    ctx.beginPath();
    ctx.arc(u * 0.28, u * 0.04 + bob, u * 0.92, localAim - 0.72, localAim + 0.72);
    ctx.stroke();
  }

  // Right Aiming Arm & Iconic Animated Weapon
  const meleeSwing = isMeleeWeapon && recoil > 0.02 ? swingDir * (-1.1 + (1 - recoil) * 2.2) : 0;
  const castLift = !isMeleeWeapon && ultCast > 0 ? -ultCast * 0.45 : 0;

  ctx.save();
  ctx.translate(u * 0.28 + reach, u * 0.04 + bob);
  ctx.rotate(localAim + meleeSwing + castLift + recoil * 0.2);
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
        ctx.arc(u * 0.12, -u * 0.68, u * (0.14 + recoil * 0.06 + ultCast * 0.06), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'bow': {
      const pull = (recoil > 0.65 ? (1 - recoil) * 0.3 : 0.65) * u * 0.16;
      ctx.strokeStyle = spec.weaponColor;
      ctx.lineWidth = Math.max(1.8, u * 0.09);
      ctx.beginPath();
      ctx.arc(u * 0.06, -u * 0.04, u * 0.44, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(1, u * 0.035);
      ctx.beginPath();
      ctx.moveTo(u * 0.13, -u * 0.47);
      ctx.lineTo(u * 0.13 - pull, -u * 0.04);
      ctx.lineTo(u * 0.13, u * 0.39);
      ctx.stroke();
      break;
    }
    case 'rifle':
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-u * 0.08 - recoil * u * 0.12, -u * 0.06, u * 0.72, u * 0.14, u * 0.04);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = spec.glowColor;
      ctx.beginPath();
      ctx.arc(u * 0.64 - recoil * u * 0.12, 0, u * (0.065 + recoil * 0.08), 0, Math.PI * 2);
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
      ctx.roundRect(0, -u * 0.56 - recoil * u * 0.18, u * 0.075, u * 1.12, u * 0.03);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = spec.weaponColor;
      ctx.beginPath();
      ctx.moveTo(u * 0.038, -u * 0.82 - recoil * u * 0.18);
      ctx.lineTo(u * 0.14, -u * 0.54 - recoil * u * 0.18);
      ctx.lineTo(-u * 0.06, -u * 0.54 - recoil * u * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'hook':
      ctx.strokeStyle = spec.weaponColor;
      ctx.lineWidth = Math.max(1.8, u * 0.09);
      ctx.beginPath();
      ctx.arc(u * 0.22 + recoil * u * 0.24, -u * 0.18, u * 0.24, Math.PI * 0.6, Math.PI * 2.15);
      ctx.stroke();
      break;
    case 'flail':
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = Math.max(1.4, u * 0.055);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(u * 0.34 + recoil * u * 0.16, -u * 0.34);
      ctx.stroke();
      ctx.fillStyle = spec.glowColor;
      ctx.beginPath();
      ctx.arc(u * 0.36 + recoil * u * 0.16, -u * 0.36, u * 0.14, 0, Math.PI * 2);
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
        ctx.lineTo(u * 0.44 + recoil * u * 0.1, u * (cy - 0.04));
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
      ctx.arc(u * 0.26, -u * 0.08, u * (0.16 + recoil * 0.06 + ultCast * 0.06), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
  }

  ctx.restore(); // end weapon arm
  ctx.restore(); // end torso lean
  ctx.restore(); // end rider/form Y offset
}
