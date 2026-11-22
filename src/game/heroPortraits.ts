import { EXTRA_HERO_VISUALS, type ExtraHeroId, type HeroVisualSpec } from './allHeroesData';
import { HERO_BY_ID } from './data';
import { getHeroPortraitTraits, type HeroPortraitTraits } from './heroVisualTraits';
import type { HeroId, HeroPrimaryAttribute } from './types';

const portraitCache = new Map<string, string>();

const DEFAULT_FALLBACK_SPEC: HeroVisualSpec = {
  body: 'knight',
  head: 'helm',
  weapon: 'sword',
  primary: '#1e3a8a',
  secondary: '#fbbf24',
  skin: '#fed7aa',
  weaponColor: '#e2e8f0',
  glowColor: '#38bdf8',
};

function resolveSpecAndTraits(heroId: HeroId): {
  spec: HeroVisualSpec;
  traits: HeroPortraitTraits;
  attr: HeroPrimaryAttribute;
} {
  const hero = HERO_BY_ID[heroId];
  const attr: HeroPrimaryAttribute = hero?.primaryAttribute ?? 'universal';
  const extraSpec = (EXTRA_HERO_VISUALS as Partial<Record<HeroId, HeroVisualSpec>>)[heroId];
  if (extraSpec) {
    return {
      spec: extraSpec,
      traits: getHeroPortraitTraits(heroId as ExtraHeroId, extraSpec, attr),
      attr,
    };
  }
  return {
    spec: DEFAULT_FALLBACK_SPEC,
    traits: {
      facial: 'standard',
      auraStyle: attr === 'strength' ? 'embers' : attr === 'agility' ? 'frost' : 'arcane',
    },
    attr,
  };
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: HeroVisualSpec,
  traits: HeroPortraitTraits,
  isParagon: boolean,
) {
  // Base dark slate atmosphere
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, '#090e1a');
  bgGrad.addColorStop(0.55, '#0c1322');
  bgGrad.addColorStop(1, '#04060c');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Offset dramatic directional key-light flare behind bust
  const flareColor = isParagon ? '#fde047' : spec.glowColor;
  const keyGlow = ctx.createRadialGradient(w * 0.24, h * 0.28, w * 0.02, w * 0.34, h * 0.38, w * 0.68);
  keyGlow.addColorStop(0, flareColor);
  keyGlow.addColorStop(0.28, `${flareColor}66`);
  keyGlow.addColorStop(0.7, `${spec.primary}33`);
  keyGlow.addColorStop(1, 'rgba(4,6,12,0)');
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = keyGlow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // Secondary counter-rim glow on lower right
  const rimGlow = ctx.createRadialGradient(w * 0.82, h * 0.56, 2, w * 0.82, h * 0.56, w * 0.42);
  rimGlow.addColorStop(0, `${spec.secondary}44`);
  rimGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rimGlow;
  ctx.fillRect(0, 0, w, h);

  // Atmospheric particles matching Valve portrait styles (CM snow streaks, Ember sparks, etc.)
  ctx.save();
  switch (traits.auraStyle) {
    case 'frost': {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)';
      ctx.lineCap = 'round';
      for (let i = 0; i < 14; i++) {
        const sx = ((i * 37) % 100) * 0.01 * w;
        const sy = ((i * 53) % 100) * 0.01 * h;
        ctx.lineWidth = (i % 3) * 0.7 + 0.8;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 7, sy + 5);
        ctx.stroke();
      }
      break;
    }
    case 'embers':
    case 'blood': {
      for (let i = 0; i < 16; i++) {
        const ex = ((i * 43 + 11) % 100) * 0.01 * w;
        const ey = ((i * 29 + 17) % 100) * 0.01 * h;
        ctx.fillStyle = i % 2 === 0 ? `${flareColor}aa` : 'rgba(253, 224, 71, 0.75)';
        ctx.beginPath();
        ctx.arc(ex, ey, (i % 3) * 0.75 + 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'lightning': {
      ctx.strokeStyle = `${flareColor}99`;
      ctx.lineWidth = 1.3;
      for (const [x1, y1, x2, y2] of [
        [w * 0.12, h * 0.18, w * 0.24, h * 0.36],
        [w * 0.86, h * 0.14, w * 0.72, h * 0.34],
        [w * 0.16, h * 0.68, w * 0.28, h * 0.56],
      ]) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo((x1 + x2) * 0.5 + 5, (y1 + y2) * 0.5 - 4);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      break;
    }
    case 'void': {
      ctx.strokeStyle = `${flareColor}44`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.44, h * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 14; i++) {
        const vx = ((i * 61 + 7) % 100) * 0.01 * w;
        const vy = ((i * 31 + 19) % 100) * 0.01 * h;
        ctx.fillStyle = 'rgba(233, 213, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(vx, vy, (i % 2) + 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    default: {
      ctx.strokeStyle = `${flareColor}38`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.45, h * 0.34, Math.PI * 0.9, Math.PI * 2.1);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const px = ((i * 47 + 13) % 100) * 0.01 * w;
        const py = ((i * 67 + 9) % 100) * 0.01 * h;
        ctx.fillStyle = `${flareColor}77`;
        ctx.beginPath();
        ctx.arc(px, py, (i % 2) + 1.0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}

function drawWingsAndCloakBehind(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: HeroVisualSpec,
  traits: HeroPortraitTraits,
) {
  const cx = w * 0.5;
  const shoulderY = h * 0.58;

  // Wings behind shoulders
  if (spec.hasWings) {
    const wingBase = spec.cloak ?? spec.primary;
    for (const side of [-1, 1]) {
      const wg = ctx.createLinearGradient(cx, shoulderY, cx + side * w * 0.46, h * 0.14);
      wg.addColorStop(0, wingBase);
      wg.addColorStop(0.7, spec.secondary);
      wg.addColorStop(1, spec.glowColor);
      ctx.fillStyle = wg;
      ctx.strokeStyle = '#070a12';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + side * w * 0.1, shoulderY);
      ctx.bezierCurveTo(
        cx + side * w * 0.34,
        h * 0.1,
        cx + side * w * 0.48,
        h * 0.22,
        cx + side * w * 0.44,
        h * 0.62,
      );
      ctx.quadraticCurveTo(cx + side * w * 0.26, h * 0.68, cx + side * w * 0.12, shoulderY + h * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner feather/membrane ribs
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.1;
      for (const frac of [0.35, 0.55]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * w * 0.14, shoulderY);
        ctx.quadraticCurveTo(cx + side * w * 0.32, h * frac, cx + side * w * 0.41, h * (frac + 0.1));
        ctx.stroke();
      }
    }
  }

  // Flowing cloak or dramatic upturned collar (Mage / Demon / Noble)
  if (spec.cloak || spec.body === 'mage') {
    const cloakColor = spec.cloak ?? spec.primary;
    const cg = ctx.createLinearGradient(cx - w * 0.25, h * 0.35, cx + w * 0.3, h);
    cg.addColorStop(0, cloakColor);
    cg.addColorStop(1, '#070a12');
    ctx.fillStyle = cg;
    ctx.strokeStyle = spec.secondary;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.24, h * 0.38);
    ctx.quadraticCurveTo(cx, h * 0.52, cx + w * 0.24, h * 0.38);
    ctx.lineTo(cx + w * 0.34, h * 0.95);
    ctx.lineTo(cx - w * 0.34, h * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Long hair flowing behind shoulders
  if (traits.hairStyle === 'long' || traits.hairStyle === 'wild') {
    ctx.fillStyle = traits.hairColor ?? '#1e293b';
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.18, h * 0.34);
    ctx.quadraticCurveTo(cx - w * 0.27, h * 0.56, cx - w * 0.22, h * 0.78);
    ctx.lineTo(cx + w * 0.22, h * 0.78);
    ctx.quadraticCurveTo(cx + w * 0.27, h * 0.56, cx + w * 0.18, h * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawShouldersAndTorso(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: HeroVisualSpec,
  traits: HeroPortraitTraits,
  isParagon: boolean,
) {
  const cx = w * 0.5;
  const shoulderTop = h * 0.61;
  const torsoW = spec.body === 'knight' || spec.body === 'beast' || spec.body === 'mech' ? w * 0.41 : w * 0.35;

  // Main chest & shoulders bust silhouette
  const bodyGrad = ctx.createLinearGradient(cx - torsoW, shoulderTop, cx + torsoW, h);
  bodyGrad.addColorStop(0, spec.primary);
  bodyGrad.addColorStop(0.65, spec.primary);
  bodyGrad.addColorStop(1, '#060911');

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#070a12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - torsoW, h * 1.02);
  ctx.quadraticCurveTo(cx - torsoW * 0.96, shoulderTop + h * 0.04, cx - w * 0.14, shoulderTop);
  ctx.lineTo(cx + w * 0.14, shoulderTop);
  ctx.quadraticCurveTo(cx + torsoW * 0.96, shoulderTop + h * 0.04, cx + torsoW, h * 1.02);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left-side key light rim highlight along shoulder
  ctx.strokeStyle = isParagon ? '#fde047' : spec.glowColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - torsoW * 0.94, h * 0.92);
  ctx.quadraticCurveTo(cx - torsoW * 0.9, shoulderTop + h * 0.05, cx - w * 0.15, shoulderTop + 1);
  ctx.stroke();

  // Pauldrons
  for (const side of [-1, 1]) {
    const px = cx + side * (torsoW * 0.7);
    const py = shoulderTop + h * 0.12;
    const pg = ctx.createRadialGradient(px - w * 0.04, py - h * 0.04, 2, px, py, w * 0.16);
    pg.addColorStop(0, isParagon ? '#fef08a' : spec.secondary);
    pg.addColorStop(0.75, spec.primary);
    pg.addColorStop(1, '#090d16');
    ctx.fillStyle = pg;
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(px, py, w * 0.14, h * 0.12, side * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Fur Mantle Collar (Juggernaut / CM / Tusk / Ursa style)
  if (traits.furCollar) {
    ctx.fillStyle = traits.furCollar;
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.25, shoulderTop - h * 0.02);
    for (let i = -4; i <= 4; i++) {
      const fx = cx + (i / 4) * w * 0.25;
      const fy = shoulderTop + h * 0.08 + (i % 2 === 0 ? 6 : -3);
      ctx.lineTo(fx, fy);
    }
    ctx.lineTo(cx + w * 0.25, shoulderTop - h * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Neck & under-chin cast shadow
  ctx.fillStyle = spec.skin;
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.075, h * 0.52, w * 0.15, h * 0.15, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(4, 6, 12, 0.56)';
  ctx.beginPath();
  ctx.ellipse(cx, h * 0.56, w * 0.09, h * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iconic chest details
  if (traits.facial === 'stitched_butcher') {
    // Pudge leather butcher strap & cross stitches
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - torsoW * 0.5, shoulderTop + 4);
    ctx.lineTo(cx + torsoW * 0.45, h);
    ctx.stroke();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.8;
    for (const sy of [h * 0.74, h * 0.84]) {
      ctx.beginPath();
      ctx.moveTo(cx - 10, sy - 4);
      ctx.lineTo(cx + 10, sy + 4);
      ctx.moveTo(cx - 10, sy + 4);
      ctx.lineTo(cx + 10, sy - 4);
      ctx.stroke();
    }
  } else if (traits.facial === 'demon_shadow') {
    // Shadow Fiend / Doom fiery core ribs
    ctx.strokeStyle = spec.glowColor;
    ctx.lineWidth = 2.4;
    for (const ry of [h * 0.72, h * 0.82, h * 0.91]) {
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.14, ry - 4);
      ctx.quadraticCurveTo(cx, ry + 6, cx + w * 0.14, ry - 4);
      ctx.stroke();
    }
  } else if (traits.facial === 'puppet_jaw') {
    // Ringmaster Victorian coat lapels & bright crimson bowtie
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.09, shoulderTop);
    ctx.lineTo(cx + w * 0.09, shoulderTop);
    ctx.lineTo(cx, h * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, shoulderTop + h * 0.05);
    ctx.lineTo(cx - w * 0.08, shoulderTop + h * 0.01);
    ctx.lineTo(cx - w * 0.08, shoulderTop + h * 0.09);
    ctx.closePath();
    ctx.moveTo(cx, shoulderTop + h * 0.05);
    ctx.lineTo(cx + w * 0.08, shoulderTop + h * 0.01);
    ctx.lineTo(cx + w * 0.08, shoulderTop + h * 0.09);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Central chest emblem / rune gem
    const gemG = ctx.createRadialGradient(cx - 2, h * 0.76 - 2, 1, cx, h * 0.76, 11);
    gemG.addColorStop(0, '#ffffff');
    gemG.addColorStop(0.45, spec.glowColor);
    gemG.addColorStop(1, spec.secondary);
    ctx.fillStyle = gemG;
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.7);
    ctx.lineTo(cx + 10, h * 0.76);
    ctx.lineTo(cx, h * 0.83);
    ctx.lineTo(cx - 10, h * 0.76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Scarf / Bandana wrap around collar
  if (traits.scarfColor) {
    ctx.fillStyle = traits.scarfColor;
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(cx - w * 0.15, shoulderTop - h * 0.03, w * 0.3, h * 0.085, 8);
    ctx.fill();
    ctx.stroke();
  }
}

function drawGlowingEyes(
  ctx: CanvasRenderingContext2D,
  lx: number,
  rx: number,
  ey: number,
  eyeColor: string,
  radius = 4.2,
  slanted = true,
) {
  ctx.save();
  for (const [ex, dir] of [
    [lx, -1],
    [rx, 1],
  ] as const) {
    // Dark brow socket shadow
    ctx.fillStyle = 'rgba(7, 10, 18, 0.72)';
    ctx.beginPath();
    ctx.ellipse(ex, ey, radius * 1.9, radius * 1.1, dir * -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Outer glow bloom
    const eg = ctx.createRadialGradient(ex, ey, 0.5, ex, ey, radius * 2.1);
    eg.addColorStop(0, '#ffffff');
    eg.addColorStop(0.35, eyeColor);
    eg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(ex, ey, radius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Crisp eye almond/slit
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, radius * 1.05, slanted ? radius * 0.56 : radius * 0.78, dir * -0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHeadAndFace(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: HeroVisualSpec,
  traits: HeroPortraitTraits,
  isParagon: boolean,
) {
  const cx = w * 0.5;
  const cy = h * 0.42;
  const headR = h * 0.215;

  // === SPECIAL ENTITY BUSTS ===
  if (traits.facial === 'wisp_star') {
    // Io — Incandescent Star Wisp & Tethered Spirits
    const coreG = ctx.createRadialGradient(cx, cy, 3, cx, cy, headR * 2.1);
    coreG.addColorStop(0, '#ffffff');
    coreG.addColorStop(0.28, '#e0f2fe');
    coreG.addColorStop(0.55, spec.glowColor);
    coreG.addColorStop(1, 'rgba(14,165,233,0)');
    ctx.fillStyle = coreG;
    ctx.beginPath();
    ctx.arc(cx, cy, headR * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Starlight 4-point flare rays
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - headR * 1.45);
    ctx.lineTo(cx + 6, cy - 6);
    ctx.lineTo(cx + headR * 1.45, cy);
    ctx.lineTo(cx + 6, cy + 6);
    ctx.lineTo(cx, cy + headR * 1.45);
    ctx.lineTo(cx - 6, cy + 6);
    ctx.lineTo(cx - headR * 1.45, cy);
    ctx.lineTo(cx - 6, cy - 6);
    ctx.closePath();
    ctx.fill();

    // Orbiting Io Spirits
    for (const [ox, oy] of [
      [cx - w * 0.25, cy - h * 0.14],
      [cx + w * 0.27, cy + h * 0.04],
      [cx - w * 0.16, cy + h * 0.28],
    ]) {
      const og = ctx.createRadialGradient(ox, oy, 1, ox, oy, 12);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.45, '#7dd3fc');
      og.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(ox, oy, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (traits.facial === 'dual_heads') {
    // Ogre Magi — Twin Side-by-Side Heads (clever + goofy!)
    for (const [idx, ox, oy, tilt] of [
      [0, cx - w * 0.115, cy + h * 0.02, -0.14],
      [1, cx + w * 0.125, cy - h * 0.01, 0.14],
    ] as const) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(tilt);
      const hg = ctx.createRadialGradient(-5, -5, 2, 0, 0, headR * 0.9);
      hg.addColorStop(0, '#93c5fd');
      hg.addColorStop(0.7, spec.skin);
      hg.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = hg;
      ctx.strokeStyle = '#070a12';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, headR * 0.72, headR * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (idx === 0) {
        // Smart head crown crest + scowl eyes
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(-4, -headR * 0.72);
        ctx.lineTo(0, -headR * 1.1);
        ctx.lineTo(6, -headR * 0.72);
        ctx.closePath();
        ctx.fill();
        drawGlowingEyes(ctx, -8, 8, -3, '#fef08a', 3.4, true);
      } else {
        // Goofy head wide eyes + bucktooth grin
        drawGlowingEyes(ctx, -8, 8, -4, '#fde047', 3.9, false);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(0, 12, 9, 4.5, 0, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-3, 11, 5, 4);
      }
      ctx.restore();
    }
    return;
  }

  if (traits.facial === 'twin_dragon') {
    // Jakiro / Winter Wyvern — Twin Dragon Snouts (Left Frost Ice, Right Fire Magma)
    const isTwinHeads = spec.secondary !== '#bae6fd';
    const heads = isTwinHeads
      ? [
          { ox: cx - w * 0.11, oy: cy + 2, col: '#38bdf8', eye: '#e0f2fe', horn: '#bae6fd', tilt: -0.15 },
          { ox: cx + w * 0.12, oy: cy - 2, col: '#ea580c', eye: '#fde047', horn: '#fb923c', tilt: 0.15 },
        ]
      : [{ ox: cx, oy: cy, col: '#0284c7', eye: '#e0f2fe', horn: '#bae6fd', tilt: 0 }];

    for (const dh of heads) {
      ctx.save();
      ctx.translate(dh.ox, dh.oy);
      ctx.rotate(dh.tilt);
      // Dragon swept horns
      ctx.fillStyle = dh.horn;
      ctx.strokeStyle = '#070a12';
      ctx.lineWidth = 1.4;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 8, -headR * 0.55);
        ctx.quadraticCurveTo(s * 22, -headR * 1.15, s * 16, -headR * 1.25);
        ctx.quadraticCurveTo(s * 12, -headR * 0.8, s * 4, -headR * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      const dg = ctx.createRadialGradient(-4, -6, 2, 0, 0, headR * 0.9);
      dg.addColorStop(0, dh.horn);
      dg.addColorStop(0.65, dh.col);
      dg.addColorStop(1, '#090d16');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.moveTo(0, -headR * 0.78);
      ctx.quadraticCurveTo(headR * 0.78, -headR * 0.3, headR * 0.58, headR * 0.72);
      ctx.lineTo(0, headR * 0.92);
      ctx.lineTo(-headR * 0.58, headR * 0.72);
      ctx.quadraticCurveTo(-headR * 0.78, -headR * 0.3, 0, -headR * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawGlowingEyes(ctx, -9, 9, -4, dh.eye, 3.6, true);
      ctx.restore();
    }
    return;
  }

  // === STANDARD & SPECIALIZED SINGLE-HEAD BUSTS ===
  // Hair / Snake Hood / Cobra Flare behind head
  if (traits.facial === 'snake_hood') {
    const hoodG = ctx.createRadialGradient(cx, cy, 8, cx, cy, headR * 1.65);
    hoodG.addColorStop(0, spec.primary);
    hoodG.addColorStop(0.8, spec.secondary);
    hoodG.addColorStop(1, '#070a12');
    ctx.fillStyle = hoodG;
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, headR * 1.55, headR * 1.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (traits.hairStyle === 'medusa_snakes') {
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const [ang, len] of [
      [-2.6, 24],
      [-2.1, 28],
      [-1.5, 25],
      [-0.9, 28],
      [-0.4, 24],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * headR * 0.7, cy + Math.sin(ang) * headR * 0.7);
      ctx.quadraticCurveTo(
        cx + Math.cos(ang - 0.25) * (headR + len * 0.6),
        cy + Math.sin(ang - 0.25) * (headR + len * 0.6),
        cx + Math.cos(ang + 0.12) * (headR + len),
        cy + Math.sin(ang + 0.12) * (headR + len),
      );
      ctx.stroke();
    }
  } else if (traits.hairStyle === 'mohawk' || traits.hairStyle === 'flame_crest') {
    ctx.fillStyle = traits.hairColor ?? spec.secondary;
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - headR * 0.7);
    ctx.lineTo(cx - 6, cy - headR * 1.55);
    ctx.lineTo(cx + 2, cy - headR * 1.28);
    ctx.lineTo(cx + 8, cy - headR * 1.6);
    ctx.lineTo(cx + 12, cy - headR * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (traits.hairStyle === 'ponytail') {
    ctx.fillStyle = traits.hairColor ?? '#1e293b';
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + 10, cy - headR * 0.75);
    ctx.quadraticCurveTo(cx + headR * 1.65, cy - headR * 0.85, cx + headR * 1.55, cy + headR * 0.35);
    ctx.quadraticCurveTo(cx + headR * 1.1, cy - headR * 0.15, cx + 12, cy - headR * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Sculpted Skull / Face Silhouette
  const baseSkin =
    traits.facial === 'skull'
      ? '#e2e8f0'
      : traits.facial === 'demon_shadow'
        ? '#0f172a'
        : traits.facial === 'cosmic_nebula'
          ? '#1e1b4b'
          : spec.skin;

  const faceGrad = ctx.createRadialGradient(
    cx - headR * 0.36,
    cy - headR * 0.32,
    headR * 0.12,
    cx,
    cy,
    headR * 1.15,
  );
  faceGrad.addColorStop(0, baseSkin);
  faceGrad.addColorStop(0.75, baseSkin);
  faceGrad.addColorStop(1, '#070a12');

  ctx.fillStyle = faceGrad;
  ctx.strokeStyle = traits.facial === 'cosmic_nebula' ? spec.glowColor : '#070a12';
  ctx.lineWidth = 2;

  ctx.beginPath();
  if (traits.facial === 'frog_bard') {
    // Wide rounded Largo amphibian cheeks + raised eye ridges
    ctx.ellipse(cx, cy + 3, headR * 1.24, headR * 0.86, 0, 0, Math.PI * 2);
  } else if (traits.facial === 'void_faceless') {
    // Hammerhead sleek Faceless Void cranium
    ctx.moveTo(cx - headR * 1.05, cy - headR * 0.36);
    ctx.quadraticCurveTo(cx, cy - headR * 1.08, cx + headR * 1.05, cy - headR * 0.36);
    ctx.quadraticCurveTo(cx + headR * 0.72, cy + headR * 0.85, cx, cy + headR * 1.08);
    ctx.quadraticCurveTo(cx - headR * 0.72, cy + headR * 0.85, cx - headR * 1.05, cy - headR * 0.36);
  } else {
    // Heroic tapered jawline (cheekbones -> chin)
    ctx.moveTo(cx - headR * 0.9, cy - headR * 0.25);
    ctx.quadraticCurveTo(cx - headR * 0.9, cy - headR * 1.05, cx, cy - headR * 1.04);
    ctx.quadraticCurveTo(cx + headR * 0.9, cy - headR * 1.05, cx + headR * 0.9, cy - headR * 0.25);
    ctx.quadraticCurveTo(cx + headR * 0.84, cy + headR * 0.62, cx, cy + headR * 1.05);
    ctx.quadraticCurveTo(cx - headR * 0.84, cy + headR * 0.62, cx - headR * 0.9, cy - headR * 0.25);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Key-light edge rim along left cheek
  ctx.strokeStyle = isParagon ? '#fde047' : `${spec.glowColor}aa`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, headR * 0.92, Math.PI * 0.75, Math.PI * 1.28);
  ctx.stroke();

  // Hair fringe framing brow (CM / Windranger / Marci / QoP / Lina style)
  if ((traits.hairStyle === 'long' || traits.hairStyle === 'wild') && traits.hairColor) {
    ctx.fillStyle = traits.hairColor;
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.94, cy - headR * 0.18);
    ctx.quadraticCurveTo(cx - headR * 0.75, cy - headR * 1.06, cx, cy - headR * 1.02);
    ctx.quadraticCurveTo(cx + headR * 0.75, cy - headR * 1.06, cx + headR * 0.94, cy - headR * 0.18);
    ctx.quadraticCurveTo(cx + headR * 0.4, cy - headR * 0.65, cx, cy - headR * 0.56);
    ctx.quadraticCurveTo(cx - headR * 0.4, cy - headR * 0.65, cx - headR * 0.94, cy - headR * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Beard & Mustache overlays
  if (traits.beard && traits.beard !== 'none') {
    const bColor = traits.beardColor ?? '#475569';
    ctx.fillStyle = bColor;
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.2;
    if (traits.beard === 'full') {
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.76, cy + headR * 0.18);
      ctx.quadraticCurveTo(cx - headR * 0.7, cy + headR * 1.28, cx, cy + headR * 1.45);
      ctx.quadraticCurveTo(cx + headR * 0.7, cy + headR * 1.28, cx + headR * 0.76, cy + headR * 0.18);
      ctx.quadraticCurveTo(cx, cy + headR * 0.52, cx - headR * 0.76, cy + headR * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (traits.beard === 'goatee') {
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy + headR * 0.48);
      ctx.lineTo(cx, cy + headR * 1.25);
      ctx.lineTo(cx + 8, cy + headR * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (traits.beard === 'mustache') {
      ctx.beginPath();
      ctx.ellipse(cx - 10, cy + headR * 0.32, 11, 4.5, -0.25, 0, Math.PI * 2);
      ctx.ellipse(cx + 10, cy + headR * 0.32, 11, 4.5, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Facial Anatomy Specifics (Mouth, Beak, Mask, Stitches, Eyes)
  const eyeY = cy - headR * 0.1;
  const eyeOffset = headR * 0.42;

  switch (traits.facial) {
    case 'void_faceless': {
      // NO EYES — Void brow ridge & sharp maw
      ctx.strokeStyle = spec.secondary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.65, cy - headR * 0.22);
      ctx.quadraticCurveTo(cx, cy - headR * 0.05, cx + headR * 0.65, cy - headR * 0.22);
      ctx.stroke();
      ctx.fillStyle = '#070a12';
      ctx.beginPath();
      ctx.ellipse(cx, cy + headR * 0.45, headR * 0.42, headR * 0.15, 0, 0, Math.PI);
      ctx.fill();
      break;
    }
    case 'avian_beak': {
      // Kez / Phoenix sharp hooked golden-amber beak
      drawGlowingEyes(ctx, cx - eyeOffset, cx + eyeOffset, eyeY - 2, spec.glowColor, 4.4, true);
      ctx.fillStyle = traits.hairColor === '#fde047' ? '#fef08a' : '#f59e0b';
      ctx.strokeStyle = '#070a12';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy + 1);
      ctx.quadraticCurveTo(cx, cy - 4, cx + 7, cy + 1);
      ctx.lineTo(cx, cy + headR * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'frog_bard': {
      // Largo wide raised frog eyes + cheerful wide amphibian grin
      for (const side of [-1, 1]) {
        ctx.fillStyle = spec.skin;
        ctx.strokeStyle = '#070a12';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx + side * headR * 0.55, cy - headR * 0.65, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      drawGlowingEyes(ctx, cx - headR * 0.55, cx + headR * 0.55, cy - headR * 0.65, '#fde047', 4.5, false);
      ctx.strokeStyle = '#070a12';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, headR * 0.72, 0.2, Math.PI - 0.2);
      ctx.stroke();
      break;
    }
    case 'puppet_jaw': {
      // Ringmaster wooden marionette jaw crease lines + monocle + creepy grin
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.48, cy + 3);
      ctx.lineTo(cx - headR * 0.42, cy + headR * 0.88);
      ctx.moveTo(cx + headR * 0.48, cy + 3);
      ctx.lineTo(cx + headR * 0.42, cy + headR * 0.88);
      ctx.stroke();
      drawGlowingEyes(ctx, cx - eyeOffset, cx + eyeOffset, eyeY, '#fde047', 4.2, false);
      // Golden monocle over right eye
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx + eyeOffset, eyeY, 8.5, 0, Math.PI * 2);
      ctx.stroke();
      // Wide toothy marionette grin
      ctx.fillStyle = '#070a12';
      ctx.beginPath();
      ctx.arc(cx, cy + headR * 0.34, headR * 0.46, 0.1, Math.PI - 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(cx - 10, cy + headR * 0.35, 20, 4.5);
      break;
    }
    case 'stitched_butcher': {
      // Pudge cross-stitch forehead scar + bloody grin tusks
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - headR * 0.48);
      ctx.lineTo(cx + 12, cy - headR * 0.36);
      ctx.moveTo(cx - 3, cy - headR * 0.52);
      ctx.lineTo(cx - 1, cy - headR * 0.34);
      ctx.moveTo(cx + 5, cy - headR * 0.48);
      ctx.lineTo(cx + 7, cy - headR * 0.3);
      ctx.stroke();
      drawGlowingEyes(ctx, cx - eyeOffset, cx + eyeOffset, eyeY, '#fde047', 4.0, true);
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(cx, cy + headR * 0.46, headR * 0.5, headR * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      for (const tx of [-9, -2, 5]) {
        ctx.beginPath();
        ctx.moveTo(cx + tx - 2, cy + headR * 0.55);
        ctx.lineTo(cx + tx, cy + headR * 0.36);
        ctx.lineTo(cx + tx + 2, cy + headR * 0.55);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'orc_tusks':
    case 'shark_jaw': {
      drawGlowingEyes(ctx, cx - eyeOffset, cx + eyeOffset, eyeY, spec.glowColor, 4.2, true);
      ctx.fillStyle = '#fef9c3';
      ctx.strokeStyle = '#070a12';
      ctx.lineWidth = 1.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * 12, cy + headR * 0.62);
        ctx.lineTo(cx + side * 8, cy + headR * 0.28);
        ctx.lineTo(cx + side * 4, cy + headR * 0.62);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'skull': {
      // Dark nose cavity + glowing sockets + skull teeth
      drawGlowingEyes(ctx, cx - eyeOffset, cx + eyeOffset, eyeY, spec.glowColor, 4.5, false);
      ctx.fillStyle = '#070a12';
      ctx.beginPath();
      ctx.moveTo(cx, cy + 2);
      ctx.lineTo(cx + 4, cy + 10);
      ctx.lineTo(cx - 4, cy + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#070a12';
      ctx.lineWidth = 1;
      for (const tx of [-8, -3, 2, 7]) {
        ctx.fillRect(cx + tx, cy + headR * 0.5, 4, 6);
        ctx.strokeRect(cx + tx, cy + headR * 0.5, 4, 6);
      }
      break;
    }
    case 'masked_ninja': {
      // Lower face cloth mask + glowing eyes (Anti-Mage blindfold / TA / BH)
      ctx.fillStyle = traits.scarfColor ?? spec.primary;
      ctx.strokeStyle = '#070a12';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.85, cy + 1);
      ctx.quadraticCurveTo(cx, cy - 3, cx + headR * 0.85, cy + 1);
      ctx.quadraticCurveTo(cx + headR * 0.72, cy + headR * 0.78, cx, cy + headR * 1.02);
      ctx.quadraticCurveTo(cx - headR * 0.72, cy + headR * 0.78, cx - headR * 0.85, cy + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawGlowingEyes(ctx, cx - eyeOffset, cx + eyeOffset, eyeY, spec.glowColor, 4.4, true);
      break;
    }
    case 'goggles_eyes': {
      // Brass aviator goggles with bright glowing cyan lenses
      for (const side of [-1, 1]) {
        const gx = cx + side * eyeOffset;
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(gx, eyeY, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const lg = ctx.createRadialGradient(gx - 2, eyeY - 2, 1, gx, eyeY, 7.5);
        lg.addColorStop(0, '#ffffff');
        lg.addColorStop(0.5, '#38bdf8');
        lg.addColorStop(1, '#0c4a6e');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(gx, eyeY, 7.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'visor_slit': {
      // Armored knight visor slit with glowing eyes behind steel
      ctx.fillStyle = '#070a12';
      ctx.beginPath();
      ctx.roundRect(cx - headR * 0.7, eyeY - 5, headR * 1.4, 10, 4);
      ctx.fill();
      drawGlowingEyes(ctx, cx - eyeOffset, cx + eyeOffset, eyeY, spec.glowColor, 3.8, true);
      break;
    }
    default: {
      drawGlowingEyes(ctx, cx - eyeOffset, cx + eyeOffset, eyeY, spec.glowColor, 4.2, true);
      // Subtle heroic nose bridge & mouth shadow
      ctx.strokeStyle = 'rgba(7,10,18,0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, eyeY + 2);
      ctx.lineTo(cx - 2, cy + 10);
      ctx.moveTo(cx - 7, cy + headR * 0.5);
      ctx.quadraticCurveTo(cx, cy + headR * 0.56, cx + 7, cy + headR * 0.5);
      ctx.stroke();
      break;
    }
  }

  // Optional forehead third eye gem (Oracle)
  if (traits.thirdEye) {
    ctx.fillStyle = traits.thirdEye;
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx, cy - headR * 0.65);
    ctx.lineTo(cx + 4.5, cy - headR * 0.45);
    ctx.lineTo(cx, cy - headR * 0.25);
    ctx.lineTo(cx - 4.5, cy - headR * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // === HEADGEAR & HATS (Front Overlay) ===
  if (traits.hatStyle === 'top_hat') {
    // Ringmaster tall crooked Victorian carnival top hat with crimson band & gold buckle
    ctx.save();
    ctx.translate(cx, cy - headR * 0.72);
    ctx.rotate(-0.08);
    ctx.fillStyle = '#1e1b2e';
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, headR * 1.55, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-headR * 0.82, 0);
    ctx.lineTo(-headR * 0.96, -headR * 1.42);
    ctx.lineTo(headR * 0.96, -headR * 1.38);
    ctx.lineTo(headR * 0.82, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-headR * 0.84, -10, headR * 1.68, 7);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(-7, -11, 14, 9);
    ctx.restore();
  } else if (traits.hatStyle === 'conical') {
    // Storm Spirit / Void Spirit / Brewmaster iconic conical straw/spirit hat
    const hg = ctx.createLinearGradient(cx - headR * 1.6, cy - headR, cx + headR * 1.6, cy);
    hg.addColorStop(0, spec.secondary);
    hg.addColorStop(1, spec.primary);
    ctx.fillStyle = hg;
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - headR * 1.75, cy - headR * 0.35);
    ctx.lineTo(cx, cy - headR * 1.65);
    ctx.lineTo(cx + headR * 1.75, cy - headR * 0.35);
    ctx.quadraticCurveTo(cx, cy - headR * 0.1, cx - headR * 1.75, cy - headR * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (traits.hatStyle === 'tricorn' || traits.hatStyle === 'sombrero' || traits.hatStyle === 'cavalier') {
    ctx.fillStyle = spec.primary;
    ctx.strokeStyle = spec.secondary;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy - headR * 0.58, headR * 1.6, 8, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(cx - headR * 0.72, cy - headR * 1.25, headR * 1.44, headR * 0.7, 6);
    ctx.fill();
    ctx.stroke();
  } else {
    switch (spec.head) {
      case 'horns': {
        for (const side of [-1, 1]) {
          const hGrad = ctx.createLinearGradient(cx, cy - headR * 0.6, cx + side * headR * 1.6, cy - headR * 1.8);
          hGrad.addColorStop(0, '#0f172a');
          hGrad.addColorStop(0.65, spec.secondary);
          hGrad.addColorStop(1, spec.glowColor);
          ctx.fillStyle = hGrad;
          ctx.strokeStyle = '#070a12';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx + side * headR * 0.5, cy - headR * 0.55);
          ctx.quadraticCurveTo(cx + side * headR * 1.65, cy - headR * 1.15, cx + side * headR * 1.25, cy - headR * 1.82);
          ctx.quadraticCurveTo(cx + side * headR * 0.95, cy - headR * 1.1, cx + side * headR * 0.25, cy - headR * 0.76);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }
      case 'hood': {
        ctx.fillStyle = spec.primary;
        ctx.strokeStyle = spec.secondary;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx - headR * 1.16, cy + headR * 0.45);
        ctx.quadraticCurveTo(cx - headR * 1.22, cy - headR * 1.1, cx, cy - headR * 1.38);
        ctx.quadraticCurveTo(cx + headR * 1.22, cy - headR * 1.1, cx + headR * 1.16, cy + headR * 0.45);
        ctx.quadraticCurveTo(cx + headR * 0.85, cy - headR * 0.82, cx, cy - headR * 0.88);
        ctx.quadraticCurveTo(cx - headR * 0.85, cy - headR * 0.82, cx - headR * 1.16, cy + headR * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'crown': {
        ctx.fillStyle = isParagon ? '#fde047' : spec.secondary;
        ctx.strokeStyle = '#070a12';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - headR * 0.85, cy - headR * 0.62);
        ctx.lineTo(cx - headR * 0.95, cy - headR * 1.38);
        ctx.lineTo(cx - headR * 0.35, cy - headR * 0.95);
        ctx.lineTo(cx, cy - headR * 1.52);
        ctx.lineTo(cx + headR * 0.35, cy - headR * 0.95);
        ctx.lineTo(cx + headR * 0.95, cy - headR * 1.38);
        ctx.lineTo(cx + headR * 0.85, cy - headR * 0.62);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'helm': {
        const hg = ctx.createLinearGradient(cx - headR, cy - headR, cx + headR, cy);
        hg.addColorStop(0, spec.secondary);
        hg.addColorStop(1, '#1e293b');
        ctx.fillStyle = hg;
        ctx.strokeStyle = '#070a12';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy - headR * 0.14, headR * 1.02, Math.PI * 0.94, Math.PI * 2.06);
        ctx.lineTo(cx + headR * 0.18, cy - headR * 0.05);
        ctx.lineTo(cx, cy + headR * 0.22);
        ctx.lineTo(cx - headR * 0.18, cy - headR * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'halo': {
        ctx.strokeStyle = isParagon ? '#fde047' : spec.glowColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(cx, cy - headR * 1.24, headR * 0.95, headR * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'antlers': {
        ctx.strokeStyle = spec.weaponColor;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + side * headR * 0.4, cy - headR * 0.72);
          ctx.lineTo(cx + side * headR * 1.28, cy - headR * 1.62);
          ctx.moveTo(cx + side * headR * 0.85, cy - headR * 1.18);
          ctx.lineTo(cx + side * headR * 1.48, cy - headR * 1.22);
          ctx.stroke();
        }
        break;
      }
      default:
        break;
    }
  }
}

function drawForegroundWeaponHint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: HeroVisualSpec,
) {
  // Subtle dramatic weapon edge / orb / lute / hook at bottom-left or bottom-right corner
  ctx.save();
  ctx.strokeStyle = '#070a12';
  ctx.lineWidth = 1.8;

  switch (spec.weapon) {
    case 'greatsword':
    case 'sword':
    case 'dual_blades': {
      const bg = ctx.createLinearGradient(0, h * 0.72, w * 0.34, h);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.45, spec.weaponColor);
      bg.addColorStop(1, spec.primary);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(w * 0.02, h * 0.74);
      ctx.quadraticCurveTo(w * 0.22, h * 0.82, w * 0.32, h * 1.02);
      ctx.lineTo(w * 0.16, h * 1.02);
      ctx.quadraticCurveTo(w * 0.1, h * 0.88, w * 0.02, h * 0.74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'lute': {
      // Largo horned lute neck rising on lower right
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.roundRect(w * 0.76, h * 0.56, 10, h * 0.48, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w * 0.78, h * 0.6);
      ctx.lineTo(w * 0.78, h);
      ctx.moveTo(w * 0.81, h * 0.6);
      ctx.lineTo(w * 0.81, h);
      ctx.stroke();
      break;
    }
    case 'hook': {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(w * 0.15, h * 0.86, 18, Math.PI * 0.75, Math.PI * 2.2);
      ctx.stroke();
      break;
    }
    case 'staff':
    case 'orb': {
      const og = ctx.createRadialGradient(w * 0.16, h * 0.82, 2, w * 0.16, h * 0.82, 16);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.4, spec.glowColor);
      og.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(w * 0.16, h * 0.82, 16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bow': {
      ctx.strokeStyle = spec.weaponColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(w * 0.06, h * 0.84, 34, -Math.PI * 0.45, Math.PI * 0.25);
      ctx.stroke();
      break;
    }
    case 'scythe':
    case 'axe':
    case 'anchor': {
      ctx.fillStyle = spec.weaponColor;
      ctx.beginPath();
      ctx.moveTo(w * 0.02, h * 0.66);
      ctx.quadraticCurveTo(w * 0.28, h * 0.62, w * 0.24, h * 0.98);
      ctx.quadraticCurveTo(w * 0.15, h * 0.78, w * 0.02, h * 0.84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    default:
      break;
  }

  ctx.restore();
}

export function paintHeroPortraitBust(
  ctx: CanvasRenderingContext2D,
  heroId: HeroId,
  width: number,
  height: number,
  level: 1 | 2 | 3 = 1,
  isParagon = false,
): void {
  const { spec, traits } = resolveSpecAndTraits(heroId);

  ctx.save();
  drawBackdrop(ctx, width, height, spec, traits, isParagon);
  drawWingsAndCloakBehind(ctx, width, height, spec, traits);
  drawShouldersAndTorso(ctx, width, height, spec, traits, isParagon);
  drawHeadAndFace(ctx, width, height, spec, traits, isParagon);
  drawForegroundWeaponHint(ctx, width, height, spec);

  // Subtle dark cinematic vignette + tier shimmer
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    width * 0.25,
    width * 0.5,
    height * 0.5,
    width * 0.68,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(3,5,10,0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  if (level >= 2 || isParagon) {
    ctx.strokeStyle = isParagon ? 'rgba(253, 224, 71, 0.55)' : 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, width - 2, height - 2);
  }
  ctx.restore();
}

export function getHeroBustPortraitUrl(
  heroId: HeroId,
  level: 1 | 2 | 3 = 1,
  isParagon = false,
): string | null {
  if (typeof document === 'undefined') return null;
  const key = `${heroId}_bust_${level}_${isParagon ? 'p' : 'n'}`;
  const cached = portraitCache.get(key);
  if (cached) return cached;

  const width = 192;
  const height = 144;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  paintHeroPortraitBust(ctx, heroId, width, height, level, isParagon);

  try {
    const url = canvas.toDataURL();
    portraitCache.set(key, url);
    return url;
  } catch {
    return null;
  }
}
