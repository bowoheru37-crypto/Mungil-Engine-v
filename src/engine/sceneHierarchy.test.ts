import test from 'node:test';
import assert from 'node:assert/strict';
import { SceneHierarchy } from './sceneHierarchy';

test('SceneHierarchy propagates transforms through nested descendants', () => {
  const initial = SceneHierarchy.createDefaultSceneEntities();
  const [grouped, containerId] = SceneHierarchy.groupEntitiesIntoContainer(
    initial,
    ['ent_luma', 'ent_enemy_1']
  );
  assert.ok(containerId);

  const luma = grouped.find((node) => node.id === 'ent_luma');
  assert.ok(luma);
  const grandchild = {
    ...luma,
    id: 'nested_transform_test',
    name: 'Nested transform test',
    parentId: luma.id,
    children: [],
    localX: 12,
    localY: 6,
    localScaleX: 1,
    localScaleY: 1,
    localRotationDeg: 0,
    x: luma.x + 12,
    y: luma.y + 6
  };
  const withGrandchild = grouped.map((node) =>
    node.id === luma.id ? { ...node, children: [...node.children, grandchild.id] } : node
  );
  withGrandchild.push(grandchild);

  const container = withGrandchild.find((node) => node.id === containerId);
  assert.ok(container);
  const moved = SceneHierarchy.updateEntityTransform(withGrandchild, containerId, {
    newX: container.x + 20,
    newY: container.y + 10,
    newScaleX: 1.5,
    newScaleY: 1.25,
    newRotDeg: 35
  });

  const movedLuma = moved.find((node) => node.id === luma.id);
  const movedGrandchild = moved.find((node) => node.id === grandchild.id);
  assert.ok(movedLuma);
  assert.ok(movedGrandchild);
  const rad = (movedLuma.rotationDeg * Math.PI) / 180;
  const sx = grandchild.localX * movedLuma.scaleX;
  const sy = grandchild.localY * movedLuma.scaleY;
  const expectedX = movedLuma.x + sx * Math.cos(rad) - sy * Math.sin(rad);
  const expectedY = movedLuma.y + sx * Math.sin(rad) + sy * Math.cos(rad);
  assert.ok(Math.abs(movedGrandchild.x - expectedX) < 1e-6);
  assert.ok(Math.abs(movedGrandchild.y - expectedY) < 1e-6);
});

test('SceneHierarchy ignores non-finite transform edits', () => {
  const entities = SceneHierarchy.createDefaultSceneEntities();
  const before = entities.find((node) => node.id === 'ent_bowo');
  assert.ok(before);

  const after = SceneHierarchy.updateEntityTransform(entities, before.id, {
    newX: Number.NaN,
    newY: Number.POSITIVE_INFINITY,
    newScaleX: Number.NaN,
    newScaleY: Number.NEGATIVE_INFINITY,
    newRotDeg: Number.NaN
  });
  const unchanged = after.find((node) => node.id === before.id);
  assert.ok(unchanged);
  assert.equal(unchanged.x, before.x);
  assert.equal(unchanged.y, before.y);
  assert.equal(unchanged.scaleX, before.scaleX);
  assert.equal(unchanged.scaleY, before.scaleY);
  assert.equal(unchanged.rotationDeg, before.rotationDeg);
});


test('SceneHierarchy preserves off-canvas child world transforms', () => {
  const initial = SceneHierarchy.createDefaultSceneEntities();
  const [grouped, containerId] = SceneHierarchy.groupEntitiesIntoContainer(
    initial,
    ['ent_luma', 'ent_enemy_1']
  );
  assert.ok(containerId);
  const container = grouped.find((node) => node.id === containerId);
  assert.ok(container);

  const moved = SceneHierarchy.updateEntityTransform(grouped, containerId, {
    newX: 350,
    newY: container.y
  });
  const enemy = moved.find((node) => node.id === 'ent_enemy_1');
  assert.ok(enemy);
  assert.ok(enemy.x > 350);
  assert.equal(enemy.x, 350 + enemy.localX);
});

test('SceneHierarchy terminates safely on malformed cyclic parent links', () => {
  const entities = SceneHierarchy.createDefaultSceneEntities().map((node) => {
    if (node.id === 'ent_bowo') return { ...node, parentId: 'ent_luma' };
    if (node.id === 'ent_luma') return { ...node, parentId: 'ent_bowo', localRotationDeg: Number.MAX_VALUE };
    return node;
  });

  const updated = SceneHierarchy.updateEntityTransform(entities, 'ent_bowo', {
    newX: 120,
    newY: 140,
    newRotDeg: Number.MAX_VALUE
  });

  assert.equal(updated.length, entities.length);
  for (const node of updated) {
    assert.ok(Number.isFinite(node.x));
    assert.ok(Number.isFinite(node.y));
    assert.ok(Number.isFinite(node.scaleX));
    assert.ok(Number.isFinite(node.scaleY));
    assert.ok(Number.isFinite(node.rotationDeg));
  }
});
