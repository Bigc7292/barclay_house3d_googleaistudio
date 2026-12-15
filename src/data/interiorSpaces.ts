import { INTERIOR_PRESETS, type InteriorPresetKey } from './barclayGeo';
import {
  LOWER_GF_PRESETS,
  LOWER_GF_UNITS,
  type LowerGfPresetKey,
  type LowerGfUnitId,
} from './lowerGfPlan';

export type InteriorSpaceId = 'interior' | 'lowergf';
export type BuildingLevelId = 'ground_typical' | 'lower_gf';
export type ViewpointKind = 'overview' | 'living' | 'bedroom' | 'utility';

export interface InteriorViewpointDef {
  id: string;
  spaceId: InteriorSpaceId;
  unitId: string;
  presetKey: InteriorPresetKey | LowerGfPresetKey;
  label: string;
  shortLabel: string;
  kind: ViewpointKind;
  cameraMode: 'orbit' | 'walk';
  elevationLabel?: string;
}

export interface InteriorUnitDef {
  id: string;
  label: string;
  occupancy: string;
  areaSqm: number;
  summary: string;
  lgfUnitId?: LowerGfUnitId;
  viewpoints: ReadonlyArray<InteriorViewpointDef>;
}

export interface InteriorSpaceDef {
  id: InteriorSpaceId;
  levelId: BuildingLevelId;
  levelCode: string;
  levelTitle: string;
  name: string;
  shortName: string;
  occupancySummary: string;
  areaSqm: number;
  floorHeightNote: string;
  description: string;
  defaultPresetKey: InteriorPresetKey | LowerGfPresetKey;
  hasCadPlanModal?: boolean;
  units: ReadonlyArray<InteriorUnitDef>;
}

export interface BuildingLevelDef {
  id: BuildingLevelId;
  code: string;
  title: string;
  elevationNote: string;
}

export const BUILDING_LEVELS: ReadonlyArray<BuildingLevelDef> = [
  {
    id: 'ground_typical',
    code: 'LVL 00+',
    title: 'Ground & Typical Floors',
    elevationNote: '3.66m floor-to-floor · Apt 02/03',
  },
  {
    id: 'lower_gf',
    code: 'LVL -01',
    title: 'Lower Ground Floor',
    elevationNote: '0.000m lobbies · -0.700m sunken living',
  },
];

const TWO_BED_VIEWPOINT_META: ReadonlyArray<{
  key: InteriorPresetKey;
  kind: ViewpointKind;
  cameraMode: 'orbit' | 'walk';
}> = [
  { key: 'interior', kind: 'overview', cameraMode: 'orbit' },
  { key: 'i_living', kind: 'living', cameraMode: 'walk' },
  { key: 'i_kitchen', kind: 'living', cameraMode: 'walk' },
  { key: 'i_bed1', kind: 'bedroom', cameraMode: 'walk' },
  { key: 'i_bed2', kind: 'bedroom', cameraMode: 'walk' },
  { key: 'i_bath', kind: 'utility', cameraMode: 'walk' },
  { key: 'i_hall', kind: 'utility', cameraMode: 'walk' },
  { key: 'i_store', kind: 'utility', cameraMode: 'walk' },
];

const TWO_BED_VIEWPOINTS: ReadonlyArray<InteriorViewpointDef> = TWO_BED_VIEWPOINT_META.map(
  ({ key, kind, cameraMode }) => ({
    id: `twobed_${key}`,
    spaceId: 'interior',
    unitId: 'apt_02',
    presetKey: key,
    label: INTERIOR_PRESETS[key].label,
    shortLabel: INTERIOR_PRESETS[key].label,
    kind,
    cameraMode,
    elevationLabel: 'Typical Floor',
  })
);

function mapLgfPresetToKind(key: LowerGfPresetKey): ViewpointKind {
  if (
    key === 'lgf_all' ||
    key === 'g13_overview' ||
    key === 'g12_overview' ||
    key === 'g11_overview'
  ) {
    return 'overview';
  }
  if (key.includes('bed')) return 'bedroom';
  if (key.includes('bath')) return 'utility';
  return 'living';
}

