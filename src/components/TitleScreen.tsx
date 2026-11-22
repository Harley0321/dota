import React from 'react';
import { Settings, Sparkles, Swords, Trophy } from 'lucide-react';

interface TitleScreenProps {
  bestScore: number;
  unlockedAchievementsCount: number;
  totalAchievementsCount: number;
  onStart: () => void;
  onOpenForge: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  bestScore,
  unlockedAchievementsCount,
  totalAchievementsCount,
  onStart,
  onOpenForge,
  onOpenAchievements,
  onOpenSettings,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between bg-[#080b11] text-[#eef1f6]"
      role="region"
      aria-label="Dota Defense TD Title Screen"
    >
      {/* Illustrated Key-Art Backdrop */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <img
          src="/src/assets/images/title_bg_1795323665904.jpg"
          alt="Ancient stone citadel defense lane at twilight"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(8,11,17,0.94) 0%, rgba(8,11,17,0.82) 38%, rgba(8,11,17,0.32) 72%, rgba(8,11,17,0.55) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,11,17,0.35) 0%, transparent 30%, rgba(8,11,17,0.88) 100%)',
          }}
        />
      </div>

      {/* Main Left-Third Focal Lockup */}
      <div className="relative z-10 flex flex-1 items-center px-6 sm:px-14 lg:px-20">
        <div className="max-w-xl">
          {/* Custom Inline SVG Ancient Emblem */}
          <div className="mb-5 flex items-center gap-3.5">
            <svg
              viewBox="0 0 48 48"
              className="h-12 w-12 shrink-0"
              aria-hidden="true"
            >
              <polygon
                points="24,3 44,14 44,34 24,45 4,34 4,14"
                fill="#111827"
                stroke="#d4af37"
                strokeWidth="2"
              />
              <polygon
                points="24,9 36,24 24,39 12,24"
                fill="#10b981"
                fillOpacity="0.24"
                stroke="#34d399"
                strokeWidth="1.5"
              />
              <path
                d="M16 17 L32 31 M30 16 L18 32"
                stroke="#f59e0b"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
            <div className="text-xs font-medium tracking-widest text-amber-300/90 uppercase">
              Radiant Citadel Defense
            </div>
          </div>

          <h1 className="font-display text-4xl font-bold tracking-tight text-slate-50 sm:text-6xl text-balance hud-text-stroke">
            Dota Defense TD
          </h1>

          <p className="mt-4 max-w-md text-base leading-relaxed text-slate-300">
            Summon 10 iconic Dota 2 heroes along the Radiant high ground, forge item builds,
            cast arcane spells, and shatter ten waves of Dire creeps before Roshan
            breaches the Ancient.
          </p>

          {bestScore > 0 && (
            <div className="mt-4 flex items-center gap-2 text-sm text-slate-300">
              <span>Best Score</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num font-semibold text-amber-300">
                {bestScore.toLocaleString()}
              </span>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="inline-flex items-center gap-2.5 rounded-lg bg-amber-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition-transform duration-150 hover:bg-amber-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Swords className="h-4 w-4" aria-hidden="true" />
              <span>Start Battle</span>
            </button>

            <button
              type="button"
              onClick={onOpenForge}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-600/80 bg-[#121826]/90 px-5 py-3.5 text-sm font-semibold text-slate-100 transition-colors duration-150 hover:border-amber-400/60 hover:bg-[#192236] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Arcane Forge</span>
            </button>

            <button
              type="button"
              onClick={onOpenAchievements}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-600/80 bg-[#121826]/90 px-5 py-3.5 text-sm font-semibold text-slate-100 transition-colors duration-150 hover:border-amber-400/60 hover:bg-[#192236] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trophy className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <span>Achievements</span>
              <span className="font-mono-num text-xs text-slate-400">
                ({unlockedAchievementsCount}/{totalAchievementsCount})
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open audio and game settings"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-600/80 bg-[#121826]/90 px-4 py-3.5 text-sm font-semibold text-slate-100 transition-colors duration-150 hover:border-amber-400/60 hover:bg-[#192236] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="h-4 w-4 text-slate-300" aria-hidden="true" />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </div>

      {/* Single-line Flat Control Hint in Bottom Safe Margin */}
      <div className="relative z-10 px-6 pb-5 sm:px-14 lg:px-20">
        <p className="text-xs text-slate-400 truncate">
          Click Pad to Deploy · 1-0 Hero · T Priority · Q/W/E Spell · Space Wave · P Pause
        </p>
      </div>
    </div>
  );
};
