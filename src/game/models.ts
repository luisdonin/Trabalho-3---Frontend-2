import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { EnemyArchetype } from './types';

export interface CharacterLimbRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  telegraphRing?: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
}

function createContactShadow(
  texture: THREE.CanvasTexture,
  radius: number,
  opacity = 0.42,
): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.018;
  return mesh;
}

export function createPlayerRig(textures: ProceduralTextureSet): CharacterLimbRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const flashMaterials: THREE.MeshStandardMaterial[] = [];

  // Gold head material (Screenshot 2: gold circle head)
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe3b341,
    roughness: 0.24,
    metalness: 0.72,
  });
  // Grey diamond architectural torso material (Screenshot 2: grey diamond torso)
  const slateMat = new THREE.MeshStandardMaterial({
    color: 0xa4acb5,
    roughness: 0.62,
    metalness: 0.16,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x262b33,
    roughness: 0.35,
    metalness: 0.45,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.45,
    metalness: 0.1,
  });
  flashMaterials.push(goldMat, slateMat, darkTrimMat, accentMat);

  // 1. Legs (pivoted at hip y = 0.64)
  const legGeo = new THREE.CapsuleGeometry(0.085, 0.38, 6, 12);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.62, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, darkTrimMat);
  leftLegMesh.position.y = -0.26;
  leftLegMesh.castShadow = true;
  leftLeg.add(leftLegMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.62, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, darkTrimMat);
  rightLegMesh.position.y = -0.26;
  rightLegMesh.castShadow = true;
  rightLeg.add(rightLegMesh);
  bodyGroup.add(leftLeg, rightLeg);

  // 2. Diamond Extruded Architectural Torso
  const diamondShape = new THREE.Shape();
  diamondShape.moveTo(0, 0.34);
  diamondShape.lineTo(0.3, 0);
  diamondShape.lineTo(0, -0.34);
  diamondShape.lineTo(-0.3, 0);
  diamondShape.closePath();

  const torsoGeo = new THREE.ExtrudeGeometry(diamondShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  torsoGeo.center();
  const torsoMesh = new THREE.Mesh(torsoGeo, slateMat);
  torsoMesh.position.set(0, 0.96, 0);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyGroup.add(torsoMesh);

  // 3. Lanyard / Tie Accent
  const tieGeo = new THREE.BoxGeometry(0.08, 0.32, 0.04);
  const tieMesh = new THREE.Mesh(tieGeo, accentMat);
  tieMesh.position.set(0, 0.94, 0.16);
  bodyGroup.add(tieMesh);

  // 4. Drafting tube slung on back
  const tubeGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.72, 12);
  const tubeMesh = new THREE.Mesh(tubeGeo, darkTrimMat);
  tubeMesh.position.set(-0.04, 1.0, -0.17);
  tubeMesh.rotation.z = -0.55;
  tubeMesh.castShadow = true;
  bodyGroup.add(tubeMesh);

  // 5. Arms (pivoted at shoulder)
  const armGeo = new THREE.CapsuleGeometry(0.068, 0.34, 6, 10);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.12, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, slateMat);
  leftArmMesh.position.y = -0.18;
  leftArmMesh.castShadow = true;
  leftArm.add(leftArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.12, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, slateMat);
  rightArmMesh.position.y = -0.18;
  rightArmMesh.castShadow = true;
  rightArm.add(rightArmMesh);
  bodyGroup.add(leftArm, rightArm);

  // 6. Gold Sphere Head + Drafting Visor Glasses
  const headGeo = new THREE.SphereGeometry(0.24, 24, 20);
  const headMesh = new THREE.Mesh(headGeo, goldMat);
  headMesh.position.set(0, 1.54, 0);
  headMesh.castShadow = true;
  bodyGroup.add(headMesh);

  const visorGeo = new THREE.BoxGeometry(0.34, 0.08, 0.14);
  const visorMesh = new THREE.Mesh(visorGeo, darkTrimMat);
  visorMesh.position.set(0, 1.56, 0.18);
  bodyGroup.add(visorMesh);

  // 7. Ground Contact Shadow
  root.add(createContactShadow(textures.contactShadow, 0.56, 0.45));

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    flashMaterials,
  };
}

