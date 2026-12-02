import assert from 'node:assert/strict';
import test from 'node:test';
import { AssetVaultStore, quarantineValidateAssetImport } from './assetVault';

test('AssetVault validates, stores and returns bounded in-memory entries', async () => {
  const vault = new AssetVaultStore(4096, 'test-vault-memory');
  const input = { name: 'level.json', kind: 'project_json' as const, rawText: '{"title":"Test Level"}' };
  const result = await vault.putValidated('level-1', input);

  assert.equal(result.ok, true);
  assert.equal(vault.get('level-1')?.payload, input.rawText);
  assert.equal(vault.stats().entries, 1);
  assert.equal(vault.stats().usedBytes, new TextEncoder().encode(input.rawText).length);
});

test('AssetVault rejects malformed JSON and oversized content without storing it', async () => {
  const vault = new AssetVaultStore(4096, 'test-vault-invalid');
  const malformed = await vault.putValidated('broken', {
    name: 'broken.json', kind: 'project_json', rawText: '{"title":'
  });
  assert.equal(malformed.ok, false);
  assert.equal(vault.get('broken'), null);

  const oversized = await vault.putValidated('large', {
    name: 'large.txt', kind: 'audio_spec', rawText: 'x'.repeat(5000)
  });
  assert.equal(oversized.ok, false);
  assert.equal(vault.get('large'), null);
});

test('quarantine validator rejects executable file extensions and unsafe payloads', () => {
  assert.equal(quarantineValidateAssetImport({
    name: 'payload.js', kind: 'audio_spec', rawText: 'alert(1)'
  }).accepted, false);
  assert.equal(quarantineValidateAssetImport({
    name: 'payload.json', kind: 'project_json', rawText: '{"script":"<script>"}'
  }).accepted, false);
});

test('clearAsync clears in-memory records and remains safe without IndexedDB', async () => {
  const vault = new AssetVaultStore(4096, 'test-vault-clear');
  await vault.putValidated('one', {
    name: 'one.txt', kind: 'audio_spec', rawText: 'safe payload'
  });
  await vault.clearAsync();
  assert.deepEqual(vault.stats(), { entries: 0, usedBytes: 0, maxBytes: 4096, keys: [] });
  assert.equal(await vault.getAsync('one'), null);
});
