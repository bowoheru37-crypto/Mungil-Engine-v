import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshAndBlueprintGenerators } from './meshAndBlueprintGenerators';

test('procedural mesh export contains valid glTF 2.0 geometry accessors and buffer', () => {
  const mesh = MeshAndBlueprintGenerators.generateMesh3DFromPrompt(42, 'low-poly guardian');
  const gltf = JSON.parse(mesh.gltfJson) as {
    asset: { version: string };
    meshes: Array<{ primitives: Array<{ attributes: { POSITION: number }; indices: number; mode: number }> }>;
    buffers: Array<{ byteLength: number; uri: string }>;
    bufferViews: Array<{ byteOffset: number; byteLength: number; target: number }>;
    accessors: Array<{ componentType: number; count: number; type: string }>;
  };

  assert.equal(gltf.asset.version, '2.0');
  assert.equal(gltf.meshes[0].primitives[0].attributes.POSITION, 0);
  assert.equal(gltf.meshes[0].primitives[0].indices, 1);
  assert.equal(gltf.meshes[0].primitives[0].mode, 4);
  assert.equal(gltf.accessors[0].componentType, 5126);
  assert.equal(gltf.accessors[0].type, 'VEC3');
  assert.equal(gltf.accessors[0].count, mesh.vertices.length);
  assert.equal(gltf.accessors[1].componentType, 5123);
  assert.equal(gltf.accessors[1].count, mesh.triangles.length * 3);
  assert.equal(gltf.buffers[0].uri.startsWith('data:application/octet-stream;base64,'), true);
  const encoded = gltf.buffers[0].uri.split(',')[1];
  assert.equal(Buffer.from(encoded, 'base64').byteLength, gltf.buffers[0].byteLength);
  assert.equal(gltf.bufferViews[0].byteLength + gltf.bufferViews[1].byteLength, gltf.buffers[0].byteLength);
});
