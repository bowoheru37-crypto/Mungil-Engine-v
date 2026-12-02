import test from 'node:test';
import assert from 'node:assert/strict';
import { DeviceProfiler } from './deviceProfiler';

test('classifies unknown and low-memory devices conservatively as Eco', () => {
  assert.equal(DeviceProfiler.classifyHardwareTier(4, 8), 'eco');
  assert.equal(DeviceProfiler.classifyHardwareTier(8, 4), 'eco');
  assert.equal(DeviceProfiler.classifyHardwareTier(Number.NaN, 8), 'eco');
});

test('classifies mid and high hardware tiers from coarse hints', () => {
  assert.equal(DeviceProfiler.classifyHardwareTier(6, 8), 'mid');
  assert.equal(DeviceProfiler.classifyHardwareTier(8, 8), 'hd');
});

test('Eco profile keeps a 30 FPS and low-effects budget', () => {
  const profile = DeviceProfiler.createDeviceProfile('eco', true);
  assert.equal(profile.targetFps, 30);
  assert.equal(profile.dprCap, 1.25);
  assert.equal(profile.particleMax, 45);
  assert.equal(profile.shadowBlur, 0);
});

test('dynamic resolution uses a smoothed frame-time signal', () => {
  const profile = DeviceProfiler.createDeviceProfile('eco', true);
  const result = DeviceProfiler.updateDynamicResolution(profile, 200, 0.8, 16);
  assert.ok(result.emaMs > 16 && result.emaMs < 200);
  assert.equal(result.nextScale, 0.75);
});

test('dynamic resolution clamps invalid inputs and scale bounds', () => {
  const profile = DeviceProfiler.createDeviceProfile('eco', true);
  const low = DeviceProfiler.updateDynamicResolution(profile, Number.NaN, Number.NaN, Number.NaN);
  assert.ok(Number.isFinite(low.emaMs));
  assert.ok(low.nextScale >= 0.6 && low.nextScale <= 1);
  const high = DeviceProfiler.updateDynamicResolution(profile, 1, 0.99, 1);
  assert.equal(high.nextScale, 1);
});
