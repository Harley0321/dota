import React, { useMemo } from 'react';
import { getCreepSprite } from '../game/creepSprites';
import type { CreepType } from '../game/types';

const previewUrlCache = new Map<CreepType, string>();

function getCreepPreviewUrl(type: CreepType): string | null {
  if (typeof document === 'undefined') return null;
  const cached = previewUrlCache.get(type);
  if (cached) return cached;

  const sprite = getCreepSprite(type, 16);
  if (!sprite) return null;

  try {
    const url = sprite.base.toDataURL();
    previewUrlCache.set(type, url);
    return url;
  } catch {
    return null;
  }
}

interface CreepPreviewIconProps {
  type: CreepType;
  alt: string;
  className?: string;
}

export const CreepPreviewIcon: React.FC<CreepPreviewIconProps> = ({
  type,
  alt,
  className = 'h-5 w-5',
}) => {
  const src = useMemo(() => getCreepPreviewUrl(type), [type]);

  if (!src) {
    return (
      <span
        className={`inline-block rounded-full bg-red-500/70 ${className}`}
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={`object-contain -rotate-18 ${className}`}
      draggable={false}
    />
  );
};
