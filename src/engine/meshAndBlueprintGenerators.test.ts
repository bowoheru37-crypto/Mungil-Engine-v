import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshAndBlueprintGenerators } from './meshAndBlueprintGenerators';

test('procedural mesh export contains valid glTF 2.0 geometry accessors and buffer', () => {
  const mesh = MeshAndBlueprintGenerators.generateMesh3DFromPrompt(42, 'low-poly guardian');
  const gltf = JSON.parse(mesh.gltfJson) as {
    asset: { version: string };
    meshes: Array<{ primitives: Array<{ attributes: { POSITION: number; NORMAL: number }; indices: number; mode: number }> }>;
    buffers: Array<{ byteLength: number; uri: string }>;
    bufferViews: Array<{ byteOffset: number; byteLength: number; target: number }>;
    accessors: Array<{ componentType: number; count: number; type: string }>;
  };
  assert.equal(gltf.asset.version, '2.0');
  assert.equal(gltf.meshes[0].primitives[0].attributes.POSITION, 0);
  assert.equal(gltf.meshes[0].primitives[0].attributes.NORMAL, 1);
  assert.equal(gltf.meshes[0].primitives[0].indices, 2);
  assert.equal(gltf.meshes[0].primitives[0].mode, 4);
  assert.equal(gltf.accessors[0].componentType, 5126);
  assert.equal(gltf.accessors[0].type, 'VEC3');
  assert.equal(gltf.accessors[0].count, mesh.vertices.length);
  assert.equal(gltf.accessors[1].componentType, 5126);
  assert.equal(gltf.accessors[1].type, 'VEC3');
  assert.equal(gltf.accessors[2].componentType, 5123);
  assert.equal(gltf.accessors[2].count, mesh.triangles.length * 3);
  assert.equal(gltf.buffers[0].uri.startsWith('data:application/octet-stream;base64,'), true);
  const encoded = gltf.buffers[0].uri.split(',')[1];
  assert.equal(Buffer.from(encoded, 'base64').byteLength, gltf.buffers[0].byteLength);
  assert.equal(gltf.bufferViews.reduce((sum, view) => sum + view.byteLength, 0), gltf.buffers[0].byteLength);
});

test('negative prompt clauses do not become positive render, camera, style, weather or physics requirements', () => {
  const blueprint = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(
    123,
    '2D platformer, not 3D, not isometric, no rain, no cyberpunk, no realistic physics; voxel art is not used'
  );
  assert.equal(blueprint.renderMode, '2D');
  assert.notEqual(blueprint.hybridMode, 'real_3d_lowpoly');
  assert.notEqual(blueprint.hybridMode, 'isometric_painter');
  assert.notEqual(blueprint.cameraPreset, 'iso_fixed');
  assert.equal(blueprint.weather, 'Cerah');
  assert.notEqual(blueprint.physicsMode, 'Realistic');
  assert.equal(blueprint.styleId, 'pixel');
});

test('explicit 2.5D and 3D dimensions are not confused', () => {
  const twoFiveD = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(1, '2.5D racing game');
  const threeD = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(2, '3D third-person adventure');
  const contrast = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(3, 'not 3D but 2D platformer');
  assert.equal(twoFiveD.renderMode, '2.5D');
  assert.equal(twoFiveD.hybridMode, 'mode7_voxel');
  assert.equal(threeD.renderMode, '3D-Stack');
  assert.equal(threeD.hybridMode, 'real_3d_lowpoly');
  assert.equal(contrast.renderMode, '2D');
  assert.equal(contrast.perspective, '2d_side_h');
  assert.notEqual(contrast.hybridMode, 'real_3d_lowpoly');
});

test('negative genre keywords do not force an unrelated engine pattern', () => {
  assert.equal(MeshAndBlueprintGenerators.detectEnginePatternFromPrompt('not RPG, use a 2D platformer'), 'godot');
});

test('same prompt produces seed-driven blueprint variations and explicit seeds remain reproducible', () => {
  const prompt = '2D action adventure with a guardian, relics and three chapters';
  const first = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(12345, prompt);
  const repeated = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(12345, prompt);
  const alternate = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(54321, prompt);

  assert.deepEqual(first, repeated);
  assert.notDeepEqual(first.prefabs, alternate.prefabs);
  assert.notDeepEqual(first.levelQuests, alternate.levelQuests);
  assert.notDeepEqual(first.rules, alternate.rules);
  assert.notDeepEqual(
    {
      map: first.mapLayoutId, tiles: first.tileSetId, music: first.musicMoodId,
      hud: first.hudPresetId, controls: first.controlPresetId, mechanics: first.mechanicProfileId
    },
    {
      map: alternate.mapLayoutId, tiles: alternate.tileSetId, music: alternate.musicMoodId,
      hud: alternate.hudPresetId, controls: alternate.controlPresetId, mechanics: alternate.mechanicProfileId
    }
  );
  assert.ok(first.mapLayoutId && first.tileSetId && first.musicMoodId);
  assert.ok(first.hudPresetId && first.controlPresetId && first.mechanicProfileId);
  assert.equal(first.prefabs.length, 3);
  assert.equal(first.prefabs[0].role, 'player');
  assert.equal(first.prefabs[1].role, 'enemy');
  assert.equal(first.prefabs[2].role, 'pickup');
  assert.ok(first.prefabs.every((prefab) => Number.isFinite(prefab.triCount) && prefab.triCount > 0));
});

test('explicit protagonist name in the prompt is not replaced by procedural archetype selection', () => {
  const blueprint = MeshAndBlueprintGenerators.generateCompleteGameBlueprint(
    54321,
    '2D action game starring Bowo'
  );
  assert.equal(blueprint.prefabs[0].name, 'Bowo Guardian');
});
