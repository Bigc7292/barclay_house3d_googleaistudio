import * as THREE from 'three';
import {
  MASTER_ASSET_CATALOG,
  findFurnishingById,
  type MasterAssetKey,
  type MasterAssetSpec,
} from '../data/furnishingManifest';
import {
  LOWER_GF_FURNITURE,
  LOWER_GF_ROOMS,
  LOWER_GF_UNITS,
  LOWER_GF_WALLS,
  WALL_TYPE_SPECS,
} from '../data/lowerGfPlan';
import { findTwoBedRoomAt, pointInPolygonXZ } from '../data/twoBedPlan';

const ASSET_CATEGORY_LABELS: Record<MasterAssetSpec['category'], string> = {
  'living-dining': 'Living & Dining FF&E',
  'kitchen-appliances': 'Kitchen & Appliances',
  'bedrooms-storage': 'Bedroom & Storage FF&E',
  bathrooms: 'Bathroom Sanitaryware',
  mirrors: 'Mirrors & Glazing',
  plants: 'Interior Planting',
  'lighting-art-decor': 'Lighting, Art & Decor',
  exterior: 'Towpath & Exterior Realm',
};

function resolveAssetSlotResult(
  slotAncestor: THREE.Object3D,
  roomContext: string,
  pt: readonly [number, number, number]
): InspectSpecResult | null {
  const slotId =
    (typeof slotAncestor.userData.slotId === 'string' && slotAncestor.userData.slotId) ||
    slotAncestor.name.slice('AssetSlot_'.length);
  const directKey = slotAncestor.userData.assetKey as MasterAssetKey | undefined;
  let spec: MasterAssetSpec | undefined = directKey ? MASTER_ASSET_CATALOG[directKey] : undefined;
  let slotRoomLabel =
    typeof slotAncestor.userData.roomLabel === 'string' && slotAncestor.userData.roomLabel
      ? slotAncestor.userData.roomLabel
      : '';

  if (slotId) {
    const match = findFurnishingById(slotId);
    if (match && 'assetKey' in match) {
      if (!spec) spec = MASTER_ASSET_CATALOG[match.assetKey];
      if (!slotRoomLabel) slotRoomLabel = match.roomLabel;
    } else if (match && !spec) {
      spec = match;
    }
  }

  if (!spec) return null;

  return {
    title: spec.itemName,
    category: ASSET_CATEGORY_LABELS[spec.category],
    badge: spec.attribution,
    roomContext: slotRoomLabel && roomContext.includes('Exterior') ? `${slotRoomLabel} · Barclay House` : roomContext,
    dimensions: formatBoxSize(slotAncestor),
    materialSpec: spec.materialNote,
    acousticOrDatum: `${spec.unitBreakdown} · Grounded 1:1 metric scale`,
    hitPoint: pt,
  };
}

export interface InspectSpecResult {
  title: string;
  category: string;
  badge?: string;
  roomContext: string;
  dimensions: string;
  materialSpec: string;
  acousticOrDatum: string;
  hitPoint: readonly [number, number, number];
}

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _box = new THREE.Box3();
const _size = new THREE.Vector3();

function isAncestorVisible(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

function findAncestorPrefix(obj: THREE.Object3D, prefix: string): THREE.Object3D | null {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur.name.startsWith(prefix)) return cur;
    cur = cur.parent;
  }
  return null;
}

function findLowerGfRoomAt(x: number, z: number) {
  for (const room of LOWER_GF_ROOMS) {
    if (pointInPolygonXZ(x, z, room.polygonXZ)) return room;
  }
  return null;
}

function polygonAreaSqm(poly: ReadonlyArray<readonly [number, number]>): number {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) * 0.5;
}

function formatBoxSize(obj: THREE.Object3D): string {
  _box.setFromObject(obj);
  if (_box.isEmpty()) return '—';
  _box.getSize(_size);
  const w = _size.x.toFixed(2);
  const d = _size.z.toFixed(2);
  const h = _size.y.toFixed(2);
  return `${w} m × ${d} m × ${h} m H`;
}

