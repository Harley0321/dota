import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWA';
import type { GamePhase } from '../game/types';

interface OfflineIndicatorProps {
  phase: GamePhase;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ phase }) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      data-testid="offline-indicator"
      className={`fixed right-2 sm:right-3 z-40 flex items-center gap-1.5 rounded-lg border border-amber-400/55 bg-[#12161f]/95 px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-semibold text-amber-200 shadow-lg ${
        phase === 'title' ? 'top-2.5 sm:top-3' : 'top-11 sm:top-14 xl:top-16'
      }`}
    >
      <WifiOff className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
      <span className="sm:hidden">Offline</span>
      <span className="hidden sm:inline">Offline Mode — Playing from local cache</span>
    </div>
  );
};
