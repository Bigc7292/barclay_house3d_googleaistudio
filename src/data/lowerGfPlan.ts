export type LowerGfUnitId = 'all' | 'g13' | 'g12' | 'g11';

export type LowerGfPresetKey =
  | 'lgf_all'
  | 'g13_overview'
  | 'g13_lounge'
  | 'g13_kitchen'
  | 'g13_bed1'
  | 'g13_bed2'
  | 'g13_bath'
  | 'g12_overview'
  | 'g12_lounge'
  | 'g12_kitchen'
  | 'g12_bed_w'
  | 'g12_bed1'
  | 'g12_bath'
  | 'g11_overview'
  | 'g11_lounge'
  | 'g11_kitchen'
  | 'g11_bed'
  | 'g11_bath';

export type WallTypeId = 'type1' | 'type2' | 'type3' | 'type4';

export interface WallTypeSpec {
  id: WallTypeId;
  code: string;
  thicknessMm: number;
  maxHeightM: number;
  title: string;
  spec: string;
  legendHex: number;
  cssColor: string;
}

export const WALL_TYPE_SPECS: Record<WallTypeId, WallTypeSpec> = {
  type1: {
    id: 'type1',
    code: 'TYPE 1',
    thicknessMm: 132,
    maxHeightM: 4.2,
    title: '132mm Internal Partition',
    spec: '2 layers Gyproc wallboard 15mm each side of Gypsum 70S 50 C studs @ 600mm c/s (actual 4.2m).',
    legendHex: 0x7c908b,
    cssColor: '#7c908b',
  },
  type2: {
    id: 'type2',
    code: 'TYPE 2',
    thicknessMm: 263,
    maxHeightM: 4.2,
    title: '263mm Acoustic Twin Party Wall',
    spec: '19mm Gyproc Plank + 12.5mm Soundbloc both sides, braced twin Gypframe 48S studs + 25mm Isover roll.',
    legendHex: 0xc98a5b,
    cssColor: '#c98a5b',
  },
  type3: {
    id: 'type3',
    code: 'TYPE 3',
    thicknessMm: 137,
    maxHeightM: 2.0,
    title: '137mm 2.0m Acoustic Screen',
    spec: '15mm Gyproc wallboard each side of 89mm timber studs @ 450mm c/s + 9mm ply both sides (height 2.0m).',
    legendHex: 0xd9c264,
    cssColor: '#d9c264',
  },
  type4: {
    id: 'type4',
    code: 'TYPE 4',
    thicknessMm: 122,
    maxHeightM: 4.2,
    title: '122mm + Tanking External Liner',
    spec: 'Waterproof tanking + 2 layers Gyproc 15mm on 90S studs @ 600mm c/s with 100mm Rockwool RWA insulation.',
    legendHex: 0x8f6fa6,
    cssColor: '#8f6fa6',
  },
};

export interface LowerGfUnitMeta {
  id: Exclude<LowerGfUnitId, 'all'>;
  label: string;
  occupancy: string;
  areaSqm: number;
  summary: string;
  centerXZ: readonly [number, number];
}

export const LOWER_GF_UNITS: ReadonlyArray<LowerGfUnitMeta> = [
  {
    id: 'g13',
    label: 'Unit G.13',
    occupancy: '2B3P',
    areaSqm: 61.2,
    summary:
      'West split-level 2-bedroom apartment with level 0.000m entry/bath & sunken -0.700m lounge, kitchen & bedrooms.',
    centerXZ: [-6.0, 0.7],
  },
  {
    id: 'g12',
    label: 'Unit G.12',
    occupancy: '2B3P',
    areaSqm: 61.5,
    summary:
      'Central split-level 2-bedroom apartment with sunken -0.700m open-plan L-kitchen/dining/lounge & dual 2.0m bedroom screens.',
    centerXZ: [1.6, 0.0],
  },
  {
    id: 'g11',
    label: 'Unit G.11',
    occupancy: '1B2P',
    areaSqm: 50.8,
    summary:
      'East angled-facade 1-bedroom apartment with sunken -0.700m dining/lounge, L-kitchen & 2.0m bedroom screen.',
    centerXZ: [7.2, -0.8],
  },
];

export interface LowerGfPreset {
  key: LowerGfPresetKey;
  unit: LowerGfUnitId;
  label: string;
  shortLabel: string;
  p: readonly [number, number, number];
  t: readonly [number, number, number];
  f: number;
  floorLevel?: '0.000' | '-0.700';
  planPinPct?: readonly [number, number];
}

