import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldIsolateBodyDragSelection, resolveLayerObject } from '../selectionPolicy.js';

test('body drag isolates a clicked member of a multi-selection outside multi-select mode', () => {
  assert.equal(shouldIsolateBodyDragSelection({
    selectedCount: 3,
    clickedIsSelected: true,
    multiSelectMode: false,
  }), true);
});

test('body drag keeps a single selected object selected', () => {
  assert.equal(shouldIsolateBodyDragSelection({
    selectedCount: 1,
    clickedIsSelected: true,
    multiSelectMode: false,
  }), false);
});

test('body drag does not isolate an object while multi-select mode is active', () => {
  assert.equal(shouldIsolateBodyDragSelection({
    selectedCount: 3,
    clickedIsSelected: true,
    multiSelectMode: true,
  }), false);
});

test('dragging an unselected object already replaces the old selection', () => {
  assert.equal(shouldIsolateBodyDragSelection({
    selectedCount: 3,
    clickedIsSelected: false,
    multiSelectMode: false,
  }), false);
});


function node(parent = null, name = '') {
  return { parent, name };
}

test('raycast hit inside a primitive resolves to the primitive, not its layer', () => {
  const scene = node(null, 'scene');
  const contentRoot = node(scene, 'contentRoot');
  const layer = node(contentRoot, 'layer');
  const primitive = node(layer, 'primitive');
  const mesh = node(primitive, 'primitive-render-mesh');
  assert.equal(resolveLayerObject(mesh, contentRoot), primitive);
});

test('raycast hit inside a stroke resolves to the stroke, not its layer', () => {
  const scene = node(null, 'scene');
  const contentRoot = node(scene, 'contentRoot');
  const layer = node(contentRoot, 'layer');
  const stroke = node(layer, 'stroke');
  const line = node(stroke, 'Line2');
  assert.equal(resolveLayerObject(line, contentRoot), stroke);
});

test('layer groups themselves are not selectable scene objects', () => {
  const scene = node(null, 'scene');
  const contentRoot = node(scene, 'contentRoot');
  const layer = node(contentRoot, 'layer');
  assert.equal(resolveLayerObject(layer, contentRoot), null);
});
