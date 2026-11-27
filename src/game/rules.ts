import type {
  ArchitecturalFloor,
  BoxSpec,
  EndRunSnapshot,
  EnemySpawnSpec,
  WallSpec,
} from './types';

/**
 * Architectural proportions inspired by "101 Things I Learned in Architecture School":
 * - 1 unit = 1 meter (human scale: avatar ~1.75m, doorway 2.4m wide x 2.6m tall)
 * - Structural grid module: 6m x 6m bays (rhythm, datum, axis)
 * - Served vs. Servant spaces: central sunlit gallery vs. perimeter bays & copy alcoves
 * - Compression and Release: framed 2.4m thresholds opening into double-height rooms
 * - Figure-Ground contrast: vivid archival green paper boxes against limestone floor
 */
export const ARCHITECTURAL_FLOORS: ArchitecturalFloor[] = [
  {
    index: 0,
    name: 'Wing I · Drafting Atrium',
    principle: 'Figure-Ground & Axis',
    roomWidth: 24,
    roomDepth: 24,
    ceilingHeight: 4.4,
    playerSpawn: { x: -8.0, z: 0 },
    exitPos: { x: 10.2, z: 0 },
    walls: [
      // Structural 6m bay columns (rhythm & datum)
      { x: -4.5, z: -6.0, w: 0.9, h: 4.4, d: 0.9, kind: 'column' },
      { x: -4.5, z: 6.0, w: 0.9, h: 4.4, d: 0.9, kind: 'column' },
      { x: 4.5, z: -6.0, w: 0.9, h: 4.4, d: 0.9, kind: 'column' },
      { x: 4.5, z: 6.0, w: 0.9, h: 4.4, d: 0.9, kind: 'column' },
      // Servant-space drafting desks along flanks (leaving central axis >= 6m wide)
      { x: 0, z: -8.8, w: 4.2, h: 0.78, d: 1.4, kind: 'desk' },
      { x: 0, z: 8.8, w: 4.2, h: 0.78, d: 1.4, kind: 'desk' },
    ],
    boxes: buildBoxGrid('f1', [
      // 2x3 + 4-box cluster inspired by user screenshots (central room)
      { x: -2.0, z: -3.2, stack: 1 },
      { x: -2.0, z: -1.1, stack: 2 },
      { x: -2.0, z: 1.1, stack: 1 },
      { x: -2.0, z: 3.2, stack: 2 },
      { x: 1.5, z: -2.4, stack: 1 },
      { x: 1.5, z: 0.0, stack: 2 },
      { x: 1.5, z: 2.4, stack: 1 },
    ]),
    enemies: [
      { id: 'f1-e1', archetype: 'intern', x: 6.2, z: -4.2, patrolRadius: 4.5 },
      { id: 'f1-e2', archetype: 'manager', x: 6.2, z: 4.2, patrolRadius: 3.5 },
    ],
    timeBonusTargetSec: 45,
  },
  {
    index: 1,
    name: 'Wing II · Served & Servant Gallery',
    principle: 'Compression & Release',
    roomWidth: 28,
    roomDepth: 26,
    ceilingHeight: 4.8,
    playerSpawn: { x: -10.5, z: 0 },
    exitPos: { x: 12.2, z: 0 },
    walls: [
      // Compression threshold partition creating a 3.6m central portal
      { x: -4.5, z: -7.5, w: 0.8, h: 3.6, d: 10.6, kind: 'partition' },
      { x: -4.5, z: 7.5, w: 0.8, h: 3.6, d: 10.6, kind: 'partition' },
      // Structural columns in the released atrium
      { x: 3.0, z: -6.5, w: 0.95, h: 4.8, d: 0.95, kind: 'column' },
      { x: 3.0, z: 6.5, w: 0.95, h: 4.8, d: 0.95, kind: 'column' },
      { x: 8.5, z: -6.5, w: 0.95, h: 4.8, d: 0.95, kind: 'column' },
      { x: 8.5, z: 6.5, w: 0.95, h: 4.8, d: 0.95, kind: 'column' },
      // Copy-room & studio tables
      { x: 5.5, z: -9.8, w: 4.5, h: 0.78, d: 1.5, kind: 'desk' },
      { x: 5.5, z: 9.8, w: 4.5, h: 0.78, d: 1.5, kind: 'desk' },
    ],
    boxes: buildBoxGrid('f2', [
      { x: -1.5, z: -4.8, stack: 2 },
      { x: -1.5, z: 0.0, stack: 1 },
      { x: -1.5, z: 4.8, stack: 2 },
      { x: 2.2, z: -2.6, stack: 1 },
      { x: 2.2, z: 2.6, stack: 2 },
      { x: 6.0, z: -3.2, stack: 1 },
      { x: 6.0, z: 0.0, stack: 2 },
      { x: 6.0, z: 3.2, stack: 1 },
    ]),
    enemies: [
      { id: 'f2-e1', archetype: 'intern', x: 5.0, z: -4.8, patrolRadius: 5.0 },
      { id: 'f2-e2', archetype: 'manager', x: 7.5, z: 0.0, patrolRadius: 4.0 },
      { id: 'f2-e3', archetype: 'compliance', x: 9.2, z: 5.0, patrolRadius: 5.5 },
    ],
    timeBonusTargetSec: 65,
  },
  {
    index: 2,
    name: 'Wing III · Curtain-Wall Penthouse',
    principle: 'Datum, Light & Procession',
    roomWidth: 30,
    roomDepth: 28,
    ceilingHeight: 5.2,
    playerSpawn: { x: -11.5, z: 0 },
    exitPos: { x: 13.2, z: 0 },
    walls: [
      // Rhythm of interior colonnade partitions with >= 3.2m clear corridors
      { x: -5.0, z: -6.8, w: 0.85, h: 4.0, d: 7.2, kind: 'partition' },
      { x: -5.0, z: 6.8, w: 0.85, h: 4.0, d: 7.2, kind: 'partition' },
      { x: 2.0, z: 0.0, w: 1.1, h: 5.2, d: 3.2, kind: 'partition' },
      { x: 7.8, z: -6.5, w: 0.95, h: 5.2, d: 0.95, kind: 'column' },
      { x: 7.8, z: 6.5, w: 0.95, h: 5.2, d: 0.95, kind: 'column' },
      // Executive architectural tables
      { x: -8.5, z: -9.5, w: 3.8, h: 0.78, d: 1.4, kind: 'desk' },
      { x: -8.5, z: 9.5, w: 3.8, h: 0.78, d: 1.4, kind: 'desk' },
      { x: 6.5, z: -10.5, w: 4.2, h: 0.78, d: 1.5, kind: 'desk' },
      { x: 6.5, z: 10.5, w: 4.2, h: 0.78, d: 1.5, kind: 'desk' },
    ],
    boxes: buildBoxGrid('f3', [
      { x: -2.2, z: -6.4, stack: 1 },
      { x: -2.2, z: -2.0, stack: 2 },
      { x: -2.2, z: 2.0, stack: 2 },
      { x: -2.2, z: 6.4, stack: 1 },
      { x: 4.6, z: -4.8, stack: 2 },
      { x: 4.6, z: 0.0, stack: 2 },
      { x: 4.6, z: 4.8, stack: 2 },
      { x: 9.2, z: -2.4, stack: 1 },
      { x: 9.2, z: 2.4, stack: 1 },
    ]),
    enemies: [
      { id: 'f3-e1', archetype: 'intern', x: 0.2, z: -6.5, patrolRadius: 5.5 },
      { id: 'f3-e2', archetype: 'intern', x: 0.2, z: 6.5, patrolRadius: 5.5 },
      { id: 'f3-e3', archetype: 'manager', x: 7.2, z: -3.0, patrolRadius: 4.5 },
      { id: 'f3-e4', archetype: 'compliance', x: 9.8, z: 4.2, patrolRadius: 5.5 },
    ],
    timeBonusTargetSec: 85,
  },
];

