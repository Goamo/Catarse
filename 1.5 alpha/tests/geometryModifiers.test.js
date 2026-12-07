import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {
  bindPrimitiveGeometry,
  getPrimitiveGeometry,
  evaluatePrimitiveMeshGeometry,
  evaluateAndApplyPrimitiveMeshGeometry,
  resetPrimitiveMeshGeometry,
} from '../geometryBindings.js';

function createMesh() {
  return new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
}

test('штатный transform применяет масштаб и перенос к реальным вершинам', () => {
  const mesh = createMesh();
  bindPrimitiveGeometry(mesh, { type: 'cube', color: '#123456' });
  getPrimitiveGeometry(mesh).instance.operations.push({
    id: 'builtin-transform-1',
    type: 'transform',
    enabled: true,
    parameters: { scale: [2, 1, 1], translation: [3, 0, 0] },
  });
  const result = evaluatePrimitiveMeshGeometry(mesh);
  assert.equal(result.ok, true);
  const source = mesh.geometry.getAttribute('position').array;
  const target = result.data.attributes.position.values;
  for (let i = 0; i < source.length; i += 3) {
    assert.equal(target[i], source[i] * 2 + 3);
    assert.equal(target[i + 1], source[i + 1]);
    assert.equal(target[i + 2], source[i + 2]);
  }
  mesh.geometry.dispose();
  mesh.material.dispose();
});

test('transform корректно вращает вершины и нормализует нормали', () => {
  const mesh = createMesh();
  bindPrimitiveGeometry(mesh, { type: 'cube', color: '#123456' });
  getPrimitiveGeometry(mesh).instance.operations.push({
    id: 'builtin-transform-2',
    type: 'transform',
    enabled: true,
    parameters: { rotation: [0, 0, Math.PI / 2], scale: [2, 1, 1] },
  });
  const result = evaluatePrimitiveMeshGeometry(mesh);
  assert.equal(result.ok, true);
  const source = mesh.geometry.getAttribute('position').array;
  const target = result.data.attributes.position.values;
  assert.ok(Math.abs(target[0] - (-source[1])) < 1e-6);
  assert.ok(Math.abs(target[1] - (source[0] * 2)) < 1e-6);
  const normals = result.data.attributes.normal.values;
  for (let i = 0; i < normals.length; i += 3) {
    assert.ok(Math.abs(Math.hypot(normals[i], normals[i + 1], normals[i + 2]) - 1) < 1e-5);
  }
  mesh.geometry.dispose();
  mesh.material.dispose();
});

test('transform применяется к Mesh и повторное вычисление не накапливает результат', () => {
  const mesh = createMesh();
  bindPrimitiveGeometry(mesh, { type: 'cube', color: '#123456' });
  getPrimitiveGeometry(mesh).instance.operations.push({
    id: 'builtin-transform-3',
    type: 'transform',
    enabled: true,
    parameters: { scale: [3, 3, 3] },
  });
  const base = mesh.geometry.getAttribute('position').array[0];
  const result = evaluateAndApplyPrimitiveMeshGeometry(mesh);
  assert.equal(result.ok, true);
  assert.equal(result.appliedToMesh, true);
  assert.equal(mesh.geometry.getAttribute('position').array[0], base * 3);
  evaluateAndApplyPrimitiveMeshGeometry(mesh);
  assert.equal(mesh.geometry.getAttribute('position').array[0], base * 3);
  resetPrimitiveMeshGeometry(mesh);
  assert.equal(mesh.geometry.getAttribute('position').array[0], base);
  mesh.geometry.dispose();
  mesh.material.dispose();
});

test('transform отклоняет нулевой и отрицательный масштаб без изменения Mesh', () => {
  const mesh = createMesh();
  bindPrimitiveGeometry(mesh, { type: 'cube', color: '#123456' });
  getPrimitiveGeometry(mesh).instance.operations.push({
    id: 'builtin-transform-4',
    type: 'transform',
    enabled: true,
    parameters: { scale: [1, 0, 1] },
  });
  const before = Array.from(mesh.geometry.getAttribute('position').array);
  const result = evaluateAndApplyPrimitiveMeshGeometry(mesh);
  assert.equal(result.ok, false);
  assert.match(result.errors[0].message, /greater than zero/);
  assert.deepEqual(Array.from(mesh.geometry.getAttribute('position').array), before);
  mesh.geometry.dispose();
  mesh.material.dispose();
});


test('transform обновляет tangent-векторы и сохраняет handedness', () => {
  const mesh = createMesh();
  const vertexCount = mesh.geometry.getAttribute('position').count;
  const tangents = [];
  for (let i = 0; i < vertexCount; i++) tangents.push(1, 0, 0, 1);
  mesh.geometry.setAttribute('tangent', new THREE.Float32BufferAttribute(tangents, 4));
  bindPrimitiveGeometry(mesh, { type: 'cube', color: '#123456' });
  getPrimitiveGeometry(mesh).instance.operations.push({
    id: 'builtin-transform-5',
    type: 'transform',
    enabled: true,
    parameters: { rotation: [0, 0, Math.PI / 2], scale: [2, 1, 1] },
  });
  const result = evaluatePrimitiveMeshGeometry(mesh);
  assert.equal(result.ok, true);
  const output = result.data.attributes.tangent.values;
  assert.ok(Math.abs(output[0]) < 1e-6);
  assert.ok(Math.abs(output[1] - 1) < 1e-6);
  assert.equal(output[3], 1);
  mesh.geometry.dispose();
  mesh.material.dispose();
});
