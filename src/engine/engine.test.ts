import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ApmWatchdogProbe,
  AttackTokenPool,
  buildSpriteAtlas,
  buildWebGL2Batches,
  CategoryMemoryBudgeter,
  createSpriteAnimationClip,
  FixedObjectPool,
  FixedPointQ16,
  FramePacingProbe,
  LAYER_54_SYSTEMS_MANIFEST,
  SectorOriginRebaser,
  SpriteAnimator,
  TaskGraphScheduler,
  VirtualTileCache,
  evaluateDiurnalClimate,
  getPredictedStreamingChunks500m,
  scanPixelBufferToSprite,
  simplifyMeshAutoLod,
  solveTwoBoneIK,
  validateMeshAndAsset
} from './architecture12Layers';
import {
  AgentKnowledgeBase,
  AiMcpAgent,
  NpcWorldCommandQueue,
  SharedKnowledgeBase,
  stepBoundedNpcScheduler
} from './aiMcpAgent';
import { BytecodeVm } from './bytecodeVm';
import { GameSimulation } from './gameSimulation';
import { formatCompactScore } from '../canvas/gameCanvasRenderers';
import { Generators, generatePaletteHarmonyFromPrompt, getPromptPaletteTheme } from './generators';
import { MeshAndBlueprintGenerators } from './meshAndBlueprintGenerators';
import { computeCardinalAutoTileMask, generateWorldVariation } from './proceduralWorld';
import { createRacingContract } from './racingContracts';
import { isValidMove, validateMoveBounds } from './qolbuCore';
import { QolbuSpace3D, QolbuSpace3DMath } from './qolbuSpace3D';
import { isAllowedWebSocketOrigin } from '../../server';
import { SceneHierarchy } from './sceneHierarchy';
import { StorageRepository } from './storageRepository';
import {
  AssetVaultStore,
  preflightGltfOrGlb,
  quarantineInspectV4JsonImport,
  quarantineValidateAssetImport
} from './assetVault';
import {
  checkJsonMessageSize16Kb,
  FightingInputHistoryRing,
  MultiplayerRoomSim,
  sanitizeV4PlayerName,
  TokenBucketRateLimiter,
  validateClientInput,
  validateRoomCode,
  validateStrictV4RoomCode
} from './multiplayerProtocol';
import {
  autoFixV4ProjectSpec,
  computeProjectDiff,
  ImmutableSnapshotHistory,
  SnapshotRollbackStack,
  validateGameProjectSpec,
  validateV4ProjectPipeline
} from './projectPipeline';
import {
  evaluateCapabilitiesVsItelA70,
  probeRuntimeCapabilities
} from './runtimeCapabilities';
import {
  computeMoveTotalFrames,
  createDefaultUnifiedEditorConfig,
  generateSeededEditorMap,
  paintEditorMapCell,
  sanitizeUnifiedEditorConfig,
  updateMoveStateSpec
} from './editorSuite';
import { GameSimulation } from './gameSimulation';

test('BytecodeVm compiles extended opcodes, runs loops with CMP/JZ/JMP/STORE/LOAD, and disassembles hex', () => {
  const src = [
    '# Counter loop using CMP + JZ + JMP + STORE/LOAD',
    'SET 3',
    'MUL 2',
    'STORE 4',
    'LOAD 4',
    'CMP 6',
    'JZ 7',
    'ADD 99',
    'EMIT 12',
    'SAY 77',
    'END'
  ].join('\n');

  const compiled = BytecodeVm.compileBytecode(src);
  assert.equal(compiled.errors.length, 0);
  assert.equal(compiled.instructions.length, 10);

  const disasm = BytecodeVm.disassembleBytecode(compiled.instructions);
  assert.equal(disasm.length, 10);
  assert.match(disasm[0], /^00: 0x[0-9A-F]{4}\s+SET 3$/);
  assert.match(disasm[4], /CMP 6$/);

  const res = BytecodeVm.runBytecodeVm(compiled.instructions);
  assert.equal(res.halted, true);
  assert.equal(res.registers[0], 6); // jumped over ADD 99 because CMP 6 set zeroFlag
  assert.equal(res.memory[4], 6);
  assert.equal(res.registers[4], 12);
  assert.equal(res.registers[1], 77);
  assert.equal(res.log.length, 2);
});

test('BytecodeVm MPAK7 RLE packing roundtrips cleanly across Unicode & JSON', () => {
  const sample = JSON.stringify({
    title: 'Bowo: Penjaga Cahaya',
    palette: ['#0b1221', '#38bdf8', '#38bdf8', '#38bdf8'],
    notes: 'AAAAAAAAAAAABBBBBBBB'
  });
  const packed = BytecodeVm.packRleBytes(sample);
  assert.equal(packed.header, 'MPAK7');
  assert.ok(packed.packedBytes > 5);
  assert.equal(BytecodeVm.unpackRleBytes(packed.bytes), sample);
  assert.equal(BytecodeVm.unpackRleBytes(new Uint8Array([1, 2, 3])), '');
});

test('StorageRepository computes FNV-1a checksums, detects tampering, and clamps migrated v6 saves', () => {
  const payload = StorageRepository.buildSavePayload({
    slotId: '1',
    gameTitle: 'Bowo Test',
    level: 2,
    hp: 88,
    energy: 75,
    coins: 120,
    shards: 3,
    score: 1450,
    kills: 5,
    potions: 1,
    styleId: 'cyberpunk'
  });
  const validParsed = StorageRepository.parseAndMigrateSave(JSON.stringify(payload), '1');
  assert.equal(validParsed.checksumValid, true);
  assert.equal(validParsed.migrated, false);

  const tampered = { ...payload, coins: 9999 };
  const tamperedParsed = StorageRepository.parseAndMigrateSave(JSON.stringify(tampered), '1');
  assert.equal(tamperedParsed.checksumValid, false);

  const legacyV6 = JSON.stringify({ version: '6.1.0', chapter: 9, hp: 999, coins: -5, score: 500 });
  const migrated = StorageRepository.parseAndMigrateSave(legacyV6, '2');
  assert.equal(migrated.migrated, true);
  assert.equal(migrated.data.level, 3);
  assert.equal(migrated.data.hp, 100);
  assert.equal(migrated.data.coins, 0);
});

test('QolbuCore isValidMove and validateMoveBounds reject NaN/Infinity and clamp teleportation', () => {
  assert.equal(isValidMove(100, 100, Number.NaN, 100), false);
  assert.equal(isValidMove(100, 100, Number.POSITIVE_INFINITY, 100), false);
  assert.equal(isValidMove(100, 100, 180, 120), true);
  assert.equal(isValidMove(100, 100, 900, 100), false);

  const [nx, ny, ok] = validateMoveBounds(100, 100, Number.NaN, 200);
  assert.equal(ok, false);
  assert.equal(nx, 100);
  assert.equal(ny, 100);

  const [cx, cy, okTel] = validateMoveBounds(100, 100, 600, 100);
  assert.equal(okTel, false);
  assert.ok(cx <= 340.01 && cx >= 339.99);
  assert.equal(cy, 100);
});

test('FramePacingProbe tracks avg/p95/worst/longFrames50Ms and resets properly on markPaused', () => {
  const probe = new FramePacingProbe(32);
  let t = 1000;
  probe.record(t);
  for (let i = 0; i < 10; i++) {
    t += i === 5 ? 64 : 16;
    probe.record(t);
  }
  // Pause skips big wall-clock gap
  probe.markPaused();
  t += 5000;
  probe.record(t);
  t += 16;
  probe.record(t);

  const report = probe.getReport();
  assert.equal(report.samples, 11);
  assert.equal(report.longFrames50Ms, 1);
  assert.equal(report.worstMs, 64);
  assert.ok(report.estimatedFps > 30 && report.estimatedFps <= 65);
});