export const LOWER_GF_PRESETS: Record<LowerGfPresetKey, LowerGfPreset> = {
  lgf_all: {
    key: 'lgf_all',
    unit: 'all',
    label: 'Full Floor Dollhouse',
    shortLabel: 'Dollhouse',
    p: [0.0, 17.8, 14.8],
    t: [0.1, -0.35, -0.55],
    f: 44,
  },
  g13_overview: {
    key: 'g13_overview',
    unit: 'g13',
    label: 'G.13 Dollhouse',
    shortLabel: 'G.13 View',
    p: [-6.0, 10.2, 8.6],
    t: [-5.9, -0.3, 0.5],
    f: 45,
  },
  g13_lounge: {
    key: 'g13_lounge',
    unit: 'g13',
    label: 'G.13 Lounge & Dining',
    shortLabel: 'Lounge',
    p: [-6.3, 0.85, 0.6],
    t: [-8.8, 0.2, -0.9],
    f: 70,
    floorLevel: '-0.700',
    planPinPct: [10.0, 55.5],
  },
  g13_kitchen: {
    key: 'g13_kitchen',
    unit: 'g13',
    label: 'G.13 Kitchen',
    shortLabel: 'Kitchen',
    p: [-6.6, 0.85, -0.4],
    t: [-4.5, 0.2, -1.2],
    f: 70,
    floorLevel: '-0.700',
    planPinPct: [18.5, 53.5],
  },
  g13_bed1: {
    key: 'g13_bed1',
    unit: 'g13',
    label: 'G.13 Bedroom 1',
    shortLabel: 'Bedroom 1',
    p: [-7.0, 0.85, 2.35],
    t: [-8.5, 0.15, 3.65],
    f: 72,
    floorLevel: '-0.700',
    planPinPct: [10.8, 76.5],
  },
  g13_bed2: {
    key: 'g13_bed2',
    unit: 'g13',
    label: 'G.13 Bedroom 2',
    shortLabel: 'Bedroom 2',
    p: [-3.4, 0.85, 0.05],
    t: [-2.7, 0.2, -2.0],
    f: 72,
    floorLevel: '-0.700',
    planPinPct: [26.8, 53.0],
  },
  g13_bath: {
    key: 'g13_bath',
    unit: 'g13',
    label: 'G.13 Bathroom',
    shortLabel: 'Bathroom',
    p: [-4.6, 1.55, 3.1],
    t: [-5.75, 0.9, 3.9],
    f: 76,
    floorLevel: '0.000',
    planPinPct: [19.5, 76.0],
  },
  g12_overview: {
    key: 'g12_overview',
    unit: 'g12',
    label: 'G.12 Dollhouse',
    shortLabel: 'G.12 View',
    p: [1.5, 10.6, 8.8],
    t: [1.5, -0.3, -0.35],
    f: 45,
  },
  g12_lounge: {
    key: 'g12_lounge',
    unit: 'g12',
    label: 'G.12 Lounge & Dining',
    shortLabel: 'Lounge',
    p: [2.1, 0.85, 0.55],
    t: [3.2, 0.15, -0.9],
    f: 70,
    floorLevel: '-0.700',
    planPinPct: [45.0, 59.0],
  },
  g12_kitchen: {
    key: 'g12_kitchen',
    unit: 'g12',
    label: 'G.12 Kitchen',
    shortLabel: 'Kitchen',
    p: [2.8, 0.85, 1.9],
    t: [3.7, 0.15, 4.1],
    f: 72,
    floorLevel: '-0.700',
    planPinPct: [46.5, 74.5],
  },
  g12_bed_w: {
    key: 'g12_bed_w',
    unit: 'g12',
    label: 'G.12 Bedroom (West)',
    shortLabel: 'Bedroom W',
    p: [0.05, 0.85, -0.5],
    t: [-0.9, 0.15, -2.5],
    f: 72,
    floorLevel: '-0.700',
    planPinPct: [35.8, 49.0],
  },
  g12_bed1: {
    key: 'g12_bed1',
    unit: 'g12',
    label: 'G.12 Bedroom 1',
    shortLabel: 'Bedroom 1',
    p: [2.05, 0.85, -2.6],
    t: [2.3, 0.15, -4.4],
    f: 72,
    floorLevel: '-0.700',
    planPinPct: [45.5, 42.0],
  },
  g12_bath: {
    key: 'g12_bath',
    unit: 'g12',
    label: 'G.12 Bathroom',
    shortLabel: 'Bathroom',
    p: [0.15, 1.55, 3.2],
    t: [-1.05, 0.9, 3.95],
    f: 76,
    floorLevel: '0.000',
    planPinPct: [33.0, 76.0],
  },
  g11_overview: {
    key: 'g11_overview',
    unit: 'g11',
    label: 'G.11 Dollhouse',
    shortLabel: 'G.11 View',
    p: [7.3, 11.2, 8.8],
    t: [7.1, -0.3, -1.0],
    f: 45,
  },
  g11_lounge: {
    key: 'g11_lounge',
    unit: 'g11',
    label: 'G.11 Lounge & Dining',
    shortLabel: 'Lounge',
    p: [6.5, 0.85, -0.6],
    t: [8.4, 0.15, -2.0],
    f: 72,
    floorLevel: '-0.700',
    planPinPct: [59.0, 47.0],
  },
  g11_kitchen: {
    key: 'g11_kitchen',
    unit: 'g11',
    label: 'G.11 Kitchen',
    shortLabel: 'Kitchen',
    p: [8.1, 0.85, 0.8],
    t: [9.7, 0.15, 1.5],
    f: 72,
    floorLevel: '-0.700',
    planPinPct: [61.5, 67.5],
  },
  g11_bed: {
    key: 'g11_bed',
    unit: 'g11',
    label: 'G.11 Bedroom',
    shortLabel: 'Bedroom',
    p: [4.9, 0.85, -3.1],
    t: [6.8, 0.15, -5.0],
    f: 72,
    floorLevel: '-0.700',
    planPinPct: [57.8, 32.5],
  },
  g11_bath: {
    key: 'g11_bath',
    unit: 'g11',
    label: 'G.11 Bathroom',
    shortLabel: 'Bathroom',
    p: [6.35, 0.85, 1.6],
    t: [5.3, 0.15, 2.3],
    f: 76,
    floorLevel: '-0.700',
    planPinPct: [54.0, 67.5],
  },
};

/** Exact north angled canal facade Z coordinate for any X along [-10.20, +8.50] */
export function northFacadeZ(x: number): number {
  return -2.0 - 0.270053 * (x + 10.2);
}

/** Parallel party-wall X coordinate for G.13/G.12 upper spine (starts [-2.20, northFacadeZ(-2.20)]) */
function p1UpperX(z: number): number {
  return -2.2 + 0.16 * (z - northFacadeZ(-2.2));
}

/** Party-wall X coordinate for G.12/G.11 spine ([3.50, -5.70] -> [5.15, 4.80]) */
function p2X(z: number): number {
  const z0 = northFacadeZ(3.5);
  return 3.5 + ((5.15 - 3.5) / (4.8 - z0)) * (z - z0);
}

/** East upper angled wall X coordinate (NE [8.50, northFacadeZ(8.50)] -> K_E [10.35, -0.20]) */
function eastUpperX(z: number): number {
  const z0 = northFacadeZ(8.5);
  return 8.5 + ((10.35 - 8.5) / (-0.2 - z0)) * (z - z0);
}

export interface RoomPolygonSpec {
  id: string;
  unit: Exclude<LowerGfUnitId, 'all'>;
  name: string;
  level: '0.000' | '-0.700';
  polygonXZ: ReadonlyArray<readonly [number, number]>;
}

/**
 * Closed room polygons tracing Howard & Seddon Drawing 12,982 / 4001 Rev A & 2D Floor Plan.
 * Every wall segment in LOWER_GF_WALLS lies strictly on the shared boundary edges of these polygons.
 */
