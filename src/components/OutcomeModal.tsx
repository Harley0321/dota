import React from 'react';
import { FastForward, Play, RotateCcw, Settings, ShieldAlert, Trophy } from 'lucide-react';
import { DIFFICULTY_BY_ID } from '../game/data';
import type { HudSnapshot } from '../game/types';

interface OutcomeModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onContinueEndless: () => void;
  onOpenSettings: () => void;
  onBackToTitle: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  hud,
  onResume,
  onRestart,
  onContinueEndless,
  onOpenSettings,
  onBackToTitle,
}) => {
  if (hud.phase !== 'paused' && hud.phase !== 'victory' && hud.phase !== 'gameover') {
    return null;
  }

  const isPaused = hud.phase === 'paused';
  const isVictory = hud.phase === 'victory';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="outcome-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-amber-500/35 bg-[#101622] p-6 shadow-2xl">
        <div className="flex items-center gap-3">
          {isVictory ? (
            <Trophy className="h-7 w-7 text-amber-400 shrink-0" aria-hidden="true" />
          ) : isPaused ? (
            <Play className="h-7 w-7 text-emerald-400 shrink-0" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-7 w-7 text-red-400 shrink-0" aria-hidden="true" />
          )}
          <h2
            id="outcome-modal-title"
            className="font-display text-2xl font-bold text-slate-50"
          >
            {isVictory
              ? 'Radiant Victory'
              : isPaused
                ? 'Battle Paused'
                : 'Ancient Shattered'}
          </h2>
        </div>

        <p className="mt-2 text-sm text-slate-300">
          {isVictory
            ? 'All ten Dire waves and Roshan were turned back. Continue into Endless Defense to reach Wave 20+.'
            : isPaused
              ? 'Adjust your strategy or resume the battle when ready.'
              : 'The Dire swarm overwhelmed the Radiant Shrine.'}
        </p>

        <div className="mt-2 text-xs font-medium text-slate-400">
          Difficulty <span aria-hidden="true">·</span>{' '}
          <span className="font-semibold text-amber-300">
            {DIFFICULTY_BY_ID[hud.difficulty].label}
          </span>{' '}
          <span className="text-slate-500">
            ({DIFFICULTY_BY_ID[hud.difficulty].summary})
          </span>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-3">
            <div className="text-[11px] font-medium text-slate-400">Wave</div>
            <div className="mt-1 font-mono-num text-lg font-bold text-slate-100">
              {hud.wave}/{hud.totalWaves}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-3">
            <div className="text-[11px] font-medium text-slate-400">Slain</div>
            <div className="mt-1 font-mono-num text-lg font-bold text-emerald-300">
              {hud.kills}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b0f18] p-3">
            <div className="text-[11px] font-medium text-slate-400">Score</div>
            <div className="mt-1 font-mono-num text-lg font-bold text-amber-300">
              {hud.score}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {isPaused ? (
            <button
              type="button"
              onClick={onResume}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap cursor-pointer"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Resume</span>
            </button>
          ) : isVictory ? (
            <button
              type="button"
              onClick={onContinueEndless}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap cursor-pointer"
            >
              <FastForward className="h-4 w-4" aria-hidden="true" />
              <span>Continue Endless</span>
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Play Again</span>
            </button>
          )}

          {(isPaused || isVictory) && (
            <button
              type="button"
              data-start={isVictory ? 'true' : undefined}
              onClick={onRestart}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap cursor-pointer"
            >
              {isVictory ? 'Play Again' : 'Restart'}
            </button>
          )}

          {isPaused && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap cursor-pointer"
            >
              <Settings className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <span>Settings</span>
            </button>
          )}

          <button
            type="button"
            onClick={onBackToTitle}
            className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
};