export function createPaperBoxRig(
  w: number,
  h: number,
  d: number,
  textures: ProceduralTextureSet,
): THREE.Group {
  const group = new THREE.Group();

  const greenBoxMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.boxColor,
    bumpMap: textures.boxBump,
    bumpScale: 0.015,
    roughness: 0.82,
    metalness: 0.02,
  });

  const lidMat = new THREE.MeshStandardMaterial({
    color: 0x14532d,
    roughness: 0.68,
    metalness: 0.05,
  });

  const clipMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.28,
    metalness: 0.82,
  });

  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.paperStackColor,
    roughness: 0.92,
    metalness: 0.0,
  });

  // 1. Main green corrugated box body (centered at 0,0,0 for Cannon body sync)
  const baseH = h * 0.82;
  const bodyGeo = new THREE.BoxGeometry(w, baseH, d);
  const bodyMesh = new THREE.Mesh(bodyGeo, greenBoxMat);
  bodyMesh.position.y = -h * 0.09;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // 2. Stepped architectural collar rim (open-top banker box filled with paper)
  const rimH = h * 0.14;
  const rimGeo = new THREE.BoxGeometry(w * 1.04, rimH, d * 1.04);
  const rimMesh = new THREE.Mesh(rimGeo, lidMat);
  rimMesh.position.y = h * 0.28;
  rimMesh.castShadow = true;
  group.add(rimMesh);

  // 3. White stacked paper reams rising out of the green box
  const paperGeo = new THREE.BoxGeometry(w * 0.86, h * 0.24, d * 0.86);
  const paperMesh = new THREE.Mesh(paperGeo, paperMat);
  paperMesh.position.y = h * 0.38;
  paperMesh.castShadow = true;
  group.add(paperMesh);

  // 4. Loose top sheet slightly rotated for organic readability
  const topSheetGeo = new THREE.BoxGeometry(w * 0.72, 0.025, d * 0.56);
  const topSheetMesh = new THREE.Mesh(topSheetGeo, paperMat);
  topSheetMesh.position.set(0.03, h * 0.51, -0.02);
  topSheetMesh.rotation.y = 0.22;
  group.add(topSheetMesh);

  // 5. Brushed steel archival clasp clips on front/back
  const clipGeo = new THREE.BoxGeometry(0.18, 0.08, 0.04);
  const frontClip = new THREE.Mesh(clipGeo, clipMat);
  frontClip.position.set(0, h * 0.28, d * 0.53);
  const backClip = new THREE.Mesh(clipGeo, clipMat);
  backClip.position.set(0, h * 0.28, -d * 0.53);
  group.add(frontClip, backClip);

  return group;
}

