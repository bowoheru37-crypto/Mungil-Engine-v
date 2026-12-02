import assert from 'node:assert/strict';
import test from 'node:test';
import { BytecodeVm } from './bytecodeVm';
import { StorageRepository } from './storageRepository';

function makePayload() {
  return StorageRepository.buildSavePayload({
    slotId: '1', gameTitle: 'Test Game', level: 2, hp: 80, energy: 70,
    coins: 12, shards: 3, score: 450, kills: 4, potions: 1, styleId: 'pixel'
  });
}

test('7.1 save checksum covers fields beyond the legacy summary', () => {
  const payload = makePayload();
  assert.equal(payload.version, '7.1.0');
  const tampered = { ...payload, kills: payload.kills + 1 };
  const parsed = StorageRepository.parseAndMigrateSave(JSON.stringify(tampered));
  assert.equal(parsed.checksumValid, false);
});

test('valid 7.0 saves migrate to full-payload 7.1 checksums', () => {
  const current = makePayload();
  const legacy = { ...current, version: '7.0.0' };
  legacy.checksum = BytecodeVm.computeChecksum(
    `${legacy.version}|${legacy.slotId}|${legacy.level}|${legacy.hp}|${legacy.coins}|${legacy.shards}|${legacy.score}`
  );
  const parsed = StorageRepository.parseAndMigrateSave(JSON.stringify(legacy));
  assert.equal(parsed.checksumValid, true);
  assert.equal(parsed.migrated, true);
  assert.equal(parsed.data.version, '7.1.0');
});

test('save writes report quota failures and reject invalid slot identifiers', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); }
  } as Storage;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try {
    assert.equal(StorageRepository.saveSlotLocal('invalid', makePayload())[0], false);
    assert.equal(StorageRepository.saveSlotLocal('1', { ...makePayload(), slotId: '2' })[0], false);
    assert.equal(StorageRepository.saveSlotLocal('1', { ...makePayload(), gameTitle: 'x'.repeat(540_000) })[0], false);
    assert.equal(StorageRepository.saveSlotLocal('1', makePayload())[0], true);
    assert.ok(StorageRepository.loadSlotLocal('1'));
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { ...storage, setItem: () => { throw new Error('quota'); } }
    });
    assert.equal(StorageRepository.saveSlotLocal('2', { ...makePayload(), slotId: '2' })[0], false);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
