import { hasClearSpawnPath } from './rules.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FLOOR_TITLES = {
  colonnade: { label: 'Colonnade Atrium', principle: 'Axis & Rhythm' },
  compression: { label: 'Threshold Gallery', principle: 'Compression & Release' },
  pavilion: { label: 'Served & Servant Hall', principle: 'Datum & Spatial Flow' },
};

const ROMAN = ['I', 'II', 'III'];

function rectsOverlap(ax, az, aw, ad, bx, bz, bw, bd, pad = 0) {
  return (
    Math.abs(ax - bx) < (aw + bw) / 2 + pad &&
    Math.abs(az - bz) < (ad + bd) / 2 + pad
  );
}

/**
 * Verifies via grid BFS that playerSpawn can reach exitPos and every target coordinate
 * without being blocked by interior walls, columns, or desks.
 */
export function isFloorNavigable(floor, targets) {
  const step = 1.0;
  const cols = Math.floor(floor.roomWidth / step);
  const rows = Math.floor(floor.roomDepth / step);
  const halfW = floor.roomWidth / 2;
  const halfD = floor.roomDepth / 2;

  const toGrid = (wx, wz) => [
    Math.max(0, Math.min(cols - 1, Math.floor((wx + halfW) / step))),
    Math.max(0, Math.min(rows - 1, Math.floor((wz + halfD) / step))),
  ];

  const isBlocked = (gx, gz) => {
    const wx = -halfW + (gx + 0.5) * step;
    const wz = -halfD + (gz + 0.5) * step;
    if (Math.abs(wx) > halfW - 0.65 || Math.abs(wz) > halfD - 0.65) return true;
    for (const w of floor.walls) {
      if (rectsOverlap(wx, wz, 0.75, 0.75, w.x, w.z, w.w, w.d, 0.1)) {
        return true;
      }
    }
    return false;
  };

  const [sx, sz] = toGrid(floor.playerSpawn.x, floor.playerSpawn.z);
  if (isBlocked(sx, sz)) return false;

  const visited = new Uint8Array(cols * rows);
  const queue = [sz * cols + sx];
  visited[sz * cols + sx] = 1;

  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const cx = idx % cols;
    const cz = Math.floor(idx / cols);
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dz] of dirs) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue;
      const nIdx = nz * cols + nx;
      if (visited[nIdx] || isBlocked(nx, nz)) continue;
      visited[nIdx] = 1;
      queue.push(nIdx);
    }
  }

  for (const t of targets) {
    const [tx, tz] = toGrid(t.x, t.z);
    if (!visited[tz * cols + tx]) {
      let nearOk = false;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const nx = tx + ox;
          const nz = tz + oz;
          if (nx >= 0 && nx < cols && nz >= 0 && nz < rows && visited[nz * cols + nx]) {
            nearOk = true;
          }
        }
      }
      if (!nearOk) return false;
    }
  }
  return true;
}

