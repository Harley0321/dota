import React, { useEffect, useMemo, useState } from 'react';
import { getCreepSprite } from '../game/creepSprites';
import { CREEP_BASE_STATS } from '../game/data';
import type { CreepType } from '../game/types';

const spriteUrlCache = new Map<CreepType, string>();

function getCreepSpriteUrl(type: CreepType): string | null {
  if (typeof document === 'undefined') return null;
  const cached = spriteUrlCache.get(type);
  if (cached) return cached;

  const sprite = getCreepSprite(type, 22);
  if (!sprite) return null;

  try {
    const url = sprite.base.toDataURL();
    spriteUrlCache.set(type, url);
    return url;
  } catch {
    return null;
  }
}

interface CreepPreviewIconProps {
  type: CreepType;
  alt: string;
  variant?: 'portrait' | 'sprite';
  className?: string;
}

export const CreepPreviewIcon: React.FC<CreepPreviewIconProps> = ({
  type,
  alt,
  variant = 'portrait',
  className = 'h-5 w-5',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const portraitSrc = CREEP_BASE_STATS[type].portraitSrc;

  useEffect(() => {
    setImgFailed(false);
  }, [type, portraitSrc]);

  const spriteSrc = useMemo(() => getCreepSpriteUrl(type), [type]);

  if (variant === 'portrait' && portraitSrc && !imgFailed) {
    return (
      <img
        src={portraitSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`object-cover ${className}`}
        draggable={false}
      />
    );
  }

  if (!spriteSrc) {
    return (
      <span
        className={`inline-block rounded-full bg-red-500/70 ${className}`}
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      src={spriteSrc}
      alt={alt}
      className={`object-contain ${className}`}
      draggable={false}
    />
  );
};
