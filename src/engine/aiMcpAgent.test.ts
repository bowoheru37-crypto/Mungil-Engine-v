import assert from 'node:assert/strict';
import test from 'node:test';
import { AiMcpAgent, createForgeSeed } from './aiMcpAgent';

test('default forge seeds differ for repeated identical prompts', () => {
  const first = AiMcpAgent.runMultiAgentGameForge('A small pixel platform game with a forest map');
  const second = AiMcpAgent.runMultiAgentGameForge('A small pixel platform game with a forest map');

  assert.notEqual(first.seed, second.seed);
  assert.notDeepEqual(first.character.spriteGrid, second.character.spriteGrid);
  assert.notDeepEqual(first.track.leadNotes, second.track.leadNotes);
  assert.notEqual(first.sfx.freqStart, second.sfx.freqStart);
  assert.notDeepEqual(first.blueprint.worldVariation, second.blueprint.worldVariation);
});

test('explicit forge seeds are reproducible', () => {
  assert.equal(createForgeSeed(123456), 123456);
  const first = AiMcpAgent.runMultiAgentGameForge('A small pixel platform game', { seed: 123456 });
  const second = AiMcpAgent.runMultiAgentGameForge('A small pixel platform game', { seed: 123456 });

  assert.equal(first.seed, second.seed);
  assert.deepEqual(first.blueprint, second.blueprint);
  assert.deepEqual(first.character, second.character);
  assert.deepEqual(first.track, second.track);
  assert.deepEqual(first.sfx, second.sfx);
});

test('forge refinement keeps world dimension aligned and honors exclusions', () => {
  const base = AiMcpAgent.runMultiAgentGameForge('2D forest platformer', { seed: 7788 });
  const refined = AiMcpAgent.refineForgeBundle(
    base,
    {
      gameName: base.blueprint.title,
      activeGenreId: base.blueprint.genreId,
      renderMode: base.blueprint.renderMode,
      physicsMode: base.blueprint.physicsMode,
      styleId: base.blueprint.styleId,
      weather: base.blueprint.weather,
      aiMode: base.blueprint.aiMode,
      requestedTier: 'eco',
      speedMul: 1,
      gravityMul: 1
    },
    'Switch to 3D, remove enemies and remove collectibles'
  );
  assert.equal(refined.bundle.blueprint.renderMode, '3D-Stack');
  assert.equal(refined.bundle.blueprint.worldVariation.renderMode, '3D-Stack');
  assert.equal(refined.bundle.blueprint.worldVariation.tileSize, 1);
  assert.equal(refined.bundle.blueprint.prefabs.some((item) => item.role === 'enemy'), false);
  assert.equal(refined.bundle.blueprint.prefabs.some((item) => item.role === 'pickup'), false);
  assert.equal(refined.bundle.blueprint.rules.length, 0);
  assert.equal(refined.bundle.blueprint.levelQuests.some((quest) => /collect|shard|pickup|loot|relic/i.test(quest)), false);
  assert.equal(refined.bundle.blueprint.levelQuests.some((quest) => /enemy|defeat|boss|duel|guard|sentinel/i.test(quest)), false);
});
