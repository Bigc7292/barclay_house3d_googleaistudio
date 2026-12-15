export interface LatLngAlt {
  lat: number;
  lng: number;
  altitude?: number;
}

/**
 * Exact georeferenced origin of Barclay House (35 Whitworth Street West, Manchester M1 5NG)
 * sourced from the upstream repository's BNG origin (EPSG:27700 [383889.38, 397518.84], street_odn 32.177m).
 * Local Three.js glTF axes of hero4c.glb: +X = East, +Y = Up, +Z = South.
 */
export const BARCLAY_ORIGIN = {
  lat: 53.47415,
  lng: -2.24419,
  wgs84Altitude: 82.619,
  streetOdn: 32.177,
} as const;

const METERS_PER_DEG_LAT = 111290;
const METERS_PER_DEG_LNG = 111320 * Math.cos((BARCLAY_ORIGIN.lat * Math.PI) / 180);

export function localXZToLatLng(x: number, z: number, altitude = 0): LatLngAlt {
  return {
    lat: BARCLAY_ORIGIN.lat - z / METERS_PER_DEG_LAT,
    lng: BARCLAY_ORIGIN.lng + x / METERS_PER_DEG_LNG,
    altitude,
  };
}

/**
 * Exact 13-point Barclay House footprint (OSM way/100646649) in local [x, z] metres
 * matching hero4c.glb (where Blender Y maps to Three.js -Z).
 */
export const BARCLAY_FOOTPRINT_XZ: ReadonlyArray<readonly [number, number]> = [
  [-24.62, 10.0],
  [12.8, 12.94],
  [13.07, 12.04],
  [13.15, 11.33],
  [13.16, 10.63],
  [13.01, 9.8],
  [8.62, 1.31],
  [10.83, 0.19],
  [13.59, -1.22],
  [3.59, -20.65],
  [-10.87, -17.37],
  [-22.75, -16.22],
  [-23.23, -15.55],
];

/**
 * Outwardly padded polygon (~1.1m) around the Barclay House building parcel so Google's
 * 3D photogrammetry mesh vertices along the eaves/walls flatten cleanly without clipping
 * Whitworth St W or neighboring buildings.
 */
export function expandPolygonXZ(
  pts: ReadonlyArray<readonly [number, number]>,
  padMeters: number
): Array<readonly [number, number]> {
  let cx = 0;
  let cz = 0;
  for (const [x, z] of pts) {
    cx += x;
    cz += z;
  }
  cx /= pts.length;
  cz /= pts.length;

  return pts.map(([x, z]) => {
    const dx = x - cx;
    const dz = z - cz;
    const len = Math.hypot(dx, dz) || 1;
    return [x + (dx / len) * padMeters, z + (dz / len) * padMeters] as const;
  });
}

export const BARCLAY_FLATTEN_XZ = expandPolygonXZ(BARCLAY_FOOTPRINT_XZ, 1.1);

export const BARCLAY_FOOTPRINT_WGS84: ReadonlyArray<{ lat: number; lng: number; altitude: number }> =
  BARCLAY_FOOTPRINT_XZ.map(([x, z]) => ({
    ...localXZToLatLng(x, z),
    altitude: 0,
  }));

export const BARCLAY_FLATTEN_WGS84: ReadonlyArray<{ lat: number; lng: number; altitude: number }> =
  BARCLAY_FLATTEN_XZ.map(([x, z]) => ({
    ...localXZToLatLng(x, z),
    altitude: 0,
  }));

export type ExteriorPresetKey =
  | 'street'
  | 'facade'
  | 'entrance'
  | 'aerial'
  | 'viaduct'
  | 'canal';

export type InteriorPresetKey =
  | 'interior'
  | 'i_living'
  | 'i_kitchen'
  | 'i_bed1'
  | 'i_bed2'
  | 'i_bath'
  | 'i_hall'
  | 'i_store';

export type CameraPresetKey = ExteriorPresetKey | InteriorPresetKey | 'road';

export interface ThreeCameraPreset {
  p: readonly [number, number, number];
  t: readonly [number, number, number];
  f: number;
  label: string;
}

