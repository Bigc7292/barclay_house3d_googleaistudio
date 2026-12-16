import * as THREE from 'three';

export type MeasureToolMode = 'distance' | 'area';
export type MeasureLockMode = 'free' | 'horizontal' | 'vertical';
export type MeasureUnit = 'm' | 'ft';
export type MeasureSnapKind = 'surface' | 'edge' | 'corner';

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

export interface MeasureAreaSnapshot {
  id: string;
  areaSqm: number;
  perimeterM: number;
  vertexCount: number;
  centroid: readonly [number, number, number];
  vertices: ReadonlyArray<readonly [number, number, number]>;
}

export interface MeasureLivePreview {
  lengthM: number;
  horizM: number;
  vertM: number;
  mid: readonly [number, number, number];
  snapKind: MeasureSnapKind;
}

export interface MeasureLiveAreaPreview {
  areaSqm: number;
  perimeterM: number;
  pointCount: number;
  centroid: readonly [number, number, number];
  canClose: boolean;
  willSnapClose: boolean;
}

export interface MeasureSnapshot {
  toolMode: MeasureToolMode;
  snapKind: MeasureSnapKind | null;
  hasPendingStart: boolean;
  pendingStart: readonly [number, number, number] | null;
  livePreview: MeasureLivePreview | null;
  liveAreaPreview: MeasureLiveAreaPreview | null;
  segments: ReadonlyArray<MeasureSegmentSnapshot>;
  areas: ReadonlyArray<MeasureAreaSnapshot>;
}

export interface SerializedMeasureState {
  segments: Array<{
    a: readonly [number, number, number];
    b: readonly [number, number, number];
    lockMode: MeasureLockMode;
  }>;
  areas: Array<{
    vertices: Array<readonly [number, number, number]>;
  }>;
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

interface InternalArea {
  id: string;
  vertices: THREE.Vector3[];
  centroid: THREE.Vector3;
  areaSqm: number;
  perimeterM: number;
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
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _edgeClosest = new THREE.Vector3();
const _edgeLine = new THREE.Line3();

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

export function formatArea(areaSqm: number, unit: MeasureUnit): string {
  if (unit === 'ft') {
    const sqFt = Math.max(0, areaSqm * 10.7639104);
    return `${sqFt.toFixed(sqFt >= 100 ? 0 : 1)} sq ft`;
  }
  return `${areaSqm.toFixed(2)} m²`;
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

function computePlanarPolygonStats(points: THREE.Vector3[]): {
  areaSqm: number;
  perimeterM: number;
  centroid: THREE.Vector3;
} {
  const n = points.length;
  let perimeterM = 0;
  const centroid = new THREE.Vector3();
  if (n === 0) return { areaSqm: 0, perimeterM: 0, centroid };

  for (let i = 0; i < n; i++) {
    centroid.add(points[i]);
    if (n >= 2) {
      const next = points[(i + 1) % n];
      perimeterM += points[i].distanceTo(next);
    }
  }
  centroid.divideScalar(n);

  if (n < 3) {
    return { areaSqm: 0, perimeterM, centroid };
  }

  // Shoelace area on XZ ground projection
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    sum += p1.x * p2.z - p2.x * p1.z;
  }
  return {
    areaSqm: Math.abs(sum) * 0.5,
    perimeterM,
    centroid,
  };
}

export class MeasureTool3D {
  public readonly group = new THREE.Group();

  private enabled = false;
  private toolMode: MeasureToolMode = 'distance';
  private lockMode: MeasureLockMode = 'free';
  private snapCorners = true;

  private pendingStart: { pos: THREE.Vector3; normal: THREE.Vector3 } | null = null;
  private areaDraftPoints: THREE.Vector3[] = [];
  private hoverHit: {
    pos: THREE.Vector3;
    normal: THREE.Vector3;
    snapKind: MeasureSnapKind;
  } | null = null;

  private segments: InternalSegment[] = [];
  private areas: InternalArea[] = [];
  private nextId = 1;
  private nextAreaId = 1;
  private onChange: (snapshot: MeasureSnapshot) => void;
  private onRequestRender: () => void;

