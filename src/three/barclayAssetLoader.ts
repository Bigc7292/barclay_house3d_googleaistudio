import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import {
  MASTER_ASSET_CATALOG,
  type AssetAnchorMode,
  type AssetFitMode,
  type MasterAssetKey,
  type MasterAssetSpec,
} from '../data/furnishingManifest';
import { createTvAmbientTexture } from './lowerGfTextures';
import { attachClipPlaneToRoot } from './viewerHelpers';

THREE.Cache.enabled = true;

interface NormalizedMasterEntry {
  group: THREE.Group;
  size: THREE.Vector3;
}

const masterPromiseCache = new Map<string, Promise<NormalizedMasterEntry>>();
const _sharedLoader = new GLTFLoader();
_sharedLoader.setMeshoptDecoder(MeshoptDecoder);

let _cachedTvTexture: THREE.CanvasTexture | null = null;
function getSharedTvTexture(): THREE.CanvasTexture {
  if (!_cachedTvTexture) {
    _cachedTvTexture = createTvAmbientTexture();
  }
  return _cachedTvTexture;
}

function makeCacheKey(
  url: string,
  targetDimsM: readonly [number, number, number],
  fitMode: AssetFitMode,
  anchorMode: AssetAnchorMode,
  yawOffsetRad: number
): string {
  return `${url}|${targetDimsM.join('x')}|${fitMode}|${anchorMode}|${yawOffsetRad.toFixed(4)}`;
}

function normalizeLoadedScene(
  rawScene: THREE.Object3D,
  targetDimsM: readonly [number, number, number],
  fitMode: AssetFitMode,
  anchorMode: AssetAnchorMode,
  yawOffsetRad: number,
  maxAnisotropy: number
): NormalizedMasterEntry {
  const wrapper = new THREE.Group();
  rawScene.updateMatrixWorld(true);

  if (Math.abs(yawOffsetRad) > 1e-4) {
    rawScene.rotation.y += yawOffsetRad;
    rawScene.updateMatrixWorld(true);
  }

  const box = new THREE.Box3().setFromObject(rawScene);
  const rawSize = new THREE.Vector3();
  box.getSize(rawSize);

  const sx = Math.max(1e-4, rawSize.x);
  const sy = Math.max(1e-4, rawSize.y);
  const sz = Math.max(1e-4, rawSize.z);

  const [tw, th, td] = targetDimsM;
  if (fitMode === 'exact_box') {
    rawScene.scale.set(
      rawScene.scale.x * (tw / sx),
      rawScene.scale.y * (th / sy),
      rawScene.scale.z * (td / sz)
    );
  } else if (fitMode === 'height') {
    const k = th / sy;
    rawScene.scale.multiplyScalar(k);
  } else {
    const k = Math.min(tw / sx, th / sy, td / sz);
    rawScene.scale.multiplyScalar(k);
  }

  rawScene.updateMatrixWorld(true);
  const fittedBox = new THREE.Box3().setFromObject(rawScene);
  const center = new THREE.Vector3();
  const finalSize = new THREE.Vector3();
  fittedBox.getCenter(center);
  fittedBox.getSize(finalSize);

  // Align anchor cleanly: default bottom-center sits flush on y = 0 floor/surface
  if (anchorMode === 'top_center') {
    rawScene.position.set(-center.x, -fittedBox.max.y, -center.z);
  } else if (anchorMode === 'center') {
    rawScene.position.set(-center.x, -center.y, -center.z);
  } else if (anchorMode === 'back_center') {
    rawScene.position.set(-center.x, -fittedBox.min.y, -fittedBox.min.z);
  } else {
    rawScene.position.set(-center.x, -fittedBox.min.y, -center.z);
  }

  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  rawScene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      if ('envMapIntensity' in std) {
        std.envMapIntensity = Math.min(std.envMapIntensity ?? 1, 0.48);
      }
      const texKeys = [
        'map',
        'normalMap',
        'roughnessMap',
        'metalnessMap',
        'aoMap',
        'emissiveMap',
      ] as const;
      for (const tk of texKeys) {
        const tex = std[tk];
        if (tex) tex.anisotropy = Math.min(tex.anisotropy || aniso, aniso);
      }
      std.needsUpdate = true;
    }
  });

  wrapper.add(rawScene);
  wrapper.updateMatrixWorld(true);
  return { group: wrapper, size: finalSize };
}

