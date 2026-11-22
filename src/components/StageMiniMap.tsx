import React from 'react';
import { GRID_COLS, GRID_ROWS } from '../game/data';
import type { StageDef, StageId } from '../game/types';

interface StageMiniMapProps {
  stage: StageDef;
  className?: string;
}

interface CachedMiniMapGeom {
  padPath: string;
  riverPath: string;
  forestPath: string;
  lanePath: string;
  lanePolylines: string[];
  spawns: Array<{ cx: number; cy: number }>;
  ancientPoints: string;
}

const MINI_MAP_GEOM_CACHE = new Map<StageId, CachedMiniMapGeom>();

function getMiniMapGeom(stage: StageDef): CachedMiniMapGeom {
  const cached = MINI_MAP_GEOM_CACHE.get(stage.id);
  if (cached) return cached;

  const { grid, lanes } = stage;
  let padPath = '';
  let riverPath = '';
  let forestPath = '';
  let lanePath = '';

  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    for (let c = 0; c < row.length; c++) {
      const tile = row[c];
      if (tile === 'pad') {
        padPath += `M${(c + 0.12).toFixed(2)},${(r + 0.12).toFixed(2)}h0.76v0.76h-0.76z`;
      } else if (tile === 'river') {
        riverPath += `M${c},${r}h1v1h-1z`;
      } else if (tile === 'forest') {
        forestPath += `M${c},${r}h1v1h-1z`;
      } else {
        lanePath += `M${c},${r}h1v1h-1z`;
      }
    }
  }

  const lanePolylines = lanes.map((lane) =>
    lane.map((wp) => `${wp.col + 0.5},${wp.row + 0.5}`).join(' '),
  );
  const spawns = lanes.map((lane) => ({
    cx: lane[0].col + 0.5,
    cy: lane[0].row + 0.5,
  }));
  const primary = lanes[0];
  const ancient = primary[primary.length - 1];
  const ancientPoints = `${ancient.col + 0.5},${ancient.row + 0.08} ${ancient.col + 0.88},${ancient.row + 0.5} ${ancient.col + 0.5},${ancient.row + 0.92} ${ancient.col + 0.12},${ancient.row + 0.5}`;

  const geom: CachedMiniMapGeom = {
    padPath,
    riverPath,
    forestPath,
    lanePath,
    lanePolylines,
    spawns,
    ancientPoints,
  };
  MINI_MAP_GEOM_CACHE.set(stage.id, geom);
  return geom;
}

export const StageMiniMap: React.FC<StageMiniMapProps> = React.memo(({ stage, className = '' }) => {
  const { theme } = stage;
  const geom = getMiniMapGeom(stage);

  return (
    <svg
      viewBox={`0 0 ${GRID_COLS} ${GRID_ROWS}`}
      className={`block rounded border border-slate-800/90 bg-[#070a0f] ${className}`}
      aria-hidden="true"
    >
      {/* Base pad background */}
      <rect x={0} y={0} width={GRID_COLS} height={GRID_ROWS} fill={theme.padDark} />

      {/* Batched terrain layer paths (4 DOM nodes instead of 126 per map) */}
      {geom.padPath && <path d={geom.padPath} fill={theme.padLight} />}
      {geom.riverPath && <path d={geom.riverPath} fill={theme.riverBg} />}
      {geom.forestPath && <path d={geom.forestPath} fill={theme.forestOuter} />}
      {geom.lanePath && <path d={geom.lanePath} fill={theme.laneEven} />}

      {/* Lane path lines */}
      {geom.lanePolylines.map((points, idx) => (
        <polyline
          key={idx}
          points={points}
          fill="none"
          stroke="#fbbf24"
          strokeOpacity={0.72}
          strokeWidth={0.42}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}

      {/* Dire spawn portals */}
      {geom.spawns.map((pt, idx) => (
        <circle
          key={`spawn-${idx}`}
          cx={pt.cx}
          cy={pt.cy}
          r={0.44}
          fill="#ef4444"
          stroke="#fecaca"
          strokeWidth={0.14}
        />
      ))}

      {/* Radiant Ancient target */}
      <polygon
        points={geom.ancientPoints}
        fill="#10b981"
        stroke="#d1fae5"
        strokeWidth={0.12}
      />
    </svg>
  );
});
