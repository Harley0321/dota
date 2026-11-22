import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, Shield, Swords, Trophy, X } from 'lucide-react';
import {
  ACHIEVEMENT_BY_ID,
  type AchievementCategory,
  type AchievementId,
} from '../game/achievements';

export interface ActiveAchievementToast {
  uid: string;
  id: AchievementId;
}

interface AchievementToastOverlayProps {
  toasts: ActiveAchievementToast[];
  onDismiss: (uid: string) => void;
  onOpenModal: () => void;
}

function renderCategoryIcon(category: AchievementCategory) {
  if (category === 'combat') {
    return <Swords className="h-4 w-4 text-amber-300" aria-hidden="true" />;
  }
  if (category === 'waves') {
    return <Shield className="h-4 w-4 text-emerald-300" aria-hidden="true" />;
  }
  return <Award className="h-4 w-4 text-sky-300" aria-hidden="true" />;
}

export const AchievementToastOverlay: React.FC<AchievementToastOverlayProps> = ({
  toasts,
  onDismiss,
  onOpenModal,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-label="Achievement unlock notifications"
      className="pointer-events-none fixed top-[74px] sm:top-14 left-1/2 -translate-x-1/2 z-50 flex w-[360px] max-w-[calc(100vw-16px)] flex-col gap-2"
    >
      <AnimatePresence initial={true}>
        {toasts.slice(0, 3).map((toast) => {
          const def = ACHIEVEMENT_BY_ID[toast.id];
          if (!def) return null;

          return (
            <motion.div
              key={toast.uid}
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="pointer-events-auto relative overflow-hidden rounded-xl border border-amber-400/55 bg-[#0c1220]/96 p-3 text-slate-100 shadow-2xl"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 12% 20%, rgba(245, 158, 11, 0.16), transparent 60%)',
              }}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => onOpenModal()}
                  className="flex flex-1 items-start gap-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 rounded-md"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/15">
                    <Trophy className="h-4.5 w-4.5 text-amber-300" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-amber-300 uppercase">
                      {renderCategoryIcon(def.category)}
                      <span>Achievement Unlocked</span>
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-slate-50 truncate">
                      {def.title}
                    </div>
                    <p className="mt-0.5 text-xs leading-snug text-slate-300">
                      {def.description}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onDismiss(toast.uid)}
                  aria-label={`Dismiss ${def.title} notification`}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-800/80 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