export const EXTERIOR_PRESETS: Record<ExteriorPresetKey, ThreeCameraPreset> = {
  street: { p: [-1.41, 1.7, 29.79], t: [0.2, 8.5, 9.8], f: 70, label: 'Street front' },
  facade: { p: [-1.4, 1.7, 29.8], t: [-1, 6.5, 17.3], f: 62, label: 'Close facade' },
  entrance: { p: [-0.75, 1.7, 21.0], t: [-0.27, 3.0, 15.3], f: 45, label: 'Entrance' },
  aerial: { p: [24.83, 120, 127.14], t: [-0.2, 5.4, 4], f: 48, label: 'Aerial' },
  viaduct: { p: [-51.07, 10.31, 38.93], t: [-14.9, 10, 21.8], f: 56, label: 'Viaduct' },
  canal: { p: [32, 5.8, -16], t: [-8, 0.1, -32], f: 58, label: 'Rochdale Canal' },
};

export const INTERIOR_PRESETS: Record<InteriorPresetKey, ThreeCameraPreset> = {
  interior: { p: [0.21, 12, 8.4], t: [-0.39, 0, -2.6], f: 45, label: 'Dollhouse' },
  i_living: { p: [0.39, 1.5, 2.14], t: [2.82, 0.9, -0.45], f: 70, label: 'Living room' },
  i_kitchen: { p: [1.43, 1.5, 2.14], t: [3.06, 1.0, 4.16], f: 70, label: 'Kitchen' },
  i_bed1: { p: [-2.29, 1.3, -0.71], t: [-2.29, 0.8, -3.12], f: 70, label: 'Bedroom 1' },
  i_bed2: { p: [3.06, 1.45, -2.53], t: [0.68, 0.85, -3.57], f: 70, label: 'Bedroom 2' },
  i_bath: { p: [-1.81, 1.55, 2.85], t: [-3.18, 1.25, 4.01], f: 80, label: 'Bathroom' },
  i_hall: { p: [-0.8, 1.5, 4.34], t: [0.24, 1.0, 2.14], f: 70, label: 'Entrance hall' },
  i_store: { p: [-1.75, 1.5, 1.84], t: [-3.54, 1.0, 1.49], f: 70, label: 'Storage' },
};

export interface ApartmentDoorDef {
  name: string;
  hinge: readonly [number, number, number];
  w: number;
  closedRotY: number;
  openRotY: number;
}

export const APARTMENT_DOORS: ReadonlyArray<ApartmentDoorDef> = [
  {
    name: 'Door_entrance',
    hinge: [-1.1446, 0, 4.5635],
    w: 0.8919,
    closedRotY: 0,
    openRotY: 1.5708,
  },
  {
    name: 'Door_bath',
    hinge: [-1.5757, 0, 2.3486],
    w: 0.8622,
    closedRotY: -1.5708,
    openRotY: -3.14159,
  },
  {
    name: 'Door_storage',
    hinge: [-1.5757, 0, 1.2189],
    w: 0.773,
    closedRotY: -1.5708,
    openRotY: -1.12328,
  },
];

export const ALL_THREE_PRESETS: Record<CameraPresetKey, ThreeCameraPreset> = {
  ...EXTERIOR_PRESETS,
  ...INTERIOR_PRESETS,
  road: { p: [-14, 2.2, 27.5], t: [6, 0.2, 22.5], f: 60, label: 'Whitworth St W' },
};

export interface Map3DCameraPreset {
  key: ExteriorPresetKey;
  label: string;
  center: { lat: number; lng: number; altitude: number };
  range: number;
  heading: number;
  tilt: number;
  roll: number;
}

/**
 * Calibrated above Manchester street terrain (~34-44 m AMSL; street ODN = 32.177 m)
 * so Google's photorealistic 3D Barclay House & surrounding buildings always stay above ground.
 */
export const MAP3D_CAMERA_PRESETS: Record<ExteriorPresetKey, Map3DCameraPreset> = {
  street: {
    key: 'street',
    label: 'Street front',
    center: { ...localXZToLatLng(-1.0, 0.0), altitude: 44 },
    range: 122,
    heading: 10,
    tilt: 62,
    roll: 0,
  },
  facade: {
    key: 'facade',
    label: 'Close facade',
    center: { ...localXZToLatLng(-1.5, 5.0), altitude: 44 },
    range: 72,
    heading: 6,
    tilt: 70,
    roll: 0,
  },
  entrance: {
    key: 'entrance',
    label: 'Entrance',
    center: { ...localXZToLatLng(-1.5, 10.5), altitude: 36 },
    range: 34,
    heading: 356,
    tilt: 76,
    roll: 0,
  },
  aerial: {
    key: 'aerial',
    label: 'Aerial',
    center: { ...localXZToLatLng(0.0, 0.0), altitude: 40 },
    range: 220,
    heading: 348,
    tilt: 52,
    roll: 0,
  },
  viaduct: {
    key: 'viaduct',
    label: 'Viaduct',
    center: { ...localXZToLatLng(-12.0, 14.0), altitude: 40 },
    range: 95,
    heading: 48,
    tilt: 66,
    roll: 0,
  },
  canal: {
    key: 'canal',
    label: 'Rochdale Canal',
    center: { ...localXZToLatLng(-4.0, -24.0), altitude: 38 },
    range: 84,
    heading: 238,
    tilt: 66,
    roll: 0,
  },
};

