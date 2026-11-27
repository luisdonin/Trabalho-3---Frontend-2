import test from 'node:test';
import assert from 'node:assert/strict';
import { generateProceduralRun, isFloorNavigable } from './mapgen.js';
import { hasClearSpawnPath } from './rules.js';

test('procedural map generator produces 3 navigable floors across many seeds', () => {
  for (let seed = 100; seed < 120; seed++) {
    const floors = generateProceduralRun(seed);
    assert.equal(floors.length, 3);
    for (const floor of floors) {
      assert.equal(hasClearSpawnPath(floor), true, `Seed ${seed} floor ${floor.index} spawn blocked`);
      assert.ok(floor.boxes.length >= 7, `Seed ${seed} floor ${floor.index} needs >= 7 boxes`);
      assert.ok(floor.enemies.length >= 2, `Seed ${seed} floor ${floor.index} needs enemies`);
      const targets = [floor.exitPos, ...floor.boxes.map((b) => ({ x: b.x, z: b.z }))];
      assert.equal(
        isFloorNavigable(floor, targets),
        true,
        `Seed ${seed} floor ${floor.index} must have clear path from spawn to boxes and exit`,
      );
    }
  }
});

test('different seeds generate distinct architectural layouts', () => {
  const runA = generateProceduralRun(42);
  const runB = generateProceduralRun(98765);
  const sigA = JSON.stringify(runA.map((f) => [f.roomWidth, f.boxes.map((b) => [b.x, b.z])]));
  const sigB = JSON.stringify(runB.map((f) => [f.roomWidth, f.boxes.map((b) => [b.x, b.z])]));
  assert.notEqual(sigA, sigB);
});
