import type { MutableRefObject } from 'react';
import {
  ArrowLeftRight,
  ArrowUpDown,
  Check,
  Magnet,
  MoveDiagonal,
  Pentagon,
  RotateCcw,
  Ruler,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatArea,
  formatDistance,
  type MeasureLockMode,
  type MeasureSnapshot,
  type MeasureToolMode,
  type MeasureUnit,
} from '../three/measureTool';

interface MeasureHudOverlayProps {
  measureMode: boolean;
  toolMode: MeasureToolMode;
  lockMode: MeasureLockMode;
  unit: MeasureUnit;
  snapCorners: boolean;
  snapshot: MeasureSnapshot;
  labelDomMapRef: MutableRefObject<Map<string, HTMLElement>>;
  onToolModeChange: (mode: MeasureToolMode) => void;
  onLockModeChange: (mode: MeasureLockMode) => void;
  onUnitChange: (unit: MeasureUnit) => void;
  onSnapCornersChange: (snap: boolean) => void;
  onCompleteArea: () => void;
  onUndo: () => void;
  onClearAll: () => void;
  onRemoveSegment: (id: string) => void;
  onRemoveArea: (id: string) => void;
  onExitMeasure: () => void;
}

export function MeasureHudOverlay({
  measureMode,
  toolMode,
  lockMode,
  unit,
  snapCorners,
  snapshot,
  labelDomMapRef,
  onToolModeChange,
  onLockModeChange,
  onUnitChange,
  onSnapCornersChange,
  onCompleteArea,
  onUndo,
  onClearAll,
  onRemoveSegment,
  onRemoveArea,
  onExitMeasure,
}: MeasureHudOverlayProps) {
  const latestSeg = snapshot.segments[snapshot.segments.length - 1] ?? null;
  const latestArea = snapshot.areas[snapshot.areas.length - 1] ?? null;
  const activeReading = snapshot.livePreview ?? latestSeg;
  const hasAnyMarks =
    snapshot.hasPendingStart || snapshot.segments.length > 0 || snapshot.areas.length > 0;
  const savedCount = snapshot.segments.length + snapshot.areas.length;

  const setNodeRef = (id: string) => (el: HTMLDivElement | null) => {
    if (el) {
      labelDomMapRef.current.set(id, el);
    } else {
      labelDomMapRef.current.delete(id);
    }
  };

  return (
    <>
      {/* Projected 3D midpoint & polygon centroid measurement labels */}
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

        {snapshot.areas.map((area) => (
          <div
            key={area.id}
            ref={setNodeRef(area.id)}
            style={{ opacity: 0, left: 0, top: 0 }}
            className="pointer-events-auto absolute flex items-center gap-1 border border-emerald-400/85 bg-zinc-950/95 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-200 shadow-lg select-none tabular-nums"
          >
            <Pentagon className="h-3 w-3 shrink-0 text-emerald-400" />
            <span className="whitespace-nowrap">{formatArea(area.areaSqm, unit)}</span>
            {measureMode && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveArea(area.id);
                }}
                aria-label="Remove area measurement"
                className="ml-0.5 flex h-4 w-4 items-center justify-center text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            )}
          </div>
        ))}

        {/* Live rubber-band distance label */}
        <div
          ref={setNodeRef('__live__')}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute flex items-center gap-1 border border-yellow-300 bg-zinc-950/95 px-2 py-0.5 font-mono text-[11px] font-semibold text-yellow-200 shadow-lg tabular-nums"
        >
          <span className="whitespace-nowrap">
            {snapshot.livePreview ? formatDistance(snapshot.livePreview.lengthM, unit) : ''}
          </span>
        </div>

        {/* Live polygon area label */}
        <div
          ref={setNodeRef('__live_area__')}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute flex items-center gap-1 border border-emerald-300 bg-zinc-950/95 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-200 shadow-lg tabular-nums"
        >
          <span className="whitespace-nowrap">
            {snapshot.liveAreaPreview && snapshot.liveAreaPreview.areaSqm > 0.01
              ? formatArea(snapshot.liveAreaPreview.areaSqm, unit)
              : ''}
          </span>
        </div>
      </div>

      {/* Top-center compact Measure Toolbar & Live Dimension Readout */}
      {measureMode ? (
        <div className="pointer-events-auto absolute top-3 left-1/2 z-20 flex max-w-[calc(100vw-20px)] -translate-x-1/2 flex-col items-center gap-1.5">
          <div className="flex flex-wrap items-center justify-center gap-1.5 border border-amber-500/50 bg-zinc-950/95 px-2.5 py-1.5 shadow-2xl">
            {/* Tool Mode: Distance Line vs Room Area */}
            <div
              role="group"
              aria-label="Measurement tool mode"
              className="flex items-center border border-zinc-800 bg-zinc-900 p-0.5"
            >
              <button
                type="button"
                onClick={() => onToolModeChange('distance')}
                title="Point-to-point distance"
                className={`flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition ${
                  toolMode === 'distance'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Ruler className="h-3 w-3 shrink-0" />
                <span>Line</span>
              </button>
              <button
                type="button"
                onClick={() => onToolModeChange('area')}
                title="Measure floor / room polygon area"
                className={`flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition ${
                  toolMode === 'area'
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Pentagon className="h-3 w-3 shrink-0" />
                <span>Area</span>
              </button>
            </div>

            {/* Axis Lock Controls (when Distance mode active) */}
            {toolMode === 'distance' ? (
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
            ) : (
              snapshot.liveAreaPreview?.canClose && (
                <button
                  type="button"
                  onClick={onCompleteArea}
                  className="flex items-center gap-1 border border-emerald-400 bg-emerald-500 px-2 py-1 text-[11px] font-semibold whitespace-nowrap text-zinc-950 transition hover:bg-emerald-400"
                >
                  <Check className="h-3 w-3" />
                  <span>Close Area</span>
                </button>
              )
            )}

            {/* Magnetic Corner Snap Toggle */}
            <button
              type="button"
              onClick={() => onSnapCornersChange(!snapCorners)}
              aria-pressed={snapCorners}
              title="Magnetic corner & edge snapping"
              className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-medium whitespace-nowrap transition ${
                snapCorners
                  ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
              }`}
            >
              <Magnet className="h-3 w-3 shrink-0" />
              <span className="hidden sm:inline">Snap</span>
            </button>

            {/* Unit Switcher (m / ft) */}
            <button
              type="button"
              onClick={() => onUnitChange(unit === 'm' ? 'ft' : 'm')}
              title="Switch metres / feet-inches"
              className="border border-zinc-800 bg-zinc-900 px-2 py-1 font-mono text-[11px] font-medium whitespace-nowrap text-zinc-200 hover:border-zinc-600 hover:text-white"
            >
              {unit === 'm' ? 'm / m²' : 'ft / sq ft'}
            </button>

            {hasAnyMarks && (
              <>
                <button
                  type="button"
                  onClick={onUndo}
                  title="Undo last point or measurement (Esc)"
                  className="flex items-center gap-1 border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-200 hover:border-zinc-600 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span className="hidden sm:inline">Undo</span>
                </button>
                <button
                  type="button"
                  onClick={onClearAll}
                  title="Clear all saved measurements"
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

          {/* Prompt + Snap Indicator + Active/Latest Readout */}
          <div className="flex flex-wrap items-center justify-center gap-2 border border-zinc-800 bg-zinc-950/95 px-3 py-1 text-[11px] text-zinc-300 shadow-lg">
            {snapshot.snapKind === 'corner' && (
              <>
                <span className="font-mono font-semibold text-cyan-300">CORNER SNAP</span>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
              </>
            )}
            {snapshot.snapKind === 'edge' && (
              <>
                <span className="font-mono font-semibold text-emerald-300">EDGE SNAP</span>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
              </>
            )}

            {toolMode === 'area' ? (
              <>
                <span>
                  {snapshot.liveAreaPreview?.willSnapClose
                    ? 'Click to close room area polygon'
                    : snapshot.liveAreaPreview?.canClose
                      ? 'Add corner, click start dot, or press Enter to close'
                      : 'Click floor corners around the room perimeter'}
                </span>
                {(snapshot.liveAreaPreview || latestArea) && (
                  <>
                    <span aria-hidden="true" className="text-zinc-600">
                      ·
                    </span>
                    <span className="font-mono text-emerald-300 tabular-nums">
                      {snapshot.liveAreaPreview ? 'Live' : 'Last'}:{' '}
                      {formatArea(
                        (snapshot.liveAreaPreview ?? latestArea)!.areaSqm,
                        unit
                      )}{' '}
                      <span className="text-zinc-400">
                        (Perim{' '}
                        {formatDistance(
                          (snapshot.liveAreaPreview ?? latestArea)!.perimeterM,
                          unit
                        )}
                        )
                      </span>
                    </span>
                  </>
                )}
              </>
            ) : (
              <>
                <span>
                  {snapshot.hasPendingStart
                    ? 'Click second point on wall, floor, or ceiling (Esc to cancel)'
                    : 'Click first point on any wall, corner, or floor'}
                </span>
                {activeReading && (
                  <>
                    <span aria-hidden="true" className="text-zinc-600">
                      ·
                    </span>
                    <span className="font-mono text-amber-300 tabular-nums">
                      {snapshot.livePreview ? 'Live' : 'Last'}:{' '}
                      {formatDistance(activeReading.lengthM, unit)}
                      <span className="text-zinc-400">
                        {' '}
                        (H {formatDistance(activeReading.horizM, unit)} · V{' '}
                        {formatDistance(activeReading.vertM, unit)})
                      </span>
                    </span>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        /* Persistent summary badge when measurements exist outside Measure mode */
        savedCount > 0 && (
          <div className="pointer-events-auto absolute top-3 right-3 z-20 flex items-center gap-2 border border-amber-500/40 bg-zinc-950/95 px-2.5 py-1 text-[11px] text-zinc-200 shadow-lg">
            <Ruler className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono tabular-nums">
              {savedCount} saved
              {latestArea
                ? ` · ${formatArea(latestArea.areaSqm, unit)}`
                : latestSeg
                  ? ` · ${formatDistance(latestSeg.lengthM, unit)}`
                  : ''}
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
