import assert from 'node:assert/strict';
import test from 'node:test';
import { generateWorldVariation, promptExcludesRole } from './proceduralWorld';

test('world recipe is deterministic for an explicit seed', () => {
  const a = generateWorldVariation(741, '2D forest adventure', '2D');
  const b = generateWorldVariation(741, '2D forest adventure', '2D');
  assert.deepEqual(a, b);
});

test('different seeds vary world layout, terrain or landmarks', () => {
  const a = generateWorldVariation(741, '2D forest adventure', '2D');
  const b = generateWorldVariation(742, '2D forest adventure', '2D');
  assert.notDeepEqual(a, b);
  assert.equal(a.biome, 'forest');
  assert.equal(b.biome, 'forest');
});

test('explicit map requirements override seeded choices', () => {
  const a = generateWorldVariation(1, 'open world desert game', '2.5D');
  const b = generateWorldVariation(99, 'open world desert game', '2.5D');
  assert.equal(a.biome, 'desert');
  assert.equal(b.biome, 'desert');
  assert.equal(a.mapLayout, 'open-chunks');
  assert.equal(b.mapLayout, 'open-chunks');
  assert.equal(a.renderMode, '2.5D');
});

test('enemy and collectible exclusions are recognized independently', () => {
  assert.equal(promptExcludesRole('A platformer with no enemies', 'enemy'), true);
  assert.equal(promptExcludesRole('Game tanpa musuh dan boss', 'enemy'), true);
  assert.equal(promptExcludesRole('No collectibles or pickups', 'pickup'), true);
  assert.equal(promptExcludesRole('Platformer with enemies and coins', 'enemy'), false);
  assert.equal(promptExcludesRole('Collect coins and relics', 'pickup'), false);
});

import { MeshAndBlueprintGenerators } from './meshAndBlueprintGenerators';

test('blueprint carries seeded world recipe without changing explicit dimensions', () => {
  const first = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(51, '2D forest open world');
  const replay = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(51, '2D forest open world');
  assert.deepEqual(first.worldVariation, replay.worldVariation);
  assert.equal(first.worldVariation.biome, 'forest');
  assert.equal(first.worldVariation.mapLayout, 'open-chunks');
  assert.equal(first.renderMode, '2D');
});

test('explicit enemy and collectible exclusions remove matching prefabs and rules', () => {
  const blueprint = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(
    52,
    '2D puzzle adventure with no enemies and no collectibles'
  );
  assert.equal(blueprint.prefabs.some((item) => item.role === 'enemy'), false);
  assert.equal(blueprint.prefabs.some((item) => item.role === 'pickup'), false);
  assert.equal(blueprint.rules.some((item) => item.condition === 'enemy_defeated'), false);
  assert.equal(blueprint.rules.some((item) => item.condition === 'shard_collect'), false);
});
