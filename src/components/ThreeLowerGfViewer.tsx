import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  TIME_OF_DAY_PRESETS,
  type TimeOfDayKey,
} from '../data/barclayGeo';
import {
  LOWER_GF_PRESETS,
  WALL_TYPE_SPECS,
  lowerGfFloorYAt,
  type LowerGfPresetKey,
  type WallTypeId,
} from '../data/lowerGfPlan';
import { buildLowerGfScene, type LowerGfSceneResources } from '../three/buildLowerGfScene';
import { inspectAtNdc, type InspectSpecResult } from '../three/inspectSpecs';
import {
  MeasureTool3D,
  type MeasureLockMode,
  type MeasureSnapshot,
  type MeasureToolMode,
  type MeasureUnit,
} from '../three/measureTool';
import {
  attachClipPlaneToRoot,
  loadSavedMeasures,
  resolveSolarAngleAndKey,
  saveMeasures,
} from '../three/viewerHelpers';
import { InspectSpecCard } from './InspectSpecCard';
import { InteriorMiniMap } from './InteriorMiniMap';
import { MeasureHudOverlay } from './MeasureHudOverlay';
import { SectionSunPanel } from './SectionSunPanel';

const STORAGE_KEY_LGF_MEASURES = 'barclay_measures_lowergf_v1';

interface ThreeLowerGfViewerProps {
  activePreset: LowerGfPresetKey;
  presetNonce: number;
  walkMode: boolean;
  measureMode: boolean;
  inspectMode: boolean;
  sectionPanelOpen: boolean;
  sectionHeightM: number | null;
  solarHour: number | null;
  timeOfDay: TimeOfDayKey;
  showWallTypes: boolean;
  isMobile: boolean;
  onWalkModeChange: (walk: boolean) => void;
  onMeasureModeChange: (measure: boolean) => void;
  onInspectModeChange: (inspect: boolean) => void;
  onSectionPanelOpenChange: (open: boolean) => void;
  onSectionHeightChange: (heightM: number | null) => void;
  onSolarHourChange: (hour: number | null) => void;
  onActivePresetChange?: (preset: LowerGfPresetKey) => void;
}

const EYE_OFFSET_M = 1.55;

