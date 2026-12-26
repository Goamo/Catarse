import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../transformTools.js', import.meta.url), 'utf8');

test('2D transform tools can enter a selected mode instead of remaining inactive', () => {
  assert.match(source, /mode = globals\.currentMode === '3D' \? next : mode === next \? null : next;/);
});

test('2D selection includes both primitives and complete stroke objects', () => {
  assert.match(source, /obj\.userData\.isPrimitive \|\| obj\.userData\.isStroke/);
  assert.match(source, /intersectObjects\(selectableObjects\(\), true\)/);
  assert.match(source, /Возвращаем корневой объект слоя/);
});

test('2D transforms are constrained to the drawing plane', () => {
  assert.match(source, /child\.name === 'x-scale' \|\| child\.name === 'y-scale'/);
  assert.match(source, /globals\.currentMode === '2D' \? 'z'/);
  assert.match(source, /transform === 'rotation' && axis !== 'z'/);
});

test('2D selected strokes use bounds helpers rather than assuming Mesh geometry', () => {
  assert.match(source, /object\.userData\.isStroke \|\| !object\.geometry/);
  assert.match(source, /new THREE\.Box3\(\)\.setFromObject\(object\)/);
});

test('body dragging is available in 2D move mode', () => {
  assert.match(source, /function bodyDragTarget\(event\)/);
  assert.match(source, /function startBodyDrag\(object, event\)/);
  assert.doesNotMatch(source, /function startBodyDrag\(object, event\) \{\n\s*if \(drag \|\| globals\.currentMode !== '3D'/);
});

test('transform dock stays hidden while drawing without a selected object', () => {
  assert.match(source, /panel\.hidden = !hasSelection \|\| mode === null;/);
  assert.match(source, /panel\.classList\.toggle\('is-object-attached', in3D && hasSelection && mode !== null\)/);
});