  // Shared geometries & materials
  private readonly markerSphereGeo = new THREE.SphereGeometry(0.024, 14, 10);
  private readonly reticleRingGeo = new THREE.RingGeometry(0.028, 0.046, 24);
  private readonly cornerDiamondGeo = new THREE.RingGeometry(0.036, 0.056, 4);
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
  private readonly cornerSnapMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    depthTest: false,
    transparent: true,
    opacity: 0.98,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  private readonly edgeSnapMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    depthTest: false,
    transparent: true,
    opacity: 0.95,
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
  private readonly areaEdgeMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    depthTest: false,
    transparent: true,
    opacity: 0.92,
    toneMapped: false,
  });
  private readonly areaFillMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  private readonly areaDraftFillMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.16,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  private readonly endpointMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    depthTest: false,
    toneMapped: false,
  });

  private readonly hoverGroup = new THREE.Group();
  private readonly hoverRing: THREE.Mesh;
  private readonly hoverCornerDiamond: THREE.Mesh;
  private readonly hoverDot: THREE.Mesh;
  private readonly startMarker: THREE.Mesh;
  private readonly previewRod: THREE.Mesh;
  private readonly previewEndMarker: THREE.Mesh;
  private readonly areaDraftGroup = new THREE.Group();

  constructor(options: {
    onChange: (snapshot: MeasureSnapshot) => void;
    onRequestRender: () => void;
  }) {
    this.onChange = options.onChange;
    this.onRequestRender = options.onRequestRender;
    this.group.name = 'MeasureToolGroup';
    this.group.renderOrder = 20;

    // Hover surface reticle + corner-snap diamond
    this.hoverRing = new THREE.Mesh(this.reticleRingGeo, this.hoverMat);
    this.hoverCornerDiamond = new THREE.Mesh(this.cornerDiamondGeo, this.cornerSnapMat);
    this.hoverDot = new THREE.Mesh(this.reticleDotGeo, this.hoverMat);
    this.hoverRing.renderOrder = 25;
    this.hoverCornerDiamond.renderOrder = 26;
    this.hoverDot.renderOrder = 26;
    this.hoverCornerDiamond.visible = false;
    this.hoverGroup.add(this.hoverRing, this.hoverCornerDiamond, this.hoverDot);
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

    // Draft polygon group
    this.areaDraftGroup.renderOrder = 23;
    this.group.add(this.areaDraftGroup);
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

  public setToolMode(mode: MeasureToolMode) {
    if (this.toolMode === mode) return;
    this.toolMode = mode;
    this.cancelActive();
    this.refreshPreviewVisuals();
    this.emitSnapshot();
    this.onRequestRender();
  }

  public setLockMode(mode: MeasureLockMode) {
    if (this.lockMode === mode) return;
    this.lockMode = mode;
    this.refreshPreviewVisuals();
    this.emitSnapshot();
    this.onRequestRender();
  }

  public setSnapCorners(enabled: boolean) {
    if (this.snapCorners === enabled) return;
    this.snapCorners = enabled;
    this.onRequestRender();
  }

  private raycastSurface(
    ndcX: number,
    ndcY: number,
    camera: THREE.Camera,
    targets: THREE.Object3D[],
    recursive: boolean
  ): { pos: THREE.Vector3; normal: THREE.Vector3; snapKind: MeasureSnapKind } | null {
    _ndc.set(ndcX, ndcY);
    _raycaster.setFromCamera(_ndc, camera);
    _raycaster.near = 0.04;
    _raycaster.far = 85;
    const hits = _raycaster.intersectObjects(targets, recursive);

    for (const hit of hits) {
      if (!isMeasureSurfaceHit(hit)) continue;
      const mesh = hit.object as THREE.Mesh;

      if (hit.face) {
        _normalMat.getNormalMatrix(mesh.matrixWorld);
        _norm.copy(hit.face.normal).applyMatrix3(_normalMat).normalize();
      } else {
        _norm.set(0, 1, 0);
      }
      if (_norm.dot(_raycaster.ray.direction) > 0) {
        _norm.negate();
      }

      let finalPoint = hit.point.clone();
      let snapKind: MeasureSnapKind = 'surface';

      // Magnetic Corner & Edge Snapping on triangle geometry vertices
      if (this.snapCorners && hit.face && mesh.geometry?.attributes?.position) {
        const posAttr = mesh.geometry.attributes.position;
        _vA.fromBufferAttribute(posAttr, hit.face.a).applyMatrix4(mesh.matrixWorld);
        _vB.fromBufferAttribute(posAttr, hit.face.b).applyMatrix4(mesh.matrixWorld);
        _vC.fromBufferAttribute(posAttr, hit.face.c).applyMatrix4(mesh.matrixWorld);

        const cornerThreshold = 0.11;
        const edgeThreshold = 0.055;
        let bestCornerDist = cornerThreshold;
        let bestCorner: THREE.Vector3 | null = null;

        for (const v of [_vA, _vB, _vC]) {
          const d = v.distanceTo(hit.point);
          if (d < bestCornerDist) {
            bestCornerDist = d;
            bestCorner = v;
          }
        }

        if (bestCorner) {
          finalPoint = bestCorner.clone();
          snapKind = 'corner';
        } else {
          let bestEdgeDist = edgeThreshold;
          let bestEdgePt: THREE.Vector3 | null = null;
          const edges: ReadonlyArray<readonly [THREE.Vector3, THREE.Vector3]> = [
            [_vA, _vB],
            [_vB, _vC],
            [_vC, _vA],
          ];
          for (const [e0, e1] of edges) {
            _edgeLine.set(e0, e1);
            _edgeLine.closestPointToPoint(hit.point, true, _edgeClosest);
            const d = _edgeClosest.distanceTo(hit.point);
            if (d < bestEdgeDist) {
              bestEdgeDist = d;
              bestEdgePt = _edgeClosest.clone();
            }
          }
          if (bestEdgePt) {
            finalPoint = bestEdgePt;
            snapKind = 'edge';
          }
        }
      }

      const pos = finalPoint.addScaledVector(_norm, 0.008);
      return { pos, normal: _norm.clone(), snapKind };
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

  private clearGroupChildren(g: THREE.Group, disposeGeo = false) {
    while (g.children.length > 0) {
      const child = g.children[g.children.length - 1];
      g.remove(child);
      if (disposeGeo && (child as THREE.Mesh).geometry) {
        const geo = (child as THREE.Mesh).geometry;
        if (
          geo !== this.markerSphereGeo &&
          geo !== this.reticleRingGeo &&
          geo !== this.cornerDiamondGeo &&
          geo !== this.reticleDotGeo &&
          geo !== this.rodUnitGeo
        ) {
          geo.dispose();
        }
      }
    }
  }

  private rebuildAreaDraftVisuals() {
    this.clearGroupChildren(this.areaDraftGroup, true);
    if (!this.enabled || this.toolMode !== 'area' || this.areaDraftPoints.length === 0) {
      return;
    }

    const pts = [...this.areaDraftPoints];
    let livePt: THREE.Vector3 | null = null;
    if (this.hoverHit) {
      const baseY = pts[0].y;
      livePt = new THREE.Vector3(this.hoverHit.pos.x, baseY, this.hoverHit.pos.z);
      if (pts.length >= 3 && livePt.distanceTo(pts[0]) < 0.24) {
        livePt.copy(pts[0]);
      }
    }

    for (let i = 0; i < pts.length; i++) {
      const m = new THREE.Mesh(
        this.markerSphereGeo,
        i === 0 ? this.startMat : this.endpointMat
      );
      m.position.copy(pts[i]);
      m.renderOrder = 26;
      this.areaDraftGroup.add(m);

      if (i > 0) {
        const rod = new THREE.Mesh(this.rodUnitGeo, this.areaEdgeMat);
        this.positionRodBetween(rod, pts[i - 1], pts[i]);
        rod.renderOrder = 25;
        this.areaDraftGroup.add(rod);
      }
    }

    if (livePt) {
      const last = pts[pts.length - 1];
      if (last.distanceTo(livePt) > 0.01) {
        const previewEdge = new THREE.Mesh(this.rodUnitGeo, this.previewLineMat);
        this.positionRodBetween(previewEdge, last, livePt);
        previewEdge.renderOrder = 25;
        this.areaDraftGroup.add(previewEdge);
      }
      if (pts.length >= 2 && livePt.distanceTo(pts[0]) > 0.01) {
        const closeEdge = new THREE.Mesh(this.rodUnitGeo, this.areaEdgeMat);
        this.positionRodBetween(closeEdge, livePt, pts[0]);
        closeEdge.renderOrder = 24;
        this.areaDraftGroup.add(closeEdge);
      }
    }

    const fillPts = livePt ? [...pts, livePt] : pts;
    if (fillPts.length >= 3) {
      const shape = new THREE.Shape();
      fillPts.forEach((p, idx) => {
        if (idx === 0) shape.moveTo(p.x, -p.z);
        else shape.lineTo(p.x, -p.z);
      });
      shape.closePath();
      const fillGeo = new THREE.ShapeGeometry(shape);
      fillGeo.rotateX(-Math.PI / 2);
      const fillMesh = new THREE.Mesh(fillGeo, this.areaDraftFillMat);
      fillMesh.position.y = pts[0].y + 0.012;
      fillMesh.renderOrder = 22;
      this.areaDraftGroup.add(fillMesh);
    }
  }

  private refreshPreviewVisuals() {
    if (!this.enabled || !this.hoverHit) {
      this.hoverGroup.visible = false;
      this.previewRod.visible = false;
      this.previewEndMarker.visible = false;
      this.rebuildAreaDraftVisuals();
      return;
    }

    this.hoverGroup.visible = true;
    this.hoverGroup.position.copy(this.hoverHit.pos);
    _quat.setFromUnitVectors(_zAxis, this.hoverHit.normal);
    this.hoverGroup.quaternion.copy(_quat);

    if (this.hoverHit.snapKind === 'corner') {
      this.hoverRing.visible = false;
      this.hoverCornerDiamond.visible = true;
      this.hoverDot.material = this.cornerSnapMat;
    } else if (this.hoverHit.snapKind === 'edge') {
      this.hoverRing.visible = true;
      this.hoverRing.material = this.edgeSnapMat;
      this.hoverCornerDiamond.visible = false;
      this.hoverDot.material = this.edgeSnapMat;
    } else {
      this.hoverRing.visible = true;
      this.hoverRing.material = this.hoverMat;
      this.hoverCornerDiamond.visible = false;
      this.hoverDot.material = this.hoverMat;
    }

    if (this.toolMode === 'distance' && this.pendingStart) {
      const endPos = this.constrainEndPoint(this.pendingStart.pos, this.hoverHit.pos);
      this.positionRodBetween(this.previewRod, this.pendingStart.pos, endPos);
      this.previewEndMarker.visible = true;
      this.previewEndMarker.position.copy(endPos);
    } else {
      this.previewRod.visible = false;
      this.previewEndMarker.visible = false;
    }

    this.rebuildAreaDraftVisuals();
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
    const prevSnap = this.hoverHit?.snapKind ?? null;
    this.hoverHit = hit;
    this.refreshPreviewVisuals();
    if (
      this.pendingStart ||
      this.areaDraftPoints.length > 0 ||
      prevSnap !== (hit?.snapKind ?? null)
    ) {
      this.emitSnapshot();
    }
    this.onRequestRender();
  }

  public clearHover() {
    if (!this.hoverHit) return;
    this.hoverHit = null;
    this.refreshPreviewVisuals();
    if (this.pendingStart || this.areaDraftPoints.length > 0) {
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

    if (this.toolMode === 'area') {
      const pt =
        this.areaDraftPoints.length === 0
          ? hit.pos.clone()
          : new THREE.Vector3(hit.pos.x, this.areaDraftPoints[0].y, hit.pos.z);

      if (this.areaDraftPoints.length >= 3 && pt.distanceTo(this.areaDraftPoints[0]) < 0.24) {
        this.completeAreaPolygon();
        return true;
      }

      const last = this.areaDraftPoints[this.areaDraftPoints.length - 1];
      if (!last || last.distanceTo(pt) >= 0.05) {
        this.areaDraftPoints.push(pt);
        this.refreshPreviewVisuals();
        this.emitSnapshot();
        this.onRequestRender();
      }
      return true;
    }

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

    this.addCompletedSegment(start, end, this.lockMode);
    this.pendingStart = null;
    this.startMarker.visible = false;
    this.refreshPreviewVisuals();
    this.emitSnapshot();
    this.onRequestRender();
    return true;
  }

  public completeAreaPolygon(): boolean {
    if (this.areaDraftPoints.length < 3) return false;
    const verts = this.areaDraftPoints.map((p) => p.clone());
    this.areaDraftPoints = [];
    this.addCompletedArea(verts);
    this.refreshPreviewVisuals();
    this.emitSnapshot();
    this.onRequestRender();
    return true;
  }

  private addCompletedSegment(
    a: THREE.Vector3,
    b: THREE.Vector3,
    lockMode: MeasureLockMode
  ) {
    const id = `m_${this.nextId++}`;
    const segGroup = new THREE.Group();
    segGroup.name = `MeasureSeg_${id}`;

    const isVertical =
      lockMode === 'vertical' ||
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
      lockMode,
      group: segGroup,
    });
  }

  private addCompletedArea(vertices: THREE.Vector3[]) {
    const id = `a_${this.nextAreaId++}`;
    const areaGroup = new THREE.Group();
    areaGroup.name = `MeasureArea_${id}`;

    const shape = new THREE.Shape();
    vertices.forEach((p, idx) => {
      if (idx === 0) shape.moveTo(p.x, -p.z);
      else shape.lineTo(p.x, -p.z);
    });
    shape.closePath();

    const fillGeo = new THREE.ShapeGeometry(shape);
    fillGeo.rotateX(-Math.PI / 2);
    const fillMesh = new THREE.Mesh(fillGeo, this.areaFillMat);
    fillMesh.position.y = vertices[0].y + 0.012;
    fillMesh.renderOrder = 21;
    areaGroup.add(fillMesh);

    for (let i = 0; i < vertices.length; i++) {
      const pA = vertices[i];
      const pB = vertices[(i + 1) % vertices.length];
      const rod = new THREE.Mesh(this.rodUnitGeo, this.areaEdgeMat);
      this.positionRodBetween(rod, pA, pB);
      rod.renderOrder = 24;
      areaGroup.add(rod);

      const dot = new THREE.Mesh(this.markerSphereGeo, this.endpointMat);
      dot.position.copy(pA);
      dot.renderOrder = 26;
      areaGroup.add(dot);
    }

    this.group.add(areaGroup);
    const stats = computePlanarPolygonStats(vertices);
    this.areas.push({
      id,
      vertices,
      centroid: stats.centroid.clone().setY(vertices[0].y + 0.04),
      areaSqm: stats.areaSqm,
      perimeterM: stats.perimeterM,
      group: areaGroup,
    });
  }

  public cancelActive(): boolean {
    let changed = false;
    if (this.pendingStart) {
      this.pendingStart = null;
      this.startMarker.visible = false;
      changed = true;
    }
    if (this.areaDraftPoints.length > 0) {
      this.areaDraftPoints = [];
      changed = true;
    }
    if (!changed) return false;
    this.refreshPreviewVisuals();
    this.emitSnapshot();
    this.onRequestRender();
    return true;
  }

  public undoLast(): boolean {
    if (this.toolMode === 'area') {
      if (this.areaDraftPoints.length > 0) {
        this.areaDraftPoints.pop();
        this.refreshPreviewVisuals();
        this.emitSnapshot();
        this.onRequestRender();
        return true;
      }
      const lastArea = this.areas.pop();
      if (!lastArea) return false;
      this.group.remove(lastArea.group);
      this.clearGroupChildren(lastArea.group, true);
      this.emitSnapshot();
      this.onRequestRender();
      return true;
    }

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

  public removeArea(id: string) {
    const idx = this.areas.findIndex((a) => a.id === id);
    if (idx < 0) return;
    const [area] = this.areas.splice(idx, 1);
    this.group.remove(area.group);
    this.clearGroupChildren(area.group, true);
    this.emitSnapshot();
    this.onRequestRender();
  }

  public clearAll() {
    this.pendingStart = null;
    this.startMarker.visible = false;
    this.areaDraftPoints = [];
    for (const seg of this.segments) {
      this.group.remove(seg.group);
    }
    for (const area of this.areas) {
      this.group.remove(area.group);
      this.clearGroupChildren(area.group, true);
    }
    this.segments = [];
    this.areas = [];
    this.refreshPreviewVisuals();
    this.emitSnapshot();
    this.onRequestRender();
  }

  public exportState(): SerializedMeasureState {
    return {
      segments: this.segments.map((s) => ({
        a: [Number(s.a.x.toFixed(3)), Number(s.a.y.toFixed(3)), Number(s.a.z.toFixed(3))],
        b: [Number(s.b.x.toFixed(3)), Number(s.b.y.toFixed(3)), Number(s.b.z.toFixed(3))],
        lockMode: s.lockMode,
      })),
      areas: this.areas.map((a) => ({
        vertices: a.vertices.map((v) => [
          Number(v.x.toFixed(3)),
          Number(v.y.toFixed(3)),
          Number(v.z.toFixed(3)),
        ]),
      })),
    };
  }

  public importState(saved: SerializedMeasureState | null | undefined) {
    this.clearAll();
    if (!saved) return;
    for (const seg of saved.segments ?? []) {
      if (seg.a?.length === 3 && seg.b?.length === 3) {
        const va = new THREE.Vector3(seg.a[0], seg.a[1], seg.a[2]);
        const vb = new THREE.Vector3(seg.b[0], seg.b[1], seg.b[2]);
        if (va.distanceTo(vb) >= 0.015) {
          this.addCompletedSegment(va, vb, seg.lockMode ?? 'free');
        }
      }
    }
    for (const area of saved.areas ?? []) {
      if (Array.isArray(area.vertices) && area.vertices.length >= 3) {
        const verts = area.vertices
          .filter((v) => v?.length === 3)
          .map((v) => new THREE.Vector3(v[0], v[1], v[2]));
        if (verts.length >= 3) {
          this.addCompletedArea(verts);
        }
      }
    }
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
      if (x < -90 || x > width + 90 || y < -60 || y > height + 60) {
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
    for (const area of this.areas) {
      placeNode(domNodes.get(area.id), area.centroid);
    }

    if (this.enabled && this.toolMode === 'distance' && this.pendingStart && this.hoverHit) {
      const endPos = this.constrainEndPoint(this.pendingStart.pos, this.hoverHit.pos);
      _mid.addVectors(this.pendingStart.pos, endPos).multiplyScalar(0.5);
      placeNode(domNodes.get('__live__'), _mid);
    } else {
      placeNode(domNodes.get('__live__'), null);
    }

    if (this.enabled && this.toolMode === 'area' && this.areaDraftPoints.length >= 2) {
      const pts = [...this.areaDraftPoints];
      if (this.hoverHit) {
        pts.push(new THREE.Vector3(this.hoverHit.pos.x, pts[0].y, this.hoverHit.pos.z));
      }
      const stats = computePlanarPolygonStats(pts);
      placeNode(
        domNodes.get('__live_area__'),
        stats.centroid.clone().setY(pts[0].y + 0.04)
      );
    } else {
      placeNode(domNodes.get('__live_area__'), null);
    }
  }

  private emitSnapshot() {
    let livePreview: MeasureLivePreview | null = null;
    if (this.enabled && this.toolMode === 'distance' && this.pendingStart && this.hoverHit) {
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
        snapKind: this.hoverHit.snapKind,
      };
    }

    let liveAreaPreview: MeasureLiveAreaPreview | null = null;
    if (this.enabled && this.toolMode === 'area' && this.areaDraftPoints.length > 0) {
      const pts = [...this.areaDraftPoints];
      let willSnapClose = false;
      if (this.hoverHit) {
        const hoverPt = new THREE.Vector3(this.hoverHit.pos.x, pts[0].y, this.hoverHit.pos.z);
        if (pts.length >= 3 && hoverPt.distanceTo(pts[0]) < 0.24) {
          willSnapClose = true;
        } else {
          pts.push(hoverPt);
        }
      }
      const stats = computePlanarPolygonStats(pts);
      liveAreaPreview = {
        areaSqm: stats.areaSqm,
        perimeterM: stats.perimeterM,
        pointCount: this.areaDraftPoints.length,
        centroid: [stats.centroid.x, pts[0].y + 0.04, stats.centroid.z],
        canClose: this.areaDraftPoints.length >= 3,
        willSnapClose,
      };
    }

    this.onChange({
      toolMode: this.toolMode,
      snapKind: this.enabled ? this.hoverHit?.snapKind ?? null : null,
      hasPendingStart: Boolean(this.pendingStart) || this.areaDraftPoints.length > 0,
      pendingStart: this.pendingStart
        ? [this.pendingStart.pos.x, this.pendingStart.pos.y, this.pendingStart.pos.z]
        : null,
      livePreview,
      liveAreaPreview,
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
      areas: this.areas.map((a) => ({
        id: a.id,
        areaSqm: a.areaSqm,
        perimeterM: a.perimeterM,
        vertexCount: a.vertices.length,
        centroid: [a.centroid.x, a.centroid.y, a.centroid.z],
        vertices: a.vertices.map((v) => [v.x, v.y, v.z] as const),
      })),
    });
  }

  public dispose() {
    this.clearAll();
    this.clearGroupChildren(this.areaDraftGroup, true);
    this.markerSphereGeo.dispose();
    this.reticleRingGeo.dispose();
    this.cornerDiamondGeo.dispose();
    this.reticleDotGeo.dispose();
    this.rodUnitGeo.dispose();
    this.hoverMat.dispose();
    this.cornerSnapMat.dispose();
    this.edgeSnapMat.dispose();
    this.startMat.dispose();
    this.previewLineMat.dispose();
    this.segmentLineMat.dispose();
    this.segmentXrayMat.dispose();
    this.verticalLineMat.dispose();
    this.verticalXrayMat.dispose();
    this.areaEdgeMat.dispose();
    this.areaFillMat.dispose();
    this.areaDraftFillMat.dispose();
    this.endpointMat.dispose();
  }
}
