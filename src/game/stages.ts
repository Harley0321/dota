import type {
  GridCoord,
  StageDef,
  StageDifficultyTier,
  StageId,
  StageTheme,
  TileKind,
} from './types';

export const STAGE_GRID_COLS = 14;
export const STAGE_GRID_ROWS = 9;

const CHAR_TO_TILE: Record<string, TileKind> = {
  P: 'pad',
  L: 'lane',
  F: 'forest',
  R: 'river',
  S: 'spawn',
  A: 'ancient',
};

const TILE_TO_CHAR: Record<TileKind, string> = {
  pad: 'P',
  lane: 'L',
  forest: 'F',
  river: 'R',
  spawn: 'S',
  ancient: 'A',
};

function parseRawMap(rawMap: string[]): TileKind[][] {
  return rawMap.map((rowStr) =>
    rowStr.split('').map((ch) => CHAR_TO_TILE[ch] ?? 'forest'),
  );
}

function gridToRawMap(grid: TileKind[][]): string[] {
  return grid.map((row) => row.map((tile) => TILE_TO_CHAR[tile]).join(''));
}

const STAGE_THEMES: StageTheme[] = [
  {
    name: 'Radiant Twilight',
    laneEven: '#322b26',
    laneOdd: '#2b2521',
    laneBorder: 'rgba(217, 179, 108, 0.14)',
    guideLine: 'rgba(245, 208, 138, 0.18)',
    forestBg: '#0c1517',
    forestOuter: '#132420',
    forestInner: '#1d362d',
    riverBg: '#0f364c',
    riverWave: 'rgba(56, 189, 248, 0.25)',
    padDark: '#141c27',
    padLight: '#16202b',
    padStroke: 'rgba(148, 163, 184, 0.2)',
  },
  {
    name: 'Emerald Meadow',
    laneEven: '#3a3327',
    laneOdd: '#322c21',
    laneBorder: 'rgba(229, 198, 135, 0.16)',
    guideLine: 'rgba(250, 204, 21, 0.2)',
    forestBg: '#0c1914',
    forestOuter: '#153024',
    forestInner: '#214836',
    riverBg: '#10424e',
    riverWave: 'rgba(45, 212, 191, 0.28)',
    padDark: '#152224',
    padLight: '#182829',
    padStroke: 'rgba(110, 231, 183, 0.2)',
  },
  {
    name: 'Dire Obsidian',
    laneEven: '#2d201e',
    laneOdd: '#261a19',
    laneBorder: 'rgba(249, 115, 22, 0.18)',
    guideLine: 'rgba(251, 146, 60, 0.22)',
    forestBg: '#140c0e',
    forestOuter: '#271416',
    forestInner: '#3b1c1c',
    riverBg: '#4c1814',
    riverWave: 'rgba(251, 146, 60, 0.32)',
    padDark: '#18151f',
    padLight: '#1e1924',
    padStroke: 'rgba(248, 113, 113, 0.22)',
  },
  {
    name: 'Mire Convergence',
    laneEven: '#312923',
    laneOdd: '#29221d',
    laneBorder: 'rgba(217, 179, 108, 0.16)',
    guideLine: 'rgba(245, 158, 11, 0.22)',
    forestBg: '#0d1413',
    forestOuter: '#17231e',
    forestInner: '#21332a',
    riverBg: '#272c22',
    riverWave: 'rgba(163, 230, 53, 0.2)',
    padDark: '#161b23',
    padLight: '#192029',
    padStroke: 'rgba(148, 163, 184, 0.22)',
  },
  {
    name: 'Frostveil Tundra',
    laneEven: '#28313d',
    laneOdd: '#222a35',
    laneBorder: 'rgba(147, 197, 253, 0.18)',
    guideLine: 'rgba(125, 211, 252, 0.24)',
    forestBg: '#0b1320',
    forestOuter: '#152538',
    forestInner: '#1e354d',
    riverBg: '#0c3b5e',
    riverWave: 'rgba(186, 230, 253, 0.3)',
    padDark: '#131d2b',
    padLight: '#172334',
    padStroke: 'rgba(125, 211, 252, 0.22)',
  },
  {
    name: 'Golden Citadel',
    laneEven: '#382e21',
    laneOdd: '#30271b',
    laneBorder: 'rgba(251, 191, 36, 0.2)',
    guideLine: 'rgba(252, 211, 77, 0.24)',
    forestBg: '#121318',
    forestOuter: '#212229',
    forestInner: '#31323b',
    riverBg: '#113a4a',
    riverWave: 'rgba(56, 189, 248, 0.26)',
    padDark: '#191a24',
    padLight: '#1f202c',
    padStroke: 'rgba(251, 191, 36, 0.22)',
  },
  {
    name: 'Astral Rift',
    laneEven: '#2b2436',
    laneOdd: '#241e2e',
    laneBorder: 'rgba(192, 132, 252, 0.18)',
    guideLine: 'rgba(216, 180, 254, 0.22)',
    forestBg: '#0e0b18',
    forestOuter: '#1b1430',
    forestInner: '#291e47',
    riverBg: '#1f1645',
    riverWave: 'rgba(168, 85, 247, 0.32)',
    padDark: '#151224',
    padLight: '#1a172d',
    padStroke: 'rgba(192, 132, 252, 0.22)',
  },
  {
    name: 'Sunbaked Ruins',
    laneEven: '#3b2c20',
    laneOdd: '#33251a',
    laneBorder: 'rgba(251, 146, 60, 0.18)',
    guideLine: 'rgba(253, 186, 116, 0.22)',
    forestBg: '#14110c',
    forestOuter: '#261f14',
    forestInner: '#382e1d',
    riverBg: '#12404a',
    riverWave: 'rgba(45, 212, 191, 0.25)',
    padDark: '#1c1816',
    padLight: '#221d1a',
    padStroke: 'rgba(251, 191, 36, 0.2)',
  },
];