export function inspectAtNdc(options: {
  space: 'interior' | 'lowergf';
  ndcX: number;
  ndcY: number;
  camera: THREE.Camera;
  targets: THREE.Object3D[];
}): InspectSpecResult | null {
  const { space, ndcX, ndcY, camera, targets } = options;
  _ndc.set(ndcX, ndcY);
  _raycaster.setFromCamera(_ndc, camera);
  _raycaster.near = 0.04;
  _raycaster.far = 85;
  const hits = _raycaster.intersectObjects(targets, true);

  for (const hit of hits) {
    const obj = hit.object;
    if (!(obj as THREE.Mesh).isMesh) continue;
    if (!isAncestorVisible(obj)) continue;
    if (/backdrop|StreetLightPool|ExteriorStreetLamp|MeasureToolGroup|CanalWater/i.test(obj.name)) {
      continue;
    }

    const pt: readonly [number, number, number] = [
      Number(hit.point.x.toFixed(2)),
      Number(hit.point.y.toFixed(2)),
      Number(hit.point.z.toFixed(2)),
    ];

    if (space === 'lowergf') {
      const room = findLowerGfRoomAt(hit.point.x, hit.point.z);
      const unitMeta = room ? LOWER_GF_UNITS.find((u) => u.id === room.unit) : null;
      const roomArea = room ? polygonAreaSqm(room.polygonXZ).toFixed(1) : null;
      const roomContext = room
        ? `${unitMeta?.label ?? room.unit.toUpperCase()} · ${room.name}${roomArea ? ` (${roomArea} m²)` : ''}`
        : 'Lower Ground Floor · Circulation / Exterior';

      const wallAncestor = findAncestorPrefix(obj, 'Wall_');
      if (wallAncestor) {
        const wallId = wallAncestor.name.slice('Wall_'.length);
        const wallDef = LOWER_GF_WALLS.find((w) => w.id === wallId);
        if (wallDef) {
          const wt = WALL_TYPE_SPECS[wallDef.wallType];
          const isGlass = /Window_glass/i.test(obj.name);
          if (isGlass) {
            return {
              title: 'Acoustic Double-Glazed Window',
              category: 'Glazing & Envelope',
              badge: 'U 1.2 W/m²K',
              roomContext,
              dimensions: `${formatBoxSize(obj)} · Sill ${(wallDef.baseY + 0.72).toFixed(2)}m`,
              materialSpec:
                'Thermally broken anthracite aluminium frame · laminated acoustic inner pane · trickle vent',
              acousticOrDatum: `Rw 38 dB facade attenuation · Datum ${room?.level ?? '-0.700'}m`,
              hitPoint: pt,
            };
          }
          const span = Math.hypot(
            wallDef.end[0] - wallDef.start[0],
            wallDef.end[1] - wallDef.start[1]
          );
          const clearH = wallDef.topY - wallDef.baseY;
          return {
            title: wt.title,
            category: 'Partition / Structure',
            badge: wt.code,
            roomContext,
            dimensions: `${wt.thicknessMm} mm thick · ${span.toFixed(2)} m run · ${clearH.toFixed(2)} m height`,
            materialSpec: wt.spec,
            acousticOrDatum:
              wt.id === 'type2'
                ? 'Part E Acoustic Party Wall (≥ 45 dB DnT,w) · 60-min fire rating'
                : wt.id === 'type3'
                  ? '2.00 m partial-height acoustic bedroom privacy screen'
                  : wt.id === 'type4'
                    ? 'Tanking waterproof membrane + Rockwool RWA thermal liner'
                    : 'Internal stud partition · Datum 0.000m / -0.700m',
            hitPoint: pt,
          };
        }
      }

      const assetSlotAncestor = findAncestorPrefix(obj, 'AssetSlot_');
      if (assetSlotAncestor) {
        const assetResult = resolveAssetSlotResult(assetSlotAncestor, roomContext, pt);
        if (assetResult) return assetResult;
      }

      if (/^BedRug_/i.test(obj.name)) {
        const rugSpec = MASTER_ASSET_CATALOG.bedroom_area_rug;
        return {
          title: rugSpec.itemName,
          category: ASSET_CATEGORY_LABELS[rugSpec.category],
          badge: rugSpec.attribution,
          roomContext,
          dimensions: formatBoxSize(obj),
          materialSpec: rugSpec.materialNote,
          acousticOrDatum: `${rugSpec.unitBreakdown} · Grounded 1:1 metric scale`,
          hitPoint: pt,
        };
      }

      const furnAncestor = findAncestorPrefix(obj, 'Furn_');
      if (furnAncestor) {
        const fId = furnAncestor.name.slice('Furn_'.length);
        const fDef = LOWER_GF_FURNITURE.find((f) => f.id === fId);
        const labelMap: Record<string, { title: string; spec: string }> = {
          sofa: {
            title: 'Upholstered Lounge Sofa',
            spec: 'Bouclé weave upholstery · sculpted oak plinth · removable cushions',
          },
          dining_table: {
            title: '4-Seater Oak Dining Set',
            spec: 'Solid European oak veneer top · 4 curved-back dining chairs',
          },
          bed_double: {
            title: 'Double Bed & Upholstered Headboard',
            spec: 'Fluted navy velvet headboard · bedside tables · woven throw',
          },
          wardrobe: {
            title: 'Fitted Twin Wardrobe',
            spec: 'Full-height smoked oak carcass · brass edge pulls',
          },
          kitchen_counter: {
            title: 'Fitted L-Shape Kitchen Unit',
            spec: 'Matte navy slab doors · 30mm veined quartz worktop · induction hob & extractor',
          },
          bathtub: {
            title: 'Acrylic Panelled Bath & Shower Screen',
            spec: '1700 × 700 mm bath · toughened glass screen · thermostatic mixer',
          },
          vanity: {
            title: 'Wall-Hung Vanity & Basin',
            spec: 'Ceramic basin · chrome mixer · illuminated recessed mirror',
          },
          toilet: {
            title: 'Close-Coupled WC Suite',
            spec: 'Rimless vitreous china pan · soft-close seat · dual-flush cistern',
          },
          coffee_table: {
            title: 'Circular Timber Coffee Table',
            spec: 'Turned dark oak pedestal base · 750 mm diameter top',
          },
          tv_console: {
            title: 'Media Console & Smart Display',
            spec: 'Lowline walnut credenza · wall-mounted 50" acoustic panel display',
          },
          rug: {
            title: 'Woven Area Rug',
            spec: 'Flatweave wool blend · acoustic footstep softening over oak planks',
          },
        };
        const info = (fDef && labelMap[fDef.kind]) || {
          title: `Interior Fixture (${fDef?.kind ?? 'Joinery'})`,
          spec: 'Custom architectural FF&E assembly matched to Howard & Seddon layout',
        };
        return {
          title: info.title,
          category: 'FF&E / Joinery',
          badge: room?.unit.toUpperCase() ?? 'LGF',
          roomContext,
          dimensions: formatBoxSize(furnAncestor),
          materialSpec: info.spec,
          acousticOrDatum: `Floor Datum ${room?.level ?? '-0.700'} m · Clear ceiling ${room?.level === '0.000' ? '2.45 m' : '3.15 m'}`,
          hitPoint: pt,
        };
      }

      if (obj.name.startsWith('Door_')) {
        return {
          title: `Internal Timber Door (${obj.name.replace('Door_', '')})`,
          category: 'Doors & Ironmongery',
          badge: obj.userData.doorIdx !== undefined ? 'Hinged' : undefined,
          roomContext,
          dimensions: formatBoxSize(obj),
          materialSpec: 'Solid-core smoked oak leaf · satin brass lever handle · architrave frame',
          acousticOrDatum: 'Clear opening ≥ 800 mm · 30-min fire/smoke option at unit entry',
          hitPoint: pt,
        };
      }

      const stairAncestor = findAncestorPrefix(obj, 'stair_');
      if (stairAncestor) {
        return {
          title: 'Split-Level 4-Step Staircase',
          category: 'Vertical Circulation',
          badge: '4 Risers',
          roomContext,
          dimensions: '700 mm total rise (4 × 175 mm risers) · 260 mm oak treads',
          materialSpec: 'Engineered oak nosings · white painted risers · brushed steel handrail',
          acousticOrDatum: 'Connects Level 0.000 m lobby down to Level -0.700 m living zone',
          hitPoint: pt,
        };
      }

      const isBathFloor = /Bath/i.test(obj.name) || /Corridor/i.test(obj.name);
      return {
        title: isBathFloor ? 'Porcelain Floor Tile Finish' : 'Engineered Oak Plank Floor',
        category: 'Floor Build-Up',
        badge: room ? `${room.level} m` : '0.000 m',
        roomContext,
        dimensions:
          room?.level === '-0.700'
            ? 'Clear floor-to-ceiling height: 3.15 m'
            : 'Clear floor-to-ceiling height: 2.45 m',
        materialSpec: isBathFloor
          ? '600 × 600 mm slip-resistant matt porcelain tile over tanked screed'
          : '14 mm brushed European oak plank over acoustic resilient underlay & screed',
        acousticOrDatum: 'Acoustic impact insulation ≥ 19 dB ΔLw · Building datum verified',
        hitPoint: pt,
      };
    }

    // ─── TWO BED APARTMENT (GLB MESHES) ───
    const room = findTwoBedRoomAt(hit.point.x, hit.point.z);
    const roomContext = room
      ? `Two Bed Apt 02/03 · ${room.name} (${room.areaSqm.toFixed(1)} m²)`
      : 'Two Bed Apartment · Typical Ground / Upper Floor';

    const assetSlotAncestor = findAncestorPrefix(obj, 'AssetSlot_');
    if (assetSlotAncestor) {
      const assetResult = resolveAssetSlotResult(assetSlotAncestor, roomContext, pt);
      if (assetResult) return assetResult;
    }

    const meshMat = obj instanceof THREE.Mesh ? obj.material : undefined;
    const mat = !Array.isArray(meshMat) ? meshMat : undefined;
    const matName = mat?.name || '';
    const meshName = obj.name || '';

    if (obj.userData.doorIdx !== undefined || /^Door_/i.test(meshName)) {
      return {
        title:
          meshName === 'Door_entrance'
            ? 'Apartment Entrance Door'
            : meshName === 'Door_bath'
              ? 'Bathroom Door'
              : 'Utility / Storage Door',
        category: 'Doors & Ironmongery',
        badge: 'Interactive',
        roomContext,
        dimensions: formatBoxSize(obj),
        materialSpec: 'Flush timber door leaf · satin metal lever ironmongery · perimeter seal',
        acousticOrDatum:
          meshName === 'Door_entrance'
            ? 'FD30S fire & acoustic entrance door · clear height 2.09 m'
            : 'Internal solid-core door · 2.09 m leaf height',
        hitPoint: pt,
      };
    }

    if (/window/i.test(meshName) || /glass/i.test(matName)) {
      return {
        title: 'Double-Glazed Casement Window',
        category: 'Glazing & Envelope',
        badge: 'U 1.2 W/m²K',
        roomContext,
        dimensions: formatBoxSize(obj),
        materialSpec: 'Powder-coated aluminium frame · low-E argon-filled double glazing',
        acousticOrDatum: `Typical Floor · Ceiling height ${room?.ceilingHeightM.toFixed(2) ?? '2.75'} m`,
        hitPoint: pt,
      };
    }

    if (/velvet/i.test(matName)) {
      return {
        title: 'Velvet Accent Armchair / Headboard',
        category: 'FF&E Upholstery',
        roomContext,
        dimensions: formatBoxSize(obj),
        materialSpec: 'Deep midnight-blue cotton velvet · piped seam tailoring · timber legs',
        acousticOrDatum: room?.finishSpec ?? 'Barclay House Two Bed interior palette',
        hitPoint: pt,
      };
    }

    if (/boucle/i.test(matName)) {
      return {
        title: 'Bouclé Lounge Sofa',
        category: 'FF&E Upholstery',
        roomContext,
        dimensions: formatBoxSize(obj),
        materialSpec: 'Warm oatmeal textured bouclé fabric · deep seat cushions',
        acousticOrDatum: room?.finishSpec ?? 'Living & Dining open-plan zone',
        hitPoint: pt,
      };
    }

    if (/TV_screen/i.test(matName)) {
      return {
        title: 'Living Area Media Display',
        category: 'Electrical & AV',
        roomContext,
        dimensions: formatBoxSize(obj),
        materialSpec: 'Anti-glare 55" 4K display · concealed power & data spur behind unit',
        acousticOrDatum: 'Mounted on living/hallway acoustic partition wall',
        hitPoint: pt,
      };
    }

    if (/oak|Floor_light/i.test(matName) || hit.point.y < 0.08) {
      return {
        title: room?.id === 'bath' ? 'Bathroom Porcelain Tile' : 'Engineered Oak Floor',
        category: 'Floor Finish',
        badge: room ? `${room.areaSqm.toFixed(1)} m²` : '63.0 m²',
        roomContext,
        dimensions: `Clear height: ${room?.ceilingHeightM.toFixed(2) ?? '2.75'} m · 3.663 m slab-to-slab`,
        materialSpec:
          room?.finishSpec ?? 'Brushed European oak plank flooring over acoustic underlay',
        acousticOrDatum: 'Ground/Typical Level · 63.0 m² total NIA (2B3P)',
        hitPoint: pt,
      };
    }

    const isVerticalWall = hit.face ? Math.abs(hit.face.normal.y) < 0.35 : false;
    return {
      title: isVerticalWall ? 'Painted Plasterboard Partition' : 'Interior Architectural Surface',
      category: isVerticalWall ? 'Wall & Finish' : 'Interior Surface',
      badge: room?.shortName,
      roomContext,
      dimensions: `Elevation Y = ${pt[1].toFixed(2)} m · Clear ceiling ${room?.ceilingHeightM.toFixed(2) ?? '2.75'} m`,
      materialSpec:
        room?.finishSpec ??
        'Skimmed Gyproc plasterboard finish in warm architectural off-white',
      acousticOrDatum: 'Ground/Typical floor · 3.663 m floor-to-floor (Howard & Seddon E05)',
      hitPoint: pt,
    };
  }

  return null;
}
