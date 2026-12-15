import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {
  APARTMENT_DOORS,
  INTERIOR_PRESETS,
  LAMP_POSITIONS,
  TIME_OF_DAY_PRESETS,
  sunPos,
  type InteriorPresetKey,
  type TimeOfDayKey,
} from '../data/barclayGeo';
import {
  MeasureTool3D,
  type MeasureLockMode,
  type MeasureSnapshot,
  type MeasureUnit,
} from '../three/measureTool';
import { MeasureHudOverlay } from './MeasureHudOverlay';

interface ThreeBarclayViewerProps {
  activePreset: InteriorPresetKey;
  presetNonce: number;
  walkMode: boolean;
  measureMode: boolean;
  timeOfDay: TimeOfDayKey;
  isMobile: boolean;
  onWalkModeChange: (walk: boolean) => void;
  onMeasureModeChange: (measure: boolean) => void;
  onActivePresetChange?: (preset: InteriorPresetKey) => void;
}

interface CarvedDoor {
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  openRotY: number;
  closedRotY: number;
  curRotY: number;
  open: boolean;
}

export function ThreeBarclayViewer({
  activePreset,
  presetNonce,
  walkMode,
  measureMode,
  timeOfDay,
  isMobile,
  onWalkModeChange,
  onMeasureModeChange,
  onActivePresetChange,
}: ThreeBarclayViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const joyRingRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const labelDomMapRef = useRef<Map<string, HTMLElement>>(new Map());

  const [loadMsg, setLoadMsg] = useState<string>('Loading Two Bed apartment…');
  const [loadPct, setLoadPct] = useState<number>(0);
  const [modelsReady, setModelsReady] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [doorHint, setDoorHint] = useState<string | null>(null);
  const [measureLockMode, setMeasureLockMode] = useState<MeasureLockMode>('free');
  const [measureUnit, setMeasureUnit] = useState<MeasureUnit>('m');
  const [measureSnapshot, setMeasureSnapshot] = useState<MeasureSnapshot>({
    hasPendingStart: false,
    pendingStart: null,
    livePreview: null,
    segments: [],
  });

  const callbacksRef = useRef({
    onWalkModeChange,
    onMeasureModeChange,
    onActivePresetChange,
  });
  callbacksRef.current = {
    onWalkModeChange,
    onMeasureModeChange,
    onActivePresetChange,
  };
  const timeOfDayRef = useRef<TimeOfDayKey>(timeOfDay);
  timeOfDayRef.current = timeOfDay;
  const measureModeRef = useRef<boolean>(measureMode);
  measureModeRef.current = measureMode;
  const measureLockModeRef = useRef<MeasureLockMode>(measureLockMode);
  measureLockModeRef.current = measureLockMode;

  const joyVectorRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const sceneApiRef = useRef<{
    applyInteriorPreset: (k: InteriorPresetKey) => void;
    setWalkMode: (on: boolean) => void;
    applyTimeOfDay: (tod: TimeOfDayKey) => void;
    turnBy: (yawDeltaRad: number) => void;
    toggleNearestDoor: () => void;
    pokeWalk: () => void;
    setMeasureEnabled: (on: boolean) => void;
    setMeasureLockMode: (mode: MeasureLockMode) => void;
    undoMeasure: () => void;
    removeMeasureSegment: (id: string) => void;
    clearMeasures: () => void;
    syncMeasureLabels: () => void;
  } | null>(null);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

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
      setWebglError(
        'This browser or device does not have WebGL enabled, so the Two Bed apartment 3D view cannot run.'
      );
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
      setWebglError(
        `Could not start WebGL renderer (${e instanceof Error ? e.message : 'unknown error'}).`
      );
      return;
    }

    let disposed = false;
    let flying = false;
    let fp = false;
    let yaw = 0;
    let pitch = 0;
    let currentPreset: InteriorPresetKey = activePreset;
    let ceilMesh: THREE.Object3D | null = null;
    let rafId = 0;
    let scheduleFrame = () => {};
    const requestRender = () => {
      scheduleFrame();
    };

    const dprMax = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dprMax);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.84;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    if (!isSoftwareGl) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x18181b);
    const fog = new THREE.FogExp2(0x18181b, 0.008);
    scene.fog = fog;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.3;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, 1, 0.03, 200);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.1;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 1.2;
    controls.maxDistance = 32;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.9;
    controls.addEventListener('change', requestRender);

    const hemi = new THREE.HemisphereLight(0xffdcb8, 0x8f7458, 0.44);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfff4e0, 1.1);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 48;
      sunLight.shadow.camera.left = -7.5;
      sunLight.shadow.camera.right = 7.5;
      sunLight.shadow.camera.top = 7.5;
      sunLight.shadow.camera.bottom = -7.5;
      sunLight.shadow.bias = -0.0004;
      sunLight.shadow.normalBias = 0.02;
    }
    scene.add(sunLight);

    const bakeTintUniform = { value: new THREE.Vector3(0.76, 0.76, 0.75) };
    const pointLights: THREE.PointLight[] = [];
    const streetLights: THREE.PointLight[] = [];
    const streetLampGlobeMat = new THREE.MeshStandardMaterial({
      color: 0xffebb8,
      emissive: 0xffb348,
      emissiveIntensity: 0,
      roughness: 0.25,
    });
    const streetLampGlobeGeo = new THREE.SphereGeometry(0.18, 12, 10);
    for (const [lx, ly, lz] of LAMP_POSITIONS) {
      const globe = new THREE.Mesh(streetLampGlobeGeo, streetLampGlobeMat);
      globe.name = 'ExteriorStreetLamp';
      globe.position.set(lx, ly, lz);
      scene.add(globe);

      const sl = new THREE.PointLight(0xffaa44, 0, 22, 1.45);
      sl.position.set(lx, ly - 0.15, lz);
      sl.castShadow = false;
      scene.add(sl);
      streetLights.push(sl);
    }
    const backdropMaterials: THREE.MeshBasicMaterial[] = [];
    const artMaterials: THREE.MeshBasicMaterial[] = [];

    const texLoader = new THREE.TextureLoader();
    const loadedTextures: THREE.Texture[] = [];
    const tx = (url: string, srgb: boolean, rep?: number) => {
      const t = texLoader.load(url, () => requestRender());
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = isMobile || isSoftwareGl ? 1 : 8;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace;
      if (rep) t.repeat.set(rep, rep);
      loadedTextures.push(t);
      return t;
    };

    const streetBackdropTex = tx('/tex/whitworth.jpg', true);
    const mSuffix = isMobile ? '_m' : '';
    const fabTex = {
      d: tx(`/tex/teddy_d${mSuffix}.jpg`, true, 2.2),
      n: tx(`/tex/teddy_n${mSuffix}.jpg`, false, 2.2),
      r: tx(`/tex/teddy_r${mSuffix}.jpg`, false, 2.2),
    };
    const oakTex = {
      n: tx(`/tex/oak_n${mSuffix}.jpg`, false, 3),
      r: tx(`/tex/oak_r${mSuffix}.jpg`, false, 3),
    };

    const carvedDoors: CarvedDoor[] = [];
    const collidableWalls: THREE.Object3D[] = [];
    let measureTargets: THREE.Object3D[] = [];

    const measureTool = new MeasureTool3D({
      onChange: (snap) => {
        if (!disposed) setMeasureSnapshot(snap);
      },
      onRequestRender: requestRender,
    });
    measureTool.setEnabled(measureModeRef.current);
    measureTool.setLockMode(measureLockModeRef.current);
    scene.add(measureTool.group);

    const prepInterior = (root: THREE.Object3D) => {
      root.updateMatrixWorld(true);
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) {
          const light = obj as THREE.PointLight;
          if (light.isLight) {
            light.castShadow = false;
            light.color.set(0xffb060);
            light.intensity = 9;
            light.decay = 2;
            light.distance = 4.6;
            pointLights.push(light);
          }
          return;
        }

        if (/^Ceiling/.test(mesh.name)) {
          ceilMesh = mesh;
        }

        const singleMat = !Array.isArray(mesh.material) ? mesh.material : null;
        const matName = singleMat?.name || '';

        if (/BAKED/.test(mesh.name) || /BAKED/.test(matName)) {
          const origMat = singleMat as THREE.MeshStandardMaterial | null;
          const mp = origMat?.map ?? null;
          if (mp) {
            mp.colorSpace = THREE.SRGBColorSpace;
            mp.anisotropy = isMobile ? 1 : 8;
          }
          const m = new THREE.MeshBasicMaterial({ map: mp, toneMapped: true });
          m.onBeforeCompile = (sh) => {
            sh.uniforms.uTodTint = bakeTintUniform;
            sh.fragmentShader =
              'uniform vec3 uTodTint;\n' +
              sh.fragmentShader.replace(
                '#include <map_fragment>',
                `#include <map_fragment>
                 diffuseColor.rgb*=vec3(0.64,0.59,0.52)*uTodTint;
                 float L=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
                 float hot=smoothstep(0.48,0.88,L);
                 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.92,0.82,0.70)*uTodTint*min(L,0.78),hot*0.62);`
              );
          };
          m.customProgramCacheKey = () => 'bake-knee-tod-v2';
          mesh.material = m;
          mesh.castShadow = false;
          mesh.receiveShadow = false;
          return;
        }

        if (/^Art_/.test(matName)) {
          const origMat = singleMat as THREE.MeshStandardMaterial | null;
          const mp = origMat?.map ?? null;
          if (mp) {
            mp.colorSpace = THREE.SRGBColorSpace;
            mp.anisotropy = 4;
          }
          const artMat = new THREE.MeshBasicMaterial({
            map: mp,
            color: 0xbab2a6,
            toneMapped: true,
          });
          artMaterials.push(artMat);
          mesh.material = artMat;
          return;
        }

        if (/backdrop/i.test(mesh.name)) {
          const bdMat = new THREE.MeshBasicMaterial({
            map: streetBackdropTex,
            toneMapped: true,
            side: THREE.DoubleSide,
          });
          backdropMaterials.push(bdMat);
          mesh.material = bdMat;
          return;
        }

        if (/window/i.test(mesh.name) && /glass/i.test(mesh.name)) {
          mesh.material = isSoftwareGl
            ? new THREE.MeshStandardMaterial({
                name: 'Window_glass',
                color: 0xffffff,
                transparent: true,
                opacity: 0.14,
                roughness: 0.06,
                metalness: 0.05,
                envMapIntensity: 0.65,
                depthWrite: false,
                side: THREE.DoubleSide,
              })
            : new THREE.MeshPhysicalMaterial({
                name: 'Window_glass',
                color: 0xf4f9ff,
                transparent: true,
                opacity: 0.14,
                roughness: 0.05,
                metalness: 0.04,
                clearcoat: 1.0,
                clearcoatRoughness: 0.05,
                envMapIntensity: 0.8,
                depthWrite: false,
                side: THREE.DoubleSide,
              });
          return;
        }

        if (singleMat) {
          const mat = singleMat as THREE.MeshStandardMaterial;
          if (/velvet/i.test(matName)) {
            mesh.material = new THREE.MeshPhysicalMaterial({
              name: matName,
              map: fabTex.d,
              normalMap: fabTex.n,
              roughnessMap: fabTex.r,
              color: 0x1c2c4a,
              roughness: 1,
              metalness: 0,
              sheen: 0.78,
              sheenRoughness: 0.6,
              sheenColor: new THREE.Color(0x4b6a96),
              envMapIntensity: 0.22,
            });
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mat.dispose();
            return;
          } else if (/boucle/i.test(matName)) {
            mesh.material = new THREE.MeshPhysicalMaterial({
              name: matName,
              map: fabTex.d,
              normalMap: fabTex.n,
              roughnessMap: fabTex.r,
              color: 0xdccbb4,
              roughness: 1,
              metalness: 0,
              sheen: 0.7,
              sheenRoughness: 0.68,
              sheenColor: new THREE.Color(0xede2d4),
              envMapIntensity: 0.2,
            });
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mat.dispose();
            return;
          } else if (/oak|Floor_light/i.test(matName)) {
            mat.normalMap = oakTex.n;
            mat.roughnessMap = oakTex.r;
            mat.roughness = 1;
            mat.metalness = 0;
            mat.envMapIntensity = 0.26;
            mat.normalScale.set(0.65, 0.65);
            mat.needsUpdate = true;
          } else if (matName === 'TV_screen') {
            mat.color.set(0x101820);
            mat.roughness = 0.14;
            mat.metalness = 0.05;
            mat.envMapIntensity = 0.75;
          } else {
            mat.envMapIntensity = Math.min(mat.envMapIntensity ?? 1, 0.38);
          }
          mesh.castShadow = !/^Ceiling/.test(mesh.name);
          mesh.receiveShadow = !/^Ceiling/.test(mesh.name);
          const phys = mat as unknown as THREE.MeshPhysicalMaterial;
          if ('clearcoat' in phys && phys.clearcoat > 0) {
            phys.clearcoat = 0;
            phys.needsUpdate = true;
          }
        }
      });

      // Carve apartment doors out of baked interior mesh so they swing open/closed cleanly
      let bakedMesh: THREE.Mesh | null = null;
      const byName = root.getObjectByName('BAKED_interior');
      if (byName && (byName as THREE.Mesh).isMesh) {
        bakedMesh = byName as THREE.Mesh;
      } else {
        root.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!bakedMesh && m.isMesh && !/^Ceiling/.test(m.name)) {
            const mat = !Array.isArray(m.material) ? m.material : null;
            if (/BAKED/.test(m.name) || /BAKED/.test(mat?.name || '')) {
              bakedMesh = m;
            }
          }
        });
      }

      if (bakedMesh && bakedMesh.geometry) {
        const srcGeo = bakedMesh.geometry.index
          ? bakedMesh.geometry.toNonIndexed()
          : bakedMesh.geometry;
        const g = new THREE.BufferGeometry();
        const getters = ['getX', 'getY', 'getZ', 'getW'] as const;
        for (const attrName of Object.keys(srcGeo.attributes)) {
          const attr = srcGeo.attributes[attrName];
          const itemSize = attr.itemSize;
          const out = new Float32Array(attr.count * itemSize);
          for (let i = 0; i < attr.count; i++) {
            for (let c = 0; c < itemSize; c++) {
              out[i * itemSize + c] = (
                attr[getters[c]] as (idx: number) => number
              )(i);
            }
          }
          g.setAttribute(attrName, new THREE.BufferAttribute(out, itemSize));
        }
        g.applyMatrix4(bakedMesh.matrixWorld);

        const posAttr = g.attributes.position;
        const triCount = Math.floor(posAttr.count / 3);
        const owner = new Int8Array(triCount).fill(-1);
        const v = new THREE.Vector3();
        const hv = new THREE.Vector3();

        APARTMENT_DOORS.forEach((doorDef, di) => {
          hv.fromArray(doorDef.hinge);
          const c = Math.cos(-doorDef.openRotY);
          const s = Math.sin(-doorDef.openRotY);
          for (let t = 0; t < triCount; t++) {
            if (owner[t] >= 0) continue;
            let ok = true;
            for (let k = 0; k < 3 && ok; k++) {
              v.fromBufferAttribute(posAttr, t * 3 + k).sub(hv);
              const lx = v.x * c + v.z * s;
              const lz = -v.x * s + v.z * c;
              ok =
                lx > -0.012 &&
                lx < doorDef.w + 0.012 &&
                Math.abs(lz) < 0.035 &&
                v.y > 0.004 &&
                v.y < 2.096;
            }
            if (ok) owner[t] = di;
          }
        });

        const buildSubset = (want: number) => {
          const ng = new THREE.BufferGeometry();
          for (const attrName of Object.keys(g.attributes)) {
            const attr = g.attributes[attrName];
            const itemSize = attr.itemSize;
            const arr: number[] = [];
            for (let t = 0; t < triCount; t++) {
              if (owner[t] === want) {
                for (let j = 0; j < 3; j++) {
                  for (let e = 0; e < itemSize; e++) {
                    arr.push(attr.array[(t * 3 + j) * itemSize + e]);
                  }
                }
              }
            }
            ng.setAttribute(attrName, new THREE.BufferAttribute(new Float32Array(arr), itemSize));
          }
          return ng;
        };

        const bakedMat = bakedMesh.material;
        const restMesh = new THREE.Mesh(buildSubset(-1), bakedMat);
        restMesh.name = 'BAKED_interior_rest';
        bakedMesh.parent?.remove(bakedMesh);
        scene.add(restMesh);

        APARTMENT_DOORS.forEach((doorDef, di) => {
          const dg = buildSubset(di);
          const cnt = dg.attributes.position.count / 3;
          if (!cnt) {
            dg.dispose();
            return;
          }
          const pivot = new THREE.Group();
          pivot.position.fromArray(doorDef.hinge);
          dg.translate(-doorDef.hinge[0], -doorDef.hinge[1], -doorDef.hinge[2]);
          const doorMesh = new THREE.Mesh(dg, bakedMat);
          doorMesh.name = doorDef.name;
          doorMesh.userData.doorIdx = di;
          pivot.add(doorMesh);
          scene.add(pivot);
          carvedDoors.push({
            pivot,
            mesh: doorMesh,
            openRotY: doorDef.openRotY,
            closedRotY: doorDef.closedRotY,
            curRotY: doorDef.openRotY,
            open: true,
          });
        });

        g.dispose();
      }

      // Collect collidable wall & furniture meshes
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m !== ceilMesh && !/backdrop/i.test(m.name)) {
          collidableWalls.push(m);
        }
      });
      measureTargets = scene.children.filter((obj) => obj !== measureTool.group);
    };

    const applyTimeOfDay = (todKey: TimeOfDayKey) => {
      const tod = TIME_OF_DAY_PRESETS[todKey];
      const [elevDeg, azimDeg] = sunPos(tod.hour);
      const elev = (Math.max(8, elevDeg) * Math.PI) / 180;
      const azim = (azimDeg * Math.PI) / 180;
      const dist = 24;
      sunLight.position.set(
        Math.sin(azim) * Math.cos(elev) * dist,
        Math.sin(elev) * dist,
        -Math.cos(azim) * Math.cos(elev) * dist
      );
      sunLight.color.setHex(tod.sunColor);
      sunLight.intensity = tod.sunIntensity;

      hemi.color.setHex(tod.hemiSky);
      hemi.groundColor.setHex(tod.hemiGround);
      hemi.intensity = tod.hemiIntensity;

      scene.environmentIntensity = tod.envIntensity;
      (scene.background as THREE.Color).setHex(tod.sceneBg);
      fog.color.setHex(tod.sceneBg);
      renderer.toneMappingExposure = tod.exposure;

      bakeTintUniform.value.set(tod.bakeTint[0], tod.bakeTint[1], tod.bakeTint[2]);
      for (const pl of pointLights) {
        pl.color.setHex(tod.pointColor);
        pl.intensity = tod.pointIntensity;
      }
      const extLightIntensity = todKey === 'night' ? 18.0 : todKey === 'golden' ? 6.5 : 0;
      const extEmissive = todKey === 'night' ? 3.8 : todKey === 'golden' ? 1.8 : 0;
      streetLampGlobeMat.emissiveIntensity = extEmissive;
      for (const sl of streetLights) {
        sl.intensity = extLightIntensity;
      }
      for (const bd of backdropMaterials) {
        bd.color
          .setHex(tod.backdropTint)
          .multiplyScalar(todKey === 'night' ? 0.65 : todKey === 'golden' ? 0.78 : 0.82);
      }
      for (const art of artMaterials) {
        art.color.setHex(todKey === 'night' ? 0x6e655c : todKey === 'golden' ? 0xb8a48c : 0xbab2a6);
      }
      requestRender();
    };

    const gltfLoader = new GLTFLoader();
    gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    const intUrl = isMobile ? '/twobed_v5_m.glb' : '/twobed_v5.glb';

    gltfLoader.load(
      intUrl,
      (gltf) => {
        if (disposed) return;
        scene.add(gltf.scene);
        prepInterior(gltf.scene);
        applyTimeOfDay(timeOfDayRef.current);
        setLoadPct(100);
        setModelsReady(true);
        setLoadMsg('');
        requestRender();
      },
      (evt) => {
        if (disposed) return;
        if (evt.total) {
          setLoadPct(Math.round((evt.loaded / evt.total) * 100));
        }
      },
      () => {
        if (disposed) return;
        setLoadMsg('Unable to load the Two Bed apartment model.');
      }
    );

    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    let animFrameFly = 0;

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
      camera.position.y = Math.min(camera.position.y, 1.55);
      syncEulerFromCamera();
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      if (notify) callbacksRef.current.onWalkModeChange(true);
    };

    const exitFP = (notify = false) => {
      fp = false;
      controls.enabled = true;
      if (notify) callbacksRef.current.onWalkModeChange(false);
    };

    const applyInteriorPreset = (k: InteriorPresetKey) => {
      currentPreset = k;
      const v = INTERIOR_PRESETS[k];
      if (!v) return;

      if (k === 'interior') {
        exitFP(true);
        flyTo(v, 950, () => {
          controls.enabled = true;
          controls.update();
        });
        return;
      }

      if (fp) {
        const mid = {
          p: [
            (camera.position.x + v.p[0]) / 2,
            2.45,
            (camera.position.z + v.p[2]) / 2,
          ] as const,
          t: v.t,
          f: v.f,
        };
        fp = false;
        flyTo(mid, 420, () => {
          flyTo(v, 760, () => enterFP(true));
        });
      } else {
        flyTo(v, 950, () => enterFP(true));
      }
    };

    const setWalkModeImperative = (wantWalk: boolean) => {
      if (wantWalk === fp && !flying) return;
      if (wantWalk) {
        // Walk from current room or fly cleanly into Living Room first
        if (currentPreset === 'interior' || camera.position.y > 2.8) {
          currentPreset = 'i_living';
          callbacksRef.current.onActivePresetChange?.('i_living');
          flyTo(INTERIOR_PRESETS.i_living, 950, () => enterFP(true));
        } else {
          enterFP(true);
        }
      } else {
        currentPreset = 'interior';
        callbacksRef.current.onActivePresetChange?.('interior');
        exitFP(true);
        flyTo(INTERIOR_PRESETS.interior, 950, () => {
          controls.enabled = true;
          controls.update();
        });
      }
    };

    // Door pick / toggle (click door or press E in Walk mode)
    const doorRay = new THREE.Raycaster();
    const toggleDoorAt = (ndcX: number, ndcY: number, maxDist: number) => {
      if (!carvedDoors.length) return false;
      doorRay.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
      const targets = collidableWalls.concat(carvedDoors.map((d) => d.mesh));
      const hits = doorRay
        .intersectObjects(targets, false)
        .filter((h) => {
          const mat = !Array.isArray((h.object as THREE.Mesh).material)
            ? ((h.object as THREE.Mesh).material as THREE.Material)
            : null;
          return !mat || mat.opacity !== 0.14;
        });
      const first = hits[0];
      if (first && first.object.userData.doorIdx !== undefined && first.distance < maxDist) {
        const door = carvedDoors[first.object.userData.doorIdx as number];
        if (door) {
          door.open = !door.open;
          requestRender();
          setDoorHint(`${door.mesh.name.replace('Door_', '')} door ${door.open ? 'opened' : 'closed'}`);
          window.setTimeout(() => setDoorHint(null), 1600);
          return true;
        }
      }
      return false;
    };

    // Wall & closed-door raycast collision at knee (0.5m) & chest (1.2m) height
    const colRay = new THREE.Raycaster();
    const rayOrigin = new THREE.Vector3();
    const rayDir = new THREE.Vector3();
    const blocked = (dx: number, dz: number): boolean => {
      const len = Math.hypot(dx, dz);
      if (len < 1e-5) return false;
      rayDir.set(dx / len, 0, dz / len);
      const targets = collidableWalls.concat(carvedDoors.map((d) => d.mesh));
      for (const hY of [0.5, 1.2]) {
        rayOrigin.set(camera.position.x, hY, camera.position.z);
        colRay.set(rayOrigin, rayDir);
        colRay.far = len + 0.28;
        const hits = colRay.intersectObjects(targets, false);
        if (
          hits.some((hit) => {
            const mat = !Array.isArray((hit.object as THREE.Mesh).material)
              ? ((hit.object as THREE.Mesh).material as THREE.Material)
              : null;
            return !mat || mat.opacity !== 0.14;
          })
        ) {
          return true;
        }
      }
      return false;
    };

    // Keyboard WASD / Arrow keys + E to toggle door + M/Esc for measure
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      keys[e.code] = true;
      if (e.code === 'KeyE' && fp && !measureModeRef.current) {
        toggleDoorAt(0, 0, 2.8);
      } else if (e.code === 'KeyM') {
        callbacksRef.current.onMeasureModeChange(!measureModeRef.current);
      } else if (e.code === 'Escape' && measureModeRef.current) {
        if (!measureTool.cancelActive()) {
          measureTool.undoLast();
        }
      }
      if (fp) requestRender();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Drag-to-look & click-to-toggle doors / measure points & wheel/pinch zoom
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
        if (now - lastMeasureHoverAt >= 28 && measureTargets.length) {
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
        const s = (0.0045 * camera.fov) / 70;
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
          if (measureModeRef.current && measureTargets.length) {
            measureTool.handleClick(ndcX, ndcY, camera, measureTargets, true);
          } else {
            toggleDoorAt(ndcX, ndcY, fp ? 3.5 : 40);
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

    // Initial Dollhouse / preset framing
    const initCam = INTERIOR_PRESETS[activePreset] || INTERIOR_PRESETS.interior;
    camera.position.fromArray(initCam.p);
    controls.target.fromArray(initCam.t);
    camera.fov = initCam.f;
    camera.updateProjectionMatrix();
    controls.update();
    if (walkMode || activePreset !== 'interior') {
      if (activePreset === 'interior' && walkMode) {
        setWalkModeImperative(true);
      } else if (activePreset !== 'interior') {
        enterFP(true);
      }
    }

    applyTimeOfDay(timeOfDay);

    sceneApiRef.current = {
      applyInteriorPreset,
      setWalkMode: setWalkModeImperative,
      applyTimeOfDay,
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
      setMeasureLockMode: (mode: MeasureLockMode) => {
        measureTool.setLockMode(mode);
      },
      undoMeasure: () => {
        measureTool.undoLast();
      },
      removeMeasureSegment: (id: string) => {
        measureTool.removeSegment(id);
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

    const fw = new THREE.Vector3();
    const rt = new THREE.Vector3();
    const mv = new THREE.Vector3();
    let prevTime = performance.now();

    const tick = (now: number) => {
      rafId = 0;
      if (disposed || document.hidden) return;
      const dt = Math.min(0.1, (now - prevTime) / 1000);
      prevTime = now;
      let keepLooping = false;

      if (!flying) {
        if (fp) {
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

          const mag = Math.min(1, mv.length());
          if (mag >= 0.05) {
            mv.normalize().multiplyScalar(1.45 * dt * mag);
            if (!blocked(mv.x, 0)) camera.position.x += mv.x;
            if (!blocked(0, mv.z)) camera.position.z += mv.z;
            keepLooping = true;
          }
        } else if (controls.enabled && controls.enableDamping) {
          if (controls.update()) keepLooping = true;
        }
      }

      // Smoothly animate hinged interior doors
      for (const door of carvedDoors) {
        const tg = door.open ? door.openRotY : door.closedRotY;
        const diff = tg - door.curRotY;
        if (Math.abs(diff) > 0.002) {
          door.curRotY += diff * Math.min(1, dt * 6);
          door.pivot.rotation.y = door.curRotY;
          keepLooping = true;
        }
      }

      if (ceilMesh) {
        ceilMesh.visible = !(currentPreset === 'interior' || camera.position.y >= 2.95);
      }

      renderer.render(scene, camera);
      measureTool.syncLabelPositions(
        camera,
        host.clientWidth,
        host.clientHeight,
        labelDomMapRef.current
      );
      if (keepLooping) scheduleFrame();
    };

    scheduleFrame = () => {
      if (disposed || rafId) return;
      prevTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };
    scheduleFrame();

    return () => {
      disposed = true;
      cancelAnimationFrame(animFrameFly);
      if (rafId) cancelAnimationFrame(rafId);
      controls.removeEventListener('change', requestRender);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('wheel', onWheel);

      scene.remove(measureTool.group);
      measureTool.dispose();
      loadedTextures.forEach((t) => t.dispose());
      envTarget.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });
      controls.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
  }, [isMobile]);

  // Sync preset clicks
  const didMountPresetRef = useRef(false);
  useEffect(() => {
    if (!didMountPresetRef.current) {
      didMountPresetRef.current = true;
      return;
    }
    sceneApiRef.current?.applyInteriorPreset(activePreset);
  }, [activePreset, presetNonce]);

  // Sync Walk toggle
  const didMountWalkRef = useRef(false);
  useEffect(() => {
    if (!didMountWalkRef.current) {
      didMountWalkRef.current = true;
      return;
    }
    sceneApiRef.current?.setWalkMode(walkMode);
  }, [walkMode]);

  // Sync Time-of-Day lighting
  useEffect(() => {
    sceneApiRef.current?.applyTimeOfDay(timeOfDay);
  }, [timeOfDay]);

  // Sync Measure mode & lock constraints
  useEffect(() => {
    sceneApiRef.current?.setMeasureEnabled(measureMode);
    sceneApiRef.current?.syncMeasureLabels();
  }, [measureMode]);

  useEffect(() => {
    sceneApiRef.current?.setMeasureLockMode(measureLockMode);
    sceneApiRef.current?.syncMeasureLabels();
  }, [measureLockMode]);

  useEffect(() => {
    sceneApiRef.current?.syncMeasureLabels();
  }, [measureSnapshot, measureUnit]);

  // Bind on-screen virtual joystick (works for both touch & mouse!)
  useEffect(() => {
    const ring = joyRingRef.current;
    const knob = joyKnobRef.current;
    if (!ring || !knob || !walkMode) {
      joyVectorRef.current = { x: 0, y: 0 };
      return;
    }

    const radius = 40;
    let activeId: number | null = null;

    const updateStick = (e: PointerEvent) => {
      const rect = ring.getBoundingClientRect();
      let dx = e.clientX - (rect.left + rect.width / 2);
      let dy = e.clientY - (rect.top + rect.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > radius) {
        dx *= radius / len;
        dy *= radius / len;
      }
      joyVectorRef.current = { x: dx / radius, y: dy / radius };
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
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
  }, [walkMode]);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-zinc-950 p-6 text-center">
        <div className="max-w-md border border-zinc-800 bg-zinc-900 p-5 text-sm text-zinc-200">
          <div className="font-semibold text-red-400">WebGL Unavailable</div>
          <p className="mt-2 text-xs text-zinc-400">{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-zinc-950">
      <div
        ref={containerRef}
        className={`h-full w-full ${measureMode ? 'cursor-crosshair' : ''}`}
      />

      {!modelsReady && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-950/80 px-6 text-center">
          <div className="text-xs font-medium tracking-wider text-zinc-200 uppercase">
            {loadMsg || 'Loading Two Bed apartment…'}
          </div>
          <div className="mt-3 h-1 w-56 overflow-hidden bg-zinc-800">
            <div
              className="h-full bg-amber-400 transition-all duration-200"
              style={{ width: `${Math.min(100, Math.max(8, loadPct))}%` }}
            />
          </div>
        </div>
      )}

      {/* Interactive Point-to-Point Measurement Overlay */}
      {modelsReady && (
        <MeasureHudOverlay
          measureMode={measureMode}
          lockMode={measureLockMode}
          unit={measureUnit}
          snapshot={measureSnapshot}
          labelDomMapRef={labelDomMapRef}
          onLockModeChange={setMeasureLockMode}
          onUnitChange={setMeasureUnit}
          onUndo={() => sceneApiRef.current?.undoMeasure()}
          onClearAll={() => sceneApiRef.current?.clearMeasures()}
          onRemoveSegment={(id) => sceneApiRef.current?.removeMeasureSegment(id)}
          onExitMeasure={() => onMeasureModeChange(false)}
        />
      )}

      {/* Subtle walk guidance bar */}
      {walkMode && modelsReady && !measureMode && (
        <div className="pointer-events-none absolute top-4 left-1/2 z-10 -translate-x-1/2 border border-zinc-800 bg-zinc-950/90 px-3.5 py-1.5 text-[11px] text-zinc-300 shadow-lg">
          Drag to look around · WASD / Joystick to walk · Click a door or press E to open/close
        </div>
      )}

      {/* Door state toast */}
      {doorHint && (
        <div className="pointer-events-none absolute top-14 left-1/2 z-20 -translate-x-1/2 border border-amber-500/40 bg-zinc-950/95 px-3 py-1 text-xs font-medium text-amber-200 capitalize">
          {doorHint}
        </div>
      )}

      {/* Virtual Joystick + Quick Look/Door Controls in Walk Mode */}
      {walkMode && modelsReady && (
        <div className="pointer-events-auto absolute bottom-28 left-4 z-20 flex items-end gap-3 sm:bottom-24 sm:left-5">
          <div
            ref={joyRingRef}
            aria-label="Walk joystick"
            className="relative flex h-24 w-24 touch-none items-center justify-center rounded-full border border-zinc-600/80 bg-zinc-950/75 shadow-xl select-none"
          >
            <div className="pointer-events-none absolute inset-2 rounded-full border border-dashed border-zinc-700/70" />
            <div
              ref={joyKnobRef}
              className="pointer-events-none h-9 w-9 rounded-full border border-amber-300/80 bg-amber-500/80 shadow-md"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => sceneApiRef.current?.turnBy(0.35)}
                className="border border-zinc-700 bg-zinc-950/90 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-amber-400/60 hover:text-white"
                title="Turn left"
              >
                ↺ Turn L
              </button>
              <button
                type="button"
                onClick={() => sceneApiRef.current?.turnBy(-0.35)}
                className="border border-zinc-700 bg-zinc-950/90 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-amber-400/60 hover:text-white"
                title="Turn right"
              >
                Turn R ↻
              </button>
            </div>
            <button
              type="button"
              onClick={() => sceneApiRef.current?.toggleNearestDoor()}
              className="border border-zinc-700 bg-zinc-950/90 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 hover:border-amber-400 hover:bg-amber-500/20"
            >
              Toggle Door (E)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
