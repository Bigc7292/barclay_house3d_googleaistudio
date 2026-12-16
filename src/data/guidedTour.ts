import type { ExteriorPresetKey, InteriorPresetKey } from './barclayGeo';
import type { LowerGfPresetKey, LowerGfUnitId } from './lowerGfPlan';

export interface GuidedTourStop {
  id: string;
  viewMode: 'map3d' | 'lowergf' | 'interior';
  title: string;
  subtitle: string;
  durationMs: number;
  extPreset?: ExteriorPresetKey;
  intPreset?: InteriorPresetKey;
  lgfPreset?: LowerGfPresetKey;
  lgfUnit?: LowerGfUnitId;
}

export const GUIDED_TOUR_STOPS: ReadonlyArray<GuidedTourStop> = [
  {
    id: 'tour_street',
    viewMode: 'map3d',
    extPreset: 'street',
    title: 'Whitworth St West Frontage',
    subtitle: 'Barclay House Grade II warehouse conversion in Manchester M1 5NG',
    durationMs: 3600,
  },
  {
    id: 'tour_canal',
    viewMode: 'map3d',
    extPreset: 'canal',
    title: 'Rochdale Canal Elevation',
    subtitle: 'North-facing canal towpath aspect & glazed lower ground floor bays',
    durationMs: 3800,
  },
  {
    id: 'tour_lgf_all',
    viewMode: 'lowergf',
    lgfUnit: 'all',
    lgfPreset: 'lgf_all',
    title: 'Lower Ground Floor Dollhouse',
    subtitle: 'Howard & Seddon 12,982 / 4001A · Units G.13, G.12 & G.11 (173.5 m²)',
    durationMs: 4200,
  },
  {
    id: 'tour_g13_lounge',
    viewMode: 'lowergf',
    lgfUnit: 'g13',
    lgfPreset: 'g13_lounge',
    title: 'Unit G.13 Sunken Lounge (-0.700m)',
    subtitle: 'Split-level living/dining with 3.15 m clear ceiling height & oak flooring',
    durationMs: 4000,
  },
  {
    id: 'tour_g12_lounge',
    viewMode: 'lowergf',
    lgfUnit: 'g12',
    lgfPreset: 'g12_lounge',
    title: 'Unit G.12 Open-Plan Living',
    subtitle: 'Dual 2.0 m acoustic bedroom screens & L-shape fitted kitchen',
    durationMs: 4000,
  },
  {
    id: 'tour_g11_lounge',
    viewMode: 'lowergf',
    lgfUnit: 'g11',
    lgfPreset: 'g11_lounge',
    title: 'Unit G.11 Canal Corner Lounge',
    subtitle: 'Angled north-east canal aspect 1-bedroom residence (50.8 m²)',
    durationMs: 4000,
  },
  {
    id: 'tour_twobed_overview',
    viewMode: 'interior',
    intPreset: 'interior',
    title: 'Two Bed Apartment Dollhouse',
    subtitle: 'Ground & typical floor 2B3P dual-aspect apartment (63.0 m² NIA)',
    durationMs: 4000,
  },
  {
    id: 'tour_twobed_living',
    viewMode: 'interior',
    intPreset: 'i_living',
    title: 'Two Bed Living & Dining',
    subtitle: 'Walk-inside lounge with bouclé seating & open kitchen connection',
    durationMs: 4000,
  },
  {
    id: 'tour_twobed_bed1',
    viewMode: 'interior',
    intPreset: 'i_bed1',
    title: 'Two Bed Principal Bedroom',
    subtitle: 'Quiet north-aspect bedroom · End of guided tour',
    durationMs: 4200,
  },
];