test('QolbuSpace3DMath handles Fake3D clip/NaN guards, Isometric roundtrip, and deterministic depth sorting', () => {
  const cam = { x: 0, y: 1.5, z: -5, yawRad: 0, focal: 280, near: 0.25 };
  const ahead = QolbuSpace3DMath.projectFake3D(2, 1.5, 5, cam, 320, 240);
  assert.equal(ahead.visible, true);
  assert.ok(ahead.sx > 160);

  const behind = QolbuSpace3DMath.projectFake3D(0, 1.5, -10, cam, 320, 240);
  assert.equal(behind.visible, false);

  const invalid = QolbuSpace3DMath.projectFake3D(Number.NaN, 0, 5, cam, 320, 240);
  assert.equal(invalid.visible, false);

  const iso = QolbuSpace3DMath.projectIsometric(4, 0, 2, 48, 24, 200, 100);
  const back = QolbuSpace3DMath.unprojectIsometric(iso.sx, iso.sy, 48, 24, 200, 100);
  assert.ok(Math.abs(back.wx - 4) < 1e-6);
  assert.ok(Math.abs(back.wz - 2) < 1e-6);

  const items = [
    { x: 5, y: 0, z: 5, id: 2 },
    { x: 5, y: 0, z: 5, id: 1 },
    { x: 1, y: 0, z: 2, id: 3 }
  ];
  const sorted = [...items].sort(QolbuSpace3DMath.compareDepth);
  assert.deepEqual(sorted.map((s) => s.id), [3, 1, 2]);
});

test('Layer 0 FixedPointQ16 replay is deterministic & SectorOriginRebaser preserves offsets across 1km boundaries', () => {
  const inputs = [
    { mx: 1, jump: false },
    { mx: 1, jump: true },
    { mx: 0.5, jump: false },
    { mx: -0.25, jump: false }
  ];
  const runA = FixedPointQ16.stepDeterministicTrajectory(707, inputs);
  const runB = FixedPointQ16.stepDeterministicTrajectory(707, inputs);
  const runDiffSeed = FixedPointQ16.stepDeterministicTrajectory(909, inputs);
  assert.deepEqual(runA, runB);
  assert.notEqual(runA.checksum, runDiffSeed.checksum);

  const rebaser = new SectorOriginRebaser(1000);
  const a = rebaser.normalize({ sectorX: 0, sectorZ: 0, localX: 1520, localY: 2, localZ: -640 });
  assert.equal(a.sectorX, 2);
  assert.equal(a.sectorZ, -1);
  assert.equal(a.localX, -480);
  assert.equal(a.localZ, 360);

  const b = { sectorX: 2, sectorZ: -1, localX: -470, localY: 5, localZ: 365 };
  const rel = rebaser.relativeOffset(a, b);
  assert.equal(rel.dx, 10);
  assert.equal(rel.dy, 3);
  assert.equal(rel.dz, 5);
});

test('Layer 0 TaskGraphScheduler, CategoryMemoryBudgeter & Layer 1..5 kernels validate budgets cleanly', () => {
  const dag = TaskGraphScheduler.plan(TaskGraphScheduler.DEFAULT_FRAME_DAG, 8);
  assert.equal(dag.hasCycle, false);
  assert.equal(dag.workerCap, 4); // mobile capped at 4
  assert.equal(dag.order[0], 'input_sample');
  assert.equal(dag.order[dag.order.length - 1], 'render_culled_pass');

  const budget = new CategoryMemoryBudgeter('eco');
  assert.equal(budget.allocate('textures', 8000), true);
  assert.equal(budget.allocate('textures', 10000), false); // exceeds 16384KB eco cap
  budget.release('textures', 4000);
  assert.equal(budget.allocate('textures', 10000), true);

  const rgba = new Uint8ClampedArray(4 * 4 * 4);
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = 64;
    rgba[i + 1] = 192;
    rgba[i + 2] = 224;
    rgba[i + 3] = 255;
  }
  const sprite = scanPixelBufferToSprite(rgba, 4, 4, 16);
  assert.equal(sprite.grid.length, 16);
  assert.equal(sprite.heightmap.length, 16);
  assert.ok(sprite.palette.length >= 1 && sprite.palette.length <= 16);

  const tileCache = new VirtualTileCache(8);
  assert.equal(tileCache.requestTile(0, 0, 0), false);
  assert.equal(tileCache.requestTile(0, 0, 0), true);

  const ik = solveTwoBoneIK(0, 0, 18, 12, 12, 12, 1);
  assert.ok(Math.hypot(ik.endX - 18, ik.endY - 12) < 0.05);

  const pool = new AttackTokenPool(2);
  assert.equal(pool.tryAcquire(1), true);
  assert.equal(pool.tryAcquire(2), true);
  assert.equal(pool.tryAcquire(3), false);
  pool.release(1);
  assert.equal(pool.tryAcquire(3), true);

  const chunks = getPredictedStreamingChunks500m(0, 0, 0, 0);
  assert.equal(chunks.length, 9);
  const climate = evaluateDiurnalClimate(12, 'Hujan');
  assert.equal(climate.fogDensity, 0.35);
  assert.ok(LAYER_54_SYSTEMS_MANIFEST.length >= 30);

  const tris = Array.from({ length: 12 }, () => ({ a: 0, b: 1, c: 2, color: '#38bdf8' }));
  const verts = [
    { x: 0, y: 0, z: 0 },
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 }
  ];
  const lod = simplifyMeshAutoLod(tris);
  assert.equal(lod.lod0Count, 12);
  assert.equal(lod.lod1Count, 6);
  assert.equal(lod.lod2Count, 3);
  assert.equal(validateMeshAndAsset(verts, tris).valid, true);
  assert.equal(validateMeshAndAsset([{ x: Number.NaN, y: 0, z: 0 }, verts[1], verts[2]], tris).valid, false);
});

test('SceneHierarchy group/transform keep-world math & overlap detection stay accurate', () => {
  const initial = SceneHierarchy.createDefaultSceneEntities(1);
  const [grouped, grpId] = SceneHierarchy.groupEntitiesIntoContainer(
    initial,
    ['ent_bowo', 'ent_luma'],
    'Hero Duo'
  );
  assert.ok(grpId !== null);
  const moved = SceneHierarchy.updateEntityTransform(grouped, grpId!, { newX: 200, newY: 160 });
  const bowo = moved.find((e) => e.id === 'ent_bowo')!;
  const luma = moved.find((e) => e.id === 'ent_luma')!;
  // Both children preserve offset relative to container
  assert.ok(bowo.x > luma.x);
  assert.ok(bowo.y > luma.y);
  const overlaps = SceneHierarchy.detectEntityOverlaps(moved);
  assert.ok(Array.isArray(overlaps));
});

test('AiMcpAgent.runMultiAgentGameForge produces 6 passing agents and Itel A70 compliant bundle', () => {
  const bundle = AiMcpAgent.runMultiAgentGameForge('Neon cyberpunk cyberpunk mech runner', {
    renderMode: '3D-Stack',
    styleId: 'cyberpunk'
  });
  assert.equal(bundle.agentSteps.length, 6);
  assert.equal(bundle.blueprint.budgetReport.passesA70, true);
  assert.ok(bundle.blueprint.budgetReport.drawCallsEst <= 35);
  assert.ok(bundle.seoTags.includes('<meta property="og:title"'));
  const vmTest = BytecodeVm.runBytecodeVm(BytecodeVm.compileBytecode(bundle.bytecodeSrc).instructions);
  assert.equal(vmTest.halted, true);
});

