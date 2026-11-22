import React, { useState } from 'react';
import { CheckCircle2, Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWA';

interface PWAInstallButtonProps {
  variant?: 'title' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'title',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'settings') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Installed App</span>
        </span>
      );
    }
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        data-testid={`pwa-install-btn-${variant}`}
        onClick={() => {
          void install();
        }}
        className={
          variant === 'settings'
            ? 'inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer shrink-0'
            : 'inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-[#121826]/90 px-2.5 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:border-emerald-300 hover:bg-[#192236] whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
        <span>Install Offline App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          data-testid={`pwa-ios-install-btn-${variant}`}
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'settings'
              ? 'inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400/60 cursor-pointer shrink-0'
              : 'inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-[#121826]/90 px-3 py-2 text-xs sm:text-sm font-semibold text-emerald-200 transition-colors hover:border-emerald-300 hover:bg-[#192236] whitespace-nowrap shrink-0 cursor-pointer'
          }
        >
          <Share className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-guide-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
          >
            <div className="w-full max-w-sm rounded-xl border border-amber-500/35 bg-[#101622] p-5 text-slate-100 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <h3
                  id="ios-install-guide-title"
                  className="font-display text-lg font-bold text-slate-50"
                >
                  Install on iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close iOS install instructions"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
                <li>
                  1. Tap the <strong className="text-amber-300">Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  2. Scroll down and tap{' '}
                  <strong className="text-amber-300">Add to Home Screen</strong>.
                </li>
                <li>
                  3. Launch <strong className="text-emerald-300">Dota TD</strong> from your home screen to play full-screen offline.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-amber-500 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
