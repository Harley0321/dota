import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Map as MapIcon, Play, Plus, Trash2, Upload, X } from 'lucide-react';
import { GRID_COLS, GRID_ROWS } from '../game/data';
import {
  buildCustomStageDef,
  CUSTOM_STAGE_LIST,
  deleteCustomStage,
  registerCustomStage,
  saveCustomStages,
  STAGE_THEMES,
} from '../game/stages';
import type { StageDifficultyTier, StageId, TileKind } from '../game/types';
import { StageMiniMap } from './StageMiniMap';

interface MapWorkshopModalProps {
  open: boolean;
  onPlayCustomStage: (stageId: StageId) => void;
  onStagesChanged: () => void;
  onClose: () => void;
}

type BrushTool = {
  char: 'P' | 'L' | 'F' | 'R' | 'S' | 'A';
  label: string;
  tileKind: TileKind;
  swatch: string;
};

const BRUSH_TOOLS: BrushTool[] = [
  { char: 'P', label: 'Stone Pad (Hero)', tileKind: 'pad', swatch: 'bg-slate-600' },
  { char: 'L', label: 'Dire Lane', tileKind: 'lane', swatch: 'bg-amber-700' },
  { char: 'F', label: 'Forest Tree', tileKind: 'forest', swatch: 'bg-emerald-700' },
  { char: 'R', label: 'River', tileKind: 'river', swatch: 'bg-sky-700' },
  { char: 'S', label: 'Dire Spawn', tileKind: 'spawn', swatch: 'bg-red-600' },
  { char: 'A', label: 'Ancient Shrine', tileKind: 'ancient', swatch: 'bg-emerald-400' },
];

export const WORK_PRESETS: Array<{
  name: string;
  difficulty: StageDifficultyTier;
  themeIdx: number;
  rawMap: string[];
}> = [
  {
    name: 'Twin Serpent Citadel',
    difficulty: 'Intermediate',
    themeIdx: 0,
    rawMap: [
      'FFPPPPPPPPPPFF',
      'SLLLLPPPPPPPFF',
      'FFPPLPPPPLLLLA',
      'FFPPLLLLLLPPFF',
      'RRRRRRRRRLRRRR',
      'FFPPPPPPPLPPFF',
      'SLLLLLLLLLPPPF',
      'FFPPPPPPPPPPFF',
      'FFFFFFFFFFFFFF',
    ],
  },
  {
    name: 'River Crossroads',
    difficulty: 'Advanced',
    themeIdx: 2,
    rawMap: [
      'FFPPPRRRPPPFFF',
      'FFPPPRRRPPPPPF',
      'SLLLLLLPPPPPFF',
      'FFPPPRLPPPPPPP',
      'RRRRRRLRRRRRRR',
      'FFPPPRLLLLLLLA',
      'FFPPPPPPPPPPLF',
      'SLLLLLLLLLLLLF',
      'FFFFFFFFFFFFFF',
    ],
  },
  {
    name: 'Labyrinth Courtyard',
    difficulty: 'Beginner',
    themeIdx: 1,
    rawMap: [
      'PPPPPPPPPPPPPP',
      'PPPPPPPPPPPPPP',
      'SPPPPPPPPPPPPA',
      'LLLLLLLLLLLLLL',
      'PPPPPPPPPPPPPP',
      'PPPPPPPPPPPPPP',
      'PPPPPPPPPPPPPP',
      'RRRRRRRRRRRRRR',
      'FFFFFFFFFFFFFF',
    ],
  },
];

const TILE_CELL_CLASSES: Record<string, string> = {
  P: 'bg-[#253042] border-slate-600/80 text-slate-300',
  L: 'bg-[#423223] border-amber-700/70 text-amber-200',
  F: 'bg-[#123322] border-emerald-700/70 text-emerald-300',
  R: 'bg-[#133554] border-sky-600/70 text-sky-200',
  S: 'bg-red-800 border-red-400 text-white font-extrabold',
  A: 'bg-emerald-600 border-emerald-200 text-slate-950 font-extrabold',
};

