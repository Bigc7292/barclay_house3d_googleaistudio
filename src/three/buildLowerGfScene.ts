import * as THREE from 'three';
import {
  LOWER_GF_DOORS,
  LOWER_GF_FURNITURE,
  LOWER_GF_POINT_LIGHTS,
  LOWER_GF_ROOMS,
  LOWER_GF_STAIRS,
  LOWER_GF_WALLS,
  WALL_TYPE_SPECS,
  northFacadeZ,
  type LowerGfDoorDef,
  type LowerGfFurnitureDef,
  type WallTypeId,
} from '../data/lowerGfPlan';
import {
  createArtCanvasTexture,
  createCanalNormalTexture,
  createContactShadowTexture,
  createInductionHobTexture,
  createProceduralOakTextures,
  createProceduralPlasterTextures,
  createProceduralQuartzTexture,
  createProceduralTileTextures,
  createTvAmbientTexture,
} from './lowerGfTextures';

export interface LowerGfDoorHandle {
  def: LowerGfDoorDef;
  pivot: THREE.Group;
  hitMesh: THREE.Mesh;
  openRotY: number;
  closedRotY: number;
  curRotY: number;
  open: boolean;
}

export interface LowerGfSceneResources {
  root: THREE.Group;
  ceilingMesh: THREE.Group;
  doors: LowerGfDoorHandle[];
  collidableMeshes: THREE.Object3D[];
  pointLights: THREE.PointLight[];
  backdropMaterials: THREE.MeshBasicMaterial[];
  emissiveMaterials: THREE.MeshStandardMaterial[];
  windowRectLights: THREE.RectAreaLight[];
  canalNormalTex: THREE.Texture;
  setWallTypeOverlay: (enabled: boolean) => void;
  dispose: () => void;
}

