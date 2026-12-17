import * as THREE from 'three';
import {
  resolvePatientVisualProfile,
  type PatientCategory,
  type PatientVisualProfile,
} from '../utils/realisticPatientTextures';
import {
  BONE_IDX,
  buildAnatomicalFirstPersonHandGeos,
  getBodyProportions,
  getCategoryGeometrySet,
  type CharacterLodLevel,
} from './anatomicalHumanGeo';
import {
  getCharacterAlbedoSet,
  getSharedCharacterPbrMaps,
  type FabricKind,
} from './proceduralPbrMaps';

export interface DisposableItem {
  dispose: () => void;
}

export interface RealisticPatientRigOptions {
  texAniso: number;
  isLowPower: boolean;
  isSoftwareGl: boolean;
  maxDetailLod?: CharacterLodLevel; // 0 = hero full LOD0->1->2, 1 = waiting room LOD1->2
  lodDistances?: [number, number, number];
  track: <T extends DisposableItem>(item: T) => T;
}

export interface RealisticRigSockets {
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftWrist: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightWrist: THREE.Group;
  leftThigh: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightThigh: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
}

export interface RealisticRigBones {
  hips: THREE.Bone;
  spine: THREE.Bone;
  chest: THREE.Bone;
  neck: THREE.Bone;
  head: THREE.Bone;
  leftClavicle: THREE.Bone;
  leftUpperArm: THREE.Bone;
  leftForearm: THREE.Bone;
  leftHand: THREE.Bone;
  rightClavicle: THREE.Bone;
  rightUpperArm: THREE.Bone;
  rightForearm: THREE.Bone;
  rightHand: THREE.Bone;
  leftThigh: THREE.Bone;
  leftShin: THREE.Bone;
  leftFoot: THREE.Bone;
  rightThigh: THREE.Bone;
  rightShin: THREE.Bone;
  rightFoot: THREE.Bone;
}

interface LodLayerMeshes {
  group: THREE.Group;
  bodySkin: THREE.SkinnedMesh;
  head: THREE.SkinnedMesh;
  shirt: THREE.SkinnedMesh;
  upperSleeve: THREE.SkinnedMesh;
  forearmSleeve: THREE.SkinnedMesh;
  pants: THREE.SkinnedMesh;
  shoes: THREE.SkinnedMesh;
  scalpShort: THREE.SkinnedMesh;
  sweptCrown: THREE.SkinnedMesh;
  curlyCrown: THREE.SkinnedMesh;
  longLayered: THREE.SkinnedMesh;
  lowBun: THREE.SkinnedMesh;
  pigtails: THREE.SkinnedMesh;
  hijabWrap: THREE.SkinnedMesh;
  hijabDrape: THREE.SkinnedMesh;
  beard: THREE.SkinnedMesh;
  mustache: THREE.SkinnedMesh;
  allSkinned: THREE.SkinnedMesh[];
}

export interface RealisticCharacterRig {
  root: THREE.Group;
  lod: THREE.LOD;
  skeleton: THREE.Skeleton;
  bones: RealisticRigBones;
  sockets: RealisticRigSockets;
  eyelids: THREE.Mesh[];
  hitColliderMeshes: THREE.Mesh[];
  materials: {
    skin: THREE.MeshPhysicalMaterial;
    headFace: THREE.MeshPhysicalMaterial;
    shirt: THREE.MeshPhysicalMaterial;
    sleeve: THREE.MeshPhysicalMaterial;
    pants: THREE.MeshPhysicalMaterial;
    hair: THREE.MeshPhysicalMaterial;
    hairSecondary: THREE.MeshPhysicalMaterial;
    hijab: THREE.MeshPhysicalMaterial;
    shoe: THREE.MeshPhysicalMaterial;
    accent: THREE.MeshPhysicalMaterial;
    iris: THREE.MeshPhysicalMaterial;
  };
  applyProfile: (
    info: {id: string; gender: 'M' | 'F'; age: number; isPregnant?: boolean},
    opts?: {exposeBelly?: boolean}
  ) => PatientVisualProfile;
  applyCustomProfile: (
    profile: PatientVisualProfile,
    opts?: {
      exposeBelly?: boolean;
      isPregnant?: boolean;
      bodyScale?: [number, number, number];
      headScale?: [number, number, number];
      hidePatientWristband?: boolean;
    }
  ) => PatientVisualProfile;
  setSpeechOpen: (amount: number, delta: number) => void;
  setBlink: (isBlinking: boolean, delta: number) => void;
  setChestBreath: (breathWave: number) => void;
  updateLod: (camera: THREE.Camera, forceMinLod?: CharacterLodLevel) => void;
}

