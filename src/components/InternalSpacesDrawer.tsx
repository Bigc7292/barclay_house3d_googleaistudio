import { useMemo, useState } from 'react';
import {
  Compass,
  DoorOpen,
  Footprints,
  Layers,
  Map as MapIcon,
  Search,
  X,
} from 'lucide-react';
import {
  BARCLAY_INTERIOR_SPACES,
  BUILDING_LEVELS,
  type BuildingLevelId,
  type InteriorSpaceDef,
  type InteriorSpaceId,
  type InteriorViewpointDef,
} from '../data/interiorSpaces';
import type { InteriorPresetKey } from '../data/barclayGeo';
import type { LowerGfPresetKey, LowerGfUnitId } from '../data/lowerGfPlan';

interface InternalSpacesDrawerProps {
  activeViewMode: 'map3d' | InteriorSpaceId;
  activeIntPreset: InteriorPresetKey;
  activeLgfUnit: LowerGfUnitId;
  activeLgfPreset: LowerGfPresetKey;
  onSelectTwoBedViewpoint: (presetKey: InteriorPresetKey) => void;
  onSelectLgfViewpoint: (presetKey: LowerGfPresetKey, unitId?: LowerGfUnitId) => void;
  onOpenPlan: (spaceId: InteriorSpaceId) => void;
  onClose: () => void;
}

