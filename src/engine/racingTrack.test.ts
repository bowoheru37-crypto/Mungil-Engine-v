import test from 'node:test';
import assert from 'node:assert/strict';
import { createRacingContract } from './racingContracts';
import { generateRacingTrackGeometry } from './racingTrack';

test('track geometry is deterministic for a seed and bounded by segment limits', () => {
  const contract = createRacingContract(2026, { route: { lengthM: 1_200, roadWidthM: 9 } });
  const first = generateRacingTrackGeometry(contract);
  const replay = generateRacingTrackGeometry(contract);
  assert.deepEqual(Array.from(first.vertices), Array.from(replay.vertices));
  assert.deepEqual(Array.from(first.indices), Array.from(replay.indices));
  assert.equal(first.routeLengthM, 1_200);
  assert.ok(first.centerline.length >= 17 && first.centerline.length <= 129);
  assert.equal(first.indices.length, (first.centerline.length - 1) * 6);
  assert.ok(first.bounds.minX < first.bounds.maxX);
  assert.ok(first.bounds.minZ < first.bounds.maxZ);
});

test('different route seeds produce different road geometry', () => {
  const a = generateRacingTrackGeometry(createRacingContract(31));
  const b = generateRacingTrackGeometry(createRacingContract(32));
  assert.notDeepEqual(Array.from(a.vertices), Array.from(b.vertices));
});

test('checkpoint gates preserve IDs, distances and surface choices', () => {
  const contract = createRacingContract(33, {
    route: {
      lengthM: 900,
      checkpoints: [
        { id: 'gate-start', distanceM: 100, lateralOffsetM: 1.5, surface: 'wet-asphalt' },
        { id: 'gate-mid', distanceM: 450, lateralOffsetM: -0.5, surface: 'gravel' }
      ]
    }
  });
  const track = generateRacingTrackGeometry(contract);
  assert.deepEqual(track.gates.map((gate) => gate.id), ['gate-start', 'gate-mid']);
  assert.equal(track.gates[0].distanceM, 100);
  assert.equal(track.gates[0].surface, 'wet-asphalt');
  assert.equal(track.gates[1].surface, 'gravel');
  assert.ok(track.gates.every((gate) => Number.isFinite(gate.leftX) && Number.isFinite(gate.rightZ)));
});

test('mesh indices stay inside the vertex range and all geometry values are finite', () => {
  const track = generateRacingTrackGeometry(createRacingContract(44, { route: { lengthM: 20_000 } }));
  const vertexCount = track.vertices.length / 3;
  assert.ok(vertexCount <= 258);
  assert.ok(Array.from(track.indices).every((index) => index < vertexCount));
  assert.ok(Array.from(track.vertices).every(Number.isFinite));
  assert.ok(track.centerline.every((point) => Number.isFinite(point.headingRad) && Number.isFinite(point.distanceM)));
});

test('invalid contract cannot generate track geometry', () => {
  const contract = createRacingContract(55);
  contract.route.roadWidthM = Number.NaN;
  assert.throws(() => generateRacingTrackGeometry(contract), /invalid racing contract/i);
});

test('road ribbon triangles use upward-facing winding for Y-up renderers', () => {
  const track = generateRacingTrackGeometry(createRacingContract(56));
  const [a, b, c] = Array.from(track.indices.slice(0, 3));
  const ax = track.vertices[a * 3];
  const ay = track.vertices[a * 3 + 1];
  const az = track.vertices[a * 3 + 2];
  const bx = track.vertices[b * 3];
  const by = track.vertices[b * 3 + 1];
  const bz = track.vertices[b * 3 + 2];
  const cx = track.vertices[c * 3];
  const cy = track.vertices[c * 3 + 1];
  const cz = track.vertices[c * 3 + 2];
  const normalY = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
  assert.ok(normalY > 0);
});
