import { CloudSun, Wind, Droplets, Sun, X } from 'lucide-react';
import type { WeatherData } from '../types/jarvis';

interface WeatherCardModalProps {
  weather: WeatherData;
  onClose: () => void;
}

export function WeatherCardModal({ weather, onClose }: WeatherCardModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Weather report for ${weather.city}`}
    >
      <div className="w-full max-w-sm hud-panel hud-corners rounded-md p-5 border border-cyan-400/50">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="font-mono-hud text-[10px] tracking-[0.22em] text-cyan-400/80">
              ATMOSPHERIC TELEMETRY
            </p>
            <h2 className="font-display text-lg font-bold text-cyan-100">
              {weather.city}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close weather card"
            className="p-1.5 rounded border border-cyan-500/30 text-cyan-300 hover:border-emerald-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between py-3 px-4 rounded border border-cyan-500/20 bg-black/50 mb-4">
          <div className="flex items-center gap-3">
            <CloudSun className="w-11 h-11 text-amber-300" />
            <div>
              <div className="font-mono-hud text-3xl font-bold text-emerald-200 leading-none">
                {weather.tempC}°C
              </div>
              <div className="text-sm text-cyan-200 mt-1">{weather.condition}</div>
            </div>
          </div>
          <div className="text-right font-mono-hud text-[11px] text-cyan-300/80">
            <div>Feels like {weather.feelsLikeC}°C</div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded border border-cyan-500/20 bg-black/45 py-2.5 px-2">
            <Droplets className="w-4 h-4 text-cyan-400 mx-auto mb-1" />
            <div className="font-mono-hud text-xs font-semibold text-cyan-50">
              {weather.humidity}%
            </div>
            <div className="font-mono-hud text-[9px] text-cyan-400/70">HUMIDITY</div>
          </div>
          <div className="rounded border border-cyan-500/20 bg-black/45 py-2.5 px-2">
            <Wind className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
            <div className="font-mono-hud text-xs font-semibold text-cyan-50">
              {weather.windKmh} km/h
            </div>
            <div className="font-mono-hud text-[9px] text-cyan-400/70">WIND</div>
          </div>
          <div className="rounded border border-cyan-500/20 bg-black/45 py-2.5 px-2">
            <Sun className="w-4 h-4 text-amber-300 mx-auto mb-1" />
            <div className="font-mono-hud text-xs font-semibold text-cyan-50">
              {weather.uvIndex}
            </div>
            <div className="font-mono-hud text-[9px] text-cyan-400/70">UV INDEX</div>
          </div>
        </div>
        <div className="mt-3 text-center font-mono-hud text-[10px] text-cyan-300/75">
          AIR QUALITY: {weather.airQuality}
        </div>
      </div>
    </div>
  );
}