export interface FloorMeta {
  title: string;
  level: number;
  note?: string;
}

export const FLOOR_META: Record<string, FloorMeta> = {
  Floor_00: {
    title: 'Basement',
    level: 0,
    note: 'Basement level NOT FOUND; stand-in at street level.',
  },
  Floor_01: { title: 'Ground floor', level: 1 },
  Floor_02: { title: 'First floor', level: 2 },
  Floor_03: { title: 'Second floor', level: 3 },
  Floor_04: { title: 'Third floor', level: 4 },
  Floor_05: { title: 'Attic storey', level: 5 },
};

export const FLOOR_PARTS: Record<string, string[]> = {
  Floor_00: ['Window_00_sill'],
  Floor_01: [
    'Door_entrance_frame',
    'Facade_01',
    'HERO_entrance_lettering',
    'HERO_entrance_sign',
    'HERO_rustication_groove_009',
    'Window_01_frame',
    'Window_01_glass',
  ],
  Floor_02: ['HERO_giant_pilaster_005', 'Window_02_frame', 'Window_02_glass'],
  Floor_03: ['Window_03_frame', 'Window_03_glass', 'Window_03_sill'],
  Floor_04: ['Window_04_frame', 'Window_04_glass', 'Window_04_sill'],
  Floor_05: ['Window_05_frame', 'Window_05_glass', 'Window_05_sill'],
};

export const FLOOR_Y: Record<number, readonly [number, number]> = {
  0: [-0.5, 1.9],
  1: [1.9, 5.56],
  2: [5.56, 9.49],
  3: [9.49, 12.78],
  4: [12.78, 16.1],
  5: [16.1, 30],
};

export const FLOOR_BANDS: Record<
  string,
  { y0: number; y1: number; x0: number; x1: number }
> = {
  Floor_00: { y0: -0.05, y1: 0.25, x0: -3, x1: 3 },
  Floor_01: { y0: 2.4, y1: 5.0, x0: -3, x1: 3 },
  Floor_02: { y0: 6.5, y1: 9.0, x0: -3, x1: 3 },
  Floor_03: { y0: 10.5, y1: 12.2, x0: -3, x1: 3 },
  Floor_04: { y0: 13.7, y1: 15.5, x0: -3, x1: 3 },
  Floor_05: { y0: 17.2, y1: 19.0, x0: -3, x1: 3 },
};

export type TimeOfDayKey = 'morning' | 'noon' | 'golden' | 'night';

export interface TimeOfDayPreset {
  key: TimeOfDayKey;
  label: string;
  shortLabel: string;
  hour: number;
  // Google Maps 3D atmospheric color grading & horizon sky tint
  mapFilter: string;
  mapSkyGradient: string;
  mapOverlayTint: string;
  // Three.js Two Bed Interior real-time lighting
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  envIntensity: number;
  exposure: number;
  pointIntensity: number;
  pointColor: number;
  bakeTint: readonly [number, number, number];
  backdropTint: number;
  sceneBg: number;
}

