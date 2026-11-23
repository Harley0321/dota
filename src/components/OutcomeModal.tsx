import React from 'react';
import {
  ArrowRight,
  Award,
  FastForward,
  Play,
  RotateCcw,
  Settings,
  ShieldAlert,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import {
  CHALLENGE_MUTATOR_BY_ID,
  DIFFICULTY_BY_ID,
  GAME_MODE_BY_ID,
  getNextStageId,
  STAGE_BY_ID,
  STAGE_LIST,
} from '../game/data';
import { computeMutatorShardBonus } from '../game/rules';
import type { HudSnapshot, StageId } from '../game/types';

interface OutcomeModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onNextStage: (nextStageId: StageId) => void;
  onContinueEndless: () => void;
  onOpenSettings: () => void;
  onBackToTitle: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = React.memo(({
  hud,
  onResume,
  onRestart,
  onNextStage,
  onContinueEndless,
  onOpenSettings,
  onBackToTitle,
}) => {
  if (hud.phase !== 'paused' && hud.phase !== 'victory' && hud.phase !== 'gameover') {
    return null;
  }

  const isPaused = hud.phase === 'paused';
  const isVictory = hud.phase === 'victory';
  const activeStage = STAGE_BY_ID[hud.stageId] ?? STAGE_LIST[0];
  const activeMode = GAME_MODE_BY_ID[hud.gameMode] ?? GAME_MODE_BY_ID.standard;
  const nextStageId = getNextStageId(hud.stageId);
  const nextStage = nextStageId ? STAGE_BY_ID[nextStageId] : null;
  const stars = hud.earnedStars;
  const mutatorBonus = computeMutatorShardBonus(hud.activeMutators);
  const totalVictoryShards = 3 + mutatorBonus;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="outcome-modal-title"
    >
      <div className="animate-modal-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-amber-500/40 bg-[#0f1522]/96 p-4 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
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

          {isVictory && stars > 0 && (
            <div
              data-testid="outcome-stars"
              className="flex items-center gap-1"
              aria-label={`Earned ${stars} out of 3 stars`}
            >
              {[1, 2, 3].map((sIdx) => (
                <Star
                  key={sIdx}
                  className={`h-5 w-5 ${
                    sIdx <= stars
                      ? 'fill-amber-400 text-amber-300 drop-shadow'
                      : 'text-slate-700'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>
          )}
        </div>

        <p className="mt-2 text-sm text-slate-300">
          {isVictory
            ? `Stage ${activeStage.stageNumber} (${activeStage.name}) defended! ${
                nextStage
                  ? `Advance to Stage ${nextStage.stageNumber}: ${nextStage.name}, or continue into Endless Defense.`
                  : 'Continue into Endless Defense to reach Wave 20+.'
              }`
            : isPaused
              ? 'Adjust your strategy or resume the battle when ready.'
              : 'The Dire swarm overwhelmed the Radiant Shrine.'}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-400">
          <span>
            Stage {activeStage.stageNumber} ·{' '}
            <span className="font-semibold text-slate-200">{activeStage.name}</span>
          </span>
          <span className="text-slate-600" aria-hidden="true">|</span>
          <span className="font-semibold text-amber-300">
            {DIFFICULTY_BY_ID[hud.difficulty].label}
          </span>
          <span className="text-slate-600" aria-hidden="true">|</span>
          <span
            className="rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-100"
            style={{ borderColor: `${activeMode.badgeColor}77` }}
          >
            {activeMode.shortName}
          </span>
        </div>

        {hud.activeMutators.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {hud.activeMutators.map((mId) => {
              const mut = CHALLENGE_MUTATOR_BY_ID[mId];
              return (
                <span
                  key={mId}
                  className="rounded border px-1.5 py-0.5 text-[10px] font-bold text-slate-200"
                  style={{ borderColor: `${mut.accentColor}77` }}
                >
                  {mut.shortName}
                </span>
              );
            })}
          </div>
        )}

        {isVictory && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <Sparkles className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span>
              Victory Reward:{' '}
              <strong className="font-mono-num text-amber-300">
                +{totalVictoryShards} Mastery Shards
              </strong>
              {mutatorBonus > 0 && (
                <span className="text-amber-200/85"> (3 Base + {mutatorBonus} Mutator)</span>
              )}{' '}
              (Balance: {hud.masteryShards})
            </span>
          </div>
        )}

        <div className="mt-4 grid grid-cols-3 gap-2.5">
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

        {hud.mvpHero && (
          <div
            data-testid="outcome-mvp-hero"
            className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0b0f18] px-3 py-2 text-xs"
          >
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
              <span className="text-slate-400">Battle MVP:</span>
              <span className="font-bold text-slate-100">
                {hud.mvpHero.heroName} (Lv{hud.mvpHero.level})
              </span>
            </div>
            <div className="font-mono-num text-[11px] text-slate-300">
              <span className="text-amber-300">{hud.mvpHero.kills} kills</span>
              {' · '}
              <span className="text-emerald-300">
                {hud.mvpHero.totalDamage.toLocaleString()} dmg
              </span>
            </div>
          </div>
        )}

        <div className="mt-6 space-y-2.5">
          {isPaused ? (
            <>
              <button
                type="button"
                onClick={onResume}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap cursor-pointer"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Resume Battle</span>
              </button>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={onRestart}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
                  <span>Restart</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  <span>Settings</span>
                </button>
                <button
                  type="button"
                  onClick={onBackToTitle}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  Title
                </button>
              </div>
            </>
          ) : isVictory ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {nextStage && (
                  <button
                    type="button"
                    data-start="true"
                    onClick={() => onNextStage(nextStage.id)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap cursor-pointer"
                  >
                    <span>Next: Stage {nextStage.stageNumber}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onContinueEndless}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap cursor-pointer"
                >
                  <FastForward className="h-4 w-4" aria-hidden="true" />
                  <span>Continue Endless</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-start={!nextStage ? 'true' : undefined}
                  onClick={onRestart}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                >
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={onBackToTitle}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  Title
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={onRestart}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={onBackToTitle}
                className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                Title
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