export const LOWER_GF_ROOMS: ReadonlyArray<RoomPolygonSpec> = [
  // ─── UNIT G.13 ───
  {
    id: 'g13_bed1',
    unit: 'g13',
    name: 'Bedroom 1',
    level: '-0.700',
    polygonXZ: [
      [-10.2, 1.85],
      [-6.25, 1.85],
      [-6.25, 4.8],
      [-10.2, 4.8],
    ],
  },
  {
    id: 'g13_bath',
    unit: 'g13',
    name: 'Bathroom',
    level: '0.000',
    polygonXZ: [
      [-6.25, 2.35],
      [-4.25, 2.35],
      [-4.25, 4.8],
      [-6.25, 4.8],
    ],
  },
  {
    id: 'g13_st',
    unit: 'g13',
    name: 'Storage ST',
    level: '0.000',
    polygonXZ: [
      [-2.75, 1.35],
      [p1UpperX(1.35), 1.35],
      [-1.5, 1.35],
      [-1.5, 4.8],
      [-2.75, 4.8],
    ],
  },
  {
    id: 'g13_entry',
    unit: 'g13',
    name: 'Entry Lobby',
    level: '0.000',
    polygonXZ: [
      [-4.25, 2.5],
      [-2.75, 2.5],
      [-2.75, 4.8],
      [-4.25, 4.8],
    ],
  },
  {
    id: 'g13_living',
    unit: 'g13',
    name: 'Lounge / Dining / Kitchen',
    level: '-0.700',
    polygonXZ: [
      [-10.2, northFacadeZ(-10.2)],
      [-4.75, northFacadeZ(-4.75)],
      [-4.12, 0.55],
      [-4.25, 1.85],
      [-10.2, 1.85],
    ],
  },
  {
    id: 'g13_bed2',
    unit: 'g13',
    name: 'Bedroom 2',
    level: '-0.700',
    polygonXZ: [
      [-4.75, northFacadeZ(-4.75)],
      [-2.2, northFacadeZ(-2.2)],
      [p1UpperX(0.55), 0.55],
      [-4.12, 0.55],
    ],
  },

  // ─── UNIT G.12 ───
  {
    id: 'g12_bath',
    unit: 'g12',
    name: 'Bathroom',
    level: '0.000',
    polygonXZ: [
      [-1.5, 2.25],
      [0.55, 2.25],
      [0.55, 4.8],
      [-1.5, 4.8],
    ],
  },
  {
    id: 'g12_entry',
    unit: 'g12',
    name: 'Entry Lobby',
    level: '0.000',
    polygonXZ: [
      [0.55, 2.65],
      [2.15, 2.65],
      [2.15, 4.8],
      [0.55, 4.8],
    ],
  },
  {
    id: 'g12_st',
    unit: 'g12',
    name: 'Storage ST',
    level: '-0.700',
    polygonXZ: [
      [p1UpperX(1.35), 1.35],
      [0.15, 1.35],
      [0.15, 2.25],
      [-1.5, 2.25],
      [-1.5, 1.35],
    ],
  },
  {
    id: 'g12_bedw',
    unit: 'g12',
    name: 'Bedroom (West)',
    level: '-0.700',
    polygonXZ: [
      [-2.2, northFacadeZ(-2.2)],
      [0.25, northFacadeZ(0.25)],
      [1.05, -1.55],
      [1.05, 0.55],
      [0.15, 1.35],
      [p1UpperX(1.35), 1.35],
    ],
  },
  {
    id: 'g12_bed1',
    unit: 'g12',
    name: 'Bedroom 1',
    level: '-0.700',
    polygonXZ: [
      [0.25, northFacadeZ(0.25)],
      [3.5, northFacadeZ(3.5)],
      [p2X(-2.45), -2.45],
      [1.05, -1.55],
    ],
  },
  {
    id: 'g12_living',
    unit: 'g12',
    name: 'Lounge / Dining / Kitchen',
    level: '-0.700',
    polygonXZ: [
      [1.05, -1.55],
      [p2X(-2.45), -2.45],
      [5.15, 4.8],
      [2.15, 4.8],
      [2.15, 1.65],
      [1.05, 0.55],
    ],
  },

  // ─── UNIT G.11 ───
  {
    id: 'g11_st',
    unit: 'g11',
    name: 'Storage ST',
    level: '0.000',
    polygonXZ: [
      [p2X(3.6), 3.6],
      [7.15, 3.6],
      [7.15, 4.8],
      [5.15, 4.8],
    ],
  },
  {
    id: 'g11_entry',
    unit: 'g11',
    name: 'Entry Lobby',
    level: '0.000',
    polygonXZ: [
      [7.15, 2.9],
      [10.35, 2.9],
      [10.35, 4.8],
      [7.15, 4.8],
    ],
  },
  {
    id: 'g11_bath',
    unit: 'g11',
    name: 'Bathroom',
    level: '-0.700',
    polygonXZ: [
      [p2X(0.75), 0.75],
      [6.95, 0.75],
      [6.95, 3.6],
      [p2X(3.6), 3.6],
    ],
  },
  {
    id: 'g11_living',
    unit: 'g11',
    name: 'Lounge / Dining / Kitchen',
    level: '-0.700',
    polygonXZ: [
      [p2X(-2.85), -2.85],
      [eastUpperX(-3.75), -3.75],
      [10.35, -0.2],
      [10.35, 2.9],
      [6.95, 2.9],
      [6.95, 0.75],
      [p2X(0.75), 0.75],
    ],
  },
  {
    id: 'g11_bed',
    unit: 'g11',
    name: 'Bedroom',
    level: '-0.700',
    polygonXZ: [
      [3.5, northFacadeZ(3.5)],
      [8.5, northFacadeZ(8.5)],
      [eastUpperX(-3.75), -3.75],
      [p2X(-2.85), -2.85],
    ],
  },
];

export interface WallOpening {
  t0: number;
  t1: number;
  bottomY: number;
  topY: number;
  kind: 'door' | 'window';
}

export interface LowerGfWallSegment {
  id: string;
  start: readonly [number, number];
  end: readonly [number, number];
  wallType: WallTypeId;
  thicknessM?: number;
  baseY: number;
  topY: number;
  openings?: ReadonlyArray<WallOpening>;
}

const WALL_TOP_Y = 2.45; // 3.15m clear height above -0.700 slab; 2.45m above 0.000 slab

/**
 * All architectural walls snapped strictly to the shared boundary edges of LOWER_GF_ROOMS.
 */