export const TIME_OF_DAY_PRESETS: Record<TimeOfDayKey, TimeOfDayPreset> = {
  morning: {
    key: 'morning',
    label: 'Morning',
    shortLabel: 'Morning',
    hour: 8.5,
    mapFilter: 'brightness(1.03) contrast(1.04) saturate(1.08) sepia(0.12)',
    mapSkyGradient: 'linear-gradient(180deg, rgba(251, 191, 128, 0.24) 0%, rgba(186, 214, 245, 0.08) 42%, transparent 72%)',
    mapOverlayTint: 'rgba(255, 224, 184, 0.05)',
    sunColor: 0xffe4c4,
    sunIntensity: 1.55,
    hemiSky: 0xffe8d2,
    hemiGround: 0x7c6a58,
    hemiIntensity: 0.78,
    envIntensity: 0.62,
    exposure: 1.08,
    pointIntensity: 5.5,
    pointColor: 0xffb86c,
    bakeTint: [1.02, 0.96, 0.89],
    backdropTint: 0xffe6cc,
    sceneBg: 0x18191e,
  },
  noon: {
    key: 'noon',
    label: 'Noon',
    shortLabel: 'Noon',
    hour: 13.0,
    mapFilter: 'none',
    mapSkyGradient: 'linear-gradient(180deg, rgba(186, 222, 255, 0.08) 0%, transparent 45%)',
    mapOverlayTint: 'transparent',
    sunColor: 0xfff8ef,
    sunIntensity: 2.0,
    hemiSky: 0xe6f1ff,
    hemiGround: 0x8f8376,
    hemiIntensity: 0.92,
    envIntensity: 0.75,
    exposure: 1.12,
    pointIntensity: 1.8,
    pointColor: 0xffd09c,
    bakeTint: [1.08, 1.08, 1.07],
    backdropTint: 0xffffff,
    sceneBg: 0x1a1c20,
  },
  golden: {
    key: 'golden',
    label: 'Golden hour',
    shortLabel: 'Golden',
    hour: 19.25,
    mapFilter: 'brightness(0.95) contrast(1.1) saturate(1.26) sepia(0.32)',
    mapSkyGradient: 'linear-gradient(180deg, rgba(245, 130, 56, 0.34) 0%, rgba(217, 119, 87, 0.14) 45%, transparent 78%)',
    mapOverlayTint: 'rgba(245, 158, 72, 0.09)',
    sunColor: 0xffa654,
    sunIntensity: 1.4,
    hemiSky: 0xffc694,
    hemiGround: 0x6e4f3a,
    hemiIntensity: 0.72,
    envIntensity: 0.5,
    exposure: 1.06,
    pointIntensity: 11.5,
    pointColor: 0xffac52,
    bakeTint: [1.06, 0.88, 0.7],
    backdropTint: 0xffba82,
    sceneBg: 0x1a1412,
  },
  night: {
    key: 'night',
    label: 'Night',
    shortLabel: 'Night',
    hour: 22.75,
    mapFilter: 'brightness(0.42) contrast(1.36) saturate(0.58)',
    mapSkyGradient:
      'linear-gradient(180deg, rgba(2, 6, 18, 0.94) 0%, rgba(7, 15, 38, 0.68) 28%, rgba(12, 24, 52, 0.30) 56%, rgba(4, 9, 24, 0.20) 100%)',
    mapOverlayTint: 'rgba(6, 12, 30, 0.12)',
    sunColor: 0x5c7ec8,
    sunIntensity: 0.25,
    hemiSky: 0x2c3c68,
    hemiGround: 0x2f2116,
    hemiIntensity: 0.3,
    envIntensity: 0.18,
    exposure: 0.94,
    pointIntensity: 24.0,
    pointColor: 0xff9338,
    bakeTint: [0.46, 0.4, 0.36],
    backdropTint: 0x1e2b4d,
    sceneBg: 0x07090e,
  },
};

export type TodKey = 'sunrise' | 'morning' | 'midday' | 'golden' | 'dusk' | 'night';

export const TOD_HOURS: Record<TodKey, number> = {
  sunrise: 6.75,
  morning: 9.0,
  midday: 15.5,
  golden: 18.5,
  dusk: 19.75,
  night: 23.0,
};

export const TOD_LABELS: Record<TodKey, string> = {
  sunrise: 'Sunrise',
  morning: 'Morning',
  midday: 'Midday',
  golden: 'Golden hour',
  dusk: 'Dusk',
  night: 'Night',
};

export const TOD_LIGHTS: Record<
  TodKey,
  readonly [number, number, number, number, number, number]
> = {
  sunrise: [8, 120, 0xffb070, 1.1, 0.45, 1.05],
  morning: [22, 150, 0xfff0d8, 1.7, 0.65, 1.0],
  midday: [52, 155, 0xfff6ea, 1.9, 0.7, 0.92],
  golden: [14, 230, 0xffc080, 1.5, 0.55, 1.12],
  dusk: [3, 250, 0xff9a6a, 0.4, 0.28, 1.2],
  night: [-8, 0, 0x8090c0, 0.05, 0.1, 1.35],
};

export const SKY_COLORS: Record<
  TodKey,
  readonly [number, number, number, number]