test('Generators.buildStandalonePlayableHtml escapes XSS payloads cleanly', () => {
  const html = Generators.buildStandalonePlayableHtml({
    title: '</script><script>alert(1)</script>"Test',
    genreId: 'platformer',
    stylePalette: ['#0b1221', '#38bdf8', '#34d399'],
    level: 1,
    bytecodeSrc: 'SET 10\nEND',
    weather: 'Hujan',
    speedMul: 1.2,
    gravityMul: 0.9,
    enginePattern: 'mugen'
  });
  assert.equal(html.includes('</script><script>alert(1)'), false);
  assert.ok(html.includes('\\u003c/script\\u003e'));
  assert.ok(html.includes('canvas'));
});

test('AiMcpAgent routes all 8 engine patterns and refines bundles iteratively for Itel A70', () => {
  const engines = ['godot', 'unity', 'unreal', 'rpgmaker', 'mugen', 'renpy', 'love2d', 'cocos'] as const;
  for (const eng of engines) {
    const forged = AiMcpAgent.runMultiAgentGameForge(`Prompt test ${eng}`, { enginePattern: eng });
    assert.equal(forged.enginePattern, eng);
    assert.equal(forged.blueprint.enginePattern, eng);
    assert.equal(forged.blueprint.budgetReport.passesA70, true);
    assert.ok(forged.blueprint.budgetReport.drawCallsEst <= 35);
  }

  const base = AiMcpAgent.runMultiAgentGameForge('Petualangan Desa Fajar', { enginePattern: 'godot' });
  const refined = AiMcpAgent.refineForgeBundle(
    base,
    {
      gameName: base.blueprint.title,
      activeGenreId: base.blueprint.genreId,
      renderMode: '3D-Stack',
      physicsMode: 'Arcade',
      styleId: 'pixel',
      weather: 'Cerah',
      aiMode: 'coop',
      requestedTier: 'hd',
      speedMul: 1,
      gravityMul: 1
    },
    'ubah ke malam hujan cyberpunk duel 1v1 mugen lebih cepat dan optimasi itel a70'
  );

  assert.equal(refined.bundle.revision, 2);
  assert.equal(refined.updates.styleId, 'cyberpunk');
  assert.equal(refined.updates.weather, 'Hujan');
  assert.equal(refined.updates.activeGenreId, 'fighting');
  assert.equal(refined.bundle.enginePattern, 'mugen');
  assert.equal(refined.updates.requestedTier, 'eco');
  assert.equal(refined.updates.renderMode, '2.5D'); // Eco clamped down from 3D-Stack
  assert.ok(refined.updates.speedMul > 1);
  assert.ok(refined.changelog.length >= 4);
});

test('Generators encodeGameSharePayload and decodeGameSharePayload roundtrip safely and block tampering', () => {
  const payload = {
    v: 1 as const,
    title: 'Pendekar Cyber <script>',
    prompt: 'MUGEN 1v1 Anime Duel Hujan Neon',
    enginePattern: 'mugen' as const,
    genreId: 'fighting',
    renderMode: '2.5D' as const,
    physicsMode: 'Arcade' as const,
    styleId: 'cyberpunk' as const,
    weather: 'Hujan' as const,
    aiMode: 'coop' as const,
    activeLevel: 3,
    speedMul: 1.25,
    gravityMul: 0.9
  };

  const token = Generators.encodeGameSharePayload(payload);
  assert.ok(token.length > 20 && !token.includes('=') && !token.includes('+'));

  const decoded = Generators.decodeGameSharePayload(`https://mungil.app/#g=${token}&play=1`);
  assert.ok(decoded !== null);
  assert.equal(decoded!.title, 'Pendekar Cyber script');
  assert.equal(decoded!.enginePattern, 'mugen');
  assert.equal(decoded!.styleId, 'cyberpunk');
  assert.equal(decoded!.weather, 'Hujan');
  assert.equal(decoded!.activeLevel, 3);
  assert.equal(decoded!.speedMul, 1.25);

  const targets = Generators.buildSocialShareTargets(decoded!, `https://mungil.app/#g=${token}`);
  assert.equal(targets.length, 4);
  assert.ok(targets[0].href.startsWith('https://wa.me/?text='));

  assert.equal(Generators.decodeGameSharePayload('#g=invalid_corrupt_base64!!!'), null);
  assert.equal(Generators.decodeGameSharePayload(''), null);
});

test('ProjectPipeline validates specs, computes field diffs, and performs bounded SnapshotRollbackStack undo', () => {
  const checked = validateGameProjectSpec({
    gameName: '<script>alert(1)</script> Cyber Quest',
    speedMul: 99,
    gravityMul: Number.NaN,
    styleId: 'cyberpunk',
    renderMode: '2.5D'
  });
  assert.equal(checked.valid, false);
  assert.equal(checked.sanitized.speedMul, 2);
  assert.equal(checked.sanitized.gravityMul, 1);
  assert.equal(checked.sanitized.gameName.includes('<script'), false);

  const stack = new SnapshotRollbackStack(4);
  const v1 = validateGameProjectSpec({ gameName: 'Alpha', styleId: 'pixel', renderMode: '2D' }).sanitized;
  const v2 = validateGameProjectSpec({ gameName: 'Alpha', styleId: 'cyberpunk', renderMode: '2.5D' }).sanitized;
  const diffs = computeProjectDiff(v1, v2);
  assert.equal(diffs.length, 2);

  stack.pushSnapshot(1, 'Initial Pixel', v1);
  stack.pushSnapshot(2, 'Neon Pass', v2);
  assert.equal(stack.size(), 2);

  const popped = stack.popLatest();
  assert.ok(popped !== null);
  assert.equal(popped!.styleId, 'cyberpunk');
  const reverted = stack.popLatest();
  assert.equal(reverted!.styleId, 'pixel');
  assert.equal(stack.size(), 0);
});

test('AssetVault quarantine blocks unsafe scripts/oversized/malformed JSON and performs LRU byte eviction', async () => {
  const badXss = quarantineValidateAssetImport({
    name: 'evil.json',
    kind: 'project_json',
    rawText: '{"title":"<script>eval(1)</script>"}'
  });
  assert.equal(badXss.accepted, false);

  const badJson = quarantineValidateAssetImport({
    name: 'broken.json',
    kind: 'save_slot',
    rawText: '{not valid json'
  });
  assert.equal(badJson.accepted, false);

  const vault = new AssetVaultStore(4096); // 4 KB test cap
  const payloadA = JSON.stringify({ data: 'A'.repeat(2400) });
  const payloadB = JSON.stringify({ data: 'B'.repeat(2400) });
  const r1 = await vault.putValidated('k1', { name: 'a.json', kind: 'project_json', rawText: payloadA });
  assert.equal(r1.ok, true);
  const r2 = await vault.putValidated('k2', { name: 'b.json', kind: 'project_json', rawText: payloadB });
  assert.equal(r2.ok, true);
  assert.equal(r2.evicted, 1); // k1 evicted under LRU budget
  assert.equal(vault.get('k1'), null);
  assert.ok(vault.get('k2') !== null);
});