export const MapWorkshopModal: React.FC<MapWorkshopModalProps> = React.memo(
  ({ open, onPlayCustomStage, onStagesChanged, onClose }) => {
    const [mapName, setMapName] = useState('Twin Serpent Citadel');
    const [difficulty, setDifficulty] = useState<StageDifficultyTier>('Intermediate');
    const [themeIdx, setThemeIdx] = useState(0);
    const [brush, setBrush] = useState<BrushTool['char']>('L');
    const [rawMap, setRawMap] = useState<string[]>(() => [...WORK_PRESETS[0].rawMap]);
    const [editingId, setEditingId] = useState<string | undefined>(undefined);
    const [jsonText, setJsonText] = useState('');
    const [jsonPanelOpen, setJsonPanelOpen] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [refreshTick, setRefreshTick] = useState(0);

    const validation = useMemo(
      () =>
        buildCustomStageDef(
          {
            id: editingId,
            name: mapName,
            difficultyLabel: difficulty,
            themeIdx,
            rawMap,
          },
          CUSTOM_STAGE_LIST.length + 1,
        ),
      [editingId, mapName, difficulty, themeIdx, rawMap],
    );

    if (!open) return null;

    const customMaps = [...CUSTOM_STAGE_LIST];
    void refreshTick;

    const paintCell = (row: number, col: number) => {
      setRawMap((prev) =>
        prev.map((line, rIdx) => {
          if (rIdx !== row) return line;
          return line.slice(0, col) + brush + line.slice(col + 1);
        }),
      );
      setFeedback(null);
    };

    const handleLoadPreset = (preset: (typeof WORK_PRESETS)[number]) => {
      setEditingId(undefined);
      setMapName(preset.name);
      setDifficulty(preset.difficulty);
      setThemeIdx(preset.themeIdx);
      setRawMap([...preset.rawMap]);
      setFeedback(`Loaded preset "${preset.name}".`);
    };

    const handleSaveMap = (): StageId | null => {
      if (!validation.stage) {
        setFeedback(validation.error ?? 'Invalid map layout.');
        return null;
      }
      registerCustomStage(validation.stage);
      saveCustomStages();
      setEditingId(validation.stage.id);
      setRefreshTick((t) => t + 1);
      onStagesChanged();
      setFeedback(`Saved "${validation.stage.name}" to your Custom Maps!`);
      return validation.stage.id;
    };

    const handleSaveAndPlay = () => {
      const savedId = handleSaveMap();
      if (savedId) {
        onPlayCustomStage(savedId);
        onClose();
      }
    };

    const handleExportJson = () => {
      const payload = JSON.stringify(
        {
          name: mapName,
          difficultyLabel: difficulty,
          themeIdx,
          rawMap,
        },
        null,
        2,
      );
      setJsonText(payload);
      setJsonPanelOpen(true);
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        void navigator.clipboard.writeText(payload).catch(() => {});
      }
      setFeedback('Exported map blueprint JSON below.');
    };

    const handleImportJson = () => {
      try {
        const parsed = JSON.parse(jsonText) as {
          name?: string;
          difficultyLabel?: StageDifficultyTier;
          themeIdx?: number;
          rawMap?: string[];
        };
        const check = buildCustomStageDef({
          name: parsed.name ?? 'Imported Map',
          difficultyLabel: parsed.difficultyLabel ?? 'Intermediate',
          themeIdx: parsed.themeIdx ?? 0,
          rawMap: parsed.rawMap ?? [],
        });
        if (!check.stage || !parsed.rawMap) {
          setFeedback(check.error ?? 'Invalid JSON map format.');
          return;
        }
        setEditingId(undefined);
        setMapName(check.stage.name);
        setDifficulty(check.stage.difficultyLabel);
        setThemeIdx(parsed.themeIdx ?? 0);
        setRawMap([...parsed.rawMap]);
        setFeedback(`Imported "${check.stage.name}" successfully!`);
      } catch {
        setFeedback('Could not parse JSON — paste valid exported map JSON.');
      }
    };

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="map-workshop-title"
        data-testid="map-workshop-modal"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="animate-modal-in flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-[#0f1522]/96 text-slate-100 shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15">
                <MapIcon className="h-5 w-5 text-amber-300" aria-hidden="true" />
              </div>
              <div>
                <h2 id="map-workshop-title" className="font-display text-xl font-bold text-slate-50">
                  Battlefield Map Workshop
                </h2>
                <p className="text-xs text-slate-400">
                  Design custom 14×9 lanes, connect Dire Spawns (S) to Ancient Shrines (A), and play immediately
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close map workshop modal"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {/* Metadata & Presets */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-lg border border-slate-800 bg-[#0b0f18] p-3">
              <div>
                <label htmlFor="workshop-map-name" className="block text-[11px] font-semibold text-slate-300">
                  Battlefield Name
                </label>
                <input
                  id="workshop-map-name"
                  type="text"
                  maxLength={32}
                  value={mapName}
                  onChange={(e) => setMapName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="workshop-map-tier" className="block text-[11px] font-semibold text-slate-300">
                  Difficulty Tier
                </label>
                <select
                  id="workshop-map-tier"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as StageDifficultyTier)}
                  className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:border-amber-400 focus:outline-none"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                  <option value="Expert">Expert</option>
                </select>
              </div>

              <div>
                <label htmlFor="workshop-map-theme" className="block text-[11px] font-semibold text-slate-300">
                  Biome Theme
                </label>
                <select
                  id="workshop-map-theme"
                  value={themeIdx}
                  onChange={(e) => setThemeIdx(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:border-amber-400 focus:outline-none"
                >
                  {STAGE_THEMES.map((theme, idx) => (
                    <option key={theme.name} value={idx}>
                      {theme.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Presets + Brush Palette */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Terrain tile brush">
                {BRUSH_TOOLS.map((tool) => {
                  const active = brush === tool.char;
                  return (
                    <button
                      key={tool.char}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setBrush(tool.char)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span className={`h-2.5 w-2.5 rounded-xs ${tool.swatch}`} aria-hidden="true" />
                      <span>{tool.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {WORK_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => handleLoadPreset(preset)}
                    className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-amber-400/60 cursor-pointer"
                  >
                    Preset: {preset.name.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive 14x9 Grid Canvas + Live Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_220px] gap-4 items-start">
              <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#080c13] p-2.5">
                <div
                  className="grid gap-1 mx-auto"
                  style={{ gridTemplateColumns: `repeat(${GRID_COLS}, minmax(26px, 1fr))` }}
                >
                  {Array.from({ length: GRID_ROWS }, (_, r) =>
                    Array.from({ length: GRID_COLS }, (_, c) => {
                      const ch = rawMap[r]?.[c] ?? 'P';
                      return (
                        <button
                          key={`${r}-${c}`}
                          type="button"
                          onClick={() => paintCell(r, c)}
                          aria-label={`Paint tile column ${c + 1} row ${r + 1}, currently ${ch}`}
                          className={`h-7 sm:h-8 rounded-xs border text-[11px] font-mono-num font-bold transition-transform hover:scale-105 cursor-pointer ${
                            TILE_CELL_CLASSES[ch] ?? TILE_CELL_CLASSES.P
                          }`}
                        >
                          {ch}
                        </button>
                      );
                    }),
                  )}
                </div>
              </div>

              {/* Validation & Mini-Map Preview */}
              <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-3 space-y-3">
                <div className="text-xs font-bold text-slate-200">Live Route Validation</div>
                {validation.stage ? (
                  <>
                    <div className="overflow-hidden rounded border border-slate-700">
                      <StageMiniMap stage={validation.stage} className="w-full h-auto" />
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Valid ({validation.stage.lanes.length} lane{validation.stage.lanes.length > 1 ? 's' : ''})
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="rounded border border-rose-500/40 bg-rose-950/40 p-2 text-xs text-rose-200">
                    {validation.error}
                  </p>
                )}

                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    data-testid="workshop-save-play-btn"
                    disabled={!validation.stage}
                    onClick={handleSaveAndPlay}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save &amp; Play Map</span>
                  </button>

                  <button
                    type="button"
                    data-testid="workshop-save-only-btn"
                    disabled={!validation.stage}
                    onClick={() => {
                      handleSaveMap();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save Blueprint</span>
                  </button>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="inline-flex items-center justify-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:border-sky-400/60 cursor-pointer"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      <span>Export</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setJsonPanelOpen((prev) => !prev)}
                      className="inline-flex items-center justify-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:border-amber-400/60 cursor-pointer"
                    >
                      <Upload className="h-3 w-3" aria-hidden="true" />
                      <span>Import</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {feedback && (
              <div className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200">
                {feedback}
              </div>
            )}

            {jsonPanelOpen && (
              <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-3 space-y-2">
                <label htmlFor="workshop-json-io" className="block text-xs font-bold text-slate-200">
                  Blueprint JSON Import / Export
                </label>
                <textarea
                  id="workshop-json-io"
                  rows={4}
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  placeholder="Paste exported JSON here..."
                  className="w-full rounded border border-slate-700 bg-slate-950 p-2 font-mono-num text-[11px] text-slate-200 focus:border-amber-400 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleImportJson}
                    className="inline-flex items-center gap-1 rounded bg-sky-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    <span>Load JSON Blueprint</span>
                  </button>
                </div>
              </div>
            )}

            {/* Saved Custom Maps */}
            <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Saved Custom Maps ({customMaps.length})
                </h3>
              </div>
              {customMaps.length === 0 ? (
                <p className="mt-2 text-xs text-slate-400">
                  No custom maps saved yet. Sculpt above and click Save Blueprint or Save &amp; Play!
                </p>
              ) : (
                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {customMaps.map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/80 p-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <StageMiniMap stage={st} className="w-12 h-8 shrink-0" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-slate-100">{st.name}</div>
                          <div className="text-[10px] text-slate-400">{st.difficultyLabel}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(st.id);
                            setMapName(st.name);
                            setDifficulty(st.difficultyLabel);
                            setThemeIdx(Math.max(0, STAGE_THEMES.indexOf(st.theme)));
                            setRawMap([...st.rawMap]);
                            setFeedback(`Loaded "${st.name}" into editor.`);
                          }}
                          aria-label={`Edit custom map ${st.name}`}
                          className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:border-amber-400 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onPlayCustomStage(st.id);
                            onClose();
                          }}
                          aria-label={`Play custom map ${st.name}`}
                          className="rounded bg-amber-500 px-2 py-1 text-[10px] font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                        >
                          Play
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            deleteCustomStage(st.id);
                            setRefreshTick((t) => t + 1);
                            onStagesChanged();
                          }}
                          aria-label={`Delete custom map ${st.name}`}
                          className="rounded border border-red-500/40 bg-red-950/60 p-1 text-red-300 hover:bg-red-900 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  },
);
