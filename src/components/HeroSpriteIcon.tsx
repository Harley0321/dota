import React, { useMemo } from 'react';
import { paintDotaHero } from '../game/heroSprites';
import type { HeroId } from '../game/types';

const heroSpriteUrlCache = new Map<string, string>();

function getHeroSpriteUrl(heroId: HeroId, level: 1 | 2 | 3): string | null {
  if (typeof document === 'undefined') return null;
  const key = `${heroId}_${level}`;
  const cached = heroSpriteUrlCache.get(key);
  if (cached) return cached;

  const size = 80;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.translate(size * 0.5, size * 0.56);
  paintDotaHero(ctx, {
    heroId,
    u: size * 0.27,
    recoil: 0,
    level,
    timeSec: 0,
    glyphActive: false,
    aimAngle: 0,
  });
  ctx.restore();

  try {
    const url = canvas.toDataURL();
    heroSpriteUrlCache.set(key, url);
    return url;
  } catch {
    return null;
  }
}

interface HeroSpriteIconProps {
  heroId: HeroId;
  level?: 1 | 2 | 3;
  alt: string;
  className?: string;
}

export const HeroSpriteIcon: React.FC<HeroSpriteIconProps> = ({
  heroId,
  level = 1,
  alt,
  className = 'h-7 w-7',
}) => {
  const src = useMemo(() => getHeroSpriteUrl(heroId, level), [heroId, level]);

  if (!src) return null;

  return (
    <img
      src={src}
      alt={alt}
      className={`object-contain ${className}`}
      draggable={false}
    />
  );
};