function createBoneTree(category: PatientCategory): {
  boneArray: THREE.Bone[];
  bones: RealisticRigBones;
  computeLocalInverses: () => THREE.Matrix4[];
} {
  const p = getBodyProportions(category);

  const hips = new THREE.Bone();
  hips.position.set(0, 0, 0);

  const spine = new THREE.Bone();
  spine.position.set(0, 0.05, 0);
  hips.add(spine);

  const chest = new THREE.Bone();
  chest.position.set(0, 0.29, 0);
  spine.add(chest);

  const neck = new THREE.Bone();
  neck.position.set(0, 0.145, 0);
  chest.add(neck);

  const head = new THREE.Bone();
  head.position.set(0, 0.015, 0);
  neck.add(head);

  const leftClavicle = new THREE.Bone();
  leftClavicle.position.set(0.04, 0.09, 0);
  chest.add(leftClavicle);

  const leftUpperArm = new THREE.Bone();
  leftUpperArm.position.set(p.shoulderHalfX - 0.04, 0, 0);
  leftClavicle.add(leftUpperArm);

  const leftForearm = new THREE.Bone();
  leftForearm.position.set(0, -0.275, 0);
  leftUpperArm.add(leftForearm);

  const leftHand = new THREE.Bone();
  leftHand.position.set(0, -0.25, 0);
  leftForearm.add(leftHand);

  const rightClavicle = new THREE.Bone();
  rightClavicle.position.set(-0.04, 0.09, 0);
  chest.add(rightClavicle);

  const rightUpperArm = new THREE.Bone();
  rightUpperArm.position.set(-p.shoulderHalfX + 0.04, 0, 0);
  rightClavicle.add(rightUpperArm);

  const rightForearm = new THREE.Bone();
  rightForearm.position.set(0, -0.275, 0);
  rightUpperArm.add(rightForearm);

  const rightHand = new THREE.Bone();
  rightHand.position.set(0, -0.25, 0);
  rightForearm.add(rightHand);

  const leftThigh = new THREE.Bone();
  leftThigh.position.set(p.hipJointX, -0.11, 0);
  hips.add(leftThigh);

  const leftShin = new THREE.Bone();
  leftShin.position.set(0, -0.43, 0);
  leftThigh.add(leftShin);

  const leftFoot = new THREE.Bone();
  leftFoot.position.set(0, -0.415, 0);
  leftShin.add(leftFoot);

  const rightThigh = new THREE.Bone();
  rightThigh.position.set(-p.hipJointX, -0.11, 0);
  hips.add(rightThigh);

  const rightShin = new THREE.Bone();
  rightShin.position.set(0, -0.43, 0);
  rightThigh.add(rightShin);

  const rightFoot = new THREE.Bone();
  rightFoot.position.set(0, -0.415, 0);
  rightShin.add(rightFoot);

  const boneArray = new Array<THREE.Bone>(19);
  boneArray[BONE_IDX.HIPS] = hips;
  boneArray[BONE_IDX.SPINE] = spine;
  boneArray[BONE_IDX.CHEST] = chest;
  boneArray[BONE_IDX.NECK] = neck;
  boneArray[BONE_IDX.HEAD] = head;
  boneArray[BONE_IDX.L_CLAVICLE] = leftClavicle;
  boneArray[BONE_IDX.L_UPPER_ARM] = leftUpperArm;
  boneArray[BONE_IDX.L_FOREARM] = leftForearm;
  boneArray[BONE_IDX.L_HAND] = leftHand;
  boneArray[BONE_IDX.R_CLAVICLE] = rightClavicle;
  boneArray[BONE_IDX.R_UPPER_ARM] = rightUpperArm;
  boneArray[BONE_IDX.R_FOREARM] = rightForearm;
  boneArray[BONE_IDX.R_HAND] = rightHand;
  boneArray[BONE_IDX.L_THIGH] = leftThigh;
  boneArray[BONE_IDX.L_SHIN] = leftShin;
  boneArray[BONE_IDX.L_FOOT] = leftFoot;
  boneArray[BONE_IDX.R_THIGH] = rightThigh;
  boneArray[BONE_IDX.R_SHIN] = rightShin;
  boneArray[BONE_IDX.R_FOOT] = rightFoot;

  const bones: RealisticRigBones = {
    hips,
    spine,
    chest,
    neck,
    head,
    leftClavicle,
    leftUpperArm,
    leftForearm,
    leftHand,
    rightClavicle,
    rightUpperArm,
    rightForearm,
    rightHand,
    leftThigh,
    leftShin,
    leftFoot,
    rightThigh,
    rightShin,
    rightFoot,
  };

  // Compute exact rest-pose inverse matrices in root-local coordinates (independent of world transform)
  const computeLocalInverses = () => {
    const restRoot = new THREE.Group();
    const restMap = new Map<THREE.Bone, THREE.Object3D>();
    const cloneRest = (b: THREE.Bone, parentObj: THREE.Object3D) => {
      const n = new THREE.Object3D();
      n.position.copy(b.position);
      parentObj.add(n);
      restMap.set(b, n);
      for (const ch of b.children) {
        if (ch instanceof THREE.Bone) cloneRest(ch, n);
      }
    };
    cloneRest(hips, restRoot);
    restRoot.updateMatrixWorld(true);
    return boneArray.map((b) => restMap.get(b)!.matrixWorld.clone().invert());
  };

  return {boneArray, bones, computeLocalInverses};
}