export const LOWER_GF_WALLS: ReadonlyArray<LowerGfWallSegment> = [
  // ─── EXTERNAL ENVELOPE (Type 4: Tanked Liner + Masonry) ───
  {
    id: 'ext_south_corridor',
    start: [-10.2, 4.8],
    end: [10.35, 4.8],
    wallType: 'type4',
    thicknessM: 0.28,
    baseY: -0.75,
    topY: WALL_TOP_Y,
    openings: [
      { t0: 0.304, t1: 0.348, bottomY: 0.0, topY: 2.1, kind: 'door' }, // G.13 Entry
      { t0: 0.537, t1: 0.582, bottomY: 0.0, topY: 2.1, kind: 'door' }, // G.12 Entry
      { t0: 0.898, t1: 0.942, bottomY: 0.0, topY: 2.1, kind: 'door' }, // G.11 Entry
    ],
  },
  {
    id: 'ext_west_wall',
    start: [-10.2, 4.8],
    end: [-10.2, -2.0],
    wallType: 'type4',
    thicknessM: 0.28,
    baseY: -0.75,
    topY: WALL_TOP_Y,
    openings: [
      { t0: 0.14, t1: 0.34, bottomY: 0.35, topY: 2.25, kind: 'window' },
      { t0: 0.54, t1: 0.84, bottomY: 0.2, topY: 2.3, kind: 'window' },
    ],
  },
  {
    id: 'ext_north_canal',
    start: [-10.2, northFacadeZ(-10.2)],
    end: [8.5, northFacadeZ(8.5)],
    wallType: 'type4',
    thicknessM: 0.3,
    baseY: -0.75,
    topY: WALL_TOP_Y,
    openings: [
      { t0: 0.04, t1: 0.17, bottomY: 0.1, topY: 2.3, kind: 'window' },
      { t0: 0.2, t1: 0.26, bottomY: 0.1, topY: 2.3, kind: 'window' },
      { t0: 0.32, t1: 0.4, bottomY: 0.2, topY: 2.3, kind: 'window' },
      { t0: 0.45, t1: 0.54, bottomY: 0.2, topY: 2.3, kind: 'window' },
      { t0: 0.6, t1: 0.71, bottomY: 0.2, topY: 2.3, kind: 'window' },
      { t0: 0.77, t1: 0.93, bottomY: 0.2, topY: 2.3, kind: 'window' },
    ],
  },
  {
    id: 'ext_east_angled',
    start: [8.5, northFacadeZ(8.5)],
    end: [10.35, -0.2],
    wallType: 'type4',
    thicknessM: 0.28,
    baseY: -0.75,
    topY: WALL_TOP_Y,
  },
  {
    id: 'ext_east_south',
    start: [10.35, -0.2],
    end: [10.35, 4.8],
    wallType: 'type4',
    thicknessM: 0.28,
    baseY: -0.75,
    topY: WALL_TOP_Y,
  },

  // ─── ACOUSTIC TWIN PARTY WALLS (Type 2: 263mm) ───
  {
    id: 'party_g13_g12_upper',
    start: [-2.2, northFacadeZ(-2.2)],
    end: [p1UpperX(1.35), 1.35],
    wallType: 'type2',
    baseY: -0.75,
    topY: WALL_TOP_Y,
  },
  {
    id: 'party_g13_g12_step',
    start: [p1UpperX(1.35), 1.35],
    end: [-1.5, 1.35],
    wallType: 'type2',
    baseY: -0.75,
    topY: WALL_TOP_Y,
  },
  {
    id: 'party_g13_g12_lower',
    start: [-1.5, 1.35],
    end: [-1.5, 4.8],
    wallType: 'type2',
    baseY: -0.75,
    topY: WALL_TOP_Y,
  },
  {
    id: 'party_g12_g11',
    start: [3.5, northFacadeZ(3.5)],
    end: [5.15, 4.8],
    wallType: 'type2',
    baseY: -0.75,
    topY: WALL_TOP_Y,
  },

  // ─── UNIT G.13 INTERNAL PARTITIONS (Type 1: 132mm) ───
  {
    id: 'g13_bed1_north',
    start: [-10.2, 1.85],
    end: [-6.25, 1.85],
    wallType: 'type1',
    baseY: -0.7,
    topY: WALL_TOP_Y,
    openings: [{ t0: 0.745, t1: 0.968, bottomY: -0.7, topY: 1.45, kind: 'door' }],
  },
  {
    id: 'g13_bed1_east',
    start: [-6.25, 1.85],
    end: [-6.25, 4.8],
    wallType: 'type1',
    baseY: -0.7,
    topY: WALL_TOP_Y,
  },
  {
    id: 'g13_bath_north',
    start: [-6.25, 2.35],
    end: [-4.25, 2.35],
    wallType: 'type1',
    baseY: -0.7,
    topY: WALL_TOP_Y,
  },
  {
    id: 'g13_bath_east',
    start: [-4.25, 2.35],
    end: [-4.25, 4.8],
    wallType: 'type1',
    baseY: 0.0,
    topY: WALL_TOP_Y,
    openings: [{ t0: 0.14, t1: 0.48, bottomY: 0.0, topY: 2.1, kind: 'door' }],
  },
  {
    id: 'g13_st_west',
    start: [-2.75, 1.35],
    end: [-2.75, 4.8],
    wallType: 'type1',
    baseY: 0.0,
    topY: WALL_TOP_Y,
    openings: [
      { t0: 0.36, t1: 0.54, bottomY: 0.0, topY: 2.1, kind: 'door' },
      { t0: 0.62, t1: 0.82, bottomY: 0.0, topY: 2.1, kind: 'door' },
    ],
  },
  {
    id: 'g13_st_mid',
    start: [-2.75, 3.35],
    end: [-1.5, 3.35],
    wallType: 'type1',
    baseY: 0.0,
    topY: WALL_TOP_Y,
  },
  {
    id: 'g13_bed2_west',
    start: [-4.75, northFacadeZ(-4.75)],
    end: [-4.12, 0.55],
    wallType: 'type1',
    baseY: -0.7,
    topY: WALL_TOP_Y,
  },
  {
    id: 'g13_bed2_south',
    start: [-4.12, 0.55],
    end: [p1UpperX(0.55), 0.55],
    wallType: 'type1',
    baseY: -0.7,
    topY: WALL_TOP_Y,
    openings: [{ t0: 0.05, t1: 0.4, bottomY: -0.7, topY: 1.45, kind: 'door' }],
  },

  // ─── UNIT G.12 INTERNAL PARTITIONS (Type 1) & 2.0M SCREENS (Type 3) ───
  {
    id: 'g12_bath_north',
    start: [-1.5, 2.25],
    end: [0.55, 2.25],
    wallType: 'type1',
    baseY: -0.7,
    topY: WALL_TOP_Y,
  },
  {
    id: 'g12_bath_east',
    start: [0.55, 2.25],
    end: [0.55, 4.8],
    wallType: 'type1',
    baseY: 0.0,
    topY: WALL_TOP_Y,
    openings: [{ t0: 0.14, t1: 0.48, bottomY: 0.0, topY: 2.1, kind: 'door' }],
  },
  {
    id: 'g12_st_north',
    start: [p1UpperX(1.35), 1.35],
    end: [0.15, 1.35],
    wallType: 'type1',
    baseY: -0.7,
    topY: WALL_TOP_Y,
  },
  {
    id: 'g12_st_east',
    start: [0.15, 1.35],
    end: [0.15, 2.25],
    wallType: 'type1',
    baseY: -0.7,
    topY: WALL_TOP_Y,
    openings: [{ t0: 0.16, t1: 0.84, bottomY: -0.7, topY: 1.45, kind: 'door' }],
  },
  {
    id: 'g12_entry_east_stair',
    start: [2.15, 1.65],
    end: [2.15, 4.8],
    wallType: 'type1',
    baseY: -0.7,
    topY: WALL_TOP_Y,
  },
  {
    id: 'g12_bedw_east',
    start: [0.25, northFacadeZ(0.25)],
    end: [1.05, -1.55],
    wallType: 'type1',
    baseY: -0.7,
    topY: WALL_TOP_Y,
  },
  // G.12 Lounge west TV spine (Type 3 2.0m screen between Lounge & Hallway)
  {
    id: 'g12_lounge_tv_screen',
    start: [1.05, -1.55],
    end: [1.05, 0.55],
    wallType: 'type3',
    baseY: -0.7,
    topY: 1.3,
  },
  // G.12 Bedroom (West) 2.0m screen along south-east edge (doorway gap toward ST wall)
  {
    id: 'g12_bedw_screen',
    start: [-0.15, 0.18],
    end: [1.05, -0.28],
    wallType: 'type3',
    baseY: -0.7,
    topY: 1.3,
  },
  // G.12 Bedroom 1 (East) 2.0m screen along south edge (doorway gap on West side)
  {
    id: 'g12_bed1_screen',
    start: [1.95, -1.88],
    end: [p2X(-2.45), -2.45],
    wallType: 'type3',
    baseY: -0.7,
    topY: 1.3,
  },

  // ─── UNIT G.11 INTERNAL PARTITIONS (Type 1) & 2.0M SCREEN (Type 3) ───
  {
    id: 'g11_st_north',
    start: [p2X(3.6), 3.6],
    end: [7.15, 3.6],
    wallType: 'type1',
    baseY: 0.0,
    topY: WALL_TOP_Y,
  },
  {
    id: 'g11_st_east',
    start: [7.15, 3.6],
    end: [7.15, 4.8],
    wallType: 'type1',
    baseY: 0.0,
    topY: WALL_TOP_Y,
    openings: [{ t0: 0.16, t1: 0.82, bottomY: 0.0, topY: 2.1, kind: 'door' }],
  },
  {
    id: 'g11_bath_north',
    start: [p2X(0.75), 0.75],
    end: [6.95, 0.75],
    wallType: 'type1',
    baseY: -0.7,
    topY: WALL_TOP_Y,
  },
  {
    id: 'g11_bath_east',
    start: [6.95, 0.75],
    end: [6.95, 3.6],
    wallType: 'type1',
    baseY: -0.7,
    topY: WALL_TOP_Y,
    openings: [{ t0: 0.11, t1: 0.42, bottomY: -0.7, topY: 1.45, kind: 'door' }],
  },
  {
    id: 'g11_stair_east',
    start: [8.55, 1.9],
    end: [8.55, 2.9],
    wallType: 'type1',
    baseY: -0.7,
    topY: WALL_TOP_Y,
  },
  {
    id: 'g11_kitchen_south_parapet',
    start: [8.55, 2.9],
    end: [10.35, 2.9],
    wallType: 'type1',
    baseY: -0.7,
    topY: 0.75,
  },
  // G.11 East Bedroom 2.0m Acoustic Screen along south-east edge (wide entrance on West)
  {
    id: 'g11_bed_screen',
    start: [5.85, -3.05],
    end: [eastUpperX(-3.75), -3.75],
    wallType: 'type3',
    baseY: -0.7,
    topY: 1.3,
  },
];

