import React from 'react';
import { Music, Settings, Swords, Volume2, VolumeX, Waves, X } from 'lucide-react';
import { DIFFICULTY_BY_ID, DIFFICULTY_LIST } from '../game/data';
import { MUSIC_TRACK_OPTIONS, resolveMusicTrack } from '../game/music';
import type {
  AudioSettings,
  DifficultyLevel,
  GamePhase,
  MusicTrackId,
} from '../game/types';

interface SettingsModalProps {
  open: boolean;
  phase: GamePhase;
  wave: number;
  waveActive: boolean;
  difficulty: DifficultyLevel;
  muted: boolean;
  showDamageNumbers: boolean;
  audioSettings: AudioSettings;
  onChangeDifficulty: (difficulty: DifficultyLevel) => void;
  onUpdateAudioSettings: (patch: Partial<AudioSettings>) => void;
  onToggleMute: () => void;
  onToggleDamageNumbers: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  phase,
  wave,
  waveActive,
  difficulty,
  muted,
  showDamageNumbers,
  audioSettings,
  onChangeDifficulty,
  onUpdateAudioSettings,
  onToggleMute,
  onToggleDamageNumbers,
  onClose,
}) => {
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

  const handleSelectTrack = (trackId: MusicTrackId) => {
    onUpdateAudioSettings({ musicTrack: trackId });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-amber-500/35 bg-[#101622] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/15">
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
                Adjust difficulty scaling, ambient music, and battlefield audio
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings dialog"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white cursor-pointer"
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
};