// Hand-crafted flagship maps for each tier (Stages 1, 26, 51, 76)
const STAGE_1_RAW: string[] = [
  'FFPPPPFPPPPPFF',
  'FPPPPPFPPRPPPF',
  'SLLLPPPLLLLPPF',
  'FPPLPPPLPPLPPF',
  'FPPLPPPLPPLLLA',
  'FPRLPPPLPPRPPF',
  'FPRLLLLLPPPPRF',
  'FPPPPPRPPPPPFF',
  'FFPPPPPPPPFFFF',
];

const STAGE_26_RAW: string[] = [
  'FFPPPPPPPRPPFF',
  'FPPPPPPPRPPPFF',
  'FPPPPLLLLLLPPF',
  'FPPPPLPPPPLLLA',
  'SLLPPLPPPPRPPF',
  'FPLPPLLLLLLPPF',
  'FPLPPRPPPPLRPF',
  'FPLLLLLLLLLPPF',
  'FFPPPPPPPPFFFF',
];

const STAGE_51_RAW: string[] = [
  'FFPPPFPPRPPFFF',
  'SLLPPLLLLPPPPF',
  'FPLPPLPPLPPPRF',
  'FPLPPLPPLPPRPF',
  'FPLPPLPPLPPLLA',
  'FRLPPLPPLPPLPF',
  'FPLPPLPPLPPLPF',
  'FPLLLLPRLLLLPF',
  'FFPPPPFPPPPPFF',
];

const STAGE_76_RAW: string[] = [
  'FFPPPPFPPPPPFF',
  'SLLLLPPLLLLPPF',
  'FPPPLPPLPPLPPF',
  'FPRPLLLLPRLPPF',
  'FRRPPPPPPPLLLA',
  'FPRPLLLLPRLPPF',
  'FPPPLPPLPPLPPF',
  'SLLLLPPLLLLPPF',
  'FFPPPPFPPPPPFF',
];

