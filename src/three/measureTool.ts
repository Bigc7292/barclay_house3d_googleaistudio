import * as THREE from 'three';

export type MeasureLockMode = 'free' | 'horizontal' | 'vertical';
export type MeasureUnit = 'm' | 'ft';

export interface MeasureSegmentSnapshot {
  id: string;
  lengthM: number;
  horizM: number;
  vertM: number;
  lockMode: MeasureLockMode;
  a: readonly [number, number, number];
  b: readonly [number, number, number];
  mid: readonly [number, number, number];
}

export interface MeasureLivePreview {
  lengthM: number;
  horizM: number;
  vertM: number;
  mid: readonly [number, number, number];
}

export interface MeasureSnapshot {
  hasPendingStart: boolean;
  pendingStart: readonly [number, number, number] | null;
  livePreview: MeasureLivePreview | null;
  segments: ReadonlyArray<MeasureSegmentSnapshot>;
}

interface InternalSegment {
  id: string;
  a: THREE.Vector3;
  b: THREE.Vector3;
  mid: THREE.Vector3;
  lengthM: number;
  horizM: number;
  vertM: number;
  lockMode: MeasureLockMode;
  group: THREE.Group;
}

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _zAxis = new THREE.Vector3(0, 0, 1);
const _yAxis = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _norm = new THREE.Vector3();
const _normalMat = new THREE.Matrix3();
const _proj = new THREE.Vector3();

export function formatDistance(meters: number, unit: MeasureUnit): string {
  if (unit === 'ft') {
    const totalInches = Math.max(0, meters * 39.3700787);
    let feet = Math.floor(totalInches / 12);
    let inches = Math.round((totalInches - feet * 12) * 10) / 10;
    if (inches >= 12) {
      feet += 1;
      inches = 0;
    }
    return `${feet}' ${inches.toFixed(1)}"`;
  }
  if (meters < 1) {
    return `${Math.round(meters * 100)} cm`;
  }
  return `${meters.toFixed(2)} m`;
}