function buildLgfViewpointsForUnit(unit: LowerGfUnitId): ReadonlyArray<InteriorViewpointDef> {
  return (Object.keys(LOWER_GF_PRESETS) as LowerGfPresetKey[])
    .filter((k) => LOWER_GF_PRESETS[k].unit === unit)
    .map((key) => {
      const preset = LOWER_GF_PRESETS[key];
      const kind = mapLgfPresetToKind(key);
      return {
        id: `lgf_${key}`,
        spaceId: 'lowergf',
        unitId: unit,
        presetKey: key,
        label: preset.label,
        shortLabel: preset.shortLabel,
        kind,
        cameraMode: kind === 'overview' ? 'orbit' : 'walk',
        elevationLabel: preset.floorLevel ? `${preset.floorLevel}m` : undefined,
      };
    });
}

export const BARCLAY_INTERIOR_SPACES: ReadonlyArray<InteriorSpaceDef> = [
  {
    id: 'interior',
    levelId: 'ground_typical',
    levelCode: 'LVL 00',
    levelTitle: 'Ground & Typical Floor',
    name: 'Two Bed Apartment',
    shortName: 'Two Bed',
    occupancySummary: '2B3P · Apt 02/03',
    areaSqm: 63.0,
    floorHeightNote: '3.663 m floor-to-floor',
    description:
      'Dual-aspect 2-bedroom apartment with open living/dining lounge, fitted kitchen, entrance hall, bathroom, and walk-around hinged doors.',
    defaultPresetKey: 'interior',
    units: [
      {
        id: 'apt_02',
        label: 'Apt 02 / 03',
        occupancy: '2B3P',
        areaSqm: 63.0,
        summary: 'Typical 2-bedroom layout with separate living/kitchen zone and dual bedrooms.',
        viewpoints: TWO_BED_VIEWPOINTS,
      },
    ],
  },
  {
    id: 'lowergf',
    levelId: 'lower_gf',
    levelCode: 'LVL -01',
    levelTitle: 'Lower Ground Floor',
    name: 'Lower Ground Floor',
    shortName: 'Lower GF',
    occupancySummary: '3 Units · G.13, G.12 & G.11',
    areaSqm: 173.5,
    floorHeightNote: '0.000m / -0.700m split-level',
    description:
      'Howard & Seddon scheme 12,982 / 4001A featuring level 0.000m corridor lobbies stepping down 4 risers to -0.700m sunken living spaces and 2.0m acoustic screens.',
    defaultPresetKey: 'lgf_all',
    hasCadPlanModal: true,
    units: [
      {
        id: 'all',
        label: 'Full Floor',
        occupancy: '3 Units',
        areaSqm: 173.5,
        summary: 'Complete Lower Ground Floor overview across Units G.13, G.12, and G.11.',
        lgfUnitId: 'all',
        viewpoints: buildLgfViewpointsForUnit('all'),
      },
      ...LOWER_GF_UNITS.map((u) => ({
        id: u.id,
        label: u.label,
        occupancy: u.occupancy,
        areaSqm: u.areaSqm,
        summary: u.summary,
        lgfUnitId: u.id,
        viewpoints: buildLgfViewpointsForUnit(u.id),
      })),
    ],
  },
];

export function getSpaceById(id: InteriorSpaceId): InteriorSpaceDef {
  return BARCLAY_INTERIOR_SPACES.find((s) => s.id === id) ?? BARCLAY_INTERIOR_SPACES[0];
}

export function getTwoBedViewpoints(): ReadonlyArray<InteriorViewpointDef> {
  return TWO_BED_VIEWPOINTS;
}

export function getLowerGfVisibleViewpoints(
  unit: LowerGfUnitId
): ReadonlyArray<InteriorViewpointDef> {
  const space = getSpaceById('lowergf');
  if (unit === 'all') {
    return space.units.flatMap((u) =>
      u.viewpoints.filter((vp) => vp.kind === 'overview')
    );
  }
  const unitDef = space.units.find((u) => u.lgfUnitId === unit);
  return unitDef ? unitDef.viewpoints : [];
}
