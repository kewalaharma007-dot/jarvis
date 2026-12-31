import { useMemo } from 'react';
import type { JarvisCoreState } from '../types/jarvis';

interface JarvisCoreProps {
  state: JarvisCoreState;
  onClick: () => void;
}

const BAR_COUNT = 48;

export function JarvisCore({ state, onClick }: JarvisCoreProps) {
  const isListening = state === 'LISTENING';
  const isThinking = state === 'THINKING';
  const isSpeaking = state === 'SPEAKING';
  const isSleep = state === 'SLEEP';

  const bars = useMemo(
    () =>
      Array.from({ length: BAR_COUNT }, (_, i) => {
        const angle = (360 / BAR_COUNT) * i;
        const base = ((Math.sin(i * 0.9) + 1) / 2) * 0.55 + 0.25;
        const duration = 0.38 + ((i * 17) % 10) * 0.045;
        const delay = (i % 12) * 0.04;
        return { angle, base, duration, delay };
      }),
    []
  );

  const primaryStroke = isSleep
    ? '#1e3a3a'
    : isListening
      ? '#00ff9d'
      : isThinking
        ? '#38bdf8'
        : isSpeaking
          ? '#00ff9d'
          : '#00e5ff';

  const secondaryStroke = isSleep
    ? '#132626'
    : isListening
      ? '#00e5ff'
      : isThinking
        ? '#00ff9d'
        : isSpeaking
          ? '#00e5ff'
          : '#00ff9d';

  const outerSpinClass = isSleep
    ? ''
    : isThinking
      ? 'animate-spin-fast'
      : isListening || isSpeaking
        ? 'animate-spin-med'
        : 'animate-spin-slow';

  const midSpinClass = isSleep
    ? ''
    : isThinking
      ? 'animate-spin-fast-rev'
      : isListening || isSpeaking
        ? 'animate-spin-med-rev'
        : 'animate-spin-slow-rev';

  const corePulseClass = isSleep
    ? 'opacity-35 scale-90'
    : isListening || isSpeaking
      ? 'animate-core-pulse-fast'
      : isThinking
        ? 'animate-core-pulse-fast'
        : 'animate-core-pulse';

  const haloGlow = isSleep
    ? 'radial-gradient(circle, rgba(16,185,129,0.08) 0%, transparent 65%)'
    : isListening
      ? 'radial-gradient(circle, rgba(0,255,157,0.34) 0%, rgba(0,229,255,0.14) 38%, transparent 68%)'
      : isThinking
        ? 'radial-gradient(circle, rgba(0,229,255,0.36) 0%, rgba(56,189,248,0.14) 42%, transparent 70%)'
        : isSpeaking
          ? 'radial-gradient(circle, rgba(0,255,157,0.38) 0%, rgba(0,229,255,0.16) 40%, transparent 70%)'
          : 'radial-gradient(circle, rgba(0,229,255,0.22) 0%, rgba(0,255,157,0.08) 42%, transparent 70%)';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isListening ? 'Stop listening' : 'Activate JARVIS voice core'}
      className="group relative flex items-center justify-center w-[270px] h-[270px] sm:w-[330px] sm:h-[330px] lg:w-[360px] lg:h-[360px] rounded-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 transition-transform duration-300 active:scale-[0.98]"
    >
      {/* Ambient Radial Halo */}
      <div
        className="absolute inset-0 rounded-full transition-all duration-500"
        style={{ background: haloGlow }}
      />

      {/* Expanding Shockwave Rings during Listening / Speaking */}
      {(isListening || isSpeaking) && (
        <>
          <div
            className="absolute w-[210px] h-[210px] sm:w-[250px] sm:h-[250px] rounded-full border-2 animate-expand-ring pointer-events-none"
            style={{ borderColor: isListening ? 'rgba(0,255,157,0.65)' : 'rgba(0,229,255,0.65)' }}
          />
          <div
            className="absolute w-[210px] h-[210px] sm:w-[250px] sm:h-[250px] rounded-full border animate-expand-ring-delayed pointer-events-none"
            style={{ borderColor: isListening ? 'rgba(0,229,255,0.55)' : 'rgba(0,255,157,0.55)' }}
          />
        </>
      )}

      {/* Radial Audio Waveform Bars */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {bars.map((bar, idx) => {
          const heightPx = isSleep
            ? 8
            : isSpeaking
              ? 18 + Math.round(bar.base * 28)
              : isListening
                ? 14 + Math.round(bar.base * 20)
                : isThinking
                  ? 12 + Math.round(bar.base * 16)
                  : 10 + Math.round(bar.base * 10);

          const barColor =
            idx % 2 === 0 ? primaryStroke : secondaryStroke;

          return (
            <span
              key={idx}
              style={{
                position: 'absolute',
                width: '3px',
                height: `${heightPx}px`,
                backgroundColor: barColor,
                borderRadius: '9999px',
                opacity: isSleep ? 0.25 : isSpeaking ? 0.92 : isListening ? 0.8 : 0.45,
                transformOrigin: 'center bottom',
                transform: `rotate(${bar.angle}deg) translateY(-${118}px)`,
                boxShadow: isSleep ? 'none' : `0 0 8px ${barColor}`,
                animation:
                  isSpeaking || isListening || isThinking
                    ? `jarvis-wave-bar ${isSpeaking ? bar.duration : bar.duration * 1.45}s ease-in-out ${bar.delay}s infinite`
                    : 'none',
              }}
              className="hidden sm:block"
            />
          );
        })}
      </div>

      {/* Main SVG Rotating Arc Reactor */}
      <svg
        viewBox="0 0 360 360"
        className="w-full h-full relative z-10 overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <filter id="jarvis-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id="jarvis-core-grad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={isSleep ? '#0f2928' : '#e6fffb'} />
            <stop offset="35%" stopColor={isSleep ? '#0d2626' : primaryStroke} />
            <stop offset="78%" stopColor={isSleep ? '#071414' : secondaryStroke} stopOpacity="0.35" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Outer Static Calibration Ring */}
        <circle
          cx="180"
          cy="180"
          r="168"
          fill="none"
          stroke={primaryStroke}
          strokeOpacity={isSleep ? 0.2 : 0.28}
          strokeWidth="1"
          strokeDasharray="3 7"
        />

        {/* Rotating Outer Segmented Arcs */}
        <g
          className={outerSpinClass}
          style={{ transformOrigin: '180px 180px' }}
          filter={isSleep ? undefined : 'url(#jarvis-glow)'}
        >
          <circle
            cx="180"
            cy="180"
            r="152"
            fill="none"
            stroke={primaryStroke}
            strokeWidth="2.5"
            strokeDasharray="78 34 42 28 110 40"
            strokeLinecap="round"
          />
          <circle
            cx="180"
            cy="180"
            r="142"
            fill="none"
            stroke={secondaryStroke}
            strokeWidth="1.25"
            strokeOpacity="0.6"
            strokeDasharray="16 14"
          />
          {/* Small cardinal markers */}
          <line x1="180" y1="20" x2="180" y2="34" stroke={secondaryStroke} strokeWidth="2.5" />
          <line x1="180" y1="326" x2="180" y2="340" stroke={secondaryStroke} strokeWidth="2.5" />
          <line x1="20" y1="180" x2="34" y2="180" stroke={secondaryStroke} strokeWidth="2.5" />
          <line x1="326" y1="180" x2="340" y2="180" stroke={secondaryStroke} strokeWidth="2.5" />
        </g>

        {/* Counter-Rotating Mid Mechanical Ring */}
        <g
          className={midSpinClass}
          style={{ transformOrigin: '180px 180px' }}
          filter={isSleep ? undefined : 'url(#jarvis-glow)'}
        >
          <circle
            cx="180"
            cy="180"
            r="116"
            fill="none"
            stroke={secondaryStroke}
            strokeWidth="3.2"
            strokeDasharray="48 22 24 18 58 24"
            strokeLinecap="round"
            strokeOpacity="0.88"
          />
          <circle
            cx="180"
            cy="180"
            r="102"
            fill="none"
            stroke={primaryStroke}
            strokeWidth="1.5"
            strokeDasharray="6 12"
            strokeOpacity="0.72"
          />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <rect
              key={deg}
              x="177"
              y="62"
              width="6"
              height="12"
              rx="1"
              fill={primaryStroke}
              opacity="0.85"
              transform={`rotate(${deg} 180 180)`}
            />
          ))}
        </g>

        {/* Inner Fast Ring */}
        <g
          className={outerSpinClass}
          style={{ transformOrigin: '180px 180px' }}
        >
          <circle
            cx="180"
            cy="180"
            r="84"
            fill="none"
            stroke={primaryStroke}
            strokeWidth="2"
            strokeDasharray="36 18 12 18"
            strokeOpacity="0.9"
          />
        </g>

        {/* Central Pulsing Nucleus */}
        <g className={corePulseClass} style={{ transformOrigin: '180px 180px' }}>
          <circle cx="180" cy="180" r="68" fill="url(#jarvis-core-grad)" />
          <circle
            cx="180"
            cy="180"
            r="56"
            fill="rgba(0, 10, 14, 0.85)"
            stroke={primaryStroke}
            strokeWidth="2"
            filter={isSleep ? undefined : 'url(#jarvis-glow)'}
          />
          <circle
            cx="180"
            cy="180"
            r="44"
            fill="none"
            stroke={secondaryStroke}
            strokeWidth="1"
            strokeDasharray="4 5"
            strokeOpacity="0.75"
          />
          {/* Subtle inner reactor triangle */}
          <polygon
            points="180,148 208,196 152,196"
            fill="none"
            stroke={isSleep ? '#1e3a3a' : '#e6fffb'}
            strokeWidth="1.5"
            strokeOpacity={isSleep ? 0.3 : 0.72}
          />
          <circle
            cx="180"
            cy="180"
            r="10"
            fill={isSleep ? '#1e3a3a' : primaryStroke}
            opacity={isSleep ? 0.45 : 0.95}
          />
        </g>
      </svg>

      {/* Crisp Center Readout */}
      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none select-none">
        <span
          className={`font-display text-sm sm:text-base font-bold tracking-[0.28em] transition-colors ${
            isSleep
              ? 'text-cyan-900'
              : isListening || isSpeaking
                ? 'text-emerald-200 text-glow-green'
                : 'text-cyan-100 text-glow-cyan'
          }`}
        >
          JARVIS
        </span>
        <span className="font-mono-hud text-[10px] tracking-[0.2em] text-cyan-300/80 mt-0.5">
          {state}
        </span>
      </div>
    </button>
  );
}