export interface StairFlightSpec {
  id: string;
  x0: number;
  x1: number;
  zStartZero: number;
  zEndMinus: number;
  steps: number;
}

export const LOWER_GF_STAIRS: ReadonlyArray<StairFlightSpec> = [
  { id: 'stair_g13', x0: -4.16, x1: -2.92, zStartZero: 2.5, zEndMinus: 1.5, steps: 4 },
  { id: 'stair_g12', x0: 0.62, x1: 2.08, zStartZero: 2.65, zEndMinus: 1.65, steps: 4 },
  { id: 'stair_g11', x0: 7.05, x1: 8.45, zStartZero: 2.9, zEndMinus: 1.9, steps: 4 },
];

function pointInPolygonXZ(px: number, pz: number, poly: ReadonlyArray<readonly [number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    const intersect = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function lowerGfFloorYAt(x: number, z: number): number {
  for (const st of LOWER_GF_STAIRS) {
    if (x >= st.x0 - 0.02 && x <= st.x1 + 0.02) {
      const zMin = Math.min(st.zStartZero, st.zEndMinus);
      const zMax = Math.max(st.zStartZero, st.zEndMinus);
      if (z >= zMin && z <= zMax) {
        const t = (z - st.zStartZero) / (st.zEndMinus - st.zStartZero);
        return Math.max(-0.7, Math.min(0, -0.7 * t));
      }
    }
  }

  for (const room of LOWER_GF_ROOMS) {
    if (room.level === '0.000' && pointInPolygonXZ(x, z, room.polygonXZ)) {
      return 0.0;
    }
  }

  return -0.7;
}

export interface LowerGfDoorDef {
  id: string;
  label: string;
  hinge: readonly [number, number, number];
  width: number;
  height: number;
  closedRotY: number;
  openRotY: number;
  initialOpen: boolean;
}

export const LOWER_GF_DOORS: ReadonlyArray<LowerGfDoorDef> = [
  {
    id: 'g13_entrance',
    label: 'G.13 Entrance',
    hinge: [-3.95, 0.0, 4.8],
    width: 0.9,
    height: 2.08,
    closedRotY: 0,
    openRotY: 1.45,
    initialOpen: true,
  },
  {
    id: 'g13_bath',
    label: 'G.13 Bathroom',
    hinge: [-4.25, 0.0, 2.7],
    width: 0.83,
    height: 2.08,
    closedRotY: -Math.PI / 2,
    openRotY: -Math.PI + 0.15,
    initialOpen: true,
  },
  {
    id: 'g13_bed1',
    label: 'G.13 Bedroom 1',
    hinge: [-7.25, -0.7, 1.85],
    width: 0.86,
    height: 2.1,
    closedRotY: 0,
    openRotY: -1.48,
    initialOpen: true,
  },
  {
    id: 'g13_bed2',
    label: 'G.13 Bedroom 2',
    hinge: [-3.9, -0.7, 0.55],
    width: 0.86,
    height: 2.1,
    closedRotY: 0,
    openRotY: 1.48,
    initialOpen: true,
  },
  {
    id: 'g12_entrance',
    label: 'G.12 Entrance',
    hinge: [0.85, 0.0, 4.8],
    width: 0.9,
    height: 2.08,
    closedRotY: 0,
    openRotY: 1.45,
    initialOpen: true,
  },
  {
    id: 'g12_inner',
    label: 'G.12 Inner Door',
    hinge: [2.15, -0.7, 4.1],
    width: 0.86,
    height: 2.1,
    closedRotY: -Math.PI / 2,
    openRotY: -Math.PI + 0.15,
    initialOpen: true,
  },
  {
    id: 'g12_bath',
    label: 'G.12 Bathroom',
    hinge: [0.55, 0.0, 2.68],
    width: 0.83,
    height: 2.08,
    closedRotY: -Math.PI / 2,
    openRotY: -Math.PI + 0.15,
    initialOpen: true,
  },
  {
    id: 'g11_entrance',
    label: 'G.11 Entrance',
    hinge: [8.26, 0.0, 4.8],
    width: 0.9,
    height: 2.08,
    closedRotY: 0,
    openRotY: 1.45,
    initialOpen: true,
  },
  {
    id: 'g11_bath',
    label: 'G.11 Bathroom',
    hinge: [6.95, -0.7, 1.08],
    width: 0.85,
    height: 2.1,
    closedRotY: -Math.PI / 2,
    openRotY: -Math.PI + 0.15,
    initialOpen: true,
  },
];

export type FurnitureKind =
  | 'sofa'
  | 'armchair'
  | 'coffee_table'
  | 'rug'
  | 'tv_console'
  | 'dining_set'
  | 'kitchen_counter'
  | 'double_bed'
  | 'nightstand'
  | 'wardrobe'
  | 'bathtub'
  | 'vanity'
  | 'wc'
  | 'plant';

export interface LowerGfKitchenOpenSlot {
  /** Offset along counter local X axis (meters from counter center) */
  lx: number;
  /** Clear slot width in meters */
  width: number;
  /** 'full' = freestanding range cooker slot (cuts carcass + worktop + upstand); 'undercounter' = continuous worktop above washer/dishwasher */
  mode: 'full' | 'undercounter';
}

export interface LowerGfFurnitureDef {
  id: string;
  roomId: string;
  kind: FurnitureKind;
  position: readonly [number, number, number];
  rotY: number;
  scale?: readonly [number, number, number];
  /** Unstretched metric length for modular fixtures like kitchen counters */
  lengthM?: number;
  /** Kitchen counter variant so L-shaped returns render either sink or hob cleanly */
  variant?: 'full' | 'sink_only' | 'hob_only';
  /** Explicit sink local X offset when kitchen counter has dedicated appliance bays */
  sinkLocalX?: number;
  /** Dedicated open slots inside kitchen_counter runs for range cookers & under-counter appliances */
  openSlots?: ReadonlyArray<LowerGfKitchenOpenSlot>;
  collidable?: boolean;
}

function anchorToWall(opts: {
  id: string;
  roomId: string;
  kind: FurnitureKind;
  wallStart: readonly [number, number];
  wallEnd: readonly [number, number];
  wallThicknessM: number;
  side: 1 | -1;
  alongM: number;
  halfDepthM: number;
  clearanceM?: number;
  floorY: number;
  scale?: readonly [number, number, number];
  lengthM?: number;
  variant?: 'full' | 'sink_only' | 'hob_only';
  sinkLocalX?: number;
  openSlots?: ReadonlyArray<LowerGfKitchenOpenSlot>;
  collidable?: boolean;
  extraRotY?: number;
}): LowerGfFurnitureDef {
  const dx = opts.wallEnd[0] - opts.wallStart[0];
  const dz = opts.wallEnd[1] - opts.wallStart[1];
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  const nx = opts.side * uz;
  const nz = opts.side * -ux;
  const distFromCenterline = opts.wallThicknessM / 2 + (opts.clearanceM ?? 0.015) + opts.halfDepthM;

  const px = opts.wallStart[0] + ux * opts.alongM + nx * distFromCenterline;
  const pz = opts.wallStart[1] + uz * opts.alongM + nz * distFromCenterline;
  const rotY = Math.atan2(nx, nz) + (opts.extraRotY ?? 0);

  return {
    id: opts.id,
    roomId: opts.roomId,
    kind: opts.kind,
    position: [Number(px.toFixed(3)), opts.floorY, Number(pz.toFixed(3))],
    rotY: Number(rotY.toFixed(4)),
    scale: opts.scale,
    lengthM: opts.lengthM,
    variant: opts.variant,
    sinkLocalX: opts.sinkLocalX,
    openSlots: opts.openSlots,
    collidable: opts.collidable,
  };
}

const W_SOUTH: readonly [readonly [number, number], readonly [number, number], number] = [
  [-10.2, 4.8],
  [10.35, 4.8],
  0.28,
];
const W_NORTH: readonly [readonly [number, number], readonly [number, number], number] = [
  [-10.2, northFacadeZ(-10.2)],
  [8.5, northFacadeZ(8.5)],
  0.3,
];
const W_EAST_ANGLED: readonly [readonly [number, number], readonly [number, number], number] = [
  [8.5, northFacadeZ(8.5)],
  [10.35, -0.2],
  0.28,
];
const W_EAST_SOUTH: readonly [readonly [number, number], readonly [number, number], number] = [
  [10.35, -0.2],
  [10.35, 4.8],
  0.28,
];
const W_P1: readonly [readonly [number, number], readonly [number, number], number] = [
  [-2.2, northFacadeZ(-2.2)],
  [p1UpperX(1.35), 1.35],
  0.263,
];
const W_P2: readonly [readonly [number, number], readonly [number, number], number] = [
  [3.5, northFacadeZ(3.5)],
  [5.15, 4.8],
  0.263,
];

const NORTH_SLOPE_ROT = Math.atan2(-0.270053, 1);

export const LOWER_GF_FURNITURE: ReadonlyArray<LowerGfFurnitureDef> = [
  // ─── UNIT G.13 ───
  anchorToWall({
    id: 'g13_sofa',
    roomId: 'g13_living',
    kind: 'sofa',
    wallStart: W_NORTH[0],
    wallEnd: W_NORTH[1],
    wallThicknessM: W_NORTH[2],
    side: -1,
    alongM: 1.5,
    halfDepthM: 0.4,
    clearanceM: 0.04,
    floorY: -0.7,
    collidable: true,
  }),
  {
    id: 'g13_rug',
    roomId: 'g13_living',
    kind: 'rug',
    position: [-8.65, -0.7, -0.55],
    rotY: -NORTH_SLOPE_ROT,
    scale: [1.85, 1, 1.45],
  },
  {
    id: 'g13_ctable',
    roomId: 'g13_living',
    kind: 'coffee_table',
    position: [-8.65, -0.7, -0.55],
    rotY: -NORTH_SLOPE_ROT,
  },
  {
    id: 'g13_chair',
    roomId: 'g13_living',
    kind: 'armchair',
    position: [-7.62, -0.7, 0.42],
    rotY: -2.35,
    collidable: true,
  },
  anchorToWall({
    id: 'g13_tv',
    roomId: 'g13_living',
    kind: 'tv_console',
    wallStart: [-10.2, 1.85],
    wallEnd: [-6.25, 1.85],
    wallThicknessM: 0.132,
    side: 1,
    alongM: 1.75,
    halfDepthM: 0.22,
    clearanceM: 0.015,
    floorY: -0.7,
    collidable: true,
  }),
  {
    id: 'g13_plant',
    roomId: 'g13_living',
    kind: 'plant',
    position: [-9.65, -0.7, 1.32],
    rotY: 0,
  },
  {
    id: 'g13_dining',
    roomId: 'g13_living',
    kind: 'dining_set',
    position: [-6.35, -0.7, -0.45],
    rotY: 0,
    collidable: true,
  },
  anchorToWall({
    id: 'g13_kitchen',
    roomId: 'g13_living',
    kind: 'kitchen_counter',
    wallStart: [-4.75, northFacadeZ(-4.75)],
    wallEnd: [-4.12, 0.55],
    wallThicknessM: 0.132,
    side: -1,
    alongM: 2.02,
    halfDepthM: 0.325,
    clearanceM: 0.015,
    floorY: -0.7,
    lengthM: 2.6,
    variant: 'sink_only',
    sinkLocalX: -0.92,
    openSlots: [
      { lx: -0.28, width: 0.6, mode: 'undercounter' },
      { lx: 0.34, width: 0.6, mode: 'undercounter' },
      { lx: 0.96, width: 0.6, mode: 'full' },
    ],
    collidable: true,
  }),

  // G.13 Bedroom 1 (LEVEL -0.700; flush wall-anchored bed, nightstands & wardrobe)
  anchorToWall({
    id: 'g13_bed1',
    roomId: 'g13_bed1',
    kind: 'double_bed',
    wallStart: W_SOUTH[0],
    wallEnd: W_SOUTH[1],
    wallThicknessM: W_SOUTH[2],
    side: 1,
    alongM: 1.62,
    halfDepthM: 0.96,
    clearanceM: 0.015,
    floorY: -0.7,
    collidable: true,
  }),
  anchorToWall({
    id: 'g13_bed1_ns_w',
    roomId: 'g13_bed1',
    kind: 'nightstand',
    wallStart: W_SOUTH[0],
    wallEnd: W_SOUTH[1],
    wallThicknessM: W_SOUTH[2],
    side: 1,
    alongM: 0.56,
    halfDepthM: 0.18,
    clearanceM: 0.015,
    floorY: -0.7,
  }),
  anchorToWall({
    id: 'g13_bed1_ns_e',
    roomId: 'g13_bed1',
    kind: 'nightstand',
    wallStart: W_SOUTH[0],
    wallEnd: W_SOUTH[1],
    wallThicknessM: W_SOUTH[2],
    side: 1,
    alongM: 2.68,
    halfDepthM: 0.18,
    clearanceM: 0.015,
    floorY: -0.7,
  }),
  anchorToWall({
    id: 'g13_wardrobe1',
    roomId: 'g13_bed1',
    kind: 'wardrobe',
    wallStart: [-6.25, 1.85],
    wallEnd: [-6.25, 4.8],
    wallThicknessM: 0.132,
    side: -1,
    alongM: 2.02,
    halfDepthM: 0.3,
    clearanceM: 0.015,
    floorY: -0.7,
    collidable: true,
  }),

  // G.13 Bedroom 2 (LEVEL -0.700; bed flush to P1 north-east, wardrobe flush to south wall east of door)
  anchorToWall({
    id: 'g13_bed2',
    roomId: 'g13_bed2',
    kind: 'double_bed',
    wallStart: W_P1[0],
    wallEnd: W_P1[1],
    wallThicknessM: W_P1[2],
    side: -1,
    alongM: 1.25,
    halfDepthM: 0.96,
    clearanceM: 0.015,
    floorY: -0.7,
    collidable: true,
  }),
  anchorToWall({
    id: 'g13_bed2_ns',
    roomId: 'g13_bed2',
    kind: 'nightstand',
    wallStart: W_P1[0],
    wallEnd: W_P1[1],
    wallThicknessM: W_P1[2],
    side: -1,
    alongM: 2.24,
    halfDepthM: 0.18,
    clearanceM: 0.015,
    floorY: -0.7,
  }),
  anchorToWall({
    id: 'g13_wardrobe2',
    roomId: 'g13_bed2',
    kind: 'wardrobe',
    wallStart: [-4.12, 0.55],
    wallEnd: [p1UpperX(0.55), 0.55],
    wallThicknessM: 0.132,
    side: 1,
    alongM: 1.92,
    halfDepthM: 0.3,
    clearanceM: 0.015,
    floorY: -0.7,
    scale: [0.84, 1, 1],
    collidable: true,
  }),

  // G.13 Bathroom (LEVEL 0.000)
  anchorToWall({
    id: 'g13_bath_tub',
    roomId: 'g13_bath',
    kind: 'bathtub',
    wallStart: W_SOUTH[0],
    wallEnd: W_SOUTH[1],
    wallThicknessM: W_SOUTH[2],
    side: 1,
    alongM: 4.96,
    halfDepthM: 0.32,
    clearanceM: 0.015,
    floorY: 0.0,
    lengthM: 1.42,
    collidable: true,
  }),
  anchorToWall({
    id: 'g13_bath_vanity',
    roomId: 'g13_bath',
    kind: 'vanity',
    wallStart: [-6.25, 2.35],
    wallEnd: [-6.25, 4.8],
    wallThicknessM: 0.132,
    side: 1,
    alongM: 1.0,
    halfDepthM: 0.23,
    clearanceM: 0.015,
    floorY: 0.0,
  }),
  anchorToWall({
    id: 'g13_bath_wc',
    roomId: 'g13_bath',
    kind: 'wc',
    wallStart: [-6.25, 2.35],
    wallEnd: [-6.25, 4.8],
    wallThicknessM: 0.132,
    side: 1,
    alongM: 0.42,
    halfDepthM: 0.31,
    clearanceM: 0.015,
    floorY: 0.0,
  }),

  // ─── UNIT G.12 ───
  // G.12 Lounge / Dining / L-Kitchen (LEVEL -0.700)
  anchorToWall({
    id: 'g12_tv',
    roomId: 'g12_living',
    kind: 'tv_console',
    wallStart: [1.05, -1.55],
    wallEnd: [1.05, 0.55],
    wallThicknessM: 0.137,
    side: 1,
    alongM: 1.05,
    halfDepthM: 0.22,
    clearanceM: 0.015,
    floorY: -0.7,
    collidable: true,
  }),
  {
    id: 'g12_rug',
    roomId: 'g12_living',
    kind: 'rug',
    position: [2.42, -0.7, -0.55],
    rotY: 0,
    scale: [1.55, 1, 1.8],
  },
  {
    id: 'g12_ctable',
    roomId: 'g12_living',
    kind: 'coffee_table',
    position: [2.42, -0.7, -0.55],
    rotY: 0,
  },
  anchorToWall({
    id: 'g12_sofa',
    roomId: 'g12_living',
    kind: 'sofa',
    wallStart: W_P2[0],
    wallEnd: W_P2[1],
    wallThicknessM: W_P2[2],
    side: -1,
    alongM: 5.15,
    halfDepthM: 0.4,
    clearanceM: 0.04,
    floorY: -0.7,
    collidable: true,
  }),
  {
    id: 'g12_dining',
    roomId: 'g12_living',
    kind: 'dining_set',
    position: [3.2, -0.7, 1.48],
    rotY: 0,
    collidable: true,
  },
  anchorToWall({
    id: 'g12_kitchen_south',
    roomId: 'g12_living',
    kind: 'kitchen_counter',
    wallStart: W_SOUTH[0],
    wallEnd: W_SOUTH[1],
    wallThicknessM: W_SOUTH[2],
    side: 1,
    alongM: 13.48,
    halfDepthM: 0.325,
    clearanceM: 0.015,
    floorY: -0.7,
    lengthM: 1.8,
    variant: 'sink_only',
    sinkLocalX: -0.58,
    openSlots: [
      { lx: 0.02, width: 0.6, mode: 'undercounter' },
      { lx: 0.6, width: 0.6, mode: 'undercounter' },
    ],
    collidable: true,
  }),
  anchorToWall({
    id: 'g12_kitchen_east',
    roomId: 'g12_living',
    kind: 'kitchen_counter',
    wallStart: W_P2[0],
    wallEnd: W_P2[1],
    wallThicknessM: W_P2[2],
    side: -1,
    alongM: 8.75,
    halfDepthM: 0.325,
    clearanceM: 0.015,
    floorY: -0.7,
    lengthM: 1.2,
    variant: 'hob_only',
    openSlots: [{ lx: 0, width: 0.6, mode: 'full' }],
    collidable: true,
  }),

  // G.12 Bedroom West (LEVEL -0.700; flush wall-anchored bed, nightstand & wardrobe)
  anchorToWall({
    id: 'g12_bedw',
    roomId: 'g12_bedw',
    kind: 'double_bed',
    wallStart: [0.25, northFacadeZ(0.25)],
    wallEnd: [1.05, -1.55],
    wallThicknessM: 0.132,
    side: -1,
    alongM: 2.38,
    halfDepthM: 0.96,
    clearanceM: 0.015,
    floorY: -0.7,
    collidable: true,
  }),
  anchorToWall({
    id: 'g12_bedw_ns',
    roomId: 'g12_bedw',
    kind: 'nightstand',
    wallStart: [0.25, northFacadeZ(0.25)],
    wallEnd: [1.05, -1.55],
    wallThicknessM: 0.132,
    side: -1,
    alongM: 1.24,
    halfDepthM: 0.18,
    clearanceM: 0.015,
    floorY: -0.7,
  }),
  {
    id: 'g12_chairw',
    roomId: 'g12_bedw',
    kind: 'armchair',
    position: [-1.26, -0.7, -3.58],
    rotY: 0.65,
    collidable: true,
  },
  anchorToWall({
    id: 'g12_wardrobew',
    roomId: 'g12_bedw',
    kind: 'wardrobe',
    wallStart: [p1UpperX(1.35), 1.35],
    wallEnd: [0.15, 1.35],
    wallThicknessM: 0.132,
    side: 1,
    alongM: 0.78,
    halfDepthM: 0.3,
    clearanceM: 0.015,
    floorY: -0.7,
    scale: [0.7, 1, 1],
    collidable: true,
  }),

  // G.12 Bedroom 1 East (LEVEL -0.700; bed flush to north wall, wardrobe flush to west partition)
  anchorToWall({
    id: 'g12_bed1',
    roomId: 'g12_bed1',
    kind: 'double_bed',
    wallStart: W_NORTH[0],
    wallEnd: W_NORTH[1],
    wallThicknessM: W_NORTH[2],
    side: -1,
    alongM: 12.48,
    halfDepthM: 0.96,
    clearanceM: 0.015,
    floorY: -0.7,
    collidable: true,
  }),
  anchorToWall({
    id: 'g12_bed1_ns',
    roomId: 'g12_bed1',
    kind: 'nightstand',
    wallStart: W_NORTH[0],
    wallEnd: W_NORTH[1],
    wallThicknessM: W_NORTH[2],
    side: -1,
    alongM: 13.52,
    halfDepthM: 0.18,
    clearanceM: 0.015,
    floorY: -0.7,
  }),
  anchorToWall({
    id: 'g12_wardrobe1',
    roomId: 'g12_bed1',
    kind: 'wardrobe',
    wallStart: [0.25, northFacadeZ(0.25)],
    wallEnd: [1.05, -1.55],
    wallThicknessM: 0.132,
    side: 1,
    alongM: 2.38,
    halfDepthM: 0.3,
    clearanceM: 0.015,
    floorY: -0.7,
    scale: [0.75, 1, 1],
    collidable: true,
  }),

  // G.12 Bathroom (LEVEL 0.000)
  anchorToWall({
    id: 'g12_bath_tub',
    roomId: 'g12_bath',
    kind: 'bathtub',
    wallStart: W_SOUTH[0],
    wallEnd: W_SOUTH[1],
    wallThicknessM: W_SOUTH[2],
    side: 1,
    alongM: 9.75,
    halfDepthM: 0.32,
    clearanceM: 0.015,
    floorY: 0.0,
    lengthM: 1.44,
    collidable: true,
  }),
  anchorToWall({
    id: 'g12_bath_vanity',
    roomId: 'g12_bath',
    kind: 'vanity',
    wallStart: [-1.5, 2.25],
    wallEnd: [-1.5, 4.8],
    wallThicknessM: 0.263,
    side: 1,
    alongM: 1.08,
    halfDepthM: 0.23,
    clearanceM: 0.015,
    floorY: 0.0,
  }),
  anchorToWall({
    id: 'g12_bath_wc',
    roomId: 'g12_bath',
    kind: 'wc',
    wallStart: [-1.5, 2.25],
    wallEnd: [-1.5, 4.8],
    wallThicknessM: 0.263,
    side: 1,
    alongM: 0.44,
    halfDepthM: 0.31,
    clearanceM: 0.015,
    floorY: 0.0,
  }),

  // ─── UNIT G.11 ───
  // G.11 Lounge / Dining / L-Kitchen (LEVEL -0.700)
  anchorToWall({
    id: 'g11_tv',
    roomId: 'g11_living',
    kind: 'tv_console',
    wallStart: W_P2[0],
    wallEnd: W_P2[1],
    wallThicknessM: W_P2[2],
    side: 1,
    alongM: 3.92,
    halfDepthM: 0.22,
    clearanceM: 0.015,
    floorY: -0.7,
    collidable: true,
  }),
  {
    id: 'g11_rug',
    roomId: 'g11_living',
    kind: 'rug',
    position: [7.4, -0.7, -1.85],
    rotY: -0.24,
    scale: [1.8, 1, 1.75],
  },
  {
    id: 'g11_ctable',
    roomId: 'g11_living',
    kind: 'coffee_table',
    position: [7.45, -0.7, -1.85],
    rotY: -0.24,
  },
  anchorToWall({
    id: 'g11_sofa',
    roomId: 'g11_living',
    kind: 'sofa',
    wallStart: W_EAST_ANGLED[0],
    wallEnd: W_EAST_ANGLED[1],
    wallThicknessM: W_EAST_ANGLED[2],
    side: -1,
    alongM: 5.3,
    halfDepthM: 0.4,
    clearanceM: 0.04,
    floorY: -0.7,
    collidable: true,
  }),
  {
    id: 'g11_chair',
    roomId: 'g11_living',
    kind: 'armchair',
    position: [7.1, -0.7, -0.82],
    rotY: 0.65,
    collidable: true,
  },
  {
    id: 'g11_dining',
    roomId: 'g11_living',
    kind: 'dining_set',
    position: [5.85, -0.7, -0.35],
    rotY: 0,
    collidable: true,
  },
  anchorToWall({
    id: 'g11_kitchen_east',
    roomId: 'g11_living',
    kind: 'kitchen_counter',
    wallStart: W_EAST_SOUTH[0],
    wallEnd: W_EAST_SOUTH[1],
    wallThicknessM: W_EAST_SOUTH[2],
    side: -1,
    alongM: 1.05,
    halfDepthM: 0.325,
    clearanceM: 0.015,
    floorY: -0.7,
    lengthM: 1.8,
    variant: 'sink_only',
    sinkLocalX: -0.58,
    openSlots: [
      { lx: 0.02, width: 0.6, mode: 'undercounter' },
      { lx: 0.6, width: 0.6, mode: 'undercounter' },
    ],
    collidable: true,
  }),
  anchorToWall({
    id: 'g11_kitchen_south',
    roomId: 'g11_living',
    kind: 'kitchen_counter',
    wallStart: [8.55, 2.9],
    wallEnd: [10.35, 2.9],
    wallThicknessM: 0.132,
    side: 1,
    alongM: 0.85,
    halfDepthM: 0.325,
    clearanceM: 0.015,
    floorY: -0.7,
    lengthM: 1.15,
    variant: 'hob_only',
    openSlots: [{ lx: 0, width: 0.6, mode: 'full' }],
    collidable: true,
  }),

  // G.11 East Bedroom (LEVEL -0.700; bed flush to north wall, nightstand on East, wardrobe flush to P2)
  anchorToWall({
    id: 'g11_bed',
    roomId: 'g11_bed',
    kind: 'double_bed',
    wallStart: W_NORTH[0],
    wallEnd: W_NORTH[1],
    wallThicknessM: W_NORTH[2],
    side: -1,
    alongM: 17.0,
    halfDepthM: 0.96,
    clearanceM: 0.015,
    floorY: -0.7,
    collidable: true,
  }),
  anchorToWall({
    id: 'g11_bed_ns',
    roomId: 'g11_bed',
    kind: 'nightstand',
    wallStart: W_NORTH[0],
    wallEnd: W_NORTH[1],
    wallThicknessM: W_NORTH[2],
    side: -1,
    alongM: 18.08,
    halfDepthM: 0.18,
    clearanceM: 0.015,
    floorY: -0.7,
  }),
  anchorToWall({
    id: 'g11_wardrobe',
    roomId: 'g11_bed',
    kind: 'wardrobe',
    wallStart: W_P2[0],
    wallEnd: W_P2[1],
    wallThicknessM: W_P2[2],
    side: 1,
    alongM: 1.65,
    halfDepthM: 0.3,
    clearanceM: 0.015,
    floorY: -0.7,
    collidable: true,
  }),

  // G.11 Bathroom (LEVEL -0.700; tub flush on South wall, WC + Vanity flush on North wall)
  anchorToWall({
    id: 'g11_bath_tub',
    roomId: 'g11_bath',
    kind: 'bathtub',
    wallStart: [p2X(3.6), 3.6],
    wallEnd: [7.15, 3.6],
    wallThicknessM: 0.132,
    side: 1,
    alongM: 0.98,
    halfDepthM: 0.32,
    clearanceM: 0.015,
    floorY: -0.7,
    lengthM: 1.44,
    collidable: true,
  }),
  anchorToWall({
    id: 'g11_bath_wc',
    roomId: 'g11_bath',
    kind: 'wc',
    wallStart: [p2X(0.75), 0.75],
    wallEnd: [6.95, 0.75],
    wallThicknessM: 0.132,
    side: -1,
    alongM: 0.68,
    halfDepthM: 0.31,
    clearanceM: 0.015,
    floorY: -0.7,
  }),
  anchorToWall({
    id: 'g11_bath_vanity',
    roomId: 'g11_bath',
    kind: 'vanity',
    wallStart: [p2X(0.75), 0.75],
    wallEnd: [6.95, 0.75],
    wallThicknessM: 0.132,
    side: -1,
    alongM: 1.42,
    halfDepthM: 0.23,
    clearanceM: 0.015,
    floorY: -0.7,
  }),
];

export const LOWER_GF_POINT_LIGHTS: ReadonlyArray<readonly [number, number, number]> = [
  [-8.2, 2.25, -0.4],
  [-5.2, 2.25, -0.7],
  [-8.1, 2.25, 3.3],
  [-3.2, 2.25, -1.3],
  [-5.2, 2.25, 3.5],
  [2.6, 2.25, -0.3],
  [3.4, 2.25, 3.0],
  [-0.8, 2.25, -2.0],
  [2.0, 2.25, -3.7],
  [-0.5, 2.25, 3.6],
  [7.8, 2.25, -1.5],
  [8.8, 2.25, 1.2],
  [6.6, 2.25, -4.6],
  [5.8, 2.25, 2.2],
];
