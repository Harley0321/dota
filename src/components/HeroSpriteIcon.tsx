import React, { useMemo, useState } from 'react';
import { getHeroBustPortraitUrl } from '../game/heroPortraits';
import { paintDotaHero } from '../game/heroSprites';
import type { HeroId } from '../game/types';

const heroSpriteUrlCache = new Map<string, string>();

function getHeroSpriteUrl(
  heroId: HeroId,
  level: 1 | 2 | 3,
  isParagon = false,
  ultActive = false,
): string | null {
  if (typeof document === 'undefined') return null;
  const key = `${heroId}_${level}_${isParagon ? 'p' : 'n'}_${ultActive ? 'u' : 'n'}`;
  const cached = heroSpriteUrlCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.translate(size * 0.5, size * 0.58);
  paintDotaHero(ctx, {
    heroId,
    u: size * 0.34,
    recoil: 0,
    level,
    timeSec: 0,
    glyphActive: false,
    aimAngle: 0,
    isParagon,
    ultActive,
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
  isParagon?: boolean;
  ultActive?: boolean;
  alt: string;
  className?: string;
}

export const HeroSpriteIcon: React.FC<HeroSpriteIconProps> = ({
  heroId,
  level = 1,
  isParagon = false,
  ultActive = false,
  alt,
  className = 'h-8 w-8',
}) => {
  const src = useMemo(
    () => getHeroSpriteUrl(heroId, level, isParagon, ultActive),
    [heroId, level, isParagon, ultActive],
  );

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

interface HeroPortraitThumbProps {
  heroId: HeroId;
  portraitSrc: string;
  customPortrait?: string;
  level?: 1 | 2 | 3;
  isParagon?: boolean;
  alt: string;
  className?: string;
  spriteClassName?: string;
}

export const HeroPortraitThumb: React.FC<HeroPortraitThumbProps> = ({
  heroId,
  portraitSrc,
  customPortrait,
  level = 1,
  isParagon = false,
  alt,
  className = 'h-full w-full object-cover object-top',
  spriteClassName = 'h-full w-full',
}) => {
  const resolvedSrc = customPortrait || portraitSrc;
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);
  const needsGeneratedPortrait = !resolvedSrc || erroredSrc === resolvedSrc;
  const bustPortraitUrl = useMemo(
    () => (needsGeneratedPortrait ? getHeroBustPortraitUrl(heroId, level, isParagon) : null),
    [needsGeneratedPortrait, heroId, level, isParagon],
  );

  if (needsGeneratedPortrait) {
    if (bustPortraitUrl) {
      return (
        <img
          src={bustPortraitUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className={className}
          draggable={false}
        />
      );
    }
    return (
      <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_50%_38%,rgba(56,189,248,0.2),rgba(9,13,22,0.96))]">
        <HeroSpriteIcon
          heroId={heroId}
          level={level}
          isParagon={isParagon}
          alt={alt}
          className={spriteClassName}
        />
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setErroredSrc(resolvedSrc)}
      className={className}
      draggable={false}
    />
  );
};