export function createEnemyRig(
  archetype: EnemyArchetype,
  textures: ProceduralTextureSet,
): CharacterLimbRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const flashMaterials: THREE.MeshStandardMaterial[] = [];

  const suitColor =
    archetype === 'intern'
      ? 0xdc2626
      : archetype === 'manager'
        ? 0x991b1b
        : 0x3f3f46;

  const headColor = archetype === 'compliance' ? 0xe11d48 : 0xf87171;

  const suitMat = new THREE.MeshStandardMaterial({
    color: suitColor,
    roughness: 0.66,
    metalness: 0.08,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: headColor,
    roughness: 0.42,
    metalness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.35,
    metalness: 0.45,
  });
  const propMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.38,
    metalness: 0.22,
  });
  flashMaterials.push(suitMat, headMat, trimMat, propMat);

  const scale = archetype === 'compliance' ? 1.12 : archetype === 'manager' ? 1.06 : 0.94;
  bodyGroup.scale.setScalar(scale);

  // Legs
  const legGeo = new THREE.CapsuleGeometry(0.08, 0.36, 6, 10);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.6, 0);
  const llMesh = new THREE.Mesh(legGeo, trimMat);
  llMesh.position.y = -0.25;
  llMesh.castShadow = true;
  leftLeg.add(llMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.6, 0);
  const rlMesh = new THREE.Mesh(legGeo, trimMat);
  rlMesh.position.y = -0.25;
  rlMesh.castShadow = true;
  rightLeg.add(rlMesh);
  bodyGroup.add(leftLeg, rightLeg);

  // Distinct torso geometry per archetype
  const torsoWidth = archetype === 'manager' ? 0.56 : archetype === 'compliance' ? 0.48 : 0.42;
  const torsoShape = new THREE.Shape();
  torsoShape.moveTo(-torsoWidth * 0.5, -0.28);
  torsoShape.lineTo(torsoWidth * 0.5, -0.28);
  torsoShape.lineTo(torsoWidth * 0.58, 0.28);
  torsoShape.lineTo(-torsoWidth * 0.58, 0.28);
  torsoShape.closePath();

  const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  torsoGeo.center();
  const torsoMesh = new THREE.Mesh(torsoGeo, suitMat);
  torsoMesh.position.set(0, 0.96, 0);
  torsoMesh.castShadow = true;
  bodyGroup.add(torsoMesh);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.065, 0.34, 6, 10);
  const leftArm = new THREE.Group();
  leftArm.position.set(-torsoWidth * 0.68, 1.12, 0);
  const laMesh = new THREE.Mesh(armGeo, suitMat);
  laMesh.position.y = -0.18;
  leftArm.add(laMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(torsoWidth * 0.68, 1.12, 0);
  const raMesh = new THREE.Mesh(armGeo, suitMat);
  raMesh.position.y = -0.18;
  rightArm.add(raMesh);

  // Archetype-specific held prop & headwear
  if (archetype === 'intern') {
    // Clipboard in right hand
    const clipBoard = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.34), propMat);
    clipBoard.position.set(0, -0.35, 0.16);
    rightArm.add(clipBoard);
  } else if (archetype === 'manager') {
    // Megaphone / Urgent Task tablet
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 14), propMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.set(0, -0.3, 0.22);
    rightArm.add(cone);
  } else {
    // Red sash + briefcase
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.31), headMat);
    sash.position.set(0, 0.96, 0);
    sash.rotation.z = 0.52;
    bodyGroup.add(sash);
    const briefcase = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.38), headMat);
    briefcase.position.set(0.06, -0.38, 0);
    rightArm.add(briefcase);
  }

  bodyGroup.add(leftArm, rightArm);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 16), headMat);
  head.position.set(0, 1.48, 0);
  head.castShadow = true;
  bodyGroup.add(head);

  if (archetype === 'compliance') {
    // Architectural hard-hat brim
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.06, 16), trimMat);
    brim.position.set(0, 1.63, 0);
    bodyGroup.add(brim);
  } else if (archetype === 'manager') {
    // Sharp red tie
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.04), propMat);
    tie.position.set(0, 0.94, 0.15);
    bodyGroup.add(tie);
  }

  // Telegraph ring (lights up during windup before charge / throw)
  const ringGeo = new THREE.RingGeometry(0.55, 0.78, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const telegraphRing = new THREE.Mesh(ringGeo, ringMat);
  telegraphRing.position.y = 0.03;
  root.add(telegraphRing);

  root.add(createContactShadow(textures.contactShadow, 0.54, 0.4));

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    telegraphRing,
    flashMaterials,
  };
}

export function createArchitecturalColumn(
  height: number,
  width: number,
  textures: ProceduralTextureSet,
): THREE.Group {
  const group = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xe6e2d8,
    bumpMap: textures.wallBump,
    bumpScale: 0.015,
    roughness: 0.85,
    metalness: 0.04,
  });
  const revealMat = new THREE.MeshStandardMaterial({
    color: 0x3b4048,
    roughness: 0.35,
    metalness: 0.65,
  });

  // 1. Plinth base
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width * 1.18, 0.32, width * 1.18), revealMat);
  plinth.position.y = 0.16;
  plinth.castShadow = true;
  plinth.receiveShadow = true;

  // 2. Main shaft
  const shaftH = height - 0.56;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(width, shaftH, width), concreteMat);
  shaft.position.y = 0.32 + shaftH * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;

  // 3. Brass/steel datum reveal collar at 1.1m human datum height
  const datumBand = new THREE.Mesh(new THREE.BoxGeometry(width * 1.05, 0.08, width * 1.05), revealMat);
  datumBand.position.y = 1.1;

  // 4. Capital
  const capital = new THREE.Mesh(new THREE.BoxGeometry(width * 1.24, 0.24, width * 1.24), concreteMat);
  capital.position.y = height - 0.12;
  capital.castShadow = true;

  group.add(plinth, shaft, datumBand, capital);
  return group;
}

