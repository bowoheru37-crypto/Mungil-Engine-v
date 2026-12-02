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
