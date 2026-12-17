import * as THREE from 'three';
import {
  TIME_OF_DAY_PRESETS,
  sunPos,
  type TimeOfDayKey,
} from '../data/barclayGeo';
import type { SerializedMeasureState } from './measureTool';

export function resolveEffectiveTodKey(
  fallback: TimeOfDayKey,
  solarHour: number | null
): TimeOfDayKey {
  if (solarHour === null) return fallback;
  if (solarHour >= 20.5 || solarHour < 6.2) return 'night';
  if (solarHour >= 17.25) return 'golden';
  if (solarHour >= 10.5) return 'noon';
  return 'morning';
}

export function resolveSolarAngleAndKey(
  fallback: TimeOfDayKey,
  solarHour: number | null
): { effectiveKey: TimeOfDayKey; elevDeg: number; azimDeg: number } {
  const effectiveKey = resolveEffectiveTodKey(fallback, solarHour);
  const hour = solarHour ?? TIME_OF_DAY_PRESETS[fallback].hour;
  const [elevDeg, azimDeg] = sunPos(hour);
  return { effectiveKey, elevDeg, azimDeg };
}

export function attachClipPlaneToRoot(
  root: THREE.Object3D,
  clipPlane: THREE.Plane,
  skipRegex = /backdrop|ExteriorStreetLamp|CanalWater|StreetLightPool|MeasureToolGroup|MirrorReflectorPane/i
) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.userData?.isMirrorReflector) return;
    if (skipRegex.test(mesh.name)) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      if (!m.clippingPlanes || !m.clippingPlanes.includes(clipPlane)) {
        m.clippingPlanes = [clipPlane];
        m.clipShadows = true;
        m.needsUpdate = true;
      }
    }
  });
}

export function loadSavedMeasures(storageKey: string): SerializedMeasureState | null {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SerializedMeasureState;
    if (!parsed || (!Array.isArray(parsed.segments) && !Array.isArray(parsed.areas))) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveMeasures(storageKey: string, data: SerializedMeasureState) {
  try {
    if (data.segments.length === 0 && data.areas.length === 0) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(data));
    }
  } catch {
    // Ignore storage quota errors
  }
}
