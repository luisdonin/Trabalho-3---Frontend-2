import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as CANNON from 'cannon-es';
import { AudioEngine } from './audio';
import { InputManager } from './input';
import {
  createArchitecturalColumn,
  createArchitecturalDesk,
  createEnemyRig,
  createExitPortalGroup,
  createOfficeTowerExterior,
  createPaperBoxRig,
  createPlayerRig,
  type CharacterLimbRig,
} from './models';
import {
  ARCHITECTURAL_FLOORS,
  INTERRUPTION_LINES,
  TITLE_PLAZA_SPAWN,
  applyDamage,
  calculateBoxClearPoints,
  computeFloorClearBonus,
  evaluateFloorClear,
  getFloorWallsWithPerimeter,
  isExitUnlocked,
  stepTitlePlazaPosition,
} from './rules';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  ArchitecturalFloor,
  ControllerBrand,
  EndRunSnapshot,
  EnemyArchetype,
  GamePhase,
  HudSnapshot,
} from './types';

interface ActiveBox {
  id: string;
  body: CANNON.Body;
  mesh: THREE.Group;
  cleared: boolean;
  pendingClear: boolean;
  pushAccum: number;
  hitFlashTimer: number;
}

interface ActiveEnemy {
  id: string;
  archetype: EnemyArchetype;
  rig: CharacterLimbRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  state: 'patrol' | 'windup' | 'attack' | 'recover';
  stateTimer: number;
  cooldown: number;
  attackDir: THREE.Vector3;
  walkDist: number;
  hasToken: boolean;
}

interface ThrownTask {
  mesh: THREE.Group;
  ring: THREE.Mesh;
  start: THREE.Vector3;
  target: THREE.Vector3;
  elapsed: number;
  duration: number;
  active: boolean;
}

interface PaperParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
}

const MAX_PAPER_PARTICLES = 180;
const BEST_SCORE_STORAGE_KEY = 'office-run-best-score';