export function ThreeLowerGfViewer({
  activePreset,
  presetNonce,
  walkMode,
  measureMode,
  inspectMode,
  sectionPanelOpen,
  sectionHeightM,
  solarHour,
  timeOfDay,
  showWallTypes,
  isMobile,
  onWalkModeChange,
  onMeasureModeChange,
  onInspectModeChange,
  onSectionPanelOpenChange,
  onSectionHeightChange,
  onSolarHourChange,
  onActivePresetChange,
}: ThreeLowerGfViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const joyRingRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const labelDomMapRef = useRef<Map<string, HTMLElement>>(new Map());
  const miniMapMarkerRef = useRef<SVGGElement | null>(null);

  const [ready, setReady] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [doorHint, setDoorHint] = useState<string | null>(null);
  const [currentDatum, setCurrentDatum] = useState<'0.000' | '-0.700'>('-0.700');
  const [inspectSpec, setInspectSpec] = useState<InspectSpecResult | null>(null);
  const [measureToolMode, setMeasureToolMode] = useState<MeasureToolMode>('distance');
  const [measureLockMode, setMeasureLockMode] = useState<MeasureLockMode>('free');
  const [measureUnit, setMeasureUnit] = useState<MeasureUnit>('m');
  const [measureSnapCorners, setMeasureSnapCorners] = useState<boolean>(true);
  const [measureSnapshot, setMeasureSnapshot] = useState<MeasureSnapshot>({
    toolMode: 'distance',
    snapKind: null,
    hasPendingStart: false,
    pendingStart: null,
    livePreview: null,
    liveAreaPreview: null,
    segments: [],
    areas: [],
  });

  const callbacksRef = useRef({
    onWalkModeChange,
    onMeasureModeChange,
    onInspectModeChange,
    onActivePresetChange,
  });
  callbacksRef.current = {
    onWalkModeChange,
    onMeasureModeChange,
    onInspectModeChange,
    onActivePresetChange,
  };
  const timeOfDayRef = useRef<TimeOfDayKey>(timeOfDay);
  timeOfDayRef.current = timeOfDay;
  const solarHourRef = useRef<number | null>(solarHour);
  solarHourRef.current = solarHour;
  const sectionHeightRef = useRef<number | null>(sectionHeightM);
  sectionHeightRef.current = sectionHeightM;
  const showWallTypesRef = useRef<boolean>(showWallTypes);
  showWallTypesRef.current = showWallTypes;
  const activePresetRef = useRef<LowerGfPresetKey>(activePreset);
  activePresetRef.current = activePreset;
  const walkModeRef = useRef<boolean>(walkMode);
  walkModeRef.current = walkMode;
  const measureModeRef = useRef<boolean>(measureMode);
  measureModeRef.current = measureMode;
  const inspectModeRef = useRef<boolean>(inspectMode);
  inspectModeRef.current = inspectMode;
  const measureToolModeRef = useRef<MeasureToolMode>(measureToolMode);
  measureToolModeRef.current = measureToolMode;
  const measureLockModeRef = useRef<MeasureLockMode>(measureLockMode);
  measureLockModeRef.current = measureLockMode;
  const measureSnapCornersRef = useRef<boolean>(measureSnapCorners);
  measureSnapCornersRef.current = measureSnapCorners;

  const joyVectorRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const turnRateRef = useRef<number>(0);
  const sceneApiRef = useRef<{
    applyPreset: (k: LowerGfPresetKey) => void;
    setWalkMode: (on: boolean) => void;
    applyTimeOfDay: (tod: TimeOfDayKey, customHour: number | null) => void;
    setSectionHeight: (heightM: number | null) => void;
    setWallTypes: (on: boolean) => void;
    turnBy: (yawDeltaRad: number) => void;
    toggleNearestDoor: () => void;
    pokeWalk: () => void;
    setMeasureEnabled: (on: boolean) => void;
    setMeasureToolMode: (mode: MeasureToolMode) => void;
    setMeasureLockMode: (mode: MeasureLockMode) => void;
    setMeasureSnapCorners: (snap: boolean) => void;
    completeMeasureArea: () => void;
    undoMeasure: () => void;
    removeMeasureSegment: (id: string) => void;
    removeMeasureArea: (id: string) => void;
    clearMeasures: () => void;
    syncMeasureLabels: () => void;
  } | null>(null);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

    setReady(false);
    let disposed = false;
    let initRafId = 0;
    let cleanupFn: (() => void) | null = null;

    const initScene = () => {
      if (disposed) return;

      const probe = (() => {
        try {
          const c = document.createElement('canvas');
          const gl = c.getContext('webgl2') || c.getContext('webgl');
          if (!gl) return { hasWebGL: false, isSoftwareGl: true };
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
          const gpu = String(gl.getParameter(param));
          gl.getExtension('WEBGL_lose_context')?.loseContext();
          return {
            hasWebGL: true,
            isSoftwareGl: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
          };
        } catch {
          return { hasWebGL: false, isSoftwareGl: false };
        }
      })();

      if (!probe.hasWebGL) {
        if (!disposed) {
          setWebglError(
            'This browser or device does not have WebGL enabled, so the Lower Ground Floor 3D view cannot run.'
          );
        }
        return;
      }

      const isSoftwareGl = probe.isSoftwareGl;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isMobile && !isSoftwareGl,
          powerPreference: 'high-performance',
        });
      } catch (e) {
        if (!disposed) {
          setWebglError(
            `Could not start WebGL renderer (${e instanceof Error ? e.message : 'unknown error'}).`
          );
        }
        return;
      }

      let flying = false;
      let fp = false;
      let yaw = 0;
      let pitch = 0;
      let currentPreset: LowerGfPresetKey = activePresetRef.current;
      let rafId = 0;
      let animFrameFly = 0;
      let swTimerId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let cleaned = false;
      let sceneReady = false;

      const dprMax = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
      renderer.setPixelRatio(dprMax);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.84;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.localClippingEnabled = true;
      const clipPlane = new THREE.Plane(
        new THREE.Vector3(0, -1, 0),
        sectionHeightRef.current ?? 20
      );
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      host.appendChild(renderer.domElement);

      const onContextLost = (e: Event) => {
        e.preventDefault();
        if (!disposed) {
          setWebglError('3D graphics context was interrupted. Click Retry or switch tabs to restore.');
        }
      };
      const onContextRestored = () => {
        if (!disposed) {
          setWebglError(null);
          requestRender();
        }
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x18181b);
      const fog = new THREE.FogExp2(0x18181b, 0.011);
      scene.fog = fog;

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = 0.28;
      pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, 1, 0.03, 180);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.1;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 2.0;
    controls.maxDistance = 36;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 1.1;
    controls.panSpeed = 0.9;

    const hemi = new THREE.HemisphereLight(0xffdcb8, 0x8f7458, 0.38);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfff4e0, 1.25);
    sunLight.castShadow = !isSoftwareGl;
    const shadowRes = isMobile ? 512 : 1024;
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    sunLight.shadow.camera.left = -16;
    sunLight.shadow.camera.right = 16;
    sunLight.shadow.camera.top = 11;
    sunLight.shadow.camera.bottom = -11;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 54;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    sunLight.shadow.radius = 2.0;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0xdcebff, 0.28);
    fillLight.position.set(-4, 7, -14);
    fillLight.castShadow = false;
    scene.add(fillLight);

    const resources: LowerGfSceneResources = buildLowerGfScene({
      isMobile,
      isSoftwareGl,
      maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
      clipPlane,
      onTextureLoad: () => requestRender(),
      onAsyncAssetLoaded: () => requestRender(),
      isDisposed: () => disposed,
    });
    scene.add(resources.root);
    resources.setWallTypeOverlay(showWallTypesRef.current);
    attachClipPlaneToRoot(resources.root, clipPlane);

    let hydrationComplete = false;
    const measureTool = new MeasureTool3D({
      onChange: (snap) => {
        if (!disposed) {
          setMeasureSnapshot(snap);
          if (hydrationComplete) {
            saveMeasures(STORAGE_KEY_LGF_MEASURES, measureTool.exportState());
          }
        }
      },
      onRequestRender: () => requestRender(),
    });
    measureTool.setEnabled(measureModeRef.current);
    measureTool.setToolMode(measureToolModeRef.current);
    measureTool.setLockMode(measureLockModeRef.current);
    measureTool.setSnapCorners(measureSnapCornersRef.current);
    const savedMeasures = loadSavedMeasures(STORAGE_KEY_LGF_MEASURES);
    if (savedMeasures) measureTool.importState(savedMeasures);
    hydrationComplete = true;
    scene.add(measureTool.group);
    const measureTargets: THREE.Object3D[] = [resources.root];

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        cb();
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          swTimerId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          cb();
        }
      };
      swTimerId = window.setTimeout(poll, 2);
    };

    const fw = new THREE.Vector3();
    const rt = new THREE.Vector3();
    const mv = new THREE.Vector3();
    const mapDir = new THREE.Vector3();
    let velX = 0;
    let velZ = 0;
    let loopActive = false;
    let prevTime = performance.now();
    let lastReportedDatum: '0.000' | '-0.700' = '-0.700';

    const updateDatumBadge = () => {
      const fy = lowerGfFloorYAt(camera.position.x, camera.position.z);
      const next: '0.000' | '-0.700' = fy > -0.35 ? '0.000' : '-0.700';
      if (next !== lastReportedDatum) {
        lastReportedDatum = next;
        setCurrentDatum(next);
      }
    };

    const tickFrame = (now: number): boolean => {
      const rawDt = (now - prevTime) / 1000;
      prevTime = now;
      const dt = loopActive ? Math.min(0.14, Math.max(0.004, rawDt)) : 0.016;
      loopActive = true;
      let keepLooping = false;

      if (!flying) {
        if (fp) {
          if (turnRateRef.current !== 0) {
            yaw += turnRateRef.current * dt;
            camera.rotation.set(pitch, yaw, 0, 'YXZ');
            keepLooping = true;
          }

          camera.getWorldDirection(fw);
          fw.y = 0;
          fw.normalize();
          rt.set(-fw.z, 0, fw.x);
          mv.set(0, 0, 0);

          if (keys.KeyW || keys.ArrowUp) mv.add(fw);
          if (keys.KeyS || keys.ArrowDown) mv.sub(fw);
          if (keys.KeyD || keys.ArrowRight) mv.add(rt);
          if (keys.KeyA || keys.ArrowLeft) mv.sub(rt);

          const j = joyVectorRef.current;
          mv.addScaledVector(fw, -j.y).addScaledVector(rt, j.x);

          const rawMag = Math.min(1, mv.length());
          let targetVx = 0;
          let targetVz = 0;
          if (rawMag >= 0.03) {
            const sprintMult = keys.ShiftLeft || keys.ShiftRight ? 1.5 : 1.0;
            const easedMag = 0.48 + 0.52 * Math.pow(rawMag, 0.78);
            const speed = 3.6 * sprintMult * easedMag;
            mv.normalize();
            targetVx = mv.x * speed;
            targetVz = mv.z * speed;
          }

          const accelLambda = rawMag >= 0.03 ? 22 : 16;
          velX = THREE.MathUtils.damp(velX, targetVx, accelLambda, dt);
          velZ = THREE.MathUtils.damp(velZ, targetVz, accelLambda, dt);

          const speedSq = velX * velX + velZ * velZ;
          if (rawMag >= 0.03 || speedSq > 0.0004) {
            const stepX = velX * dt;
            const stepZ = velZ * dt;
            if (!blocked(stepX, 0)) {
              camera.position.x += stepX;
            } else if (!blocked(stepX * 0.45, 0)) {
              camera.position.x += stepX * 0.45;
              velX *= 0.4;
            } else {
              velX = 0;
            }
            if (!blocked(0, stepZ)) {
              camera.position.z += stepZ;
            } else if (!blocked(0, stepZ * 0.45)) {
              camera.position.z += stepZ * 0.45;
              velZ *= 0.4;
            } else {
              velZ = 0;
            }
            keepLooping = true;
          } else {
            velX = 0;
            velZ = 0;
          }

          // Split-level elevation damping between LEVEL 0.000 and LEVEL -0.700 across stairs
          const targetEyeY = lowerGfFloorYAt(camera.position.x, camera.position.z) + EYE_OFFSET_M;
          if (Math.abs(camera.position.y - targetEyeY) > 0.003) {
            camera.position.y = THREE.MathUtils.damp(camera.position.y, targetEyeY, 12, dt);
            keepLooping = true;
          } else {
            camera.position.y = targetEyeY;
          }
          updateDatumBadge();
        } else if (controls.enabled && controls.enableDamping) {
          velX = 0;
          velZ = 0;
          if (controls.update()) keepLooping = true;
        }
      } else {
        velX = 0;
        velZ = 0;
      }

      for (const door of resources.doors) {
        const tg = door.open ? door.openRotY : door.closedRotY;
        const diff = tg - door.curRotY;
        if (Math.abs(diff) > 0.002) {
          door.curRotY += diff * Math.min(1, dt * 6);
          door.pivot.rotation.y = door.curRotY;
          keepLooping = true;
        }
      }

      resources.canalNormalTex.offset.x = (now * 0.000018) % 1;
      resources.canalNormalTex.offset.y = (now * 0.000011) % 1;

      const isOverview =
        currentPreset === 'lgf_all' ||
        currentPreset === 'g13_overview' ||
        currentPreset === 'g12_overview' ||
        currentPreset === 'g11_overview';
      resources.ceilingMesh.visible = !(
        isOverview ||
        camera.position.y >= 2.05 ||
        sectionHeightRef.current !== null
      );

      renderer.render(scene, camera);
      measureTool.syncLabelPositions(
        camera,
        host.clientWidth,
        host.clientHeight,
        labelDomMapRef.current
      );

      // Update live corner mini-map marker without React re-renders
      const markerEl = miniMapMarkerRef.current;
      if (markerEl) {
        camera.getWorldDirection(mapDir);
        const mx = Math.max(-10.5, Math.min(10.8, fp ? camera.position.x : controls.target.x));
        const mz = Math.max(-6.5, Math.min(6.2, fp ? camera.position.z : controls.target.z));
        const deg = (Math.atan2(mapDir.x, -mapDir.z) * 180) / Math.PI;
        markerEl.setAttribute(
          'transform',
          `translate(${mx.toFixed(2)}, ${mz.toFixed(2)}) rotate(${deg.toFixed(1)})`
        );
      }

      return keepLooping;
    };

    const scheduleRenderFrame = (continuing: boolean) => {
      if (disposed || !sceneReady) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      if (!continuing && !loopActive) {
        prevTime = performance.now();
      }
      rafId = requestAnimationFrame((now) => {
        rafId = 0;
        if (disposed) {
          renderBusy = false;
          loopActive = false;
          return;
        }
        let needMore = false;
        try {
          needMore = tickFrame(now);
        } catch (err) {
          renderBusy = false;
          loopActive = false;
          if (!disposed) {
            setWebglError(
              `Lower Ground Floor 3D render error (${err instanceof Error ? err.message : 'unknown error'}).`
            );
          }
          return;
        }
        const done = () => {
          renderBusy = false;
          if (needMore || renderDirty) {
            const keepGoing = needMore;
            renderDirty = false;
            scheduleRenderFrame(keepGoing);
          } else {
            loopActive = false;
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const requestRender = () => {
      scheduleRenderFrame(false);
    };

    controls.addEventListener('change', requestRender);

    const lgfLightingProfiles: Record<
      TimeOfDayKey,
      {
        exposure: number;
        sun: number;
        hemi: number;
        fill: number;
        env: number;
        rect: number;
        rectColor: number;
        point: number;
        emissive: number;
        extLight: number;
        streetEmissive: number;
        streetPool: number;
        backdropScale: number;
      }
    > = {
      noon: {
        exposure: 0.84,
        sun: 1.25,
        hemi: 0.42,
        fill: 0.28,
        env: 0.3,
        rect: 0.75,
        rectColor: 0xe3efff,
        point: 1.1,
        emissive: 0.55,
        extLight: 0.0,
        streetEmissive: 0.0,
        streetPool: 0.0,
        backdropScale: 0.78,
      },
      morning: {
        exposure: 0.82,
        sun: 1.0,
        hemi: 0.38,
        fill: 0.26,
        env: 0.28,
        rect: 0.65,
        rectColor: 0xffe9cf,
        point: 2.2,
        emissive: 0.85,
        extLight: 0.0,
        streetEmissive: 0.0,
        streetPool: 0.0,
        backdropScale: 0.75,
      },
      golden: {
        exposure: 0.8,
        sun: 0.9,
        hemi: 0.34,
        fill: 0.22,
        env: 0.24,
        rect: 0.55,
        rectColor: 0xffcf99,
        point: 4.5,
        emissive: 1.35,
        extLight: 6.5,
        streetEmissive: 1.85,
        streetPool: 0.22,
        backdropScale: 0.74,
      },
      night: {
        exposure: 0.84,
        sun: 0.34,
        hemi: 0.24,
        fill: 0.14,
        env: 0.16,
        rect: 0.22,
        rectColor: 0x5c7ca8,
        point: 9.0,
        emissive: 2.25,
        extLight: 17.0,
        streetEmissive: 3.6,
        streetPool: 0.45,
        backdropScale: 0.44,
      },
    };

    const applyTimeOfDay = (todKey: TimeOfDayKey, customHour: number | null) => {
      const { effectiveKey, elevDeg, azimDeg } = resolveSolarAngleAndKey(todKey, customHour);
      const tod = TIME_OF_DAY_PRESETS[effectiveKey];
      const profile = lgfLightingProfiles[effectiveKey];
      const elev = (Math.max(10, elevDeg) * Math.PI) / 180;
      const azim = (azimDeg * Math.PI) / 180;
      const dist = 26;
      sunLight.position.set(
        Math.sin(azim) * Math.cos(elev) * dist,
        Math.sin(elev) * dist,
        -Math.cos(azim) * Math.cos(elev) * dist
      );
      sunLight.color.setHex(tod.sunColor);
      sunLight.intensity = profile.sun;

      hemi.color.setHex(tod.hemiSky);
      hemi.groundColor.setHex(tod.hemiGround);
      hemi.intensity = profile.hemi;

      scene.environmentIntensity = profile.env;
      (scene.background as THREE.Color).setHex(tod.sceneBg);
      fog.color.setHex(tod.sceneBg);
      renderer.toneMappingExposure = profile.exposure;

      fillLight.color.setHex(profile.rectColor);
      fillLight.intensity = profile.fill;

      for (const em of resources.emissiveMaterials) {
        em.emissiveIntensity = profile.emissive;
      }

      for (const sm of resources.streetLampMaterials) {
        sm.emissiveIntensity = profile.streetEmissive;
      }

      for (const sp of resources.streetPoolMaterials) {
        sp.opacity = profile.streetPool;
      }

      for (const pl of resources.pointLights) {
        pl.color.setHex(tod.pointColor);
        pl.intensity = profile.point;
      }

      for (const el of resources.exteriorLights) {
        el.intensity = profile.extLight;
      }

      for (const bd of resources.backdropMaterials) {
        bd.color.setHex(tod.backdropTint).multiplyScalar(profile.backdropScale);
      }
      requestRender();
    };

    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    const flyTo = (
      v: { p: readonly [number, number, number]; t: readonly [number, number, number]; f: number },
      dur: number,
      done?: () => void
    ) => {
      cancelAnimationFrame(animFrameFly);
      flying = true;
      controls.enabled = false;
      const p0 = camera.position.clone();
      const t0 = controls.target.clone();
      const f0 = camera.fov;
      const p1 = new THREE.Vector3().fromArray(v.p);
      const t1 = new THREE.Vector3().fromArray(v.t);
      const f1 = v.f;
      const st = performance.now();

      const step = () => {
        if (disposed) return;
        const k = Math.min(1, (performance.now() - st) / dur);
        const e = ease(k);
        camera.position.lerpVectors(p0, p1, e);
        controls.target.lerpVectors(t0, t1, e);
        camera.fov = f0 + (f1 - f0) * e;
        camera.updateProjectionMatrix();
        camera.lookAt(controls.target);
        requestRender();
        if (k < 1) {
          animFrameFly = requestAnimationFrame(step);
        } else {
          flying = false;
          requestRender();
          done?.();
        }
      };
      animFrameFly = requestAnimationFrame(step);
    };

    const syncEulerFromCamera = () => {
      const eul = new THREE.Euler(0, 0, 0, 'YXZ').setFromQuaternion(camera.quaternion);
      yaw = eul.y;
      pitch = Math.max(-1.3, Math.min(1.3, eul.x));
    };

    const enterFP = (notify = false) => {
      fp = true;
      controls.enabled = false;
      const targetEyeY = lowerGfFloorYAt(camera.position.x, camera.position.z) + EYE_OFFSET_M;
      camera.position.y = Math.min(camera.position.y, targetEyeY);
      syncEulerFromCamera();
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      updateDatumBadge();
      if (notify) callbacksRef.current.onWalkModeChange(true);
      requestRender();
    };

    const exitFP = (notify = false) => {
      fp = false;
      controls.enabled = true;
      if (notify) callbacksRef.current.onWalkModeChange(false);
      requestRender();
    };

    const applyPreset = (k: LowerGfPresetKey) => {
      currentPreset = k;
      const v = LOWER_GF_PRESETS[k];
      if (!v) return;

      const isDollhouse =
        k === 'lgf_all' || k === 'g13_overview' || k === 'g12_overview' || k === 'g11_overview';

      if (isDollhouse) {
        exitFP(true);
        flyTo(v, 640, () => {
          controls.enabled = true;
          controls.update();
          requestRender();
        });
        return;
      }

      if (fp) {
        const mid = {
          p: [
            (camera.position.x + v.p[0]) / 2,
            1.95,
            (camera.position.z + v.p[2]) / 2,
          ] as const,
          t: v.t,
          f: v.f,
        };
        fp = false;
        flyTo(mid, 280, () => {
          flyTo(v, 500, () => enterFP(true));
        });
      } else {
        flyTo(v, 640, () => enterFP(true));
      }
    };

    const setWalkModeImperative = (wantWalk: boolean) => {
      const isOverview =
        currentPreset === 'lgf_all' ||
        currentPreset === 'g13_overview' ||
        currentPreset === 'g12_overview' ||
        currentPreset === 'g11_overview';
      // Do not clobber an in-flight preset transition fired alongside state sync
      if (flying && ((wantWalk && !isOverview) || (!wantWalk && isOverview))) {
        return;
      }
      if (wantWalk === fp && !flying) return;
      if (wantWalk) {
        if (isOverview || camera.position.y > 2.05) {
          const fallbackRoom: LowerGfPresetKey =
            currentPreset === 'g11_overview'
              ? 'g11_lounge'
              : currentPreset === 'g12_overview'
                ? 'g12_lounge'
                : 'g13_lounge';
          currentPreset = fallbackRoom;
          callbacksRef.current.onActivePresetChange?.(fallbackRoom);
          flyTo(LOWER_GF_PRESETS[fallbackRoom], 620, () => enterFP(true));
        } else {
          enterFP(true);
        }
      } else {
        const unitOverview: LowerGfPresetKey =
          LOWER_GF_PRESETS[currentPreset]?.unit === 'g13'
            ? 'g13_overview'
            : LOWER_GF_PRESETS[currentPreset]?.unit === 'g12'
              ? 'g12_overview'
              : LOWER_GF_PRESETS[currentPreset]?.unit === 'g11'
                ? 'g11_overview'
                : 'lgf_all';
        currentPreset = unitOverview;
        callbacksRef.current.onActivePresetChange?.(unitOverview);
        exitFP(true);
        flyTo(LOWER_GF_PRESETS[unitOverview], 620, () => {
          controls.enabled = true;
          controls.update();
          requestRender();
        });
      }
    };

    // Hinged door toggle & visibility-aware horizontal collision helpers
    const isObjectVisible = (obj: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    };

    const doorRay = new THREE.Raycaster();
    const toggleDoorAt = (ndcX: number, ndcY: number, maxDist: number) => {
      if (!resources.doors.length) return false;
      doorRay.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
      const targets = resources.collidableMeshes.concat(resources.doors.map((d) => d.hitMesh));
      const hits = doorRay
        .intersectObjects(targets, false)
        .filter((h) => isObjectVisible(h.object));
      const first = hits[0];
      if (first && first.object.userData.doorIdx !== undefined && first.distance < maxDist) {
        const door = resources.doors[first.object.userData.doorIdx as number];
        if (door) {
          door.open = !door.open;
          requestRender();
          setDoorHint(`${door.def.label} door ${door.open ? 'opened' : 'closed'}`);
          window.setTimeout(() => setDoorHint(null), 1600);
          return true;
        }
      }
      return false;
    };

    // Horizontal raycast collision at ankle/knee and chest relative to current floor level
    const colRay = new THREE.Raycaster();
    const rayOrigin = new THREE.Vector3();
    const rayDir = new THREE.Vector3();
    const closedDoorCache: THREE.Object3D[] = [];
    const hasVisibleHit = (hits: THREE.Intersection[]): boolean => {
      for (let i = 0; i < hits.length; i++) {
        if (isObjectVisible(hits[i].object)) return true;
      }
      return false;
    };
    const blocked = (dx: number, dz: number): boolean => {
      const len = Math.hypot(dx, dz);
      if (len < 1e-5) return false;
      rayDir.set(dx / len, 0, dz / len);
      const floorY = lowerGfFloorYAt(camera.position.x, camera.position.z);
      closedDoorCache.length = 0;
      for (let i = 0; i < resources.doors.length; i++) {
        if (!resources.doors[i].open) closedDoorCache.push(resources.doors[i].hitMesh);
      }
      for (const relH of [0.45, 1.15]) {
        rayOrigin.set(camera.position.x, floorY + relH, camera.position.z);
        colRay.set(rayOrigin, rayDir);
        colRay.far = len + 0.2;
        if (hasVisibleHit(colRay.intersectObjects(resources.collidableMeshes, false))) return true;
        if (
          closedDoorCache.length > 0 &&
          hasVisibleHit(colRay.intersectObjects(closedDoorCache, false))
        ) {
          return true;
        }
      }
      return false;
    };

    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      keys[e.code] = true;
      if (e.code === 'KeyE' && fp && !measureModeRef.current && !inspectModeRef.current) {
        toggleDoorAt(0, 0, 2.8);
      } else if (e.code === 'KeyM') {
        callbacksRef.current.onMeasureModeChange(!measureModeRef.current);
      } else if (e.code === 'KeyI') {
        callbacksRef.current.onInspectModeChange(!inspectModeRef.current);
      } else if (e.code === 'Enter' && measureModeRef.current && measureToolModeRef.current === 'area') {
        measureTool.completeAreaPolygon();
      } else if (e.code === 'Escape') {
        if (measureModeRef.current) {
          if (!measureTool.cancelActive()) {
            measureTool.undoLast();
          }
        } else if (inspectModeRef.current) {
          callbacksRef.current.onInspectModeChange(false);
        }
      }
      if (fp) requestRender();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    const onWindowBlur = () => {
      for (const k of Object.keys(keys)) keys[k] = false;
      turnRateRef.current = 0;
      joyVectorRef.current = { x: 0, y: 0 };
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);

    const fpPts = new Map<number, [number, number]>();
    let dragStart: { x: number; y: number; id: number } | null = null;
    let pinch0 = 0;
    let fov0 = 70;
    let lastMeasureHoverAt = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragStart = { x: e.clientX, y: e.clientY, id: e.pointerId };
      if (fp) {
        fpPts.set(e.pointerId, [e.clientX, e.clientY]);
        renderer.domElement.setPointerCapture(e.pointerId);
        if (fpPts.size === 2) {
          const pts = [...fpPts.values()];
          pinch0 = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
          fov0 = camera.fov;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (measureModeRef.current && e.buttons === 0 && !flying && fpPts.size === 0) {
        const now = performance.now();
        if (now - lastMeasureHoverAt >= 28) {
          lastMeasureHoverAt = now;
          const r = renderer.domElement.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            measureTool.updateHover(
              ((e.clientX - r.left) / r.width) * 2 - 1,
              -((e.clientY - r.top) / r.height) * 2 + 1,
              camera,
              measureTargets,
              true
            );
          }
        }
      }

      if (!fp || !fpPts.has(e.pointerId)) return;
      const prev = fpPts.get(e.pointerId)!;
      if (fpPts.size === 1) {
        const s = (0.0062 * camera.fov) / 70;
        yaw += (e.clientX - prev[0]) * s;
        pitch = Math.max(-1.32, Math.min(1.32, pitch + (e.clientY - prev[1]) * s));
        camera.rotation.set(pitch, yaw, 0, 'YXZ');
        requestRender();
      }
      fpPts.set(e.pointerId, [e.clientX, e.clientY]);
      if (fpPts.size === 2 && pinch0 > 0) {
        const pts = [...fpPts.values()];
        const d = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
        camera.fov = Math.max(30, Math.min(95, (fov0 * pinch0) / d));
        camera.updateProjectionMatrix();
        requestRender();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (dragStart && dragStart.id === e.pointerId) {
        const dist = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
        if (dist < 6 && !flying) {
          const r = renderer.domElement.getBoundingClientRect();
          const ndcX = ((e.clientX - r.left) / r.width) * 2 - 1;
          const ndcY = -((e.clientY - r.top) / r.height) * 2 + 1;
          if (measureModeRef.current) {
            measureTool.handleClick(ndcX, ndcY, camera, measureTargets, true);
          } else if (inspectModeRef.current) {
            const spec = inspectAtNdc({
              space: 'lowergf',
              ndcX,
              ndcY,
              camera,
              targets: measureTargets,
            });
            setInspectSpec(spec);
          } else {
            toggleDoorAt(ndcX, ndcY, fp ? 3.5 : 42);
          }
        }
        dragStart = null;
      }
      if (fp) {
        fpPts.delete(e.pointerId);
        if (fpPts.size < 2) pinch0 = 0;
      }
    };

    const onPointerLeave = () => {
      if (measureModeRef.current) {
        measureTool.clearHover();
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!fp) return;
      e.preventDefault();
      camera.fov = Math.max(30, Math.min(95, camera.fov * (1 + Math.sign(e.deltaY) * 0.08)));
      camera.updateProjectionMatrix();
      requestRender();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const resize = () => {
      if (!host || disposed) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      requestRender();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    const initPreset = activePresetRef.current;
    const initCam = LOWER_GF_PRESETS[initPreset] || LOWER_GF_PRESETS.lgf_all;
    camera.position.fromArray(initCam.p);
    controls.target.fromArray(initCam.t);
    camera.fov = initCam.f;
    camera.updateProjectionMatrix();
    controls.update();

    const isInitOverview =
      initPreset === 'lgf_all' ||
      initPreset === 'g13_overview' ||
      initPreset === 'g12_overview' ||
      initPreset === 'g11_overview';
    if (walkModeRef.current || !isInitOverview) {
      if (isInitOverview && walkModeRef.current) {
        setWalkModeImperative(true);
      } else if (!isInitOverview) {
        enterFP(true);
      }
    }

    applyTimeOfDay(timeOfDayRef.current, solarHourRef.current);

    sceneApiRef.current = {
      applyPreset,
      setWalkMode: setWalkModeImperative,
      applyTimeOfDay,
      setSectionHeight: (heightM: number | null) => {
        clipPlane.constant = heightM ?? 20;
        requestRender();
      },
      setWallTypes: (on: boolean) => {
        resources.setWallTypeOverlay(on);
        requestRender();
      },
      turnBy: (yawDeltaRad: number) => {
        if (!fp) return;
        yaw += yawDeltaRad;
        camera.rotation.set(pitch, yaw, 0, 'YXZ');
        requestRender();
      },
      toggleNearestDoor: () => {
        if (fp) toggleDoorAt(0, 0, 3.2);
      },
      pokeWalk: () => {
        if (fp) requestRender();
      },
      setMeasureEnabled: (on: boolean) => {
        measureTool.setEnabled(on);
      },
      setMeasureToolMode: (mode: MeasureToolMode) => {
        measureTool.setToolMode(mode);
      },
      setMeasureLockMode: (mode: MeasureLockMode) => {
        measureTool.setLockMode(mode);
      },
      setMeasureSnapCorners: (snap: boolean) => {
        measureTool.setSnapCorners(snap);
      },
      completeMeasureArea: () => {
        measureTool.completeAreaPolygon();
      },
      undoMeasure: () => {
        measureTool.undoLast();
      },
      removeMeasureSegment: (id: string) => {
        measureTool.removeSegment(id);
      },
      removeMeasureArea: (id: string) => {
        measureTool.removeArea(id);
      },
      clearMeasures: () => {
        measureTool.clearAll();
      },
      syncMeasureLabels: () => {
        measureTool.syncLabelPositions(
          camera,
          host.clientWidth,
          host.clientHeight,
          labelDomMapRef.current
        );
      },
    };

    const cleanupScene = () => {
      if (cleaned) return;
      cleaned = true;
      cancelAnimationFrame(animFrameFly);
      if (rafId) cancelAnimationFrame(rafId);
      if (swTimerId) clearTimeout(swTimerId);
      controls.removeEventListener('change', requestRender);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      scene.remove(measureTool.group);
      measureTool.dispose();
      resources.dispose();
      envTarget.dispose();
      controls.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
    cleanupFn = cleanupScene;

    resources.setWallTypeOverlay(showWallTypesRef.current);
    applyTimeOfDay(timeOfDayRef.current, solarHourRef.current);

    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Non-fatal: first render will compile visible materials
      }
    }

    if (disposed) {
      cleanupScene();
      return;
    }

    sceneReady = true;
    setReady(true);
    requestRender();
    };

    initRafId = requestAnimationFrame(() => {
      try {
        initScene();
      } catch (err) {
        if (!disposed) {
          setWebglError(
            `Could not initialize Lower Ground Floor 3D scene (${err instanceof Error ? err.message : 'unknown error'}).`
          );
        }
      }
    });

    return () => {
      disposed = true;
      if (initRafId) cancelAnimationFrame(initRafId);
      cleanupFn?.();
    };
  }, [isMobile, retryNonce]);

  const didMountPresetRef = useRef(false);
  useEffect(() => {
    if (!didMountPresetRef.current) {
      didMountPresetRef.current = true;
      return;
    }
    sceneApiRef.current?.applyPreset(activePreset);
  }, [activePreset, presetNonce]);

  const didMountWalkRef = useRef(false);
  useEffect(() => {
    if (!didMountWalkRef.current) {
      didMountWalkRef.current = true;
      return;
    }
    sceneApiRef.current?.setWalkMode(walkMode);
  }, [walkMode]);

  useEffect(() => {
    sceneApiRef.current?.applyTimeOfDay(timeOfDay, solarHour);
  }, [timeOfDay, solarHour]);

  useEffect(() => {
    sceneApiRef.current?.setSectionHeight(sectionHeightM);
  }, [sectionHeightM]);

  useEffect(() => {
    if (!inspectMode) setInspectSpec(null);
  }, [inspectMode]);

  useEffect(() => {
    sceneApiRef.current?.setWallTypes(showWallTypes);
  }, [showWallTypes]);

  useEffect(() => {
    sceneApiRef.current?.setMeasureEnabled(measureMode);
    sceneApiRef.current?.syncMeasureLabels();
  }, [measureMode]);

  useEffect(() => {
    sceneApiRef.current?.setMeasureToolMode(measureToolMode);
    sceneApiRef.current?.syncMeasureLabels();
  }, [measureToolMode]);

  useEffect(() => {
    sceneApiRef.current?.setMeasureLockMode(measureLockMode);
    sceneApiRef.current?.syncMeasureLabels();
  }, [measureLockMode]);

  useEffect(() => {
    sceneApiRef.current?.setMeasureSnapCorners(measureSnapCorners);
  }, [measureSnapCorners]);

  useEffect(() => {
    sceneApiRef.current?.syncMeasureLabels();
  }, [measureSnapshot, measureUnit]);

  // Virtual walk joystick (touch & pointer)
  useEffect(() => {
    const ring = joyRingRef.current;
    const knob = joyKnobRef.current;
    if (!ring || !knob || !walkMode || !ready) {
      joyVectorRef.current = { x: 0, y: 0 };
      turnRateRef.current = 0;
      return;
    }

    const activeRadius = 30;
    const visualRadius = 34;
    let activeId: number | null = null;

    const updateStick = (e: PointerEvent) => {
      const rect = ring.getBoundingClientRect();
      const rawDx = e.clientX - (rect.left + rect.width / 2);
      const rawDy = e.clientY - (rect.top + rect.height / 2);
      const len = Math.hypot(rawDx, rawDy);
      const normScale = len > activeRadius ? activeRadius / len : 1;
      const visScale = len > visualRadius ? visualRadius / len : 1;
      joyVectorRef.current = {
        x: (rawDx * normScale) / activeRadius,
        y: (rawDy * normScale) / activeRadius,
      };
      knob.style.transform = `translate(${rawDx * visScale}px, ${rawDy * visScale}px)`;
      sceneApiRef.current?.pokeWalk();
    };

    const onDown = (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      activeId = e.pointerId;
      ring.setPointerCapture(e.pointerId);
      updateStick(e);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerId === activeId) updateStick(e);
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== activeId) return;
      activeId = null;
      if (ring.hasPointerCapture(e.pointerId)) {
        ring.releasePointerCapture(e.pointerId);
      }
      joyVectorRef.current = { x: 0, y: 0 };
      knob.style.transform = 'translate(0px, 0px)';
    };

    ring.addEventListener('pointerdown', onDown);
    ring.addEventListener('pointermove', onMove);
    ring.addEventListener('pointerup', onUp);
    ring.addEventListener('pointercancel', onUp);

    return () => {
      ring.removeEventListener('pointerdown', onDown);
      ring.removeEventListener('pointermove', onMove);
      ring.removeEventListener('pointerup', onUp);
      ring.removeEventListener('pointercancel', onUp);
      joyVectorRef.current = { x: 0, y: 0 };
    };
  }, [walkMode, ready]);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-zinc-950 p-6 text-center">
        <div className="max-w-md border border-zinc-800 bg-zinc-900 p-5 text-sm text-zinc-200">
          <div className="font-semibold text-red-400">WebGL Unavailable</div>
          <p className="mt-2 text-xs text-zinc-400">{webglError}</p>
          <button
            type="button"
            onClick={() => {
              setWebglError(null);
              setReady(false);
              setRetryNonce((n) => n + 1);
            }}
            className="mt-4 border border-amber-500/60 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/25"
          >
            Retry 3D View
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-zinc-950">
      <div
        ref={containerRef}
        className={`h-full w-full ${measureMode ? 'cursor-crosshair' : inspectMode ? 'cursor-help' : ''}`}
      />

      {!ready && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-950/85 px-6 text-center">
          <div className="text-xs font-medium tracking-wider text-zinc-200 uppercase">
            Building Lower Ground Floor CAD Scene…
          </div>
        </div>
      )}

      {/* Interactive Point-to-Point & Area Measurement Overlay */}
      {ready && (
        <MeasureHudOverlay
          measureMode={measureMode}
          toolMode={measureToolMode}
          lockMode={measureLockMode}
          unit={measureUnit}
          snapCorners={measureSnapCorners}
          snapshot={measureSnapshot}
          labelDomMapRef={labelDomMapRef}
          onToolModeChange={setMeasureToolMode}
          onLockModeChange={setMeasureLockMode}
          onUnitChange={setMeasureUnit}
          onSnapCornersChange={setMeasureSnapCorners}
          onCompleteArea={() => sceneApiRef.current?.completeMeasureArea()}
          onUndo={() => sceneApiRef.current?.undoMeasure()}
          onClearAll={() => sceneApiRef.current?.clearMeasures()}
          onRemoveSegment={(id) => sceneApiRef.current?.removeMeasureSegment(id)}
          onRemoveArea={(id) => sceneApiRef.current?.removeMeasureArea(id)}
          onExitMeasure={() => onMeasureModeChange(false)}
        />
      )}

      {/* Architectural Click-to-Inspect Card */}
      {ready && (
        <InspectSpecCard
          inspectMode={inspectMode}
          spec={inspectSpec}
          onClearSpec={() => setInspectSpec(null)}
          onExitInspect={() => onInspectModeChange(false)}
        />
      )}

      {/* 3D Section Cut & Solar Daylight Study Panel */}
      {ready && (
        <SectionSunPanel
          open={sectionPanelOpen}
          minCutM={-0.35}
          maxCutM={2.6}
          sectionHeightM={sectionHeightM}
          solarHour={solarHour}
          timeOfDay={timeOfDay}
          onSectionHeightChange={onSectionHeightChange}
          onSolarHourChange={onSolarHourChange}
          onClose={() => onSectionPanelOpenChange(false)}
        />
      )}

      {/* Live Corner Mini-Map */}
      {ready && (
        <InteriorMiniMap
          space="lowergf"
          activePreset={activePreset}
          markerDomRef={miniMapMarkerRef}
          onSelectLgfPreset={(preset) => {
            onActivePresetChange?.(preset);
            sceneApiRef.current?.applyPreset(preset);
          }}
        />
      )}

      {/* Split-level Walk Guidance & Live Datum Readout */}
      {walkMode && ready && !measureMode && !inspectMode && (
        <div className="pointer-events-none absolute top-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 border border-zinc-800 bg-zinc-950/92 px-3.5 py-1.5 text-[11px] text-zinc-300 shadow-lg">
          <span className="font-mono text-amber-300 tabular-nums">LEVEL {currentDatum}m</span>
          <span aria-hidden="true" className="text-zinc-600">
            ·
          </span>
          <span className="truncate">
            Drag to look · Joystick / WASD to walk stairs · Click door or E to swing
          </span>
        </div>
      )}

      {/* Optional Architectural Wall Type 1–4 Legend Overlay */}
      {showWallTypes && ready && (
        <div className="pointer-events-auto absolute top-4 left-4 z-20 max-w-[270px] border border-zinc-800 bg-zinc-950/92 p-3 text-[11px] shadow-xl">
          <div className="mb-2 font-semibold text-white">Wall Type Legend (12,982 / 4001A)</div>
          <div className="space-y-1.5">
            {(['type1', 'type2', 'type3', 'type4'] as WallTypeId[]).map((wt) => {
              const info = WALL_TYPE_SPECS[wt];
              return (
                <div key={wt} className="flex items-start gap-2">
                  <span
                    className="mt-0.5 h-3 w-3 shrink-0 border border-white/20"
                    style={{ backgroundColor: info.cssColor }}
                  />
                  <div className="min-w-0 leading-snug">
                    <span className="font-mono font-medium text-zinc-100 tabular-nums">
                      {info.code} ({info.thicknessMm}mm)
                    </span>
                    <div className="text-[10px] text-zinc-400">{info.title}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Door state toast */}
      {doorHint && (
        <div className="pointer-events-none absolute top-14 left-1/2 z-20 -translate-x-1/2 border border-amber-500/40 bg-zinc-950/95 px-3 py-1 text-xs font-medium text-amber-200 capitalize">
          {doorHint}
        </div>
      )}

      {/* Virtual Joystick + Turn & Door Controls in Walk Mode */}
      {walkMode && ready && (
        <div className="pointer-events-auto absolute bottom-28 left-4 z-20 flex items-end gap-2.5 sm:bottom-24 sm:left-5">
          <div
            ref={joyRingRef}
            aria-label="Walk joystick"
            className="relative flex h-24 w-24 touch-none items-center justify-center rounded-full border border-zinc-600/90 bg-zinc-950/85 shadow-xl select-none"
          >
            <div className="pointer-events-none absolute top-1/2 right-2.5 left-2.5 h-px bg-zinc-800" />
            <div className="pointer-events-none absolute top-2.5 bottom-2.5 left-1/2 w-px bg-zinc-800" />
            <div className="pointer-events-none absolute inset-2 rounded-full border border-dashed border-zinc-700/70" />
            <div
              ref={joyKnobRef}
              className="pointer-events-none h-9 w-9 rounded-full border border-amber-300/90 bg-amber-500/85 shadow-md"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex gap-1">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  e.currentTarget.dataset.downAt = String(performance.now());
                  turnRateRef.current = 2.4;
                  sceneApiRef.current?.pokeWalk();
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  const heldMs = performance.now() - Number(e.currentTarget.dataset.downAt || 0);
                  turnRateRef.current = 0;
                  if (heldMs < 160) sceneApiRef.current?.turnBy(0.32);
                }}
                onPointerCancel={() => {
                  turnRateRef.current = 0;
                }}
                className="touch-none border border-zinc-700 bg-zinc-950/90 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 select-none hover:border-amber-400/60 hover:text-white active:border-amber-400 active:bg-amber-500/20"
                title="Tap or hold to turn left"
              >
                ↺ Turn L
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  e.currentTarget.dataset.downAt = String(performance.now());
                  turnRateRef.current = -2.4;
                  sceneApiRef.current?.pokeWalk();
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  const heldMs = performance.now() - Number(e.currentTarget.dataset.downAt || 0);
                  turnRateRef.current = 0;
                  if (heldMs < 160) sceneApiRef.current?.turnBy(-0.32);
                }}
                onPointerCancel={() => {
                  turnRateRef.current = 0;
                }}
                className="touch-none border border-zinc-700 bg-zinc-950/90 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 select-none hover:border-amber-400/60 hover:text-white active:border-amber-400 active:bg-amber-500/20"
                title="Tap or hold to turn right"
              >
                Turn R ↻
              </button>
            </div>
            <button
              type="button"
              onClick={() => sceneApiRef.current?.toggleNearestDoor()}
              className="border border-zinc-700 bg-zinc-950/90 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 hover:border-amber-400 hover:bg-amber-500/20 active:bg-amber-500/30"
            >
              Toggle Door (E)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
