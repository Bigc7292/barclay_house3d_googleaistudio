import { useState } from 'react';
import { FileImage, MapPin, X } from 'lucide-react';
import type { InteriorPresetKey } from '../data/barclayGeo';
import { TWO_BED_ROOMS } from '../data/twoBedPlan';

interface TwoBedPlanModalProps {
  activePreset: InteriorPresetKey;
  onSelectRoom: (preset: InteriorPresetKey) => void;
  onClose: () => void;
}

function pointsAttr(poly: ReadonlyArray<readonly [number, number]>): string {
  return poly.map(([x, z]) => `${x.toFixed(2)},${z.toFixed(2)}`).join(' ');
}

export function TwoBedPlanModal({
  activePreset,
  onSelectRoom,
  onClose,
}: TwoBedPlanModalProps) {
  const [tab, setTab] = useState<'interactive' | 'marketing'>('interactive');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Two Bed Apartment Interactive Floor Plan"
    >
      <div className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden border border-zinc-800 bg-zinc-950 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <h2 className="truncate text-xs font-semibold text-white sm:text-sm">
              Barclay House — Two Bed Apartment (Apt 02 / 03)
            </h2>
            <p className="font-mono text-[10px] text-zinc-400 tabular-nums sm:text-[11px]">
              2B3P · 63.0 m² NIA · 3.663 m Floor-to-Floor · Howard &amp; Seddon E05
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex border border-zinc-800 bg-zinc-900 p-0.5">
              <button
                type="button"
                onClick={() => setTab('interactive')}
                className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition ${
                  tab === 'interactive'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>Interactive CAD</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('marketing')}
                className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition ${
                  tab === 'marketing'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <FileImage className="h-3.5 w-3.5" />
                <span>Marketing Plan</span>
              </button>
            </div>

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

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          {tab === 'interactive' ? (
            <div className="grid gap-4 lg:grid-cols-[1fr_290px]">
              <div className="flex flex-col border border-zinc-800 bg-zinc-900/70 p-3">
                <div className="mb-2 text-[11px] text-zinc-300">
                  Click any room zone below to step directly inside in 3D Walk Mode.
                </div>
                <svg
                  viewBox="-4.5 -5.3 9.2 10.6"
                  className="mx-auto max-h-[58vh] w-full bg-zinc-950 p-2"
                >
                  {TWO_BED_ROOMS.map((room) => {
                    const isActive = activePreset === room.presetKey;
                    return (
                      <g
                        key={room.id}
                        onClick={() => {
                          onSelectRoom(room.presetKey);
                          onClose();
                        }}
                        className="cursor-pointer"
                      >
                        <polygon
                          points={pointsAttr(room.polygonXZ)}
                          className={`transition-colors ${
                            isActive
                              ? 'fill-amber-500/30 stroke-amber-400'
                              : 'fill-zinc-800/80 stroke-zinc-300 hover:fill-zinc-700'
                          }`}
                          strokeWidth={0.09}
                        />
                        <text
                          x={room.labelXZ[0]}
                          y={room.labelXZ[1] - 0.14}
                          fill={isActive ? '#fde68a' : '#f4f4f5'}
                          fontSize={0.34}
                          fontWeight="600"
                          textAnchor="middle"
                        >
                          {room.shortName}
                        </text>
                        <text
                          x={room.labelXZ[0]}
                          y={room.labelXZ[1] + 0.24}
                          fill="#a1a1aa"
                          fontSize={0.25}
                          textAnchor="middle"
                        >
                          {room.areaSqm.toFixed(1)} m²
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="space-y-3 text-xs">
                <div className="border border-zinc-800 bg-zinc-900/70 p-3">
                  <div className="font-semibold text-white">Room Area Schedule</div>
                  <div className="mt-2 divide-y divide-zinc-800/80 font-mono text-[11px] tabular-nums">
                    {TWO_BED_ROOMS.map((room) => {
                      const active = activePreset === room.presetKey;
                      return (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => {
                            onSelectRoom(room.presetKey);
                            onClose();
                          }}
                          className={`flex w-full items-center justify-between py-1.5 text-left transition hover:text-amber-200 ${
                            active ? 'text-amber-300' : 'text-zinc-200'
                          }`}
                        >
                          <span>{room.name}</span>
                          <span className="text-amber-300">{room.areaSqm.toFixed(1)} m²</span>
                        </button>
                      );
                    })}
                    <div className="flex items-center justify-between pt-2 font-semibold text-white">
                      <span>Total Apartment NIA</span>
                      <span>63.0 m²</span>
                    </div>
                  </div>
                </div>

                <div className="border border-zinc-800 bg-zinc-900/70 p-3 text-[11px] leading-relaxed text-zinc-400">
                  Ceiling clear height 2.75 m · Dual-aspect north/east glazing · Hinged interior
                  doors interactive in Walk and Dollhouse modes.
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-md border border-zinc-800 bg-white p-3">
              <img
                src="/apt02_fp.png"
                alt="Barclay House Two Bed Apartment Marketing Floor Plan"
                className="block h-auto w-full"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