export async function loadNormalizedMasterAsset(opts: {
  url: string;
  targetDimsM: readonly [number, number, number];
  fitMode?: AssetFitMode;
  anchorMode?: AssetAnchorMode;
  yawOffsetRad?: number;
  maxAnisotropy?: number;
}): Promise<{ group: THREE.Group; size: THREE.Vector3 }> {
  const {
    url,
    targetDimsM,
    fitMode = 'uniform_box',
    anchorMode = 'bottom_center',
    yawOffsetRad = 0,
    maxAnisotropy = 4,
  } = opts;

  const key = makeCacheKey(url, targetDimsM, fitMode, anchorMode, yawOffsetRad);
  let pending = masterPromiseCache.get(key);
  if (!pending) {
    pending = _sharedLoader.loadAsync(url).then((gltf) =>
      normalizeLoadedScene(
        gltf.scene,
        targetDimsM,
        fitMode,
        anchorMode,
        yawOffsetRad,
        maxAnisotropy
      )
    );
    pending.catch(() => {
      masterPromiseCache.delete(key);
    });
    masterPromiseCache.set(key, pending);
  }

  const entry = await pending;
  const clone = entry.group.clone(true);
  clone.traverse((obj) => {
    // Flag shared GPU clones so viewer unmount disposal skips shared cached buffers/textures
    obj.userData.sharedAssetClone = true;
  });
  return { group: clone, size: entry.size.clone() };
}

/**
 * Sleek 55-inch 4K ultra-slim OLED flatscreen TV (bottom-center grounded at y=0, screen facing +Z).
 * Replaces retro CRT-proportioned GLTF across G.13, G.12, G.11 lounges and Two Bed apartment.
 */
function createModernFlatscreenTvGroup(
  targetDims: readonly [number, number, number]
): { group: THREE.Group; size: THREE.Vector3 } {
  const width = Math.max(0.95, targetDims[0]);
  const totalH = Math.max(0.58, targetDims[1]);
  const standD = Math.max(0.16, targetDims[2]);

  const tvGroup = new THREE.Group();
  tvGroup.name = 'Modern4KFlatscreenTV';

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    roughness: 0.3,
    metalness: 0.72,
    envMapIntensity: 0.9,
  });
  const brushedMat = new THREE.MeshStandardMaterial({
    color: 0x3b4048,
    roughness: 0.28,
    metalness: 0.88,
    envMapIntensity: 1.05,
  });
  const rearHousingMat = new THREE.MeshStandardMaterial({
    color: 0x1f2329,
    roughness: 0.56,
    metalness: 0.25,
  });
  const screenMat = new THREE.MeshPhysicalMaterial({
    map: getSharedTvTexture(),
    emissiveMap: getSharedTvTexture(),
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.42,
    roughness: 0.08,
    metalness: 0.08,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.1,
  });
  const indicatorMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    emissive: new THREE.Color(0xa6d1ff),
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  const panelH = +(totalH - 0.068).toFixed(3);
  const panelW = width;
  const panelCenterY = 0.068 + panelH / 2;

  // Slim twin brushed metal tabletop pedestal feet + rear cross-bridge
  const barW = Math.min(0.46, panelW * 0.42);
  const footGeo = new THREE.BoxGeometry(barW, 0.014, standD);
  const footMesh = new THREE.Mesh(footGeo, brushedMat);
  footMesh.position.set(0, 0.007, 0);
  footMesh.castShadow = true;
  footMesh.receiveShadow = true;
  tvGroup.add(footMesh);

  // Angled slender pedestal neck
  const neckMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.078, 0.032), brushedMat);
  neckMesh.position.set(0, 0.052, -0.02);
  neckMesh.castShadow = true;
  tvGroup.add(neckMesh);

  // Ultra-slim anodized metal display bezel chassis (16mm deep edge profile)
  const chassisMesh = new THREE.Mesh(
    new THREE.BoxGeometry(panelW, panelH, 0.018),
    frameMat
  );
  chassisMesh.position.set(0, panelCenterY, 0.005);
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  tvGroup.add(chassisMesh);

  // Lower micro-housing spine for rear electronics + VESA backplate
  const rearBox = new THREE.Mesh(
    new THREE.BoxGeometry(panelW * 0.56, panelH * 0.46, 0.018),
    rearHousingMat
  );
  rearBox.position.set(0, panelCenterY - panelH * 0.16, -0.012);
  rearBox.castShadow = true;
  tvGroup.add(rearBox);

  // Razor-thin bezel glass screen (+Z facing sofa)
  const screenW = panelW - 0.018;
  const screenH = panelH - 0.022;
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(screenW, screenH), screenMat);
  screenMesh.position.set(0, panelCenterY + 0.003, 0.0155);
  tvGroup.add(screenMesh);

  // Subtle standby LED indicator bead on bottom chin
  const ledBead = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.004, 0.004), indicatorMat);
  ledBead.position.set(0, 0.072, 0.016);
  tvGroup.add(ledBead);

  tvGroup.traverse((obj) => {
    // Allow disposal at viewer teardown without touching global shared canvas texture
    obj.userData.sharedAssetClone = false;
  });

  return {
    group: tvGroup,
    size: new THREE.Vector3(panelW, totalH, standD),
  };
}