export function buildLowerGfScene(options: {
  isMobile: boolean;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
}): LowerGfSceneResources {
  const { isMobile, isSoftwareGl, maxAnisotropy } = options;
  const root = new THREE.Group();
  root.name = 'LowerGroundFloor_CAD';

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const texLoader = new THREE.TextureLoader();
  const mSuffix = isMobile ? '_m' : '';
  const loadTex = (url: string, srgb: boolean, rep = 1) => {
    const t = track(texLoader.load(url));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = isMobile ? 1 : Math.min(8, maxAnisotropy);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace;
    if (rep !== 1) t.repeat.set(rep, rep);
    return t;
  };

  // Procedural paired PBR maps + existing architectural photos
  const oakTexSet = createProceduralOakTextures(maxAnisotropy, isMobile);
  track(oakTexSet.albedo);
  track(oakTexSet.roughness);
  const oakNormal = loadTex(`/tex/oak_n${mSuffix}.jpg`, false, 4.5);

  const fabD = loadTex(`/tex/teddy_d${mSuffix}.jpg`, true, 2.2);
  const fabN = loadTex(`/tex/teddy_n${mSuffix}.jpg`, false, 2.2);
  const fabR = loadTex(`/tex/teddy_r${mSuffix}.jpg`, false, 2.2);

  const streetTex = loadTex('/tex/whitworth.jpg', true, 1);
  const tileTexSet = createProceduralTileTextures(maxAnisotropy, isMobile);
  track(tileTexSet.albedo);
  track(tileTexSet.roughness);

  const plasterTexSet = createProceduralPlasterTextures();
  track(plasterTexSet.albedo);
  track(plasterTexSet.roughness);

  const quartzTex = track(createProceduralQuartzTexture());
  const hobTex = track(createInductionHobTexture());
  const tvTex = track(createTvAmbientTexture());
  const artTextures = [
    track(createArtCanvasTexture(0)),
    track(createArtCanvasTexture(1)),
    track(createArtCanvasTexture(2)),
  ];
  const contactShadowTex = track(createContactShadowTexture());
  const canalNormalTex = track(createCanalNormalTexture());

  // ─── MATERIALS ───
  const floorOakMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdecbb3,
      map: oakTexSet.albedo,
      normalMap: oakNormal,
      roughnessMap: oakTexSet.roughness,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 1.0,
      metalness: 0.0,
    })
  );

  const bathTileMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe3dfd8,
      map: tileTexSet.albedo,
      roughnessMap: tileTexSet.roughness,
      roughness: 0.72,
      metalness: 0.04,
    })
  );

  const stairOakMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc09c72,
      map: oakTexSet.albedo,
      normalMap: oakNormal,
      roughnessMap: oakTexSet.roughness,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.9,
      metalness: 0.0,
    })
  );

  const wallMaterialsByType: Record<WallTypeId, THREE.MeshStandardMaterial> = {
    type1: track(
      new THREE.MeshStandardMaterial({
        color: 0xd8d2c8,
        map: plasterTexSet.albedo,
        roughnessMap: plasterTexSet.roughness,
        roughness: 1.0,
        metalness: 0.0,
      })
    ),
    type2: track(
      new THREE.MeshStandardMaterial({
        color: 0xd0cac0,
        map: plasterTexSet.albedo,
        roughnessMap: plasterTexSet.roughness,
        roughness: 1.0,
        metalness: 0.0,
      })
    ),
    type3: track(
      new THREE.MeshStandardMaterial({
        color: 0xd6cebc,
        map: plasterTexSet.albedo,
        roughnessMap: plasterTexSet.roughness,
        roughness: 0.94,
        metalness: 0.0,
      })
    ),
    type4: track(
      new THREE.MeshStandardMaterial({
        color: 0xcbc5bc,
        map: plasterTexSet.albedo,
        roughnessMap: plasterTexSet.roughness,
        roughness: 1.0,
        metalness: 0.0,
      })
    ),
  };

  const defaultWallColors: Record<WallTypeId, number> = {
    type1: 0xd8d2c8,
    type2: 0xd0cac0,
    type3: 0xd6cebc,
    type4: 0xcbc5bc,
  };

  const ceilingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2ded6,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  const skirtingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9d4ca,
      roughness: 0.52,
      metalness: 0.0,
    })
  );

  const windowFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22262b,
      roughness: 0.34,
      metalness: 0.78,
    })
  );

  const windowGlassMat = track(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          name: 'Window_glass',
          color: 0xdff0ff,
          transparent: true,
          opacity: 0.15,
          roughness: 0.06,
          metalness: 0.08,
          envMapIntensity: 0.95,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshPhysicalMaterial({
          name: 'Window_glass',
          color: 0xeaf4ff,
          transmission: 0.86,
          ior: 1.5,
          thickness: 0.04,
          roughness: 0.05,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          transparent: true,
          opacity: 1.0,
          envMapIntensity: 1.25,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
  );

  const doorTimberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb78f66,
      map: oakTexSet.albedo,
      normalMap: oakNormal,
      roughnessMap: oakTexSet.roughness,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.85,
      metalness: 0.02,
    })
  );

  const brushedSteelMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd4d7dc,
      roughness: 0.25,
      metalness: 0.92,
      anisotropy: 0.75,
      anisotropyRotation: Math.PI * 0.25,
    })
  );

  const brassAccentMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xc9a567,
      roughness: 0.28,
      metalness: 0.9,
      anisotropy: 0.5,
    })
  );

  const sofaFabricMat = track(
    new THREE.MeshPhysicalMaterial({
      map: fabD,
      normalMap: fabN,
      roughnessMap: fabR,
      color: 0xe6dac8,
      roughness: 0.96,
      metalness: 0.0,
      sheen: 0.85,
      sheenRoughness: 0.62,
      sheenColor: new THREE.Color(0xf7eee2),
    })
  );

  const accentFabricMat = track(
    new THREE.MeshPhysicalMaterial({
      map: fabD,
      normalMap: fabN,
      roughnessMap: fabR,
      color: 0x243652,
      roughness: 0.94,
      metalness: 0.0,
      sheen: 0.9,
      sheenRoughness: 0.54,
      sheenColor: new THREE.Color(0x4c6b96),
    })
  );

  const bedLinenMat = track(
    new THREE.MeshPhysicalMaterial({
      map: fabD,
      normalMap: fabN,
      color: 0xdcd7ce,
      roughness: 0.92,
      metalness: 0.0,
      sheen: 0.78,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color(0xf2efe8),
    })
  );

  const pillowFabricMat = track(
    new THREE.MeshPhysicalMaterial({
      map: fabD,
      normalMap: fabN,
      color: 0xe8e4dc,
      roughness: 0.9,
      metalness: 0.0,
      sheen: 0.75,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xf6f3ee),
    })
  );

  const walnutMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x593e29,
      roughness: 0.48,
      metalness: 0.04,
    })
  );

  const kitchenCabMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x343940,
      roughness: 0.46,
      metalness: 0.08,
    })
  );

  const quartzCounterMat = track(
    new THREE.MeshPhysicalMaterial({
      map: quartzTex,
      color: 0xe6e1d8,
      roughness: 0.32,
      metalness: 0.02,
      clearcoat: 0.35,
      clearcoatRoughness: 0.18,
    })
  );

  const ceramicWhiteMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xecece8,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.5,
      clearcoatRoughness: 0.14,
    })
  );

  const hobGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      map: hobTex,
      roughness: 0.14,
      metalness: 0.1,
      clearcoat: 0.8,
      clearcoatRoughness: 0.1,
    })
  );

  const screenGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      map: tvTex,
      emissiveMap: tvTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.38,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.75,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.0,
    })
  );

  const mirrorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd9e1e8,
      roughness: 0.06,
      metalness: 0.92,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.4,
    })
  );

  const foliageMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b6a46,
      roughness: 0.52,
      metalness: 0.0,
      clearcoat: 0.22,
      clearcoatRoughness: 0.38,
    })
  );

  const soilMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2b2018,
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const terracottaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb98261,
      roughness: 0.74,
      metalness: 0.0,
    })
  );

  const rugMat = track(
    new THREE.MeshPhysicalMaterial({
      map: fabD,
      color: 0xcbbda8,
      roughness: 0.98,
      metalness: 0.0,
      sheen: 0.88,
      sheenRoughness: 0.82,
      sheenColor: new THREE.Color(0xe6dfd2),
    })
  );

  const warmGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff5e4,
      emissive: 0xffc680,
      emissiveIntensity: 1.9,
      roughness: 0.3,
      metalness: 0.0,
    })
  );

  const lampShadeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4eadb,
      emissive: 0xffb86b,
      emissiveIntensity: 1.2,
      roughness: 0.78,
      sheen: 0.7,
      sheenRoughness: 0.7,
    })
  );

  const ledStripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff0d6,
      emissive: 0xffcf91,
      emissiveIntensity: 1.45,
      roughness: 0.35,
    })
  );

  const artMaterials = artTextures.map((tex) =>
    track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.65,
        metalness: 0.0,
      })
    )
  );

  const contactShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const collidableMeshes: THREE.Object3D[] = [];
  const pointLights: THREE.PointLight[] = [];
  const backdropMaterials: THREE.MeshBasicMaterial[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [
    warmGlowMat,
    lampShadeMat,
    ledStripMat,
  ];
  const windowRectLights: THREE.RectAreaLight[] = [];
  const doors: LowerGfDoorHandle[] = [];

  // Shared bevelled-box helper preserving exact outer width w, height h, depth d
  const createBevelBoxGeo = (w: number, h: number, d: number, r = 0.025, bev = 0.012): THREE.BufferGeometry => {
    const bevel = Math.min(bev, w * 0.15, h * 0.25, d * 0.15);
    const innerW = Math.max(0.01, w - bevel * 2);
    const innerD = Math.max(0.01, d - bevel * 2);
    const rad = Math.min(Math.max(0.002, r - bevel), innerW * 0.45, innerD * 0.45);
    const hw = innerW / 2;
    const hd = innerD / 2;

    const s = new THREE.Shape();
    s.moveTo(-hw + rad, -hd);
    s.lineTo(hw - rad, -hd);
    s.quadraticCurveTo(hw, -hd, hw, -hd + rad);
    s.lineTo(hw, hd - rad);
    s.quadraticCurveTo(hw, hd, hw - rad, hd);
    s.lineTo(-hw + rad, hd);
    s.quadraticCurveTo(-hw, hd, -hw, hd - rad);
    s.lineTo(-hw, -hd + rad);
    s.quadraticCurveTo(-hw, -hd, -hw + rad, -hd);

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: Math.max(0.004, h - bevel * 2),
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 5,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, bevel - h / 2, 0);
    return geo;
  };

  // ─── 1. FLOOR PLATES (LEVEL -0.700 MAIN SLAB + LEVEL 0.000 ENTRY/BATH ZONES) ───
  const buildPolygonSlab = (
    ptsXZ: ReadonlyArray<readonly [number, number]>,
    topY: number,
    thickness: number,
    mat: THREE.Material,
    name: string
  ) => {
    const shape = new THREE.Shape();
    ptsXZ.forEach(([x, z], idx) => {
      if (idx === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    });
    shape.closePath();

    const geo = track(
      new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: false,
      })
    );
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) * 0.22, pos.getZ(i) * 0.22);
    }
    uv.needsUpdate = true;

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = topY - thickness;
    mesh.name = name;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };

  const footprintPts: Array<readonly [number, number]> = [
    [-10.2, 4.8],
    [10.35, 4.8],
    [10.35, -0.2],
    [8.5, northFacadeZ(8.5)],
    [-10.2, northFacadeZ(-10.2)],
  ];

  buildPolygonSlab(footprintPts, -0.7, 0.25, floorOakMat, 'FloorSlab_LevelMinus0700');

  const roomById = new Map(LOWER_GF_ROOMS.map((r) => [r.id, r]));
  const buildRoomSlab = (roomId: string, topY: number, thickness: number, mat: THREE.Material, name: string) => {
    const room = roomById.get(roomId);
    if (!room) return;
    buildPolygonSlab(room.polygonXZ, topY, thickness, mat, name);
  };

  buildRoomSlab('g13_entry', 0.0, 0.7, floorOakMat, 'G13_Level000_Lobby');
  buildRoomSlab('g13_st', 0.0, 0.7, floorOakMat, 'G13_Level000_ST');
  buildRoomSlab('g13_bath', 0.0, 0.7, bathTileMat, 'G13_Level000_Bath');

  buildRoomSlab('g12_entry', 0.0, 0.7, floorOakMat, 'G12_Level000_Lobby');
  buildRoomSlab('g12_bath', 0.0, 0.7, bathTileMat, 'G12_Level000_Bath');

  buildRoomSlab('g11_entry', 0.0, 0.7, floorOakMat, 'G11_Level000_Lobby');
  buildRoomSlab('g11_st', 0.0, 0.7, floorOakMat, 'G11_Level000_ST');

  buildRoomSlab('g11_bath', -0.695, 0.02, bathTileMat, 'G11_Bath_Tile');

  const corridorGeo = track(new THREE.BoxGeometry(20.55, 0.16, 1.6));
  const corridorMesh = new THREE.Mesh(corridorGeo, bathTileMat);
  corridorMesh.position.set(0.075, -0.08, 5.6);
  corridorMesh.name = 'Corridor_Apron';
  corridorMesh.receiveShadow = true;
  root.add(corridorMesh);

  // ─── 2. SPLIT-LEVEL 4-TREAD STAIRCASES (0.000 m -> -0.700 m) ───
  for (const st of LOWER_GF_STAIRS) {
    const stairGroup = new THREE.Group();
    stairGroup.name = st.id;
    const width = st.x1 - st.x0;
    const run = Math.abs(st.zEndMinus - st.zStartZero);
    const stepD = run / st.steps;
    const stepH = 0.7 / st.steps;
    const dirZ = Math.sign(st.zEndMinus - st.zStartZero);
    const centerX = (st.x0 + st.x1) / 2;

    for (let s = 0; s < st.steps; s++) {
      const topY = -s * stepH;
      const zPos = st.zStartZero + dirZ * (s + 0.5) * stepD;
      const blockH = topY + 0.7;
      if (blockH > 0.01) {
        const riserGeo = track(new THREE.BoxGeometry(width, blockH, stepD));
        const riser = new THREE.Mesh(riserGeo, skirtingMat);
        riser.position.set(centerX, -0.7 + blockH / 2, zPos);
        riser.castShadow = true;
        riser.receiveShadow = true;
        stairGroup.add(riser);
      }
      const treadGeo = track(createBevelBoxGeo(width + 0.02, 0.038, stepD + 0.028, 0.01, 0.006));
      const tread = new THREE.Mesh(treadGeo, stairOakMat);
      tread.position.set(centerX, topY - 0.019, zPos);
      tread.castShadow = true;
      tread.receiveShadow = true;
      stairGroup.add(tread);
    }

    const railLen = Math.hypot(run, 0.7);
    const railAngle = Math.atan2(0.7, run);
    const railGeo = track(new THREE.CylinderGeometry(0.017, 0.017, railLen, 12));
    railGeo.rotateX(Math.PI / 2 - railAngle * dirZ);
    const rail = new THREE.Mesh(railGeo, brushedSteelMat);
    rail.position.set(st.x0 + 0.05, -0.35 + 0.88, (st.zStartZero + st.zEndMinus) / 2);
    rail.castShadow = true;
    stairGroup.add(rail);

    for (const postZ of [st.zStartZero - 0.06, st.zEndMinus + 0.06]) {
      const postY = postZ === st.zStartZero - 0.06 ? 0.0 : -0.7;
      const postGeo = track(new THREE.CylinderGeometry(0.015, 0.015, 0.88, 10));
      const post = new THREE.Mesh(postGeo, brushedSteelMat);
      post.position.set(st.x0 + 0.05, postY + 0.44, postZ);
      stairGroup.add(post);
    }

    root.add(stairGroup);
  }

  // ─── 3. ARCHITECTURAL WALL BUILDER WITH OPENINGS, SKIRTING & WINDOW SOFTBOXES ───
  const addWallBox = (
    segGroup: THREE.Group,
    wallType: WallTypeId,
    cx: number,
    len: number,
    y0: number,
    y1: number,
    thick: number,
    isCollidable = true
  ) => {
    const h = y1 - y0;
    if (len < 0.01 || h < 0.01) return;
    const geo = track(new THREE.BoxGeometry(len, h, thick));
    const mesh = new THREE.Mesh(geo, wallMaterialsByType[wallType]);
    mesh.position.set(cx, y0 + h / 2, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    segGroup.add(mesh);
    if (isCollidable) collidableMeshes.push(mesh);
  };

  const addSkirtingRun = (segGroup: THREE.Group, x0: number, x1: number, baseY: number, thick: number) => {
    const len = x1 - x0;
    if (len < 0.08 || baseY < -0.76) return;
    const skirtGeo = track(new THREE.BoxGeometry(len, 0.085, thick + 0.016));
    const skirt = new THREE.Mesh(skirtGeo, skirtingMat);
    skirt.position.set((x0 + x1) / 2, baseY + 0.0425, 0);
    skirt.receiveShadow = true;
    segGroup.add(skirt);
  };

  for (const wall of LOWER_GF_WALLS) {
    const dx = wall.end[0] - wall.start[0];
    const dz = wall.end[1] - wall.start[1];
    const length = Math.hypot(dx, dz);
    if (length < 0.01) continue;

    const angle = -Math.atan2(dz, dx);
    const thick = wall.thicknessM ?? WALL_TYPE_SPECS[wall.wallType].thicknessMm / 1000;

    const segGroup = new THREE.Group();
    segGroup.name = `Wall_${wall.id}`;
    segGroup.position.set(wall.start[0], 0, wall.start[1]);
    segGroup.rotation.y = angle;

    const openings = [...(wall.openings ?? [])].sort((a, b) => a.t0 - b.t0);
    let cursor = 0;

    for (const op of openings) {
      const startX = op.t0 * length;
      const endX = op.t1 * length;
      if (startX > cursor) {
        addWallBox(
          segGroup,
          wall.wallType,
          (cursor + startX) / 2,
          startX - cursor,
          wall.baseY,
          wall.topY,
          thick
        );
        if (wall.wallType !== 'type3') {
          addSkirtingRun(segGroup, cursor, startX, wall.baseY, thick);
        }
      }

      const opW = endX - startX;
      const opCx = (startX + endX) / 2;

      if (op.bottomY > wall.baseY) {
        addWallBox(segGroup, wall.wallType, opCx, opW, wall.baseY, op.bottomY, thick);
        if (op.kind === 'window') {
          addSkirtingRun(segGroup, startX, endX, wall.baseY, thick);
        }
      }
      if (op.topY < wall.topY) {
        addWallBox(segGroup, wall.wallType, opCx, opW, op.topY, wall.topY, thick);
      }

      if (op.kind === 'window') {
        const winH = op.topY - op.bottomY;
        const winCy = (op.bottomY + op.topY) / 2;

        const barH = 0.05;
        const topBar = new THREE.Mesh(
          track(new THREE.BoxGeometry(opW, barH, thick * 0.6)),
          windowFrameMat
        );
        topBar.position.set(opCx, op.topY - barH / 2, 0);
        segGroup.add(topBar);

        const botBar = new THREE.Mesh(
          track(new THREE.BoxGeometry(opW, barH, thick * 0.6)),
          windowFrameMat
        );
        botBar.position.set(opCx, op.bottomY + barH / 2, 0);
        segGroup.add(botBar);

        const mullionCount = Math.max(2, Math.round(opW / 0.95) + 1);
        for (let m = 0; m < mullionCount; m++) {
          const mx = startX + (opW * m) / (mullionCount - 1);
          const mul = new THREE.Mesh(
            track(new THREE.BoxGeometry(0.045, winH, thick * 0.55)),
            windowFrameMat
          );
          mul.position.set(mx, winCy, 0);
          segGroup.add(mul);
        }

        const glass = new THREE.Mesh(
          track(new THREE.PlaneGeometry(opW - 0.04, winH - 0.08)),
          windowGlassMat
        );
        glass.name = `Window_glass_${wall.id}`;
        glass.position.set(opCx, winCy, 0);
        segGroup.add(glass);

        const sill = new THREE.Mesh(
          track(createBevelBoxGeo(opW + 0.06, 0.032, thick + 0.075, 0.01, 0.005)),
          stairOakMat
        );
        sill.position.set(opCx, op.bottomY + 0.016, 0);
        sill.receiveShadow = true;
        segGroup.add(sill);

        // GPU-only architectural window softbox light shining cleanly into the apartment (+Z in segGroup)
        if (!isSoftwareGl && opW >= 1.1 && (wall.id === 'ext_north_canal' || wall.id === 'ext_west_wall')) {
          const rectLight = new THREE.RectAreaLight(0xdcebff, 0.75, opW * 0.9, winH * 0.85);
          rectLight.position.set(opCx, winCy, 0.24);
          rectLight.rotation.y = Math.PI;
          segGroup.add(rectLight);
          windowRectLights.push(rectLight);
        }
      } else {
        const casingThick = thick + 0.032;
        for (const jambX of [startX + 0.018, endX - 0.018]) {
          const jamb = new THREE.Mesh(
            track(new THREE.BoxGeometry(0.036, op.topY - op.bottomY, casingThick)),
            skirtingMat
          );
          jamb.position.set(jambX, (op.bottomY + op.topY) / 2, 0);
          segGroup.add(jamb);
        }
        const headCasing = new THREE.Mesh(
          track(new THREE.BoxGeometry(opW, 0.042, casingThick)),
          skirtingMat
        );
        headCasing.position.set(opCx, op.topY - 0.021, 0);
        segGroup.add(headCasing);
      }

      cursor = endX;
    }

    if (cursor < length) {
      addWallBox(
        segGroup,
        wall.wallType,
        (cursor + length) / 2,
        length - cursor,
        wall.baseY,
        wall.topY,
        thick
      );
      if (wall.wallType !== 'type3') {
        addSkirtingRun(segGroup, cursor, length, wall.baseY, thick);
      }
    }

    if (wall.wallType === 'type3') {
      const cap = new THREE.Mesh(
        track(createBevelBoxGeo(length + 0.02, 0.036, thick + 0.026, 0.01, 0.005)),
        stairOakMat
      );
      cap.position.set(length / 2, wall.topY + 0.018, 0);
      cap.castShadow = true;
      segGroup.add(cap);
    }

    root.add(segGroup);
  }

  // Framed architectural wall art above select solid interior furniture walls
  const mountWallArt = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    w: number,
    h: number,
    variant: 0 | 1 | 2
  ) => {
    const artGroup = new THREE.Group();
    artGroup.position.set(x, y, z);
    artGroup.rotation.y = rotY;
    const frame = new THREE.Mesh(track(createBevelBoxGeo(w, h, 0.026, 0.008, 0.004)), walnutMat);
    frame.castShadow = true;
    artGroup.add(frame);
    const canvas = new THREE.Mesh(track(new THREE.PlaneGeometry(w - 0.06, h - 0.06)), artMaterials[variant]);
    canvas.position.z = 0.014;
    artGroup.add(canvas);
    root.add(artGroup);
  };
  mountWallArt(-8.58, 0.78, 4.645, Math.PI, 0.72, 0.85, 0);
  mountWallArt(4.155, 0.78, -0.587, -1.415, 0.72, 0.85, 1);
  mountWallArt(9.73, 0.78, -1.89, -1.307, 0.72, 0.85, 2);

  // ─── 4. HINGED DOORS ───
  for (const d of LOWER_GF_DOORS) {
    const pivot = new THREE.Group();
    pivot.name = `DoorPivot_${d.id}`;
    pivot.position.set(d.hinge[0], d.hinge[1], d.hinge[2]);

    const leafGeo = track(createBevelBoxGeo(d.width, d.height, 0.042, 0.006, 0.004));
    leafGeo.translate(d.width / 2, d.height / 2, 0);
    const leaf = new THREE.Mesh(leafGeo, doorTimberMat);
    leaf.name = `Door_${d.label}`;
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    leaf.userData.doorIdx = doors.length;
    pivot.add(leaf);

    const handle = new THREE.Mesh(
      track(createBevelBoxGeo(0.115, 0.022, 0.095, 0.008, 0.004)),
      brushedSteelMat
    );
    handle.position.set(d.width - 0.1, 1.02, 0);
    leaf.add(handle);

    const initRot = d.initialOpen ? d.openRotY : d.closedRotY;
    pivot.rotation.y = initRot;
    root.add(pivot);

    doors.push({
      def: d,
      pivot,
      hitMesh: leaf,
      openRotY: d.openRotY,
      closedRotY: d.closedRotY,
      curRotY: initRot,
      open: d.initialOpen,
    });
  }

  // ─── 5. HIGH-DETAIL COMPOSITE FURNITURE & CONTACT SHADOWS (EXACT FOOTPRINTS) ───
  const buildFurnitureGroup = (f: LowerGfFurnitureDef): THREE.Group => {
    const g = new THREE.Group();
    g.name = `Furn_${f.id}`;
    g.position.set(f.position[0], f.position[1], f.position[2]);
    g.rotation.y = f.rotY;
    if (f.scale && f.kind !== 'kitchen_counter' && f.kind !== 'bathtub') {
      g.scale.set(f.scale[0], f.scale[1], f.scale[2]);
    }

    const addPart = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      collide = false
    ) => {
      const m = new THREE.Mesh(track(geo), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      if (collide) collidableMeshes.push(m);
      return m;
    };

    const addShadow = (w: number, d: number, opacity = 0.5) => {
      const s = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), contactShadowMat);
      s.rotation.x = -Math.PI / 2;
      s.position.y = 0.004;
      if (opacity !== 0.52) {
        // Keep shared material opacity clean
      }
      g.add(s);
    };

    switch (f.kind) {
      case 'rug':
        addPart(createBevelBoxGeo(1, 0.014, 1, 0.03, 0.005), rugMat, 0, 0.008, 0);
        break;

      case 'sofa': {
        addShadow(2.22, 1.02);
        addPart(createBevelBoxGeo(2.05, 0.13, 0.88, 0.025, 0.01), walnutMat, 0, 0.14, 0, f.collidable);
        for (const lx of [-0.9, 0.9]) {
          for (const lz of [-0.35, 0.35]) {
            addPart(new THREE.CylinderGeometry(0.024, 0.016, 0.08, 10), walnutMat, lx, 0.04, lz);
            addPart(new THREE.CylinderGeometry(0.017, 0.015, 0.02, 10), brassAccentMat, lx, 0.01, lz);
          }
        }
        // Two plump bevelled seat cushions + twin backrest cushions + bevelled arms
        addPart(createBevelBoxGeo(0.91, 0.17, 0.77, 0.045, 0.02), sofaFabricMat, -0.46, 0.295, 0.03, f.collidable);
        addPart(createBevelBoxGeo(0.91, 0.17, 0.77, 0.045, 0.02), sofaFabricMat, 0.46, 0.295, 0.03, f.collidable);
        addPart(createBevelBoxGeo(2.04, 0.44, 0.16, 0.035, 0.016), sofaFabricMat, 0, 0.54, -0.35, f.collidable);
        addPart(createBevelBoxGeo(0.88, 0.34, 0.14, 0.045, 0.02), sofaFabricMat, -0.46, 0.56, -0.22);
        addPart(createBevelBoxGeo(0.88, 0.34, 0.14, 0.045, 0.02), sofaFabricMat, 0.46, 0.56, -0.22);
        addPart(createBevelBoxGeo(0.14, 0.36, 0.86, 0.035, 0.016), sofaFabricMat, -0.955, 0.39, 0);
        addPart(createBevelBoxGeo(0.14, 0.36, 0.86, 0.035, 0.016), sofaFabricMat, 0.955, 0.39, 0);
        // Two angled scatter throw pillows
        const p1 = addPart(createBevelBoxGeo(0.32, 0.28, 0.1, 0.04, 0.018), accentFabricMat, -0.72, 0.48, -0.14);
        p1.rotation.set(-0.22, 0.38, 0.12);
        const p2 = addPart(createBevelBoxGeo(0.3, 0.26, 0.09, 0.04, 0.018), bedLinenMat, 0.72, 0.47, -0.14);
        p2.rotation.set(-0.22, -0.35, -0.12);
        break;
      }

      case 'armchair': {
        addShadow(0.86, 0.86);
        addPart(createBevelBoxGeo(0.72, 0.12, 0.72, 0.03, 0.012), walnutMat, 0, 0.14, 0, f.collidable);
        for (const lx of [-0.28, 0.28]) {
          for (const lz of [-0.28, 0.28]) {
            addPart(new THREE.CylinderGeometry(0.022, 0.015, 0.08, 10), walnutMat, lx, 0.04, lz);
          }
        }
        addPart(createBevelBoxGeo(0.66, 0.17, 0.64, 0.045, 0.02), accentFabricMat, 0, 0.295, 0.02, f.collidable);
        addPart(createBevelBoxGeo(0.7, 0.42, 0.14, 0.04, 0.018), accentFabricMat, 0, 0.54, -0.29);
        addPart(createBevelBoxGeo(0.1, 0.32, 0.7, 0.035, 0.015), accentFabricMat, -0.325, 0.38, 0);
        addPart(createBevelBoxGeo(0.1, 0.32, 0.7, 0.035, 0.015), accentFabricMat, 0.325, 0.38, 0);
        const lum = addPart(createBevelBoxGeo(0.36, 0.22, 0.09, 0.035, 0.015), pillowFabricMat, 0, 0.45, -0.14);
        lum.rotation.x = -0.2;
        break;
      }

      case 'coffee_table': {
        addShadow(1.0, 1.0);
        addPart(new THREE.CylinderGeometry(0.46, 0.45, 0.036, 28), stairOakMat, 0, 0.36, 0);
        addPart(new THREE.CylinderGeometry(0.045, 0.055, 0.34, 16), walnutMat, 0, 0.17, 0);
        addPart(new THREE.CylinderGeometry(0.24, 0.26, 0.022, 24), windowFrameMat, 0, 0.011, 0);
        // Sculpted ceramic bowl + art book
        const bowlPts = [
          new THREE.Vector2(0.01, 0),
          new THREE.Vector2(0.06, 0.01),
          new THREE.Vector2(0.11, 0.055),
          new THREE.Vector2(0.1, 0.065),
          new THREE.Vector2(0.05, 0.02),
          new THREE.Vector2(0.0, 0.015),
        ];
        addPart(new THREE.LatheGeometry(bowlPts, 18), terracottaMat, -0.11, 0.378, 0.06);
        addPart(createBevelBoxGeo(0.22, 0.026, 0.16, 0.005, 0.003), accentFabricMat, 0.14, 0.391, -0.08);
        break;
      }

      case 'tv_console': {
        addShadow(1.62, 0.5);
        addPart(createBevelBoxGeo(1.5, 0.36, 0.4, 0.02, 0.01), walnutMat, 0, 0.24, 0, f.collidable);
        for (const lx of [-0.66, 0.66]) {
          for (const lz of [-0.14, 0.14]) {
            addPart(new THREE.CylinderGeometry(0.016, 0.012, 0.06, 8), windowFrameMat, lx, 0.03, lz);
          }
        }
        addPart(createBevelBoxGeo(1.52, 0.03, 0.42, 0.012, 0.006), stairOakMat, 0, 0.435, 0);
        // TV bezel + glowing OLED screen + soundbar
        addPart(createBevelBoxGeo(1.18, 0.68, 0.036, 0.008, 0.004), windowFrameMat, 0, 0.85, 0.01);
        addPart(new THREE.PlaneGeometry(1.12, 0.62), screenGlassMat, 0, 0.85, 0.03);
        addPart(createBevelBoxGeo(0.68, 0.055, 0.09, 0.01, 0.004), windowFrameMat, 0, 0.478, 0.08);
        break;
      }

      case 'dining_set': {
        addShadow(1.55, 1.55);
        addPart(createBevelBoxGeo(1.24, 0.045, 0.84, 0.03, 0.01), stairOakMat, 0, 0.74, 0, f.collidable);
        for (const lx of [-0.54, 0.54]) {
          for (const lz of [-0.34, 0.34]) {
            addPart(new THREE.CylinderGeometry(0.028, 0.02, 0.72, 10), walnutMat, lx, 0.36, lz);
          }
        }
        // Centerpiece vase on table
        const vasePts = [
          new THREE.Vector2(0.01, 0),
          new THREE.Vector2(0.055, 0.04),
          new THREE.Vector2(0.065, 0.12),
          new THREE.Vector2(0.035, 0.21),
          new THREE.Vector2(0.042, 0.24),
        ];
        addPart(new THREE.LatheGeometry(vasePts, 16), ceramicWhiteMat, 0, 0.763, 0);

        const chairs: Array<readonly [number, number, number]> = [
          [-0.3, -0.58, 0],
          [0.3, -0.58, 0],
          [-0.3, 0.58, Math.PI],
          [0.3, 0.58, Math.PI],
        ];
        for (const [cx, cz, ry] of chairs) {
          const cg = new THREE.Group();
          cg.position.set(cx, 0, cz);
          cg.rotation.y = ry;
          const seat = new THREE.Mesh(
            track(createBevelBoxGeo(0.42, 0.045, 0.42, 0.035, 0.01)),
            sofaFabricMat
          );
          seat.position.y = 0.45;
          seat.castShadow = true;
          cg.add(seat);
          const back = new THREE.Mesh(
            track(createBevelBoxGeo(0.42, 0.36, 0.042, 0.02, 0.008)),
            walnutMat
          );
          back.position.set(0, 0.65, -0.19);
          back.castShadow = true;
          cg.add(back);
          for (const clx of [-0.16, 0.16]) {
            for (const clz of [-0.16, 0.16]) {
              const leg = new THREE.Mesh(
                track(new THREE.CylinderGeometry(0.016, 0.012, 0.43, 8)),
                walnutMat
              );
              leg.position.set(clx, 0.215, clz);
              cg.add(leg);
            }
          }
          g.add(cg);
        }
        break;
      }

      case 'kitchen_counter': {
        const len = f.lengthM ?? (f.scale ? f.scale[0] : 1.0);
        const variant = f.variant ?? 'full';
        addShadow(len + 0.08, 0.72);

        // Carcass + recessed kickboard + bevelled quartz worktop at true 1:1 metric scale
        addPart(createBevelBoxGeo(len, 0.76, 0.61, 0.008, 0.004), kitchenCabMat, 0, 0.48, 0, f.collidable);
        addPart(new THREE.BoxGeometry(Math.max(0.2, len - 0.02), 0.1, 0.54), windowFrameMat, 0, 0.05, -0.02);
        addPart(createBevelBoxGeo(len + 0.02, 0.04, 0.65, 0.012, 0.006), quartzCounterMat, 0, 0.88, 0);

        const sinkX = variant === 'full' ? -len * 0.24 : 0;
        const hobX = variant === 'full' ? len * 0.24 : 0;

        if (variant === 'full' || variant === 'sink_only') {
          addPart(createBevelBoxGeo(0.54, 0.016, 0.4, 0.012, 0.004), brushedSteelMat, sinkX, 0.904, 0);
          const tapCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(sinkX, 0.9, -0.22),
            new THREE.Vector3(sinkX, 1.07, -0.22),
            new THREE.Vector3(sinkX, 1.13, -0.15),
            new THREE.Vector3(sinkX, 1.09, -0.09),
          ]);
          addPart(new THREE.TubeGeometry(tapCurve, 14, 0.011, 8, false), brushedSteelMat, 0, 0, 0);

          // Slim upper wall cabinets & under-cabinet LED task strip (omitted on low peninsula/hob returns)
          const cabLen = Math.max(0.45, len - 0.06);
          addPart(createBevelBoxGeo(cabLen, 0.56, 0.3, 0.008, 0.004), kitchenCabMat, 0, 1.72, -0.155);
          addPart(new THREE.BoxGeometry(Math.max(0.35, cabLen - 0.06), 0.012, 0.03), ledStripMat, 0, 1.435, -0.03);
        }

        if (variant === 'full' || variant === 'hob_only') {
          addPart(createBevelBoxGeo(0.58, 0.012, 0.46, 0.01, 0.004), hobGlassMat, hobX, 0.905, 0);
          addPart(createBevelBoxGeo(0.56, 0.48, 0.02, 0.008, 0.004), windowFrameMat, hobX, 0.46, 0.312);
          addPart(new THREE.BoxGeometry(0.42, 0.018, 0.024), brushedSteelMat, hobX, 0.66, 0.328);
        }
        break;
      }

      case 'double_bed': {
        addShadow(1.66, 2.16);
        addPart(createBevelBoxGeo(1.52, 0.25, 2.02, 0.025, 0.01), walnutMat, 0, 0.145, 0, f.collidable);
        // Channel-tufted bevelled headboard (5 vertical cushion channels)
        addPart(createBevelBoxGeo(1.56, 1.05, 0.06, 0.03, 0.012), walnutMat, 0, 0.54, -0.99, f.collidable);
        for (let c = 0; c < 5; c++) {
          const cx = -0.58 + c * 0.29;
          addPart(createBevelBoxGeo(0.275, 0.96, 0.045, 0.022, 0.012), accentFabricMat, cx, 0.56, -0.955);
        }
        // Mattress + duvet + accent throw + twin piped pillows
        addPart(createBevelBoxGeo(1.44, 0.22, 1.94, 0.04, 0.018), pillowFabricMat, 0, 0.38, 0.02);
        addPart(createBevelBoxGeo(1.48, 0.12, 1.32, 0.045, 0.02), bedLinenMat, 0, 0.46, 0.32);
        addPart(createBevelBoxGeo(1.5, 0.06, 0.46, 0.03, 0.012), accentFabricMat, 0, 0.505, 0.68);
        addPart(createBevelBoxGeo(0.56, 0.11, 0.36, 0.045, 0.02), pillowFabricMat, -0.36, 0.535, -0.71);
        addPart(createBevelBoxGeo(0.56, 0.11, 0.36, 0.045, 0.02), pillowFabricMat, 0.36, 0.535, -0.71);
        break;
      }

      case 'nightstand': {
        addShadow(0.52, 0.46);
        addPart(createBevelBoxGeo(0.44, 0.42, 0.38, 0.02, 0.01), walnutMat, 0, 0.25, 0, f.collidable);
        addPart(createBevelBoxGeo(0.46, 0.03, 0.4, 0.015, 0.006), stairOakMat, 0, 0.48, 0);
        addPart(createBevelBoxGeo(0.38, 0.14, 0.02, 0.008, 0.004), quartzCounterMat, 0, 0.34, 0.195);
        addPart(new THREE.BoxGeometry(0.1, 0.016, 0.022), brassAccentMat, 0, 0.34, 0.21);
        for (const lx of [-0.18, 0.18]) {
          for (const lz of [-0.15, 0.15]) {
            addPart(new THREE.CylinderGeometry(0.015, 0.012, 0.04, 8), walnutMat, lx, 0.02, lz);
          }
        }
        // Sculpted Lathe ceramic bedside lamp + glowing linen shade
        const lampPts = [
          new THREE.Vector2(0.01, 0),
          new THREE.Vector2(0.065, 0.01),
          new THREE.Vector2(0.075, 0.07),
          new THREE.Vector2(0.035, 0.14),
          new THREE.Vector2(0.016, 0.18),
        ];
        addPart(new THREE.LatheGeometry(lampPts, 16), ceramicWhiteMat, 0, 0.495, -0.02);
        addPart(new THREE.CylinderGeometry(0.085, 0.115, 0.15, 18, 1, false), lampShadeMat, 0, 0.72, -0.02);
        break;
      }

      case 'wardrobe': {
        addShadow(1.46, 0.66);
        addPart(createBevelBoxGeo(1.38, 2.15, 0.58, 0.012, 0.006), quartzCounterMat, 0, 1.075, 0, f.collidable);
        addPart(new THREE.BoxGeometry(0.018, 2.08, 0.02), walnutMat, 0, 1.08, 0.295);
        addPart(new THREE.BoxGeometry(0.022, 0.32, 0.028), brushedSteelMat, -0.07, 1.06, 0.305);
        addPart(new THREE.BoxGeometry(0.022, 0.32, 0.028), brushedSteelMat, 0.07, 1.06, 0.305);
        break;
      }

      case 'bathtub': {
        const len = f.lengthM ?? 1.55;
        addShadow(len + 0.1, 0.82);
        addPart(createBevelBoxGeo(len, 0.54, 0.74, 0.055, 0.018), ceramicWhiteMat, 0, 0.27, 0, f.collidable);
        addPart(createBevelBoxGeo(Math.max(0.8, len - 0.22), 0.05, 0.52, 0.04, 0.012), bathTileMat, 0, 0.525, 0);
        const tapX = -len / 2 + 0.1;
        const spoutCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(tapX, 0.54, 0),
          new THREE.Vector3(tapX, 0.69, 0),
          new THREE.Vector3(tapX + 0.12, 0.7, 0),
        ]);
        addPart(new THREE.TubeGeometry(spoutCurve, 10, 0.016, 8, false), brushedSteelMat, 0, 0, 0);
        addPart(createBevelBoxGeo(0.22, 0.024, 0.7, 0.01, 0.004), stairOakMat, 0.14, 0.555, 0);
        break;
      }

      case 'vanity': {
        addShadow(0.76, 0.52);
        addPart(createBevelBoxGeo(0.68, 0.78, 0.44, 0.015, 0.008), walnutMat, 0, 0.39, 0);
        addPart(createBevelBoxGeo(0.7, 0.1, 0.46, 0.02, 0.008), ceramicWhiteMat, 0, 0.83, 0);
        addPart(new THREE.BoxGeometry(0.18, 0.015, 0.02), brassAccentMat, 0, 0.62, 0.225);
        const tapCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.88, -0.14),
          new THREE.Vector3(0, 0.99, -0.14),
          new THREE.Vector3(0, 1.0, -0.05),
        ]);
        addPart(new THREE.TubeGeometry(tapCurve, 10, 0.012, 8, false), brushedSteelMat, 0, 0, 0);
        // Framed mirror + warm backlit LED halo
        addPart(new THREE.BoxGeometry(0.64, 0.87, 0.012), ledStripMat, 0, 1.48, -0.214);
        addPart(createBevelBoxGeo(0.62, 0.85, 0.022, 0.01, 0.004), mirrorMat, 0, 1.48, -0.198);
        break;
      }

      case 'wc': {
        addShadow(0.46, 0.68);
        addPart(createBevelBoxGeo(0.38, 0.78, 0.2, 0.03, 0.01), ceramicWhiteMat, 0, 0.39, -0.24);
        addPart(new THREE.CylinderGeometry(0.02, 0.02, 0.015, 12), brushedSteelMat, 0, 0.785, -0.24);
        const wcPts = [
          new THREE.Vector2(0.01, 0),
          new THREE.Vector2(0.125, 0.01),
          new THREE.Vector2(0.135, 0.16),
          new THREE.Vector2(0.185, 0.34),
          new THREE.Vector2(0.185, 0.4),
        ];
        addPart(new THREE.LatheGeometry(wcPts, 18), ceramicWhiteMat, 0, 0.0, 0.06);
        addPart(createBevelBoxGeo(0.35, 0.038, 0.41, 0.12, 0.01), ceramicWhiteMat, 0, 0.42, 0.05);
        break;
      }

      case 'plant': {
        addShadow(0.44, 0.44);
        const potPts = [
          new THREE.Vector2(0.01, 0),
          new THREE.Vector2(0.13, 0.01),
          new THREE.Vector2(0.185, 0.32),
          new THREE.Vector2(0.175, 0.34),
          new THREE.Vector2(0.155, 0.32),
        ];
        addPart(new THREE.LatheGeometry(potPts, 18), terracottaMat, 0, 0, 0);
        addPart(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 14), soilMat, 0, 0.3, 0);
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          const stemCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0.3, 0),
            new THREE.Vector3(Math.cos(ang) * 0.07, 0.48 + (i % 2) * 0.08, Math.sin(ang) * 0.07),
            new THREE.Vector3(Math.cos(ang) * 0.15, 0.56 + (i % 2) * 0.14, Math.sin(ang) * 0.15),
          ]);
          addPart(new THREE.TubeGeometry(stemCurve, 8, 0.008, 6, false), foliageMat, 0, 0, 0);
          const leaf = new THREE.Mesh(track(new THREE.SphereGeometry(0.115, 10, 8)), foliageMat);
          leaf.scale.set(1.15, 0.25, 0.72);
          leaf.position.set(Math.cos(ang) * 0.16, 0.56 + (i % 2) * 0.14, Math.sin(ang) * 0.16);
          leaf.rotation.set(0.35, -ang, 0);
          leaf.castShadow = true;
          g.add(leaf);
        }
        break;
      }
    }

    return g;
  };

  for (const furn of LOWER_GF_FURNITURE) {
    root.add(buildFurnitureGroup(furn));
  }

  // ─── 6. CEILING PLATE + RECESSED LED DOWNLIGHT FITTINGS (HIDE IN DOLLHOUSE VIEW) ───
  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = 'Ceiling_LowerGF';
  const ceilShape = new THREE.Shape();
  footprintPts.forEach(([x, z], idx) => {
    if (idx === 0) ceilShape.moveTo(x, -z);
    else ceilShape.lineTo(x, -z);
  });
  ceilShape.closePath();
  const ceilGeo = track(
    new THREE.ExtrudeGeometry(ceilShape, { depth: 0.12, bevelEnabled: false })
  );
  ceilGeo.rotateX(-Math.PI / 2);
  const ceilSlab = new THREE.Mesh(ceilGeo, ceilingMat);
  ceilSlab.position.y = 2.45;
  ceilingGroup.add(ceilSlab);

  for (const [lx, , lz] of LOWER_GF_POINT_LIGHTS) {
    const bezel = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.085, 0.085, 0.015, 16)),
      windowFrameMat
    );
    bezel.position.set(lx, 2.445, lz);
    ceilingGroup.add(bezel);

    const diffuser = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.062, 0.062, 0.018, 16)),
      warmGlowMat
    );
    diffuser.position.set(lx, 2.442, lz);
    ceilingGroup.add(diffuser);
  }
  root.add(ceilingGroup);

  // ─── 7. ROCHDALE CANAL EXTERIOR, TOWPATH, BOLLARDS & STREET BACKDROP ───
  const backdropMat = track(
    new THREE.MeshBasicMaterial({
      map: streetTex,
      toneMapped: false,
      side: THREE.DoubleSide,
    })
  );
  backdropMaterials.push(backdropMat);

  const backdropArc = new THREE.Mesh(
    track(new THREE.CylinderGeometry(28, 28, 12, 32, 1, true, Math.PI * 0.55, Math.PI * 1.15)),
    backdropMat
  );
  backdropArc.name = 'Canal_Street_Backdrop';
  backdropArc.position.set(0, 3.0, 0);
  root.add(backdropArc);

  // Rochdale Canal water along north windows
  const canalWaterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x162934,
      normalMap: canalNormalTex,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.09,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.2,
    })
  );
  const canalWater = new THREE.Mesh(track(new THREE.PlaneGeometry(58, 24)), canalWaterMat);
  canalWater.rotation.x = -Math.PI / 2;
  canalWater.position.set(0, -0.94, -14.2);
  canalWater.receiveShadow = true;
  root.add(canalWater);

  // Paved granite towpath + coping edge paralleling north facade
  const towpathDx = 22.0;
  const towpathAngle = -Math.atan2(northFacadeZ(10) - northFacadeZ(-12), towpathDx);
  const towpathGroup = new THREE.Group();
  towpathGroup.position.set(-1, -0.82, northFacadeZ(-1) - 0.95);
  towpathGroup.rotation.y = towpathAngle;

  const towpathDeck = new THREE.Mesh(track(new THREE.BoxGeometry(26, 0.14, 1.8)), bathTileMat);
  towpathDeck.receiveShadow = true;
  towpathGroup.add(towpathDeck);

  const copingStone = new THREE.Mesh(
    track(createBevelBoxGeo(26, 0.18, 0.24, 0.015, 0.008)),
    skirtingMat
  );
  copingStone.position.set(0, 0.03, -0.95);
  towpathGroup.add(copingStone);

  for (const bx of [-8.5, -2.8, 2.8, 8.5]) {
    const post = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.055, 0.06, 0.68, 12)),
      windowFrameMat
    );
    post.position.set(bx, 0.41, -0.78);
    post.castShadow = true;
    towpathGroup.add(post);

    const lens = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.052, 0.052, 0.08, 12)),
      warmGlowMat
    );
    lens.position.set(bx, 0.68, -0.78);
    towpathGroup.add(lens);
  }
  root.add(towpathGroup);

  // East exterior curved entrance terrace matching CAD & 2D plan
  const terraceShape = new THREE.Shape();
  terraceShape.moveTo(10.35, -3.15);
  terraceShape.lineTo(14.55, -3.15);
  terraceShape.lineTo(15.35, -4.95);
  terraceShape.quadraticCurveTo(13.2, -3.85, 10.35, -3.9);
  terraceShape.closePath();
  const terraceGeo = track(new THREE.ExtrudeGeometry(terraceShape, { depth: 0.14, bevelEnabled: false }));
  terraceGeo.rotateX(-Math.PI / 2);
  const terraceMesh = new THREE.Mesh(terraceGeo, bathTileMat);
  terraceMesh.position.y = -0.14;
  terraceMesh.name = 'East_Entrance_Terrace';
  terraceMesh.receiveShadow = true;
  root.add(terraceMesh);

  // Exterior surrounding dark urban plinth
  const groundMat = track(
    new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.94, metalness: 0.0 })
  );
  const groundPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(68, 46)), groundMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.set(0, -1.0, 2);
  groundPlane.receiveShadow = true;
  root.add(groundPlane);

  // ─── 8. INTERIOR WARM POINT LIGHTS (SYNCED TO TIME OF DAY) ───
  for (const [lx, ly, lz] of LOWER_GF_POINT_LIGHTS) {
    const pl = new THREE.PointLight(0xffb060, 7.5, 6.4, 1.75);
    pl.position.set(lx, ly, lz);
    pl.castShadow = false;
    root.add(pl);
    pointLights.push(pl);
  }

  const setWallTypeOverlay = (enabled: boolean) => {
    (Object.keys(wallMaterialsByType) as WallTypeId[]).forEach((wt) => {
      const mat = wallMaterialsByType[wt];
      if (enabled) {
        mat.color.setHex(WALL_TYPE_SPECS[wt].legendHex);
        mat.map = null;
        mat.roughnessMap = null;
      } else {
        mat.color.setHex(defaultWallColors[wt]);
        mat.map = plasterTexSet.albedo;
        mat.roughnessMap = plasterTexSet.roughness;
      }
      mat.needsUpdate = true;
    });
  };

  return {
    root,
    ceilingMesh: ceilingGroup,
    doors,
    collidableMeshes,
    pointLights,
    backdropMaterials,
    emissiveMaterials,
    windowRectLights,
    canalNormalTex,
    setWallTypeOverlay,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
