import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  DoorOpen,
  Dumbbell,
  Eye,
  EyeOff,
  Film,
  Footprints,
  Globe,
  GraduationCap,
  Info,
  Layers,
  Map as MapIcon,
  MapPin,
  Moon,
  Pause,
  Play,
  Ruler,
  Scissors,
  Search,
  Share2,
  ShoppingBasket,
  Sun,
  Sunrise,
  Sunset,
  TrainFront,
  X,
} from 'lucide-react';
import { ExploreFloatingPads } from './components/ExploreFloatingPads';
import {
  GoogleMap3DSurroundings,
  type Map3DCameraStats,
  type Map3DMotionVector,
  type Map3DNavCommand,
} from './components/GoogleMap3DSurroundings';
import { InternalSpacesDrawer } from './components/InternalSpacesDrawer';
import { LowerGfPlanModal } from './components/LowerGfPlanModal';
import { ThreeBarclayViewer } from './components/ThreeBarclayViewer';
import { ThreeLowerGfViewer } from './components/ThreeLowerGfViewer';
import { TwoBedPlanModal } from './components/TwoBedPlanModal';
import {
  BARCLAY_ORIGIN,
  EXTERIOR_PRESETS,
  INTERIOR_PRESETS,
  STUDENT_LANDMARKS,
  TIME_OF_DAY_PRESETS,
  buildWalkWaypointsFromRoute,
  type ExteriorPresetKey,
  type InteriorPresetKey,
  type LandmarkCategory,
  type ResolvedWalkingRoute,
  type RouteTravelMode,
  type TimeOfDayKey,
} from './data/barclayGeo';
import { GUIDED_TOUR_STOPS } from './data/guidedTour';
import {
  LOWER_GF_PRESETS,
  LOWER_GF_UNITS,
  type LowerGfPresetKey,
  type LowerGfUnitId,
} from './data/lowerGfPlan';
import {
  getLowerGfVisibleViewpoints,
  getSpaceById,
  getTwoBedViewpoints,
  type InteriorSpaceId,
} from './data/interiorSpaces';

type AppViewMode = 'map3d' | InteriorSpaceId;

interface InitialUrlState {
  viewMode: AppViewMode;
  timeOfDay: TimeOfDayKey;
  extPreset: ExteriorPresetKey;
  intPreset: InteriorPresetKey;
  walkMode: boolean;
  lgfUnit: LowerGfUnitId;
  lgfPreset: LowerGfPresetKey;
  lgfWalkMode: boolean;
  showWallTypes: boolean;
  sectionHeightM: number | null;
  solarHour: number | null;
}

function parseInitialUrlState(): InitialUrlState {
  const defaults: InitialUrlState = {
    viewMode: 'map3d',
    timeOfDay: 'noon',
    extPreset: 'street',
    intPreset: 'interior',
    walkMode: false,
    lgfUnit: 'all',
    lgfPreset: 'lgf_all',
    lgfWalkMode: false,
    showWallTypes: false,
    sectionHeightM: null,
    solarHour: null,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const q = new URLSearchParams(window.location.search);
    const space = q.get('space');
    if (space === 'map3d' || space === 'interior' || space === 'lowergf') {
      defaults.viewMode = space;
    }
    const tod = q.get('tod') as TimeOfDayKey | null;
    if (tod && tod in TIME_OF_DAY_PRESETS) {
      defaults.timeOfDay = tod;
    }
    const preset = q.get('preset');
    if (defaults.viewMode === 'map3d' && preset && preset in EXTERIOR_PRESETS) {
      defaults.extPreset = preset as ExteriorPresetKey;
    } else if (defaults.viewMode === 'interior' && preset && preset in INTERIOR_PRESETS) {
      defaults.intPreset = preset as InteriorPresetKey;
      defaults.walkMode = preset !== 'interior';
    } else if (defaults.viewMode === 'lowergf' && preset && preset in LOWER_GF_PRESETS) {
      const pKey = preset as LowerGfPresetKey;
      defaults.lgfPreset = pKey;
      defaults.lgfUnit = LOWER_GF_PRESETS[pKey].unit;
      defaults.lgfWalkMode =
        pKey !== 'lgf_all' &&
        pKey !== 'g13_overview' &&
        pKey !== 'g12_overview' &&
        pKey !== 'g11_overview';
    }
    const unit = q.get('unit') as LowerGfUnitId | null;
    if (unit && (unit === 'all' || unit === 'g13' || unit === 'g12' || unit === 'g11')) {
      defaults.lgfUnit = unit;
    }
    const walk = q.get('walk');
    if (walk === '1' || walk === '0') {
      if (defaults.viewMode === 'interior') defaults.walkMode = walk === '1';
      if (defaults.viewMode === 'lowergf') defaults.lgfWalkMode = walk === '1';
    }
    if (q.get('walls') === '1') {
      defaults.showWallTypes = true;
    }
    const cutStr = q.get('cut');
    if (cutStr !== null) {
      const n = Number(cutStr);
      if (Number.isFinite(n) && n >= -0.5 && n <= 3.2) {
        defaults.sectionHeightM = n;
      }
    }
    const sunStr = q.get('sun');
    if (sunStr !== null) {
      const h = Number(sunStr);
      if (Number.isFinite(h) && h >= 6 && h <= 23) {
        defaults.solarHour = h;
      }
    }
  } catch {
    // Ignore malformed query string
  }
  return defaults;
}

function detectMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const q = new URLSearchParams(window.location.search);
  if (q.get('lq') === '1') return true;
  if (q.get('lq') === '0') return false;
  return (
    /Android|iPhone|iPad|iPod|Mobi|Samsung/i.test(navigator.userAgent) ||
    Boolean(
      (navigator as Navigator & { deviceMemory?: number }).deviceMemory &&
        (navigator as Navigator & { deviceMemory?: number }).deviceMemory! <= 4
    ) ||
    (window.matchMedia('(pointer:coarse)').matches &&
      Math.min(window.screen.width, window.screen.height) <= 900)
  );
}

function CategoryIcon({ category }: { category: LandmarkCategory }) {
  switch (category) {
    case 'Transit':
      return <TrainFront className="h-3.5 w-3.5 text-sky-400" />;
    case 'Supermarket':
      return <ShoppingBasket className="h-3.5 w-3.5 text-orange-400" />;
    case 'Cinema':
      return <Film className="h-3.5 w-3.5 text-pink-400" />;
    case 'Gym':
      return <Dumbbell className="h-3.5 w-3.5 text-emerald-400" />;
    case 'University':
      return <GraduationCap className="h-3.5 w-3.5 text-violet-400" />;
  }
}