test('MultiplayerRoomSim enforces authoritative shard/boss state, room limits, and anti-flood input validation', () => {
  assert.equal(validateRoomCode('abc'), null);
  assert.equal(validateRoomCode('lentera1'), 'LENTERA1');
  assert.equal(validateClientInput({ moveX: Number.NaN, moveY: 0 }), null);

  const room = new MultiplayerRoomSim('LENTERA1', 2);
  assert.equal(room.addPlayer('p1', 'Bowo').ok, true);
  assert.equal(room.addPlayer('p2', 'Luma').ok, true);
  assert.equal(room.addPlayer('p3', 'Extra').ok, false); // capped at 2

  assert.equal(room.applyPlayerInput('p1', { moveX: 1, moveY: 0, attack: true, dash: false }, 1000), true);
  assert.equal(room.applyPlayerInput('p1', { moveX: 1, moveY: 0, attack: false, dash: false }, 1005), false); // flood guard

  for (let i = 0; i < 40; i++) room.step(0.05);
  const snap = room.toSnapshot();
  assert.equal(snap.players.length, 2);
  assert.equal(snap.tick, 40);
  assert.ok(snap.players[0].x > 56);

  const caps = probeRuntimeCapabilities();
  assert.ok(caps.policyNote.includes('Policy Target'));
});

test('EditorSuite sanitizes bounds, paints/generates deterministic maps, and updates move FSM specs', () => {
  const def = createDefaultUnifiedEditorConfig();
  const sanitized = sanitizeUnifiedEditorConfig({
    physics: {
      ...def.physics,
      gravityScale: 99,
      jumpImpulse: Number.NaN,
      airDrag: -5
    },
    camera: {
      ...def.camera,
      fovDeg: 200,
      zoom: 0.1
    },
    character: {
      ...def.character,
      primaryColor: 'not-a-color'
    },
    audio: {
      ...def.audio,
      bpm: 999
    }
  });

  assert.equal(sanitized.physics.gravityScale, 2.5);
  assert.equal(sanitized.physics.jumpImpulse, def.physics.jumpImpulse);
  assert.equal(sanitized.physics.airDrag, 0.08);
  assert.equal(sanitized.camera.fovDeg, 95);
  assert.equal(sanitized.camera.zoom, 0.75);
  assert.equal(sanitized.character.primaryColor, def.character.primaryColor);
  assert.equal(sanitized.audio.bpm, 180);

  const painted = paintEditorMapCell(def, 3, 2, 2, 4);
  assert.equal(painted.map.cells[2 * 12 + 3], 2);
  assert.equal(painted.map.heights[2 * 12 + 3], 4);

  const genA = generateSeededEditorMap(def, 1234, 'storm');
  const genB = generateSeededEditorMap(def, 1234, 'storm');
  assert.deepEqual(genA.map.cells, genB.map.cells);
  assert.equal(genA.map.biome, 'storm');

  const updatedMove = updateMoveStateSpec(def, 'attack', { startupFrames: 4, activeFrames: 12, damage: 40 });
  assert.equal(updatedMove.moves.states.attack.damage, 40);
  assert.equal(computeMoveTotalFrames(updatedMove.moves.states.attack), 4 + 12 + def.moves.states.attack.recoveryFrames);
});

test('GameSimulation wires UnifiedEditorConfig customPlatforms, jumpImpulse, and doubleJumpEnabled at runtime', () => {
  const baseCfg = createDefaultUnifiedEditorConfig();
  const edited = paintEditorMapCell(
    {
      ...baseCfg,
      map: { ...baseCfg.map, customSolidEnabled: true },
      physics: { ...baseCfg.physics, jumpImpulse: 440 },
      moves: { ...baseCfg.moves, doubleJumpEnabled: true }
    },
    1,
    3,
    2,
    3
  );

  const world = GameSimulation.createLevelWorld(1, 'platformer', null, edited);
  assert.ok(world.customPlatforms.length >= 1);
  assert.equal(world.doubleJumpsLeft, 1);

  GameSimulation.stepGameWorld(
    world,
    {
      moveX: 0,
      moveY: 0,
      jumpPressed: true,
      jumpHeld: true,
      attackPressed: false,
      dashPressed: false,
      burstPressed: false,
      potionPressed: false
    },
    0.016,
    {
      physicsMode: 'Arcade',
      aiMode: 'off',
      speedMul: 1,
      gravityMul: 1,
      weather: 'Cerah',
      tier: 'mid',
      editorConfig: edited
    }
  );
  assert.ok(world.player.vy < -350);
});

test('MUNGIL v4 Pipeline validates fail-closed bounds, QA budgets, 12x8 map, and autoFixV4ProjectSpec repairs all errors', () => {
  const invalidSpec = {
    gameName: '<script>x</script>',
    activeGenreId: 'unknown_genre',
    renderMode: '2.5D' as const,
    physicsMode: 'Arcade' as const,
    styleId: 'pixel' as const,
    weather: 'Cerah' as const,
    cameraPreset: 'follow_3_4' as const,
    speed: 25,
    gravity: 4,
    hp: 1500,
    damage: 250,
    mapCells: [1, 2, 3],
    entitiesCount: 75,
    particlesCount: 120,
    jsonDepth: 7
  };

  const failRes = validateV4ProjectPipeline(invalidSpec);
  assert.equal(failRes.passed, false);
  assert.ok(failRes.errors.length >= 6);
  assert.equal(failRes.qaBudget.withinBudget, false);
  assert.equal(failRes.planSteps[6].status, 'blocked');

  const fixed = autoFixV4ProjectSpec(invalidSpec);
  const passRes = validateV4ProjectPipeline(fixed);
  assert.equal(passRes.passed, true);
  assert.equal(fixed.mapCells.length, 96);
  assert.ok(fixed.speed >= 1 && fixed.speed <= 15);
  assert.ok(fixed.gravity >= 0.2 && fixed.gravity <= 2);
  assert.ok(fixed.hp >= 1 && fixed.hp <= 999);
  assert.ok(fixed.damage >= 0 && fixed.damage <= 100);
  assert.equal(passRes.qaBudget.withinBudget, true);
  assert.equal(passRes.planSteps[6].status, 'ok');
});

test('MUNGIL v4 ImmutableSnapshotHistory enforces deep copy, undo/redo/rollback, 20-count cap, and 800KB memory cap', () => {
  const hist = new ImmutableSnapshotHistory<{ title: string; pad?: string }>(20, 800);
  const draft = { title: 'V1' };
  const s1 = hist.commit('Init', 'First', draft);
  draft.title = 'MutatedExternally';
  assert.equal(hist.list()[0].payload.title, 'V1'); // deep copy preserved

  for (let i = 2; i <= 24; i++) {
    hist.commit('Edit', `Step ${i}`, { title: `V${i}` });
  }
  assert.equal(hist.size(), 20); // max 20 snapshots

  assert.equal(hist.canUndo(), true);
  const prev = hist.undo();
  assert.ok(prev !== null);
  assert.equal(prev!.payload.title, 'V23');
  assert.equal(hist.canRedo(), true);
  const redone = hist.redo();
  assert.equal(redone!.payload.title, 'V24');

  const firstId = hist.list()[0].id;
  const rolled = hist.rollbackTo(firstId);
  assert.ok(rolled !== null && rolled.id !== s1.id);

  // Memory cap eviction: commit large ~250KB entries and verify total stays <= 800KB
  const bigHist = new ImmutableSnapshotHistory<{ blob: string }>(20, 800);
  const chunk = 'X'.repeat(250 * 1024);
  for (let i = 0; i < 6; i++) {
    bigHist.commit('Big', `Big ${i}`, { blob: chunk });
  }
  assert.ok(bigHist.totalBytes() <= 800 * 1024);
  assert.ok(bigHist.size() <= 3);

  bigHist.clear();
  assert.equal(bigHist.size(), 0);
});

