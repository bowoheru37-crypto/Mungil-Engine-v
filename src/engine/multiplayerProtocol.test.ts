import assert from 'node:assert/strict';
import test from 'node:test';
import { validateClientInput, validateRoomCode, sanitizePlayerName } from './multiplayerProtocol';

test('client movement is finite and clamped to the unit range', () => {
  assert.deepEqual(validateClientInput({ moveX: 4, moveY: -9, attack: true, dash: false }), {
    moveX: 1, moveY: -1, attack: true, dash: false
  });
  assert.equal(validateClientInput({ moveX: Number.NaN, moveY: 0 }), null);
  assert.equal(validateClientInput({ moveX: Number.POSITIVE_INFINITY, moveY: 0 }), null);
});

test('action flags require actual booleans, not truthy strings', () => {
  const input = validateClientInput({ moveX: 0, moveY: 0, attack: 'false', dash: 1 });
  assert.deepEqual(input, { moveX: 0, moveY: 0, attack: false, dash: false });
});

test('room codes and player names are normalized and bounded', () => {
  assert.equal(validateRoomCode('ab-12cd34-extra'), 'AB12CD34');
  assert.equal(validateRoomCode('abc'), null);
  assert.equal(sanitizePlayerName('<script>Guardian</script>').includes('<'), false);
  assert.ok(sanitizePlayerName('x'.repeat(100)).length <= 18);
});