function buildBoxGrid(
  prefix: string,
  slots: Array<{ x: number; z: number; stack: number }>,
): BoxSpec[] {
  const boxes: BoxSpec[] = [];
  const w = 1.05;
  const h = 0.84;
  const d = 1.05;
  let idx = 0;
  for (const slot of slots) {
    for (let level = 0; level < slot.stack; level++) {
      boxes.push({
        id: `${prefix}-box-${idx++}`,
        x: slot.x,
        y: h * 0.5 + level * (h + 0.02),
        z: slot.z,
        w,
        h,
        d,
      });
    }
  }
  return boxes;
}

export const INTERRUPTION_LINES: Record<string, string[]> = {
  intern: [
    'URGENT: Sign this 40-page addendum!',
    'Quick question—do you have a sec?',
    'Printer on Floor 2 is jammed again!',
  ],
  manager: [
    'Let’s circle back on Q4 synergy!',
    'Syncing on your deliverables right now!',
    'Moving the standup up by 30 minutes!',
  ],
  compliance: [
    'Policy violation: Unfiled green folder!',
    'Safety audit! Badge check required!',
    'Action item assigned: Re-sort archive!',
  ],
};

export function normalizeMoveVector(
  rawX: number,
  rawZ: number,
  deadzone = 0.15,
): { x: number; z: number } {
  const len = Math.hypot(rawX, rawZ);
  if (len <= deadzone) {
    return { x: 0, z: 0 };
  }
  if (len > 1) {
    return { x: rawX / len, z: rawZ / len };
  }
  // Smooth rescale past deadzone so analog sticks accelerate cleanly
  const scaled = (len - deadzone) / (1 - deadzone);
  const factor = scaled / len;
  return { x: rawX * factor, z: rawZ * factor };
}