export function InternalSpacesDrawer({
  activeViewMode,
  activeIntPreset,
  activeLgfUnit,
  activeLgfPreset,
  onSelectTwoBedViewpoint,
  onSelectLgfViewpoint,
  onOpenPlan,
  onClose,
}: InternalSpacesDrawerProps) {
  const [levelFilter, setLevelFilter] = useState<'all' | BuildingLevelId>('all');
  const [query, setQuery] = useState('');
  const [selectedLgfTab, setSelectedLgfTab] = useState<LowerGfUnitId>(
    activeLgfUnit === 'all' ? 'g13' : activeLgfUnit
  );

  const normalizedQuery = query.trim().toLowerCase();

  const filteredSpaces = useMemo(() => {
    return BARCLAY_INTERIOR_SPACES.filter((space) => {
      if (levelFilter !== 'all' && space.levelId !== levelFilter) return false;
      if (!normalizedQuery) return true;
      const inSpace =
        space.name.toLowerCase().includes(normalizedQuery) ||
        space.levelTitle.toLowerCase().includes(normalizedQuery) ||
        space.occupancySummary.toLowerCase().includes(normalizedQuery);
      if (inSpace) return true;
      return space.units.some(
        (u) =>
          u.label.toLowerCase().includes(normalizedQuery) ||
          u.viewpoints.some(
            (vp) =>
              vp.label.toLowerCase().includes(normalizedQuery) ||
              vp.shortLabel.toLowerCase().includes(normalizedQuery)
          )
      );
    });
  }, [levelFilter, normalizedQuery]);

  const totalSpaces = BARCLAY_INTERIOR_SPACES.length;
  const totalViewpoints = useMemo(
    () =>
      BARCLAY_INTERIOR_SPACES.reduce(
        (acc, s) => acc + s.units.reduce((uAcc, u) => uAcc + u.viewpoints.length, 0),
        0
      ),
    []
  );

  const handleSelectViewpoint = (vp: InteriorViewpointDef) => {
    if (vp.spaceId === 'interior') {
      onSelectTwoBedViewpoint(vp.presetKey as InteriorPresetKey);
    } else {
      onSelectLgfViewpoint(
        vp.presetKey as LowerGfPresetKey,
        vp.unitId as LowerGfUnitId
      );
    }
    onClose();
  };

  const isViewpointActive = (vp: InteriorViewpointDef) => {
    if (vp.spaceId !== activeViewMode) return false;
    if (vp.spaceId === 'interior') return vp.presetKey === activeIntPreset;
    return vp.presetKey === activeLgfPreset;
  };

  const renderViewpointButton = (vp: InteriorViewpointDef) => {
    const active = isViewpointActive(vp);
    const isOrbit = vp.cameraMode === 'orbit';
    return (
      <button
        key={vp.id}
        type="button"
        onClick={() => handleSelectViewpoint(vp)}
        className={`group flex min-h-10 items-center justify-between gap-2 border px-2.5 py-2 text-left transition ${
          active
            ? 'border-amber-400 bg-amber-500/18 text-white'
            : 'border-zinc-800 bg-zinc-900/75 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-900 hover:text-white'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          {isOrbit ? (
            <Compass
              className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-amber-300' : 'text-zinc-400 group-hover:text-zinc-200'}`}
            />
          ) : (
            <Footprints
              className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-teal-300' : 'text-zinc-400 group-hover:text-teal-300'}`}
            />
          )}
          <span className="truncate text-xs font-medium">{vp.shortLabel}</span>
        </div>
        <span className="shrink-0 font-mono text-[10px] text-zinc-400 tabular-nums">
          {isOrbit ? 'Orbit' : vp.elevationLabel ? vp.elevationLabel : 'Walk'}
        </span>
      </button>
    );
  };

  const renderSpaceSection = (space: InteriorSpaceDef) => {
    const isCurrentSpace = activeViewMode === space.id;
    const spaceViewpointCount = space.units.reduce((n, u) => n + u.viewpoints.length, 0);

    // Filter units/viewpoints when search query is active
    const matchingUnits = space.units.filter((u) => {
      if (!normalizedQuery) return true;
      const spaceMatches =
        space.name.toLowerCase().includes(normalizedQuery) ||
        space.levelTitle.toLowerCase().includes(normalizedQuery);
      if (spaceMatches) return true;
      return (
        u.label.toLowerCase().includes(normalizedQuery) ||
        u.viewpoints.some(
          (vp) =>
            vp.label.toLowerCase().includes(normalizedQuery) ||
            vp.shortLabel.toLowerCase().includes(normalizedQuery)
        )
      );
    });

    const isMultiUnit = space.units.length > 1;
    const activeUnitTab =
      normalizedQuery
        ? matchingUnits[0]?.id ?? 'all'
        : isMultiUnit
          ? selectedLgfTab
          : space.units[0].id;

    const displayedUnits = normalizedQuery
      ? matchingUnits
      : isMultiUnit
        ? space.units.filter((u) => u.id === activeUnitTab || u.id === 'all')
        : space.units;

    const fullFloorUnit = isMultiUnit ? space.units.find((u) => u.id === 'all') : null;
    const specificUnit = isMultiUnit
      ? space.units.find((u) => u.id === activeUnitTab)
      : space.units[0];

    return (
      <section
        key={space.id}
        className={`border p-3.5 transition ${
          isCurrentSpace
            ? 'border-amber-500/45 bg-zinc-900/65'
            : 'border-zinc-800 bg-zinc-950/80'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {space.id === 'lowergf' ? (
                <Layers className="h-4 w-4 shrink-0 text-amber-400" />
              ) : (
                <DoorOpen className="h-4 w-4 shrink-0 text-amber-400" />
              )}
              <h3 className="text-sm font-semibold text-white">{space.name}</h3>
            </div>
            <p className="mt-1 font-mono text-[11px] text-zinc-400 tabular-nums">
              {space.levelCode} · {space.occupancySummary} · {space.areaSqm.toFixed(1)} m² ·{' '}
              {spaceViewpointCount} viewing points
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onOpenPlan(space.id);
                onClose();
              }}
              className="flex h-8 items-center gap-1.5 border border-zinc-700 bg-zinc-900 px-2.5 text-[11px] font-medium whitespace-nowrap text-zinc-200 transition hover:border-zinc-500 hover:text-white"
            >
              <MapIcon className="h-3.5 w-3.5 text-amber-300" />
              <span>{space.hasCadPlanModal ? '2D Plan & CAD' : 'Floor Plan'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (space.id === 'interior') {
                  onSelectTwoBedViewpoint('interior');
                } else {
                  onSelectLgfViewpoint('lgf_all', 'all');
                }
                onClose();
              }}
              className={`flex h-8 items-center gap-1.5 border px-3 text-[11px] font-semibold whitespace-nowrap transition ${
                isCurrentSpace
                  ? 'border-amber-400 bg-amber-500 text-zinc-950'
                  : 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>{isCurrentSpace ? 'Dollhouse' : 'Open Space'}</span>
            </button>
          </div>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-zinc-400">{space.description}</p>

        {/* Sub-unit tabs for multi-unit floors (e.g. Lower GF Units G.13, G.12, G.11) */}
        {isMultiUnit && !normalizedQuery && (
          <div className="mt-3 flex flex-wrap items-center gap-1 border-b border-zinc-800 pb-2.5">
            {fullFloorUnit && (
              <button
                type="button"
                onClick={() => {
                  onSelectLgfViewpoint('lgf_all', 'all');
                  onClose();
                }}
                className={`border px-2.5 py-1 font-mono text-[11px] whitespace-nowrap transition ${
                  activeViewMode === 'lowergf' && activeLgfPreset === 'lgf_all'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-white'
                }`}
              >
                Full Floor Dollhouse
              </button>
            )}
            {space.units
              .filter((u) => u.id !== 'all')
              .map((u) => {
                const selected = selectedLgfTab === u.id;
                const activeInViewer =
                  activeViewMode === 'lowergf' && activeLgfUnit === u.lgfUnitId;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelectedLgfTab(u.id as LowerGfUnitId)}
                    className={`border px-2.5 py-1 font-mono text-[11px] whitespace-nowrap tabular-nums transition ${
                      selected
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : activeInViewer
                          ? 'border-zinc-600 bg-zinc-800 text-white'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    {u.label} · {u.occupancy} · {u.areaSqm.toFixed(1)}m²
                  </button>
                );
              })}
          </div>
        )}

        {/* Viewing Points Grid */}
        {normalizedQuery ? (
          <div className="mt-3 space-y-3">
            {displayedUnits.map((unit) => {
              const vps = unit.viewpoints.filter(
                (vp) =>
                  !normalizedQuery ||
                  space.name.toLowerCase().includes(normalizedQuery) ||
                  unit.label.toLowerCase().includes(normalizedQuery) ||
                  vp.label.toLowerCase().includes(normalizedQuery) ||
                  vp.shortLabel.toLowerCase().includes(normalizedQuery)
              );
              if (!vps.length) return null;
              return (
                <div key={unit.id}>
                  <div className="mb-1.5 font-mono text-[10px] tracking-wide text-zinc-400 uppercase tabular-nums">
                    {unit.label} · {unit.occupancy} · {unit.areaSqm.toFixed(1)} m²
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {vps.map(renderViewpointButton)}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          specificUnit && (
            <div className="mt-3">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-mono text-[11px] text-zinc-300 tabular-nums">
                  {specificUnit.label} · {specificUnit.occupancy} ·{' '}
                  {specificUnit.areaSqm.toFixed(1)} m²
                </span>
                <span className="text-[11px] text-zinc-500">
                  Select a room to step inside at eye height
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {specificUnit.viewpoints.map(renderViewpointButton)}
              </div>
            </div>
          )
        )}
      </section>
    );
  };

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-40 flex items-start justify-center bg-zinc-950/75 p-2.5 sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[calc(100%-16px)] w-full max-w-4xl flex-col border border-zinc-800 bg-zinc-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold tracking-wide text-white uppercase">
              Internal Spaces &amp; Viewing Points
            </h2>
            <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
              Barclay House · {totalSpaces} modeled floors/spaces · {totalViewpoints} camera &amp; walk
              viewpoints
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter floor, unit, or room…"
                className="h-8 w-44 border border-zinc-800 bg-zinc-900 pr-2.5 pl-8 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none sm:w-56"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close internal spaces directory"
              className="flex h-8 w-8 items-center justify-center border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Building Level Filter Tabs — scales horizontally as floors are added */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-zinc-800 bg-zinc-900/50 px-4 py-2">
          <button
            type="button"
            onClick={() => setLevelFilter('all')}
            className={`shrink-0 border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition ${
              levelFilter === 'all'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
            }`}
          >
            All Floors ({BARCLAY_INTERIOR_SPACES.length})
          </button>
          {BUILDING_LEVELS.map((lvl) => (
            <button
              key={lvl.id}
              type="button"
              onClick={() => setLevelFilter(lvl.id)}
              className={`shrink-0 border px-2.5 py-1 font-mono text-[11px] whitespace-nowrap transition ${
                levelFilter === lvl.id
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
              }`}
            >
              {lvl.code} · {lvl.title}
            </button>
          ))}
        </div>

        {/* Space Directory Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-3.5 sm:p-4">
          {filteredSpaces.length === 0 ? (
            <div className="border border-zinc-800 bg-zinc-900/40 p-6 text-center text-xs text-zinc-400">
              No floors, units, or rooms match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filteredSpaces.map(renderSpaceSection)
          )}
        </div>
      </div>
    </div>
  );
}
