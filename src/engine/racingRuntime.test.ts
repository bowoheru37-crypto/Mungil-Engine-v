import test from 'node:test';
import assert from 'node:assert/strict';
import { createRacingContract } from './racingContracts';
import {
  createRacingRuntime,
  getRacingProgress01,
  resetRacingRuntime,
  RACING_MAX_STEPS_PER_FRAME,
  tickRacingRuntime
} from './racingRuntime';
import { RACING_FIXED_DT } from './racingPhysics';
import { GameSimulation } from './gameSimulation';

const throttle = { throttle: 1, brake: 0, steer: 0, handbrake: false };
const coast = { throttle: 0, brake: 0, steer: 0, handbrake: false };

test('runtime advances in exact fixed steps and transitions from ready to racing', () => {
  const runtime = createRacingRuntime(createRacingContract(10));
  assert.equal(runtime.status, 'ready');
  assert.ok(runtime.track.vertices.length > 0);
  assert.equal(runtime.vehicle.x, runtime.track.centerline[0].x);
  assert.equal(runtime.vehicle.z, runtime.track.centerline[0].z);
  const steps = tickRacingRuntime(runtime, RACING_FIXED_DT, throttle);
  assert.equal(steps, 1);
  assert.equal(runtime.status, 'racing');
  assert.equal(runtime.elapsedSec, RACING_FIXED_DT);
  assert.ok(runtime.vehicle.speedMps > 0);
});

test('large frame deltas are capped to five steps and excess time is measured', () => {
  const runtime = createRacingRuntime(createRacingContract(11));
  const steps = tickRacingRuntime(runtime, 1, throttle);
  assert.equal(steps, RACING_MAX_STEPS_PER_FRAME);
  assert.ok(runtime.droppedTimeSec >= 1 - RACING_FIXED_DT * RACING_MAX_STEPS_PER_FRAME - 1e-9);
  assert.ok(runtime.elapsedSec <= RACING_FIXED_DT * RACING_MAX_STEPS_PER_FRAME + 1e-9);
  assert.ok(runtime.accumulatorSec < RACING_FIXED_DT);
});

test('route checkpoints, lap progression and finish state are deterministic', () => {
  const contract = createRacingContract(12, {
    laps: 1,
    route: {
      lengthM: 200,
      checkpoints: [
        { id: 'cp-a', distanceM: 50, lateralOffsetM: 0, surface: 'asphalt' },
        { id: 'cp-b', distanceM: 100, lateralOffsetM: 0, surface: 'asphalt' },
        { id: 'cp-c', distanceM: 150, lateralOffsetM: 0, surface: 'asphalt' }
      ]
    }
  });
  const runtime = createRacingRuntime(contract);
  for (let i = 0; i < 600 && runtime.status !== 'finished'; i++) {
    tickRacingRuntime(runtime, RACING_FIXED_DT, throttle);
  }
  assert.equal(runtime.status, 'finished');
  assert.equal(runtime.currentLap, 1);
  assert.equal(runtime.checkpointIndex, 3);
  assert.equal(getRacingProgress01(runtime), 1);
  const frozenElapsed = runtime.elapsedSec;
  assert.equal(tickRacingRuntime(runtime, RACING_FIXED_DT, throttle), 0);
  assert.equal(runtime.elapsedSec, frozenElapsed);
});

test('reverse motion does not increase race distance', () => {
  const runtime = createRacingRuntime(createRacingContract(13));
  runtime.vehicle.speedMps = -8;
  tickRacingRuntime(runtime, RACING_FIXED_DT, coast);
  assert.equal(runtime.totalDistanceM, 0);
});

test('reset reuses runtime and vehicle state without allocating replacement state', () => {
  const runtime = createRacingRuntime(createRacingContract(14));
  const vehicle = runtime.vehicle;
  tickRacingRuntime(runtime, RACING_FIXED_DT, throttle);
  resetRacingRuntime(runtime);
  assert.equal(runtime.vehicle, vehicle);
  assert.equal(runtime.vehicle.x, runtime.track.centerline[0].x);
  assert.equal(runtime.vehicle.z, runtime.track.centerline[0].z);
  assert.equal(runtime.status, 'ready');
  assert.equal(runtime.currentLap, 1);
  assert.equal(runtime.elapsedSec, 0);
  assert.equal(runtime.totalDistanceM, 0);
  assert.equal(getRacingProgress01(runtime), 0);
});

test('invalid contracts fail closed before runtime creation', () => {
  const invalid = createRacingContract(15);
  invalid.route.lengthM = Number.NaN;
  assert.throws(() => createRacingRuntime(invalid), /invalid racing contract/i);
});

test('existing GameSimulation facade exposes racing runtime without replacing legacy APIs', () => {
  const runtime = GameSimulation.createRacingRuntime(createRacingContract(16));
  assert.equal(runtime.status, 'ready');
  const steps = GameSimulation.stepRacingRuntime(runtime, RACING_FIXED_DT, throttle);
  assert.equal(steps, 1);
  assert.equal(runtime.status, 'racing');
  GameSimulation.resetRacingRuntime(runtime);
  assert.equal(runtime.status, 'ready');
});