/**
 * Adds a real-time planar reflective glass pane inside ornate_mirror_01 frames
 * (using Three.js Reflector on hardware GPUs, and crisp physical silvered mirror on SwiftShader).
 */
function attachReflectiveMirrorPane(
  slotGroup: THREE.Group,
  assetKey: MasterAssetKey,
  fittedSize: THREE.Vector3,
  isSoftwareGl: boolean
) {
  const paneW =
    assetKey === 'wall_mirror_full'
      ? Math.max(0.28, fittedSize.x * 0.775)
      : Math.max(0.24, fittedSize.x * 0.775);
  const paneH =
    assetKey === 'wall_mirror_full'
      ? Math.max(0.6, fittedSize.y * 0.835)
      : Math.max(0.32, fittedSize.y * 0.815);
  const paneY =
    assetKey === 'wall_mirror_full' ? fittedSize.y * 0.478 : fittedSize.y * 0.478;
  const paneZ = fittedSize.z * 0.5 + 0.001;

  const paneGeo = new THREE.PlaneGeometry(paneW, paneH);

  if (!isSoftwareGl) {
    const reflector = new Reflector(paneGeo, {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0xaab4be,
    });
    reflector.name = 'MirrorReflectorPane';
    reflector.position.set(0, paneY, paneZ);
    reflector.userData.isMirrorReflector = true;
    reflector.userData.sharedAssetClone = false;
    slotGroup.add(reflector);
  } else {
    const fallbackMirrorMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6edf4,
      roughness: 0.03,
      metalness: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.2,
    });
    const fallbackPane = new THREE.Mesh(paneGeo, fallbackMirrorMat);
    fallbackPane.name = 'MirrorReflectorPane';
    fallbackPane.position.set(0, paneY, paneZ);
    fallbackPane.userData.isMirrorReflector = true;
    fallbackPane.userData.sharedAssetClone = false;
    slotGroup.add(fallbackPane);
  }
}

/** Dispose all Reflector WebGLRenderTargets inside a scene tree when unmounting. */
export function disposeMirrorReflectors(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh & { dispose?: () => void };
    if (mesh.userData?.isMirrorReflector && typeof mesh.dispose === 'function') {
      mesh.dispose();
    }
  });
}

/**
 * Clean translucent architectural placeholder shown only while a remote/local GLB
 * is actively loading or when an item has status 'placeholder' with no downloadable mesh yet.
 */
export function createPendingAssetPlaceholder(
  dims: readonly [number, number, number],
  anchorMode: AssetAnchorMode = 'bottom_center'
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'AssetPlaceholder_Pending';
  const [w, h, d] = dims;

  const boxGeo = new THREE.BoxGeometry(w, h, d);
  const fillMat = new THREE.MeshStandardMaterial({
    color: 0xc2b59f,
    transparent: true,
    opacity: 0.18,
    roughness: 0.85,
    metalness: 0.0,
    depthWrite: false,
  });
  const wireGeo = new THREE.EdgesGeometry(boxGeo);
  const wireMat = new THREE.LineBasicMaterial({
    color: 0xd9b36c,
    transparent: true,
    opacity: 0.55,
  });

  const fillMesh = new THREE.Mesh(boxGeo, fillMat);
  const wireLines = new THREE.LineSegments(wireGeo, wireMat);

  const yOffset =
    anchorMode === 'top_center' ? -h / 2 : anchorMode === 'center' ? 0 : h / 2;
  fillMesh.position.y = yOffset;
  wireLines.position.y = yOffset;
  grp.add(fillMesh, wireLines);
  return grp;
}

export interface PlaceAssetOptions {
  slotId: string;
  assetKey: MasterAssetKey;
  parent: THREE.Object3D;
  position: readonly [number, number, number];
  rotY: number;
  scale?: readonly [number, number, number];
  targetDimsOverride?: readonly [number, number, number];
  collidable?: boolean;
  collidableTargets?: THREE.Object3D[];
  clipPlane?: THREE.Plane;
  maxAnisotropy?: number;
  isSoftwareGl?: boolean;
  roomLabel?: string;
  /** Optional procedural fallback object kept visible until GLB finishes loading */
  proceduralFallback?: THREE.Object3D | null;
  hideFallbackOnLoad?: boolean;
  isDisposed?: () => boolean;
  onLoaded?: (slotGroup: THREE.Group, spec: MasterAssetSpec, fittedSize: THREE.Vector3) => void;
  showWirePlaceholderIfNoFallback?: boolean;
}