export function createArchitecturalDesk(
  w: number,
  h: number,
  d: number,
  textures: ProceduralTextureSet,
): THREE.Group {
  const group = new THREE.Group();
  const oakMat = new THREE.MeshStandardMaterial({
    color: 0x9c734b,
    roughness: 0.55,
    metalness: 0.05,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x2f343c,
    roughness: 0.32,
    metalness: 0.78,
  });
  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.paperStackColor,
    roughness: 0.9,
  });

  // 1. Tabletop slab
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.09, d), oakMat);
  top.position.y = h - 0.045;
  top.castShadow = true;
  top.receiveShadow = true;

  // 2. Steel trestle legs
  const legGeo = new THREE.BoxGeometry(0.1, h - 0.09, d * 0.82);
  const leftTrestle = new THREE.Mesh(legGeo, steelMat);
  leftTrestle.position.set(-w * 0.42, (h - 0.09) * 0.5, 0);
  leftTrestle.castShadow = true;
  const rightTrestle = new THREE.Mesh(legGeo, steelMat);
  rightTrestle.position.set(w * 0.42, (h - 0.09) * 0.5, 0);
  rightTrestle.castShadow = true;

  // 3. Rolled blueprint / drafting sheet on tabletop
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(w * 0.32, 0.015, d * 0.55), paperMat);
  sheet.position.set(-w * 0.15, h + 0.01, 0.04);
  sheet.rotation.y = 0.08;

  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.46, 10), steelMat);
  lampStem.position.set(w * 0.32, h + 0.23, -d * 0.25);

  group.add(top, leftTrestle, rightTrestle, sheet, lampStem);
  return group;
}

export function createExitPortalGroup(height: number): {
  group: THREE.Group;
  portalGlowMat: THREE.MeshStandardMaterial;
  beaconLight: THREE.PointLight;
} {
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x22262d,
    roughness: 0.38,
    metalness: 0.65,
  });
  const portalGlowMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.65,
    roughness: 0.3,
    metalness: 0.2,
  });
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.5,
  });

  // Framed architectural doorway jambs + lintel (never a floating bare door)
  const jambGeo = new THREE.BoxGeometry(0.45, 3.0, 0.65);
  const leftJamb = new THREE.Mesh(jambGeo, frameMat);
  leftJamb.position.set(0, 1.5, -1.45);
  leftJamb.castShadow = true;

  const rightJamb = new THREE.Mesh(jambGeo, frameMat);
  rightJamb.position.set(0, 1.5, 1.45);
  rightJamb.castShadow = true;

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 3.4), frameMat);
  lintel.position.set(0, 3.1, 0);
  lintel.castShadow = true;

  const transom = new THREE.Mesh(new THREE.BoxGeometry(0.4, Math.max(0.4, height - 3.3), 3.4), frameMat);
  transom.position.set(0, 3.3 + Math.max(0.4, height - 3.3) * 0.5, 0);

  const doorField = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.85, 2.45), portalGlowMat);
  doorField.position.set(0.12, 1.43, 0);

  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 1.05), signMat);
  plaque.position.set(-0.28, 3.12, 0);

  const beaconLight = new THREE.PointLight(0xef4444, 2.2, 8, 2);
  beaconLight.position.set(-0.8, 2.4, 0);

  group.add(leftJamb, rightJamb, lintel, transom, doorField, plaque, beaconLight);
  return { group, portalGlowMat, beaconLight };
}

