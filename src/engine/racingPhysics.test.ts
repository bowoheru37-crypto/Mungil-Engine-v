import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRacingVehicleState,
  resetRacingVehicleState,
  RACING_FIXED_DT,
  stepRacingVehicle
} from './racingPhysics';

test('fixed-step throttle accelerates forward deterministically', () => {
  const a = createRacingVehicleState();
  const b = createRacingVehicleState();
  for (let i = 0; i < 60; i++) {
    stepRacingVehicle(a, { throttle: 1, brake: 0, steer: 0, handbrake: false });
    stepRacingVehicle(b, { throttle: 1, brake: 0, steer: 0, handbrake: false });
  }
  assert.ok(a.speedMps > 0);
  assert.ok(a.z > 0);
  assert.deepEqual(a, b);
  assert.equal(RACING_FIXED_DT, 1 / 60);
});

test('braking reduces forward speed and steering changes heading', () => {
  const state = createRacingVehicleState();
  for (let i = 0; i < 60; i++) stepRacingVehicle(state, { throttle: 1, brake: 0, steer: 0, handbrake: false });
  const speedBeforeBrake = state.speedMps;
  stepRacingVehicle(state, { throttle: 0, brake: 1, steer: 0.7, handbrake: false });
  assert.ok(state.speedMps < speedBeforeBrake);
  assert.notEqual(state.headingRad, 0);
});

test('surface grip and drift profile affect vehicle response', () => {
  const asphalt = createRacingVehicleState();
  const snow = createRacingVehicleState();
  const drift = createRacingVehicleState();
  for (let i = 0; i < 60; i++) {
    const input = { throttle: 1, brake: 0, steer: 1, handbrake: false };
    stepRacingVehicle(asphalt, input, 'simulation', 'asphalt');
    stepRacingVehicle(snow, input, 'simulation', 'snow');
    stepRacingVehicle(drift, input, 'drift', 'asphalt');
  }
  assert.notEqual(asphalt.headingRad, snow.headingRad);
  assert.notEqual(asphalt.lateralSpeedMps, drift.lateralSpeedMps);
});

test('invalid inputs are clamped and cannot inject NaN or unbounded coordinates', () => {
  const state = createRacingVehicleState(Number.NaN, Number.POSITIVE_INFINITY, Number.NaN);
  stepRacingVehicle(state, {
    throttle: Number.NaN, brake: Number.POSITIVE_INFINITY,
    steer: Number.NEGATIVE_INFINITY, handbrake: false
  });
  for (const value of Object.values(state)) assert.equal(Number.isFinite(value), true);
  assert.ok(Math.abs(state.x) <= 1_000_000);
  assert.ok(Math.abs(state.z) <= 1_000_000);
});

test('reset mutates existing state and clears all motion', () => {
  const state = createRacingVehicleState();
  stepRacingVehicle(state, { throttle: 1, brake: 0, steer: 0.5, handbrake: false });
  const reference = state;
  resetRacingVehicleState(state, 10, 20, Math.PI / 2);
  assert.equal(state, reference);
  assert.deepEqual(state, { x: 10, z: 20, headingRad: Math.PI / 2, speedMps: 0, lateralSpeedMps: 0 });
});

test('braking while reversing reduces reverse speed toward zero', () => {
  const state = createRacingVehicleState();
  state.speedMps = -5;
  const reverseSpeed = state.speedMps;
  stepRacingVehicle(state, { throttle: 0, brake: 1, steer: 0, handbrake: false });
  assert.ok(state.speedMps > reverseSpeed);
});

test('steering at standstill does not rotate the vehicle', () => {
  const state = createRacingVehicleState();
  stepRacingVehicle(state, { throttle: 0, brake: 0, steer: 1, handbrake: false });
  assert.equal(state.headingRad, 0);
});