test('MUNGIL v4 Quarantine import blocks >512KB, .html/.js/.exe, depth>5, non-allowlist keys, XSS, and sanitizes valid JSON', () => {
  assert.equal(
    quarantineInspectV4JsonImport({ name: 'index.html', rawText: '{"gameName":"Ok"}' }).status,
    'Ditolak'
  );
  assert.equal(
    quarantineInspectV4JsonImport({ name: 'hack.js', rawText: '{"gameName":"Ok"}' }).status,
    'Ditolak'
  );
  assert.equal(
    quarantineInspectV4JsonImport({ name: 'huge.json', rawText: JSON.stringify({ gameName: 'A'.repeat(530 * 1024) }) }).status,
    'Ditolak'
  );
  assert.equal(
    quarantineInspectV4JsonImport({ name: 'deep.json', rawText: '{"data":{"a":{"b":{"c":{"d":{"e":1}}}}}}' }).status,
    'Ditolak'
  );
  assert.equal(
    quarantineInspectV4JsonImport({ name: 'badkey.json', rawText: '{"evilSecretKey":"123"}' }).status,
    'Ditolak'
  );
  assert.equal(
    quarantineInspectV4JsonImport({ name: 'xss.json', rawText: '{"gameName":"<script>eval(1)</script>"}' }).status,
    'Ditolak'
  );

  const clean = quarantineInspectV4JsonImport({
    name: 'aman.json',
    mimeType: 'application/json',
    rawText: JSON.stringify({ gameName: 'Bowo "Lentera" > 1', activeGenreId: 'platformer', speedMul: 1.2 })
  });
  assert.equal(clean.status, 'Lolos');
  assert.equal(clean.accepted, true);
  assert.equal(clean.sanitizedData?.gameName, 'Bowo Lentera  1');
});

test('MUNGIL v4 Capability evaluation, strict multiplayer rate limiter (10/s), 16KB guard, 12-frame ring, and Local 2P Pong/Fighting work accurately', () => {
  const caps = probeRuntimeCapabilities();
  const report = evaluateCapabilitiesVsItelA70(caps);
  assert.ok(report.score >= 0 && report.score <= 100);
  assert.equal(report.checks.length, 10);
  assert.equal(report.recommendedFps, 30);

  assert.equal(validateStrictV4RoomCode('ab'), null);
  assert.equal(validateStrictV4RoomCode('TOOLONG7'), null);
  assert.equal(validateStrictV4RoomCode('mung1'), 'MUNG1');
  assert.equal(sanitizeV4PlayerName('<b>Bowo_99!</b>'), 'bBowo99b'.slice(0, 12));
  assert.equal(checkJsonMessageSize16Kb({ ok: true }).ok, true);
  assert.equal(checkJsonMessageSize16Kb({ big: 'Z'.repeat(18 * 1024) }).ok, false);

  const limiter = new TokenBucketRateLimiter(10, 1000);
  for (let i = 0; i < 10; i++) {
    assert.equal(limiter.tryConsume(1000).allowed, true);
  }
  const blocked = limiter.tryConsume(1000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.warning !== null);

  const ring = new FightingInputHistoryRing(12);
  for (let i = 1; i <= 15; i++) {
    ring.push({ tick: i, timestampMs: i * 16, moveX: 1, moveY: 0, attack: true, dash: false, jump: false });
  }
  assert.equal(ring.size(), 12);
  assert.equal(ring.list()[0].tick, 4);

  // Local 2P Pong + Fighting simulation checks
  const pongWorld = GameSimulation.createLevelWorld(1, null, 'pong');
  assert.equal(pongWorld.simKind, 'PONG');
  assert.ok(pongWorld.pongBall !== null && pongWorld.p2Player !== null);
  const startBallX = pongWorld.pongBall!.x;
  GameSimulation.stepGameWorld(
    pongWorld,
    {
      moveX: 0,
      moveY: 1,
      p2MoveY: -1,
      jumpPressed: false,
      jumpHeld: false,
      attackPressed: false,
      dashPressed: false,
      burstPressed: false
    },
    0.033,
    { physicsMode: 'Arcade', renderMode: '2D', weather: 'Cerah', practiceMode: false, speedMul: 1, gravityMul: 1, eventRules: [] },
    'off'
  );
  assert.notEqual(pongWorld.pongBall!.x, startBallX);

  const fightWorld = GameSimulation.createLevelWorld(1, null, 'fighting');
  fightWorld.local2pActive = true;
  assert.ok(fightWorld.p2Player !== null);
  fightWorld.p2Player!.x = fightWorld.player.x + 20;
  fightWorld.p2Player!.y = fightWorld.player.y;
  GameSimulation.stepGameWorld(
    fightWorld,
    {
      moveX: 0,
      moveY: 0,
      p2MoveX: -1,
      p2MoveY: 0,
      p2AttackPressed: true,
      jumpPressed: false,
      jumpHeld: false,
      attackPressed: true,
      dashPressed: false,
      burstPressed: false
    },
    0.033,
    { physicsMode: 'Arcade', renderMode: '2D', weather: 'Cerah', practiceMode: false, speedMul: 1, gravityMul: 1, eventRules: [] },
    'off'
  );
  assert.ok(fightWorld.p2Player!.hp < 100);
});

test('Merged Atlas Packer, SpriteAnimator (pingPong/loop), WebGL2 Batcher, FixedObjectPool, and ApmWatchdogProbe work reliably', () => {
  const packed = buildSpriteAtlas(
    [
      { id: 'hero_0', width: 16, height: 20 },
      { id: 'hero_1', width: 16, height: 20 },
      { id: 'moth_0', width: 16, height: 10 },
      { id: 'tile_grass', width: 32, height: 32 }
    ],
    { maxSize: 512, padding: 2 }
  );
  assert.equal(packed.ok, true);
  if (packed.ok) {
    assert.equal(packed.atlas.frames.length, 4);
    assert.equal(packed.atlas.pages.length, 1);
    assert.ok(packed.atlas.totalTextureBytes <= 4 * 1024 * 1024);
  }

  const clipRes = createSpriteAnimationClip(
    'walk_pingpong',
    [
      { frameId: 'f0', durationMs: 100 },
      { frameId: 'f1', durationMs: 100 },
      { frameId: 'f2', durationMs: 100 }
    ],
    { loop: true, pingPong: true }
  );
  assert.equal(clipRes.ok, true);
  if (clipRes.ok) {
    const anim = new SpriteAnimator();
    anim.play(clipRes.clip);
    assert.equal(anim.currentFrameId, 'f0');
    anim.update(0.11);
    assert.equal(anim.currentFrameId, 'f1');
    anim.update(0.11);
    assert.equal(anim.currentFrameId, 'f2');
    anim.update(0.11);
    assert.equal(anim.currentFrameId, 'f1');
  }

  const batch = buildWebGL2Batches([
    { layer: 2, textureId: 'actors', x: 0, y: 0, w: 16, h: 16 },
    { layer: 0, textureId: 'bg', x: 0, y: 0, w: 320, h: 240 },
    { layer: 2, textureId: 'actors', x: 32, y: 0, w: 16, h: 16 }
  ]);
  assert.equal(batch.drawCalls, 2);
  assert.equal(batch.passesMobileBudget, true);

  const pool = new FixedObjectPool(4, () => ({ v: 0 }), (it) => { it.v = 0; });
  const a = pool.obtain();
  a.v = 9;
  pool.free(a);
  const b = pool.obtain();
  assert.equal(b.v, 0);
  assert.equal(pool.hits, 1);

  const watchdog = new ApmWatchdogProbe(36, 48);
  watchdog.recordSample(18, 33);
  assert.equal(watchdog.getReport().status, 'healthy');
  watchdog.recordSample(40, 62);
  assert.equal(watchdog.getReport().status, 'warn');
  watchdog.recordSample(52, 65);
  assert.equal(watchdog.getReport().status, 'critical');
});

