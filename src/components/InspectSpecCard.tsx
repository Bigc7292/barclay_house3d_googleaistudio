import { Info, Layers, X } from 'lucide-react';
import type { InspectSpecResult } from '../three/inspectSpecs';

interface InspectSpecCardProps {
  inspectMode: boolean;
  spec: InspectSpecResult | null;
  onClearSpec: () => void;
  onExitInspect: () => void;
}

export function InspectSpecCard({
  inspectMode,
  spec,
  onClearSpec,
  onExitInspect,
}: InspectSpecCardProps) {
  if (!inspectMode && !spec) return null;

  return (
    <>
      {inspectMode && (
        <div className="pointer-events-auto absolute top-3 left-1/2 z-20 flex max-w-[calc(100vw-20px)] -translate-x-1/2 items-center gap-2.5 border border-sky-500/50 bg-zinc-950/95 px-3 py-1.5 text-[11px] text-zinc-200 shadow-2xl">
          <div className="flex items-center gap-1.5 font-semibold text-sky-300 whitespace-nowrap">
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span>Inspect</span>
          </div>
          <span aria-hidden="true" className="text-zinc-600">
            ·
          </span>
          <span className="truncate text-zinc-300">
            Click any wall, window, floor, or fixture to view specs
          </span>
          <button
            type="button"
            onClick={onExitInspect}
            className="shrink-0 border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-zinc-700"
          >
            Done
          </button>
        </div>
      )}

      {spec && (
        <div
          role="region"
          aria-label="Architectural element specification"
          className="pointer-events-auto absolute top-14 left-3 z-20 w-[min(320px,calc(100vw-24px))] border border-sky-500/45 bg-zinc-950/95 p-3 shadow-2xl sm:left-4"
        >
          <div className="flex items-start justify-between gap-2 border-b border-zinc-800 pb-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-wide text-sky-300 uppercase">
                <Layers className="h-3 w-3 shrink-0" />
                <span className="truncate">{spec.category}</span>
                {spec.badge && (
                  <>
                    <span className="text-zinc-600">·</span>
                    <span className="text-amber-300">{spec.badge}</span>
                  </>
                )}
              </div>
              <h3 className="mt-0.5 truncate text-xs font-semibold text-white">{spec.title}</h3>
            </div>
            <button
              type="button"
              onClick={onClearSpec}
              aria-label="Close spec card"
              className="flex h-6 w-6 shrink-0 items-center justify-center border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2 space-y-1.5 text-[11px]">
            <div>
              <span className="text-zinc-500">Location · </span>
              <span className="text-zinc-200">{spec.roomContext}</span>
            </div>
            <div>
              <span className="text-zinc-500">Dimensions · </span>
              <span className="font-mono text-amber-200 tabular-nums">{spec.dimensions}</span>
            </div>
            <div>
              <span className="text-zinc-500">Build-up · </span>
              <span className="text-zinc-300">{spec.materialSpec}</span>
            </div>
            <div className="border-t border-zinc-800/80 pt-1.5 font-mono text-[10px] text-zinc-400 tabular-nums">
              {spec.acousticOrDatum}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
