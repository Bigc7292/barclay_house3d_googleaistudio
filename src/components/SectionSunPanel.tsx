import { Scissors, Sun, X } from 'lucide-react';
import { TIME_OF_DAY_PRESETS, sunPos, type TimeOfDayKey } from '../data/barclayGeo';

interface SectionSunPanelProps {
  open: boolean;
  minCutM: number;
  maxCutM: number;
  sectionHeightM: number | null;
  solarHour: number | null;
  timeOfDay: TimeOfDayKey;
  onSectionHeightChange: (heightM: number | null) => void;
  onSolarHourChange: (hour: number | null) => void;
  onClose: () => void;
}

function formatHour(hour: number): string {
  const h = Math.floor(hour) % 24;
  const m = Math.round((hour - Math.floor(hour)) * 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function SectionSunPanel({
  open,
  minCutM,
  maxCutM,
  sectionHeightM,
  solarHour,
  timeOfDay,
  onSectionHeightChange,
  onSolarHourChange,
  onClose,
}: SectionSunPanelProps) {
  if (!open) return null;

  const activeHour = solarHour ?? TIME_OF_DAY_PRESETS[timeOfDay].hour;
  const [elevDeg, azimDeg] = sunPos(activeHour);

  return (
    <div
      role="region"
      aria-label="3D section cut and daylight sun study"
      className="pointer-events-auto absolute top-3 left-3 z-20 w-[min(310px,calc(100vw-24px))] border border-zinc-800 bg-zinc-950/95 p-3 shadow-2xl sm:left-4"
    >
      <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
          <Scissors className="h-3.5 w-3.5 text-amber-400" />
          <span>Section Cut &amp; Daylight Study</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close section and sun panel"
          className="flex h-6 w-6 items-center justify-center border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Horizontal Section Cut Plane */}
      <div className="mt-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-zinc-200">Horizontal Slice Height</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-amber-300 tabular-nums">
              {sectionHeightM === null ? 'Full' : `${sectionHeightM.toFixed(2)} m`}
            </span>
            {sectionHeightM !== null && (
              <button
                type="button"
                onClick={() => onSectionHeightChange(null)}
                className="border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-300 hover:text-white"
              >
                Reset
              </button>
            )}
          </div>
        </div>
        <input
          type="range"
          min={minCutM}
          max={maxCutM}
          step={0.05}
          value={sectionHeightM ?? maxCutM}
          onChange={(e) => {
            const v = Number(e.target.value);
            onSectionHeightChange(v >= maxCutM - 0.04 ? null : v);
          }}
          aria-label="Horizontal section cut elevation in metres"
          className="h-1.5 w-full cursor-pointer accent-amber-400"
        />
        <div className="flex justify-between font-mono text-[10px] text-zinc-500 tabular-nums">
          <span>{minCutM.toFixed(1)}m</span>
          <span>Waist 1.2m</span>
          <span>Head 2.1m</span>
          <span>Full</span>
        </div>
      </div>

      {/* Real-time Solar Azimuth & Elevation Study */}
      <div className="mt-3 border-t border-zinc-800/80 pt-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <div className="flex items-center gap-1.5 font-medium text-zinc-200">
            <Sun className="h-3.5 w-3.5 text-amber-300" />
            <span>Sun Position (21 Jun)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-amber-200 tabular-nums">{formatHour(activeHour)}</span>
            {solarHour !== null && (
              <button
                type="button"
                onClick={() => onSolarHourChange(null)}
                className="border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-300 hover:text-white"
              >
                Sync
              </button>
            )}
          </div>
        </div>
        <input
          type="range"
          min={6.0}
          max={22.5}
          step={0.25}
          value={activeHour}
          onChange={(e) => onSolarHourChange(Number(e.target.value))}
          aria-label="Solar study time of day"
          className="h-1.5 w-full cursor-pointer accent-amber-400"
        />
        <div className="flex items-center justify-between font-mono text-[10px] text-zinc-400 tabular-nums">
          <span>Elev {Math.max(0, Math.round(elevDeg))}°</span>
          <span>·</span>
          <span>Azim {Math.round(azimDeg)}°</span>
          <span>·</span>
          <span>{activeHour >= 21 || activeHour < 6.5 ? 'Night' : 'Daylight Shadows'}</span>
        </div>
      </div>
    </div>
  );
}
