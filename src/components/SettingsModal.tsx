import React, { useEffect, useState } from 'react';
import { Eye, HardDriveDownload, Map as MapIcon, Music, Settings, Shield, Swords, Volume2, VolumeX, Waves, Wifi, WifiOff, X } from 'lucide-react';
import {
  DIFFICULTY_BY_ID,
  DIFFICULTY_LIST,
  GAME_MODE_BY_ID,
  GAME_MODE_LIST,
  STAGE_BY_ID,
  STAGE_LIST,
  STAGES_BY_TIER,
} from '../game/data';
import { MUSIC_TRACK_OPTIONS, resolveMusicTrack } from '../game/music';
import { CUSTOM_STAGE_LIST, getAllAvailableStages } from '../game/stages';
import { useOfflineCacheStatus, useOnlineStatus } from '../hooks/usePWA';
import type {
  AudioSettings,
  DifficultyLevel,
  GameModeId,
  GamePhase,
  MusicTrackId,
  StageDifficultyTier,
  StageId,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';
import { StageMiniMap } from './StageMiniMap';

type SettingsStageFilter = StageDifficultyTier | 'Custom';

const SETTINGS_STAGE_TIERS: SettingsStageFilter[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
  'Expert',
  'Custom',
];

interface SettingsModalProps {
  open: boolean;
  phase: GamePhase;
  wave: number;
  waveActive: boolean;
  difficulty: DifficultyLevel;
  gameMode: GameModeId;
  stageId: StageId;
  muted: boolean;
  showDamageNumbers: boolean;
  reducedMotion: boolean;
  colorblindMode: boolean;
  audioSettings: AudioSettings;
  onChangeDifficulty: (difficulty: DifficultyLevel) => void;
  onSelectGameMode: (modeId: GameModeId) => void;
  onSelectStage: (stageId: StageId) => void;
  onUpdateAudioSettings: (patch: Partial<AudioSettings>) => void;
  onToggleMute: () => void;
  onToggleDamageNumbers: () => void;
  onToggleReducedMotion: () => void;
  onToggleColorblindMode: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = React.memo(({
  open,
  phase,
  wave,
  waveActive,
  difficulty,
  gameMode,
  stageId,
  muted,
  showDamageNumbers,
  reducedMotion,
  colorblindMode,
  audioSettings,
  onChangeDifficulty,
  onSelectGameMode,
  onSelectStage,
  onUpdateAudioSettings,
  onToggleMute,
  onToggleDamageNumbers,
  onToggleReducedMotion,
  onToggleColorblindMode,
  onClose,
}) => {
  const isOnline = useOnlineStatus();
  const offlineReady = useOfflineCacheStatus();
  const activeStage = STAGE_BY_ID[stageId] ?? STAGE_LIST[0];
  const [stageTierFilter, setStageTierFilter] = useState<SettingsStageFilter>(
    activeStage.isCustom ? 'Custom' : activeStage.difficultyLabel,
  );

  useEffect(() => {
    if (open) {
      const st = STAGE_BY_ID[stageId] ?? STAGE_LIST[0];
      setStageTierFilter(st.isCustom ? 'Custom' : st.difficultyLabel);
    }
  }, [open, stageId]);

  if (!open) return null;

  const resolvedTrackId = resolveMusicTrack(
    audioSettings.musicTrack,
    wave,
    waveActive,
  );
  const resolvedTrackMeta = MUSIC_TRACK_OPTIONS.find((t) => t.id === resolvedTrackId);
  const activeDifficulty = DIFFICULTY_BY_ID[difficulty];
  const volumePct = Math.round(audioSettings.musicVolume * 100);
  const isGameplayActive = phase === 'playing' || phase === 'paused';
  const totalAvailableMaps = getAllAvailableStages().length;
  const filteredStages =
    stageTierFilter === 'Custom' ? CUSTOM_STAGE_LIST : STAGES_BY_TIER[stageTierFilter];

  const handleSelectTrack = (trackId: MusicTrackId) => {
    onUpdateAudioSettings({ musicTrack: trackId });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-[#0f1522]/96 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15">
              <Settings className="h-4.5 w-4.5 text-amber-300" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="settings-modal-title"
                className="font-display text-xl font-bold text-slate-50"
              >
                Battle &amp; Audio Settings
              </h2>
              <p className="text-xs text-slate-400">
                Adjust stage battlefield, difficulty scaling, and audio
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings dialog"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {muted && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
              <div className="flex items-center gap-2">
                <VolumeX className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                <span>Master audio is currently muted ([M]).</span>
              </div>
              <button
                type="button"
                onClick={onToggleMute}
                className="rounded bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer shrink-0"
              >
                Unmute
              </button>
            </div>
          )}

          {/* 100-Stage Map Selection */}
          <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-amber-300">
                  <MapIcon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-100">
                    Stage Battlefield ({totalAvailableMaps} Maps)
                  </div>
                  <p className="text-xs text-slate-400">
                    {isGameplayActive
                      ? 'Switching maps starts a fresh battle on that stage'
                      : '25 maps per difficulty tier + Workshop Custom maps'}
                  </p>
                </div>
              </div>
              <span className="font-mono-num text-[11px] font-bold text-amber-300 whitespace-nowrap">
                {activeStage.isCustom ? 'Custom' : `Stage ${activeStage.stageNumber}/${STAGE_LIST.length}`}
              </span>
            </div>

            <div
              className="mt-3 grid grid-cols-5 gap-1 rounded-lg border border-slate-800 bg-[#070a11] p-1"
              role="tablist"
              aria-label="Filter stage battlefield tier"
            >
              {SETTINGS_STAGE_TIERS.map((tier) => {
                const active = stageTierFilter === tier;
                return (
                  <button
                    key={tier}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStageTierFilter(tier)}
                    className={`rounded-md px-1 py-1.5 text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    {tier}
                  </button>
                );
              })}
            </div>

            {filteredStages.length === 0 ? (
              <p className="mt-2.5 rounded-lg border border-slate-800 bg-slate-900/50 p-3 text-center text-xs text-slate-400">
                No custom maps saved yet. Open the Map Workshop on the Title Screen to forge one!
              </p>
            ) : (
              <div
                className="mt-2.5 grid max-h-52 grid-cols-1 sm:grid-cols-2 gap-2 overflow-y-auto pr-1"
                role="radiogroup"
                aria-label="Settings stage battlefield"
              >
                {filteredStages.map((stage) => {
                  const selected = stage.id === stageId;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onSelectStage(stage.id)}
                      className={`flex items-center gap-2.5 rounded-lg border p-2 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-amber-400/75 bg-amber-500/12'
                          : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                      }`}
                    >
                      <StageMiniMap stage={stage} className="w-14 h-9 shrink-0" />
                      <div className="min-w-0">
                        <div
                          className={`truncate text-xs font-bold ${
                            selected ? 'text-amber-200' : 'text-slate-100'
                          }`}
                        >
                          {stage.isCustom ? stage.name : `${stage.stageNumber}. ${stage.name}`}
                        </div>
                        <div className="truncate text-[10px] text-slate-400">
                          {stage.inspiredBy}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Game Mode Selection */}
          <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-amber-300">
                  <Shield className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-100">
                    Game Mode
                  </div>
                  <p className="text-xs text-slate-400">
                    {isGameplayActive
                      ? 'Switching modes starts a fresh battle under those rules'
                      : 'Choose classic or signature challenge rulesets'}
                  </p>
                </div>
              </div>
              <span className="font-mono-num text-[11px] font-bold text-amber-300">
                {GAME_MODE_BY_ID[gameMode].shortName}
              </span>
            </div>

            <div
              className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-1.5"
              role="radiogroup"
              aria-label="Settings game mode"
            >
              {GAME_MODE_LIST.map((mode) => {
                const selected = mode.id === gameMode;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onSelectGameMode(mode.id)}
                    className={`rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-amber-400/75 bg-amber-500/12'
                        : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                    }`}
                  >
                    <div
                      className={`text-xs font-bold ${
                        selected ? 'text-amber-200' : 'text-slate-100'
                      }`}
                    >
                      {mode.shortName}
                    </div>
                    <div className="truncate text-[10px] text-slate-400">
                      {mode.inspiredBy}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              {GAME_MODE_BY_ID[gameMode].summary}
            </p>
          </div>

          {/* Difficulty Level Selection */}
          <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-amber-300">
                  <Swords className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-100">
                    Difficulty Level
                  </div>
                  <p className="text-xs text-slate-400">
                    Modifies incoming creep health and gold rewards
                  </p>
                </div>
              </div>
              <span className="font-mono-num text-[11px] font-bold text-amber-300">
                {activeDifficulty.label}
              </span>
            </div>

            <div
              className="mt-3 grid grid-cols-3 gap-1.5 rounded-lg border border-slate-800 bg-[#070a11] p-1"
              role="radiogroup"
              aria-label="Difficulty level"
            >
              {DIFFICULTY_LIST.map((preset) => {
                const selected = difficulty === preset.id;
                const hpPct = Math.round(preset.creepHpMultiplier * 100);
                const goldPct = Math.round(preset.goldMultiplier * 100);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onChangeDifficulty(preset.id)}
                    className={`rounded-md px-2.5 py-2 text-center transition-colors cursor-pointer ${
                      selected
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <div className="text-xs font-bold">{preset.label}</div>
                    <div
                      className={`mt-0.5 font-mono-num text-[10px] leading-tight ${
                        selected ? 'text-slate-900 font-semibold' : 'text-slate-400'
                      }`}
                    >
                      HP {hpPct}% · Gold {goldPct}%
                    </div>
                  </button>
                );
              })}
            </div>

            <p className="mt-2.5 text-[11px] text-slate-400">
              {activeDifficulty.summary}
              {isGameplayActive ? ' · Applies to newly spawned creeps & wave bonuses.' : '.'}
            </p>
          </div>

          {/* Background Music Toggle */}
          <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-amber-300">
                  <Music className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-100">
                    Background Music
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Loop ambient Dota 2 style orchestral tracks during gameplay
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={audioSettings.musicEnabled}
                aria-label="Toggle background music"
                onClick={() =>
                  onUpdateAudioSettings({ musicEnabled: !audioSettings.musicEnabled })
                }
                className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  audioSettings.musicEnabled
                    ? 'border-emerald-400/60 bg-emerald-500/25'
                    : 'border-slate-700 bg-slate-800'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                    audioSettings.musicEnabled
                      ? 'translate-x-7 bg-emerald-400'
                      : 'translate-x-1 bg-slate-400'
                  }`}
                />
              </button>
            </div>

            {/* Volume Slider */}
            <div className="mt-4 border-t border-slate-800/80 pt-3.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="music-volume-slider"
                  className="font-semibold text-slate-300"
                >
                  Music Volume
                </label>
                <span className="font-mono-num font-bold text-amber-300">
                  {volumePct}%
                </span>
              </div>
              <input
                id="music-volume-slider"
                type="range"
                min={0}
                max={100}
                step={5}
                value={volumePct}
                disabled={!audioSettings.musicEnabled}
                onChange={(e) =>
                  onUpdateAudioSettings({
                    musicVolume: Number(e.target.value) / 100,
                  })
                }
                className="mt-2 h-1.5 w-full cursor-pointer accent-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
              />
            </div>
          </div>

          {/* Ambient Track Selector */}
          <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Waves className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <span className="text-sm font-bold text-slate-100">
                  Ambient Soundtrack
                </span>
              </div>
              <span className="text-[11px] font-medium text-slate-400">
                {audioSettings.musicEnabled && !muted
                  ? isGameplayActive
                    ? `Looping: ${resolvedTrackMeta?.name ?? 'Radiant Vigil'}`
                    : `Preview: ${resolvedTrackMeta?.name ?? 'Radiant Vigil'}`
                  : 'Music Off'}
              </span>
            </div>

            <div className="mt-3 space-y-2" role="radiogroup" aria-label="Ambient soundtrack track">
              {MUSIC_TRACK_OPTIONS.map((track) => {
                const selected = audioSettings.musicTrack === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => handleSelectTrack(track.id)}
                    className={`w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-amber-400/70 bg-amber-500/12'
                        : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold ${
                          selected ? 'text-amber-200' : 'text-slate-100'
                        }`}
                      >
                        {track.name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                          {track.mood}
                        </span>
                        {track.bpm !== null && (
                          <span className="font-mono-num text-[10px] text-slate-400">
                            {track.bpm} BPM
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-400">
                      {track.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sound Effects & Master Mute */}
          <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-slate-300">
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-100">
                    Combat Sound Effects
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Hero attacks, crits, spell casts, wave horns &amp; gold chimes
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={audioSettings.sfxEnabled}
                aria-label="Toggle combat sound effects"
                onClick={() =>
                  onUpdateAudioSettings({ sfxEnabled: !audioSettings.sfxEnabled })
                }
                className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  audioSettings.sfxEnabled
                    ? 'border-emerald-400/60 bg-emerald-500/25'
                    : 'border-slate-700 bg-slate-800'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                    audioSettings.sfxEnabled
                      ? 'translate-x-7 bg-emerald-400'
                      : 'translate-x-1 bg-slate-400'
                  }`}
                />
              </button>
            </div>

            {/* Floating Damage Numbers Toggle */}
            <div className="flex items-center justify-between gap-4 border-t border-slate-800/80 pt-3">
              <div>
                <div className="text-sm font-bold text-slate-100">
                  Floating Damage Numbers
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Show crits, armor shred, mitigation &amp; spell hits over creeps
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={showDamageNumbers}
                aria-label="Toggle floating damage numbers"
                onClick={onToggleDamageNumbers}
                className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  showDamageNumbers
                    ? 'border-emerald-400/60 bg-emerald-500/25'
                    : 'border-slate-700 bg-slate-800'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                    showDamageNumbers
                      ? 'translate-x-7 bg-emerald-400'
                      : 'translate-x-1 bg-slate-400'
                  }`}
                />
              </button>
            </div>

            {/* Reduced Motion Toggle */}
            <div className="flex items-center justify-between gap-4 border-t border-slate-800/80 pt-3">
              <div>
                <div className="text-sm font-bold text-slate-100">
                  Reduced Motion
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Disable camera shake and intense screen trauma flashes
                </p>
              </div>

              <button
                type="button"
                role="switch"
                data-testid="toggle-reduced-motion"
                aria-checked={reducedMotion}
                aria-label="Toggle reduced motion"
                onClick={onToggleReducedMotion}
                className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  reducedMotion
                    ? 'border-emerald-400/60 bg-emerald-500/25'
                    : 'border-slate-700 bg-slate-800'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                    reducedMotion
                      ? 'translate-x-7 bg-emerald-400'
                      : 'translate-x-1 bg-slate-400'
                  }`}
                />
              </button>
            </div>

            {/* Colorblind Mode Toggle */}
            <div className="flex items-center justify-between gap-4 border-t border-slate-800/80 pt-3">
              <div className="flex items-start gap-2.5">
                <Eye className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
                <div>
                  <div className="text-sm font-bold text-slate-100">
                    Colorblind Shape Badges
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Show distinct geometric tags (▲ ■ + ★) beside special creeps &amp; Roshan
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                data-testid="toggle-colorblind-mode"
                aria-checked={colorblindMode}
                aria-label="Toggle colorblind shape badges"
                onClick={onToggleColorblindMode}
                className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  colorblindMode
                    ? 'border-emerald-400/60 bg-emerald-500/25'
                    : 'border-slate-700 bg-slate-800'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                    colorblindMode
                      ? 'translate-x-7 bg-emerald-400'
                      : 'translate-x-1 bg-slate-400'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Offline Play & App Install */}
          <div
            data-testid="settings-offline-card"
            className="rounded-lg border border-slate-800 bg-[#0b0f18] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-emerald-300">
                  <HardDriveDownload className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-100">
                    Offline Play &amp; App Install
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    All 10 heroes, 100+ battlefields, items, spells, procedural audio, and local saves run offline.
                  </p>
                </div>
              </div>

              <PWAInstallButton variant="settings" />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3 text-[11px]">
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-semibold ${
                  isOnline
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                }`}
              >
                {isOnline ? (
                  <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isOnline ? 'Connection: Online' : 'Connection: Offline (Local Cache)'}</span>
              </span>

              <span
                data-testid="offline-cache-status"
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-semibold ${
                  offlineReady
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                <span>
                  {offlineReady ? 'Offline Cache Ready' : 'Caching Assets for Offline...'}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-800 bg-[#0c111b] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
});
