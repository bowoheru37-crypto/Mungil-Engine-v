import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshAndBlueprintGenerators } from './meshAndBlueprintGenerators';
import { isValidRacingContract } from './racingContracts';

test('racing prompt creates a valid racing contract and preserves explicit requirements', () => {
  const blueprint = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(
    4242,
    'Create a 3D motorcycle racing game, simulation handling, mountain route 4 km, 5 laps, 4 AI rivals, cockpit camera, gamepad controls, multiplayer online.'
  );
  assert.equal(blueprint.genreId, 'racing');
  assert.ok(blueprint.racingContract);
  assert.equal(isValidRacingContract(blueprint.racingContract), true);
  assert.equal(blueprint.racingContract.vehicleClass, 'motorcycle');
  assert.equal(blueprint.racingContract.handling, 'simulation');
  assert.equal(blueprint.racingContract.route.biome, 'mountain');
  assert.equal(blueprint.racingContract.route.lengthM, 4_000);
  assert.equal(blueprint.racingContract.laps, 5);
  assert.equal(blueprint.racingContract.aiRivals, 4);
  assert.equal(blueprint.racingContract.camera, 'cockpit');
  assert.equal(blueprint.racingContract.controls, 'gamepad');
  assert.equal(blueprint.racingContract.onlineRequested, true);
});

test('non-racing blueprint does not receive racing-only runtime metadata', () => {
  const blueprint = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(99, 'A 2D pixel platformer in a forest.');
  assert.notEqual(blueprint.genreId, 'racing');
  assert.equal(blueprint.racingContract, undefined);
});

test('same seed and prompt produce deterministic racing contract; changed seed varies route recipe', () => {
  const prompt = 'A kart racing game on a coastal road.';
  const first = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(100, prompt);
  const replay = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(100, prompt);
  const varied = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(101, prompt);
  assert.deepEqual(first.racingContract, replay.racingContract);
  assert.notDeepEqual(first.racingContract?.route.checkpoints, varied.racingContract?.route.checkpoints);
});

test('Indonesian racing prompt resolves vehicle, event, biome and controls', () => {
  const blueprint = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(
    2026,
    'Buat game balap motor simulasi di pegunungan 3 km, 4 putaran, 2 lawan AI, kamera kokpit, kontrol layar sentuh.'
  );
  assert.equal(blueprint.genreId, 'racing');
  assert.equal(blueprint.enginePattern, 'love2d');
  assert.equal(blueprint.hybridMode, 'mode7_voxel');
  assert.ok(blueprint.racingContract);
  assert.equal(blueprint.racingContract.vehicleClass, 'motorcycle');
  assert.equal(blueprint.racingContract.handling, 'simulation');
  assert.equal(blueprint.racingContract.route.biome, 'mountain');
  assert.equal(blueprint.racingContract.route.checkpoints[0].surface, 'gravel');
  assert.equal(blueprint.racingContract.route.lengthM, 3_000);
  assert.equal(blueprint.racingContract.laps, 4);
  assert.equal(blueprint.racingContract.aiRivals, 2);
  assert.equal(blueprint.racingContract.camera, 'cockpit');
  assert.equal(blueprint.racingContract.controls, 'touch');
});

test('motorway wording does not misclassify the vehicle as a motorcycle', () => {
  const blueprint = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(7, 'A racing game on a long motorway.');
  assert.equal(blueprint.genreId, 'racing');
  assert.equal(blueprint.racingContract?.vehicleClass, 'car');
  assert.equal(blueprint.racingContract?.route.biome, 'highway');
});
