import test from 'node:test';
import assert from 'node:assert/strict';
import { groupMembers, applyGroupState, isOutlinerSelectable } from '../outlinerModel.js';

function item(groupId = null) {
  return { visible: true, userData: { outlinerGroupId: groupId, outlinerVisible: true } };
}

test('groups contain only explicitly assigned objects', () => {
  const a = item('g1'), b = item('g1'), c = item('g2');
  assert.deepEqual(groupMembers([a, b, c], 'g1'), [a, b]);
});

test('hiding a group hides its members without changing their own visibility setting', () => {
  const a = item('g1'), b = item('g1');
  applyGroupState({ id: 'g1', visible: false, locked: false }, [a, b]);
  assert.equal(a.visible, false);
  assert.equal(b.visible, false);
  assert.equal(a.userData.outlinerVisible, true);
  applyGroupState({ id: 'g1', visible: true, locked: false }, [a, b]);
  assert.equal(a.visible, true);
});

test('locking a group blocks selection but does not hide its objects', () => {
  const a = item('g1');
  applyGroupState({ id: 'g1', visible: true, locked: true }, [a]);
  assert.equal(a.visible, true);
  assert.equal(isOutlinerSelectable(a), false);
});

test('a hidden or individually locked object cannot be selected', () => {
  const a = item();
  assert.equal(isOutlinerSelectable(a), true);
  a.visible = false;
  assert.equal(isOutlinerSelectable(a), false);
  a.visible = true;
  a.userData.outlinerLocked = true;
  assert.equal(isOutlinerSelectable(a), false);
});

test('groups can form a recursive hierarchy and expose descendants', async () => {
  const { groupChildren, groupDescendantIds } = await import('../outlinerModel.js');
  const groups = [
    { id: 'root', parentId: null },
    { id: 'child', parentId: 'root' },
    { id: 'grandchild', parentId: 'child' },
    { id: 'other', parentId: null },
  ];
  assert.deepEqual(groupChildren(groups, null).map(group => group.id), ['root', 'other']);
  assert.deepEqual([...groupDescendantIds(groups, 'root')], ['root', 'child', 'grandchild']);
});

test('parent visibility and lock are inherited by nested group objects', async () => {
  const { applyHierarchyState } = await import('../outlinerModel.js');
  const groups = [
    { id: 'root', parentId: null, visible: false, locked: false },
    { id: 'child', parentId: 'root', visible: true, locked: true },
  ];
  const nested = item('child');
  applyHierarchyState(groups, [nested]);
  assert.equal(nested.visible, false);
  assert.equal(nested.userData.outlinerGroupHidden, true);
  assert.equal(nested.userData.outlinerGroupLocked, true);
  groups[0].visible = true;
  applyHierarchyState(groups, [nested]);
  assert.equal(nested.visible, true);
  assert.equal(nested.userData.outlinerGroupLocked, true);
});

test('Hybrid Layers UI supports empty groups and full-tree drag/drop', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('../objectPanel.js', import.meta.url), 'utf8');
  assert.match(source, /function createGroup\(\)[\s\S]*?layer\.groups \?\?= \[\]/);
  assert.match(source, /function movePayload\([\s\S]*?moving\.parentId = targetGroupId/);
  assert.match(source, /setDropTarget\(row, payload => movePayload/);
  assert.match(source, /kind: 'layer-root'/);
  assert.match(source, /outliner-layer-root-drop/);
  assert.match(source, /Project root is a valid destination for layers only/);
  assert.match(source, /destinationLayer\.group\.attach\(object\)/);
  assert.match(source, /moving\.parentId = null/);
  assert.match(source, /const roots = globals\.layers\.filter/);
});

test('nested layers persist their parent relationship in project frames', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('../project.js', import.meta.url), 'utf8');
  assert.match(source, /parentId: Number\.isInteger\(layer\.parentId\) \? layer\.parentId : null/);
  assert.match(source, /parentId: Number\.isInteger\(layerData\.parentId\) \? layerData\.parentId : null/);
});