> = {
  sunrise: [0x5a6fa8, 0xf0b08a, 0xffe2cc, 0.55],
  morning: [0x3263b8, 0xb8cbe2, 0xffffff, 0.5],
  midday: [0x2a5bb8, 0xa9bdd8, 0xf4f4f2, 0.5],
  golden: [0x3a5aa0, 0xf2c08e, 0xffe6c8, 0.55],
  dusk: [0x1c2850, 0xc07a62, 0xd9a28a, 0.6],
  night: [0x05070d, 0x0f1524, 0x2a2f3a, 0.62],
};

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * NOAA solar elevation & azimuth matching the upstream Blender tod_panel.py calculation
 * for 35 Whitworth St West, Manchester (21 June default).
 */
export function sunPos(h: number, mo = 6, dy = 21): [number, number] {
  const lat = 53.4741;
  const lon = -2.2442;
  const monthDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const n = monthDays.slice(0, mo - 1).reduce((a, b) => a + b, 0) + dy;
  const bst = (mo > 3 || (mo === 3 && dy >= 29)) && (mo < 10 || (mo === 10 && dy < 25));
  const hr = h - (bst ? 1 : 0);
  const g = ((2 * Math.PI) / 365) * (n - 1 + (hr - 12) / 24);
  const eqt =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(g) -
      0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) -
      0.040849 * Math.sin(2 * g));
  const dec =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);
  const ha = ((hr * 60 + eqt + 4 * lon) / 4 - 180) * DEG2RAD;
  const la = lat * DEG2RAD;
  const el = Math.asin(
    Math.max(
      -1,
      Math.min(1, Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha))
    )
  );
  const az =
    Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) + Math.PI;
  return [el * RAD2DEG, ((az * RAD2DEG) % 360 + 360) % 360];
}

export const LAMP_POSITIONS: ReadonlyArray<readonly [number, number, number]> = [
  [8.071178436279297, 5.700549602508545, 29.8358211517334],
  [-18.019420623779297, 5.840066432952881, 29.18415641784668],
  [-35.7826042175293, 5.939788341522217, 28.08318328857422],
  [-11.27406120300293, 5.7562360763549805, 38.41233444213867],
  [-18.931194305419922, 6.2174577713012695, 5.942068099975586],
  [4.682345867156982, 6.139749050140381, 7.686494827270508],
];

export interface StreetLightSpec {
  id: string;
  lat: number;
  lng: number;
  heightM: number;
  poolRadiusM: number;
  zone: 'whitworth' | 'canal' | 'oxford' | 'first';
}

export const STREET_LIGHTS_WGS84: ReadonlyArray<StreetLightSpec> = [
  // Direct local-to-WGS84 Barclay House & immediate frontage lamps from LAMP_POSITIONS
  ...LAMP_POSITIONS.map(([x, y, z], idx) => {
    const pos = localXZToLatLng(x, z, 0);
    return {
      id: `barclay_lamp_${idx}`,
      lat: pos.lat,
      lng: pos.lng,
      heightM: Math.max(4.8, y + 0.8),
      poolRadiusM: 8.5,
      zone: (z < 12 ? 'canal' : 'whitworth') as StreetLightSpec['zone'],
    };
  }),
  // Whitworth St West heading west toward Albion St / First St
  { id: 'whitworth_w1', lat: 53.4739, lng: -2.24505, heightM: 6.6, poolRadiusM: 8.0, zone: 'whitworth' },
  { id: 'whitworth_w2', lat: 53.47388, lng: -2.24558, heightM: 6.6, poolRadiusM: 8.0, zone: 'first' },
  { id: 'albion_n1', lat: 53.47422, lng: -2.24528, heightM: 6.4, poolRadiusM: 7.5, zone: 'first' },
  // Whitworth St West heading east toward Oxford Road Station
  { id: 'whitworth_e1', lat: 53.47402, lng: -2.24355, heightM: 6.8, poolRadiusM: 8.5, zone: 'whitworth' },
  { id: 'whitworth_e2', lat: 53.47412, lng: -2.24295, heightM: 6.8, poolRadiusM: 8.5, zone: 'oxford' },
  { id: 'oxford_jct', lat: 53.47426, lng: -2.24232, heightM: 7.2, poolRadiusM: 9.5, zone: 'oxford' },
  // Rochdale Canal towpath along the north side of Barclay House
  { id: 'canal_w1', lat: 53.47432, lng: -2.24482, heightM: 4.5, poolRadiusM: 6.5, zone: 'canal' },
  { id: 'canal_c1', lat: 53.47436, lng: -2.24415, heightM: 4.5, poolRadiusM: 6.5, zone: 'canal' },
  { id: 'canal_e1', lat: 53.47441, lng: -2.24352, heightM: 4.5, poolRadiusM: 6.5, zone: 'canal' },
];