export function createRealisticCharacterRig(
  opts: RealisticPatientRigOptions
): RealisticCharacterRig {
  const {texAniso, isLowPower, isSoftwareGl, track} = opts;
  const pbr = getSharedCharacterPbrMaps(texAniso);

  const root = new THREE.Group();
  const {boneArray, bones, computeLocalInverses} = createBoneTree('man');
  root.add(bones.hips);

  const skeleton = new THREE.Skeleton(boneArray, computeLocalInverses());
  const identityBindMatrix = new THREE.Matrix4();

  // --- PBR Materials ---
  const matSkin = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.9, // modulated by skinRoughnessMap (0.42..0.62)
      roughnessMap: pbr.skinRoughnessMap,
      normalMap: pbr.skinNormalMap,
      normalScale: new THREE.Vector2(0.48, 0.48),
      aoMap: pbr.bodyAoMap,
      aoMapIntensity: 0.42,
      metalness: 0.0,
      specularIntensity: 0.35,
      sheen: 0.07,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xf4c2aa),
    })
  );

  const matHeadFace = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.92,
      roughnessMap: pbr.headRoughnessMap,
      normalMap: pbr.headNormalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      aoMap: pbr.headAoMap,
      aoMapIntensity: 0.55,
      metalness: 0.0,
      specularIntensity: 0.38,
      sheen: 0.07,
      sheenRoughness: 0.62,
      sheenColor: new THREE.Color(0xf6c4ac),
    })
  );

  const matShirt = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.92,
      roughnessMap: pbr.fabric.woven.roughnessMap,
      normalMap: pbr.fabric.woven.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      aoMap: pbr.garmentAoMap,
      aoMapIntensity: 0.52,
      metalness: 0.0,
      sheen: 0.16,
      sheenRoughness: 0.86,
      sheenColor: new THREE.Color(0xdbe4ef),
      side: THREE.DoubleSide,
    })
  );

  const matSleeve = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.92,
      roughnessMap: pbr.fabric.woven.roughnessMap,
      normalMap: pbr.fabric.woven.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      metalness: 0.0,
      sheen: 0.15,
      sheenRoughness: 0.86,
      sheenColor: new THREE.Color(0xdbe4ef),
      side: THREE.DoubleSide,
    })
  );

  const matPants = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.94,
      roughnessMap: pbr.fabric.denim.roughnessMap,
      normalMap: pbr.fabric.denim.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      aoMap: pbr.pantsAoMap,
      aoMapIntensity: 0.52,
      metalness: 0.0,
      sheen: 0.14,
      sheenRoughness: 0.88,
      sheenColor: new THREE.Color(0xcbd5e1),
      side: THREE.DoubleSide,
    })
  );

  const matShoe = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.85,
      roughnessMap: pbr.fabric.leather.roughnessMap,
      normalMap: pbr.fabric.leather.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      metalness: 0.06,
      clearcoat: 0.16,
      clearcoatRoughness: 0.44,
    })
  );

  const matHair = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.86,
      roughnessMap: pbr.hairRoughnessMap,
      normalMap: pbr.hairNormalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      aoMap: pbr.hairAoMap,
      aoMapIntensity: 0.55,
      metalness: 0.03,
      sheen: 0.28,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color(0x94a3b8),
    })
  );

  const matHairSecondary = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x9aa2ad,
      roughness: 0.88,
      roughnessMap: pbr.hairRoughnessMap,
      normalMap: pbr.hairNormalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      metalness: 0.04,
      sheen: 0.52,
      sheenRoughness: 0.48,
    })
  );

  const matHijab = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.88,
      roughnessMap: pbr.fabric.chiffon.roughnessMap,
      normalMap: pbr.fabric.chiffon.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      metalness: 0.0,
      sheen: 0.55,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xffffff),
      side: THREE.DoubleSide,
    })
  );

  const matAccent = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x52759c,
      roughness: 0.82,
      normalMap: pbr.fabric.woven.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      sheen: 0.35,
      sheenRoughness: 0.8,
    })
  );

  const matHairAccessory = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf2b5bf,
      roughness: 0.42,
      sheen: 0.65,
      sheenRoughness: 0.45,
    })
  );

  const matEyeSclera = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf7f3ef,
      roughness: 0.16,
      metalness: 0.0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
    })
  );
  const matIris = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x4e321b,
      map: pbr.irisMap,
      normalMap: pbr.irisNormalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.2,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );
  const matPupil = track(
    new THREE.MeshBasicMaterial({color: 0x07090d})
  );
  const matCorneaDome = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.03,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      ior: 1.38,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
  );
  const matEyelash = track(
    new THREE.MeshStandardMaterial({color: 0x15110f, roughness: 0.55})
  );
  const matBelt = track(
    new THREE.MeshStandardMaterial({
      color: 0x1f2530,
      roughness: 0.44,
      normalMap: pbr.fabric.leather.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
    })
  );
  const matBuckle = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4dde8,
      roughness: 0.2,
      metalness: 0.85,
    })
  );
  const matGlassesRect = track(
    new THREE.MeshStandardMaterial({color: 0x161a22, roughness: 0.22, metalness: 0.45})
  );
  const matGlassesRound = track(
    new THREE.MeshStandardMaterial({color: 0x263248, roughness: 0.24, metalness: 0.38})
  );
  const matGlassesLens = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.06,
      metalness: 0.16,
      transparent: true,
      opacity: 0.22,
    })
  );
  const matEarringPearl = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf7eed8,
      roughness: 0.18,
      metalness: 0.3,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    })
  );

  // --- Build 3 LOD Levels sharing the single Skeleton ---
  const makeSkinned = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow: boolean
  ) => {
    const sm = new THREE.SkinnedMesh(geo, mat);
    sm.bindMode = THREE.AttachedBindMode;
    sm.bind(skeleton, identityBindMatrix);
    sm.frustumCulled = false; // Prevent dynamic posture bounds culling
    sm.castShadow = castShadow;
    sm.receiveShadow = true;
    return sm;
  };

  const buildLodLayer = (lodLevel: CharacterLodLevel): LodLayerMeshes => {
    const g = getCategoryGeometrySet('man', lodLevel);
    const group = new THREE.Group();
    const cast = !isLowPower && !isSoftwareGl && lodLevel <= 1;

    const bodySkin = makeSkinned(g.bodySkinGeo, matSkin, cast);
    const head = makeSkinned(g.headGeo, matHeadFace, cast);
    const shirt = makeSkinned(g.shirtStandardGeo, matShirt, cast);
    const upperSleeve = makeSkinned(g.longUpperSleeveGeo, matSleeve, cast);
    const forearmSleeve = makeSkinned(g.forearmSleeveGeo, matSleeve, cast);
    const pants = makeSkinned(g.pantsGeo, matPants, cast);
    const shoes = makeSkinned(g.shoesGeo, matShoe, cast);

    const scalpShort = makeSkinned(g.hairGeos.scalpShort, matHair, false);
    const sweptCrown = makeSkinned(g.hairGeos.sweptCrown, matHair, false);
    const curlyCrown = makeSkinned(g.hairGeos.curlyCrown, matHair, false);
    const longLayered = makeSkinned(g.hairGeos.longLayered, matHair, false);
    const lowBun = makeSkinned(g.hairGeos.lowBun, matHair, false);
    const pigtails = makeSkinned(g.hairGeos.pigtails, matHair, false);
    const hijabWrap = makeSkinned(g.hairGeos.hijabWrap, matHijab, false);
    const hijabDrape = makeSkinned(g.hairGeos.hijabDrape, matHijab, false);
    const beard = makeSkinned(g.hairGeos.beard, matHair, false);
    const mustache = makeSkinned(g.hairGeos.mustache, matHair, false);

    const allSkinned = [
      bodySkin,
      head,
      shirt,
      upperSleeve,
      forearmSleeve,
      pants,
      shoes,
      scalpShort,
      sweptCrown,
      curlyCrown,
      longLayered,
      lowBun,
      pigtails,
      hijabWrap,
      hijabDrape,
      beard,
      mustache,
    ];
    allSkinned.forEach((m) => group.add(m));

    return {
      group,
      bodySkin,
      head,
      shirt,
      upperSleeve,
      forearmSleeve,
      pants,
      shoes,
      scalpShort,
      sweptCrown,
      curlyCrown,
      longLayered,
      lowBun,
      pigtails,
      hijabWrap,
      hijabDrape,
      beard,
      mustache,
      allSkinned,
    };
  };

  const lod = new THREE.LOD();
  lod.autoUpdate = false; // Updated deterministically with custom softwareGL distance overrides
  const maxDetail = opts.maxDetailLod ?? 0;
  const dists = opts.lodDistances ?? (isSoftwareGl ? [0, 3.2, 6.4] : [0, 4.8, 9.2]);

  const lodLayers: Record<CharacterLodLevel, LodLayerMeshes> = {
    0: buildLodLayer(maxDetail === 0 ? 0 : 1),
    1: buildLodLayer(1),
    2: buildLodLayer(2),
  };
  lod.addLevel(lodLayers[0].group, dists[0]);
  lod.addLevel(lodLayers[1].group, dists[1]);
  lod.addLevel(lodLayers[2].group, dists[2]);
  root.add(lod);

  // --- Attach Coordinate-Exact Bone Sockets for Hotspots, Props, Eyes & Facial Accessories ---
  const makeSocket = (bone: THREE.Bone) => {
    const s = new THREE.Group();
    bone.add(s);
    return s;
  };
  const sockets: RealisticRigSockets = {
    hips: makeSocket(bones.hips),
    spine: makeSocket(bones.spine),
    chest: makeSocket(bones.chest),
    neck: makeSocket(bones.neck),
    head: makeSocket(bones.head),
    leftShoulder: makeSocket(bones.leftUpperArm),
    leftElbow: makeSocket(bones.leftForearm),
    leftWrist: makeSocket(bones.leftHand),
    rightShoulder: makeSocket(bones.rightUpperArm),
    rightElbow: makeSocket(bones.rightForearm),
    rightWrist: makeSocket(bones.rightHand),
    leftThigh: makeSocket(bones.leftThigh),
    leftKnee: makeSocket(bones.leftShin),
    leftAnkle: makeSocket(bones.leftFoot),
    rightThigh: makeSocket(bones.rightThigh),
    rightKnee: makeSocket(bones.rightShin),
    rightAnkle: makeSocket(bones.rightFoot),
  };

  // --- Realistic Recessed Eyes (Sclera + Textured Iris + Pupil + Glossy Cornea Dome + Eyelids + Lashes + Brows) ---
  // Eye socket local center inside HEAD bone (boneHead is at y=0.62, socket is at y=0.7956, x=+-0.031, z=0.092)
  const eyelids: THREE.Mesh[] = [];
  const browMeshes: THREE.Mesh[] = [];
  const eyelashMeshes: THREE.Mesh[] = [];
  const earringMeshes: THREE.Mesh[] = [];

  const eyeY = 0.1755;
  const eyeZ = 0.0875;
  [-1, 1].forEach((side) => {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * 0.0295, eyeY, eyeZ);

    const sclera = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0132, 16, 12)),
      matEyeSclera
    );
    sclera.scale.set(1.06, 0.84, 0.85);
    eyePivot.add(sclera);

    const iris = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.0074, 20)),
      matIris
    );
    iris.position.z = 0.0112;
    eyePivot.add(iris);

    const pupil = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.0034, 14)),
      matPupil
    );
    pupil.position.z = 0.0115;
    eyePivot.add(pupil);

    const cornea = new THREE.Mesh(
      track(
        new THREE.SphereGeometry(0.0116, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.42)
      ),
      matCorneaDome
    );
    cornea.rotation.x = Math.PI / 2;
    cornea.position.z = 0.0025;
    eyePivot.add(cornea);

    // Sculpted fleshy upper & lower eyelid margins framing the eyeball cleanly
    const upperLidMargin = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.0134, 0.0024, 6, 14, Math.PI * 0.88)),
      matSkin
    );
    upperLidMargin.position.set(0, 0.001, 0.0072);
    upperLidMargin.scale.set(1.12, 0.78, 0.85);
    upperLidMargin.rotation.z = Math.PI * 0.06;
    eyePivot.add(upperLidMargin);

    const lowerLidMargin = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.013, 0.002, 6, 14, Math.PI * 0.84)),
      matSkin
    );
    lowerLidMargin.position.set(0, -0.0012, 0.0068);
    lowerLidMargin.scale.set(1.1, 0.74, 0.82);
    lowerLidMargin.rotation.z = -Math.PI * 0.92;
    eyePivot.add(lowerLidMargin);

    // Curved Eyelid Shell matching skin tone for natural blink
    const eyelid = new THREE.Mesh(
      track(
        new THREE.SphereGeometry(0.0145, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54)
      ),
      matSkin
    );
    eyelid.scale.set(1.1, 0.9, 0.88);
    eyelid.rotation.x = -1.12;
    eyePivot.add(eyelid);
    eyelids.push(eyelid);

    // Tapered Eyelash Arc along upper orbital margin
    const lash = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.0136, 0.0014, 6, 16, Math.PI * 0.82)),
      matEyelash
    );
    lash.position.set(0, 0.0008, 0.0086);
    lash.scale.set(1.12, 0.82, 0.7);
    lash.rotation.z = Math.PI * 0.09;
    eyePivot.add(lash);
    eyelashMeshes.push(lash);

    // Natural Arched Eyebrow Curve hugging supraorbital ridge surface
    const browPts = [
      new THREE.Vector3(side * 0.015, 0.198, 0.109),
      new THREE.Vector3(side * 0.032, 0.203, 0.102),
      new THREE.Vector3(side * 0.049, 0.196, 0.089),
    ];
    const browGeo = track(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(browPts), 10, 0.0036, 6, false)
    );
    const brow = new THREE.Mesh(browGeo, matHair);
    brow.scale.set(1, 0.68, 0.65);
    sockets.head.add(brow);
    browMeshes.push(brow);

    // Subtle Pearl Stud Earrings
    const earring = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0046, 10, 8)),
      matEarringPearl
    );
    earring.position.set(side * 0.104, 0.132, 0.004);
    earring.visible = false;
    sockets.head.add(earring);
    earringMeshes.push(earring);

    sockets.head.add(eyePivot);
  });

  // --- Sculpted Eyeglasses (Rect & Round) fitted cleanly onto Nasal Bridge ---
  const glassesRect = new THREE.Group();
  glassesRect.visible = false;
  [-1, 1].forEach((side) => {
    const rim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.02, 0.0025, 6, 4)),
      matGlassesRect
    );
    rim.rotation.z = Math.PI / 4;
    rim.scale.set(1.22, 0.86, 0.9);
    rim.position.set(side * 0.031, eyeY, 0.121);
    glassesRect.add(rim);

    const lens = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.036, 0.025)),
      matGlassesLens
    );
    lens.position.set(side * 0.031, eyeY, 0.12);
    glassesRect.add(lens);

    const templePts = [
      new THREE.Vector3(side * 0.054, eyeY + 0.004, 0.119),
      new THREE.Vector3(side * 0.078, eyeY + 0.003, 0.072),
      new THREE.Vector3(side * 0.091, eyeY - 0.004, 0.01),
    ];
    const temple = new THREE.Mesh(
      track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(templePts), 8, 0.002, 5, false)),
      matGlassesRect
    );
    glassesRect.add(temple);
  });
  const rectBridge = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.002, 0.002, 0.022, 6)),
    matGlassesRect
  );
  rectBridge.rotation.z = Math.PI / 2;
  rectBridge.position.set(0, eyeY + 0.004, 0.123);
  glassesRect.add(rectBridge);
  sockets.head.add(glassesRect);

  const glassesRound = new THREE.Group();
  glassesRound.visible = false;
  [-1, 1].forEach((side) => {
    const rim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.019, 0.0025, 8, 20)),
      matGlassesRound
    );
    rim.position.set(side * 0.031, eyeY, 0.121);
    glassesRound.add(rim);

    const lens = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.018, 16)),
      matGlassesLens
    );
    lens.position.set(side * 0.031, eyeY, 0.12);
    glassesRound.add(lens);

    const templePts = [
      new THREE.Vector3(side * 0.05, eyeY + 0.002, 0.119),
      new THREE.Vector3(side * 0.078, eyeY + 0.002, 0.072),
      new THREE.Vector3(side * 0.091, eyeY - 0.004, 0.01),
    ];
    const temple = new THREE.Mesh(
      track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(templePts), 8, 0.002, 5, false)),
      matGlassesRound
    );
    glassesRound.add(temple);
  });
  const roundBridge = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.002, 0.002, 0.022, 6)),
    matGlassesRound
  );
  roundBridge.rotation.z = Math.PI / 2;
  roundBridge.position.set(0, eyeY + 0.003, 0.123);
  glassesRound.add(roundBridge);
  sockets.head.add(glassesRound);

  // --- Hair Accessories & Tailored Garment Collar/Hood/Belt/Wristbands ---
  const girlClip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.026, 0.008, 0.006)),
    matHairAccessory
  );
  girlClip.position.set(0.068, 0.225, 0.064);
  girlClip.rotation.set(0.18, -0.45, -0.55);
  girlClip.visible = false;
  sockets.head.add(girlClip);

  const pigtailTies: THREE.Mesh[] = [];
  [-1, 1].forEach((side) => {
    const tie = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.021, 0.006, 8, 14)),
      matHairAccessory
    );
    tie.position.set(side * 0.112, 0.18, -0.02);
    tie.rotation.y = side * 0.9;
    tie.visible = false;
    sockets.head.add(tie);
    pigtailTies.push(tie);
  });

  const bunTie = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.036, 0.007, 8, 16)),
    matHairAccessory
  );
  bunTie.position.set(0, 0.11, -0.125);
  bunTie.visible = false;
  sockets.head.add(bunTie);

  // Tailored Folded Collar + Hoodie Cowl attached cleanly to Chest socket
  const collarGroup = new THREE.Group();
  [-1, 1].forEach((side) => {
    const lapelPts = [
      new THREE.Vector3(side * 0.008, 0.095, 0.088),
      new THREE.Vector3(side * 0.05, 0.135, 0.074),
      new THREE.Vector3(side * 0.068, 0.165, 0.018),
      new THREE.Vector3(side * 0.032, 0.172, -0.056),
    ];
    const lapelGeo = track(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lapelPts), 12, 0.011, 7, false)
    );
    const lapel = new THREE.Mesh(lapelGeo, matAccent);
    lapel.scale.set(1, 0.65, 1);
    collarGroup.add(lapel);
  });
  sockets.chest.add(collarGroup);

  const hoodieGroup = new THREE.Group();
  hoodieGroup.visible = false;
  const hoodRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.088, 0.025, 10, 20, Math.PI * 1.45)),
    matSleeve
  );
  hoodRim.rotation.set(Math.PI / 2 - 0.25, 0, -Math.PI * 0.225);
  hoodRim.position.set(0, 0.158, -0.024);
  hoodieGroup.add(hoodRim);
  [-1, 1].forEach((side) => {
    const cord = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0034, 0.0034, 0.12, 6)),
      matSleeve
    );
    cord.position.set(side * 0.036, 0.065, 0.115);
    cord.rotation.z = side * 0.06;
    hoodieGroup.add(cord);
  });
  sockets.chest.add(hoodieGroup);

  const beltGroup = new THREE.Group();
  const beltBand = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.155, 0.009, 8, 28)),
    matBelt
  );
  beltBand.rotation.x = Math.PI / 2;
  beltBand.scale.set(1.06, 0.78, 1.45);
  beltBand.position.set(0, 0.044, 0.004);
  beltGroup.add(beltBand);
  const beltBuckle = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.042, 0.026, 0.012)),
    matBuckle
  );
  beltBuckle.position.set(0, 0.044, 0.125);
  beltGroup.add(beltBuckle);
  sockets.hips.add(beltGroup);

  // Subtle Snug Watch & Hospital Patient ID Wristband fitted to wrist radius (~0.025)
  const watchBand = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.027, 0.0042, 6, 16)),
    matBelt
  );
  watchBand.rotation.x = Math.PI / 2;
  watchBand.position.set(0, 0.024, 0.004);
  sockets.rightWrist.add(watchBand);

  const idBandMat = track(
    new THREE.MeshStandardMaterial({color: 0xe2e8f0, roughness: 0.48})
  );
  const idWristband = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0265, 0.0036, 6, 16)),
    idBandMat
  );
  idWristband.rotation.x = Math.PI / 2;
  idWristband.position.set(0, 0.024, 0.004);
  sockets.leftWrist.add(idWristband);

  // --- Lightweight Invisible Anatomical Hit Colliders for Instant Raycasting ---
  const hitColliderMeshes: THREE.Mesh[] = [];
  const invisMat = track(new THREE.MeshBasicMaterial({visible: false}));
  const addHitCollider = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    pos: [number, number, number]
  ) => {
    const m = new THREE.Mesh(track(geo), invisMat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.layers.set(1);
    parent.add(m);
    hitColliderMeshes.push(m);
  };
  addHitCollider(sockets.head, new THREE.SphereGeometry(0.125, 10, 8), [0, 0.15, 0.01]);
  addHitCollider(sockets.chest, new THREE.BoxGeometry(0.36, 0.28, 0.24), [0, 0, 0]);
  addHitCollider(sockets.spine, new THREE.BoxGeometry(0.3, 0.24, 0.22), [0, 0.08, 0]);
  addHitCollider(sockets.hips, new THREE.BoxGeometry(0.32, 0.18, 0.22), [0, -0.04, 0]);
  addHitCollider(sockets.leftShoulder, new THREE.BoxGeometry(0.11, 0.28, 0.11), [0, -0.14, 0]);
  addHitCollider(sockets.leftElbow, new THREE.BoxGeometry(0.095, 0.28, 0.095), [0, -0.14, 0]);
  addHitCollider(sockets.rightShoulder, new THREE.BoxGeometry(0.11, 0.28, 0.11), [0, -0.14, 0]);
  addHitCollider(sockets.rightElbow, new THREE.BoxGeometry(0.095, 0.28, 0.095), [0, -0.14, 0]);
  addHitCollider(sockets.leftThigh, new THREE.BoxGeometry(0.15, 0.42, 0.16), [0, -0.21, 0]);
  addHitCollider(sockets.leftKnee, new THREE.BoxGeometry(0.13, 0.42, 0.14), [0, -0.21, 0]);
  addHitCollider(sockets.rightThigh, new THREE.BoxGeometry(0.15, 0.42, 0.16), [0, -0.21, 0]);
  addHitCollider(sockets.rightKnee, new THREE.BoxGeometry(0.13, 0.42, 0.14), [0, -0.21, 0]);

  let currentCategory: PatientCategory = 'man';
  let currentMouthGoal = 0;
  let currentMouthVal = 0;
  let currentLidRot = -1.12;
  const _camPos = new THREE.Vector3();
  const _rigPos = new THREE.Vector3();

  const applyCustomProfile = (
    profile: PatientVisualProfile,
    applyOpts?: {
      exposeBelly?: boolean;
      isPregnant?: boolean;
      bodyScale?: [number, number, number];
      headScale?: [number, number, number];
      hidePatientWristband?: boolean;
    }
  ): PatientVisualProfile => {
    const albedos = getCharacterAlbedoSet(profile, texAniso);
    const exposeBelly = Boolean(applyOpts?.exposeBelly);
    const isPregnant = Boolean(applyOpts?.isPregnant);

    // Swap geometry presets & update bone rest lengths if demographic category changed
    const props = getBodyProportions(profile.category);
    if (profile.category !== currentCategory) {
      currentCategory = profile.category;
      bones.leftUpperArm.position.set(props.shoulderHalfX - 0.04, 0, 0);
      bones.rightUpperArm.position.set(-props.shoulderHalfX + 0.04, 0, 0);
      bones.leftThigh.position.set(props.hipJointX, -0.11, 0);
      bones.rightThigh.position.set(-props.hipJointX, -0.11, 0);

      // Update skeleton inverse rest matrices cleanly for new category proportions
      const restGroup = new THREE.Group();
      const map = new Map<THREE.Bone, THREE.Object3D>();
      const copyRest = (b: THREE.Bone, pObj: THREE.Object3D) => {
        const obj = new THREE.Object3D();
        obj.position.copy(b.position);
        pObj.add(obj);
        map.set(b, obj);
        for (const ch of b.children) {
          if (ch instanceof THREE.Bone) copyRest(ch, obj);
        }
      };
      copyRest(bones.hips, restGroup);
      restGroup.updateMatrixWorld(true);
      boneArray.forEach((b, idx) => {
        skeleton.boneInverses[idx].copy(map.get(b)!.matrixWorld).invert();
      });
    }

    // Bind category geometries across LOD 0, 1, 2
    ([0, 1, 2] as CharacterLodLevel[]).forEach((lvl) => {
      const effectiveLvl: CharacterLodLevel =
        lvl === 0 && maxDetail > 0 ? maxDetail : lvl;
      const g = getCategoryGeometrySet(profile.category, effectiveLvl);
      const layer = lodLayers[lvl];

      if (layer.bodySkin.geometry !== g.bodySkinGeo) {
        layer.bodySkin.geometry = g.bodySkinGeo;
        layer.bodySkin.updateMorphTargets();
      }
      if (layer.head.geometry !== g.headGeo) {
        layer.head.geometry = g.headGeo;
        layer.head.updateMorphTargets();
      }
      const targetShirtGeo = exposeBelly
        ? g.shirtRolledGeo
        : profile.hasTunicSkirt
          ? g.shirtTunicGeo
          : profile.outfitStyle === 'oxford_shirt'
            ? g.shirtTuckedGeo
            : g.shirtStandardGeo;
      if (layer.shirt.geometry !== targetShirtGeo) {
        layer.shirt.geometry = targetShirtGeo;
        layer.shirt.updateMorphTargets();
      }
      const targetUpperSleeveGeo = profile.hasLongSleeves
        ? g.longUpperSleeveGeo
        : g.shortSleeveGeo;
      if (layer.upperSleeve.geometry !== targetUpperSleeveGeo) {
        layer.upperSleeve.geometry = targetUpperSleeveGeo;
      }
      if (layer.forearmSleeve.geometry !== g.forearmSleeveGeo) {
        layer.forearmSleeve.geometry = g.forearmSleeveGeo;
      }
      if (layer.pants.geometry !== g.pantsGeo) layer.pants.geometry = g.pantsGeo;
      if (layer.shoes.geometry !== g.shoesGeo) layer.shoes.geometry = g.shoesGeo;

      if (layer.scalpShort.geometry !== g.hairGeos.scalpShort) {
        layer.scalpShort.geometry = g.hairGeos.scalpShort;
        layer.sweptCrown.geometry = g.hairGeos.sweptCrown;
        layer.curlyCrown.geometry = g.hairGeos.curlyCrown;
        layer.longLayered.geometry = g.hairGeos.longLayered;
        layer.lowBun.geometry = g.hairGeos.lowBun;
        layer.pigtails.geometry = g.hairGeos.pigtails;
        layer.hijabWrap.geometry = g.hairGeos.hijabWrap;
        layer.hijabDrape.geometry = g.hairGeos.hijabDrape;
        layer.beard.geometry = g.hairGeos.beard;
        layer.mustache.geometry = g.hairGeos.mustache;
      }

      // Morph target weights (pregnant belly & mouth speech)
      if (layer.bodySkin.morphTargetInfluences) {
        layer.bodySkin.morphTargetInfluences[0] = isPregnant ? 1 : 0;
      }
      if (layer.shirt.morphTargetInfluences && !exposeBelly) {
        layer.shirt.morphTargetInfluences[0] = isPregnant ? 1 : 0;
      }

      // Visibility per outfit & hairstyle
      layer.forearmSleeve.visible = profile.hasLongSleeves;
      layer.scalpShort.visible = false;
      layer.sweptCrown.visible = false;
      layer.curlyCrown.visible = false;
      layer.longLayered.visible = false;
      layer.lowBun.visible = false;
      layer.pigtails.visible = false;
      layer.hijabWrap.visible = false;
      layer.hijabDrape.visible = false;

      switch (profile.hairStyle) {
        case 'man_side_part':
          layer.scalpShort.visible = true;
          layer.sweptCrown.visible = true;
          break;
        case 'man_textured_short':
        case 'boy_swept_fringe':
          layer.scalpShort.visible = true;
          layer.sweptCrown.visible = true;
          break;
        case 'man_senior_silver':
          layer.scalpShort.visible = true;
          break;
        case 'woman_hijab':
          layer.hijabWrap.visible = true;
          layer.hijabDrape.visible = true;
          break;
        case 'woman_long_layered':
        case 'girl_clip_bob':
          layer.scalpShort.visible = true;
          layer.longLayered.visible = true;
          break;
        case 'woman_low_bun':
          layer.scalpShort.visible = true;
          layer.lowBun.visible = true;
          break;
        case 'boy_soft_curls':
          layer.scalpShort.visible = true;
          layer.curlyCrown.visible = true;
          break;
        case 'girl_pigtails':
          layer.scalpShort.visible = true;
          layer.pigtails.visible = true;
          break;
      }

      layer.beard.visible = profile.hasBeard;
      layer.mustache.visible = profile.hasMustache;
    });

    // Apply PBR Material Textures & Fabric Normal/Roughness Kinds
    const topFab: FabricKind =
      profile.outfitStyle === 'crew_sweater' ||
      profile.outfitStyle === 'knit_blouse' ||
      profile.outfitStyle === 'polo_knit' ||
      profile.outfitStyle === 'kids_pastel_sweater'
        ? 'knit'
        : profile.outfitStyle === 'modest_tunic'
          ? 'chiffon'
          : 'woven';
    const pantsFab: FabricKind =
      profile.pantsKind === 'jeans' ? 'denim' : 'woven';

    matSkin.map = albedos.bodySkinTex;
    matSkin.needsUpdate = true;
    matHeadFace.map = albedos.headSkinTex;
    matHeadFace.needsUpdate = true;
    matIris.color.setHex(profile.irisHex);

    matShirt.map = exposeBelly ? albedos.torsoRolledTex : albedos.torsoTex;
    matShirt.normalMap = pbr.fabric[topFab].normalMap;
    matShirt.roughnessMap = pbr.fabric[topFab].roughnessMap;
    matShirt.needsUpdate = true;

    matSleeve.map = albedos.sleeveTex;
    matSleeve.normalMap = pbr.fabric[topFab].normalMap;
    matSleeve.roughnessMap = pbr.fabric[topFab].roughnessMap;
    matSleeve.needsUpdate = true;

    matPants.map = albedos.pantsTex;
    matPants.normalMap = pbr.fabric[pantsFab].normalMap;
    matPants.roughnessMap = pbr.fabric[pantsFab].roughnessMap;
    matPants.needsUpdate = true;

    matShoe.map = albedos.shoeTex;
    matShoe.needsUpdate = true;
    matHair.map = albedos.hairTex;
    matHair.needsUpdate = true;
    matHairSecondary.color.setHex(profile.hairSecondaryHex);
    matHijab.map = albedos.hijabTex;
    matHijab.needsUpdate = true;
    matAccent.color.setHex(profile.accentHex);
    matHairAccessory.color.setHex(profile.hairAccessoryHex);
    matBelt.color.setHex(profile.beltHex);

    // Accessories & facial feature scaling
    glassesRect.visible = profile.hasGlasses && profile.glassesStyle === 'rect';
    glassesRound.visible = profile.hasGlasses && profile.glassesStyle === 'round';
    earringMeshes.forEach((er) => {
      er.visible = profile.hasEarrings;
    });
    collarGroup.visible = profile.hasTailoredCollar;
    hoodieGroup.visible = profile.hasHood;
    beltGroup.visible =
      !exposeBelly &&
      profile.hasBelt &&
      !profile.hasTunicSkirt &&
      profile.outfitStyle === 'oxford_shirt';
    if (beltGroup.visible) {
      const pantsBeltRx = props.waistRx * 0.8 + props.hipRx * 0.2 + 0.0155;
      const pantsBeltRz = props.waistRz * 0.8 + props.hipRz * 0.2 + 0.0155;
      beltBand.scale.set(pantsBeltRx / 0.155, pantsBeltRz / 0.155, 1.45);
      beltBuckle.position.set(0, 0.044, pantsBeltRz + 0.008);
    }
    watchBand.scale.set(props.armScale * 1.02, props.armScale * 0.94, 1);
    idWristband.scale.set(props.armScale * 1.02, props.armScale * 0.94, 1);
    girlClip.visible = profile.hairStyle === 'girl_clip_bob';
    pigtailTies.forEach((t) => {
      t.visible = profile.hairStyle === 'girl_pigtails';
    });
    bunTie.visible = profile.hairStyle === 'woman_low_bun';
    browMeshes.forEach((b) => {
      b.scale.set(1, profile.isFemale || profile.isPediatric ? 0.56 : 0.72, 0.65);
    });
    eyelashMeshes.forEach((l) => {
      l.scale.set(
        1.12,
        profile.isFemale || profile.isPediatric ? 0.9 : 0.7,
        0.7
      );
    });
    idWristband.visible = !applyOpts?.hidePatientWristband;
    if (applyOpts?.bodyScale) {
      root.scale.set(
        applyOpts.bodyScale[0],
        applyOpts.bodyScale[1],
        applyOpts.bodyScale[2]
      );
    } else {
      root.scale.set(1, 1, 1);
    }
    if (applyOpts?.headScale) {
      bones.head.scale.set(
        applyOpts.headScale[0],
        applyOpts.headScale[1],
        applyOpts.headScale[2]
      );
    } else {
      // Slightly larger proportional head for young children
      bones.head.scale.setScalar(profile.isPediatric ? 1.1 : 1.0);
    }

    return profile;
  };

  const applyProfile = (
    info: {id: string; gender: 'M' | 'F'; age: number; isPregnant?: boolean},
    applyOpts?: {exposeBelly?: boolean}
  ): PatientVisualProfile => {
    const profile = resolvePatientVisualProfile(info);
    return applyCustomProfile(profile, {
      exposeBelly: applyOpts?.exposeBelly,
      isPregnant: info.isPregnant,
    });
  };

  const setSpeechOpen = (amount: number, delta: number) => {
    currentMouthGoal = THREE.MathUtils.clamp(amount, 0, 1);
    currentMouthVal = THREE.MathUtils.damp(currentMouthVal, currentMouthGoal, 24, delta);
    ([0, 1, 2] as CharacterLodLevel[]).forEach((lvl) => {
      const inf = lodLayers[lvl].head.morphTargetInfluences;
      if (inf) inf[0] = currentMouthVal;
    });
  };

  const setBlink = (isBlinking: boolean, delta: number) => {
    currentLidRot = THREE.MathUtils.damp(
      currentLidRot,
      isBlinking ? 0.42 : -1.12,
      30,
      delta
    );
    eyelids[0].rotation.x = currentLidRot;
    eyelids[1].rotation.x = currentLidRot;
  };

  const setChestBreath = (breathWave: number) => {
    bones.chest.scale.set(
      1 + breathWave * 0.015,
      1 + breathWave * 0.005,
      1 + breathWave * 0.028
    );
  };

  const updateLod = (camera: THREE.Camera, forceMinLod?: CharacterLodLevel) => {
    camera.getWorldPosition(_camPos);
    root.getWorldPosition(_rigPos);
    const dist = _camPos.distanceTo(_rigPos);
    const levelIdx =
      forceMinLod === 2 || dist >= dists[2]
        ? 2
        : forceMinLod === 1 || dist >= dists[1]
          ? 1
          : 0;
    lodLayers[0].group.visible = levelIdx === 0;
    lodLayers[1].group.visible = levelIdx === 1;
    lodLayers[2].group.visible = levelIdx === 2;
  };

  return {
    root,
    lod,
    skeleton,
    bones,
    sockets,
    eyelids,
    hitColliderMeshes,
    materials: {
      skin: matSkin,
      headFace: matHeadFace,
      shirt: matShirt,
      sleeve: matSleeve,
      pants: matPants,
      hair: matHair,
      hairSecondary: matHairSecondary,
      hijab: matHijab,
      shoe: matShoe,
      accent: matAccent,
      iris: matIris,
    },
    applyProfile,
    applyCustomProfile,
    setSpeechOpen,
    setBlink,
    setChestBreath,
    updateLod,
  };
}