export default function App() {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';
  const isMobile = useMemo(() => detectMobileDevice(), []);

  // Mandatory Demo Key Quota Defense banner state
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const initialUrlState = useMemo(() => parseInitialUrlState(), []);

  const [viewMode, setViewMode] = useState<AppViewMode>(initialUrlState.viewMode);
  const [lastInteriorSpace, setLastInteriorSpace] = useState<InteriorSpaceId>(
    initialUrlState.viewMode === 'map3d' ? 'interior' : initialUrlState.viewMode
  );
  const [spacesDrawerOpen, setSpacesDrawerOpen] = useState(false);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayKey>(initialUrlState.timeOfDay);
  const [extPreset, setExtPreset] = useState<ExteriorPresetKey>(initialUrlState.extPreset);
  const [intPreset, setIntPreset] = useState<InteriorPresetKey>(initialUrlState.intPreset);
  const [presetNonce, setPresetNonce] = useState(0);
  const [walkMode, setWalkMode] = useState(initialUrlState.walkMode);

  // Lower Ground Floor (Howard & Seddon 12,982 / 4001 Rev A) state
  const [lgfUnit, setLgfUnit] = useState<LowerGfUnitId>(initialUrlState.lgfUnit);
  const [lgfPreset, setLgfPreset] = useState<LowerGfPresetKey>(initialUrlState.lgfPreset);
  const [lgfPresetNonce, setLgfPresetNonce] = useState(0);
  const [lgfWalkMode, setLgfWalkMode] = useState(initialUrlState.lgfWalkMode);
  const [measureMode, setMeasureMode] = useState(false);
  const [inspectMode, setInspectMode] = useState(false);
  const [sectionPanelOpen, setSectionPanelOpen] = useState(
    initialUrlState.sectionHeightM !== null || initialUrlState.solarHour !== null
  );
  const [sectionHeightM, setSectionHeightM] = useState<number | null>(
    initialUrlState.sectionHeightM
  );
  const [solarHour, setSolarHour] = useState<number | null>(initialUrlState.solarHour);
  const [showWallTypes, setShowWallTypes] = useState(initialUrlState.showWallTypes);
  const [lgfPlanOpen, setLgfPlanOpen] = useState(false);
  const [twoBedPlanOpen, setTwoBedPlanOpen] = useState(false);

  // Guided Building Tour & Share Toast state
  const [tourActive, setTourActive] = useState(false);
  const [tourPlaying, setTourPlaying] = useState(false);
  const [tourStepIdx, setTourStepIdx] = useState(0);
  const [shareCopied, setShareCopied] = useState(false);

  // Google Maps 3D state & Bird's-Eye Student Routes (Walk Mode / Drive Mode)
  const [mapStyleMode, setMapStyleMode] = useState<'hybrid' | 'satellite'>('hybrid');
  const [showBarclayPin, setShowBarclayPin] = useState(true);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [guideOpen, setGuideOpen] = useState(false);
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string | null>(null);
  const [routeTravelMode, setRouteTravelMode] = useState<RouteTravelMode>('WALKING');
  const [resolvedRoute, setResolvedRoute] = useState<ResolvedWalkingRoute | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [birdsEyeFlyActive, setBirdsEyeFlyActive] = useState(false);
  const [birdsEyeFlyPlaying, setBirdsEyeFlyPlaying] = useState(false);
  const [birdsEyeFlyStep, setBirdsEyeFlyStep] = useState(0);

  const [orbitActive, setOrbitActive] = useState(false);
  const [navCommand, setNavCommand] = useState<Map3DNavCommand | null>(null);
  const [camStats, setCamStats] = useState<Map3DCameraStats>({
    heading: 10,
    tilt: 62,
    range: 122,
  });

  // UI Chrome state — mobile starts clean/retracted; all panels retractable at all times
  const [lookOpen, setLookOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [moveOpen, setMoveOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false
  );
  const motionVectorRef = useRef<Map3DMotionVector>({
    panForward: 0,
    panRight: 0,
    dHeading: 0,
    dTilt: 0,
    zoomRate: 0,
  });
  const [motionActive, setMotionActive] = useState(false);

  const [routeCardOpen, setRouteCardOpen] = useState(true);
  const [dockOpen, setDockOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [infoOpen, setInfoOpen] = useState(false);

  const selectedLandmark = useMemo(
    () =>
      selectedLandmarkId
        ? STUDENT_LANDMARKS.find((l) => l.id === selectedLandmarkId) ?? null
        : null,
    [selectedLandmarkId]
  );

  const flyWaypoints = useMemo(
    () =>
      selectedLandmark ? buildWalkWaypointsFromRoute(selectedLandmark, resolvedRoute) : [],
    [selectedLandmark, resolvedRoute]
  );

  const dispatchMapNav = useCallback(
    (
      cmd:
        | { type: 'rotate'; delta: number }
        | { type: 'tilt'; delta: number }
        | { type: 'zoom'; factor: number }
        | { type: 'pan'; forward: number; right: number }
        | { type: 'birdseye' }
        | { type: 'orbit'; active: boolean }
        | { type: 'reset' }
    ) => {
      setNavCommand({ ...cmd, nonce: Date.now() + Math.random() });
    },
    []
  );

  const retractAllPanels = useCallback(() => {
    setLookOpen(false);
    setMoveOpen(false);
    setGuideOpen(false);
    setDockOpen(false);
    setInfoOpen(false);
    setSpacesDrawerOpen(false);
    setRouteCardOpen(false);
  }, []);

  const selectExteriorPreset = useCallback((k: ExteriorPresetKey) => {
    setBirdsEyeFlyActive(false);
    setBirdsEyeFlyPlaying(false);
    setSelectedLandmarkId(null);
    setExtPreset(k);
    setOrbitActive(false);
    setPresetNonce((n) => n + 1);
  }, []);

  const handleSelectLandmark = useCallback((id: string | null) => {
    setBirdsEyeFlyActive(false);
    setBirdsEyeFlyPlaying(false);
    setBirdsEyeFlyStep(0);
    setSelectedLandmarkId(id);
    setShowLandmarks(true);
    if (id) {
      // Auto-retract drawers & toolbars when viewing a student route so the 3D map stays uncluttered
      setGuideOpen(false);
      setLookOpen(false);
      setMoveOpen(false);
      setDockOpen(false);
      setInfoOpen(false);
      const isCompactViewport = typeof window !== 'undefined' && window.innerWidth < 768;
      setRouteCardOpen(!isCompactViewport);
    }
  }, []);

  const handleChooseRouteMode = useCallback((mode: RouteTravelMode) => {
    setRouteTravelMode(mode);
    setBirdsEyeFlyActive(false);
    setBirdsEyeFlyPlaying(false);
    setBirdsEyeFlyStep(0);
  }, []);

  const handleToggleBirdsEyeFly = useCallback(() => {
    if (!selectedLandmarkId) return;
    if (!birdsEyeFlyActive) {
      setOrbitActive(false);
      setBirdsEyeFlyStep(0);
      setBirdsEyeFlyActive(true);
      setBirdsEyeFlyPlaying(true);
      setGuideOpen(false);
      setLookOpen(false);
      setMoveOpen(false);
      setDockOpen(false);
      setInfoOpen(false);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setRouteCardOpen(false);
      }
    } else if (birdsEyeFlyStep >= flyWaypoints.length - 1) {
      setBirdsEyeFlyStep(0);
      setBirdsEyeFlyPlaying(true);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setRouteCardOpen(false);
      }
    } else {
      setBirdsEyeFlyPlaying((p) => !p);
    }
  }, [selectedLandmarkId, birdsEyeFlyActive, birdsEyeFlyStep, flyWaypoints.length]);

  const handleClearRoute = useCallback(() => {
    setBirdsEyeFlyActive(false);
    setBirdsEyeFlyPlaying(false);
    setBirdsEyeFlyStep(0);
    setSelectedLandmarkId(null);
  }, []);

  const handleRouteResolved = useCallback(
    (route: ResolvedWalkingRoute | null, loading: boolean) => {
      setResolvedRoute(route);
      setRouteLoading(loading);
    },
    []
  );

  const selectInteriorPreset = useCallback((k: InteriorPresetKey) => {
    setIntPreset(k);
    setWalkMode(k !== 'interior');
    setPresetNonce((n) => n + 1);
  }, []);

  const handleToggleWalk = useCallback(() => {
    if (!walkMode) {
      if (intPreset === 'interior') {
        selectInteriorPreset('i_living');
      } else {
        setWalkMode(true);
      }
    } else {
      selectInteriorPreset('interior');
    }
  }, [walkMode, intPreset, selectInteriorPreset]);

  const selectLgfPreset = useCallback((k: LowerGfPresetKey) => {
    const preset = LOWER_GF_PRESETS[k];
    const isOverview =
      k === 'lgf_all' || k === 'g13_overview' || k === 'g12_overview' || k === 'g11_overview';
    if (preset && preset.unit !== 'all') {
      setLgfUnit(preset.unit);
    }
    setLgfPreset(k);
    setLgfWalkMode(!isOverview);
    setLgfPresetNonce((n) => n + 1);
  }, []);

  const selectLgfUnit = useCallback(
    (unit: LowerGfUnitId) => {
      setLgfUnit(unit);
      const targetPreset: LowerGfPresetKey =
        unit === 'all'
          ? 'lgf_all'
          : unit === 'g13'
            ? 'g13_overview'
            : unit === 'g12'
              ? 'g12_overview'
              : 'g11_overview';
      setLgfPreset(targetPreset);
      setLgfWalkMode(false);
      setLgfPresetNonce((n) => n + 1);
    },
    []
  );

  const handleToggleLgfWalk = useCallback(() => {
    if (!lgfWalkMode) {
      const isOverview =
        lgfPreset === 'lgf_all' ||
        lgfPreset === 'g13_overview' ||
        lgfPreset === 'g12_overview' ||
        lgfPreset === 'g11_overview';
      if (isOverview) {
        const entryPreset: LowerGfPresetKey =
          lgfUnit === 'g11' ? 'g11_lounge' : lgfUnit === 'g12' ? 'g12_lounge' : 'g13_lounge';
        selectLgfPreset(entryPreset);
      } else {
        setLgfWalkMode(true);
      }
    } else {
      selectLgfUnit(lgfUnit);
    }
  }, [lgfWalkMode, lgfPreset, lgfUnit, selectLgfPreset, selectLgfUnit]);

  const activeInteriorSpaceDef = useMemo(
    () => getSpaceById(viewMode === 'map3d' ? lastInteriorSpace : viewMode),
    [viewMode, lastInteriorSpace]
  );

  const activeInteriorViewpoints = useMemo(() => {
    if (viewMode === 'interior') return getTwoBedViewpoints();
    if (viewMode === 'lowergf') return getLowerGfVisibleViewpoints(lgfUnit);
    return [];
  }, [viewMode, lgfUnit]);

  const activeViewpointIdx = useMemo(() => {
    if (!activeInteriorViewpoints.length) return -1;
    const targetKey = viewMode === 'interior' ? intPreset : lgfPreset;
    const idx = activeInteriorViewpoints.findIndex((vp) => vp.presetKey === targetKey);
    return idx >= 0 ? idx : 0;
  }, [activeInteriorViewpoints, viewMode, intPreset, lgfPreset]);

  const activeViewpoint =
    activeViewpointIdx >= 0 ? activeInteriorViewpoints[activeViewpointIdx] ?? null : null;

  const stepInteriorViewpoint = useCallback(
    (delta: -1 | 1) => {
      if (!activeInteriorViewpoints.length) return;
      const len = activeInteriorViewpoints.length;
      const nextIdx = (((activeViewpointIdx >= 0 ? activeViewpointIdx : 0) + delta) % len + len) % len;
      const nextVp = activeInteriorViewpoints[nextIdx];
      if (!nextVp) return;
      if (nextVp.spaceId === 'interior') {
        selectInteriorPreset(nextVp.presetKey as InteriorPresetKey);
      } else {
        selectLgfPreset(nextVp.presetKey as LowerGfPresetKey);
      }
    },
    [activeInteriorViewpoints, activeViewpointIdx, selectInteriorPreset, selectLgfPreset]
  );

  const toggleMeasureMode = useCallback((next?: boolean) => {
    setMeasureMode((prev) => {
      const target = typeof next === 'boolean' ? next : !prev;
      if (target) setInspectMode(false);
      return target;
    });
  }, []);

  const toggleInspectMode = useCallback((next?: boolean) => {
    setInspectMode((prev) => {
      const target = typeof next === 'boolean' ? next : !prev;
      if (target) setMeasureMode(false);
      return target;
    });
  }, []);

  const switchMode = useCallback((next: AppViewMode) => {
    setOrbitActive(false);
    setBirdsEyeFlyPlaying(false);
    setSpacesDrawerOpen(false);
    setMeasureMode(false);
    setInspectMode(false);
    setSectionPanelOpen(false);
    setSectionHeightM(null);
    setSolarHour(null);
    setViewMode(next);
    if (next === 'interior') {
      setLastInteriorSpace('interior');
      setIntPreset('interior');
      setWalkMode(false);
      setPresetNonce((n) => n + 1);
    } else if (next === 'lowergf') {
      setLastInteriorSpace('lowergf');
      setLgfUnit('all');
      setLgfPreset('lgf_all');
      setLgfWalkMode(false);
      setLgfPresetNonce((n) => n + 1);
    }
  }, []);

  const handleSelectTwoBedFromDrawer = useCallback((presetKey: InteriorPresetKey) => {
    setOrbitActive(false);
    setBirdsEyeFlyPlaying(false);
    setMeasureMode(false);
    setInspectMode(false);
    setTourActive(false);
    setTourPlaying(false);
    setViewMode('interior');
    setLastInteriorSpace('interior');
    setIntPreset(presetKey);
    setWalkMode(presetKey !== 'interior');
    setPresetNonce((n) => n + 1);
  }, []);

  const handleSelectLgfFromDrawer = useCallback(
    (presetKey: LowerGfPresetKey, unitId?: LowerGfUnitId) => {
      setOrbitActive(false);
      setBirdsEyeFlyPlaying(false);
      setMeasureMode(false);
      setInspectMode(false);
      setTourActive(false);
      setTourPlaying(false);
      setViewMode('lowergf');
      setLastInteriorSpace('lowergf');
      const preset = LOWER_GF_PRESETS[presetKey];
      const resolvedUnit: LowerGfUnitId =
        unitId ?? (preset?.unit && preset.unit !== 'all' ? preset.unit : 'all');
      const isOverview =
        presetKey === 'lgf_all' ||
        presetKey === 'g13_overview' ||
        presetKey === 'g12_overview' ||
        presetKey === 'g11_overview';
      setLgfUnit(resolvedUnit);
      setLgfPreset(presetKey);
      setLgfWalkMode(!isOverview);
      setLgfPresetNonce((n) => n + 1);
    },
    []
  );

  const handleOpenPlanFromDrawer = useCallback((spaceId: InteriorSpaceId) => {
    setOrbitActive(false);
    setBirdsEyeFlyPlaying(false);
    setMeasureMode(false);
    setInspectMode(false);
    setViewMode(spaceId);
    setLastInteriorSpace(spaceId);
    if (spaceId === 'lowergf') {
      setLgfPlanOpen(true);
    } else {
      setTwoBedPlanOpen(true);
    }
  }, []);

  const applyTourStop = useCallback((idx: number) => {
    const stop = GUIDED_TOUR_STOPS[idx];
    if (!stop) return;
    setTourStepIdx(idx);
    setMeasureMode(false);
    setInspectMode(false);
    setSpacesDrawerOpen(false);
    setInfoOpen(false);
    setGuideOpen(false);
    setBirdsEyeFlyActive(false);
    setBirdsEyeFlyPlaying(false);
    setSelectedLandmarkId(null);

    if (stop.viewMode === 'map3d') {
      setViewMode('map3d');
      setExtPreset(stop.extPreset ?? 'street');
      setOrbitActive(false);
      setPresetNonce((n) => n + 1);
    } else if (stop.viewMode === 'lowergf') {
      const pKey = stop.lgfPreset ?? 'lgf_all';
      const isOverview =
        pKey === 'lgf_all' ||
        pKey === 'g13_overview' ||
        pKey === 'g12_overview' ||
        pKey === 'g11_overview';
      setViewMode('lowergf');
      setLastInteriorSpace('lowergf');
      setLgfUnit(stop.lgfUnit ?? 'all');
      setLgfPreset(pKey);
      setLgfWalkMode(!isOverview);
      setLgfPresetNonce((n) => n + 1);
    } else {
      const pKey = stop.intPreset ?? 'interior';
      setViewMode('interior');
      setLastInteriorSpace('interior');
      setIntPreset(pKey);
      setWalkMode(pKey !== 'interior');
      setPresetNonce((n) => n + 1);
    }
  }, []);

  const handleToggleTour = useCallback(() => {
    if (!tourActive) {
      setTourActive(true);
      setTourPlaying(true);
      applyTourStop(0);
    } else {
      setTourActive(false);
      setTourPlaying(false);
    }
  }, [tourActive, applyTourStop]);

  useEffect(() => {
    if (!tourActive || !tourPlaying) return;
    const stop = GUIDED_TOUR_STOPS[tourStepIdx];
    const timer = window.setTimeout(() => {
      if (tourStepIdx < GUIDED_TOUR_STOPS.length - 1) {
        applyTourStop(tourStepIdx + 1);
      } else {
        setTourPlaying(false);
      }
    }, stop?.durationMs ?? 4000);
    return () => window.clearTimeout(timer);
  }, [tourActive, tourPlaying, tourStepIdx, applyTourStop]);

  const handleCopyShareLink = useCallback(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const q = url.searchParams;
    q.set('space', viewMode);
    q.set('tod', timeOfDay);
    if (viewMode === 'map3d') {
      q.set('preset', extPreset);
      q.delete('unit');
      q.delete('walk');
      q.delete('walls');
      q.delete('cut');
      q.delete('sun');
    } else if (viewMode === 'interior') {
      q.set('preset', intPreset);
      q.set('walk', walkMode ? '1' : '0');
      q.delete('unit');
      q.delete('walls');
    } else {
      q.set('unit', lgfUnit);
      q.set('preset', lgfPreset);
      q.set('walk', lgfWalkMode ? '1' : '0');
      if (showWallTypes) q.set('walls', '1');
      else q.delete('walls');
    }
    if (viewMode !== 'map3d') {
      if (sectionHeightM !== null) q.set('cut', sectionHeightM.toFixed(2));
      else q.delete('cut');
      if (solarHour !== null) q.set('sun', solarHour.toFixed(2));
      else q.delete('sun');
    }
    window.history.replaceState({}, '', url.toString());
    navigator.clipboard?.writeText(url.toString()).catch(() => {});
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 2200);
  }, [
    viewMode,
    timeOfDay,
    extPreset,
    intPreset,
    walkMode,
    lgfUnit,
    lgfPreset,
    lgfWalkMode,
    showWallTypes,
    sectionHeightM,
    solarHour,
  ]);

  const currentWaypoint =
    flyWaypoints[Math.max(0, Math.min(flyWaypoints.length - 1, birdsEyeFlyStep))] ?? null;

  const isDrive = routeTravelMode === 'DRIVING';
  const activeDuration =
    resolvedRoute?.landmarkId === selectedLandmark?.id &&
    resolvedRoute?.travelMode === routeTravelMode
      ? resolvedRoute.durationMinutes
      : isDrive
        ? Math.max(1, Math.round((selectedLandmark?.walkMinutes ?? 3) / 3))
        : (selectedLandmark?.walkMinutes ?? 0);
  const activeDistance =
    resolvedRoute?.landmarkId === selectedLandmark?.id &&
    resolvedRoute?.travelMode === routeTravelMode
      ? resolvedRoute.distanceMeters
      : (selectedLandmark?.distanceMeters ?? 0);

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Mandatory Demo Key Quota Defense Sticky Banner */}
      {quotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-950 underline hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Architectural Header Bar — ultra-slim single row on mobile phones */}
      <header className="z-30 flex items-center justify-between gap-1.5 border-b border-zinc-800/90 bg-zinc-950 px-2.5 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center border border-amber-500/40 bg-amber-500/10 text-amber-300 sm:h-7 sm:w-7">
            <Building2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <h1 className="truncate text-[11px] font-semibold tracking-wider text-white uppercase sm:text-sm">
                <span className="sm:hidden">Barclay</span>
                <span className="hidden sm:inline">Barclay House</span>
              </h1>
              <span className="hidden font-mono text-[11px] text-zinc-400 tabular-nums md:inline">
                35 Whitworth St West · M1 5NG
              </span>
            </div>
            <p className="hidden font-mono text-[10px] text-zinc-500 tabular-nums lg:block">
              {BARCLAY_ORIGIN.lat.toFixed(5)}° N, {Math.abs(BARCLAY_ORIGIN.lng).toFixed(5)}° W ·
              Rochdale Canal &amp; Manchester Context
            </p>
          </div>
        </div>

        {/* Primary View & Lighting Controls */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {/* Mobile: 1-tap Time-of-Day cycler keeps header single-row */}
          <button
            type="button"
            onClick={() => {
              const order: TimeOfDayKey[] = ['morning', 'noon', 'golden', 'night'];
              const next = order[(order.indexOf(timeOfDay) + 1) % order.length];
              setTimeOfDay(next);
            }}
            aria-label={`Lighting: ${TIME_OF_DAY_PRESETS[timeOfDay].label} (tap to switch)`}
            title={`Lighting: ${TIME_OF_DAY_PRESETS[timeOfDay].label} (tap to cycle)`}
            className={`flex h-7 items-center gap-1 border border-zinc-800 px-2 text-[11px] font-medium transition sm:hidden ${
              timeOfDay === 'night'
                ? 'bg-indigo-500 text-white'
                : 'bg-zinc-900 text-amber-200'
            }`}
          >
            {timeOfDay === 'morning' && <Sunrise className="h-3.5 w-3.5" />}
            {timeOfDay === 'noon' && <Sun className="h-3.5 w-3.5" />}
            {timeOfDay === 'golden' && <Sunset className="h-3.5 w-3.5" />}
            {timeOfDay === 'night' && <Moon className="h-3.5 w-3.5" />}
            <span>{TIME_OF_DAY_PRESETS[timeOfDay].shortLabel}</span>
          </button>

          {/* Desktop/Tablet: full 4-preset lighting bar */}
          <div
            role="group"
            aria-label="Time of day lighting"
            className="hidden border border-zinc-800 bg-zinc-900/90 p-0.5 sm:flex"
          >
            {(
              [
                { key: 'morning', Icon: Sunrise },
                { key: 'noon', Icon: Sun },
                { key: 'golden', Icon: Sunset },
                { key: 'night', Icon: Moon },
              ] as const
            ).map(({ key, Icon }) => {
              const preset = TIME_OF_DAY_PRESETS[key];
              const active = timeOfDay === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTimeOfDay(key)}
                  title={`${preset.label} lighting`}
                  aria-pressed={active}
                  className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium whitespace-nowrap transition ${
                    active
                      ? key === 'night'
                        ? 'bg-indigo-500 text-white'
                        : 'bg-amber-500/25 text-amber-200'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">{preset.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex border border-zinc-800 bg-zinc-900/90 p-0.5">
            <button
              type="button"
              onClick={() => switchMode('map3d')}
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium whitespace-nowrap transition sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                viewMode === 'map3d'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">Map</span>
              <span className="hidden sm:inline">Maps 3D</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (viewMode === 'map3d') {
                  switchMode(lastInteriorSpace);
                } else {
                  setSpacesDrawerOpen((v) => !v);
                }
              }}
              title={
                viewMode === 'map3d'
                  ? `Enter ${activeInteriorSpaceDef.name}`
                  : 'Browse floors, apartments & viewing points'
              }
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium whitespace-nowrap transition sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                viewMode !== 'map3d'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              {activeInteriorSpaceDef.id === 'lowergf' ? (
                <Layers className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <DoorOpen className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="sm:hidden">{activeInteriorSpaceDef.shortName}</span>
              <span className="hidden sm:inline">
                Interiors · {activeInteriorSpaceDef.shortName}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setInfoOpen(false);
                setSpacesDrawerOpen((v) => !v);
              }}
              aria-expanded={spacesDrawerOpen}
              aria-label="Browse all floors, spaces and viewing points"
              title="Browse all floors, spaces & viewing points"
              className={`flex items-center justify-center border-l border-zinc-800 px-1.5 py-1 transition ${
                spacesDrawerOpen
                  ? 'bg-amber-500/25 text-amber-200'
                  : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
              }`}
            >
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${spacesDrawerOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleTour}
            title={tourActive ? 'Stop guided building tour' : 'Start guided walkthrough tour'}
            className={`hidden items-center gap-1 border px-2 py-1 text-[11px] font-medium whitespace-nowrap transition md:flex ${
              tourActive
                ? 'border-amber-400 bg-amber-500 text-zinc-950'
                : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
            }`}
          >
            {tourActive ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 text-amber-400" />}
            <span>{tourActive ? 'Tour On' : 'Tour'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyShareLink}
            title="Copy shareable link to exact view & settings"
            className={`flex h-7 items-center gap-1 border px-2 text-[11px] font-medium whitespace-nowrap transition sm:h-8 ${
              shareCopied
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white'
            }`}
          >
            <Share2 className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{shareCopied ? 'Copied' : 'Share'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSpacesDrawerOpen(false);
              setInfoOpen((v) => !v);
            }}
            aria-label="Sources and floor plan"
            title="Sources, architecture notes & floor plan"
            className={`flex h-7 w-7 items-center justify-center border transition sm:h-8 sm:w-8 ${
              infoOpen
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white'
            }`}
          >
            <Info className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </header>

      {/* Main 3D Viewport */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {viewMode === 'map3d' ? (
          <GoogleMap3DSurroundings
            apiKey={apiKey}
            activePreset={extPreset}
            presetNonce={presetNonce}
            navCommand={navCommand}
            motionVectorRef={motionVectorRef}
            motionActive={motionActive}
            mapStyleMode={mapStyleMode}
            timeOfDay={timeOfDay}
            showBarclayPin={showBarclayPin}
            showLandmarks={showLandmarks}
            selectedLandmarkId={selectedLandmarkId}
            routeTravelMode={routeTravelMode}
            birdsEyeFlyActive={birdsEyeFlyActive}
            birdsEyeFlyPlaying={birdsEyeFlyPlaying}
            birdsEyeFlyStep={birdsEyeFlyStep}
            onCameraStatsChange={setCamStats}
            onOrbitStateChange={setOrbitActive}
            onSelectLandmark={handleSelectLandmark}
            onRouteResolved={handleRouteResolved}
            onBirdsEyeFlyStepChange={setBirdsEyeFlyStep}
            onBirdsEyeFlyPlayingChange={setBirdsEyeFlyPlaying}
            onEnterInterior={() => switchMode('interior')}
          />
        ) : viewMode === 'interior' ? (
          <ThreeBarclayViewer
            activePreset={intPreset}
            presetNonce={presetNonce}
            walkMode={walkMode}
            measureMode={measureMode}
            inspectMode={inspectMode}
            sectionPanelOpen={sectionPanelOpen}
            sectionHeightM={sectionHeightM}
            solarHour={solarHour}
            timeOfDay={timeOfDay}
            isMobile={isMobile}
            onWalkModeChange={setWalkMode}
            onMeasureModeChange={toggleMeasureMode}
            onInspectModeChange={toggleInspectMode}
            onSectionPanelOpenChange={setSectionPanelOpen}
            onSectionHeightChange={setSectionHeightM}
            onSolarHourChange={setSolarHour}
            onActivePresetChange={setIntPreset}
          />
        ) : (
          <ThreeLowerGfViewer
            activePreset={lgfPreset}
            presetNonce={lgfPresetNonce}
            walkMode={lgfWalkMode}
            measureMode={measureMode}
            inspectMode={inspectMode}
            sectionPanelOpen={sectionPanelOpen}
            sectionHeightM={sectionHeightM}
            solarHour={solarHour}
            timeOfDay={timeOfDay}
            showWallTypes={showWallTypes}
            isMobile={isMobile}
            onWalkModeChange={setLgfWalkMode}
            onMeasureModeChange={toggleMeasureMode}
            onInspectModeChange={toggleInspectMode}
            onSectionPanelOpenChange={setSectionPanelOpen}
            onSectionHeightChange={setSectionHeightM}
            onSolarHourChange={setSolarHour}
            onActivePresetChange={setLgfPreset}
          />
        )}

        {/* Split Draggable & Retractable Look + Move Pads (Google Maps 3D mode) */}
        {viewMode === 'map3d' && (
          <ExploreFloatingPads
            camStats={camStats}
            orbitActive={orbitActive}
            lookOpen={lookOpen}
            moveOpen={moveOpen}
            motionVectorRef={motionVectorRef}
            onLookOpenChange={setLookOpen}
            onMoveOpenChange={setMoveOpen}
            onToggleOrbit={() => {
              const next = !orbitActive;
              setOrbitActive(next);
              dispatchMapNav({ type: 'orbit', active: next });
            }}
            onDispatchNav={dispatchMapNav}
            onResetToBarclay={() => {
              setOrbitActive(false);
              handleClearRoute();
              setExtPreset('street');
              dispatchMapNav({ type: 'reset' });
            }}
            onMotionActiveChange={setMotionActive}
          />
        )}

        {/* Student Routes Drawer — Bird's-Eye View with Walk Mode & Drive Mode (retractable) */}
        {viewMode === 'map3d' && guideOpen && (
          <aside className="pointer-events-auto absolute top-3 left-3 z-30 flex max-h-[calc(100%-96px)] w-[min(325px,calc(100vw-24px))] flex-col border border-zinc-800 bg-zinc-950/95 shadow-2xl sm:max-h-[calc(100%-175px)]">
            <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
              <div>
                <div className="text-xs font-semibold text-white">Student Routes (Bird&apos;s-Eye)</div>
                <div className="text-[10px] text-zinc-400">
                  Tap a destination to view · panel auto-retracts
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Retract student routes"
                title="Retract Student Routes"
                className="flex items-center gap-1 border border-zinc-800 bg-zinc-900 px-2 py-1 text-[10px] text-zinc-300 hover:border-zinc-700 hover:text-white"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Hide</span>
              </button>
            </div>

            {/* Walk Mode / Drive Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 border-b border-zinc-800 bg-zinc-900/70 p-2">
              <button
                type="button"
                onClick={() => handleChooseRouteMode('WALKING')}
                aria-pressed={!isDrive}
                className={`flex items-center justify-center gap-1.5 border py-1.5 text-xs font-semibold transition ${
                  !isDrive
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                }`}
              >
                <Footprints className="h-3.5 w-3.5" />
                <span>Walk Mode</span>
              </button>
              <button
                type="button"
                onClick={() => handleChooseRouteMode('DRIVING')}
                aria-pressed={isDrive}
                className={`flex items-center justify-center gap-1.5 border py-1.5 text-xs font-semibold transition ${
                  isDrive
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                }`}
              >
                <Car className="h-3.5 w-3.5" />
                <span>Drive Mode</span>
              </button>
            </div>

            <div className="overflow-y-auto divide-y divide-zinc-800/80">
              {STUDENT_LANDMARKS.map((lm) => {
                const isSelected = selectedLandmarkId === lm.id;
                const matchedResolved =
                  resolvedRoute?.landmarkId === lm.id &&
                  resolvedRoute?.travelMode === routeTravelMode
                    ? resolvedRoute
                    : null;
                const estDriveMins = Math.max(1, Math.round(lm.walkMinutes / 3));
                const rowDist = matchedResolved ? matchedResolved.distanceMeters : lm.distanceMeters;
                const rowTimeLabel = matchedResolved
                  ? `${matchedResolved.durationMinutes} min ${isDrive ? 'drive' : 'walk'}`
                  : isDrive
                    ? `~${estDriveMins} min drive`
                    : `${lm.walkMinutes} min walk`;
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => handleSelectLandmark(lm.id)}
                    className={`block w-full p-2.5 text-left transition ${
                      isSelected
                        ? isDrive
                          ? 'bg-amber-950/35'
                          : 'bg-cyan-950/35'
                        : 'hover:bg-zinc-900/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <span className="mt-0.5 shrink-0">
                          <CategoryIcon category={lm.category} />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-white">{lm.name}</div>
                          <div className="font-mono text-[10px] text-zinc-400">
                            {lm.category} · {rowTimeLabel} ({rowDist}m)
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 border px-2 py-0.5 text-[10px] font-semibold ${
                          isSelected
                            ? isDrive
                              ? 'border-amber-400 bg-amber-400 text-zinc-950'
                              : 'border-cyan-400 bg-cyan-400 text-zinc-950'
                            : 'border-zinc-700 bg-zinc-900 text-zinc-300'
                        }`}
                      >
                        {isSelected ? 'Active' : 'View'}
                      </span>
                    </div>
                    <p className="mt-1.5 pl-5.5 text-[11px] leading-snug text-zinc-400">
                      {lm.studentTip}
                    </p>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Active Bird's-Eye Route Card (retractable into a tiny 1-line bar at any time) */}
        {viewMode === 'map3d' && selectedLandmark && (
          <div
            className={`pointer-events-auto absolute z-20 border bg-zinc-950/94 shadow-2xl transition-all ${
              lookOpen
                ? 'top-14 left-3 right-3 sm:top-3 sm:left-1/2 sm:right-auto sm:w-[min(470px,calc(100vw-350px))] sm:-translate-x-1/2'
                : 'top-3 left-3 right-[136px] sm:left-1/2 sm:right-auto sm:w-[min(470px,calc(100vw-240px))] sm:-translate-x-1/2'
            } ${isDrive ? 'border-amber-500/45' : 'border-cyan-500/45'} ${
              routeCardOpen ? 'px-3 py-2' : 'px-2 py-1.5'
            }`}
          >
            {!routeCardOpen ? (
              <div className="flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => setRouteCardOpen(true)}
                  className="flex min-w-0 flex-1 items-center gap-1 text-left"
                  title="Expand route options (Walk / Drive / Street steps)"
                >
                  {isDrive ? (
                    <Car className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  ) : (
                    <Footprints className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                  )}
                  <span className="truncate text-[11px] font-semibold text-white">
                    {selectedLandmark.shortName}
                  </span>
                  <span
                    className={`shrink-0 font-mono text-[10px] ${
                      isDrive ? 'text-amber-300' : 'text-cyan-300'
                    }`}
                  >
                    {birdsEyeFlyActive && flyWaypoints.length > 0
                      ? `${birdsEyeFlyStep + 1}/${flyWaypoints.length}`
                      : `${activeDuration}m`}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                </button>
                <button
                  type="button"
                  onClick={handleToggleBirdsEyeFly}
                  disabled={routeLoading || !flyWaypoints.length}
                  title={birdsEyeFlyPlaying ? 'Pause flyover' : 'Start bird\'s-eye flyover'}
                  aria-label={birdsEyeFlyPlaying ? 'Pause flyover' : 'Start flyover'}
                  className="flex h-6 shrink-0 items-center gap-1 border border-zinc-700 bg-zinc-900 px-1.5 text-[10px] font-medium text-zinc-200 hover:border-zinc-500 hover:text-white disabled:opacity-40"
                >
                  {birdsEyeFlyPlaying ? (
                    <Pause className="h-3 w-3" />
                  ) : (
                    <Play className="h-3 w-3" />
                  )}
                  <span>{birdsEyeFlyPlaying ? 'Pause' : 'Fly'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearRoute}
                  aria-label="Clear route"
                  className="flex h-6 w-6 shrink-0 items-center justify-center border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {isDrive ? (
                      <Car className="h-4 w-4 shrink-0 text-amber-400" />
                    ) : (
                      <Footprints className="h-4 w-4 shrink-0 text-cyan-400" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">
                        {selectedLandmark.name}
                      </div>
                      <div
                        className={`font-mono text-[10px] tabular-nums ${
                          isDrive ? 'text-amber-300' : 'text-cyan-300'
                        }`}
                      >
                        {routeLoading
                          ? `Calculating ${isDrive ? 'driving' : 'walking'} route…`
                          : `Bird's-Eye · ${activeDuration} min ${
                              isDrive ? 'drive' : 'walk'
                            } (${activeDistance}m)`}
                      </div>
                    </div>
                  </div>

                  <div className="flex w-full flex-wrap items-center gap-1 sm:w-auto">
                    {/* Inline Walk Mode / Drive Mode toggle */}
                    <button
                      type="button"
                      onClick={() => handleChooseRouteMode('WALKING')}
                      title="Walk Mode"
                      className={`flex h-7 items-center gap-1 border px-2 text-[11px] font-medium transition ${
                        !isDrive
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <Footprints className="h-3 w-3" />
                      <span>Walk</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleChooseRouteMode('DRIVING')}
                      title="Drive Mode"
                      className={`flex h-7 items-center gap-1 border px-2 text-[11px] font-medium transition ${
                        isDrive
                          ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <Car className="h-3 w-3" />
                      <span>Drive</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleBirdsEyeFly}
                      disabled={routeLoading || !flyWaypoints.length}
                      className="flex h-7 items-center gap-1 border border-zinc-700 bg-zinc-900 px-2 text-[11px] font-medium text-zinc-200 hover:border-zinc-500 hover:text-white disabled:opacity-40"
                    >
                      {birdsEyeFlyPlaying ? (
                        <>
                          <Pause className="h-3 w-3" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3" />
                          <span>Flyover</span>
                        </>
                      )}
                    </button>

                    {birdsEyeFlyActive && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setBirdsEyeFlyPlaying(false);
                            setBirdsEyeFlyStep((s) => Math.max(0, s - 1));
                          }}
                          disabled={birdsEyeFlyStep <= 0}
                          aria-label="Previous step"
                          className="flex h-7 w-7 items-center justify-center border border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 disabled:opacity-40"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBirdsEyeFlyPlaying(false);
                            setBirdsEyeFlyStep((s) =>
                              Math.min(Math.max(0, flyWaypoints.length - 1), s + 1)
                            );
                          }}
                          disabled={birdsEyeFlyStep >= flyWaypoints.length - 1}
                          aria-label="Next step"
                          className="flex h-7 w-7 items-center justify-center border border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 disabled:opacity-40"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setRouteCardOpen(false)}
                      aria-label="Retract route card"
                      title="Retract route card"
                      className="flex h-7 w-7 items-center justify-center border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white"
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={handleClearRoute}
                      aria-label="Close route"
                      className="flex h-7 items-center border border-zinc-800 bg-zinc-900 px-2 text-[11px] text-zinc-300 hover:text-white"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {birdsEyeFlyActive && currentWaypoint ? (
                  <div className="mt-1.5 border-t border-zinc-800/80 pt-1.5 text-[11px] text-zinc-300">
                    <span className="font-mono text-zinc-400">
                      [{birdsEyeFlyStep + 1}/{flyWaypoints.length}]
                    </span>{' '}
                    {currentWaypoint.note}
                  </div>
                ) : (
                  resolvedRoute &&
                  resolvedRoute.steps.length > 0 && (
                    <div className="mt-1.5 border-t border-zinc-800/80 pt-1.5 text-[11px] text-zinc-300">
                      Via: {resolvedRoute.steps[0].instructions}
                      {resolvedRoute.steps.length > 1
                        ? ` → ${resolvedRoute.steps[1].instructions}`
                        : ''}
                    </div>
                  )
                )}
              </>
            )}
          </div>
        )}

        {/* Sources, Heritage Notes & Floor Plan Slide-Over */}
        {infoOpen && (
          <aside className="absolute top-3 left-3 bottom-24 z-40 w-[min(370px,calc(100vw-24px))] overflow-y-auto border border-zinc-800 bg-zinc-950/95 p-4 text-xs leading-relaxed text-zinc-300 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <h2 className="text-sm font-semibold text-white">
                {viewMode === 'interior'
                  ? 'Two Bed Apartment — Barclay House'
                  : viewMode === 'lowergf'
                    ? 'Proposed Lower Ground Floor — 12,982 / 4001A'
                    : 'Barclay House · Student Neighbourhood'}
              </h2>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                className="p-1 text-zinc-400 hover:text-white"
                aria-label="Close panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {viewMode === 'map3d' ? (
              <div className="mt-3 space-y-2.5">
                <p>
                  <strong className="text-white">Barclay House &amp; Surroundings:</strong> Rendered
                  using Google Maps Photorealistic 3D so Barclay House, Whitworth Street West, First
                  Street, Deansgate viaduct, and Oxford Road appear in true 3D context.
                </p>
                <p>
                  <strong className="text-white">Bird&apos;s-Eye Student Routes:</strong> Open{' '}
                  <em>Student Routes</em> below or click any coloured landmark pin to preview real
                  street routes in <strong>Walk Mode</strong> or <strong>Drive Mode</strong> from an
                  elevated bird&apos;s-eye perspective.
                </p>
                <p className="font-mono text-[11px] text-zinc-400">
                  Origin: {BARCLAY_ORIGIN.lat}° N, {BARCLAY_ORIGIN.lng}° E · Street ODN 32.18 m.
                </p>
              </div>
            ) : viewMode === 'lowergf' ? (
              <div className="mt-3 space-y-2.5">
                <p>
                  <strong className="text-white">Proposed Lower Ground Floor:</strong> Modeled to
                  scale from Howard &amp; Seddon Drawing <code className="font-mono">12,982 / 4001 Rev A</code>{' '}
                  (05.11.2024, Scale 1:50 A1), featuring <code className="font-mono">LEVEL 0.000m</code>{' '}
                  south corridor lobbies stepping down 4 risers to <code className="font-mono">LEVEL -0.700m</code>{' '}
                  living spaces and <code className="font-mono">2.0m</code> acoustic screens.
                </p>
                <div className="divide-y divide-zinc-800/80 border border-zinc-800 bg-zinc-900/60 px-2.5 py-1 font-mono text-[11px] tabular-nums">
                  {LOWER_GF_UNITS.map((u) => (
                    <div key={u.id} className="flex items-center justify-between py-1">
                      <span className="text-zinc-200">
                        {u.label} · {u.occupancy}
                      </span>
                      <span className="text-amber-300">{u.areaSqm.toFixed(1)} m²</span>
                    </div>
                  ))}
                </div>
                <div className="pt-1">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-zinc-400">
                    <span>2D Floor Plan (Click to Open Interactive Sheet)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setInfoOpen(false);
                      setLgfPlanOpen(true);
                    }}
                    className="block w-full border border-zinc-800 bg-white p-1 transition hover:border-amber-400"
                  >
                    <img
                      src="/assets/aistudio/image_8341bce2.png"
                      alt="Barclay House Proposed Lower Ground Floor Plan"
                      referrerPolicy="no-referrer"
                      className="w-full"
                    />
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                <p>
                  <strong className="text-white">Walk Mode:</strong> Click <em>Walk</em> or pick any
                  room below to step inside at eye height. Drag to look around, move with{' '}
                  <code className="font-mono">WASD</code> / Arrow keys or the on-screen joystick,
                  and click any door (or press <code className="font-mono">E</code>) to swing it
                  open or closed.
                </p>
                <p>
                  <strong className="text-white">Sourced:</strong> 63 m² average, ground floor, 2
                  bedrooms + separate living. Floor-to-floor GF→1st 3.663 m (Howard &amp; Seddon
                  E05, 128804/FO/2020).
                </p>
                <p className="text-zinc-400">
                  Layout scaled from Rightmove Apt 02/03 marketing floor plan (approximate, no
                  printed room dimensions). Lighting baked in Blender Cycles.
                </p>
                <div className="pt-1">
                  <div className="mb-1.5 text-[11px] font-medium text-zinc-400">
                    Floor Plan (Click to Open Interactive CAD Sheet)
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setInfoOpen(false);
                      setTwoBedPlanOpen(true);
                    }}
                    className="block w-full border border-zinc-800 bg-white p-1 transition hover:border-amber-400"
                  >
                    <img
                      src="/apt02_fp.png"
                      alt="Barclay House Two Bed Apartment Floor Plan"
                      className="w-full"
                    />
                  </button>
                </div>
              </div>
            )}
          </aside>
        )}

        {/* Scalable Building Directory — Floors, Apartments & Room Viewing Points */}
        {spacesDrawerOpen && (
          <InternalSpacesDrawer
            activeViewMode={viewMode}
            activeIntPreset={intPreset}
            activeLgfUnit={lgfUnit}
            activeLgfPreset={lgfPreset}
            onSelectTwoBedViewpoint={handleSelectTwoBedFromDrawer}
            onSelectLgfViewpoint={handleSelectLgfFromDrawer}
            onOpenPlan={handleOpenPlanFromDrawer}
            onClose={() => setSpacesDrawerOpen(false)}
          />
        )}

        {/* Interactive 2D Floor Plan & Architect CAD Sheet Modal */}
        {viewMode === 'lowergf' && lgfPlanOpen && (
          <LowerGfPlanModal
            activePreset={lgfPreset}
            showWallTypes={showWallTypes}
            onToggleWallTypes={() => setShowWallTypes((v) => !v)}
            onSelectRoom={(presetKey) => selectLgfPreset(presetKey)}
            onClose={() => setLgfPlanOpen(false)}
          />
        )}

        {/* Interactive Two Bed Floor Plan & Area Schedule Modal */}
        {viewMode === 'interior' && twoBedPlanOpen && (
          <TwoBedPlanModal
            activePreset={intPreset}
            onSelectRoom={(presetKey) => selectInteriorPreset(presetKey)}
            onClose={() => setTwoBedPlanOpen(false)}
          />
        )}

        {/* Guided Building Tour Playback Bar */}
        {tourActive && (
          <div className="pointer-events-auto absolute top-3 left-1/2 z-30 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2 border border-amber-500/55 bg-zinc-950/95 px-3 py-1.5 shadow-2xl">
            <button
              type="button"
              onClick={() => applyTourStop(Math.max(0, tourStepIdx - 1))}
              disabled={tourStepIdx === 0}
              aria-label="Previous tour stop"
              className="flex h-6 w-6 items-center justify-center border border-zinc-800 bg-zinc-900 text-zinc-200 disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setTourPlaying((p) => !p)}
              aria-label={tourPlaying ? 'Pause guided tour' : 'Resume guided tour'}
              className="flex h-6 w-6 items-center justify-center border border-amber-400 bg-amber-500 text-zinc-950"
            >
              {tourPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={() =>
                applyTourStop((tourStepIdx + 1) % GUIDED_TOUR_STOPS.length)
              }
              aria-label="Next tour stop"
              className="flex h-6 w-6 items-center justify-center border border-zinc-800 bg-zinc-900 text-zinc-200"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <div className="min-w-0 px-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
                <span className="font-mono text-amber-300 tabular-nums">
                  {tourStepIdx + 1}/{GUIDED_TOUR_STOPS.length}
                </span>
                <span className="truncate">{GUIDED_TOUR_STOPS[tourStepIdx]?.title}</span>
              </div>
              <div className="hidden truncate text-[10px] text-zinc-400 sm:block">
                {GUIDED_TOUR_STOPS[tourStepIdx]?.subtitle}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setTourActive(false);
                setTourPlaying(false);
              }}
              aria-label="Exit guided tour"
              className="flex h-6 w-6 items-center justify-center border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Collapsible Bottom Architectural Control Dock — shrinks to a compact tab bar when retracted */}
        <div
          className={`pointer-events-none absolute right-0 bottom-9 left-0 z-30 flex flex-col px-3 sm:bottom-8 sm:items-center sm:px-6 ${
            dockOpen ? 'items-center' : 'items-end'
          }`}
        >
          {!dockOpen ? (
            <div className="pointer-events-auto flex items-center gap-1 border border-zinc-800 bg-zinc-950/95 p-1 shadow-2xl">
              {viewMode !== 'map3d' && activeInteriorViewpoints.length > 0 && (
                <div className="flex items-center border border-zinc-800 bg-zinc-900">
                  <button
                    type="button"
                    onClick={() => stepInteriorViewpoint(-1)}
                    aria-label="Previous viewing point"
                    title="Previous viewing point"
                    className="flex h-7 w-7 items-center justify-center text-zinc-300 hover:bg-zinc-800 hover:text-white"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDockOpen(true)}
                    className="flex h-7 max-w-[140px] items-center gap-1.5 border-x border-zinc-800 px-2 text-[11px] font-medium text-zinc-100 hover:bg-zinc-800"
                    title="Expand viewing points"
                  >
                    <span className="truncate">
                      {activeViewpoint?.shortLabel ?? activeInteriorSpaceDef.shortName}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-amber-300 tabular-nums">
                      {activeViewpointIdx + 1}/{activeInteriorViewpoints.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepInteriorViewpoint(1)}
                    aria-label="Next viewing point"
                    title="Next viewing point"
                    className="flex h-7 w-7 items-center justify-center text-zinc-300 hover:bg-zinc-800 hover:text-white"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {viewMode === 'map3d' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setDockOpen(true)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:bg-zinc-900 hover:text-white"
                  >
                    <Compass className="h-3.5 w-3.5 text-amber-400" />
                    <span>Controls</span>
                    <ChevronUp className="h-3.5 w-3.5 text-zinc-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuideOpen((o) => !o)}
                    className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      guideOpen || selectedLandmarkId
                        ? isDrive
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-cyan-500/50 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20'
                    }`}
                  >
                    {isDrive ? (
                      <Car className="h-3.5 w-3.5" />
                    ) : (
                      <Footprints className="h-3.5 w-3.5" />
                    )}
                    <span>{guideOpen ? 'Hide Routes' : 'Student Routes'}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setSpacesDrawerOpen(true)}
                    className="flex items-center gap-1 border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-zinc-700 hover:text-white"
                    title="Browse all floors & spaces"
                  >
                    <Layers className="h-3.5 w-3.5 text-amber-300" />
                    <span className="hidden sm:inline">Spaces</span>
                  </button>
                  {viewMode === 'lowergf' ? (
                    <>
                      <button
                        type="button"
                        onClick={handleToggleLgfWalk}
                        className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
                          lgfWalkMode
                            ? 'border-teal-400 bg-teal-600 text-white'
                            : 'border-teal-500/60 bg-teal-600/20 text-teal-200 hover:bg-teal-600/35'
                        }`}
                      >
                        <Footprints className="h-3.5 w-3.5" />
                        <span>{lgfWalkMode ? 'Exit Walk' : 'Walk'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleMeasureMode()}
                        aria-pressed={measureMode}
                        title="Measure distances & room areas (M)"
                        className={`flex items-center gap-1 border px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition ${
                          measureMode
                            ? 'border-amber-400 bg-amber-500 text-zinc-950'
                            : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
                        }`}
                      >
                        <Ruler className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Measure</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleInspectMode()}
                        aria-pressed={inspectMode}
                        title="Inspect wall build-up, dimensions & specs (I)"
                        className={`flex items-center gap-1 border px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition ${
                          inspectMode
                            ? 'border-sky-400 bg-sky-500 text-zinc-950'
                            : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
                        }`}
                      >
                        <Search className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Inspect</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSectionPanelOpen((o) => !o)}
                        aria-pressed={sectionPanelOpen || sectionHeightM !== null}
                        title="3D Section Cut & Daylight Sun Study"
                        className={`flex items-center gap-1 border px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition ${
                          sectionPanelOpen || sectionHeightM !== null
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
                        }`}
                      >
                        <Scissors className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setLgfPlanOpen(true)}
                        className="flex items-center gap-1 border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[11px] whitespace-nowrap text-zinc-200 hover:text-white"
                      >
                        <MapIcon className="h-3.5 w-3.5 text-amber-300" />
                        <span>2D Plan</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleToggleWalk}
                        className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
                          walkMode
                            ? 'border-teal-400 bg-teal-600 text-white'
                            : 'border-teal-500/60 bg-teal-600/20 text-teal-200 hover:bg-teal-600/35'
                        }`}
                      >
                        <Footprints className="h-3.5 w-3.5" />
                        <span>{walkMode ? 'Exit Walk' : 'Walk'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleMeasureMode()}
                        aria-pressed={measureMode}
                        title="Measure distances & room areas (M)"
                        className={`flex items-center gap-1 border px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition ${
                          measureMode
                            ? 'border-amber-400 bg-amber-500 text-zinc-950'
                            : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
                        }`}
                      >
                        <Ruler className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Measure</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleInspectMode()}
                        aria-pressed={inspectMode}
                        title="Inspect wall build-up, dimensions & specs (I)"
                        className={`flex items-center gap-1 border px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition ${
                          inspectMode
                            ? 'border-sky-400 bg-sky-500 text-zinc-950'
                            : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
                        }`}
                      >
                        <Search className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Inspect</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSectionPanelOpen((o) => !o)}
                        aria-pressed={sectionPanelOpen || sectionHeightM !== null}
                        title="3D Section Cut & Daylight Sun Study"
                        className={`flex items-center gap-1 border px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition ${
                          sectionPanelOpen || sectionHeightM !== null
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
                        }`}
                      >
                        <Scissors className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setTwoBedPlanOpen(true)}
                        className="flex items-center gap-1 border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[11px] whitespace-nowrap text-zinc-200 hover:text-white"
                      >
                        <MapIcon className="h-3.5 w-3.5 text-amber-300" />
                        <span>2D Plan</span>
                      </button>
                    </>
                  )}
                </>
              )}
              {selectedLandmark && !routeCardOpen && viewMode === 'map3d' && (
                <button
                  type="button"
                  onClick={() => setRouteCardOpen(true)}
                  className="flex items-center gap-1 border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[11px] text-zinc-300 hover:text-white"
                  title="Show active route bar"
                >
                  <Eye className="h-3 w-3" />
                  <span className="hidden sm:inline">Route</span>
                </button>
              )}
            </div>
          ) : (
            <div className="pointer-events-auto w-full max-w-5xl border border-zinc-800 bg-zinc-950/95 shadow-2xl">
              {/* Collapse & Viewing Point Stepper Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 px-3 py-1.5 text-[11px]">
                <div className="flex min-w-0 items-center gap-2 text-zinc-400">
                  <span className="flex items-center gap-1.5 truncate font-medium text-zinc-200">
                    <Compass className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span className="truncate">
                      {viewMode === 'interior'
                        ? `${activeInteriorSpaceDef.levelCode} · Two Bed Apartment`
                        : viewMode === 'lowergf'
                          ? `${activeInteriorSpaceDef.levelCode} · Lower Ground Floor`
                          : selectedLandmark
                            ? `Bird's-Eye ${isDrive ? 'Drive' : 'Walk'} · ${selectedLandmark.name} (${activeDuration} min)`
                            : 'Google Maps 3D · Barclay House & Surroundings'}
                    </span>
                  </span>
                  {viewMode !== 'map3d' && (
                    <button
                      type="button"
                      onClick={() => setSpacesDrawerOpen(true)}
                      className="hidden shrink-0 items-center gap-1 border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-amber-200 transition hover:border-amber-400/60 hover:text-white sm:flex"
                    >
                      <span>Switch Space</span>
                      <ChevronDown className="h-3 w-3" />
                    </button>
                  )}
                  {viewMode === 'map3d' && (
                    <span className="hidden font-mono text-[10px] text-zinc-400 tabular-nums sm:inline">
                      H {camStats.heading}° · T {camStats.tilt}° · R {camStats.range}m
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {viewMode !== 'map3d' && activeInteriorViewpoints.length > 0 && (
                    <div className="flex items-center border border-zinc-800 bg-zinc-900">
                      <button
                        type="button"
                        onClick={() => stepInteriorViewpoint(-1)}
                        aria-label="Previous viewing point"
                        className="flex h-6 w-6 items-center justify-center text-zinc-300 hover:bg-zinc-800 hover:text-white"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <span className="border-x border-zinc-800 px-2 font-mono text-[10px] text-zinc-200 tabular-nums">
                        {activeViewpoint?.shortLabel} · {activeViewpointIdx + 1}/
                        {activeInteriorViewpoints.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => stepInteriorViewpoint(1)}
                        aria-label="Next viewing point"
                        className="flex h-6 w-6 items-center justify-center text-zinc-300 hover:bg-zinc-800 hover:text-white"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                  {viewMode === 'map3d' && (
                    <button
                      type="button"
                      onClick={retractAllPanels}
                      title="Retract all floating tabs for a clear 3D view"
                      className="flex items-center gap-1 border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                    >
                      <EyeOff className="h-3 w-3" />
                      <span>Clear UI</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDockOpen(false)}
                    className="flex items-center gap-1 text-zinc-400 hover:text-white"
                  >
                    <span className="hidden sm:inline">Minimize</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Lower Ground Floor Unit Filter Strip */}
              {viewMode === 'lowergf' && (
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-zinc-800/70 bg-zinc-900/50 px-3 py-1.5">
                  <button
                    type="button"
                    onClick={() => selectLgfUnit('all')}
                    className={`shrink-0 border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition ${
                      lgfUnit === 'all'
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                    }`}
                  >
                    All Units · 173.5 m²
                  </button>
                  {LOWER_GF_UNITS.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => selectLgfUnit(u.id)}
                      className={`shrink-0 border px-2 py-0.5 font-mono text-[11px] whitespace-nowrap tabular-nums transition ${
                        lgfUnit === u.id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {u.label} · {u.occupancy} · {u.areaSqm.toFixed(1)}m²
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-2 px-3 py-2 lg:flex-row lg:items-center lg:justify-between">
                {/* Camera & Room Viewing Points */}
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-0.5">
                  {viewMode === 'map3d' ? (
                    (Object.keys(EXTERIOR_PRESETS) as ExteriorPresetKey[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => selectExteriorPreset(key)}
                        className={`shrink-0 border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition sm:py-1 ${
                          extPreset === key && !selectedLandmarkId
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white'
                        }`}
                      >
                        {EXTERIOR_PRESETS[key].label}
                      </button>
                    ))
                  ) : (
                    activeInteriorViewpoints.map((vp, idx) => {
                      const active =
                        vp.spaceId === 'interior'
                          ? intPreset === vp.presetKey
                          : lgfPreset === vp.presetKey;
                      const isOrbit = vp.cameraMode === 'orbit';
                      const prevVp = idx > 0 ? activeInteriorViewpoints[idx - 1] : null;
                      const showDivider = prevVp && prevVp.cameraMode !== vp.cameraMode;
                      return (
                        <div key={vp.id} className="flex shrink-0 items-center gap-1.5">
                          {showDivider && (
                            <span
                              aria-hidden="true"
                              className="mx-0.5 h-5 w-px shrink-0 bg-zinc-800"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (vp.spaceId === 'interior') {
                                selectInteriorPreset(vp.presetKey as InteriorPresetKey);
                              } else {
                                selectLgfPreset(vp.presetKey as LowerGfPresetKey);
                              }
                            }}
                            className={`flex shrink-0 items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition sm:py-1 ${
                              active
                                ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                                : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white'
                            }`}
                          >
                            {isOrbit ? (
                              <Compass
                                className={`h-3 w-3 shrink-0 ${active ? 'text-amber-300' : 'text-zinc-400'}`}
                              />
                            ) : (
                              <Footprints
                                className={`h-3 w-3 shrink-0 ${active ? 'text-teal-300' : 'text-zinc-500'}`}
                              />
                            )}
                            <span>{vp.shortLabel}</span>
                            {vp.spaceId === 'lowergf' &&
                              vp.cameraMode === 'walk' &&
                              vp.elevationLabel && (
                                <span className="hidden font-mono text-[10px] text-zinc-500 tabular-nums md:inline">
                                  {vp.elevationLabel}
                                </span>
                              )}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Mode-specific primary & secondary actions */}
                {viewMode === 'map3d' ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-zinc-800/80 pt-2 lg:border-t-0 lg:pt-0">
                    <button
                      type="button"
                      onClick={() => setGuideOpen((o) => !o)}
                      className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition sm:py-1 ${
                        guideOpen || selectedLandmarkId
                          ? isDrive
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-cyan-500/50 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20'
                      }`}
                    >
                      {isDrive ? (
                        <Car className="h-3.5 w-3.5" />
                      ) : (
                        <Footprints className="h-3.5 w-3.5" />
                      )}
                      <span>Student Routes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMapStyleMode((m) => (m === 'hybrid' ? 'satellite' : 'hybrid'))
                      }
                      className="border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs whitespace-nowrap text-zinc-200 hover:border-zinc-700 sm:py-1"
                    >
                      {mapStyleMode === 'hybrid' ? 'Labels: On' : 'Labels: Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBarclayPin((p) => !p)}
                      className={`flex items-center gap-1 border px-2.5 py-1.5 text-xs whitespace-nowrap transition sm:py-1 ${
                        showBarclayPin
                          ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                      }`}
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>Pin: {showBarclayPin ? 'On' : 'Off'}</span>
                    </button>
                  </div>
                ) : viewMode === 'lowergf' ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-zinc-800/80 pt-2 lg:border-t-0 lg:pt-0">
                    <button
                      type="button"
                      onClick={handleToggleLgfWalk}
                      className={`flex items-center gap-1.5 border px-3 py-1 text-xs font-semibold whitespace-nowrap transition ${
                        lgfWalkMode
                          ? 'border-teal-400 bg-teal-600 text-white'
                          : 'border-teal-500/60 bg-teal-600/20 text-teal-200 hover:bg-teal-600/35'
                      }`}
                    >
                      <Footprints className="h-3.5 w-3.5" />
                      <span>{lgfWalkMode ? 'Exit Walk' : 'Walk'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleMeasureMode()}
                      aria-pressed={measureMode}
                      title="Measure distances & room areas (M)"
                      className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                        measureMode
                          ? 'border-amber-400 bg-amber-500 text-zinc-950'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
                      }`}
                    >
                      <Ruler className="h-3.5 w-3.5" />
                      <span>Measure</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleInspectMode()}
                      aria-pressed={inspectMode}
                      title="Inspect wall build-up, dimensions & specs (I)"
                      className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                        inspectMode
                          ? 'border-sky-400 bg-sky-500 text-zinc-950'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
                      }`}
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>Inspect</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSectionPanelOpen((o) => !o)}
                      aria-pressed={sectionPanelOpen || sectionHeightM !== null}
                      title="3D Section Cut & Daylight Sun Study"
                      className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                        sectionPanelOpen || sectionHeightM !== null
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
                      }`}
                    >
                      <Scissors className="h-3.5 w-3.5" />
                      <span>Cut &amp; Sun</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowWallTypes((v) => !v)}
                      className={`flex items-center gap-1 border px-2.5 py-1 text-xs whitespace-nowrap transition ${
                        showWallTypes
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700'
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>Wall Types</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLgfPlanOpen(true)}
                      className="border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs whitespace-nowrap text-zinc-200 hover:border-zinc-700"
                    >
                      2D Plan &amp; CAD
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('map3d')}
                      className="border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs whitespace-nowrap text-zinc-300 hover:border-zinc-700 hover:text-white"
                    >
                      ← Maps 3D
                    </button>
                  </div>
                ) : (
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-zinc-800/80 pt-2 lg:border-t-0 lg:pt-0">
                    <button
                      type="button"
                      onClick={handleToggleWalk}
                      className={`flex items-center gap-1.5 border px-3 py-1 text-xs font-semibold whitespace-nowrap transition ${
                        walkMode
                          ? 'border-teal-400 bg-teal-600 text-white'
                          : 'border-teal-500/60 bg-teal-600/20 text-teal-200 hover:bg-teal-600/35'
                      }`}
                    >
                      <Footprints className="h-3.5 w-3.5" />
                      <span>{walkMode ? 'Exit Walk' : 'Walk'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleMeasureMode()}
                      aria-pressed={measureMode}
                      title="Measure distances & room areas (M)"
                      className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                        measureMode
                          ? 'border-amber-400 bg-amber-500 text-zinc-950'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
                      }`}
                    >
                      <Ruler className="h-3.5 w-3.5" />
                      <span>Measure</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleInspectMode()}
                      aria-pressed={inspectMode}
                      title="Inspect wall build-up, dimensions & specs (I)"
                      className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                        inspectMode
                          ? 'border-sky-400 bg-sky-500 text-zinc-950'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
                      }`}
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>Inspect</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSectionPanelOpen((o) => !o)}
                      aria-pressed={sectionPanelOpen || sectionHeightM !== null}
                      title="3D Section Cut & Daylight Sun Study"
                      className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                        sectionPanelOpen || sectionHeightM !== null
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
                      }`}
                    >
                      <Scissors className="h-3.5 w-3.5" />
                      <span>Cut &amp; Sun</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTwoBedPlanOpen(true)}
                      className="border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs whitespace-nowrap text-zinc-200 hover:border-zinc-700"
                    >
                      2D Plan &amp; Schedule
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('map3d')}
                      className="border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs whitespace-nowrap text-zinc-300 hover:border-zinc-700 hover:text-white"
                    >
                      ← Maps 3D
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
