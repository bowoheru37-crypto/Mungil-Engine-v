import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeGeneratedTrackSpec } from './soundEngine';

test('generated audio track accepts bounded finite note data', () => {
  const track = sanitizeGeneratedTrackSpec({
    seed: 7,
    title: 'Test theme',
    scale: 'dorian',
    bpm: 120,
    leadNotes: [440, 660, 0],
    bassNotes: [110, 0],
    percHits: [1, 0, 2]
  });
  assert.ok(track);
  assert.equal(track?.leadWave, 'square');
  assert.equal(track?.lead.length, 3);
});

test('generated audio track rejects non-finite tempo, notes and oversized sequences', () => {
  const base = {
    seed: 1, title: 'Bad', scale: 'major', bpm: 120,
    leadNotes: [440], bassNotes: [110], percHits: [0]
  };
  assert.equal(sanitizeGeneratedTrackSpec({ ...base, bpm: Number.NaN }), null);
  assert.equal(sanitizeGeneratedTrackSpec({ ...base, leadNotes: [Number.POSITIVE_INFINITY] }), null);
  assert.equal(sanitizeGeneratedTrackSpec({ ...base, percHits: [9] }), null);
  assert.equal(sanitizeGeneratedTrackSpec({
    ...base, leadNotes: Array.from({ length: 65 }, () => 440)
  }), null);
});