/**
 * Mounts an AssetSlot_<slotId> group cleanly at [position, rotY], preserves procedural fallback
 * or a lightweight pending wireframe box until the GLB/GLTF resolves, grounds bottom-center at y=0,
 * upgrades TV displays and reflective mirrors, syncs section clip planes, and triggers render refresh.
 */
export function mountFurnishingSlot(opts: PlaceAssetOptions): THREE.Group {
  const spec = MASTER_ASSET_CATALOG[opts.assetKey];
  const slotGroup = new THREE.Group();
  slotGroup.name = `AssetSlot_${opts.slotId}`;
  slotGroup.position.set(opts.position[0], opts.position[1], opts.position[2]);
  slotGroup.rotation.y = opts.rotY;
  if (opts.scale) {
    slotGroup.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
  }
  slotGroup.userData.assetKey = opts.assetKey;
  slotGroup.userData.slotId = opts.slotId;
  slotGroup.userData.roomLabel = opts.roomLabel ?? '';
  slotGroup.userData.specTitle = spec.itemName;

  opts.parent.add(slotGroup);

  const dims = opts.targetDimsOverride ?? spec.targetDimsM;

  // Bespoke 55" 4K OLED flatscreen TV replacement for retro CRT TV
  if (opts.assetKey === 'tv_display') {
    const { group: tvGroup, size } = createModernFlatscreenTvGroup(dims);
    tvGroup.traverse((obj) => {
      obj.userData.assetKey = opts.assetKey;
      obj.userData.slotId = opts.slotId;
      obj.userData.roomLabel = opts.roomLabel ?? '';
      if (opts.collidable && (obj as THREE.Mesh).isMesh && opts.collidableTargets) {
        opts.collidableTargets.push(obj);
      }
    });
    slotGroup.add(tvGroup);
    if (opts.clipPlane) {
      attachClipPlaneToRoot(slotGroup, opts.clipPlane);
    }
    if (opts.proceduralFallback && opts.hideFallbackOnLoad !== false) {
      opts.proceduralFallback.visible = false;
    }
    opts.onLoaded?.(slotGroup, spec, size);
    return slotGroup;
  }

  if (spec.renderMode !== 'model' || !spec.url) {
    if (!opts.proceduralFallback && opts.showWirePlaceholderIfNoFallback) {
      slotGroup.add(createPendingAssetPlaceholder(dims, spec.anchorMode));
    }
    return slotGroup;
  }

  let placeholder: THREE.Group | null = null;
  if (!opts.proceduralFallback && opts.showWirePlaceholderIfNoFallback) {
    placeholder = createPendingAssetPlaceholder(dims, spec.anchorMode);
    slotGroup.add(placeholder);
  }

  loadNormalizedMasterAsset({
    url: spec.url,
    targetDimsM: dims,
    fitMode: spec.fitMode,
    anchorMode: spec.anchorMode,
    yawOffsetRad: spec.yawOffsetRad,
    maxAnisotropy: opts.maxAnisotropy ?? 4,
  })
    .then(({ group: modelClone, size }) => {
      if (opts.isDisposed?.()) return;
      if (placeholder) {
        slotGroup.remove(placeholder);
        placeholder.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (m.material) {
            const ms = Array.isArray(m.material) ? m.material : [m.material];
            ms.forEach((mat) => mat.dispose());
          }
        });
        placeholder = null;
      }

      modelClone.traverse((obj) => {
        obj.userData.assetKey = opts.assetKey;
        obj.userData.slotId = opts.slotId;
        obj.userData.roomLabel = opts.roomLabel ?? '';
        if (opts.collidable && (obj as THREE.Mesh).isMesh && opts.collidableTargets) {
          opts.collidableTargets.push(obj);
        }
      });

      slotGroup.add(modelClone);

      if (opts.assetKey === 'wall_mirror_full' || opts.assetKey === 'wall_mirror_bath') {
        attachReflectiveMirrorPane(slotGroup, opts.assetKey, size, Boolean(opts.isSoftwareGl));
      }

      if (opts.clipPlane) {
        attachClipPlaneToRoot(slotGroup, opts.clipPlane);
      }

      if (opts.proceduralFallback && opts.hideFallbackOnLoad !== false) {
        opts.proceduralFallback.visible = false;
      }

      opts.onLoaded?.(slotGroup, spec, size);
    })
    .catch((err) => {
      // Keep procedural fallback or clean architectural placeholder if an asset fails to fetch
      if (import.meta.env.DEV) {
        console.warn(`[barclayAssetLoader] Keeping fallback for ${opts.slotId} (${spec.url}):`, err);
      }
    });

  return slotGroup;
}
