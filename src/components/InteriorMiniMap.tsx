import { useState, type MutableRefObject } from 'react';
import { Compass, MapPin, Minimize2 } from 'lucide-react';
import type { InteriorPresetKey } from '../data/barclayGeo';
import { LOWER_GF_ROOMS, LOWER_GF_WALLS, type LowerGfPresetKey } from '../data/lowerGfPlan';
import { TWO_BED_ROOMS } from '../data/twoBedPlan';

export interface MiniMapPoseRef {
  x: number;
  z: number;
  yawRad: number;
}

interface InteriorMiniMapProps {
  space: 'interior' | 'lowergf';
  activePreset: InteriorPresetKey | LowerGfPresetKey;
  markerDomRef: MutableRefObject<SVGGElement | null>;
  onSelectTwoBedPreset?: (key: InteriorPresetKey) => void;
  onSelectLgfPreset?: (key: LowerGfPresetKey) => void;
}

const ROOM_TO_LGF_PRESET: Record<string, LowerGfPresetKey> = {
  g13_lounge: 'g13_lounge',
  g13_bed1: 'g13_bed1',
  g13_bed2: 'g13_bed2',
  g13_bath: 'g13_bath',
  g13_entry: 'g13_lounge',
  g13_st: 'g13_kitchen',
  g12_lounge: 'g12_lounge',
  g12_bed_w: 'g12_bed_w',
  g12_bed1: 'g12_bed1',
  g12_bath: 'g12_bath',
  g12_entry: 'g12_lounge',
  g11_lounge: 'g11_lounge',
  g11_bed: 'g11_bed',
  g11_bath: 'g11_bath',
  g11_entry: 'g11_lounge',
  g11_st: 'g11_kitchen',
};

function pointsAttr(poly: ReadonlyArray<readonly [number, number]>): string {
  return poly.map(([x, z]) => `${x.toFixed(2)},${z.toFixed(2)}`).join(' ');
}

export function InteriorMiniMap({
  space,
  activePreset,
  markerDomRef,
  onSelectTwoBedPreset,
  onSelectLgfPreset,
}: InteriorMiniMapProps) {
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  const viewBox = space === 'lowergf' ? '-11 -6.8 22.4 13.0' : '-4.4 -5.2 9.0 10.6';

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        title="Show live floor mini-map"
        className="pointer-events-auto absolute right-3 bottom-24 z-20 flex items-center gap-1.5 border border-zinc-800 bg-zinc-950/95 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 shadow-xl transition hover:border-amber-400/60 hover:text-white sm:right-4"
      >
        <MapPin className="h-3.5 w-3.5 text-amber-400" />
        <span>Mini-Map</span>
      </button>
    );
  }

  return (
    <div className="pointer-events-auto absolute right-3 bottom-24 z-20 w-[184px] border border-zinc-800 bg-zinc-950/95 shadow-2xl sm:right-4 sm:w-[218px]">
      <div className="flex items-center justify-between border-b border-zinc-800/80 px-2 py-1 text-[10px]">
        <div className="flex items-center gap-1 font-mono text-zinc-300 uppercase">
          <Compass className="h-3 w-3 text-amber-400" />
          <span>{space === 'lowergf' ? 'Lower GF Map' : 'Two Bed Map'}</span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Collapse mini-map"
          className="text-zinc-400 hover:text-white"
        >
          <Minimize2 className="h-3 w-3" />
        </button>
      </div>

      <div className="p-1.5">
        <svg
          viewBox={viewBox}
          className="block h-auto w-full bg-zinc-900/80"
          role="img"
          aria-label="Live interior floor plan mini-map"
        >
          {space === 'lowergf' ? (
            <>
              {LOWER_GF_ROOMS.map((room) => {
                const targetPreset = ROOM_TO_LGF_PRESET[room.id] ?? 'lgf_all';
                const isActive = activePreset === targetPreset;
                return (
                  <polygon
                    key={room.id}
                    points={pointsAttr(room.polygonXZ)}
                    onClick={() => onSelectLgfPreset?.(targetPreset)}
                    className={`cursor-pointer transition-colors ${
                      isActive
                        ? 'fill-amber-500/30 stroke-amber-400/70'
                        : room.level === '0.000'
                          ? 'fill-zinc-800/85 stroke-zinc-700 hover:fill-zinc-700'
                          : 'fill-zinc-900/95 stroke-zinc-700 hover:fill-zinc-800'
                    }`}
                    strokeWidth={0.07}
                  />
                );
              })}
              {LOWER_GF_WALLS.map((w) => (
                <line
                  key={w.id}
                  x1={w.start[0]}
                  y1={w.start[1]}
                  x2={w.end[0]}
                  y2={w.end[1]}
                  stroke={w.wallType === 'type2' ? '#d97706' : '#e4e4e7'}
                  strokeWidth={w.wallType === 'type2' ? 0.24 : 0.14}
                  strokeLinecap="square"
                />
              ))}
              <text x={-6.4} y={0.5} fill="#a1a1aa" fontSize={0.62} textAnchor="middle">
                G.13
              </text>
              <text x={1.6} y={-0.3} fill="#a1a1aa" fontSize={0.62} textAnchor="middle">
                G.12
              </text>
              <text x={7.2} y={-1.0} fill="#a1a1aa" fontSize={0.62} textAnchor="middle">
                G.11
              </text>
            </>
          ) : (
            <>
              {TWO_BED_ROOMS.map((room) => {
                const isActive = activePreset === room.presetKey;
                return (
                  <g
                    key={room.id}
                    onClick={() => onSelectTwoBedPreset?.(room.presetKey)}
                    className="cursor-pointer"
                  >
                    <polygon
                      points={pointsAttr(room.polygonXZ)}
                      className={`transition-colors ${
                        isActive
                          ? 'fill-amber-500/30 stroke-amber-400'
                          : 'fill-zinc-800/80 stroke-zinc-400 hover:fill-zinc-700'
                      }`}
                      strokeWidth={0.11}
                    />
                    <text
                      x={room.labelXZ[0]}
                      y={room.labelXZ[1]}
                      fill={isActive ? '#fde68a' : '#a1a1aa'}
                      fontSize={0.44}
                      textAnchor="middle"
                    >
                      {room.shortName}
                    </text>
                  </g>
                );
              })}
            </>
          )}

          {/* Live camera position dot & forward view cone (updated directly via DOM ref) */}
          <g ref={markerDomRef} transform="translate(0, 0) rotate(0)">
            <path
              d={
                space === 'lowergf'
                  ? 'M 0 0 L -1.1 -2.3 A 2.55 2.55 0 0 1 1.1 -2.3 Z'
                  : 'M 0 0 L -0.68 -1.45 A 1.6 1.6 0 0 1 0.68 -1.45 Z'
              }
              fill="rgba(251, 191, 36, 0.34)"
            />
            <circle
              r={space === 'lowergf' ? 0.38 : 0.24}
              fill="#f59e0b"
              stroke="#09090b"
              strokeWidth={space === 'lowergf' ? 0.1 : 0.07}
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