/**
 * Builds sculpted anatomical first-person gloved technician hand & tailored white coat sleeve.
 */
export function buildRealisticTechHand(
  side: -1 | 1,
  matCoatWhite: THREE.Material,
  matGloveBlue: THREE.Material,
  texAniso: number,
  track: <T extends DisposableItem>(item: T) => T
): THREE.Group {
  const pbr = getSharedCharacterPbrMaps(texAniso);
  const handRoot = new THREE.Group();
  handRoot.position.set(side * 0.22, -0.02, 0.05);
  handRoot.rotation.set(0.28, side * -0.18, side * 0.12);

  const {coatSleeveGeo, glovedHandGeo} = buildAnatomicalFirstPersonHandGeos(side);
  track(coatSleeveGeo);
  track(glovedHandGeo);

  const matCoatRealistic = track(
    new THREE.MeshPhysicalMaterial({
      color: (matCoatWhite as THREE.MeshStandardMaterial).color ?? 0xf8fafc,
      roughness: 0.88,
      roughnessMap: pbr.fabric.woven.roughnessMap,
      normalMap: pbr.fabric.woven.normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      sheen: 0.35,
      sheenRoughness: 0.8,
    })
  );

  const matGloveRealistic = track(
    new THREE.MeshPhysicalMaterial({
      color: (matGloveBlue as THREE.MeshStandardMaterial).color ?? 0x38bdf8,
      roughness: 0.55,
      roughnessMap: pbr.gloveRoughnessMap,
      normalMap: pbr.gloveNormalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      clearcoat: 0.28,
      clearcoatRoughness: 0.35,
      sheen: 0.2,
    })
  );

  const coatSleeve = new THREE.Mesh(coatSleeveGeo, matCoatRealistic);
  coatSleeve.position.set(0, -0.015, 0.015);
  handRoot.add(coatSleeve);

  const glovedHand = new THREE.Mesh(glovedHandGeo, matGloveRealistic);
  glovedHand.position.set(0, 0.004, 0.0);
  handRoot.add(glovedHand);

  return handRoot;
}
