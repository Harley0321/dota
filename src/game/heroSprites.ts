import type { HeroId } from './types';

export interface HeroSpriteDrawOptions {
  heroId: HeroId;
  u: number; // unit radius (~tileSize * 0.44)
  recoil: number; // 0..1 attack decay
  level: 1 | 2 | 3;
  timeSec: number;
  glyphActive: boolean;
}

export function paintDotaHero(
  ctx: CanvasRenderingContext2D,
  opts: HeroSpriteDrawOptions,
) {
  const { heroId, u, recoil, level, timeSec, glyphActive } = opts;
  const levelScale = level === 1 ? 1 : level === 2 ? 1.07 : 1.14;

  ctx.save();
  ctx.scale(levelScale, levelScale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Glyph Overcharge emerald aura beneath hero
  if (glyphActive) {
    const pulse = 0.88 + Math.sin(timeSec * 8) * 0.12;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
    ctx.lineWidth = Math.max(1.5, u * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, u * 1.15 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  switch (heroId) {
    case 'storm_knight':
      paintStormKnight(ctx, u, recoil, level, timeSec);
      break;
    case 'flame_weaver':
      paintFlameWeaver(ctx, u, recoil, level, timeSec);
      break;
    case 'frost_ranger':
      paintFrostRanger(ctx, u, recoil, level, timeSec);
      break;
    case 'earthwarden':
      paintEarthwarden(ctx, u, recoil, level, timeSec);
      break;
    case 'juggernaut':
      paintJuggernaut(ctx, u, recoil, level, timeSec);
      break;
    case 'crystal_maiden':
      paintCrystalMaiden(ctx, u, recoil, level, timeSec);
      break;
    case 'sniper':
      paintSniper(ctx, u, recoil, level, timeSec);
      break;
    case 'zeus':
      paintZeus(ctx, u, recoil, level, timeSec);
      break;
    case 'phantom_assassin':
      paintPhantomAssassin(ctx, u, recoil, level, timeSec);
      break;
    case 'invoker':
      paintInvoker(ctx, u, recoil, level, timeSec);
      break;
  }

  ctx.restore();
}

function paintStormKnight(
  ctx: CanvasRenderingContext2D,
  u: number,
  recoil: number,
  level: 1 | 2 | 3,
  timeSec: number,
) {
  const flutter = Math.sin(timeSec * 3.4) * u * 0.06;

  // Flowing crimson Rogue Knight war-cape
  ctx.fillStyle = '#7f1d1d';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.3, u * 0.08);
  ctx.beginPath();
  ctx.moveTo(-u * 0.1, -u * 0.56);
  ctx.quadraticCurveTo(-u * 0.95, -u * 0.45 + flutter, -u * 1.02, 0);
  ctx.quadraticCurveTo(-u * 0.95, u * 0.45 - flutter, -u * 0.1, u * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Outcast Blade greatsword sweeping in cleave arc on attack
  const cleaveAngle = -0.45 + recoil * 1.45;
  ctx.save();
  ctx.translate(u * 0.12, u * 0.42);
  ctx.rotate(cleaveAngle);

  // Blade shadow / steel body
  ctx.fillStyle = level >= 3 ? '#dbeafe' : '#cbd5e1';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.2, u * 0.075);
  ctx.beginPath();
  ctx.moveTo(u * 0.18, -u * 0.13);
  ctx.lineTo(u * 1.32, -u * 0.16);
  ctx.lineTo(u * 1.54, 0);
  ctx.lineTo(u * 1.32, u * 0.16);
  ctx.lineTo(u * 0.18, u * 0.13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing azure rune core down blade center
  ctx.strokeStyle = level >= 2 ? '#38bdf8' : '#60a5fa';
  ctx.lineWidth = Math.max(1.3, u * 0.085);
  ctx.beginPath();
  ctx.moveTo(u * 0.28, 0);
  ctx.lineTo(u * 1.28, 0);
  ctx.stroke();

  // Golden crossguard
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#09090b';
  ctx.beginPath();
  ctx.roundRect(u * 0.06, -u * 0.28, u * 0.14, u * 0.56, u * 0.04);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Heavy cobalt chest & pauldrons
  ctx.fillStyle = '#1e3a8a';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.5, u * 0.09);
  ctx.beginPath();
  ctx.ellipse(-u * 0.06, 0, u * 0.62, u * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Asymmetric Vigil armor pauldrons with gold trim
  for (const side of [-1, 1]) {
    ctx.fillStyle = level >= 2 ? '#2563eb' : '#1d4ed8';
    ctx.strokeStyle = level >= 2 ? '#fbbf24' : '#94a3b8';
    ctx.lineWidth = Math.max(1.2, u * 0.07);
    ctx.beginPath();
    ctx.moveTo(-u * 0.28, side * u * 0.36);
    ctx.lineTo(u * 0.24, side * u * 0.42);
    ctx.lineTo(u * 0.18, side * u * 0.88);
    ctx.lineTo(-u * 0.36, side * u * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Storm Hammer gauntlet (left hand thrusting forward on recoil)
  ctx.fillStyle = '#60a5fa';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.1, u * 0.07);
  ctx.beginPath();
  ctx.arc(u * (0.48 + recoil * 0.22), -u * 0.42, u * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Horned Vigil helm
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.3, u * 0.08);
  ctx.beginPath();
  ctx.arc(u * 0.14, 0, u * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Twin sweeping steel horns
  ctx.fillStyle = level >= 3 ? '#fde68a' : '#e2e8f0';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(u * 0.12, side * u * 0.24);
    ctx.quadraticCurveTo(u * 0.48, side * u * 0.56, u * 0.02, side * u * 0.78);
    ctx.quadraticCurveTo(u * 0.14, side * u * 0.46, -u * 0.04, side * u * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Glowing cyan visor slit
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = Math.max(1.5, u * 0.09);
  ctx.beginPath();
  ctx.moveTo(u * 0.36, -u * 0.16);
  ctx.lineTo(u * 0.42, 0);
  ctx.lineTo(u * 0.36, u * 0.16);
  ctx.stroke();
}

function paintFlameWeaver(
  ctx: CanvasRenderingContext2D,
  u: number,
  recoil: number,
  level: 1 | 2 | 3,
  timeSec: number,
) {
  const flicker = Math.sin(timeSec * 9.5) * 0.12;
  const reach = recoil * 0.32 * u;

  // Flowing crimson-gold Slayer mantle
  ctx.fillStyle = '#991b1b';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.3, u * 0.08);
  ctx.beginPath();
  ctx.moveTo(u * 0.14, -u * 0.52);
  ctx.quadraticCurveTo(-u * 0.9, -u * 0.62, -u * 1.05, 0);
  ctx.quadraticCurveTo(-u * 0.9, u * 0.62, u * 0.14, u * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold embroidered shoulder arc
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = Math.max(1.2, u * 0.075);
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.56, Math.PI * 0.65, Math.PI * 1.35);
  ctx.stroke();

  // Twin casting arms & solar fireballs
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = Math.max(2.2, u * 0.18);
    ctx.beginPath();
    ctx.moveTo(u * 0.1, side * u * 0.36);
    ctx.lineTo(u * 0.62 + reach, side * u * 0.44);
    ctx.stroke();

    // Orbiting / surging solar flame orb
    const orbX = u * 0.72 + reach;
    const orbY = side * u * 0.44;
    const orbR = u * (0.24 + (level - 1) * 0.03 + flicker * 0.12);

    ctx.fillStyle = 'rgba(249, 115, 22, 0.4)';
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(orbX + u * 0.04, orbY, orbR * 0.48, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crimson bodice
  ctx.fillStyle = '#b91c1c';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.3, u * 0.08);
  ctx.beginPath();
  ctx.ellipse(0, 0, u * 0.48, u * 0.54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fiery hair halo trailing backward
  ctx.fillStyle = '#f97316';
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = Math.max(1, u * 0.06);
  ctx.beginPath();
  ctx.moveTo(u * 0.2, -u * 0.32);
  ctx.quadraticCurveTo(-u * 0.45, -u * 0.45, -u * 0.78, -u * 0.14 + flicker * u);
  ctx.lineTo(-u * 0.52, 0);
  ctx.lineTo(-u * 0.78, u * 0.14 - flicker * u);
  ctx.quadraticCurveTo(-u * 0.45, u * 0.45, u * 0.2, u * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crown / head
  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(u * 0.14, 0, u * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden Flame Tiara & glowing eyes
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = Math.max(1.4, u * 0.08);
  ctx.beginPath();
  ctx.arc(u * 0.16, 0, u * 0.28, -0.9, 0.9);
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(u * 0.3, -u * 0.09, u * 0.065, 0, Math.PI * 2);
  ctx.arc(u * 0.3, u * 0.09, u * 0.065, 0, Math.PI * 2);
  ctx.fill();
}

function paintFrostRanger(
  ctx: CanvasRenderingContext2D,
  u: number,
  recoil: number,
  level: 1 | 2 | 3,
  timeSec: number,
) {
  const cloakWave = Math.sin(timeSec * 4.2) * u * 0.05;

  // Midnight-indigo Drow Ranger cloak
  ctx.fillStyle = '#1e1b4b';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.3, u * 0.08);
  ctx.beginPath();
  ctx.moveTo(u * 0.08, -u * 0.54);
  ctx.quadraticCurveTo(-u * 0.88, -u * 0.48 + cloakWave, -u * 1.0, 0);
  ctx.quadraticCurveTo(-u * 0.88, u * 0.48 - cloakWave, u * 0.08, u * 0.54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Quiver of frost arrows on back
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#09090b';
  ctx.beginPath();
  ctx.roundRect(-u * 0.58, -u * 0.42, u * 0.28, u * 0.52, u * 0.06);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.arc(-u * 0.48, -u * 0.36, u * 0.06, 0, Math.PI * 2);
  ctx.arc(-u * 0.38, -u * 0.32, u * 0.06, 0, Math.PI * 2);
  ctx.fill();

  // Crystalline Ice Bow held forward (+X)
  const drawPull = Math.max(0, 1 - recoil) * u * 0.18;
  ctx.save();
  ctx.translate(u * 0.34, 0);

  // Bow limbs
  ctx.strokeStyle = level >= 2 ? '#67e8f9' : '#22d3ee';
  ctx.lineWidth = Math.max(2.2, u * 0.13);
  ctx.beginPath();
  ctx.moveTo(-u * 0.05, -u * 0.78);
  ctx.quadraticCurveTo(u * 0.55, 0, -u * 0.05, u * 0.78);
  ctx.stroke();

  // Bowstring
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = Math.max(1, u * 0.05);
  ctx.beginPath();
  ctx.moveTo(-u * 0.05, -u * 0.76);
  ctx.lineTo(-u * 0.16 - drawPull, 0);
  ctx.lineTo(-u * 0.05, u * 0.76);
  ctx.stroke();

  // Nocked Frost Arrow
  ctx.strokeStyle = '#cffafe';
  ctx.lineWidth = Math.max(1.4, u * 0.075);
  ctx.beginPath();
  ctx.moveTo(-u * 0.16 - drawPull, 0);
  ctx.lineTo(u * 0.72 + recoil * u * 0.18, 0);
  ctx.stroke();
  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.moveTo(u * 0.82 + recoil * u * 0.18, 0);
  ctx.lineTo(u * 0.62 + recoil * u * 0.18, -u * 0.11);
  ctx.lineTo(u * 0.62 + recoil * u * 0.18, u * 0.11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Ranger shoulders & leather armor
  ctx.fillStyle = '#312e81';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.3, u * 0.08);
  ctx.beginPath();
  ctx.ellipse(-u * 0.04, 0, u * 0.46, u * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pointed Ranger Cowl / Hood
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = Math.max(1.2, u * 0.07);
  ctx.beginPath();
  ctx.moveTo(u * 0.44, 0);
  ctx.lineTo(u * 0.06, -u * 0.34);
  ctx.lineTo(-u * 0.34, 0);
  ctx.lineTo(u * 0.06, u * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing frost eyes beneath cowl
  ctx.fillStyle = '#a5f3fc';
  ctx.beginPath();
  ctx.arc(u * 0.25, -u * 0.09, u * 0.06, 0, Math.PI * 2);
  ctx.arc(u * 0.25, u * 0.09, u * 0.06, 0, Math.PI * 2);
  ctx.fill();
}

function paintEarthwarden(
  ctx: CanvasRenderingContext2D,
  u: number,
  recoil: number,
  level: 1 | 2 | 3,
  timeSec: number,
) {
  const magmaGlow = 0.65 + Math.sin(timeSec * 4.5) * 0.35;

  // Colossal carved stone Enchant Totem slamming forward on recoil
  const slamAngle = -0.3 + recoil * 1.15;
  ctx.save();
  ctx.translate(u * 0.06, u * 0.48);
  ctx.rotate(slamAngle);

  // Heavy obsidian-stone Totem pillar
  ctx.fillStyle = '#44403c';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.4, u * 0.085);
  ctx.beginPath();
  ctx.roundRect(-u * 0.2, -u * 0.22, u * 1.48, u * 0.44, u * 0.09);
  ctx.fill();
  ctx.stroke();

  // Carved glowing amber runes along the Totem
  ctx.strokeStyle = `rgba(251, 191, 36, ${magmaGlow})`;
  ctx.lineWidth = Math.max(1.4, u * 0.08);
  ctx.beginPath();
  ctx.moveTo(u * 0.15, 0);
  ctx.lineTo(u * 1.08, 0);
  ctx.moveTo(u * 0.62, -u * 0.13);
  ctx.lineTo(u * 0.62, u * 0.13);
  ctx.stroke();
  ctx.restore();

  // Broad armored Earthshaker torso
  ctx.fillStyle = '#451a03';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.6, u * 0.095);
  ctx.beginPath();
  ctx.ellipse(-u * 0.08, 0, u * 0.68, u * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bronze & amber seismic shoulder plates
  for (const side of [-1, 1]) {
    ctx.fillStyle = level >= 2 ? '#b45309' : '#78350f';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = Math.max(1.2, u * 0.07);
    ctx.beginPath();
    ctx.ellipse(-u * 0.06, side * u * 0.62, u * 0.38, u * 0.26, side * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Molten fissure along spine
  ctx.strokeStyle = `rgba(245, 158, 11, ${magmaGlow})`;
  ctx.lineWidth = Math.max(1.5, u * 0.085);
  ctx.beginPath();
  ctx.moveTo(-u * 0.56, 0);
  ctx.lineTo(-u * 0.12, 0);
  ctx.stroke();

  // Rugged horned brow / head
  ctx.fillStyle = '#292524';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.4, u * 0.08);
  ctx.beginPath();
  ctx.arc(u * 0.22, 0, u * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sweeping bull horns
  ctx.fillStyle = '#fef3c7';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(u * 0.18, side * u * 0.24);
    ctx.quadraticCurveTo(u * 0.62, side * u * 0.58, u * 0.42, side * u * 0.88);
    ctx.quadraticCurveTo(u * 0.38, side * u * 0.52, u * 0.04, side * u * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Amber glowing eyes
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(u * 0.42, -u * 0.12, u * 0.075, 0, Math.PI * 2);
  ctx.arc(u * 0.42, u * 0.12, u * 0.075, 0, Math.PI * 2);
  ctx.fill();
}

function paintJuggernaut(
  ctx: CanvasRenderingContext2D,
  u: number,
  recoil: number,
  level: 1 | 2 | 3,
  timeSec: number,
) {
  const sashSway = Math.sin(timeSec * 4.5) * u * 0.06;

  // Flowing crimson-dark ronin sash
  ctx.fillStyle = '#7f1d1d';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.2, u * 0.075);
  ctx.beginPath();
  ctx.moveTo(-u * 0.1, -u * 0.45);
  ctx.quadraticCurveTo(-u * 0.85, -u * 0.35 + sashSway, -u * 0.96, 0);
  ctx.quadraticCurveTo(-u * 0.85, u * 0.35 - sashSway, -u * 0.1, u * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Curved katana / odachi sweeping forward in Blade Dance arc
  const slashAngle = -0.55 + recoil * 1.65;
  ctx.save();
  ctx.translate(u * 0.14, u * 0.38);
  ctx.rotate(slashAngle);

  ctx.strokeStyle = level >= 2 ? '#fb7185' : '#f43f5e';
  ctx.lineWidth = Math.max(2.2, u * 0.13);
  ctx.beginPath();
  ctx.moveTo(u * 0.1, 0);
  ctx.quadraticCurveTo(u * 0.78, -u * 0.16, u * 1.42, -u * 0.04);
  ctx.stroke();

  ctx.strokeStyle = '#fff1f2';
  ctx.lineWidth = Math.max(1.1, u * 0.065);
  ctx.beginPath();
  ctx.moveTo(u * 0.16, 0);
  ctx.quadraticCurveTo(u * 0.78, -u * 0.14, u * 1.38, -u * 0.04);
  ctx.stroke();

  // Brass katana tsuba guard
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.roundRect(u * 0.02, -u * 0.18, u * 0.1, u * 0.36, u * 0.03);
  ctx.fill();
  ctx.restore();

  // Layered samurai crimson & gold pauldrons
  ctx.fillStyle = '#991b1b';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = Math.max(1.2, u * 0.07);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(-u * 0.25, side * u * 0.34, u * 0.48, side * u * 0.38, u * 0.08);
    ctx.fill();
    ctx.stroke();
  }

  // Muscular torso
  ctx.fillStyle = '#450a0a';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.3, u * 0.08);
  ctx.beginPath();
  ctx.ellipse(-u * 0.04, 0, u * 0.48, u * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hood + iconic white-and-crimson ceramic Yurnero mask
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.arc(u * 0.08, 0, u * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(u * 0.22, 0, u * 0.29, -Math.PI * 0.55, Math.PI * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crimson tribal mask markings & eye slits
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = Math.max(1.3, u * 0.075);
  ctx.beginPath();
  ctx.moveTo(u * 0.28, -u * 0.18);
  ctx.lineTo(u * 0.42, -u * 0.08);
  ctx.moveTo(u * 0.28, u * 0.18);
  ctx.lineTo(u * 0.42, u * 0.08);
  ctx.stroke();

  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.arc(u * 0.34, -u * 0.09, u * 0.055, 0, Math.PI * 2);
  ctx.arc(u * 0.34, u * 0.09, u * 0.055, 0, Math.PI * 2);
  ctx.fill();
}

function paintCrystalMaiden(
  ctx: CanvasRenderingContext2D,
  u: number,
  recoil: number,
  level: 1 | 2 | 3,
  timeSec: number,
) {
  const pulse = 0.8 + Math.sin(timeSec * 4) * 0.2;
  const reach = recoil * u * 0.22;

  // Flowing sapphire winter cloak with fur hem
  ctx.fillStyle = '#1d4ed8';
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = Math.max(1.4, u * 0.085);
  ctx.beginPath();
  ctx.moveTo(u * 0.1, -u * 0.52);
  ctx.quadraticCurveTo(-u * 0.9, -u * 0.58, -u * 1.02, 0);
  ctx.quadraticCurveTo(-u * 0.9, u * 0.58, u * 0.1, u * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Snowflake Crystal Ice Staff held forward
  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = Math.max(1.8, u * 0.1);
  ctx.beginPath();
  ctx.moveTo(-u * 0.25, u * 0.38);
  ctx.lineTo(u * 0.88 + reach, u * 0.24);
  ctx.stroke();

  // Glowing snowflake crystal tip
  const tipX = u * 0.92 + reach;
  const tipY = u * 0.24;
  ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
  ctx.beginPath();
  ctx.arc(tipX, tipY, u * (0.3 + level * 0.03) * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = Math.max(1.3, u * 0.075);
  for (let a = 0; a < 3; a++) {
    const ang = (a * Math.PI) / 3 + timeSec * 0.9;
    const r = u * 0.22;
    ctx.beginPath();
    ctx.moveTo(tipX - Math.cos(ang) * r, tipY - Math.sin(ang) * r);
    ctx.lineTo(tipX + Math.cos(ang) * r, tipY + Math.sin(ang) * r);
    ctx.stroke();
  }

  // Winter robe shoulders
  ctx.fillStyle = '#2563eb';
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = Math.max(1.2, u * 0.07);
  ctx.beginPath();
  ctx.ellipse(0, 0, u * 0.44, u * 0.54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden blonde twin braids
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = Math.max(1, u * 0.055);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(-u * 0.12, side * u * 0.32, u * 0.28, u * 0.11, side * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Fur-trimmed frost hood & face
  ctx.fillStyle = '#1e40af';
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = Math.max(1.5, u * 0.085);
  ctx.beginPath();
  ctx.arc(u * 0.1, 0, u * 0.33, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fed7aa';
  ctx.beginPath();
  ctx.arc(u * 0.2, 0, u * 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(u * 0.28, -u * 0.07, u * 0.055, 0, Math.PI * 2);
  ctx.arc(u * 0.28, u * 0.07, u * 0.055, 0, Math.PI * 2);
  ctx.fill();
}

function paintSniper(
  ctx: CanvasRenderingContext2D,
  u: number,
  recoil: number,
  level: 1 | 2 | 3,
  _timeSec: number,
) {
  const kickBack = recoil * u * 0.18;

  // Oversized scoped Keen long rifle
  ctx.save();
  ctx.translate(-kickBack, u * 0.16);

  // Wooden stock & brass receiver
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.2, u * 0.07);
  ctx.beginPath();
  ctx.roundRect(-u * 0.2, -u * 0.1, u * 0.85, u * 0.2, u * 0.05);
  ctx.fill();
  ctx.stroke();

  // Long steel barrel
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.roundRect(u * 0.55, -u * 0.055, u * 0.92, u * 0.11, u * 0.03);
  ctx.fill();
  ctx.stroke();

  // Brass scope
  ctx.fillStyle = level >= 2 ? '#fbbf24' : '#d97706';
  ctx.beginPath();
  ctx.roundRect(u * 0.24, -u * 0.14, u * 0.44, u * 0.12, u * 0.04);
  ctx.fill();
  ctx.stroke();

  // Muzzle flash on shot recoil
  if (recoil > 0.35) {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(u * 1.52, 0, u * 0.22 * recoil, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Explorer tan cloak & leather bandolier
  ctx.fillStyle = '#713f12';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.3, u * 0.08);
  ctx.beginPath();
  ctx.ellipse(-u * 0.08, 0, u * 0.46, u * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Olive-tan Keen hood
  ctx.fillStyle = '#854d0e';
  ctx.beginPath();
  ctx.arc(u * 0.06, 0, u * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // White-gray Keen beard
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(u * 0.26, 0, u * 0.18, -0.9, 0.9);
  ctx.fill();

  // Iconic glowing crimson brass goggles
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = Math.max(1.2, u * 0.07);
    ctx.beginPath();
    ctx.arc(u * 0.28, side * u * 0.12, u * 0.105, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function paintZeus(
  ctx: CanvasRenderingContext2D,
  u: number,
  recoil: number,
  level: 1 | 2 | 3,
  timeSec: number,
) {
  const crackle = Math.sin(timeSec * 14) * u * 0.06;
  const reach = recoil * u * 0.26;

  // Royal blue & gold divine cape
  ctx.fillStyle = '#1e3a8a';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = Math.max(1.2, u * 0.07);
  ctx.beginPath();
  ctx.moveTo(u * 0.1, -u * 0.52);
  ctx.quadraticCurveTo(-u * 0.88, -u * 0.54, -u * 0.98, 0);
  ctx.quadraticCurveTo(-u * 0.88, u * 0.54, u * 0.1, u * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bare muscular hands channeling crackling Arc Lightning
  for (const side of [-1, 1]) {
    const hx = u * 0.62 + reach;
    const hy = side * u * 0.4;
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = Math.max(1.6, u * 0.09);
    ctx.beginPath();
    ctx.moveTo(u * 0.12, side * u * 0.34);
    ctx.lineTo(hx * 0.72, hy + crackle * side);
    ctx.lineTo(hx, hy);
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(hx, hy, u * (0.15 + (level - 1) * 0.025 + recoil * 0.08), 0, Math.PI * 2);
    ctx.fill();
  }

  // Royal blue Greek battle tunic & bronze-gold pauldron
  ctx.fillStyle = '#1d4ed8';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.3, u * 0.08);
  ctx.beginPath();
  ctx.ellipse(-u * 0.04, 0, u * 0.5, u * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#fef08a';
  ctx.beginPath();
  ctx.ellipse(-u * 0.04, -u * 0.44, u * 0.3, u * 0.2, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Silver-white hair/beard & golden laurel crown
  ctx.fillStyle = '#f1f5f9';
  ctx.strokeStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(u * 0.14, 0, u * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = Math.max(1.5, u * 0.085);
  ctx.beginPath();
  ctx.arc(u * 0.14, 0, u * 0.31, -1.2, 1.2);
  ctx.stroke();

  // Electric cyan eyes
  ctx.fillStyle = '#7dd3fc';
  ctx.beginPath();
  ctx.arc(u * 0.31, -u * 0.09, u * 0.06, 0, Math.PI * 2);
  ctx.arc(u * 0.31, u * 0.09, u * 0.06, 0, Math.PI * 2);
  ctx.fill();
}

function paintPhantomAssassin(
  ctx: CanvasRenderingContext2D,
  u: number,
  recoil: number,
  level: 1 | 2 | 3,
  timeSec: number,
) {
  const cloakFlutter = Math.sin(timeSec * 5.2) * u * 0.06;

  // Tattered nocturnal Veil cloak
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#14b8a6';
  ctx.lineWidth = Math.max(1.1, u * 0.065);
  ctx.beginPath();
  ctx.moveTo(u * 0.05, -u * 0.48);
  ctx.quadraticCurveTo(-u * 0.9, -u * 0.44 + cloakFlutter, -u * 1.05, -u * 0.08);
  ctx.lineTo(-u * 0.78, 0);
  ctx.lineTo(-u * 1.05, u * 0.08);
  ctx.quadraticCurveTo(-u * 0.9, u * 0.44 - cloakFlutter, u * 0.05, u * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Twin curved glowing phantom blades sweeping forward on attack
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(u * 0.14, side * u * 0.36);
    ctx.rotate(side * (-0.32 + recoil * 0.85));

    ctx.strokeStyle = level >= 2 ? '#2dd4bf' : '#14b8a6';
    ctx.lineWidth = Math.max(2.1, u * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(u * 0.56, side * u * 0.18, u * 1.02, -side * u * 0.06);
    ctx.stroke();

    // Crimson Coup de Grace edge glint
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = Math.max(1, u * 0.05);
    ctx.beginPath();
    ctx.moveTo(u * 0.32, side * u * 0.08);
    ctx.lineTo(u * 0.98, -side * u * 0.05);
    ctx.stroke();
    ctx.restore();
  }

  // Segmented charcoal-teal Veil armor
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.3, u * 0.075);
  ctx.beginPath();
  ctx.ellipse(-u * 0.04, 0, u * 0.44, u * 0.54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Veiled assassin hood & mask
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = Math.max(1.2, u * 0.07);
  ctx.beginPath();
  ctx.moveTo(u * 0.42, 0);
  ctx.lineTo(u * 0.04, -u * 0.32);
  ctx.lineTo(-u * 0.3, 0);
  ctx.lineTo(u * 0.04, u * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pale glowing Veil eyes
  ctx.fillStyle = '#99f6e4';
  ctx.beginPath();
  ctx.arc(u * 0.24, -u * 0.085, u * 0.055, 0, Math.PI * 2);
  ctx.arc(u * 0.24, u * 0.085, u * 0.055, 0, Math.PI * 2);
  ctx.fill();
}

function paintInvoker(
  ctx: CanvasRenderingContext2D,
  u: number,
  recoil: number,
  level: 1 | 2 | 3,
  timeSec: number,
) {
  const reach = recoil * u * 0.24;

  // High-collared maroon & gold archmage cloak
  ctx.fillStyle = '#581c87';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = Math.max(1.3, u * 0.075);
  ctx.beginPath();
  ctx.moveTo(u * 0.14, -u * 0.52);
  ctx.quadraticCurveTo(-u * 0.92, -u * 0.58, -u * 1.04, 0);
  ctx.quadraticCurveTo(-u * 0.92, u * 0.58, u * 0.14, u * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ornate maroon & gold robe shoulders
  ctx.fillStyle = '#7f1d1d';
  ctx.strokeStyle = '#fbbf24';
  ctx.beginPath();
  ctx.ellipse(-u * 0.02, 0, u * 0.48, u * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Casting hands thrust forward on recoil
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#fed7aa';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = Math.max(1, u * 0.055);
    ctx.beginPath();
    ctx.arc(u * 0.5 + reach, side * u * 0.34, u * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Swept silver-blonde high-elf hair & head
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.2, u * 0.07);
  ctx.beginPath();
  ctx.ellipse(u * 0.02, 0, u * 0.36, u * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fed7aa';
  ctx.beginPath();
  ctx.arc(u * 0.18, 0, u * 0.21, 0, Math.PI * 2);
  ctx.fill();

  // Glowing arcane eyes
  ctx.fillStyle = '#e9d5ff';
  ctx.beginPath();
  ctx.arc(u * 0.29, -u * 0.075, u * 0.05, 0, Math.PI * 2);
  ctx.arc(u * 0.29, u * 0.075, u * 0.05, 0, Math.PI * 2);
  ctx.fill();

  // Iconic orbiting Quas (blue), Wex (violet), Exort (orange) spheres
  const orbColors = ['#38bdf8', '#c084fc', '#fb923c'];
  const orbRadius = u * (0.16 + (level - 1) * 0.025);
  const orbitDist = u * 0.92;
  for (let idx = 0; idx < 3; idx++) {
    const ang = timeSec * 2.6 + (idx * Math.PI * 2) / 3;
    const ox = Math.cos(ang) * orbitDist;
    const oy = Math.sin(ang) * orbitDist;

    ctx.fillStyle = orbColors[idx];
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, u * 0.05);
    ctx.beginPath();
    ctx.arc(ox, oy, orbRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}
