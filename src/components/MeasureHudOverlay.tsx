import type { MutableRefObject } from 'react';
import {
  ArrowLeftRight,
  ArrowUpDown,
  MoveDiagonal,
  RotateCcw,
  Ruler,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatDistance,
  type MeasureLockMode,
  type MeasureSnapshot,
  type MeasureUnit,
} from '../three/measureTool';

interface MeasureHudOverlayProps {
  measureMode: boolean;
  lockMode: MeasureLockMode;
  unit: MeasureUnit;
  snapshot: MeasureSnapshot;
  labelDomMapRef: MutableRefObject<Map<string, HTMLElement>>;
  onLockModeChange: (mode: MeasureLockMode) => void;
  onUnitChange: (unit: MeasureUnit) => void;
  onUndo: () => void;
  onClearAll: () => void;
  onRemoveSegment: (id: string) => void;
  onExitMeasure: () => void;
}

export function MeasureHudOverlay({
  measureMode,
  lockMode,
  unit,
  snapshot,
  labelDomMapRef,
  onLockModeChange,
  onUnitChange,
  onUndo,
  onClearAll,
  onRemoveSegment,
  onExitMeasure,
}: MeasureHudOverlayProps) {
  const latestSeg = snapshot.segments[snapshot.segments.length - 1] ?? null;
  const activeReading = snapshot.livePreview ?? latestSeg;
  const hasAnyMarks = snapshot.hasPendingStart || snapshot.segments.length > 0;

  const setNodeRef = (id: string) => (el: HTMLDivElement | null) => {
    if (el) {
      labelDomMapRef.current.set(id, el);
    } else {
      labelDomMapRef.current.delete(id);
    }
  };

  return (
    <>
      {/* Projected 3D midpoint measurement labels */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {snapshot.segments.map((seg) => {
          const isVertical =
            seg.lockMode === 'vertical' || (seg.vertM > 0.25 && seg.horizM < 0.08);
          return (
            <div
              key={seg.id}
              ref={setNodeRef(seg.id)}
              style={{ opacity: 0, left: 0, top: 0 }}
              className={`pointer-events-auto absolute flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[11px] font-semibold shadow-lg select-none tabular-nums ${
                isVertical
                  ? 'border-teal-400/85 bg-zinc-950/95 text-teal-200'
                  : 'border-amber-400/85 bg-zinc-950/95 text-amber-200'
              }`}
            >
              {isVertical ? (
                <ArrowUpDown className="h-3 w-3 shrink-0 text-teal-400" />
              ) : (
                <ArrowLeftRight className="h-3 w-3 shrink-0 text-amber-400" />
              )}
              <span className="whitespace-nowrap">{formatDistance(seg.lengthM, unit)}</span>
              {measureMode && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveSegment(seg.id);
                  }}
                  aria-label="Remove measurement"
                  className="ml-0.5 flex h-4 w-4 items-center justify-center text-zinc-400 hover:bg-zinc-800 hover:text-white"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              )}
            </div>
          );
        })}

        {/* Live rubber-band label while hovering for Point B */}
        <div
          ref={setNodeRef('__live__')}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute flex items-center gap-1 border border-yellow-300 bg-zinc-950/95 px-2 py-0.5 font-mono text-[11px] font-semibold text-yellow-200 shadow-lg tabular-nums"
        >
          <span className="whitespace-nowrap">
            {snapshot.livePreview ? formatDistance(snapshot.livePreview.lengthM, unit) : ''}
          </span>
        </div>
      </div>

      {/* Top-center compact Measure Toolbar & Live Dimension Readout */}
      {measureMode ? (
        <div className="pointer-events-auto absolute top-3 left-1/2 z-20 flex max-w-[calc(100vw-20px)] -translate-x-1/2 flex-col items-center gap-1.5">
          <div className="flex flex-wrap items-center justify-center gap-1.5 border border-amber-500/50 bg-zinc-950/95 px-2.5 py-1.5 shadow-2xl">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
              <Ruler className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">Measure</span>
            </div>

            <span aria-hidden="true" className="hidden h-4 w-px bg-zinc-800 sm:inline" />

            {/* Axis Lock Controls */}
            <div
              role="group"
              aria-label="Measurement axis constraint"
              className="flex items-center border border-zinc-800 bg-zinc-900 p-0.5"
            >
              {(
                [
                  { id: 'free', label: 'Free', Icon: MoveDiagonal, title: 'Free 3D point-to-point' },
                  {
                    id: 'horizontal',
                    label: 'Wall H',
                    Icon: ArrowLeftRight,
                    title: 'Lock level horizontally for wall lengths',
                  },
                  {
                    id: 'vertical',
                    label: 'Height V',
                    Icon: ArrowUpDown,
                    title: 'Lock plumb vertically for ceiling heights',
                  },
                ] as const
              ).map(({ id, label, Icon, title }) => {
                const active = lockMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onLockModeChange(id)}
                    title={title}
                    className={`flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition ${
                      active
                        ? id === 'vertical'
                          ? 'bg-teal-500 text-zinc-950'
                          : 'bg-amber-500 text-zinc-950'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Unit Switcher (m / ft) */}
            <button
              type="button"
              onClick={() => onUnitChange(unit === 'm' ? 'ft' : 'm')}
              title="Switch metres / feet-inches"
              className="border border-zinc-800 bg-zinc-900 px-2 py-1 font-mono text-[11px] font-medium whitespace-nowrap text-zinc-200 hover:border-zinc-600 hover:text-white"
            >
              {unit === 'm' ? 'm / cm' : 'ft / in'}
            </button>

            {hasAnyMarks && (
              <>
                <button
                  type="button"
                  onClick={onUndo}
                  title="Undo last point or segment (Esc)"
                  className="flex items-center gap-1 border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-200 hover:border-zinc-600 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span className="hidden sm:inline">Undo</span>
                </button>
                <button
                  type="button"
                  onClick={onClearAll}
                  title="Clear all measurements"
                  className="flex items-center gap-1 border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-200 hover:border-red-500/50 hover:text-red-200"
                >
                  <Trash2 className="h-3 w-3" />
                  <span className="hidden sm:inline">Clear</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onExitMeasure}
              title="Exit Measure mode (M)"
              className="flex items-center gap-1 border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] font-medium whitespace-nowrap text-white hover:bg-zinc-700"
            >
              <span>Done</span>
            </button>
          </div>

          {/* Prompt + Active / Latest Dimensions Readout */}
          <div className="flex flex-wrap items-center justify-center gap-2 border border-zinc-800 bg-zinc-950/92 px-3 py-1 text-[11px] text-zinc-300 shadow-lg">
            <span>
              {snapshot.hasPendingStart
                ? 'Click second point on wall, floor, or ceiling (Esc to cancel)'
                : 'Click first point on any wall, floor, or ceiling'}
            </span>
            {activeReading && (
              <>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span className="font-mono text-amber-300 tabular-nums">
                  {snapshot.livePreview ? 'Live' : 'Last'}: {formatDistance(activeReading.lengthM, unit)}
                  <span className="text-zinc-400">
                    {' '}
                    (H {formatDistance(activeReading.horizM, unit)} · V{' '}
                    {formatDistance(activeReading.vertM, unit)})
                  </span>
                </span>
              </>
            )}
          </div>
        </div>
      ) : (
        /* Persistent summary badge when measurements exist outside Measure mode */
        snapshot.segments.length > 0 && (
          <div className="pointer-events-auto absolute top-3 right-3 z-20 flex items-center gap-2 border border-amber-500/40 bg-zinc-950/92 px-2.5 py-1 text-[11px] text-zinc-200 shadow-lg">
            <Ruler className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono tabular-nums">
              {snapshot.segments.length} measured
              {latestSeg ? ` · ${formatDistance(latestSeg.lengthM, unit)}` : ''}
            </span>
            <button
              type="button"
              onClick={onClearAll}
              className="border-l border-zinc-800 pl-2 text-zinc-400 hover:text-white"
            >
              Clear
            </button>
          </div>
        )
      )}
    </>
  );
}