test('Merged glTF/GLB Preflight, homoglyph stripping, Base-36 Tile RLE, Sunda House Mesh/Biome, and KnowledgeBase pass safety checks', () => {
  const sundaMesh = MeshAndBlueprintGenerators.generateMesh3DFromPrompt(1, 'Rumah Adat Sunda Mistis', 'sunda_house');
  assert.equal(sundaMesh.budgetOk, true);
  assert.ok(sundaMesh.triangles.length > 0 && sundaMesh.triangles.length <= 800);

  const gltfValid = preflightGltfOrGlb(sundaMesh.gltfJson);
  assert.equal(gltfValid.valid, true);
  assert.equal(gltfValid.format, 'gltf');
  assert.ok(gltfValid.meshCount >= 1);

  const gltfBytes = new TextEncoder().encode(JSON.stringify({ asset: { version: '2.0' }, meshes: [{}] }));
  const pad = (4 - (gltfBytes.length % 4)) % 4;
  const totalLen = 12 + 8 + gltfBytes.length + pad;
  const glb = new Uint8Array(totalLen);
  const dv = new DataView(glb.buffer);
  glb[0] = 0x67; glb[1] = 0x6c; glb[2] = 0x54; glb[3] = 0x46;
  dv.setUint32(4, 2, true);
  dv.setUint32(8, totalLen, true);
  dv.setUint32(12, gltfBytes.length + pad, true);
  dv.setUint32(16, 0x4e4f534a, true);
  glb.set(gltfBytes, 20);
  for (let i = 0; i < pad; i++) glb[20 + gltfBytes.length + i] = 0x20;
  assert.equal(preflightGltfOrGlb(glb).valid, true);
  assert.equal(preflightGltfOrGlb(glb).format, 'glb');

  assert.equal(preflightGltfOrGlb(new Uint8Array([0x00, 0x01, 0x02, 0x03])).valid, false);
  assert.equal(preflightGltfOrGlb('{"asset":{"version":"2.0"},"__proto__":{"polluted":true}}').valid, false);
  assert.equal(preflightGltfOrGlb('{"asset":{"version":"2.0"},"accessors":[{"bufferView":99}],"bufferViews":[]}').valid, false);

  const homoglyphClean = quarantineInspectV4JsonImport({
    name: 'clean.json',
    rawText: '{"gameName":"Bowo\u200BLentera\uFEFF"}'
  });
  assert.equal(homoglyphClean.accepted, true);
  assert.equal(homoglyphClean.sanitizedData?.gameName, 'BowoLentera');

  const map96 = Array.from({ length: 96 }, (_, i) => (i >= 84 ? 1 : i % 19 === 0 ? 2 : 0));
  const packed = BytecodeVm.packTilesBase36(map96);
  assert.ok(packed.length < map96.length);
  assert.deepEqual(Array.from(BytecodeVm.unpackTilesBase36(packed, 96)), map96);

  const sundaWorld = generateWorldVariation(99, 'haunted sundanese bamboo village with sumur batu');
  assert.equal(sundaWorld.biome, 'haunted-sunda');
  assert.ok(['bamboo-bilik', 'julang-ngapak-roof', 'stone-candi', 'sumur-batu'].includes(sundaWorld.tileSet));
  assert.ok(sundaWorld.landmarks.length >= 1);

  assert.ok(SharedKnowledgeBase.search('itel').length >= 1);
  const customKb = new AgentKnowledgeBase({ maxEntries: 4, maxBytes: 4096 });
  assert.equal(
    customKb.add({
      id: 'bad_url',
      kind: 'fact',
      title: 'Test',
      content: 'Body',
      tags: ['test'],
      sourceUrl: 'javascript:alert(1)',
      confidence: 0.9,
      createdAt: 1,
      updatedAt: 1
    }).ok,
    false
  );
  assert.equal(
    customKb.add({
      id: 'good_entry',
      kind: 'pattern',
      title: 'Zero-GC Pool',
      content: 'Preallocate slots cleanly.',
      tags: ['perf'],
      sourceUrl: 'https://example.com/perf',
      confidence: 0.9,
      createdAt: 1,
      updatedAt: 2
    }).ok,
    true
  );
});

test('GameSimulation spawns FloaterPool & LightPool entries, decays trauma, and applies asymmetric downward gravity', () => {
  const world = GameSimulation.createLevelWorld(1, null, 'platformer');
  const cfg = {
    physicsMode: 'Arcade' as const,
    renderMode: '2.5D' as const,
    weather: 'Cerah' as const,
    practiceMode: false,
    speedMul: 1,
    gravityMul: 1,
    eventRules: []
  };

  const coin = world.coins[0];
  world.player.x = coin.x - world.player.w * 0.5;
  world.player.y = coin.y - world.player.h * 0.5;
  world.player.grounded = true;
  GameSimulation.stepGameWorld(
    world,
    { moveX: 0, moveY: 0, jumpPressed: false, jumpHeld: false, attackPressed: false, dashPressed: false, burstPressed: false },
    0.016,
    cfg,
    'off'
  );
  assert.ok(world.floaters.activeCount() >= 1);
  assert.ok(world.lights.count >= 2);

  world.player.energy = 100;
  GameSimulation.stepGameWorld(
    world,
    { moveX: 0, moveY: 0, jumpPressed: false, jumpHeld: false, attackPressed: false, dashPressed: false, burstPressed: true },
    0.016,
    cfg,
    'off'
  );
  const peakTrauma = world.trauma;
  assert.ok(peakTrauma > 0.3);
  GameSimulation.stepGameWorld(
    world,
    { moveX: 0, moveY: 0, jumpPressed: false, jumpHeld: false, attackPressed: false, dashPressed: false, burstPressed: false },
    0.03,
    cfg,
    'off'
  );
  assert.ok(world.trauma < peakTrauma);

  world.player.grounded = false;
  world.player.y = 120;
  world.player.vy = -100;
  GameSimulation.stepGameWorld(
    world,
    { moveX: 0, moveY: 0, jumpPressed: false, jumpHeld: true, attackPressed: false, dashPressed: false, burstPressed: false },
    0.02,
    cfg,
    'off'
  );
  const riseDv = world.player.vy - -100;

  world.player.y = 120;
  world.player.vy = 100;
  GameSimulation.stepGameWorld(
    world,
    { moveX: 0, moveY: 0, jumpPressed: false, jumpHeld: true, attackPressed: false, dashPressed: false, burstPressed: false },
    0.02,
    cfg,
    'off'
  );
  const fallDv = world.player.vy - 100;
  assert.ok(fallDv > riseDv * 1.3);
});