function createSeededRng(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildGridFromLanes(
  lanes: GridCoord[][],
  seed: number,
  riverTarget: number,
  forestTarget: number,
): TileKind[][] {
  const grid: TileKind[][] = Array.from({ length: STAGE_GRID_ROWS }, () =>
    Array.from({ length: STAGE_GRID_COLS }, () => 'pad' as TileKind),
  );

  // Carve lane tiles from orthogonal segments
  for (const lane of lanes) {
    for (let i = 0; i < lane.length - 1; i++) {
      const a = lane[i];
      const b = lane[i + 1];
      const dx = Math.sign(b.col - a.col);
      const dy = Math.sign(b.row - a.row);
      let c = a.col;
      let r = a.row;
      while (true) {
        grid[r][c] = 'lane';
        if (c === b.col && r === b.row) break;
        c += dx;
        r += dy;
      }
    }
  }

  // Mark spawn portals & ancient target
  for (const lane of lanes) {
    const start = lane[0];
    grid[start.row][start.col] = 'spawn';
  }
  const primary = lanes[0];
  const ancient = primary[primary.length - 1];
  grid[ancient.row][ancient.col] = 'ancient';

  // Decorative/tactical border forest framing on edges (only on unused pad tiles)
  const edgeCandidates: GridCoord[] = [
    { col: 0, row: 0 },
    { col: 1, row: 0 },
    { col: 12, row: 0 },
    { col: 13, row: 0 },
    { col: 0, row: 8 },
    { col: 1, row: 8 },
    { col: 12, row: 8 },
    { col: 13, row: 8 },
  ];
  for (let r = 1; r <= 7; r++) {
    edgeCandidates.push({ col: 0, row: r });
    edgeCandidates.push({ col: 13, row: r });
  }
  for (const pt of edgeCandidates) {
    if (grid[pt.row][pt.col] === 'pad') {
      grid[pt.row][pt.col] = 'forest';
    }
  }

  // Deterministic internal obstacles & river hazards while preserving >= 36 buildable pads
  const rng = createSeededRng(seed);
  const padPool: GridCoord[] = [];
  for (let r = 0; r < STAGE_GRID_ROWS; r++) {
    for (let c = 1; c < STAGE_GRID_COLS - 1; c++) {
      if (grid[r][c] === 'pad') {
        padPool.push({ col: c, row: r });
      }
    }
  }

  // Shuffle padPool deterministically
  for (let i = padPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = padPool[i];
    padPool[i] = padPool[j];
    padPool[j] = tmp;
  }

  let padCount = 0;
  for (let r = 0; r < STAGE_GRID_ROWS; r++) {
    for (let c = 0; c < STAGE_GRID_COLS; c++) {
      if (grid[r][c] === 'pad') padCount += 1;
    }
  }

  let placedRivers = 0;
  let placedForests = 0;
  for (const pt of padPool) {
    if (padCount <= 36) break;
    if (placedRivers < riverTarget) {
      grid[pt.row][pt.col] = 'river';
      placedRivers += 1;
      padCount -= 1;
    } else if (placedForests < forestTarget) {
      grid[pt.row][pt.col] = 'forest';
      placedForests += 1;
      padCount -= 1;
    } else {
      break;
    }
  }

  return grid;
}

function normalizeCollinearLane(raw: GridCoord[]): GridCoord[] {
  const deduped: GridCoord[] = [];
  for (const pt of raw) {
    const prev = deduped[deduped.length - 1];
    if (!prev || prev.col !== pt.col || prev.row !== pt.row) {
      deduped.push(pt);
    }
  }
  const simplified: GridCoord[] = [];
  for (const pt of deduped) {
    while (simplified.length >= 2) {
      const a = simplified[simplified.length - 2];
      const b = simplified[simplified.length - 1];
      const collinearX = a.col === b.col && b.col === pt.col;
      const collinearY = a.row === b.row && b.row === pt.row;
      if (collinearX || collinearY) {
        simplified.pop();
      } else {
        break;
      }
    }
    simplified.push(pt);
  }
  return simplified;
}

// ---------------------------------------------------------------------------
// Generators for each difficulty tier (24 procedural maps per tier + 1 flagship)
// ---------------------------------------------------------------------------

function makeBeginnerLane(variant: number): {
  lanes: GridCoord[][];
  archetype: string;
  inspiredBy: string;
  description: string;
} {
  // 24 distinct S-curves, stepped terraces, and sweeping valleys
  const colTriplets: Array<[number, number, number]> = [
    [2, 6, 10],
    [3, 7, 11],
    [2, 7, 10],
    [3, 6, 10],
    [3, 7, 10],
    [2, 5, 9],
  ];
  const [c1, c2, c3] = colTriplets[variant % colTriplets.length];
  const rowSets: Array<[number, number, number, number]> = [
    [1, 6, 2, 5],
    [2, 7, 2, 4],
    [6, 2, 6, 3],
    [7, 2, 5, 3],
    [1, 5, 1, 6],
    [5, 1, 6, 2],
    [3, 7, 1, 5],
    [4, 1, 7, 3],
  ];
  const [rStart, rMid1, rMid2, rEnd] = rowSets[Math.floor(variant / 3) % rowSets.length];
  const flip = variant % 2 === 1;
  const r2 = flip ? (rMid1 >= 5 ? 6 : 2) : rMid1;
  const r3 = flip ? (rMid2 <= 3 ? 1 : 7) : rMid2;
  const finalR = rEnd === r3 ? (rEnd <= 3 ? 5 : 3) : rEnd;

  const lanes = [
    normalizeCollinearLane([
      { col: 0, row: rStart },
      { col: c1, row: rStart },
      { col: c1, row: r2 },
      { col: c2, row: r2 },
      { col: c2, row: r3 },
      { col: c3, row: r3 },
      { col: c3, row: finalR },
      { col: 13, row: finalR },
    ]),
  ];

  const inspirations = [
    'Bloons TD 6 · Cubism',
    'Bloons TD 6 · Resort',
    'Bloons TD 6 · Town Center',
    'Kingdom Rush · Southport',
    'Bloons TD 6 · Candy Falls',
    'Kingdom Rush · Twin Rivers',
  ];
  const archetypes = [
    'Winding S-Curve',
    'Twin-Bend Valley',
    'Stepped Meadow',
    'Wide Terrace Curve',
  ];
  return {
    lanes,
    archetype: archetypes[variant % archetypes.length],
    inspiredBy: inspirations[variant % inspirations.length],
    description:
      'Long sweeping lanes with wide high-ground stone pads built for overlapping crossfire.',
  };
}

function makeIntermediateLane(variant: number): {
  lanes: GridCoord[][];
  archetype: string;
  inspiredBy: string;
  description: string;
} {
  // 24 distinct central island loops & figure-U crossbacks (clean non-overlapping spirals)
  const leftCols = [2, 3];
  const innerLeftCols = [5, 6];
  const rightCols = [9, 10, 11];
  const leftCol = leftCols[variant % leftCols.length];
  const innerLeft = innerLeftCols[Math.floor(variant / 2) % innerLeftCols.length];
  const rightCol = rightCols[Math.floor(variant / 4) % rightCols.length];
  const clockwiseUp = Math.floor(variant / 12) % 2 === 0;

  let lane: GridCoord[];
  if (clockwiseUp) {
    // Enter mid-left, sweep bottom, loop back across middle, ascend to top, exit mid-upper-right
    const entryRow = variant % 3 === 0 ? 4 : 3;
    const botRow = variant % 2 === 0 ? 7 : 6;
    const midRow = botRow === 7 ? 5 : 4;
    const topRow = variant % 4 < 2 ? 1 : 2;
    const exitRow = topRow + 1;
    lane = normalizeCollinearLane([
      { col: 0, row: entryRow },
      { col: leftCol, row: entryRow },
      { col: leftCol, row: botRow },
      { col: rightCol, row: botRow },
      { col: rightCol, row: midRow },
      { col: innerLeft, row: midRow },
      { col: innerLeft, row: topRow },
      { col: rightCol, row: topRow },
      { col: rightCol, row: exitRow },
      { col: 13, row: exitRow },
    ]);
  } else {
    // Mirrored: enter mid-left, sweep top, loop back across middle, descend to bottom, exit lower-right
    const entryRow = variant % 3 === 0 ? 4 : 5;
    const topRow = variant % 2 === 0 ? 1 : 2;
    const midRow = topRow === 1 ? 3 : 4;
    const botRow = variant % 4 < 2 ? 7 : 6;
    const exitRow = botRow - 1;
    lane = normalizeCollinearLane([
      { col: 0, row: entryRow },
      { col: leftCol, row: entryRow },
      { col: leftCol, row: topRow },
      { col: rightCol, row: topRow },
      { col: rightCol, row: midRow },
      { col: innerLeft, row: midRow },
      { col: innerLeft, row: botRow },
      { col: rightCol, row: botRow },
      { col: rightCol, row: exitRow },
      { col: 13, row: exitRow },
    ]);
  }

  const inspirations = [
    'Bloons TD 6 · Park Path',
    'Bloons TD 6 · Winter Park',
    'Bloons TD 6 · Lotus Island',
    'Bloons TD 6 · Downstream',
    'Kingdom Rush · Silveroak',
    'Bloons TD 6 · KartsNDarts',
  ];
  const archetypes = [
    'Central Island Loop',
    'Spiral Citadel Ring',
    'Double-Pass Courtyard',
    'Twin-Pocket Loop',
  ];
  return {
    lanes: [lane],
    archetype: archetypes[variant % archetypes.length],
    inspiredBy: inspirations[variant % inspirations.length],
    description:
      'Looping track circling central islands so heroes engage every creep wave multiple times.',
  };
}

function makeAdvancedLane(variant: number): {
  lanes: GridCoord[][];
  archetype: string;
  inspiredBy: string;
  description: string;
} {
  // 24 distinct tight 4-column hairpin switchbacks
  const colSets: Array<[number, number, number, number]> = [
    [2, 5, 8, 11],
    [1, 4, 7, 10],
    [2, 4, 7, 10],
    [2, 5, 9, 11],
    [1, 4, 8, 11],
    [3, 5, 8, 10],
  ];
  const [c1, c2, c3, c4] = colSets[variant % colSets.length];
  const startTop = Math.floor(variant / 6) % 2 === 0;
  const topA = variant % 3 === 0 ? 2 : 1;
  const botA = variant % 4 === 1 ? 6 : 7;
  const topB = variant % 5 === 2 ? 2 : 1;
  const botB = variant % 3 === 2 ? 6 : 7;
  const ancientRows = [3, 4, 5];
  const ancientRow = ancientRows[Math.floor(variant / 2) % ancientRows.length];

  const lane = startTop
    ? normalizeCollinearLane([
        { col: 0, row: topA },
        { col: c1, row: topA },
        { col: c1, row: botA },
        { col: c2, row: botA },
        { col: c2, row: topB },
        { col: c3, row: topB },
        { col: c3, row: botB },
        { col: c4, row: botB },
        { col: c4, row: ancientRow },
        { col: 13, row: ancientRow },
      ])
    : normalizeCollinearLane([
        { col: 0, row: botA },
        { col: c1, row: botA },
        { col: c1, row: topA },
        { col: c2, row: topA },
        { col: c2, row: botB },
        { col: c3, row: botB },
        { col: c3, row: topB },
        { col: c4, row: topB },
        { col: c4, row: ancientRow },
        { col: 13, row: ancientRow },
      ]);

  const inspirations = [
    'Kingdom Rush · Dark Forge',
    'Bloons TD 6 · Rake',
    'Bloons TD 6 · Chutes',
    'Kingdom Rush · Citadel',
    'Bloons TD 6 · Haunted',
    'Kingdom Rush · Wasteland',
  ];
  const archetypes = [
    'Hairpin Choke Plazas',
    'Obsidian Switchbacks',
    'Tight Canyon Gauntlet',
    'Serpentine Chokepoints',
  ];
  return {
    lanes: [lane],
    archetype: archetypes[variant % archetypes.length],
    inspiredBy: inspirations[variant % inspirations.length],
    description:
      'Tight vertical hairpin switchbacks with narrow river-flanked chokes built for cleave & stuns.',
  };
}

function makeExpertLanes(
  variant: number,
  isTripleSiege: boolean,
): {
  lanes: GridCoord[][];
  archetype: string;
  inspiredBy: string;
  description: string;
} {
  if (isTripleSiege) {
    const mergeCol = variant % 2 === 0 ? 10 : 11;
    const cTop1 = 3 + (variant % 2);
    const cTop2 = 7 + (variant % 2);
    const cMid1 = 2 + (variant % 2);
    const cMid2 = 6 + (variant % 2);
    const topLane = normalizeCollinearLane([
      { col: 0, row: 1 },
      { col: cTop1, row: 1 },
      { col: cTop1, row: 2 },
      { col: cTop2, row: 2 },
      { col: cTop2, row: 1 },
      { col: mergeCol, row: 1 },
      { col: mergeCol, row: 4 },
      { col: 13, row: 4 },
    ]);
    const midLane = normalizeCollinearLane([
      { col: 0, row: 4 },
      { col: cMid1, row: 4 },
      { col: cMid1, row: 3 },
      { col: cMid2, row: 3 },
      { col: cMid2, row: 4 },
      { col: 13, row: 4 },
    ]);
    const botLane = normalizeCollinearLane([
      { col: 0, row: 7 },
      { col: cTop1, row: 7 },
      { col: cTop1, row: 6 },
      { col: cTop2, row: 6 },
      { col: cTop2, row: 7 },
      { col: mergeCol, row: 7 },
      { col: mergeCol, row: 4 },
      { col: 13, row: 4 },
    ]);
    return {
      lanes: [topLane, midLane, botLane],
      archetype: 'Triple-Gate Siege',
      inspiredBy: 'Bloons TD 6 · Bloody Puddles',
      description:
        'Three Dire spawn gates march simultaneously along north, center, and south fronts.',
    };
  }

  // 20 distinct Dual-Gate converging layouts
  const topConfigs: Array<[number, number, number, number, number]> = [
    [1, 3, 4, 7, 10],
    [2, 3, 3, 7, 10],
    [1, 2, 4, 8, 11],
    [1, 3, 3, 6, 10],
    [2, 1, 4, 7, 11],
  ];
  const botConfigs: Array<[number, number, number, number, number]> = [
    [7, 5, 4, 7, 10],
    [6, 5, 3, 7, 10],
    [7, 6, 4, 8, 11],
    [7, 5, 3, 6, 10],
    [6, 7, 4, 7, 11],
  ];
  const [topSpawn, topInner, c1a, c2a, mergeA] =
    topConfigs[variant % topConfigs.length];
  const [botSpawn, botInner, c1b, c2b, mergeB] =
    botConfigs[Math.floor(variant / 3) % botConfigs.length];
  const mergeCol = variant % 2 === 0 ? mergeA : mergeB;
  const topOuter = topSpawn === 1 ? (variant % 4 === 1 ? 2 : 1) : 1;
  const botOuter = botSpawn === 7 ? (variant % 4 === 2 ? 6 : 7) : 7;

  const topLane = normalizeCollinearLane([
    { col: 0, row: topSpawn },
    { col: c1a, row: topSpawn },
    { col: c1a, row: topInner },
    { col: c2a, row: topInner },
    { col: c2a, row: topOuter },
    { col: mergeCol, row: topOuter },
    { col: mergeCol, row: 4 },
    { col: 13, row: 4 },
  ]);

  const botLane = normalizeCollinearLane([
    { col: 0, row: botSpawn },
    { col: c1b, row: botSpawn },
    { col: c1b, row: botInner },
    { col: c2b, row: botInner },
    { col: c2b, row: botOuter },
    { col: mergeCol, row: botOuter },
    { col: mergeCol, row: 4 },
    { col: 13, row: 4 },
  ]);

  const inspirations = [
    'Bloons TD 6 · Muddy Puddles',
    'Bloons TD 6 · Dark Castle',
    'Bloons TD 6 · Quad',
    'Kingdom Rush · Pandemonium',
    'Bloons TD 6 · Workshop',
    'Kingdom Rush · Sunken Citadel',
  ];
  const archetypes = [
    'Dual-Lane Convergence',
    'Split-Front Pinch',
    'Twin-Gate Gauntlet',
    'Asymmetric Convergence',
  ];
  return {
    lanes: [topLane, botLane],
    archetype: archetypes[variant % archetypes.length],
    inspiredBy: inspirations[variant % inspirations.length],
    description:
      'Two Dire gates march down split flanks before converging at the final choke.',
  };
}

const BEGINNER_NAMES = [
  'Radiant Highground',
  'Sunlit Clearing',
  'Whispering Glade',
  'Mossbridge Crossing',
  'Dawnstone Terrace',
  'Timberline Bend',
  'Verdant Outpost',
  'Silverbrook Valley',
  'Lantern Causeway',
  'Oakheart Rise',
  'Moonwell Path',
  'Windward Trail',
  'Highland Watch',
  'Creekside Rampart',
  'Willowbank Pass',
  'Briarwood Curve',
  'Gilded Footpath',
  'Stonegate Hollow',
  'Cloverfield Steps',
  'Shrine Approach',
  'Misty Orchard',
  'Dewdrop Ridge',
  'Bramble Crossing',
  'Pinecrest Bend',
  'Sanctuary Promenade',
];

const INTERMEDIATE_NAMES = [
  'Emerald Meadow Loop',
  'Lotus Courtyard',
  'Twin-Bridge Ring',
  'Frostveil Basin',
  'Jade Spire Orbit',
  'Banyan Bastion',
  'Clockwork Atrium',
  'Amber Carousel',
  'Riverstone Keep',
  'Sunken Cloister',
  'Starlight Terrace',
  'Highwater Loop',
  'Crescent Island',
  'Thornwall Circuit',
  'Runestone Plaza',
  'Tidepool Spiral',
  'Bastion Square',
  'Vanguard Eddy',
  'Moonlit Cloister',
  'Saffron Promenade',
  'Ancient Quay',
  'Crownward Orbit',
  'Whispering Eddy',
  'Aegis Courtyard',
  'Golem Roundabout',
];

const ADVANCED_NAMES = [
  "Serpent's Switchback",
  'Obsidian Gorge',
  'Cinderforge Pass',
  'Razorback Chute',
  'Direfang Canyon',
  'Viper Trench',
  'Searing Hairpin',
  'Shadowfen Zigzag',
  'Ironclad Defile',
  'Ashfall Ravine',
  'Hellfire Corridor',
  'Bloodstone Fold',
  'Blighted Switch',
  'Riftweaver Choke',
  'Crimson Crevasse',
  'Magma Cascade',
  'Netherstep Gorge',
  'Scourge Stairway',
  'Brimstone Bend',
  'Fury Ridge',
  'Pyre Trench',
  'Cursed Gauntlet',
  'Shatterrock Pass',
  'Ashen Crucible',
  "Dreadlord's Narrow",
];

const EXPERT_NAMES = [
  'Twin Puddles Split',
  'Mire Convergence',
  'Forked Cataclysm',
  'Abyssal Pincer',
  'Triple-Gate Siege',
  'Dire Twin Crossing',
  'Swampfire Confluence',
  'Shattered Causeway',
  'Venomfork Marsh',
  'Twin-Front Crucible',
  'Chaos Confluence',
  'Bogwarden Split',
  'Roshan Vanguard',
  'Dualspire Chokehold',
  'Stormfront Divide',
  'Voidrift Confluence',
  'Blightwater Merge',
  'Citadel Breach',
  'Frostburn Pincer',
  'Doomgate Flank',
  'Obsidian Confluence',
  'Bloodmoon Siege',
  'Dreadmire Fork',
  'Aegis Last Stand',
  'Ancient Sanctum Finale',
];

function buildAllStages(): StageDef[] {
  const stages: StageDef[] = [];
  const usedSignatures = new Set<string>();

  const pushUniqueStage = (stage: StageDef, seedOffset: number) => {
    let candidate = stage;
    let salt = 0;
    while (usedSignatures.has(candidate.rawMap.join('\n')) && salt < 120) {
      salt += 1;
      const riverCount = 2 + ((seedOffset + salt) % 4);
      const forestCount = 2 + ((seedOffset * 3 + salt) % 5);
      const grid = buildGridFromLanes(
        candidate.lanes,
        seedOffset * 97 + salt * 31,
        riverCount,
        forestCount,
      );
      candidate = {
        ...candidate,
        grid,
        rawMap: gridToRawMap(grid),
      };
    }
    usedSignatures.add(candidate.rawMap.join('\n'));
    stages.push(candidate);
  };

  // Stages 1..25: Beginner
  for (let i = 0; i < 25; i++) {
    const stageNumber = i + 1;
    if (i === 0) {
      const grid = parseRawMap(STAGE_1_RAW);
      pushUniqueStage(
        {
          id: 'radiant_highground',
          stageNumber: 1,
          name: BEGINNER_NAMES[0],
          shortName: 'S1 · S-Curve',
          archetype: 'Winding S-Curve',
          inspiredBy: 'Bloons TD 6 · Logs',
          difficultyLabel: 'Beginner',
          description:
            'Long S-curve valley with broad center stone pads for overlapping crossfire.',
          rawMap: STAGE_1_RAW,
          grid,
          lanes: [
            [
              { col: 0, row: 2 },
              { col: 3, row: 2 },
              { col: 3, row: 6 },
              { col: 7, row: 6 },
              { col: 7, row: 2 },
              { col: 10, row: 2 },
              { col: 10, row: 4 },
              { col: 13, row: 4 },
            ],
          ],
          theme: STAGE_THEMES[0],
        },
        stageNumber,
      );
    } else {
      const spec = makeBeginnerLane(i - 1);
      const grid = buildGridFromLanes(
        spec.lanes,
        stageNumber * 131,
        2 + (i % 3),
        3 + (i % 4),
      );
      const name = BEGINNER_NAMES[i];
      pushUniqueStage(
        {
          id: `stage_${stageNumber}`,
          stageNumber,
          name,
          shortName: `S${stageNumber} · ${name.split(' ')[0]}`,
          archetype: spec.archetype,
          inspiredBy: spec.inspiredBy,
          difficultyLabel: 'Beginner',
          description: spec.description,
          rawMap: gridToRawMap(grid),
          grid,
          lanes: spec.lanes,
          theme: STAGE_THEMES[[0, 1, 4, 5, 7][i % 5]],
        },
        stageNumber,
      );
    }
  }

  // Stages 26..50: Intermediate
  for (let i = 0; i < 25; i++) {
    const stageNumber = 26 + i;
    if (i === 0) {
      const grid = parseRawMap(STAGE_26_RAW);
      pushUniqueStage(
        {
          id: 'emerald_loop',
          stageNumber: 26,
          name: INTERMEDIATE_NAMES[0],
          shortName: 'S26 · Island Loop',
          archetype: 'Central Island Loop',
          inspiredBy: 'Bloons TD 6 · Monkey Meadow',
          difficultyLabel: 'Intermediate',
          description:
            'Spiral track circling central high-ground islands so heroes strike creeps twice.',
          rawMap: STAGE_26_RAW,
          grid,
          lanes: [
            [
              { col: 0, row: 4 },
              { col: 2, row: 4 },
              { col: 2, row: 7 },
              { col: 10, row: 7 },
              { col: 10, row: 5 },
              { col: 5, row: 5 },
              { col: 5, row: 2 },
              { col: 10, row: 2 },
              { col: 10, row: 3 },
              { col: 13, row: 3 },
            ],
          ],
          theme: STAGE_THEMES[1],
        },
        stageNumber,
      );
    } else {
      const spec = makeIntermediateLane(i - 1);
      const grid = buildGridFromLanes(
        spec.lanes,
        stageNumber * 197,
        3 + (i % 3),
        3 + (i % 4),
      );
      const name = INTERMEDIATE_NAMES[i];
      pushUniqueStage(
        {
          id: `stage_${stageNumber}`,
          stageNumber,
          name,
          shortName: `S${stageNumber} · ${name.split(' ')[0]}`,
          archetype: spec.archetype,
          inspiredBy: spec.inspiredBy,
          difficultyLabel: 'Intermediate',
          description: spec.description,
          rawMap: gridToRawMap(grid),
          grid,
          lanes: spec.lanes,
          theme: STAGE_THEMES[[1, 4, 5, 6, 0][i % 5]],
        },
        stageNumber,
      );
    }
  }

  // Stages 51..75: Advanced
  for (let i = 0; i < 25; i++) {
    const stageNumber = 51 + i;
    if (i === 0) {
      const grid = parseRawMap(STAGE_51_RAW);
      pushUniqueStage(
        {
          id: 'serpents_switchback',
          stageNumber: 51,
          name: ADVANCED_NAMES[0],
          shortName: 'S51 · Switchback',
          archetype: 'Hairpin Choke Plazas',
          inspiredBy: "Kingdom Rush · Serpent's Pass",
          difficultyLabel: 'Advanced',
          description:
            'Tight vertical switchbacks through volcanic canyons built for AoE cleave and stuns.',
          rawMap: STAGE_51_RAW,
          grid,
          lanes: [
            [
              { col: 0, row: 1 },
              { col: 2, row: 1 },
              { col: 2, row: 7 },
              { col: 5, row: 7 },
              { col: 5, row: 1 },
              { col: 8, row: 1 },
              { col: 8, row: 7 },
              { col: 11, row: 7 },
              { col: 11, row: 4 },
              { col: 13, row: 4 },
            ],
          ],
          theme: STAGE_THEMES[2],
        },
        stageNumber,
      );
    } else {
      const spec = makeAdvancedLane(i - 1);
      const grid = buildGridFromLanes(
        spec.lanes,
        stageNumber * 251,
        3 + (i % 4),
        4 + (i % 4),
      );
      const name = ADVANCED_NAMES[i];
      pushUniqueStage(
        {
          id: `stage_${stageNumber}`,
          stageNumber,
          name,
          shortName: `S${stageNumber} · ${name.split(' ')[0]}`,
          archetype: spec.archetype,
          inspiredBy: spec.inspiredBy,
          difficultyLabel: 'Advanced',
          description: spec.description,
          rawMap: gridToRawMap(grid),
          grid,
          lanes: spec.lanes,
          theme: STAGE_THEMES[[2, 6, 7, 4, 3][i % 5]],
        },
        stageNumber,
      );
    }
  }

  // Stages 76..100: Expert
  for (let i = 0; i < 25; i++) {
    const stageNumber = 76 + i;
    if (i === 0) {
      const grid = parseRawMap(STAGE_76_RAW);
      pushUniqueStage(
        {
          id: 'muddy_puddles_twin',
          stageNumber: 76,
          name: EXPERT_NAMES[0],
          shortName: 'S76 · Twin Gates',
          archetype: 'Dual-Lane Convergence',
          inspiredBy: 'Bloons TD 6 · Muddy Puddles',
          difficultyLabel: 'Expert',
          description:
            'Two Dire gates march along north and south mud flats before converging at the shrine.',
          rawMap: STAGE_76_RAW,
          grid,
          lanes: [
            [
              { col: 0, row: 1 },
              { col: 4, row: 1 },
              { col: 4, row: 3 },
              { col: 7, row: 3 },
              { col: 7, row: 1 },
              { col: 10, row: 1 },
              { col: 10, row: 4 },
              { col: 13, row: 4 },
            ],
            [
              { col: 0, row: 7 },
              { col: 4, row: 7 },
              { col: 4, row: 5 },
              { col: 7, row: 5 },
              { col: 7, row: 7 },
              { col: 10, row: 7 },
              { col: 10, row: 4 },
              { col: 13, row: 4 },
            ],
          ],
          theme: STAGE_THEMES[3],
        },
        stageNumber,
      );
    } else {
      const isTripleSiege = stageNumber === 80 || stageNumber === 88 || stageNumber === 94 || stageNumber === 100;
      const spec = makeExpertLanes(i - 1, isTripleSiege);
      const grid = buildGridFromLanes(
        spec.lanes,
        stageNumber * 313,
        4 + (i % 4),
        3 + (i % 4),
      );
      const name = EXPERT_NAMES[i];
      pushUniqueStage(
        {
          id: `stage_${stageNumber}`,
          stageNumber,
          name,
          shortName: `S${stageNumber} · ${isTripleSiege ? 'Triple Siege' : name.split(' ')[0]}`,
          archetype: spec.archetype,
          inspiredBy: spec.inspiredBy,
          difficultyLabel: 'Expert',
          description: spec.description,
          rawMap: gridToRawMap(grid),
          grid,
          lanes: spec.lanes,
          theme: STAGE_THEMES[[3, 2, 6, 4, 7][i % 5]],
        },
        stageNumber,
      );
    }
  }

  return stages;
}

export const STAGE_LIST: StageDef[] = buildAllStages();

export const STAGE_BY_ID: Record<StageId, StageDef> = Object.fromEntries(
  STAGE_LIST.map((stage) => [stage.id, stage]),
);

const STAGE_INDEX_BY_ID: Record<StageId, number> = Object.fromEntries(
  STAGE_LIST.map((stage, idx) => [stage.id, idx]),
);

export const STAGES_BY_TIER: Record<StageDifficultyTier, StageDef[]> = {
  Beginner: STAGE_LIST.filter((s) => s.difficultyLabel === 'Beginner'),
  Intermediate: STAGE_LIST.filter((s) => s.difficultyLabel === 'Intermediate'),
  Advanced: STAGE_LIST.filter((s) => s.difficultyLabel === 'Advanced'),
  Expert: STAGE_LIST.filter((s) => s.difficultyLabel === 'Expert'),
};

export const DEFAULT_STAGE_ID: StageId = STAGE_LIST[0].id;

export { STAGE_THEMES };

export const CUSTOM_STAGES_KEY = 'dota_defense_td_custom_stages';

export function extractLanesFromGrid(grid: TileKind[][]): GridCoord[][] {
  const spawns: GridCoord[] = [];
  const ancients = new Set<string>();

  for (let r = 0; r < STAGE_GRID_ROWS; r++) {
    for (let c = 0; c < STAGE_GRID_COLS; c++) {
      const tile = grid[r]?.[c];
      if (tile === 'spawn') spawns.push({ col: c, row: r });
      else if (tile === 'ancient') ancients.add(`${c},${r}`);
    }
  }

  if (spawns.length === 0 || ancients.size === 0) return [];

  const lanes: GridCoord[][] = [];
  const dirs = [
    { dc: 1, dr: 0 },
    { dc: -1, dr: 0 },
    { dc: 0, dr: 1 },
    { dc: 0, dr: -1 },
  ];

  for (const spawn of spawns) {
    const queue: GridCoord[] = [spawn];
    const parent = new Map<string, GridCoord | null>();
    parent.set(`${spawn.col},${spawn.row}`, null);
    let foundAncient: GridCoord | null = null;

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const key = `${curr.col},${curr.row}`;
      if (ancients.has(key)) {
        foundAncient = curr;
        break;
      }
      for (const { dc, dr } of dirs) {
        const nc = curr.col + dc;
        const nr = curr.row + dr;
        if (nc < 0 || nc >= STAGE_GRID_COLS || nr < 0 || nr >= STAGE_GRID_ROWS) continue;
        const nKey = `${nc},${nr}`;
        if (parent.has(nKey)) continue;
        const tile = grid[nr]?.[nc];
        if (tile !== 'lane' && tile !== 'ancient' && tile !== 'spawn') continue;
        parent.set(nKey, curr);
        queue.push({ col: nc, row: nr });
      }
    }

    if (!foundAncient) continue;

    // Reconstruct tile-by-tile path
    const rawPath: GridCoord[] = [];
    let cur: GridCoord | null = foundAncient;
    while (cur) {
      rawPath.push(cur);
      cur = parent.get(`${cur.col},${cur.row}`) ?? null;
    }
    rawPath.reverse();

    // Compress collinear points into clean orthogonal corner waypoints
    const simplified: GridCoord[] = [];
    for (let i = 0; i < rawPath.length; i++) {
      if (i === 0 || i === rawPath.length - 1) {
        simplified.push(rawPath[i]);
        continue;
      }
      const prev = rawPath[i - 1];
      const curr = rawPath[i];
      const next = rawPath[i + 1];
      const dx1 = Math.sign(curr.col - prev.col);
      const dy1 = Math.sign(curr.row - prev.row);
      const dx2 = Math.sign(next.col - curr.col);
      const dy2 = Math.sign(next.row - curr.row);
      if (dx1 !== dx2 || dy1 !== dy2) {
        simplified.push(curr);
      }
    }
    if (simplified.length >= 2) {
      lanes.push(simplified);
    }
  }

  return lanes;
}