// Scratch objects outside tick loop (Zero GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _rayDir = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class OfficeRunEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onEndRun: (snapshot: EndRunSnapshot) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private audio = new AudioEngine();
  public input = new InputManager();

  private exteriorGroup: THREE.Group;
  private interiorGroup = new THREE.Group();
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private envRT: THREE.WebGLRenderTarget;

  // Physics world
  private world: CANNON.World;
  private groundPhysMat: CANNON.Material;
  private playerPhysMat: CANNON.Material;
  private boxPhysMat: CANNON.Material;
  private wallPhysMat: CANNON.Material;
  private playerBody: CANNON.Body;
  private floorStaticBodies: CANNON.Body[] = [];

  // Player state
  private playerRig: CharacterLimbRig;
  private titlePlayerRig: CharacterLimbRig;
  private titlePlayerPos = { ...TITLE_PLAZA_SPAWN };
  private titlePlayerYaw = Math.PI;
  private titleWalkDist = 0;
  private titleDashTimer = 0;
  private playerYaw = Math.PI / 2;
  private playerWalkDist = 0;
  private squashY = 1;
  private squashXZ = 1;
  private dashTimer = 0;
  private dashCooldown = 0;
  private pulseCooldown = 0;
  private invulnTimer = 0;
  private hitFlashTimer = 0;
  private dashDir = new THREE.Vector3(1, 0, 0);

  // Camera & Juice
  private cameraYaw = 0;
  private camPos = new THREE.Vector3(0, 12, 16);
  private camLook = new THREE.Vector3(0, 1, 0);
  private trauma = 0;
  private hitstopTimer = 0;
  private raycaster = new THREE.Raycaster();
  private wallMeshesForCam: THREE.Object3D[] = [];

  // Pooled Paper Particles
  private paperInstanced: THREE.InstancedMesh;
  private particles: PaperParticle[] = [];
  private particleCursor = 0;

  // Level & Run State
  private phase: GamePhase = 'title';
  private floorIndex = 0;
  private boxes: ActiveBox[] = [];
  private enemies: ActiveEnemy[] = [];
  private thrownTasks: ThrownTask[] = [];
  private exitPortal: ReturnType<typeof createExitPortalGroup> | null = null;
  private exitUnlockedState = false;
  private hp = 4;
  private maxHp = 4;
  private score = 0;
  private bestScore = 0;
  private combo = 0;
  private comboTimer = 0;
  private totalBoxesClearedRun = 0;
  private totalBoxesAcrossFloors = ARCHITECTURAL_FLOORS.reduce((a, f) => a + f.boxes.length, 0);
  private elapsedRunSec = 0;
  private elapsedFloorSec = 0;
  private interruptionsTaken = 0;
  private activeInterruption: string | null = null;
  private interruptionBannerTimer = 0;
  private outcome: 'victory' | 'defeat' | null = null;
  private pulseRingMesh: THREE.Mesh;
  private pulseRingTimer = 0;

  // Loop & lifecycle
  private frameId = 0;
  private lastTimeMs = 0;
  private physicsAccumulator = 0;
  private hudThrottleTimer = 0;
  private titleOrbitTime = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HudSnapshot) => void,
    onEndRun: (snapshot: EndRunSnapshot) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onEndRun = onEndRun;
    this.bestScore = this.loadBestScore();

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcfd8e3);
    this.scene.fog = new THREE.FogExp2(0xcfd8e3, 0.012);

    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 220);
    this.camera.position.set(16, 12, 22);
    this.camera.lookAt(0, 6, -2);

    // Mandatory studio environment reflection
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Warm/cool architectural daylight rig
    this.hemiLight = new THREE.HemisphereLight(0xd9e8f7, 0x7c7468, 0.62);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
    this.sunLight.position.set(14, 24, 16);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 70;
    const d = 22;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Procedural PBR textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Title screen exterior skyscraper & plaza + playable Title Hero on walkway
    this.exteriorGroup = createOfficeTowerExterior(this.textures);
    this.titlePlayerRig = createPlayerRig(this.textures);
    this.titlePlayerRig.root.position.set(this.titlePlayerPos.x, 0.22, this.titlePlayerPos.z);
    this.titlePlayerRig.root.rotation.y = this.titlePlayerYaw;
    this.exteriorGroup.add(this.titlePlayerRig.root);
    this.scene.add(this.exteriorGroup);

    // Interior room group (hidden on title, shown in gameplay)
    this.interiorGroup.visible = false;
    this.scene.add(this.interiorGroup);

    // Pooled paper sheet particles (InstancedMesh)
    const paperGeo = new THREE.BoxGeometry(0.24, 0.012, 0.31);
    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xf9f7f1,
      roughness: 0.9,
      metalness: 0.0,
    });
    this.paperInstanced = new THREE.InstancedMesh(paperGeo, paperMat, MAX_PAPER_PARTICLES);
    this.paperInstanced.frustumCulled = false;
    this.paperInstanced.castShadow = false;
    for (let i = 0; i < MAX_PAPER_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 1,
      });
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.paperInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.paperInstanced.instanceMatrix.needsUpdate = true;
    this.interiorGroup.add(this.paperInstanced);

    // Pulse shockwave ring
    const pulseGeo = new THREE.RingGeometry(0.7, 1.05, 36);
    pulseGeo.rotateX(-Math.PI / 2);
    const pulseMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.pulseRingMesh = new THREE.Mesh(pulseGeo, pulseMat);
    this.pulseRingMesh.position.y = 0.06;
    this.interiorGroup.add(this.pulseRingMesh);

    // Physics world initialization
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -24, 0),
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = false;

    this.groundPhysMat = new CANNON.Material('ground');
    this.playerPhysMat = new CANNON.Material('player');
    this.boxPhysMat = new CANNON.Material('box');
    this.wallPhysMat = new CANNON.Material('wall');

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.playerPhysMat, this.groundPhysMat, {
        friction: 0.01,
        restitution: 0.0,
      }),
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.playerPhysMat, this.wallPhysMat, {
        friction: 0.0,
        restitution: 0.05,
      }),
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.boxPhysMat, this.groundPhysMat, {
        friction: 0.45,
        restitution: 0.2,
      }),
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.boxPhysMat, this.boxPhysMat, {
        friction: 0.35,
        restitution: 0.25,
      }),
    );

    // Permanent floor physics plane
    const groundBody = new CANNON.Body({
      mass: 0,
      material: this.groundPhysMat,
      shape: new CANNON.Plane(),
    });
    groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(groundBody);

    // Player body & rig
    this.playerBody = new CANNON.Body({
      mass: 6,
      material: this.playerPhysMat,
      shape: new CANNON.Sphere(0.46),
      fixedRotation: true,
      linearDamping: 0.35,
    });
    this.world.addBody(this.playerBody);
    this.playerRig = createPlayerRig(this.textures);
    this.interiorGroup.add(this.playerRig.root);

    // Box collision listener for crisp audio & deferred clearing (never removeBody mid-step)
    this.playerBody.addEventListener('collide', (ev: { body: CANNON.Body }) => {
      if (this.phase !== 'playing') return;
      const box = this.boxes.find((b) => b.body === ev.body && !b.cleared && !b.pendingClear);
      if (box) {
        const relVel = Math.hypot(
          this.playerBody.velocity.x - box.body.velocity.x,
          this.playerBody.velocity.z - box.body.velocity.z,
        );
        if (this.dashTimer > 0 || relVel > 4.6) {
          box.pendingClear = true;
        } else if (relVel > 1.2) {
          this.audio.playBoxThud(Math.min(1, relVel / 5));
        }
      }
    });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.emitHud();
    this.camera.position.set(12.5, 13.0, 31.5);
    this.camera.lookAt(-2.2, 9.2, 0.5);
    this.renderer.render(this.scene, this.camera);
    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  private loadBestScore(): number {
    try {
      const raw = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
    } catch {
      return 0;
    }
  }

  private saveBestScore(value: number): void {
    try {
      localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(value));
    } catch {
      // Ignore storage failures
    }
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camera);
  }

  public startNewGame(): void {
    this.audio.unlock();
    this.input.clearAllHeld();
    this.score = 0;
    this.hp = this.maxHp;
    this.combo = 0;
    this.comboTimer = 0;
    this.totalBoxesClearedRun = 0;
    this.elapsedRunSec = 0;
    this.interruptionsTaken = 0;
    this.activeInterruption = null;
    this.interruptionBannerTimer = 0;
    this.outcome = null;
    this.cameraYaw = 0;
    this.loadFloor(0);
    this.setPhase('playing');
  }

  public restartCurrentRun(): void {
    this.startNewGame();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.input.clearAllHeld();
      this.setPhase('playing');
    }
  }

  public returnToTitle(): void {
    this.input.clearAllHeld();
    this.clearFloorObjects();
    this.titlePlayerPos = { ...TITLE_PLAZA_SPAWN };
    this.titlePlayerYaw = Math.PI;
    this.titleWalkDist = 0;
    this.titleDashTimer = 0;
    this.titlePlayerRig.root.position.set(this.titlePlayerPos.x, 0.22, this.titlePlayerPos.z);
    this.titlePlayerRig.root.rotation.y = this.titlePlayerYaw;
    this.exteriorGroup.visible = true;
    this.interiorGroup.visible = false;
    this.scene.background = new THREE.Color(0xcfd8e3);
    (this.scene.fog as THREE.FogExp2).color.setHex(0xcfd8e3);
    (this.scene.fog as THREE.FogExp2).density = 0.012;
    this.camera.position.set(12.5, 13.0, 31.5);
    this.camera.lookAt(-2.2, 9.2, 0.5);
    this.setPhase('title');
  }

  public toggleMute(): void {
    this.audio.setMuted(!this.audio.muted);
    this.emitHud();
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state = next;
    if (next !== 'playing') {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  private clearFloorObjects(): void {
    for (const body of this.floorStaticBodies) {
      this.world.removeBody(body);
    }
    this.floorStaticBodies = [];

    for (const box of this.boxes) {
      this.world.removeBody(box.body);
      this.interiorGroup.remove(box.mesh);
    }
    this.boxes = [];

    for (const enemy of this.enemies) {
      this.interiorGroup.remove(enemy.rig.root);
    }
    this.enemies = [];

    for (const t of this.thrownTasks) {
      this.interiorGroup.remove(t.mesh);
      this.interiorGroup.remove(t.ring);
    }
    this.thrownTasks = [];

    // Remove architectural floor static meshes (keep playerRig, paperInstanced, pulseRingMesh)
    const keep = new Set<THREE.Object3D>([
      this.playerRig.root,
      this.paperInstanced,
      this.pulseRingMesh,
    ]);
    for (let i = this.interiorGroup.children.length - 1; i >= 0; i--) {
      const child = this.interiorGroup.children[i];
      if (!keep.has(child)) {
        this.interiorGroup.remove(child);
      }
    }
    this.wallMeshesForCam = [];
    this.exitPortal = null;
  }

  private loadFloor(index: number): void {
    this.clearFloorObjects();
    this.floorIndex = index;
    const floor: ArchitecturalFloor = ARCHITECTURAL_FLOORS[index];
    this.elapsedFloorSec = 0;
    this.exitUnlockedState = false;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.pulseCooldown = 0;
    this.invulnTimer = 0.6; // brief safe spawn grace

    this.exteriorGroup.visible = false;
    this.interiorGroup.visible = true;
    this.scene.background = new THREE.Color(0xdcd8cf);
    (this.scene.fog as THREE.FogExp2).color.setHex(0xdcd8cf);
    (this.scene.fog as THREE.FogExp2).density = 0.015;

    // 1. Floor slab & architectural perimeter trim
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.floorColor,
      bumpMap: this.textures.floorBump,
      bumpScale: 0.015,
      roughness: 0.82,
      metalness: 0.02,
    });
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(floor.roomWidth, floor.roomDepth),
      floorMat,
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    this.interiorGroup.add(floorMesh);

    // Subtle central axis inlaid carpet/runner (offset 0.02 on Y to avoid Z-fighting)
    const runnerMat = new THREE.MeshStandardMaterial({
      color: 0xa49c8d,
      roughness: 0.9,
      metalness: 0.0,
    });
    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(floor.roomWidth - 1.2, 0.025, 3.4),
      runnerMat,
    );
    runner.position.y = 0.013;
    runner.receiveShadow = true;
    this.interiorGroup.add(runner);

    // Subtle inlaid directional threshold strips guiding player East toward Exit
    const chevronMat = new THREE.MeshStandardMaterial({
      color: 0x374151,
      roughness: 0.75,
    });
    for (let cx = -floor.roomWidth / 2 + 4; cx <= floor.roomWidth / 2 - 4; cx += 4.5) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.018, 0.14), chevronMat);
      strip.position.set(cx, 0.028, 0);
      this.interiorGroup.add(strip);
    }

    // Perimeter cantilevered ceiling soffit brackets (keeps central skylight sightline 100% open)
    const beamMat = new THREE.MeshStandardMaterial({
      color: 0x373c44,
      roughness: 0.45,
      metalness: 0.4,
    });
    for (let bx = -floor.roomWidth / 2 + 3; bx < floor.roomWidth / 2; bx += 6) {
      const northBracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.35, 2.2), beamMat);
      northBracket.position.set(bx, floor.ceilingHeight - 0.18, -floor.roomDepth / 2 + 1.1);
      const southBracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.35, 2.2), beamMat);
      southBracket.position.set(bx, floor.ceilingHeight - 0.18, floor.roomDepth / 2 - 1.1);
      this.interiorGroup.add(northBracket, southBracket);
    }

    // 2. Walls, Columns & Desks (Visual + Cannon.js static bodies)
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.wallColor,
      bumpMap: this.textures.wallBump,
      bumpScale: 0.012,
      roughness: 0.84,
      metalness: 0.04,
    });

    const allWalls = getFloorWallsWithPerimeter(floor);
    for (const w of allWalls) {
      const body = new CANNON.Body({
        mass: 0,
        material: this.wallPhysMat,
        shape: new CANNON.Box(new CANNON.Vec3(w.w / 2, w.h / 2, w.d / 2)),
      });
      body.position.set(w.x, w.h / 2, w.z);
      this.world.addBody(body);
      this.floorStaticBodies.push(body);

      if (w.kind === 'column') {
        const col = createArchitecturalColumn(w.h, w.w, this.textures);
        col.position.set(w.x, 0, w.z);
        this.interiorGroup.add(col);
        this.wallMeshesForCam.push(col);
      } else if (w.kind === 'desk') {
        const desk = createArchitecturalDesk(w.w, w.h, w.d, this.textures);
        desk.position.set(w.x, 0, w.z);
        this.interiorGroup.add(desk);
      } else {
        const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(w.w, w.h, w.d), wallMat);
        wallMesh.position.set(w.x, w.h / 2, w.z);
        wallMesh.castShadow = true;
        wallMesh.receiveShadow = true;
        this.interiorGroup.add(wallMesh);
        // Only interior partitions pull camera in, perimeter walls on far edge stay readable
        if (w.kind === 'partition') {
          this.wallMeshesForCam.push(wallMesh);
        }
      }
    }

    // 3. Framed Exit Stairwell Portal on East wall (+X)
    const portal = createExitPortalGroup(floor.ceilingHeight);
    portal.group.position.set(floor.roomWidth / 2 - 0.15, 0, floor.exitPos.z);
    this.interiorGroup.add(portal.group);
    this.exitPortal = portal;

    // 4. Green Paper Boxes (Cannon.js dynamic rigid bodies)
    for (const b of floor.boxes) {
      const body = new CANNON.Body({
        mass: 3.5,
        material: this.boxPhysMat,
        shape: new CANNON.Box(new CANNON.Vec3(b.w / 2, b.h / 2, b.d / 2)),
        linearDamping: 0.45,
        angularDamping: 0.55,
      });
      body.position.set(b.x, b.y, b.z);
      this.world.addBody(body);

      const mesh = createPaperBoxRig(b.w, b.h, b.d, this.textures);
      mesh.position.set(b.x, b.y, b.z);
      this.interiorGroup.add(mesh);

      this.boxes.push({
        id: b.id,
        body,
        mesh,
        cleared: false,
        pendingClear: false,
        pushAccum: 0,
        hitFlashTimer: 0,
      });
    }

    // 5. Enemies (3 distinct archetypes)
    for (const esp of floor.enemies) {
      const rig = createEnemyRig(esp.archetype, this.textures);
      rig.root.position.set(esp.x, 0, esp.z);
      this.interiorGroup.add(rig.root);
      this.enemies.push({
        id: esp.id,
        archetype: esp.archetype,
        rig,
        pos: new THREE.Vector3(esp.x, 0, esp.z),
        vel: new THREE.Vector3(),
        yaw: -Math.PI / 2,
        state: 'patrol',
        stateTimer: 1.2 + Math.random() * 0.9,
        cooldown: 1.0,
        attackDir: new THREE.Vector3(-1, 0, 0),
        walkDist: 0,
        hasToken: false,
      });
    }

    // 6. Position Player at open spawn facing +X toward the green paper boxes
    this.playerBody.position.set(floor.playerSpawn.x, 0.52, floor.playerSpawn.z);
    this.playerBody.velocity.set(0, 0, 0);
    this.playerYaw = Math.PI / 2;
    this.playerRig.root.position.set(floor.playerSpawn.x, 0, floor.playerSpawn.z);
    this.playerRig.root.rotation.y = this.playerYaw;

    //Snap camera behind-above player cleanly
    this.camLook.set(floor.playerSpawn.x + 2, 1.0, floor.playerSpawn.z);
    this.camPos.set(floor.playerSpawn.x - 6, 10.5, floor.playerSpawn.z + 11.5);
  }

  private clearPaperBox(box: ActiveBox, viaAction: boolean): void {
    if (box.cleared) return;
    box.cleared = true;
    this.world.removeBody(box.body);
    this.interiorGroup.remove(box.mesh);

    this.combo += 1;
    this.comboTimer = 3.2;
    this.totalBoxesClearedRun += 1;
    const pts = calculateBoxClearPoints(this.combo, viaAction);
    this.score += pts;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.saveBestScore(this.bestScore);
    }

    // Burst into 18 fluttering white paper sheets!
    this.spawnPaperBurst(box.body.position.x, box.body.position.y + 0.25, box.body.position.z, 18);
    this.audio.playPaperBurst(this.combo);

    if (viaAction) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
      this.trauma = Math.min(1, this.trauma + 0.28);
    }

    const clearedCount = this.boxes.filter((b) => b.cleared).length;
    if (!this.exitUnlockedState && isExitUnlocked(clearedCount, this.boxes.length)) {
      this.exitUnlockedState = true;
      this.audio.playExitUnlock();
      if (this.exitPortal) {
        this.exitPortal.portalGlowMat.color.setHex(0x22c55e);
        this.exitPortal.portalGlowMat.emissive.setHex(0x16a34a);
        this.exitPortal.portalGlowMat.emissiveIntensity = 1.4;
        this.exitPortal.beaconLight.color.setHex(0x4ade80);
        this.exitPortal.beaconLight.intensity = 3.2;
      }
    }
    this.emitHud();
  }

  private spawnPaperBurst(x: number, y: number, z: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PAPER_PARTICLES;

      const angle = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 5.2;
      p.active = true;
      p.pos.set(
        x + (Math.random() - 0.5) * 0.5,
        y + Math.random() * 0.35,
        z + (Math.random() - 0.5) * 0.5,
      );
      p.vel.set(Math.cos(angle) * spd, 4.5 + Math.random() * 5.0, Math.sin(angle) * spd);
      p.rot.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      p.rotVel.set(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
      );
      p.life = 0;
      p.maxLife = 0.75 + Math.random() * 0.55;
      p.scale = 0.8 + Math.random() * 0.55;
    }
  }

  private triggerPlayerInterruption(archetype: EnemyArchetype, pushFrom: THREE.Vector3): void {
    const res = applyDamage(this.hp, 1, this.invulnTimer);
    if (!res.applied) return;

    this.hp = res.nextHp;
    this.invulnTimer = 1.25;
    this.hitFlashTimer = 0.16;
    this.hitstopTimer = 0.06;
    this.trauma = Math.min(1, this.trauma + 0.55);
    this.combo = 0;
    this.interruptionsTaken += 1;

    const lines = INTERRUPTION_LINES[archetype] || INTERRUPTION_LINES.intern;
    this.activeInterruption = lines[Math.floor(Math.random() * lines.length)];
    this.interruptionBannerTimer = 2.4;

    // Knockback away from enemy
    _v1.set(
      this.playerBody.position.x - pushFrom.x,
      0,
      this.playerBody.position.z - pushFrom.z,
    );
    if (_v1.lengthSq() < 0.001) _v1.set(-1, 0, 0);
    _v1.normalize();
    this.playerBody.velocity.x = _v1.x * 10.5;
    this.playerBody.velocity.z = _v1.z * 10.5;

    this.audio.playInterruptionHit();

    if (res.defeated) {
      this.finishRun('defeat');
    } else {
      this.emitHud();
    }
  }

  private finishRun(outcome: 'victory' | 'defeat'): void {
    this.outcome = outcome;
    if (outcome === 'victory') {
      this.score += computeFloorClearBonus(
        this.elapsedFloorSec,
        ARCHITECTURAL_FLOORS[this.floorIndex].timeBonusTargetSec,
      );
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        this.saveBestScore(this.bestScore);
      }
      this.audio.playExitUnlock();
    } else {
      this.audio.playDefeatSting();
    }

    const snap: EndRunSnapshot = {
      outcome,
      score: this.score,
      bestScore: this.bestScore,
      floorsCleared: outcome === 'victory' ? ARCHITECTURAL_FLOORS.length : this.floorIndex,
      totalFloors: ARCHITECTURAL_FLOORS.length,
      boxesCleared: this.totalBoxesClearedRun,
      boxesTotal: this.totalBoxesAcrossFloors,
      elapsedSec: this.elapsedRunSec,
      interruptionsTaken: this.interruptionsTaken,
    };
    this.setPhase('gameover');
    this.onEndRun(snap);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTimeMs) / 1000);
    this.lastTimeMs = now;
    const dt = Math.min(rawDt, 0.05);

    const inputFrame = this.input.sampleFrame();

    if (inputFrame.muteJustPressed) {
      this.toggleMute();
    }
    if (inputFrame.pauseJustPressed && (this.phase === 'playing' || this.phase === 'paused')) {
      this.togglePause();
    }
    if (inputFrame.restartJustPressed && (this.phase === 'playing' || this.phase === 'paused')) {
      this.restartCurrentRun();
    }
    if (this.phase === 'title') {
      this.updateTitlePlaza(dt, inputFrame);
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt, inputFrame);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateTitlePlaza(
    dt: number,
    input: ReturnType<InputManager['sampleFrame']>,
  ): void {
    this.titleOrbitTime += dt;
    if (input.dashJustPressed && this.titleDashTimer <= 0) {
      this.titleDashTimer = 0.22;
      this.audio.unlock();
      this.audio.playDash();
    }
    this.titleDashTimer = Math.max(0, this.titleDashTimer - dt);

    const hasMove = Math.hypot(input.moveX, input.moveZ) > 0.05;
    const mx =
      !hasMove && this.titleDashTimer > 0 ? Math.sin(this.titlePlayerYaw) : input.moveX;
    const mz =
      !hasMove && this.titleDashTimer > 0 ? Math.cos(this.titlePlayerYaw) : input.moveZ;

    const speed = this.titleDashTimer > 0 ? 15.0 : 8.2;
    const step = stepTitlePlazaPosition(
      this.titlePlayerPos,
      mx,
      mz,
      dt,
      speed,
    );
    const dx = step.x - this.titlePlayerPos.x;
    const dz = step.z - this.titlePlayerPos.z;
    this.titlePlayerPos.x = step.x;
    this.titlePlayerPos.z = step.z;

    const moved = Math.hypot(dx, dz);
    if (moved > 0.002) {
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - this.titlePlayerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.titlePlayerYaw += diff * (1 - Math.exp(-14 * dt));
      this.titleWalkDist += moved;
    }

    this.titlePlayerRig.root.position.set(this.titlePlayerPos.x, 0.22, this.titlePlayerPos.z);
    this.titlePlayerRig.root.rotation.y = this.titlePlayerYaw;
    const swing = moved > 0.005 ? Math.sin(this.titleWalkDist * 2.8) * 0.65 : 0;
    this.titlePlayerRig.leftLeg.rotation.x = swing;
    this.titlePlayerRig.rightLeg.rotation.x = -swing;
    this.titlePlayerRig.leftArm.rotation.x = -swing * 0.8;
    this.titlePlayerRig.rightArm.rotation.x = swing * 0.8;

    const swayX = Math.sin(this.titleOrbitTime * 0.35) * 1.4;
    const targetCamX = this.titlePlayerPos.x * 0.45 + 12.5 + swayX;
    const targetCamY = 13.0;
    const targetCamZ = this.titlePlayerPos.z + 22.0;
    const k = 1 - Math.exp(-4.5 * dt);
    this.camera.position.lerp(_v1.set(targetCamX, targetCamY, targetCamZ), k);
    this.camera.lookAt(
      this.titlePlayerPos.x * 0.35 - 2.2,
      9.2,
      Math.min(2.5, this.titlePlayerPos.z * 0.2),
    );

    if (step.enteredBuilding) {
      this.audio.unlock();
      this.audio.playExitUnlock();
      this.startNewGame();
    }
  }

  private updatePlaying(dt: number, input: ReturnType<InputManager['sampleFrame']>): void {
    // Hitstop freezes simulation physics briefly while visuals/camera shake tick
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.trauma = Math.max(0, this.trauma - dt * 2.2);
      this.updateParticles(dt);
      this.updateCamera(dt, input.cameraYawDelta);
      return;
    }

    this.elapsedRunSec += dt;
    this.elapsedFloorSec += dt;
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.8);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.interruptionBannerTimer > 0) {
      this.interruptionBannerTimer -= dt;
      if (this.interruptionBannerTimer <= 0) {
        this.activeInterruption = null;
      }
    }

    // Rotate input vector by camera yaw so screen-relative movement feels natural
    const cosY = Math.cos(this.cameraYaw);
    const sinY = Math.sin(this.cameraYaw);
    const worldMoveX = input.moveX * cosY + input.moveZ * sinY;
    const worldMoveZ = -input.moveX * sinY + input.moveZ * cosY;

    // Dash action (Space / Shift / Gamepad A / Cross / Touch Dash)
    if (input.dashJustPressed && this.dashCooldown <= 0) {
      this.dashTimer = 0.22;
      this.dashCooldown = 0.65;
      if (Math.hypot(worldMoveX, worldMoveZ) > 0.1) {
        this.dashDir.set(worldMoveX, 0, worldMoveZ).normalize();
      } else {
        this.dashDir.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
      }
      this.squashY = 1.24;
      this.squashXZ = 0.84;
      this.audio.playDash();
    }

    // Paper Pulse AoE Clear (E / F / Gamepad X/Square / Touch Pulse)
    if (input.pulseJustPressed && this.pulseCooldown <= 0) {
      this.pulseCooldown = 2.6;
      this.pulseRingTimer = 0.34;
      this.audio.playPulse();
      this.trauma = Math.min(1, this.trauma + 0.3);
      const px = this.playerBody.position.x;
      const pz = this.playerBody.position.z;
      for (const box of this.boxes) {
        if (box.cleared) continue;
        const dist = Math.hypot(box.body.position.x - px, box.body.position.z - pz);
        if (dist <= 3.8) {
          this.clearPaperBox(box, true);
        }
      }
      // Push back nearby interrupting coworkers
      for (const enemy of this.enemies) {
        const dx = enemy.pos.x - px;
        const dz = enemy.pos.z - pz;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.01 && dist <= 4.2) {
          enemy.pos.x += (dx / dist) * 2.2;
          enemy.pos.z += (dz / dist) * 2.2;
          enemy.state = 'recover';
          enemy.stateTimer = 0.9;
          enemy.hasToken = false;
        }
      }
    }

    // Player Physics Velocity
    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      const dashSpeed = 16.5;
      this.playerBody.velocity.x = this.dashDir.x * dashSpeed;
      this.playerBody.velocity.z = this.dashDir.z * dashSpeed;
    } else {
      const moveSpeed = 8.4;
      const targetVx = worldMoveX * moveSpeed;
      const targetVz = worldMoveZ * moveSpeed;
      const accel = 1 - Math.exp(-16 * dt);
      this.playerBody.velocity.x += (targetVx - this.playerBody.velocity.x) * accel;
      this.playerBody.velocity.z += (targetVz - this.playerBody.velocity.z) * accel;
    }

    // Step Cannon.js Physics at fixed 60Hz substeps
    this.physicsAccumulator += dt;
    const fixedStep = 1 / 60;
    let substeps = 0;
    while (this.physicsAccumulator >= fixedStep && substeps < 4) {
      this.world.step(fixedStep);
      this.physicsAccumulator -= fixedStep;
      substeps++;
    }

    // Flush any box clears queued by collide events safely outside World.step()
    for (const box of this.boxes) {
      if (box.pendingClear && !box.cleared) {
        this.clearPaperBox(box, true);
      }
    }

    // Sync player visual rig with Cannon body
    const px = this.playerBody.position.x;
    const py = this.playerBody.position.y;
    const pz = this.playerBody.position.z;
    this.playerRig.root.position.set(px, Math.max(0, py - 0.5), pz);

    const speedHoriz = Math.hypot(this.playerBody.velocity.x, this.playerBody.velocity.z);
    if (speedHoriz > 0.4) {
      const desiredYaw = Math.atan2(this.playerBody.velocity.x, this.playerBody.velocity.z);
      let diff = desiredYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-14 * dt));
      this.playerWalkDist += speedHoriz * dt;
    }
    this.playerRig.root.rotation.y = this.playerYaw;

    // Gait-synced limb swing & squash-stretch damping
    const swing = speedHoriz > 0.4 ? Math.sin(this.playerWalkDist * 2.8) * 0.65 : 0;
    this.playerRig.leftLeg.rotation.x = swing;
    this.playerRig.rightLeg.rotation.x = -swing;
    this.playerRig.leftArm.rotation.x = -swing * 0.8;
    this.playerRig.rightArm.rotation.x = swing * 0.8;

    const damp = 1 - Math.exp(-12 * dt);
    this.squashY += (1 - this.squashY) * damp;
    this.squashXZ += (1 - this.squashXZ) * damp;
    this.playerRig.bodyGroup.scale.set(this.squashXZ, this.squashY, this.squashXZ);

    // Hit flash on player materials
    const flashEmissive = this.hitFlashTimer > 0 ? 0xef4444 : 0x000000;
    for (const mat of this.playerRig.flashMaterials) {
      mat.emissive.setHex(flashEmissive);
      mat.emissiveIntensity = this.hitFlashTimer > 0 ? 0.85 : 0;
    }

    // Sync green paper boxes + check proximity shove/dash clear
    for (const box of this.boxes) {
      if (box.cleared) continue;
      box.mesh.position.set(box.body.position.x, box.body.position.y, box.body.position.z);
      box.mesh.quaternion.set(
        box.body.quaternion.x,
        box.body.quaternion.y,
        box.body.quaternion.z,
        box.body.quaternion.w,
      );
      const dist = Math.hypot(box.body.position.x - px, box.body.position.z - pz);
      if (dist < 1.38) {
        if (this.dashTimer > 0) {
          this.clearPaperBox(box, true);
        } else {
          box.pushAccum += dt;
          if (box.pushAccum >= 0.16) {
            this.clearPaperBox(box, false);
          }
        }
      } else {
        box.pushAccum = Math.max(0, box.pushAccum - dt * 2);
      }
    }

    // Update Pulse ring effect
    if (this.pulseRingTimer > 0) {
      this.pulseRingTimer = Math.max(0, this.pulseRingTimer - dt);
      const progress = 1 - this.pulseRingTimer / 0.34;
      this.pulseRingMesh.position.set(px, 0.06, pz);
      this.pulseRingMesh.scale.setScalar(0.5 + progress * 3.6);
      (this.pulseRingMesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.85;
    } else {
      (this.pulseRingMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // Update Enemies (3 distinct AI policies + attack token pool)
    this.updateEnemies(dt, px, pz);
    this.updateThrownTasks(dt, px, pz);
    this.updateParticles(dt);

    // Update sunlight target to track player tightly
    this.sunLight.position.set(px + 12, 22, pz + 14);
    this.sunLight.target.position.set(px, 0, pz);

    // Check Exit Portal Unlock & Floor Clear
    const floor = ARCHITECTURAL_FLOORS[this.floorIndex];
    const clearedCount = this.boxes.filter((b) => b.cleared).length;
    const status = evaluateFloorClear(
      this.floorIndex,
      ARCHITECTURAL_FLOORS.length,
      clearedCount,
      this.boxes.length,
      { x: px, z: pz },
      floor.exitPos,
    );

    if (status === 'advance') {
      this.score += computeFloorClearBonus(this.elapsedFloorSec, floor.timeBonusTargetSec);
      this.hp = Math.min(this.maxHp, this.hp + 1); // Breath of relief between wings
      this.audio.playExitUnlock();
      this.loadFloor(this.floorIndex + 1);
      this.emitHud();
      return;
    } else if (status === 'victory') {
      this.finishRun('victory');
      return;
    }

    this.updateCamera(dt, input.cameraYawDelta);

    // Throttle React HUD updates to ~10Hz
    this.hudThrottleTimer += dt;
    if (this.hudThrottleTimer >= 0.1) {
      this.hudThrottleTimer = 0;
      this.emitHud(input.controllerBrand);
    }
  }

  private updateEnemies(dt: number, px: number, pz: number): void {
    const floor = ARCHITECTURAL_FLOORS[this.floorIndex];
    const halfW = floor.roomWidth / 2 - 0.9;
    const halfD = floor.roomDepth / 2 - 0.9;
    let activeTokens = this.enemies.filter((e) => e.hasToken).length;
    const maxTokens = 2;

    for (const enemy of this.enemies) {
      const dx = px - enemy.pos.x;
      const dz = pz - enemy.pos.z;
      const distToPlayer = Math.hypot(dx, dz);
      const dirX = distToPlayer > 0.01 ? dx / distToPlayer : 1;
      const dirZ = distToPlayer > 0.01 ? dz / distToPlayer : 0;

      enemy.cooldown = Math.max(0, enemy.cooldown - dt);

      if (enemy.state === 'patrol') {
        if (enemy.archetype === 'intern') {
          // Chaser: weaves smoothly toward player
          const speed = 3.9 + this.floorIndex * 0.45;
          enemy.vel.set(dirX * speed, 0, dirZ * speed);
          if (distToPlayer < 2.6 && enemy.cooldown <= 0 && activeTokens < maxTokens) {
            enemy.state = 'windup';
            enemy.stateTimer = 0.36;
            enemy.attackDir.set(dirX, 0, dirZ);
            enemy.hasToken = true;
            activeTokens++;
            this.audio.playTelegraph();
          }
        } else if (enemy.archetype === 'manager') {
          // Line-of-sight axis aligner + charger
          const alignAxisZ = Math.abs(dx) > Math.abs(dz);
          const speed = 2.8 + this.floorIndex * 0.3;
          if (alignAxisZ) {
            enemy.vel.set(Math.sign(dx) * speed * 0.35, 0, Math.sign(dz) * speed);
          } else {
            enemy.vel.set(Math.sign(dx) * speed, 0, Math.sign(dz) * speed * 0.35);
          }
          const aligned = Math.abs(dx) < 1.2 || Math.abs(dz) < 1.2;
          if (aligned && distToPlayer < 8.5 && enemy.cooldown <= 0 && activeTokens < maxTokens) {
            enemy.state = 'windup';
            enemy.stateTimer = 0.5;
            enemy.attackDir.set(dirX, 0, dirZ);
            enemy.hasToken = true;
            activeTokens++;
            this.audio.playTelegraph();
          }
        } else {
          // Compliance officer: kites at 6m orbit radius & throws Urgent Task folders
          const desiredDist = 6.2;
          const radial = distToPlayer < desiredDist - 1.0 ? -1 : distToPlayer > desiredDist + 1.0 ? 1 : 0;
          const speed = 3.1;
          enemy.vel.set(
            (dirX * radial - dirZ * 0.85) * speed,
            0,
            (dirZ * radial + dirX * 0.85) * speed,
          );
          if (distToPlayer < 10.5 && enemy.cooldown <= 0 && activeTokens < maxTokens) {
            enemy.state = 'windup';
            enemy.stateTimer = 0.48;
            enemy.attackDir.set(dirX, 0, dirZ);
            enemy.hasToken = true;
            activeTokens++;
            this.audio.playTelegraph();
          }
        }
      } else if (enemy.state === 'windup') {
        enemy.vel.multiplyScalar(0.8);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state = 'attack';
          if (enemy.archetype === 'compliance') {
            this.spawnThrownTask(enemy.pos, px, pz);
            enemy.stateTimer = 0.2;
          } else if (enemy.archetype === 'manager') {
            enemy.stateTimer = 0.42;
          } else {
            enemy.stateTimer = 0.28;
          }
        }
      } else if (enemy.state === 'attack') {
        enemy.stateTimer -= dt;
        if (enemy.archetype === 'manager') {
          const chargeSpeed = 11.2;
          enemy.vel.set(enemy.attackDir.x * chargeSpeed, 0, enemy.attackDir.z * chargeSpeed);
        } else if (enemy.archetype === 'intern') {
          const lungeSpeed = 8.8;
          enemy.vel.set(enemy.attackDir.x * lungeSpeed, 0, enemy.attackDir.z * lungeSpeed);
        } else {
          enemy.vel.set(0, 0, 0);
        }
        if (enemy.stateTimer <= 0) {
          enemy.state = 'recover';
          enemy.stateTimer = 0.75;
          enemy.cooldown = enemy.archetype === 'compliance' ? 2.4 : 1.7;
          if (enemy.hasToken) {
            enemy.hasToken = false;
            activeTokens = Math.max(0, activeTokens - 1);
          }
        }
      } else {
        // recover
        enemy.vel.multiplyScalar(0.82);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state = 'patrol';
        }
      }

      // Move enemy & keep inside architectural room bounds + avoid column overlap
      enemy.pos.x = THREE.MathUtils.clamp(enemy.pos.x + enemy.vel.x * dt, -halfW, halfW);
      enemy.pos.z = THREE.MathUtils.clamp(enemy.pos.z + enemy.vel.z * dt, -halfD, halfD);

      for (const w of floor.walls) {
        const minX = w.x - w.w / 2 - 0.5;
        const maxX = w.x + w.w / 2 + 0.5;
        const minZ = w.z - w.d / 2 - 0.5;
        const maxZ = w.z + w.d / 2 + 0.5;
        if (
          enemy.pos.x > minX &&
          enemy.pos.x < maxX &&
          enemy.pos.z > minZ &&
          enemy.pos.z < maxZ
        ) {
          const overlapL = enemy.pos.x - minX;
          const overlapR = maxX - enemy.pos.x;
          const overlapT = enemy.pos.z - minZ;
          const overlapB = maxZ - enemy.pos.z;
          const minOverlap = Math.min(overlapL, overlapR, overlapT, overlapB);
          if (minOverlap === overlapL) enemy.pos.x = minX;
          else if (minOverlap === overlapR) enemy.pos.x = maxX;
          else if (minOverlap === overlapT) enemy.pos.z = minZ;
          else enemy.pos.z = maxZ;
        }
      }

      const spd = Math.hypot(enemy.vel.x, enemy.vel.z);
      if (spd > 0.2) {
        enemy.yaw = Math.atan2(enemy.vel.x, enemy.vel.z);
        enemy.walkDist += spd * dt;
      }

      enemy.rig.root.position.copy(enemy.pos);
      enemy.rig.root.rotation.y = enemy.yaw;
      const swing = spd > 0.25 ? Math.sin(enemy.walkDist * 2.8) * 0.6 : 0;
      enemy.rig.leftLeg.rotation.x = swing;
      enemy.rig.rightLeg.rotation.x = -swing;
      enemy.rig.leftArm.rotation.x = enemy.state === 'windup' ? -1.4 : -swing * 0.7;
      enemy.rig.rightArm.rotation.x = enemy.state === 'windup' ? -1.4 : swing * 0.7;

      // Telegraph ring visibility
      if (enemy.rig.telegraphRing) {
        const ringMat = enemy.rig.telegraphRing.material as THREE.MeshBasicMaterial;
        if (enemy.state === 'windup') {
          ringMat.opacity = 0.85;
          enemy.rig.telegraphRing.scale.setScalar(1.0 + Math.sin(performance.now() * 0.02) * 0.15);
        } else if (enemy.state === 'attack') {
          ringMat.opacity = 0.5;
          enemy.rig.telegraphRing.scale.setScalar(1.25);
        } else {
          ringMat.opacity = 0;
        }
      }

      // Check collision with player (contact causes Task Interruption unless player is dashing)
      const hitDist = Math.hypot(enemy.pos.x - px, enemy.pos.z - pz);
      if (hitDist < 0.98 && this.dashTimer <= 0) {
        this.triggerPlayerInterruption(enemy.archetype, enemy.pos);
      }
    }
  }

  private spawnThrownTask(origin: THREE.Vector3, tx: number, tz: number): void {
    const folderGroup = new THREE.Group();
    const folderMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const folderMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.32), folderMat);
    const labelMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.09, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 }),
    );
    folderGroup.add(folderMesh, labelMesh);
    folderGroup.position.set(origin.x, 1.2, origin.z);
    this.interiorGroup.add(folderGroup);

    const ringGeo = new THREE.RingGeometry(0.75, 1.05, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(tx, 0.04, tz);
    this.interiorGroup.add(ring);

    this.thrownTasks.push({
      mesh: folderGroup,
      ring,
      start: new THREE.Vector3(origin.x, 1.2, origin.z),
      target: new THREE.Vector3(tx, 0.15, tz),
      elapsed: 0,
      duration: 0.72,
      active: true,
    });
  }

  private updateThrownTasks(dt: number, px: number, pz: number): void {
    for (let i = this.thrownTasks.length - 1; i >= 0; i--) {
      const task = this.thrownTasks[i];
      if (!task.active) continue;
      task.elapsed += dt;
      const t = Math.min(1, task.elapsed / task.duration);
      const x = THREE.MathUtils.lerp(task.start.x, task.target.x, t);
      const z = THREE.MathUtils.lerp(task.start.z, task.target.z, t);
      const arcY = THREE.MathUtils.lerp(task.start.y, task.target.y, t) + Math.sin(t * Math.PI) * 2.4;
      task.mesh.position.set(x, arcY, z);
      task.mesh.rotation.y += dt * 8;
      task.mesh.rotation.x += dt * 5;

      const ringScale = 0.65 + t * 0.45;
      task.ring.scale.setScalar(ringScale);

      if (t >= 1) {
        const dist = Math.hypot(task.target.x - px, task.target.z - pz);
        if (dist <= 1.25 && this.dashTimer <= 0) {
          this.triggerPlayerInterruption('compliance', task.target);
        }
        this.spawnPaperBurst(task.target.x, 0.25, task.target.z, 6);
        this.interiorGroup.remove(task.mesh);
        this.interiorGroup.remove(task.ring);
        this.thrownTasks.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < MAX_PAPER_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.paperInstanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      // Fluttering paper aerodynamics
      p.vel.y -= 11.5 * dt;
      p.vel.x *= 1 - 1.6 * dt;
      p.vel.z *= 1 - 1.6 * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < 0.03) {
        p.pos.y = 0.03;
        p.vel.y = 0;
        p.vel.x *= 0.6;
        p.vel.z *= 0.6;
      }
      p.rot.x += p.rotVel.x * dt;
      p.rot.y += p.rotVel.y * dt;
      p.rot.z += p.rotVel.z * dt;

      const fade = 1 - Math.pow(p.life / p.maxLife, 2);
      _dummy.position.copy(p.pos);
      _dummy.rotation.copy(p.rot);
      _dummy.scale.setScalar(p.scale * fade);
      _dummy.updateMatrix();
      this.paperInstanced.setMatrixAt(i, _dummy.matrix);
    }
    if (dirty) {
      this.paperInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  private updateCamera(dt: number, yawDelta: number): void {
    this.cameraYaw += yawDelta * 1.45 * dt;

    const px = this.playerBody.position.x;
    const pz = this.playerBody.position.z;
    const lookTarget = _v1.set(px + 0.6, 1.0, pz);

    const dist = 14.5;
    const height = 10.8;
    const desiredX = px + Math.sin(this.cameraYaw) * dist;
    const desiredZ = pz + Math.cos(this.cameraYaw) * dist;
    const desiredPos = _v2.set(desiredX, height, desiredZ);

    // Wall pull-in raycast check so camera never clips behind tall partitions
    if (this.wallMeshesForCam.length > 0) {
      _rayDir.copy(desiredPos).sub(lookTarget);
      const maxLen = _rayDir.length();
      if (maxLen > 0.01) {
        _rayDir.divideScalar(maxLen);
        this.raycaster.set(lookTarget, _rayDir);
        this.raycaster.far = maxLen;
        const hits = this.raycaster.intersectObjects(this.wallMeshesForCam, true);
        if (hits.length > 0 && hits[0].distance < maxLen - 0.5) {
          desiredPos.copy(lookTarget).addScaledVector(_rayDir, Math.max(4.5, hits[0].distance - 0.5));
        }
      }
    }

    const k = 1 - Math.exp(-8.5 * dt);
    this.camPos.lerp(desiredPos, k);
    this.camLook.lerp(lookTarget, k);

    this.camera.position.copy(this.camPos);
    if (this.trauma > 0) {
      const shake = this.trauma * this.trauma * 0.42;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }
    this.camera.lookAt(this.camLook);
  }

  private emitHud(controllerBrand: ControllerBrand = 'none'): void {
    const floor = ARCHITECTURAL_FLOORS[this.floorIndex] || ARCHITECTURAL_FLOORS[0];
    const boxesCleared = this.boxes.filter((b) => b.cleared).length;
    const boxesTotal = this.boxes.length || floor.boxes.length;
    this.onHudUpdate({
      phase: this.phase,
      floorIndex: this.floorIndex,
      totalFloors: ARCHITECTURAL_FLOORS.length,
      floorName: floor.name,
      floorPrinciple: floor.principle,
      hp: this.hp,
      maxHp: this.maxHp,
      boxesCleared,
      boxesTotal,
      exitUnlocked: this.exitUnlockedState,
      score: this.score,
      bestScore: this.bestScore,
      combo: this.combo,
      elapsedSec: this.elapsedRunSec,
      dashReadyRatio: 1 - Math.min(1, this.dashCooldown / 0.65),
      pulseReadyRatio: 1 - Math.min(1, this.pulseCooldown / 2.6),
      controllerBrand,
      muted: this.audio.muted,
      activeInterruption: this.activeInterruption,
      outcome: this.outcome,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.input.dispose();
    this.audio.dispose();
    this.textures.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