export function calculateBoxClearPoints(combo: number, viaDashOrPulse: boolean): number {
  const base = viaDashOrPulse ? 140 : 100;
  const multiplier = Math.min(4, 1 + Math.floor(combo / 3) * 0.5);
  return Math.round(base * multiplier);
}

export function isExitUnlocked(boxesCleared: number, boxesTotal: number): boolean {
  return boxesTotal > 0 && boxesCleared >= boxesTotal;
}

export function applyDamage(
  currentHp: number,
  damage: number,
  invulnTimer: number,
): { nextHp: number; applied: boolean; defeated: boolean } {
  if (invulnTimer > 0 || currentHp <= 0) {
    return { nextHp: currentHp, applied: false, defeated: currentHp <= 0 };
  }
  const nextHp = Math.max(0, currentHp - Math.max(0, damage));
  return {
    nextHp,
    applied: true,
    defeated: nextHp <= 0,
  };
}

export function evaluateFloorClear(
  floorIndex: number,
  totalFloors: number,
  boxesCleared: number,
  boxesTotal: number,
  playerPos: { x: number; z: number },
  exitPos: { x: number; z: number },
  exitRadius = 2.0,
): 'locked' | 'open' | 'advance' | 'victory' {
  if (!isExitUnlocked(boxesCleared, boxesTotal)) {
    return 'locked';
  }
  const dist = Math.hypot(playerPos.x - exitPos.x, playerPos.z - exitPos.z);
  if (dist > exitRadius) {
    return 'open';
  }
  if (floorIndex + 1 >= totalFloors) {
    return 'victory';
  }
  return 'advance';
}

export function computeFloorClearBonus(elapsedFloorSec: number, targetSec: number): number {
  const saved = Math.max(0, Math.round(targetSec - elapsedFloorSec));
  return 500 + saved * 20;
}

export function hasClearSpawnPath(floor: ArchitecturalFloor): boolean {
  const { playerSpawn, walls, roomWidth, roomDepth } = floor;
  const halfW = roomWidth / 2;
  const halfD = roomDepth / 2;
  if (Math.abs(playerSpawn.x) >= halfW - 1.0 || Math.abs(playerSpawn.z) >= halfD - 1.0) {
    return false;
  }
  // Ensure no wall/column overlaps player spawn within a 1.5m radius
  for (const w of walls) {
    const dx = Math.max(0, Math.abs(playerSpawn.x - w.x) - w.w / 2);
    const dz = Math.max(0, Math.abs(playerSpawn.z - w.z) - w.d / 2);
    if (Math.hypot(dx, dz) < 1.5) {
      return false;
    }
  }
  return true;
}

export function createEndRunSnapshot(params: EndRunSnapshot): EndRunSnapshot {
  return { ...params };
}

export function getFloorWallsWithPerimeter(floor: ArchitecturalFloor): WallSpec[] {
  const halfW = floor.roomWidth / 2;
  const halfD = floor.roomDepth / 2;
  const h = floor.ceilingHeight;
  const t = 0.8;
  return [
    ...floor.walls,
    { x: 0, z: -halfD - t / 2, w: floor.roomWidth + t * 2, h, d: t, kind: 'perimeter' },
    { x: 0, z: halfD + t / 2, w: floor.roomWidth + t * 2, h, d: t, kind: 'perimeter' },
    { x: -halfW - t / 2, z: 0, w: t, h, d: floor.roomDepth, kind: 'perimeter' },
    { x: halfW + t / 2, z: 0, w: t, h, d: floor.roomDepth, kind: 'perimeter' },
  ];
}

export const TITLE_PLAZA_SPAWN = { x: 0, z: 9.5 };

export function stepTitlePlazaPosition(
  pos: { x: number; z: number },
  moveX: number,
  moveZ: number,
  dt: number,
  speed = 8.4,
): { x: number; z: number; enteredBuilding: boolean } {
  const nx = Math.max(-13.5, Math.min(13.5, pos.x + moveX * speed * dt));
  let nz = Math.max(1.3, Math.min(16.0, pos.z + moveZ * speed * dt));

  // Solid podium wings flank the central doorway (podium spans x: -5.7..5.7, z <= 1.2)
  const inDoorWidth = Math.abs(nx) <= 2.05;
  if (!inDoorWidth && Math.abs(nx) <= 6.2 && nz < 2.0) {
    nz = 2.0;
  }

  const enteredBuilding = inDoorWidth && nz <= 2.65;
  return { x: nx, z: nz, enteredBuilding };
}