export function createLightPoolPolygon(
  lat: number,
  lng: number,
  radiusMeters: number,
  sides = 14
): Array<{ lat: number; lng: number; altitude: number }> {
  const pts: Array<{ lat: number; lng: number; altitude: number }> = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    pts.push({
      lat: lat + (Math.sin(a) * radiusMeters) / METERS_PER_DEG_LAT,
      lng: lng + (Math.cos(a) * radiusMeters) / METERS_PER_DEG_LNG,
      altitude: 0.25,
    });
  }
  return pts;
}

export type LandmarkCategory = 'Transit' | 'Supermarket' | 'Cinema' | 'Gym' | 'University';

export interface StudentLandmark {
  id: string;
  name: string;
  shortName: string;
  category: LandmarkCategory;
  walkMinutes: number;
  distanceMeters: number;
  address: string;
  studentTip: string;
  pinColor: string;
  position: { lat: number; lng: number };
  streetDirection: string;
  route: ReadonlyArray<{ lat: number; lng: number; note?: string }>;
}

const BARCLAY_DOOR = { lat: 53.47392, lng: -2.2442 };
export const BARCLAY_STREET_ORIGIN = BARCLAY_DOOR;

export type RouteTravelMode = 'WALKING' | 'DRIVING';

export interface ResolvedWalkingStep {
  instructions: string;
  distanceMeters: number;
  path: ReadonlyArray<{ lat: number; lng: number }>;
}

export interface ResolvedWalkingRoute {
  landmarkId: string;
  travelMode: RouteTravelMode;
  distanceMeters: number;
  durationMinutes: number;
  path: ReadonlyArray<{ lat: number; lng: number }>;
  steps: ReadonlyArray<ResolvedWalkingStep>;
  source: 'google-routes' | 'fallback';
}

export interface WalkWayPoint {
  lat: number;
  lng: number;
  heading: number;
  note: string;
  distanceRemainingMeters: number;
}

