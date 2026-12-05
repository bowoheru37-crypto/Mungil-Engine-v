import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRaceCompletionToCareer,
  computeGarageTuning,
  createDefaultGarageLoadout,
  createDefaultRacingCareer,
  sanitizeGarageLoadout,
  validateUpgradePurchase
} from './racingGarage';

test('cosmetic paint and livery changes produce zero stat delta', () => {
  const base = createDefaultGarageLoadout('car');
  const styled = {
    ...base,
    paintId: 'crimson',
    liveryId: 'flame'
  };
  const r1 = computeGarageTuning(base);
  const r2 = computeGarageTuning(styled);
  assert.deepEqual(r1.afterTuning, r2.afterTuning);
  assert.deepEqual(r2.deltas, {
    maxForwardSpeedMps: 0,
    maxReverseSpeedMps: 0,
    accelerationMps2: 0,
    brakingMps2: 0,
    rollingDrag: 0,
    steeringResponse: 0
  });
});

test('upgrade purchase rejects incompatible class, missing prerequisite, and insufficient credits', () => {
  const carLoadout = createDefaultGarageLoadout('car');
  const wrongClass = validateUpgradePurchase({
    partId: 'moto_aero_t2',
    loadout: carLoadout,
    credits: 1000
  });
  assert.equal(wrongClass.ok, false);
  assert.equal(wrongClass.nextCredits, 1000);

  const missingPrereq = validateUpgradePurchase({
    partId: 'eng_t2',
    loadout: carLoadout,
    credits: 1000
  });
  assert.equal(missingPrereq.ok, false);

  const insufficient = validateUpgradePurchase({
    partId: 'eng_t1',
    loadout: carLoadout,
    credits: 50
  });
  assert.equal(insufficient.ok, false);
  assert.equal(insufficient.nextCredits, 50);
});

test('valid sequential upgrade purchase deducts credits and updates mechanical stats cleanly', () => {
  const base = createDefaultGarageLoadout('motorcycle');
  const step1 = validateUpgradePurchase({
    partId: 'eng_t1',
    loadout: base,
    credits: 500
  });
  assert.equal(step1.ok, true);
  assert.equal(step1.nextCredits, 350);

  const step2 = validateUpgradePurchase({
    partId: 'moto_aero_t2',
    loadout: step1.nextLoadout,
    credits: step1.nextCredits
  });
  assert.equal(step2.ok, true);
  assert.equal(step2.nextCredits, 30);
  assert.ok((step2.tuningPreview?.deltas.maxForwardSpeedMps ?? 0) > 10);
});

test('sanitizeGarageLoadout strips incompatible parts and clamps invalid career values', () => {
  const broken = sanitizeGarageLoadout({
    vehicleClass: 'car',
    paintId: '<script>',
    installedParts: { engine: 'moto_aero_t2', tires: 'tires_t1' },
    ownedPartIds: ['bad_id', 'tires_t1']
  });
  assert.equal(broken.paintId, 'cobalt');
  assert.equal(broken.installedParts.engine, undefined);
  assert.equal(broken.installedParts.tires, 'tires_t1');

  const career = createDefaultRacingCareer();
  const res = applyRaceCompletionToCareer(career, {
    biome: 'mountain',
    position: 1,
    totalRacers: 4,
    elapsedSec: 64.5,
    driftScore: 500,
    vehicleClass: 'motorcycle',
    event: 'circuit'
  });
  assert.equal(res.isNewBestTime, true);
  assert.equal(res.nextCareer.wins, 1);
  assert.ok(res.nextCareer.credits > career.credits);
});
