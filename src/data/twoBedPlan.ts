import type { InteriorPresetKey } from './barclayGeo';

export interface TwoBedRoomSpec {
  id: string;
  presetKey: InteriorPresetKey;
  name: string;
  shortName: string;
  areaSqm: number;
  ceilingHeightM: number;
  finishSpec: string;
  polygonXZ: ReadonlyArray<readonly [number, number]>;
  labelXZ: readonly [number, number];
}

/**
 * Calibrated room polygons for Two Bed Apartment (Apt 02/03, 63.0 m²)
 * matching twobed_v5.glb world coordinates (-X West, +X East, -Z North, +Z South).
 */
export const TWO_BED_ROOMS: ReadonlyArray<TwoBedRoomSpec> = [
  {
    id: 'bed1',
    presetKey: 'i_bed1',
    name: 'Bedroom 1 (Principal)',
    shortName: 'Bed 1',
    areaSqm: 13.4,
    ceilingHeightM: 2.75,
    finishSpec: 'Engineered oak flooring · matte plaster walls · acoustic double-glazed north window',
    polygonXZ: [
      [-3.85, -3.95],
      [-0.45, -4.45],
      [-0.1, -0.35],
      [-3.65, 0.35],
    ],
    labelXZ: [-2.15, -2.1],
  },
  {
    id: 'bed2',
    presetKey: 'i_bed2',
    name: 'Bedroom 2',
    shortName: 'Bed 2',
    areaSqm: 11.8,
    ceilingHeightM: 2.75,
    finishSpec: 'Engineered oak flooring · matte plaster walls · dual-aspect north-east window',
    polygonXZ: [
      [-0.45, -4.45],
      [3.75, -4.85],
      [3.95, -1.6],
      [-0.1, -1.1],
    ],
    labelXZ: [1.8, -3.1],
  },
  {
    id: 'living',
    presetKey: 'i_living',
    name: 'Living & Dining Room',
    shortName: 'Living',
    areaSqm: 16.5,
    ceilingHeightM: 2.75,
    finishSpec: 'Open-plan lounge/dining · oak plank flooring · warm recessed ceiling spots',
    polygonXZ: [
      [-0.1, -1.1],
      [3.95, -1.6],
      [4.05, 2.65],
      [-0.4, 2.65],
    ],
    labelXZ: [2.05, 0.75],
  },
  {
    id: 'kitchen',
    presetKey: 'i_kitchen',
    name: 'Kitchen',
    shortName: 'Kitchen',
    areaSqm: 7.4,
    ceilingHeightM: 2.75,
    finishSpec: 'Handleless navy cabinetry · quartz worktop · integrated ceramic hob & extractor',
    polygonXZ: [
      [0.45, 2.65],
      [4.05, 2.65],
      [4.05, 4.75],
      [0.45, 4.75],
    ],
    labelXZ: [2.5, 3.7],
  },
  {
    id: 'hall',
    presetKey: 'i_hall',
    name: 'Entrance Hall',
    shortName: 'Hall',
    areaSqm: 5.2,
    ceilingHeightM: 2.75,
    finishSpec: 'FD30 fire-rated oak entrance door · engineered oak floor · utility access',
    polygonXZ: [
      [-1.55, 0.35],
      [-0.1, 0.35],
      [0.45, 2.65],
      [0.45, 4.75],
      [-1.55, 4.75],
    ],
    labelXZ: [-0.65, 3.3],
  },
  {
    id: 'store',
    presetKey: 'i_store',
    name: 'Storage & Services',
    shortName: 'Store',
    areaSqm: 3.9,
    ceilingHeightM: 2.75,
    finishSpec: 'Ventilated utility cupboard · hinged timber door · consumer unit & MVHR access',
    polygonXZ: [
      [-3.85, 0.35],
      [-1.55, 0.35],
      [-1.55, 2.1],
      [-3.85, 2.1],
    ],
    labelXZ: [-2.7, 1.25],
  },
  {
    id: 'bath',
    presetKey: 'i_bath',
    name: 'Bathroom',
    shortName: 'Bath',
    areaSqm: 4.8,
    ceilingHeightM: 2.75,
    finishSpec: 'Large-format porcelain wall & floor tiles · chrome brassware · recessed mirror cabinet',
    polygonXZ: [
      [-3.85, 2.1],
      [-1.55, 2.1],
      [-1.55, 4.75],
      [-3.85, 4.75],
    ],
    labelXZ: [-2.7, 3.45],
  },
];

export function pointInPolygonXZ(
  x: number,
  z: number,
  poly: ReadonlyArray<readonly [number, number]>
): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function findTwoBedRoomAt(x: number, z: number): TwoBedRoomSpec | null {
  for (const room of TWO_BED_ROOMS) {
    if (pointInPolygonXZ(x, z, room.polygonXZ)) return room;
  }
  return null;
}