export const STUDENT_LANDMARKS: ReadonlyArray<StudentLandmark> = [
  {
    id: 'oxford_road',
    name: 'Oxford Road Station',
    shortName: 'Oxford Rd Stn',
    category: 'Transit',
    walkMinutes: 2,
    distanceMeters: 165,
    address: 'Station Approach, M1 6FU',
    studentTip: 'Direct regional rail & fast airport link, 2 mins east on Whitworth St West.',
    pinColor: '#38bdf8',
    position: { lat: 53.4739, lng: -2.2422 },
    streetDirection: 'Walk east along Whitworth St West to Oxford Road Station Approach',
    route: [
      { ...BARCLAY_DOOR, note: 'Step out of Barclay House onto Whitworth St West' },
      { lat: 53.47408, lng: -2.24325, note: 'Walk east past the railway arches' },
      { lat: 53.47412, lng: -2.24255, note: 'Turn right up Station Approach ramp' },
      { lat: 53.4739, lng: -2.2422, note: 'Arrive at Oxford Road Railway Station' },
    ],
  },
  {
    id: 'sainsburys',
    name: "Sainsbury's Local",
    shortName: "Sainsbury's",
    category: 'Supermarket',
    walkMinutes: 3,
    distanceMeters: 210,
    address: '51 Whitworth St West, M1 5EA',
    studentTip: 'Closest daily grocery & meal-deal stop (open till 11 pm).',
    pinColor: '#fb923c',
    position: { lat: 53.47485, lng: -2.2416 },
    streetDirection: 'Walk east along Whitworth St West past Oxford Rd junction',
    route: [
      { ...BARCLAY_DOOR, note: 'Exit Barclay House heading east along Whitworth St West' },
      { lat: 53.47422, lng: -2.24305, note: 'Continue east under the Oxford Rd arches' },
      { lat: 53.47458, lng: -2.24218, note: 'Cross Oxford Road at the pedestrian lights' },
      { lat: 53.47485, lng: -2.2416, note: "Arrive at Sainsbury's Local (51 Whitworth St)" },
    ],
  },
  {
    id: 'home_cinema',
    name: 'HOME Cinema & Arts',
    shortName: 'HOME Cinema',
    category: 'Cinema',
    walkMinutes: 3,
    distanceMeters: 240,
    address: '2 Tony Wilson Place, First St, M15 4FN',
    studentTip: '5-screen cinema, theatre, indie café & student £5 Tuesday film tickets.',
    pinColor: '#f472b6',
    position: { lat: 53.47358, lng: -2.2467 },
    streetDirection: 'Follow Whitworth St West, then Jack Rosenthal St onto Tony Wilson Place',
    route: [
      { ...BARCLAY_DOOR, note: 'Exit Barclay House onto Whitworth St West' },
      { lat: 53.47392, lng: -2.24562, note: 'Walk west past Albion St to Jack Rosenthal St' },
      { lat: 53.47374, lng: -2.24564, note: 'Turn left onto Jack Rosenthal St' },
      { lat: 53.47344, lng: -2.24664, note: 'Turn right onto Tony Wilson Place' },
      { lat: 53.47358, lng: -2.2467, note: 'Arrive at HOME Cinema & Arts' },
    ],
  },
  {
    id: 'puregym',
    name: 'PureGym First Street',
    shortName: 'PureGym',
    category: 'Gym',
    walkMinutes: 4,
    distanceMeters: 290,
    address: '8 First Street, M15 4RP',
    studentTip: 'Open 24/7 with student memberships, 4 mins away on First Street.',
    pinColor: '#34d399',
    position: { lat: 53.47281, lng: -2.24732 },
    streetDirection: 'Walk west along Whitworth St W, then down First Street pedestrian square',
    route: [
      { ...BARCLAY_DOOR, note: 'Leave Barclay House walking west on Whitworth St West' },
      { lat: 53.47392, lng: -2.24562, note: 'Turn left onto Jack Rosenthal St' },
      { lat: 53.47344, lng: -2.24664, note: 'Walk through First Street Piazza past HOME' },
      { lat: 53.47281, lng: -2.24732, note: 'Arrive at PureGym Manchester First Street' },
    ],
  },
  {
    id: 'deansgate',
    name: 'Deansgate Station & Tram',
    shortName: 'Deansgate Stn',
    category: 'Transit',
    walkMinutes: 5,
    distanceMeters: 440,
    address: 'Whitworth St West, M3 4LG',
    studentTip: 'Metrolink trams to Piccadilly, Trafford Centre, MediaCity & Airport.',
    pinColor: '#38bdf8',
    position: { lat: 53.4742, lng: -2.2508 },
    streetDirection: 'Follow Whitworth St West straight west alongside the viaduct',
    route: [
      { ...BARCLAY_DOOR, note: 'Head west from Barclay House on Whitworth St West' },
      { lat: 53.47392, lng: -2.2462, note: 'Pass First Street / Jack Rosenthal St' },
      { lat: 53.47395, lng: -2.24865, note: 'Continue past Albion Wharf & Deansgate Locks' },
      { lat: 53.4742, lng: -2.2508, note: 'Arrive at Deansgate Rail & Metrolink Station' },
    ],
  },
  {
    id: 'mmu',
    name: 'MMU All Saints Campus',
    shortName: 'MMU Campus',
    category: 'University',
    walkMinutes: 7,
    distanceMeters: 560,
    address: 'Oxford Road, M15 6BH',
    studentTip: 'Manchester Metropolitan University hub, library & Chatham Building (7-min walk).',
    pinColor: '#a78bfa',
    position: { lat: 53.47037, lng: -2.23915 },
    streetDirection: 'Walk east to Oxford Road, then follow Oxford Road south to All Saints',
    route: [
      { ...BARCLAY_DOOR, note: 'Walk east along Whitworth St West toward Oxford Rd' },
      { lat: 53.47412, lng: -2.2421, note: 'Turn right south onto Oxford Road beneath the rail bridge' },
      { lat: 53.47225, lng: -2.2406, note: 'Walk south past Manchester Aquatics Centre' },
      { lat: 53.47037, lng: -2.23915, note: 'Arrive at MMU All Saints Campus & Library' },
    ],
  },
  {
    id: 'uom',
    name: 'University of Manchester',
    shortName: 'UoM Campus',
    category: 'University',
    walkMinutes: 15,
    distanceMeters: 1350,
    address: "Students' Union, Oxford Rd, M13 9PL",
    studentTip: '15-min walk or 4 mins on frequent Magic Bus 142/143 down Oxford Road.',
    pinColor: '#a78bfa',
    position: { lat: 53.46438, lng: -2.23217 },
    streetDirection: 'Follow Oxford Road south past MMU & Royal Northern College of Music',
    route: [
      { ...BARCLAY_DOOR, note: 'Walk east from Barclay House to Oxford Road' },
      { lat: 53.47412, lng: -2.2421, note: 'Join the Oxford Road student cycle & bus corridor' },
      { lat: 53.47037, lng: -2.23915, note: 'Pass MMU All Saints Park' },
      { lat: 53.4673, lng: -2.2356, note: 'Pass Main Library & Engineering Campus' },
      { lat: 53.46438, lng: -2.23217, note: "Arrive at University of Manchester Students' Union" },
    ],
  },
];