function isAncestorVisible(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

function isMeasureSurfaceHit(hit: THREE.Intersection): boolean {
  const obj = hit.object;
  if (!(obj as THREE.Mesh).isMesh) return false;
  if (!isAncestorVisible(obj)) return false;
  if (/backdrop|StreetLightPool|ExteriorStreetLamp|MeasureToolGroup|CanalWater/i.test(obj.name)) {
    return false;
  }
  if (/window.*glass/i.test(obj.name)) return false;

  const mat = !Array.isArray((obj as THREE.Mesh).material)
    ? ((obj as THREE.Mesh).material as THREE.Material | undefined)
    : undefined;
  if (mat) {
    if (mat.visible === false) return false;
    if (mat.name === 'Window_glass') return false;
    if (mat.transparent && mat.opacity < 0.22) return false;
  }
  return true;
}

export class MeasureTool3D {
  public readonly group = new THREE.Group();

  private enabled = false;
  private lockMode: MeasureLockMode = 'free';
  private pendingStart: { pos: THREE.Vector3; normal: THREE.Vector3 } | null = null;
  private hoverHit: { pos: THREE.Vector3; normal: THREE.Vector3 } | null = null;
  private segments: InternalSegment[] = [];
  private nextId = 1;
  private onChange: (snapshot: MeasureSnapshot) => void;
  private onRequestRender: () => void;

  // Shared geometries & materials
  private readonly markerSphereGeo = new THREE.SphereGeometry(0.024, 14, 10);
  private readonly reticleRingGeo = new THREE.RingGeometry(0.028, 0.046, 24);
  private readonly reticleDotGeo = new THREE.SphereGeometry(0.012, 12, 8);
  private readonly rodUnitGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 1, 10, 1);

  private readonly hoverMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    depthTest: false,
    transparent: true,
    opacity: 0.92,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  private readonly startMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    depthTest: false,
    transparent: true,
    opacity: 0.98,
    toneMapped: false,
  });
  private readonly previewLineMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    depthTest: false,
    transparent: true,
    opacity: 0.85,
    toneMapped: false,
  });
  private readonly segmentLineMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    depthTest: true,
    toneMapped: false,
  });
  private readonly segmentXrayMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    depthTest: false,
    transparent: true,
    opacity: 0.28,
    toneMapped: false,
  });
  private readonly verticalLineMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    depthTest: true,
    toneMapped: false,
  });
  private readonly verticalXrayMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    depthTest: false,
    transparent: true,
    opacity: 0.3,
    toneMapped: false,
  });
  private readonly endpointMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    depthTest: false,
    toneMapped: false,
  });

  private readonly hoverGroup = new THREE.Group();
  private readonly startMarker: THREE.Mesh;
  private readonly previewRod: THREE.Mesh;
  private readonly previewEndMarker: THREE.Mesh;

  constructor(options: {
    onChange: (snapshot: MeasureSnapshot) => void;
    onRequestRender: () => void;
  }) {
    this.onChange = options.onChange;
    this.onRequestRender = options.onRequestRender;
    this.group.name = 'MeasureToolGroup';
    this.group.renderOrder = 20;

    // Hover surface reticle
    const ring = new THREE.Mesh(this.reticleRingGeo, this.hoverMat);
    const dot = new THREE.Mesh(this.reticleDotGeo, this.hoverMat);
    ring.renderOrder = 25;
    dot.renderOrder = 25;
    this.hoverGroup.add(ring, dot);
    this.hoverGroup.visible = false;
    this.group.add(this.hoverGroup);

    // Pending start marker
    this.startMarker = new THREE.Mesh(this.markerSphereGeo, this.startMat);
    this.startMarker.renderOrder = 26;
    this.startMarker.visible = false;
    this.group.add(this.startMarker);

    // Live rubber-band rod & snapped preview endpoint
    this.previewRod = new THREE.Mesh(this.rodUnitGeo, this.previewLineMat);
    this.previewRod.renderOrder = 24;
    this.previewRod.visible = false;
    this.group.add(this.previewRod);

    this.previewEndMarker = new THREE.Mesh(this.markerSphereGeo, this.hoverMat);
    this.previewEndMarker.scale.setScalar(0.85);
    this.previewEndMarker.renderOrder = 25;
    this.previewEndMarker.visible = false;
    this.group.add(this.previewEndMarker);
  }

  public setEnabled(enabled: boolean) {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    if (!enabled) {
      this.hoverHit = null;
      this.hoverGroup.visible = false;
      this.cancelActive();
    }
    this.onRequestRender();
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setLockMode(mode: MeasureLockMode) {
    if (this.lockMode === mode) return;
    this.lockMode = mode;
    this.refreshPreviewVisuals();
    this.emitSnapshot();
    this.onRequestRender();
  }

  public getLockMode(): MeasureLockMode {
    return this.lockMode;
  }

  private raycastSurface(
    ndcX: number,
    ndcY: number,
    camera: THREE.Camera,
    targets: THREE.Object3D[],
    recursive: boolean
  ): { pos: THREE.Vector3; normal: THREE.Vector3 } | null {
    _ndc.set(ndcX, ndcY);
    _raycaster.setFromCamera(_ndc, camera);
    _raycaster.near = 0.04;
    _raycaster.far = 85;
    const hits = _raycaster.intersectObjects(targets, recursive);
    for (const hit of hits) {
      if (!isMeasureSurfaceHit(hit)) continue;
      if (hit.face) {
        _normalMat.getNormalMatrix(hit.object.matrixWorld);
        _norm.copy(hit.face.normal).applyMatrix3(_normalMat).normalize();
      } else {
        _norm.set(0, 1, 0);
      }
      // Ensure normal faces toward camera
      if (_norm.dot(_raycaster.ray.direction) > 0) {
        _norm.negate();
      }
      // Subtle surface offset along normal so markers sit flush on walls without z-fighting
      const pos = hit.point.clone().addScaledVector(_norm, 0.008);
      return { pos, normal: _norm.clone() };
    }
    return null;
  }

  private constrainEndPoint(start: THREE.Vector3, rawEnd: THREE.Vector3): THREE.Vector3 {
    const out = rawEnd.clone();
    if (this.lockMode === 'horizontal') {
      out.y = start.y;
    } else if (this.lockMode === 'vertical') {
      out.x = start.x;
      out.z = start.z;
    }
    return out;
  }

  private positionRodBetween(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
    _dir.subVectors(b, a);
    const len = _dir.length();
    if (len < 1e-4) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    _mid.addVectors(a, b).multiplyScalar(0.5);
    mesh.position.copy(_mid);
    mesh.scale.set(1, len, 1);
    _dir.divideScalar(len);
    _quat.setFromUnitVectors(_yAxis, _dir);
    mesh.quaternion.copy(_quat);
  }

  private refreshPreviewVisuals() {
    if (!this.enabled || !this.hoverHit) {
      this.hoverGroup.visible = false;
      this.previewRod.visible = false;
      this.previewEndMarker.visible = false;
      return;
    }

    this.hoverGroup.visible = true;
    this.hoverGroup.position.copy(this.hoverHit.pos);
    _quat.setFromUnitVectors(_zAxis, this.hoverHit.normal);
    this.hoverGroup.quaternion.copy(_quat);

    if (this.pendingStart) {
      const endPos = this.constrainEndPoint(this.pendingStart.pos, this.hoverHit.pos);
      this.positionRodBetween(this.previewRod, this.pendingStart.pos, endPos);
      this.previewEndMarker.visible = true;
      this.previewEndMarker.position.copy(endPos);
    } else {
      this.previewRod.visible = false;
      this.previewEndMarker.visible = false;
    }
  }

  public updateHover(
    ndcX: number,
    ndcY: number,
    camera: THREE.Camera,
    targets: THREE.Object3D[],
    recursive = true
  ) {
    if (!this.enabled) return;
    const hit = this.raycastSurface(ndcX, ndcY, camera, targets, recursive);
    this.hoverHit = hit;
    this.refreshPreviewVisuals();
    if (this.pendingStart) {
      this.emitSnapshot();
    }
    this.onRequestRender();
  }

  public clearHover() {
    if (!this.hoverHit) return;
    this.hoverHit = null;
    this.refreshPreviewVisuals();
    if (this.pendingStart) {
      this.emitSnapshot();
    }
    this.onRequestRender();
  }

  public handleClick(
    ndcX: number,
    ndcY: number,
    camera: THREE.Camera,
    targets: THREE.Object3D[],
    recursive = true
  ): boolean {
    if (!this.enabled) return false;
    const hit = this.raycastSurface(ndcX, ndcY, camera, targets, recursive);
    if (!hit) return false;

    this.hoverHit = hit;

    if (!this.pendingStart) {
      this.pendingStart = hit;
      this.startMarker.position.copy(hit.pos);
      this.startMarker.visible = true;
      this.refreshPreviewVisuals();
      this.emitSnapshot();
      this.onRequestRender();
      return true;
    }

    const start = this.pendingStart.pos.clone();
    const end = this.constrainEndPoint(start, hit.pos);
    const len = start.distanceTo(end);

    if (len < 0.015) {
      return true;
    }

    this.addCompletedSegment(start, end);
    this.pendingStart = null;
    this.startMarker.visible = false;
    this.refreshPreviewVisuals();
    this.emitSnapshot();
    this.onRequestRender();
    return true;
  }

  private addCompletedSegment(a: THREE.Vector3, b: THREE.Vector3) {
    const id = `m_${this.nextId++}`;
    const segGroup = new THREE.Group();
    segGroup.name = `MeasureSeg_${id}`;

    const isVertical =
      this.lockMode === 'vertical' ||
      (Math.abs(b.y - a.y) > 0.25 && Math.hypot(b.x - a.x, b.z - a.z) < 0.08);
    const solidMat = isVertical ? this.verticalLineMat : this.segmentLineMat;
    const xrayMat = isVertical ? this.verticalXrayMat : this.segmentXrayMat;

    const rodSolid = new THREE.Mesh(this.rodUnitGeo, solidMat);
    this.positionRodBetween(rodSolid, a, b);
    segGroup.add(rodSolid);

    const rodXray = new THREE.Mesh(this.rodUnitGeo, xrayMat);
    this.positionRodBetween(rodXray, a, b);
    rodXray.renderOrder = 22;
    segGroup.add(rodXray);

    const mA = new THREE.Mesh(this.markerSphereGeo, this.endpointMat);
    mA.position.copy(a);
    mA.renderOrder = 26;
    const mB = new THREE.Mesh(this.markerSphereGeo, this.endpointMat);
    mB.position.copy(b);
    mB.renderOrder = 26;

    const ringA = new THREE.Mesh(this.reticleRingGeo, solidMat);
    ringA.position.copy(a);
    ringA.lookAt(b);
    ringA.renderOrder = 25;

    const ringB = new THREE.Mesh(this.reticleRingGeo, solidMat);
    ringB.position.copy(b);
    ringB.lookAt(a);
    ringB.renderOrder = 25;

    segGroup.add(mA, mB, ringA, ringB);
    this.group.add(segGroup);

    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;

    this.segments.push({
      id,
      a,
      b,
      mid,
      lengthM: a.distanceTo(b),
      horizM: Math.hypot(dx, dz),
      vertM: Math.abs(dy),
      lockMode: this.lockMode,
      group: segGroup,
    });
  }

  public cancelActive(): boolean {
    if (!this.pendingStart) return false;
    this.pendingStart = null;
    this.startMarker.visible = false;
    this.refreshPreviewVisuals();
    this.emitSnapshot();
    this.onRequestRender();
    return true;
  }

  public undoLast(): boolean {
    if (this.cancelActive()) return true;
    const last = this.segments.pop();
    if (!last) return false;
    this.group.remove(last.group);
    this.emitSnapshot();
    this.onRequestRender();
    return true;
  }

  public removeSegment(id: string) {
    const idx = this.segments.findIndex((s) => s.id === id);
    if (idx < 0) return;
    const [seg] = this.segments.splice(idx, 1);
    this.group.remove(seg.group);
    this.emitSnapshot();
    this.onRequestRender();
  }

  public clearAll() {
    this.pendingStart = null;
    this.startMarker.visible = false;
    for (const seg of this.segments) {
      this.group.remove(seg.group);
    }
    this.segments = [];
    this.refreshPreviewVisuals();
    this.emitSnapshot();
    this.onRequestRender();
  }

  public syncLabelPositions(
    camera: THREE.Camera,
    width: number,
    height: number,
    domNodes: Map<string, HTMLElement>
  ) {
    if (!width || !height) return;

    const placeNode = (el: HTMLElement | undefined, worldPos: THREE.Vector3 | null) => {
      if (!el) return;
      if (!worldPos) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }
      _proj.copy(worldPos).project(camera);
      if (_proj.z < -1 || _proj.z > 1) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }
      const x = (_proj.x * 0.5 + 0.5) * width;
      const y = (-_proj.y * 0.5 + 0.5) * height;
      if (x < -80 || x > width + 80 || y < -50 || y > height + 50) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    };

    for (const seg of this.segments) {
      placeNode(domNodes.get(seg.id), seg.mid);
    }

    if (this.enabled && this.pendingStart && this.hoverHit) {
      const endPos = this.constrainEndPoint(this.pendingStart.pos, this.hoverHit.pos);
      _mid.addVectors(this.pendingStart.pos, endPos).multiplyScalar(0.5);
      placeNode(domNodes.get('__live__'), _mid);
    } else {
      placeNode(domNodes.get('__live__'), null);
    }
  }

  private emitSnapshot() {
    let livePreview: MeasureLivePreview | null = null;
    if (this.enabled && this.pendingStart && this.hoverHit) {
      const endPos = this.constrainEndPoint(this.pendingStart.pos, this.hoverHit.pos);
      const dx = endPos.x - this.pendingStart.pos.x;
      const dy = endPos.y - this.pendingStart.pos.y;
      const dz = endPos.z - this.pendingStart.pos.z;
      const mid = new THREE.Vector3().addVectors(this.pendingStart.pos, endPos).multiplyScalar(0.5);
      livePreview = {
        lengthM: this.pendingStart.pos.distanceTo(endPos),
        horizM: Math.hypot(dx, dz),
        vertM: Math.abs(dy),
        mid: [mid.x, mid.y, mid.z],
      };
    }

    this.onChange({
      hasPendingStart: Boolean(this.pendingStart),
      pendingStart: this.pendingStart
        ? [this.pendingStart.pos.x, this.pendingStart.pos.y, this.pendingStart.pos.z]
        : null,
      livePreview,
      segments: this.segments.map((s) => ({
        id: s.id,
        lengthM: s.lengthM,
        horizM: s.horizM,
        vertM: s.vertM,
        lockMode: s.lockMode,
        a: [s.a.x, s.a.y, s.a.z],
        b: [s.b.x, s.b.y, s.b.z],
        mid: [s.mid.x, s.mid.y, s.mid.z],
      })),
    });
  }

  public dispose() {
    this.clearAll();
    this.markerSphereGeo.dispose();
    this.reticleRingGeo.dispose();
    this.reticleDotGeo.dispose();
    this.rodUnitGeo.dispose();
    this.hoverMat.dispose();
    this.startMat.dispose();
    this.previewLineMat.dispose();
    this.segmentLineMat.dispose();
    this.segmentXrayMat.dispose();
    this.verticalLineMat.dispose();
    this.verticalXrayMat.dispose();
    this.endpointMat.dispose();
  }
}