export function createOfficeTowerExterior(textures: ProceduralTextureSet): THREE.Group {
  // Architectural skyscraper + sunlit plaza inspired by Screenshot 1's Start Screen sketch
  const group = new THREE.Group();

  const plazaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.floorColor,
    bumpMap: textures.floorBump,
    bumpScale: 0.02,
    roughness: 0.85,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xe2ded4,
    roughness: 0.78,
    metalness: 0.05,
  });
  const towerGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.facadeColor,
    roughness: 0.22,
    metalness: 0.55,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x2b313a,
    roughness: 0.3,
    metalness: 0.82,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x6b8e5a,
    roughness: 0.92,
  });

  // Expansive ground lawn extending toward fog horizon
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  ground.receiveShadow = true;
  group.add(ground);

  // Travertine plaza terrace (offset >= 0.02 above grass)
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(36, 0.22, 34), plazaMat);
  plaza.position.set(0, 0.07, 2);
  plaza.receiveShadow = true;
  group.add(plaza);

  // Axial procession walkway leading to tower entrance
  const walkway = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.26, 20), concreteMat);
  walkway.position.set(0, 0.09, 14);
  walkway.receiveShadow = true;
  group.add(walkway);

  // Subtle green architectural threshold guide markers along the axial walkway
  const guideMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    emissive: 0x14532d,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });
  for (const gz of [11.5, 8.5, 5.5, 2.8]) {
    const marker = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.24), guideMat);
    marker.position.set(0, 0.23, gz);
    group.add(marker);
  }

  // Multi-story tower podium + curtain-wall shaft + rooftop penthouse (Screenshot 1)
  const podium = new THREE.Mesh(new THREE.BoxGeometry(11.4, 3.2, 10.4), concreteMat);
  podium.position.set(0, 1.6, -4);
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  // Framed glass-and-emerald welcoming front entrance under the canopy
  const leftDoorJamb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.9, 0.55), steelMat);
  leftDoorJamb.position.set(-1.75, 1.45, 1.38);
  const rightDoorJamb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.9, 0.55), steelMat);
  rightDoorJamb.position.set(1.75, 1.45, 1.38);
  const doorGlowMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x16a34a,
    emissiveIntensity: 1.15,
    roughness: 0.25,
    metalness: 0.15,
  });
  const doorPortal = new THREE.Mesh(new THREE.BoxGeometry(3.05, 2.75, 0.24), doorGlowMat);
  doorPortal.position.set(0, 1.38, 1.28);
  const entranceMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.75,
  });
  const thresholdMat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.04, 1.3), entranceMat);
  thresholdMat.position.set(0, 0.24, 2.0);
  group.add(leftDoorJamb, rightDoorJamb, doorPortal, thresholdMat);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.32, 3.4), steelMat);
  canopy.position.set(0, 3.1, 2.2);
  canopy.castShadow = true;
  group.add(canopy);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(10.2, 18.0, 9.2), towerGlassMat);
  tower.position.set(0, 12.2, -4);
  tower.castShadow = true;
  tower.receiveShadow = true;
  group.add(tower);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.55, 9.6), steelMat);
  parapet.position.set(0, 21.4, -4);
  group.add(parapet);

  // Rooftop mechanical volume + skylight prism matching Screenshot 1's rooftop cube
  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 3.8), concreteMat);
  penthouse.position.set(-0.6, 22.7, -4.2);
  penthouse.castShadow = true;
  group.add(penthouse);

  // Stylized architectural trees lining the plaza (3-part composite each)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d5039, roughness: 0.9 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x2f7a47, roughness: 0.78 });
  const treeCoords: Array<[number, number, number]> = [
    [-6.5, 6.5, 1.05],
    [-6.5, 11.5, 0.92],
    [-6.5, 16.5, 1.1],
    [6.5, 6.5, 0.98],
    [6.5, 11.5, 1.08],
    [6.5, 16.5, 0.95],
  ];
  for (const [tx, tz, sc] of treeCoords) {
    const tree = new THREE.Group();
    tree.position.set(tx, 0.18, tz);
    tree.scale.setScalar(sc);
    const planter = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.3, 1.6), concreteMat);
    planter.position.y = 0.15;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.8, 10), trunkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    const crownA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), canopyMat);
    crownA.position.y = 2.35;
    crownA.castShadow = true;
    const crownB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 1), canopyMat);
    crownB.position.set(0.32, 2.85, -0.2);
    tree.add(planter, trunk, crownA, crownB);
    group.add(tree);
  }

  return group;
}
