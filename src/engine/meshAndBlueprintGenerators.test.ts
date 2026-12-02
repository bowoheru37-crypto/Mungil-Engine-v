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