export interface CustomStageInput {
  id?: string;
  name: string;
  difficultyLabel?: StageDifficultyTier;
  themeIdx?: number;
  rawMap: string[];
}

export function buildCustomStageDef(
  input: CustomStageInput,
  indexOffset = 1,
): { stage: StageDef | null; error: string | null } {
  if (!Array.isArray(input.rawMap) || input.rawMap.length !== STAGE_GRID_ROWS) {
    return { stage: null, error: `Map must have ${STAGE_GRID_ROWS} rows.` };
  }
  for (let r = 0; r < STAGE_GRID_ROWS; r++) {
    if (typeof input.rawMap[r] !== 'string' || input.rawMap[r].length !== STAGE_GRID_COLS) {
      return { stage: null, error: `Row ${r + 1} must be ${STAGE_GRID_COLS} characters.` };
    }
  }

  const grid = parseRawMap(input.rawMap);
  let padsCount = 0;
  for (let r = 0; r < STAGE_GRID_ROWS; r++) {
    for (let c = 0; c < STAGE_GRID_COLS; c++) {
      if (grid[r][c] === 'pad') padsCount += 1;
    }
  }
  if (padsCount < 3) {
    return { stage: null, error: 'Place at least 3 stone build pads (P) for heroes.' };
  }

  const lanes = extractLanesFromGrid(grid);
  if (lanes.length === 0) {
    return {
      stage: null,
      error: 'Connect at least one Dire Spawn (S) to an Ancient Shrine (A) using Lane tiles (L).',
    };
  }

  const cleanName = (input.name || 'Custom Citadel').trim().slice(0, 32) || 'Custom Citadel';
  const id =
    input.id && input.id.startsWith('custom_')
      ? input.id
      : `custom_${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'map'}_${indexOffset}`;
  const theme = STAGE_THEMES[Math.abs(input.themeIdx ?? 0) % STAGE_THEMES.length];

  const stage: StageDef = {
    id,
    stageNumber: 100 + indexOffset,
    name: cleanName,
    shortName: `Custom · ${cleanName.slice(0, 12)}`,
    archetype: lanes.length > 1 ? 'Custom Multi-Lane' : 'Custom Battlefield',
    inspiredBy: 'Community Map Editor',
    difficultyLabel: input.difficultyLabel ?? 'Intermediate',
    description: `Player-forged ${lanes.length}-lane battlefield (${padsCount} build pads).`,
    rawMap: [...input.rawMap],
    grid,
    lanes,
    theme,
    isCustom: true,
  };
  return { stage, error: null };
}

