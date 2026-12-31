import { useEffect, useState } from 'react';
import { Play, Settings, Monitor } from 'lucide-react';
import type { BridgeStatus } from '../types/jarvis';

interface TopBarProps {
  isDemoRunning: boolean;
  isSleeping: boolean;
  bridgeStatus: BridgeStatus;
  onRunDemo: () => void;
  onOpenSettings: () => void;
  onOpenBridge: () => void;
}

export function TopBar({
  isDemoRunning,
  isSleeping,
  bridgeStatus,
  onRunDemo,
  onOpenSettings,
  onOpenBridge,
}: TopBarProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const timeStr = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const dateStr = now.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const bridgeLabel = bridgeStatus.nativeHostConnected
    ? 'PC LINKED'
    : bridgeStatus.extensionConnected
      ? 'EXT ONLY'
      : 'PC OFFLINE';

  const bridgeTone = bridgeStatus.nativeHostConnected
    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
    : bridgeStatus.extensionConnected
      ? 'border-amber-400/55 bg-amber-500/12 text-amber-200'
      : 'border-cyan-500/30 bg-cyan-950/30 text-cyan-300/80';

  return (
    <header className="relative z-30 flex items-center justify-between gap-4 px-4 sm:px-6 h-14 border-b border-cyan-500/25 bg-black/85 backdrop-blur-md shrink-0">
      {/* Left: Brand Logo */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="w-7 h-7 rounded-full border border-cyan-400/70 flex items-center justify-center bg-cyan-500/10 hud-glow-cyan">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
        </div>
        <span className="font-display text-lg sm:text-xl font-bold tracking-[0.22em] text-cyan-200 text-glow-cyan whitespace-nowrap">
          JARVIS
        </span>
      </div>

      {/* Center: Letterspaced System Title */}
      <div className="hidden xl:flex items-center justify-center text-xs font-display tracking-[0.38em] text-emerald-300/80 whitespace-nowrap select-none">
        PERSONAL AI SYSTEM
      </div>

      {/* Right: PC Bridge indicator, Demo trigger, Clock/Date, System Status, Settings */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenBridge}
          title="Open Windows PC Control Bridge status and permissions"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] sm:text-[11px] font-mono-hud font-semibold tracking-wider rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0 hover:border-emerald-300 ${bridgeTone}`}
        >
          <Monitor className="w-3.5 h-3.5 shrink-0" />
          <span>{bridgeLabel}</span>
        </button>

        <button
          type="button"
          onClick={onRunDemo}
          disabled={isDemoRunning}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] sm:text-xs font-display font-semibold tracking-wider text-black bg-emerald-400 hover:bg-emerald-300 disabled:bg-emerald-700 disabled:text-emerald-200 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 hud-glow-green"
        >
          <Play className="w-3 h-3 fill-current" />
          <span>{isDemoRunning ? 'DEMO RUNNING...' : 'RUN DEMO LIKE REEL'}</span>
        </button>

        <div className="hidden sm:flex flex-col items-end leading-tight shrink-0">
          <span className="font-mono-hud text-xs sm:text-sm font-semibold text-cyan-100 whitespace-nowrap">
            {timeStr.toUpperCase()}
          </span>
          <span className="font-mono-hud text-[10px] tracking-wider text-cyan-400/75 whitespace-nowrap">
            {dateStr.toUpperCase()}
          </span>
        </div>

        <div className="hidden md:flex items-center gap-2 pl-3 border-l border-cyan-500/25 shrink-0">
          <span
            className={`w-2 h-2 rounded-full ${
              isSleeping
                ? 'bg-amber-400'
                : 'bg-emerald-400 shadow-[0_0_8px_rgba(0,255,157,0.9)] animate-pulse'
            }`}
          />
          <span
            className={`font-mono-hud text-[10px] font-semibold tracking-[0.18em] whitespace-nowrap ${
              isSleeping ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            {isSleeping ? 'STANDBY' : 'SYSTEM ONLINE'}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="p-2 rounded border border-cyan-500/30 bg-cyan-950/30 text-cyan-200 hover:border-emerald-400/60 hover:text-emerald-300 transition-colors cursor-pointer shrink-0"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