function generateWing(floorIndex, rng) {
  const typologies = ['colonnade', 'compression', 'pavilion'];
  const typology = typologies[(floorIndex + Math.floor(rng() * typologies.length)) % typologies.length];

  const roomWidth = 24 + floorIndex * 3 + Math.floor(rng() * 2) * 2;
  const roomDepth = 22 + floorIndex * 2 + Math.floor(rng() * 2) * 2;
  const ceilingHeight = 4.4 + floorIndex * 0.4;
  const halfW = roomWidth / 2;
  const halfD = roomDepth / 2;

  const spawnZ = (Math.floor(rng() * 3) - 1) * 2.2;
  const exitZ = (Math.floor(rng() * 3) - 1) * 2.4;
  const playerSpawn = { x: -halfW + 3.2, z: spawnZ };
  const exitPos = { x: halfW - 1.4, z: exitZ };

  const walls = [];

  const colXs = floorIndex === 0 ? [-4.2, 4.2] : [-5.5, 1.5, 7.5];
  const colZOffset = Math.min(halfD - 4.2, 6.2);
  for (const cx of colXs) {
    if (typology === 'compression' && Math.abs(cx - colXs[0]) < 0.5) continue;
    for (const cz of [-colZOffset, colZOffset]) {
      if (!rectsOverlap(cx, cz, 1.0, 1.0, playerSpawn.x, playerSpawn.z, 3.0, 3.0)) {
        walls.push({ x: cx, z: cz, w: 0.92, h: ceilingHeight, d: 0.92, kind: 'column' });
      }
    }
  }

  if (typology === 'compression') {
    const wallX = -3.8 + (rng() - 0.5) * 2.2;
    const gapCenter = (Math.floor(rng() * 3) - 1) * 2.8;
    const gapHalf = 2.1;
    const northLen = halfD + (gapCenter - gapHalf);
    const southLen = halfD - (gapCenter + gapHalf);
    if (northLen >= 2.2) {
      walls.push({
        x: wallX,
        z: -halfD + northLen / 2,
        w: 0.8,
        h: Math.min(ceilingHeight, 3.8),
        d: northLen,
        kind: 'partition',
      });
    }
    if (southLen >= 2.2) {
      walls.push({
        x: wallX,
        z: halfD - southLen / 2,
        w: 0.8,
        h: Math.min(ceilingHeight, 3.8),
        d: southLen,
        kind: 'partition',
      });
    }
  } else if (typology === 'pavilion') {
    const coreX = 1.2 + (rng() - 0.5) * 2.4;
    const coreZ = (Math.floor(rng() * 3) - 1) * 2.2;
    walls.push({
      x: coreX,
      z: coreZ,
      w: 1.2,
      h: ceilingHeight,
      d: 3.4 + rng() * 1.4,
      kind: 'partition',
    });
    if (floorIndex >= 1) {
      walls.push({
        x: -4.2,
        z: coreZ >= 0 ? -4.8 : 4.8,
        w: 0.85,
        h: 3.6,
        d: 3.6,
        kind: 'partition',
      });
    }
  }

  const deskZ = halfD - 2.2;
  const deskXs = [-halfW + 6.5, halfW - 6.5];
  for (const dx of deskXs) {
    for (const side of [-1, 1]) {
      const dz = side * deskZ;
      const conflict = walls.some((w) => rectsOverlap(dx, dz, 3.8, 1.5, w.x, w.z, w.w, w.d, 0.8));
      if (!conflict) {
        walls.push({ x: dx, z: dz, w: 3.6, h: 0.78, d: 1.35, kind: 'desk' });
      }
    }
  }

  const targetBoxes = 8 + floorIndex * 3 + Math.floor(rng() * 3);
  const boxes = [];
  const boxW = 1.05;
  const boxH = 0.84;
  const boxD = 1.05;

  const occupiedSlots = [];
  let boxId = 0;

  const clusterCount = 2 + Math.floor(rng() * 2);
  for (let c = 0; c < clusterCount && boxes.length < targetBoxes; c++) {
    const anchorX = -3.0 + (c / Math.max(1, clusterCount - 1)) * (halfW - 4.0) + (rng() - 0.5) * 2.0;
    const anchorZ = (rng() - 0.5) * (roomDepth - 9.0);
    const cols = 2;
    const rows = 2 + (rng() > 0.5 ? 1 : 0);

    for (let gx = 0; gx < cols && boxes.length < targetBoxes; gx++) {
      for (let gz = 0; gz < rows && boxes.length < targetBoxes; gz++) {
        const bx = anchorX + (gx - 0.5) * 1.45;
        const bz = anchorZ + (gz - 0.5) * 1.45;
        if (Math.abs(bx) > halfW - 2.4 || Math.abs(bz) > halfD - 3.2) continue;
        if (rectsOverlap(bx, bz, 1.2, 1.2, playerSpawn.x, playerSpawn.z, 3.6, 3.6)) continue;
        if (rectsOverlap(bx, bz, 1.2, 1.2, exitPos.x, exitPos.z, 2.8, 2.8)) continue;
        if (walls.some((w) => rectsOverlap(bx, bz, 1.2, 1.2, w.x, w.z, w.w, w.d, 0.55))) continue;
        if (occupiedSlots.some((s) => Math.hypot(s.x - bx, s.z - bz) < 1.25)) continue;

        occupiedSlots.push({ x: bx, z: bz });
        const stack = rng() > 0.58 && boxes.length + 1 < targetBoxes ? 2 : 1;
        for (let lv = 0; lv < stack; lv++) {
          boxes.push({
            id: `p-f${floorIndex}-b${boxId++}`,
            x: bx,
            y: boxH * 0.5 + lv * (boxH + 0.02),
            z: bz,
            w: boxW,
            h: boxH,
            d: boxD,
          });
        }
      }
    }
  }

  let tries = 0;
  while (boxes.length < Math.max(7, targetBoxes) && tries < 80) {
    tries++;
    const bx = -halfW + 5.5 + rng() * (roomWidth - 9.0);
    const bz = (rng() - 0.5) * (roomDepth - 6.5);
    if (rectsOverlap(bx, bz, 1.2, 1.2, playerSpawn.x, playerSpawn.z, 3.6, 3.6)) continue;
    if (rectsOverlap(bx, bz, 1.2, 1.2, exitPos.x, exitPos.z, 2.8, 2.8)) continue;
    if (walls.some((w) => rectsOverlap(bx, bz, 1.2, 1.2, w.x, w.z, w.w, w.d, 0.55))) continue;
    if (occupiedSlots.some((s) => Math.hypot(s.x - bx, s.z - bz) < 1.35)) continue;

    occupiedSlots.push({ x: bx, z: bz });
    boxes.push({
      id: `p-f${floorIndex}-b${boxId++}`,
      x: bx,
      y: boxH * 0.5,
      z: bz,
      w: boxW,
      h: boxH,
      d: boxD,
    });
  }

  const enemyPool =
    floorIndex === 0
      ? ['intern', 'manager']
      : floorIndex === 1
        ? ['intern', 'manager', 'compliance']
        : ['intern', 'intern', 'manager', 'compliance'];

  const enemies = [];
  for (let i = 0; i < enemyPool.length; i++) {
    let ex = halfW - 5.0 - rng() * 5.0;
    let ez = (rng() - 0.5) * (roomDepth - 7.0);
    for (let attempt = 0; attempt < 25; attempt++) {
      const candX = 0.5 + rng() * (halfW - 3.5);
      const candZ = (rng() - 0.5) * (roomDepth - 6.5);
      const farEnough = Math.hypot(candX - playerSpawn.x, candZ - playerSpawn.z) >= 7.5;
      const clearWall = !walls.some((w) =>
        rectsOverlap(candX, candZ, 1.1, 1.1, w.x, w.z, w.w, w.d, 0.5),
      );
      if (farEnough && clearWall) {
        ex = candX;
        ez = candZ;
        break;
      }
    }
    enemies.push({
      id: `p-f${floorIndex}-e${i}`,
      archetype: enemyPool[i],
      x: ex,
      z: ez,
      patrolRadius: 4.0 + rng() * 2.0,
    });
  }

  const meta = FLOOR_TITLES[typology];
  return {
    index: floorIndex,
    name: `Wing ${ROMAN[floorIndex] || floorIndex + 1} · ${meta.label}`,
    principle: meta.principle,
    roomWidth,
    roomDepth,
    ceilingHeight,
    playerSpawn,
    exitPos,
    walls,
    boxes,
    enemies,
    timeBonusTargetSec: 45 + floorIndex * 20,
  };
}

export function generateProceduralRun(seed) {
  const baseSeed = seed ?? ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  const floors = [];

  for (let i = 0; i < 3; i++) {
    let candidate = null;
    for (let attempt = 0; attempt < 12; attempt++) {
      const rng = mulberry32(baseSeed + i * 7919 + attempt * 101);
      const wing = generateWing(i, rng);
      const targets = [
        wing.exitPos,
        ...wing.boxes.map((b) => ({ x: b.x, z: b.z })),
      ];
      if (hasClearSpawnPath(wing) && isFloorNavigable(wing, targets)) {
        candidate = wing;
        break;
      }
    }
    if (!candidate) {
      const safeRng = mulberry32(10101 + i * 313);
      candidate = generateWing(i, safeRng);
    }
    floors.push(candidate);
  }

  return floors;
}