export const CUSTOM_STAGE_LIST: StageDef[] = [];

export function registerCustomStage(stage: StageDef): void {
  STAGE_BY_ID[stage.id] = stage;
  const idx = CUSTOM_STAGE_LIST.findIndex((s) => s.id === stage.id);
  if (idx >= 0) CUSTOM_STAGE_LIST[idx] = stage;
  else CUSTOM_STAGE_LIST.push(stage);
}

export function deleteCustomStage(stageId: StageId): void {
  if (!(stageId in STAGE_BY_ID) || !STAGE_BY_ID[stageId]?.isCustom) return;
  delete STAGE_BY_ID[stageId];
  const idx = CUSTOM_STAGE_LIST.findIndex((s) => s.id === stageId);
  if (idx >= 0) CUSTOM_STAGE_LIST.splice(idx, 1);
  saveCustomStages();
}

export function saveCustomStages(): void {
  if (typeof window === 'undefined') return;
  try {
    const payload = CUSTOM_STAGE_LIST.map((s) => ({
      id: s.id,
      name: s.name,
      difficultyLabel: s.difficultyLabel,
      themeIdx: Math.max(0, STAGE_THEMES.indexOf(s.theme)),
      rawMap: s.rawMap,
    }));
    window.localStorage.setItem(CUSTOM_STAGES_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function loadCustomStages(): StageDef[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_STAGES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomStageInput[];
    if (!Array.isArray(parsed)) return [];
    CUSTOM_STAGE_LIST.length = 0;
    parsed.forEach((entry, idx) => {
      const built = buildCustomStageDef(entry, idx + 1);
      if (built.stage) {
        registerCustomStage(built.stage);
      }
    });
    return [...CUSTOM_STAGE_LIST];
  } catch {
    return [];
  }
}

loadCustomStages();

export function getAllAvailableStages(): StageDef[] {
  return [...STAGE_LIST, ...CUSTOM_STAGE_LIST];
}

export function getNextStageId(currentStageId: StageId): StageId | null {
  const idx = STAGE_INDEX_BY_ID[currentStageId];
  if (idx === undefined || idx < 0 || idx + 1 >= STAGE_LIST.length) return null;
  return STAGE_LIST[idx + 1].id;
}

export function resolveStageId(raw: string | null | undefined): StageId | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed in STAGE_BY_ID) return trimmed;
  const asNum = Number(trimmed);
  if (Number.isInteger(asNum) && asNum >= 1 && asNum <= STAGE_LIST.length) {
    return STAGE_LIST[asNum - 1].id;
  }
  return null;
}