export function computeBearingDeg(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): number {
  const lat1 = (from.lat * Math.PI) / 180;
  const lat2 = (to.lat * Math.PI) / 180;
  const dLon = ((to.lng - from.lng) * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (((Math.atan2(y, x) * 180) / Math.PI) + 360) % 360;
}

export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Turns a real road/pavement route (Google Routes steps + path) into closely spaced
 * street-corridor waypoints with turn-in-place corner alignment so the 3D walking camera
 * always stays along open pavements and never cuts across buildings.
 */
export function buildWalkWaypointsFromRoute(
  landmark: StudentLandmark,
  resolved: ResolvedWalkingRoute | null
): WalkWayPoint[] {
  const steps: ReadonlyArray<{
    instructions: string;
    path: ReadonlyArray<{ lat: number; lng: number }>;
  }> =
    resolved && resolved.steps.length > 0
      ? resolved.steps
      : landmark.route.slice(0, -1).map((pt, idx) => ({
          instructions: pt.note || landmark.streetDirection,
          path: [pt, landmark.route[idx + 1]],
        }));

  // Flatten consecutive points while carrying each step's street instruction
  const rawPts: Array<{ lat: number; lng: number; note: string }> = [];
  for (const step of steps) {
    const cleanNote = step.instructions.replace(/\s+/g, ' ').trim();
    for (const p of step.path) {
      const prev = rawPts[rawPts.length - 1];
      if (!prev || haversineMeters(prev, p) >= 3) {
        rawPts.push({ lat: p.lat, lng: p.lng, note: cleanNote });
      }
    }
  }
  if (rawPts.length < 2) return [];

  // Total route length for remaining distance readout
  let totalDist = 0;
  for (let i = 0; i < rawPts.length - 1; i++) {
    totalDist += haversineMeters(rawPts[i], rawPts[i + 1]);
  }

  const out: WalkWayPoint[] = [];
  let walked = 0;
  let prevHeading: number | null = null;
  const maxStepMeters = 24;

  for (let i = 0; i < rawPts.length - 1; i++) {
    const a = rawPts[i];
    const b = rawPts[i + 1];
    const segLen = haversineMeters(a, b);
    if (segLen < 2) continue;

    const heading = computeBearingDeg(a, b);

    // At sharp street corners (>35 deg), insert a brief pivot waypoint right in the intersection
    // so the camera rotates down the new street instead of swinging sideways through buildings.
    if (prevHeading !== null) {
      const delta = Math.abs(((heading - prevHeading + 540) % 360) - 180);
      if (delta > 35) {
        out.push({
          lat: a.lat,
          lng: a.lng,
          heading,
          note: a.note || `Turn onto next street toward ${landmark.shortName}`,
          distanceRemainingMeters: Math.max(0, Math.round(totalDist - walked)),
        });
      }
    }

    const subdivisions = Math.max(1, Math.ceil(segLen / maxStepMeters));
    for (let s = 0; s < subdivisions; s++) {
      const t = s / subdivisions;
      const d = walked + segLen * t;
      out.push({
        lat: a.lat + (b.lat - a.lat) * t,
        lng: a.lng + (b.lng - a.lng) * t,
        heading,
        note: a.note || landmark.streetDirection,
        distanceRemainingMeters: Math.max(0, Math.round(totalDist - d)),
      });
    }

    walked += segLen;
    prevHeading = heading;
  }

  const last = rawPts[rawPts.length - 1];
  out.push({
    lat: last.lat,
    lng: last.lng,
    heading: prevHeading ?? computeBearingDeg(BARCLAY_DOOR, landmark.position),
    note: `Arrived at ${landmark.name}`,
    distanceRemainingMeters: 0,
  });

  return out;
}
