import { X, Trash2 } from 'lucide-react';
import type { JarvisSettings } from '../types/jarvis';

interface SettingsModalProps {
  settings: JarvisSettings;
  geminiConfigured: boolean | null;
  onChange: (next: JarvisSettings) => void;
  onResetStorage: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  geminiConfigured,
  onChange,
  onResetStorage,
  onClose,
}: SettingsModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="JARVIS settings"
    >
      <div className="w-full max-w-md hud-panel hud-corners rounded-md p-6 border border-cyan-400/50">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-base font-bold tracking-[0.2em] text-cyan-200">
            SYSTEM SETTINGS
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded border border-cyan-500/30 text-cyan-300 hover:border-emerald-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* User name / address */}
          <div>
            <label
              htmlFor="jarvis-user-name"
              className="block font-mono-hud text-xs text-cyan-300/85 mb-1.5"
            >
              HOW JARVIS ADDRESSES YOU
            </label>
            <input
              id="jarvis-user-name"
              type="text"
              value={settings.userName}
              onChange={(e) =>
                onChange({ ...settings, userName: e.target.value || 'Sir' })
              }
              placeholder="Sir"
              className="w-full rounded border border-cyan-500/35 bg-black/70 px-3 py-2 text-sm text-cyan-50 focus:outline-none focus:border-emerald-400"
            />
          </div>

          {/* Voice speed */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="jarvis-voice-rate"
                className="font-mono-hud text-xs text-cyan-300/85"
              >
                VOICE SPEED
              </label>
              <span className="font-mono-hud text-xs text-emerald-300">
                {settings.voiceRate.toFixed(2)}x
              </span>
            </div>
            <input
              id="jarvis-voice-rate"
              type="range"
              min="0.7"
              max="1.3"
              step="0.05"
              value={settings.voiceRate}
              onChange={(e) =>
                onChange({ ...settings, voiceRate: Number(e.target.value) })
              }
              className="w-full accent-emerald-400 cursor-pointer"
            />
          </div>

          {/* Wake word toggle */}
          <div className="flex items-center justify-between py-2 border-y border-cyan-500/15">
            <div>
              <div className="text-sm font-semibold text-cyan-50">
                Wake Word Detection
              </div>
              <div className="text-xs text-cyan-400/65">
                Respond to &ldquo;Hey Jarvis&rdquo; or &ldquo;Jarvis&rdquo;
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...settings,
                  wakeWordEnabled: !settings.wakeWordEnabled,
                })
              }
              className={`px-3 py-1 rounded font-mono-hud text-xs font-bold border cursor-pointer transition-colors ${
                settings.wakeWordEnabled
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                  : 'bg-black/60 border-cyan-500/30 text-cyan-400/65'
              }`}
            >
              {settings.wakeWordEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Sound effects toggle */}
          <div className="flex items-center justify-between pb-2 border-b border-cyan-500/15">
            <div>
              <div className="text-sm font-semibold text-cyan-50">
                HUD Sound Effects
              </div>
              <div className="text-xs text-cyan-400/65">
                Wake chimes, confirmation beeps, call ringtone
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...settings,
                  soundEnabled: !settings.soundEnabled,
                })
              }
              className={`px-3 py-1 rounded font-mono-hud text-xs font-bold border cursor-pointer transition-colors ${
                settings.soundEnabled
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                  : 'bg-black/60 border-cyan-500/30 text-cyan-400/65'
              }`}
            >
              {settings.soundEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Brain mode readout */}
          <div className="flex items-center justify-between text-xs font-mono-hud px-3 py-2 rounded border border-cyan-500/20 bg-black/50">
            <span className="text-cyan-400/75">AI Engine</span>
            <span className={geminiConfigured ? 'text-emerald-300' : 'text-amber-300'}>
              {geminiConfigured === null
                ? 'CHECKING...'
                : geminiConfigured
                  ? 'GEMINI + LOCAL FALLBACK'
                  : 'LOCAL COMMAND MODE'}
            </span>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onResetStorage}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded border border-rose-500/40 bg-rose-950/25 text-xs font-semibold text-rose-200 hover:bg-rose-900/40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Saved Data
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 px-3 rounded bg-emerald-400 hover:bg-emerald-300 text-black font-display text-xs font-bold tracking-wider cursor-pointer"
            >
              DONE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
