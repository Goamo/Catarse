import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {
  bufferGeometryToData,
  bufferGeometryFromData,
  validateGeometryData,
  GEOMETRY_DATA_FORMAT,
} from '../geometryDataAdapter.js';

test('BufferGeometry round-trip preserves attributes, index, groups and drawRange', () => {
  const source = new THREE.BoxGeometry(2, 3, 4, 2, 2, 2);
  source.addGroup(0, 6, 2);
  source.setDrawRange(3, 12);
  const data = bufferGeometryToData(source);
  const restored = bufferGeometryFromData(data);
  assert.equal(data.format, GEOMETRY_DATA_FORMAT);
  assert.deepEqual(Object.keys(restored.attributes).sort(), Object.keys(source.attributes).sort());
  for (const name of Object.keys(source.attributes)) {
    assert.deepEqual(Array.from(restored.getAttribute(name).array), Array.from(source.getAttribute(name).array));
    assert.equal(restored.getAttribute(name).itemSize, source.getAttribute(name).itemSize);
    assert.equal(restored.getAttribute(name).normalized, source.getAttribute(name).normalized);
  }
  assert.deepEqual(Array.from(restored.index.array), Array.from(source.index.array));
  assert.deepEqual(restored.groups, source.groups);
  assert.deepEqual(restored.drawRange, source.drawRange);
  source.dispose();
  restored.dispose();
});

test('drawRange без ограничения остаётся JSON-совместимым', () => {
  const source = new THREE.BoxGeometry();
  const data = JSON.parse(JSON.stringify(bufferGeometryToData(source)));
  assert.equal(data.drawRange.count, null);
  const restored = bufferGeometryFromData(data);
  assert.equal(restored.drawRange.count, Infinity);
  source.dispose();
  restored.dispose();
});

test('проверка отклоняет несовместимые длины атрибутов', () => {
  const data = bufferGeometryToData(new THREE.BoxGeometry());
  data.attributes.uv.values.pop();
  assert.throws(() => validateGeometryData(data), /length is not divisible|vertex count/);
});

test('проверка отклоняет индексы за пределами массива вершин', () => {
  const data = bufferGeometryToData(new THREE.BoxGeometry());
  data.index[0] = 999999;
  assert.throws(() => validateGeometryData(data), /out-of-range/);
});

test('проверка отклоняет NaN и неизвестный формат', () => {
  const data = bufferGeometryToData(new THREE.BoxGeometry());
  data.attributes.position.values[0] = NaN;
  assert.throws(() => validateGeometryData(data), /finite number/);
  assert.throws(() => validateGeometryData({ format: 'other', version: 1 }), /Unsupported/);
});

test('адаптер создаёт независимый экземпляр геометрии', () => {
  const source = new THREE.BoxGeometry();
  const restored = bufferGeometryFromData(bufferGeometryToData(source));
  restored.getAttribute('position').array[0] = 123;
  assert.notEqual(source.getAttribute('position').array[0], 123);
  source.dispose();
  restored.dispose();
});


test('проверка отклоняет группы и drawRange за пределами геометрии', () => {
  const data = bufferGeometryToData(new THREE.BoxGeometry());
  data.groups = [{ start: 0, count: 999999, materialIndex: 0 }];
  assert.throws(() => validateGeometryData(data), /group exceeds/);
  const other = bufferGeometryToData(new THREE.BoxGeometry());
  other.drawRange = { start: 0, count: 999999 };
  assert.throws(() => validateGeometryData(other), /draw range/);
});
