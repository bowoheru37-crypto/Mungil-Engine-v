import assert from 'node:assert/strict';
import test from 'node:test';
import { AiMcpAgent, createForgeSeed } from './aiMcpAgent';

test('default forge seeds differ for repeated identical prompts', () => {
  const first = AiMcpAgent.runMultiAgentGameForge('A small pixel platform game with a forest map');
  const second = AiMcpAgent.runMultiAgentGameForge('A small pixel platform game with a forest map');

  assert.notEqual(first.seed, second.seed);
  assert.notDeepEqual(first.blueprint, second.blueprint);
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