test('Merged cross-repo modules: prompt palette boundaries, LiteMber auto-tiling, RUN77 NPC queue/scheduler, racing facade, and SectIdle formatter', () => {
  // Mungil-engine-prompt-: whole-word boundary matches prevent substring collisions ("es" inside "heroes", "api" inside "rapid")
  assert.equal(getPromptPaletteTheme('heroes in rapid transit'), null);
  assert.equal(getPromptPaletteTheme('api naga membara'), 'fire');
  assert.equal(getPromptPaletteTheme('frost cavern'), 'ice');
  assert.equal(getPromptPaletteTheme('hutan rimba'), 'forest');
  assert.equal(getPromptPaletteTheme('obsidian void'), 'void');
  const firePalette = generatePaletteHarmonyFromPrompt(42, 'api naga', 'cyberpunk');
  assert.equal(firePalette.theme, 'fire');
  assert.match(firePalette.primary, /^#[0-9a-f]{6}$/);

  // LiteMber: 4-bit cardinal auto-tile mask (N=1, E=2, S=4, W=8)
  const tileGrid = [
    '#####',
    '#...#',
    '#.#.#',
    '#...#',
    '#####'
  ];
  const centerPillar = computeCardinalAutoTileMask(tileGrid, 2, 2, '#');
  assert.equal(centerPillar.mask, 0);
  assert.equal(centerPillar.topEdgeHighlight, true);
  assert.equal(centerPillar.leftBorder, true);
  const topLeftCorner = computeCardinalAutoTileMask(tileGrid, 0, 0, '#');
  assert.equal(topLeftCorner.mask, 2 | 4); // East + South
  assert.equal(topLeftCorner.topEdgeHighlight, true);
  assert.equal(topLeftCorner.rightBorder, false);

  // MungilEngine RUN77 + b4da011 + 228ec27: bounded queue overflow rejection & bounded NPC scheduler
  const queue = new NpcWorldCommandQueue(2);
  assert.equal(
    queue.offer({ npcId: 'guard_1', kind: 'PATROL', targetEntity: -1, priority: 30, decisionTick: 1, reasonCode: 'patrol' }),
    true
  );
  assert.equal(
    queue.offer({ npcId: 'bad\u0007', kind: 'PATROL', targetEntity: -1, priority: 30, decisionTick: 1, reasonCode: 'patrol' }),
    false
  );
  assert.equal(
    queue.offer({ npcId: 'guard_2', kind: 'GUARD', targetEntity: 2, priority: 50, decisionTick: 2, reasonCode: 'guard' }),
    true
  );
  assert.equal(
    queue.offer({ npcId: 'guard_3', kind: 'ATTACK', targetEntity: 9, priority: 80, decisionTick: 3, reasonCode: 'overflow' }),
    false
  );
  assert.equal(queue.rejectedCount, 2);
  assert.equal(queue.drain(1)[0].npcId, 'guard_1');

  const manyAgents = Array.from({ length: 120 }, (_, i) => ({
    npcId: `npc_${i}`,
    hp: i === 0 ? 15 : 100,
    maxHp: 100,
    homeAnchor: 777 + i,
    threatEntity: i === 1 ? 5 : -1,
    allyEntity: -1
  }));
  const schedStep = stepBoundedNpcScheduler(manyAgents, 0, 999, 12);
  assert.equal(schedStep.visitedCount, 64); // hard tick cap
  assert.equal(schedStep.commands[0].kind, 'FLEE');
  assert.equal(schedStep.commands[0].targetEntity, 777);
  assert.equal(schedStep.commands[1].kind, 'ATTACK');

  // Mungil-Engine-v Phase A Racing facade on GameSimulation
  const raceContract = createRacingContract(77, { laps: 2, handling: 'arcade' });
  const raceRuntime = GameSimulation.createRacingRuntime(raceContract);
  const substeps = GameSimulation.stepRacingRuntime(raceRuntime, 0.1, {
    throttle: 1,
    brake: 0,
    steer: 0,
    handbrake: false
  });
  assert.ok(substeps >= 1);
  assert.ok(raceRuntime.vehicle.speedMps > 0);
  GameSimulation.resetRacingRuntime(raceRuntime);
  assert.equal(raceRuntime.vehicle.speedMps, 0);

  // SectIdle compact zero-alloc formatter
  assert.equal(formatCompactScore(420), '420');
  assert.equal(formatCompactScore(12_345), '12,345');
  assert.equal(formatCompactScore(2_500_000), '2.5M');
  assert.equal(formatCompactScore(-1500), '-1,500');
  assert.equal(formatCompactScore(Number.NaN), '0');
});

test('GameSimulation materializes RUN48 worldVariation with exclusions and runs Hybrid Racing telemetry + HTML5 export', () => {
  const forestForge = AiMcpAgent.runMultiAgentGameForge('2D forest dungeon tanpa musuh');
  assert.equal(forestForge.blueprint.worldVariation.biome, 'forest');
  assert.equal(forestForge.blueprint.prefabs.some((p) => p.kind === 'enemy'), false);

  const worldForest = GameSimulation.createLevelWorld(1, null, 'platformer', undefined, {
    worldVariation: forestForge.blueprint.worldVariation,
    excludeEnemies: true,
    excludePickups: false
  });
  assert.equal(worldForest.enemies.length, 0);
  assert.ok(worldForest.def.platforms.length >= 1);
  assert.equal(worldForest.worldVariation?.biome, 'forest');

  const raceForge = AiMcpAgent.runMultiAgentGameForge('Buat game balap motor simulasi di pegunungan 3 km, 2 putaran, 2 lawan AI, kamera kokpit');
  assert.equal(raceForge.blueprint.genreId, 'racing');
  assert.ok(raceForge.blueprint.racingContract);

  const raceWorld = GameSimulation.createLevelWorld(1, null, 'racing', undefined, {
    racingContract: raceForge.blueprint.racingContract
  });
  assert.ok(raceWorld.racingRuntime);
  assert.equal(raceWorld.racingRuntime?.vehicleClass, 'motorcycle');
  assert.equal(raceWorld.racingRuntime?.camera, 'cockpit');
  assert.equal(raceWorld.racingRuntime?.aiRivals.length, 2);

  for (let i = 0; i < 45; i++) {
    GameSimulation.stepGameWorld(
      raceWorld,
      {
        moveX: 0,
        moveY: -1,
        jumpPressed: false,
        jumpHeld: false,
        attackPressed: false,
        dashPressed: true,
        burstPressed: false
      },
      0.02,
      { physicsMode: 'Arcade', renderMode: '2.5D', weather: 'Cerah', practiceMode: false, speedMul: 1, gravityMul: 1, eventRules: [] },
      'off'
    );
  }
  const hudSnap = GameSimulation.toHudSnapshot(raceWorld, 60, 1, 'off');
  assert.ok((hudSnap.speedKmh ?? 0) > 15);
  assert.ok((raceWorld.racingRuntime?.totalDistanceM ?? 0) > 1);
  assert.equal(hudSnap.raceCamera, 'cockpit');
  assert.equal(hudSnap.raceTotalLaps, 2);

  const racingHtml = Generators.buildStandalonePlayableHtml({
    title: 'Mountain Moto',
    genreId: 'racing',
    stylePalette: ['#0b1221', '#38bdf8', '#34d399'],
    level: 1,
    bytecodeSrc: 'SET 1\nEND',
    racingContract: raceForge.blueprint.racingContract
  });
  assert.ok(racingHtml.includes('NITRO'));
  assert.ok(racingHtml.includes('LAP 1'));

  const seededHtml = Generators.buildStandalonePlayableHtml({
    title: 'Forest Dungeon',
    genreId: 'platformer',
    stylePalette: ['#0b1221', '#38bdf8', '#34d399'],
    level: 1,
    bytecodeSrc: 'SET 1\nEND',
    worldVariation: forestForge.blueprint.worldVariation
  });
  assert.ok(seededHtml.includes('wPlats'));
  assert.ok(seededHtml.includes('forest'));
});

test('Security PoC Verification: Homoglyph XSS quarantine, Prototype Pollution, RLE Bomb, WS Origin & Host Reset', () => {
  // 1. Homoglyph / zero-width obfuscated script tag & constructor key injection blocked pre-sanitization
  const homoglyphJson = '{"title":"Bad\\u200B<scr\\u200Bipt>alert(1)</script>","speed":5}';
  const v4Reject = quarantineInspectV4JsonImport(homoglyphJson, 'bad.json', 256);
  assert.equal(v4Reject.accepted, false);

  const constructorPollute = '{"constructor":{"prototype":{"pwned":true}},"title":"ok"}';
  const constructorReject = quarantineInspectV4JsonImport(constructorPollute, 'bad.json', 256);
  assert.equal(constructorReject.accepted, false);

  const assetHomoglyph = quarantineValidateAssetImport({
    filename: 'sprite.json',
    mimeType: 'application/json',
    byteLength: 120,
    content: '{"name":"<i\\u00ADframe src=x>"}'
  });
  assert.equal(assetHomoglyph.accepted, false);

  // 2. Prototype pollution stripped in StorageRepository save migration
  const pollutedSave = JSON.stringify({
    version: 2,
    unlockedLevel: 2,
    __proto__: { polluted: true },
    constructor: { prototype: { hacked: true } },
    player: { hp: 80, speed: 5 }
  });
  const migrated = StorageRepository.parseAndMigrateSave(pollutedSave);
  assert.ok(migrated);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(({} as Record<string, unknown>).hacked, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(migrated, 'constructor'), false);

  // 3. RLE decompression bomb rejected before allocating multi-megabyte string
  const bombPairs = new Uint8Array(5 + 20 * 2);
  bombPairs.set([0x4d, 0x50, 0x41, 0x4b, 0x37], 0); // "MPAK7"
  for (let p = 0; p < 20; p++) {
    bombPairs[5 + p * 2] = 255;
    bombPairs[5 + p * 2 + 1] = 0x41;
  }
  assert.equal(BytecodeVm.unpackRleBytes(bombPairs, 4096), '');

  // 4. WebSocket cross-origin enforcement (dev & prod) + host-only room reset
  assert.equal(isAllowedWebSocketOrigin('https://evil.example', 'localhost:3000', false), false);
  assert.equal(isAllowedWebSocketOrigin('http://localhost:3000', 'localhost:3000', false), true);
  assert.equal(isAllowedWebSocketOrigin(undefined, 'localhost:3000', true), false);
  assert.equal(isAllowedWebSocketOrigin(undefined, 'localhost:3000', false), true);

  const room = new MultiplayerRoomSim('ABCD', 4);
  assert.equal(room.addPlayer('p1', 'HostOne').ok, true);
  assert.equal(room.addPlayer('p2', 'GuestTwo').ok, true);
  assert.equal(room.getHostId(), 'p1');

  // Non-host reset denied
  const guestDeny = room.requestResetRound('p2', 1100);
  assert.equal(guestDeny.ok, false);
  // Host reset allowed, then cooldown enforced
  const hostOk = room.requestResetRound('p1', 1100);
  assert.equal(hostOk.ok, true);
  const cooldownDeny = room.requestResetRound('p1', 1200);
  assert.equal(cooldownDeny.ok, false);
  // Host migration on disconnect
  room.removePlayer('p1');
  assert.equal(room.getHostId(), 'p2');
  assert.equal(room.requestResetRound('p2', 3000).ok, true);
});

test('Bytecode VM upgrades: assembly labels, subroutines, fixed-point QMUL, MBC1 binary pack & 3D culling + Multi-Genre Exports', () => {
  // 1. Assembly labels, CALL/RET, DIV/MOD/QMUL, JNZ, and zero-divide guard
  const asm = [
    'SET 6',
    'CALL DOUBLE_IT',
    'DIV 0',
    'JNZ DONE',
    'SET 99',
    'DONE:',
    'END',
    'DOUBLE_IT:',
    'ADD 6',
    'RET'
  ].join('\n');
  const compiled = BytecodeVm.compileBytecode(asm);
  assert.equal(compiled.errors.length, 0);
  const run = BytecodeVm.runBytecodeVm(compiled.instructions);
  assert.equal(run.halted, true);
  // DIV 0 safely zeros R0 (no NaN/Infinity), so JNZ DONE does not branch and SET 99 executes
  assert.equal(run.registers[0], 99);

  const callBranch = BytecodeVm.compileBytecode('SET 6\nCALL DOUBLE_IT\nJNZ DONE\nSET 99\nDONE:\nEND\nDOUBLE_IT:\nADD 6\nRET');
  assert.equal(callBranch.errors.length, 0);
  assert.equal(BytecodeVm.runBytecodeVm(callBranch.instructions).registers[0], 12);

  const qmulProg = BytecodeVm.compileBytecode('SET 10\nQMUL 128\nEND'); // 128/256 = 0.5 -> 5
  assert.equal(qmulProg.errors.length, 0);
  assert.equal(BytecodeVm.runBytecodeVm(qmulProg.instructions).registers[0], 5);

  // MBC1 Binary encode + tamper verification
  const bin = BytecodeVm.encodeBinaryProgram(qmulProg.instructions);
  const decoded = BytecodeVm.decodeBinaryProgram(bin);
  assert.ok(decoded.valid);
  assert.deepEqual(Array.from(decoded.instructions), qmulProg.instructions);
  bin[bin.length - 1] ^= 0xff;
  assert.equal(BytecodeVm.decodeBinaryProgram(bin).valid, false);

  // 2. QolbuSpace3D X/Y NDC frustum culling & zero-GC reuse
  const space3d = new QolbuSpace3D('fps_raycast', 16 / 9, 8);
  space3d.setEntity(0, 0, 1.65, -8);    // centered ahead -> visible
  space3d.setEntity(1, 50, 1.65, -8);   // far off-screen X -> culled by NDC check
  space3d.setEntity(2, 0, 1.65, 5);     // behind camera -> culled
  const stats = space3d.updateAll(360, 640);
  assert.equal(stats.visible, 1);
  assert.equal(stats.culled, 2);
  assert.ok(space3d.lodLevel[0] >= 0);
  assert.equal(space3d.lodLevel[1], -1);
  assert.equal(QolbuSpace3DMath.screenSignedArea2D(0, 0, 10, 0, 0, 10), 100);

  // 3. Multi-genre standalone exports + CSS hex palette sanitization
  const shooterHtml = Generators.buildStandalonePlayableHtml({
    title: 'Star Guard',
    genreId: 'shooter',
    stylePalette: ['#0b1221', 'red;behavior:url(bad)', '#34d399'],
    level: 1,
    bytecodeSrc: 'SET 1\nEND'
  });
  assert.ok(!shooterHtml.includes('behavior:url(bad)'));
  assert.ok(shooterHtml.includes('"mode":"shooter"'));
  assert.ok(shooterHtml.includes('FIRE'));

  const rpgHtml = Generators.buildStandalonePlayableHtml({
    title: 'Sunda Quest',
    genreId: 'rpg',
    stylePalette: ['#0b1221', '#38bdf8'],
    level: 1,
    bytecodeSrc: 'SET 1\nEND'
  });
  assert.ok(rpgHtml.includes('"mode":"topdown"'));

  const fighterHtml = Generators.buildStandalonePlayableHtml({
    title: 'Garuda Duel',
    genreId: 'fighting',
    stylePalette: ['#0b1221', '#38bdf8'],
    level: 1,
    bytecodeSrc: 'SET 1\nEND'
  });
  assert.ok(fighterHtml.includes('"mode":"fighting"'));
  assert.ok(fighterHtml.includes('STRIKE'));

  const rhythmHtml = Generators.buildStandalonePlayableHtml({
    title: 'Gamelan Beat',
    genreId: 'rhythm',
    stylePalette: ['#0b1221', '#38bdf8'],
    level: 1,
    bytecodeSrc: 'SET 1\nEND'
  });
  assert.ok(rhythmHtml.includes('"mode":"rhythm"'));
  assert.ok(rhythmHtml.includes('HIT'));
});





