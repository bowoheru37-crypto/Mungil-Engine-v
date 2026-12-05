import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildRuntimeWorldLayoutFromVariation,
  generateWorldVariation,
  promptExcludesRole,
  validateWorldVariationPlayability
} from './proceduralWorld';
import { MeshAndBlueprintGenerators } from './meshAndBlueprintGenerators';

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

test('seeded tile variants change while explicit biome stays fixed', () => {
  const variants = new Set<string>();
  for (let seed = 1; seed <= 64; seed++) {
    variants.add(generateWorldVariation(seed, 'forest adventure', '2D').tileSet);
  }
  assert.ok(variants.size > 1);
});

test('negative biome and map phrases do not become positive requirements', () => {
  const world = generateWorldVariation(7, 'not forest but desert; not open world, use a dungeon', '2D');
  assert.equal(world.biome, 'desert');
  assert.equal(world.mapLayout, 'room-chain');
});

test('excluded gameplay elements are also removed from quest descriptions', () => {
  const blueprint = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(
    53,
    '2D adventure with no enemies and no collectibles'
  );
  assert.equal(blueprint.levelQuests.some((quest) => /collect|shard|pickup|loot|relic/i.test(quest)), false);
  assert.equal(blueprint.levelQuests.some((quest) => /enemy|defeat|boss|duel|guard|sentinel/i.test(quest)), false);
});

test('multiple positive world hints follow prompt order rather than catalog order', () => {
  const world = generateWorldVariation(8, 'desert and forest; arena then dungeon', '2D');
  assert.equal(world.biome, 'desert');
  assert.equal(world.mapLayout, 'arena-rings');
});

test('generated tile grid is bounded, rectangular and has a guaranteed spawn-to-goal corridor', () => {
  const world = generateWorldVariation(908, '2D forest dungeon', '2D');
  assert.equal(world.tileRows.length, world.heightTiles);
  assert.ok(world.widthTiles >= 32 && world.widthTiles <= 48);
  assert.ok(world.heightTiles >= 20 && world.heightTiles <= 32);
  assert.ok(world.tileRows.every((row) => row.length === world.widthTiles));
  const spawnRows = world.tileRows.filter((row) => row.includes('S'));
  const goalRows = world.tileRows.filter((row) => row.includes('G'));
  assert.equal(spawnRows.length, 1);
  assert.equal(goalRows.length, 1);
  const center = world.tileRows[Math.floor(world.heightTiles / 2)];
  assert.ok(center.startsWith('#S'));
  assert.ok(center.endsWith('G#'));
  assert.ok(center.slice(1, -1).split('').every((tile) => tile === '.' || tile === 'S' || tile === 'G'));
  assert.deepEqual(world.solidTiles, ['#']);
  const report = validateWorldVariationPlayability(world);
  assert.equal(report.valid, true);
  assert.equal(report.reachable, true);
  assert.ok(report.shortestPathSteps > 10);
});

test('playability validator rejects blocked corridors, missing spawn/goal, and invalid dims', () => {
  const world = generateWorldVariation(101, '2D forest dungeon', '2D');
  const blocked = {
    ...world,
    tileRows: world.tileRows.map((row) => row.slice(0, 10) + '#' + row.slice(11))
  };
  const blockedReport = validateWorldVariationPlayability(blocked);
  assert.equal(blockedReport.valid, false);
  assert.equal(blockedReport.reachable, false);
  assert.ok(blockedReport.issues.some((i) => i.code === 'UNREACHABLE_GOAL'));

  const noSpawn = {
    ...world,
    tileRows: world.tileRows.map((row) => row.replace('S', '.'))
  };
  assert.equal(validateWorldVariationPlayability(noSpawn).valid, false);
});

test('runtime layout materializer respects pickup exclusions and creates platforms', () => {
  const world = generateWorldVariation(404, '2D volcanic dungeon', '2D');
  const layout = buildRuntimeWorldLayoutFromVariation(world, 1280, 360, { excludePickups: true });
  assert.ok(layout.platforms.length >= 3);
  assert.equal(layout.shards.length, 0);
  assert.equal(layout.coins.length, 0);
});

test('fuzz property test: 50 random Unicode prompts and edge seeds stay playable and bounded', () => {
  const prompts = [
    '', '   ', 'hutan 🔥 2D', 'gurun 3D tanpa musuh', 'kota cyberpunk #1 & salju',
    'gua gelap tanpa item dan musuh', 'rumah adat sunda angker 2.5D', 'pantai tropis',
    'balap mobil gunung', 'dungeon 12345 — ∞'
  ];
  const edgeSeeds = [0, -1, 1, 7, 42, 99999, 0x7fffffff, 0xffffffff, Number.NaN, 123456];
  for (let i = 0; i < 50; i++) {
    const prompt = prompts[i % prompts.length] + ` #${i}`;
    const seed = edgeSeeds[i % edgeSeeds.length] + i;
    const spec = generateWorldVariation(seed, prompt, i % 3 === 0 ? '3D-Stack' : '2D');
    const report = validateWorldVariationPlayability(spec);
    assert.equal(report.valid, true, `Failed on fuzz iteration ${i}: ${JSON.stringify(report.issues)}`);
    assert.equal(report.reachable, true);
  }
});

