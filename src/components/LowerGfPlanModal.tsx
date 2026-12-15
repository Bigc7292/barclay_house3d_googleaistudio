import { useState } from 'react';
import { FileText, Layers, MapPin, X } from 'lucide-react';
import {
  LOWER_GF_PRESETS,
  LOWER_GF_UNITS,
  WALL_TYPE_SPECS,
  type LowerGfPresetKey,
  type WallTypeId,
} from '../data/lowerGfPlan';

interface LowerGfPlanModalProps {
  activePreset: LowerGfPresetKey;
  showWallTypes: boolean;
  onToggleWallTypes: () => void;
  onSelectRoom: (preset: LowerGfPresetKey) => void;
  onClose: () => void;
}

export function LowerGfPlanModal({
  activePreset,
  showWallTypes,
  onToggleWallTypes,
  onSelectRoom,
  onClose,
}: LowerGfPlanModalProps) {
  const [tab, setTab] = useState<'plan2d' | 'cad'>('plan2d');
  const [imgFailed, setImgFailed] = useState(false);

  const roomPins = (Object.keys(LOWER_GF_PRESETS) as LowerGfPresetKey[])
    .map((k) => LOWER_GF_PRESETS[k])
    .filter((p) => Boolean(p.planPinPct));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Lower Ground Floor 2D Plan & CAD Drawing"
    >
      <div className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden border border-zinc-800 bg-zinc-950 shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <h2 className="truncate text-xs font-semibold text-white sm:text-sm">
              Barclay House — Proposed Lower Ground Floor Plan
            </h2>
            <p className="font-mono text-[10px] text-zinc-400 tabular-nums sm:text-[11px]">
              Howard &amp; Seddon 12,982 / 4001 Rev A · Scale 1:50 · Units G.13, G.12 &amp; G.11 (173.5 m²)
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex border border-zinc-800 bg-zinc-900 p-0.5">
              <button
                type="button"
                onClick={() => setTab('plan2d')}
                className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition ${
                  tab === 'plan2d'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>Interactive 2D Plan</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('cad')}
                className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition ${
                  tab === 'cad'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Architect CAD PDF</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleWallTypes}
              className={`hidden items-center gap-1 border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition sm:flex ${
                showWallTypes
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>3D Wall Types</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close floor plan"
              className="flex h-7 w-7 items-center justify-center border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          {tab === 'plan2d' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-300">
                <span>
                  Click any room marker on the 2D floor plan to teleport directly inside that space in 3D Walk Mode.
                </span>
                <div className="flex items-center gap-3 font-mono text-[10px] text-zinc-400 tabular-nums">
                  {LOWER_GF_UNITS.map((u) => (
                    <span key={u.id}>
                      {u.label} · {u.occupancy} · {u.areaSqm.toFixed(1)} m²
                    </span>
                  ))}
                </div>
              </div>

              <div className="relative mx-auto w-full max-w-5xl overflow-hidden border border-zinc-800 bg-[#f6f3ed]">
                {!imgFailed ? (
                  <img
                    src="/assets/aistudio/image_8341bce2.png"
                    alt="Barclay House Proposed Lower Ground Floor Plan showing Units G.13, G.12 and G.11 with Wall Type Legend"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="block h-auto w-full select-none"
                  />
                ) : (
                  <div className="flex aspect-video w-full flex-col items-center justify-center bg-zinc-900 p-6 text-center text-xs text-zinc-400">
                    <div>2D Rendered Plan preview unavailable.</div>
                    <div className="mt-1 text-zinc-500">Use the room buttons below or switch to Architect CAD PDF.</div>
                  </div>
                )}

                {/* Clickable 3D Room Teleport Hotspots */}
                {!imgFailed &&
                  roomPins.map((pin) => {
                    const [xPct, yPct] = pin.planPinPct!;
                    const isActive = activePreset === pin.key;
                    return (
                      <button
                        key={pin.key}
                        type="button"
                        onClick={() => {
                          onSelectRoom(pin.key);
                          onClose();
                        }}
                        style={{ left: `${xPct}%`, top: `${yPct}%` }}
                        title={`Walk inside ${pin.label}`}
                        className={`-translate-x-1/2 -translate-y-1/2 absolute flex items-center gap-1 border px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap shadow-md transition sm:px-2 sm:text-[11px] ${
                          isActive
                            ? 'border-amber-300 bg-amber-500 text-zinc-950'
                            : 'border-zinc-900/70 bg-zinc-950/88 text-white hover:border-amber-400 hover:bg-zinc-900'
                        }`}
                      >
                        <span>{pin.shortLabel}</span>
                      </button>
                    );
                  })}
              </div>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
              <div className="min-h-[420px] overflow-hidden border border-zinc-800 bg-zinc-900">
                <iframe
                  title="Howard & Seddon Proposed Lower Ground Floor Plan CAD PDF"
                  src="/assets/aistudio/12_982-4001-A-PROPOSED_LOWER_GF_PLAN-A1_2bcc0e7b.pdf"
                  className="h-[62vh] w-full border-0 bg-white"
                />
              </div>

              <div className="space-y-3 text-xs">
                <div className="border border-zinc-800 bg-zinc-900/70 p-3">
                  <div className="font-semibold text-white">Construction Wall Schedule</div>
                  <div className="mt-2 space-y-2.5">
                    {(['type1', 'type2', 'type3', 'type4'] as WallTypeId[]).map((wt) => {
                      const info = WALL_TYPE_SPECS[wt];
                      return (
                        <div key={wt} className="border-t border-zinc-800/80 pt-2 first:border-t-0 first:pt-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-3 w-3 shrink-0 border border-white/20"
                              style={{ backgroundColor: info.cssColor }}
                            />
                            <span className="font-mono font-medium text-zinc-100 tabular-nums">
                              {info.code} · {info.thicknessMm}mm
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-zinc-400">{info.spec}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="border border-zinc-800 bg-zinc-900/70 p-3">
                  <div className="font-semibold text-white">Apartment Area Schedule</div>
                  <div className="mt-2 divide-y divide-zinc-800/80 font-mono text-[11px] tabular-nums">
                    {LOWER_GF_UNITS.map((u) => (
                      <div key={u.id} className="flex items-center justify-between py-1.5">
                        <span className="text-zinc-200">
                          {u.label} ({u.occupancy})
                        </span>
                        <span className="text-amber-300">{u.areaSqm.toFixed(1)} m²</span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between pt-2 font-semibold text-white">
                      <span>Total Lower GF</span>
                      <span>173.5 m²</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
