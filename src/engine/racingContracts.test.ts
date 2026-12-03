import test from 'node:test';
import assert from 'node:assert/strict';
import { createRacingContract, isValidRacingContract, validateRacingContract } from './racingContracts';

test('default racing contract is valid and bounded', () => {
  const contract = createRacingContract(1234);
  assert.equal(isValidRacingContract(contract), true);
  assert.equal(contract.route.checkpoints.length, 6);
  assert.equal(contract.route.seed, 1234);
});

test('same seed reproduces the same route and different seeds vary unspecified details', () => {
  const first = createRacingContract(77);
  const replay = createRacingContract(77);
  const varied = createRacingContract(78);
  assert.deepEqual(first, replay);
  assert.notDeepEqual(first.route.checkpoints, varied.route.checkpoints);
});

test('explicit route and handling choices override seeded defaults', () => {
  const contract = createRacingContract(77, {
    handling: 'drift',
    event: 'street',
    route: {
      biome: 'coast',
      lengthM: 2_400,
      checkpoints: [
        { id: 'start', distanceM: 100, lateralOffsetM: 0, surface: 'asphalt' },
        { id: 'finish-gate', distanceM: 2_000, lateralOffsetM: 1, surface: 'wet-asphalt' }
      ]
    }
  });
  assert.equal(contract.handling, 'drift');
  assert.equal(contract.event, 'street');
  assert.equal(contract.route.biome, 'coast');
  assert.deepEqual(contract.route.checkpoints.map((point) => point.id), ['start', 'finish-gate']);
  assert.equal(isValidRacingContract(contract), true);
});

test('invalid checkpoint ordering, duplicate IDs and unbounded values fail closed', () => {
  const contract = createRacingContract(9);
  contract.route.checkpoints[1].id = contract.route.checkpoints[0].id;
  contract.route.checkpoints[2].distanceM = contract.route.checkpoints[0].distanceM;
  contract.aiRivals = 999;
  contract.route.trafficDensity = 4;
  const issues = validateRacingContract(contract);
  assert.ok(issues.some((issue) => issue.code === 'INVALID_CHECKPOINT_ID'));
  assert.ok(issues.some((issue) => issue.code === 'INVALID_CHECKPOINT_ORDER'));
  assert.ok(issues.some((issue) => issue.code === 'INVALID_AI_COUNT'));
  assert.ok(issues.some((issue) => issue.code === 'INVALID_TRAFFIC_DENSITY'));
});

test('malformed input and unsupported schema are rejected', () => {
  assert.equal(isValidRacingContract(null), false);
  const contract = createRacingContract(1);
  contract.schemaVersion = 99 as 1;
  assert.ok(validateRacingContract(contract).some((issue) => issue.code === 'UNSUPPORTED_SCHEMA'));
});

test('non-finite seed falls back to a stable safe seed', () => {
  assert.deepEqual(createRacingContract(Number.NaN), createRacingContract(1));
});
