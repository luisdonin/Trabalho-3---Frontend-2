export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type ControllerBrand = 'none' | 'xbox' | 'playstation' | 'generic';

export type EnemyArchetype = 'intern' | 'manager' | 'compliance';

export interface Vec2 {
  x: number;
  z: number;
}

export interface BoxSpec {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

export interface WallSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  kind: 'perimeter' | 'partition' | 'column' | 'desk';
}

export interface EnemySpawnSpec {
  id: string;
  archetype: EnemyArchetype;
  x: number;
  z: number;
  patrolRadius: number;
}

export interface ArchitecturalFloor {
  index: number;
  name: string;
  principle: string;
  roomWidth: number;
  roomDepth: number;
  ceilingHeight: number;
  playerSpawn: Vec2;
  exitPos: Vec2;
  walls: WallSpec[];
  boxes: BoxSpec[];
  enemies: EnemySpawnSpec[];
  timeBonusTargetSec: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  floorIndex: number;
  totalFloors: number;
  floorName: string;
  floorPrinciple: string;
  hp: number;
  maxHp: number;
  boxesCleared: number;
  boxesTotal: number;
  exitUnlocked: boolean;
  score: number;
  bestScore: number;
  combo: number;
  elapsedSec: number;
  dashReadyRatio: number;
  pulseReadyRatio: number;
  controllerBrand: ControllerBrand;
  muted: boolean;
  activeInterruption: string | null;
  outcome: 'victory' | 'defeat' | null;
}

export interface EndRunSnapshot {
  outcome: 'victory' | 'defeat';
  score: number;
  bestScore: number;
  floorsCleared: number;
  totalFloors: number;
  boxesCleared: number;
  boxesTotal: number;
  elapsedSec: number;
  interruptionsTaken: number;
}
