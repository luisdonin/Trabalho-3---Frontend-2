import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARCHITECTURAL_FLOORS,
  TITLE_PLAZA_SPAWN,
  applyDamage,
  calculateBoxClearPoints,
  computeFloorClearBonus,
  evaluateFloorClear,
  hasClearSpawnPath,
  isExitUnlocked,
  normalizeMoveVector,
  stepTitlePlazaPosition,
} from './rules.js';

test('all architectural floors have valid open player spawns and green boxes', () => {
  assert.equal(ARCHITECTURAL_FLOORS.length, 3);
  for (const floor of ARCHITECTURAL_FLOORS) {
    assert.equal(hasClearSpawnPath(floor), true, `Floor ${floor.name} spawn blocked`);
    assert.ok(floor.boxes.length >= 6, `Floor ${floor.name} should have paper boxes`);
    assert.ok(floor.enemies.length >= 2, `Floor ${floor.name} should have interrupting enemies`);
  }
});

test('normalizeMoveVector applies deadzone and clamps diagonals to unit length', () => {
  assert.deepEqual(normalizeMoveVector(0.05, -0.1, 0.15), { x: 0, z: 0 });
  const diag = normalizeMoveVector(1, 1, 0.15);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.z) - 1) < 1e-6);
});

test('box clearing score scales with dash/pulse and combo streaks', () => {
  const normal = calculateBoxClearPoints(0, false);
  const dashed = calculateBoxClearPoints(6, true);
  assert.equal(normal, 100);
  assert.equal(dashed, 280);
});

test('exit unlocks only when every green paper box is eliminated', () => {
  assert.equal(isExitUnlocked(5, 8), false);
  assert.equal(isExitUnlocked(8, 8), true);

  const floor = ARCHITECTURAL_FLOORS[0];
  assert.equal(
    evaluateFloorClear(0, 3, 4, 8, floor.exitPos, floor.exitPos),
    'locked',
  );
  assert.equal(
    evaluateFloorClear(0, 3, 8, 8, floor.playerSpawn, floor.exitPos),
    'open',
  );
  assert.equal(
    evaluateFloorClear(0, 3, 8, 8, floor.exitPos, floor.exitPos),
    'advance',
  );
  assert.equal(
    evaluateFloorClear(2, 3, 8, 8, floor.exitPos, floor.exitPos),
    'victory',
  );
});

test('damage respects invulnerability frames and triggers defeat at 0 HP', () => {
  const blocked = applyDamage(4, 1, 0.5);
  assert.equal(blocked.applied, false);
  assert.equal(blocked.nextHp, 4);

  const hit = applyDamage(2, 1, 0);
  assert.equal(hit.applied, true);
  assert.equal(hit.nextHp, 1);
  assert.equal(hit.defeated, false);

  const lethal = applyDamage(1, 2, 0);
  assert.equal(lethal.applied, true);
  assert.equal(lethal.nextHp, 0);
  assert.equal(lethal.defeated, true);
});

test('floor clear bonus rewards faster clears', () => {
  assert.ok(computeFloorClearBonus(25, 45) > computeFloorClearBonus(50, 45));
});

test('title plaza walk-in triggers start at building entrance and blocks side podium', () => {
  let pos = { ...TITLE_PLAZA_SPAWN };
  for (let i = 0; i < 60; i++) {
    const step = stepTitlePlazaPosition(pos, 0, -1, 0.05);
    pos = { x: step.x, z: step.z };
    if (step.enteredBuilding) {
      assert.ok(Math.abs(pos.x) <= 2.05);
      assert.ok(pos.z <= 2.65);
      return;
    }
  }
  assert.fail('Walking straight north from plaza spawn should enter the building');
});

test('walking into solid side podium does not trigger entry', () => {
  const sideStep = stepTitlePlazaPosition({ x: 4.5, z: 2.1 }, 0, -1, 0.05);
  assert.equal(sideStep.enteredBuilding, false);
  assert.equal(sideStep.z, 2.0);
});
