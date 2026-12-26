import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {
  bindPrimitiveGeometry,
  getPrimitiveGeometry,
  registerGeometryOperation,
  evaluatePrimitiveMeshGeometry,
  applyPrimitiveMeshGeometry,
  evaluateAndApplyPrimitiveMeshGeometry,
  resetPrimitiveMeshGeometry,
  addPrimitiveGeometryOperation,
  updatePrimitiveGeometryOperation,
  movePrimitiveGeometryOperation,
  removePrimitiveGeometryOperation,
  clonePrimitiveGeometryBinding,
} from '../geometryBindings.js';

function createMesh() {
  return new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
}

test('Geometry Bindings вычисляет стек на исходном BufferGeometry', () => {
  const mesh = createMesh();
  bindPrimitiveGeometry(mesh, { type: 'cube', color: '#123456' });
  getPrimitiveGeometry(mesh).instance.operations.push({
    id: 'adapter-scale-1', type: 'adapter-test-scale', enabled: true, parameters: { factor: 2 },
  });
  registerGeometryOperation({
    type: 'adapter-test-scale',
    inputKinds: ['mesh'],
    outputKinds: ['mesh'],
    execute: ({ data, parameters }) => ({
      data: {
        ...data,
        attributes: {
          ...data.attributes,
          position: {
            ...data.attributes.position,
            values: data.attributes.position.values.map(value => value * parameters.factor),
          },
        },
      },
    }),
  });
  const result = evaluatePrimitiveMeshGeometry(mesh);
  assert.equal(result.ok, true);
  assert.equal(result.data.format, 'catarse.buffer-geometry');
  assert.equal(result.data.attributes.position.values[0],
    mesh.geometry.getAttribute('position').array[0] * 2);
  mesh.geometry.dispose();
  mesh.material.dispose();
});

test('применение результата и reset не накапливают геометрические изменения', () => {
  const mesh = createMesh();
  bindPrimitiveGeometry(mesh, { type: 'cube', color: '#123456' });
  getPrimitiveGeometry(mesh).instance.operations.push({
    id: 'adapter-scale-2', type: 'adapter-test-scale-repeat', enabled: true, parameters: { factor: 2 },
  });
  registerGeometryOperation({
    type: 'adapter-test-scale-repeat',
    inputKinds: ['mesh'],
    outputKinds: ['mesh'],
    execute: ({ data, parameters }) => ({
      data: {
        ...data,
        attributes: {
          ...data.attributes,
          position: {
            ...data.attributes.position,
            values: data.attributes.position.values.map(value => value * parameters.factor),
          },
        },
      },
    }),
  });

  const baseValue = mesh.geometry.getAttribute('position').array[0];
  const first = evaluateAndApplyPrimitiveMeshGeometry(mesh);
  assert.equal(first.ok, true);
  assert.equal(first.appliedToMesh, true);
  assert.equal(mesh.geometry.getAttribute('position').array[0], baseValue * 2);

  const second = evaluateAndApplyPrimitiveMeshGeometry(mesh);
  assert.equal(second.ok, true);
  assert.equal(mesh.geometry.getAttribute('position').array[0], baseValue * 2);

  assert.equal(resetPrimitiveMeshGeometry(mesh), true);
  assert.equal(mesh.geometry.getAttribute('position').array[0], baseValue);
  mesh.geometry.dispose();
  mesh.material.dispose();
});

test('ошибка вычисления не меняет отображаемую геометрию', () => {
  const mesh = createMesh();
  bindPrimitiveGeometry(mesh, { type: 'cube', color: '#123456' });
  getPrimitiveGeometry(mesh).instance.operations.push({
    id: 'adapter-fail-1', type: 'adapter-test-fail', enabled: true, parameters: {},
  });
  registerGeometryOperation({
    type: 'adapter-test-fail',
    inputKinds: ['mesh'],
    outputKinds: ['mesh'],
    execute: () => { throw new Error('expected failure'); },
  });
  const before = Array.from(mesh.geometry.getAttribute('position').array);
  const result = evaluateAndApplyPrimitiveMeshGeometry(mesh);
  assert.equal(result.ok, false);
  assert.deepEqual(Array.from(mesh.geometry.getAttribute('position').array), before);
  mesh.geometry.dispose();
  mesh.material.dispose();
});


test('операции стека меняются через Geometry Store и сериализуются', () => {
  const mesh = createMesh();
  bindPrimitiveGeometry(mesh, { type: 'cube', color: '#123456' });
  const first = addPrimitiveGeometryOperation(mesh, {
    type: 'transform', parameters: { translation: [1, 0, 0] },
  });
  const second = addPrimitiveGeometryOperation(mesh, {
    type: 'transform', parameters: { translation: [0, 2, 0] },
  });
  assert.ok(first.id);
  updatePrimitiveGeometryOperation(mesh, first.id, { enabled: false });
  movePrimitiveGeometryOperation(mesh, second.id, 0);
  assert.equal(getPrimitiveGeometry(mesh).instance.operations[0].id, second.id);
  removePrimitiveGeometryOperation(mesh, first.id);
  assert.equal(getPrimitiveGeometry(mesh).instance.operations.length, 1);
  mesh.geometry.dispose();
  mesh.material.dispose();
});

test('дубликат получает независимый стек и исходную геометрию', () => {
  const source = createMesh();
  bindPrimitiveGeometry(source, { type: 'cube', color: '#123456' });
  addPrimitiveGeometryOperation(source, {
    type: 'transform',
    parameters: { translation: [2, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
  });
  evaluateAndApplyPrimitiveMeshGeometry(source);
  const copy = new THREE.Mesh(source.geometry.clone(), source.material.clone());
  copy.userData = { ...source.userData };
  clonePrimitiveGeometryBinding(source, copy);
  const sourceGeometry = getPrimitiveGeometry(source);
  const copyGeometry = getPrimitiveGeometry(copy);
  assert.equal(sourceGeometry.asset.id, copyGeometry.asset.id);
  assert.notEqual(sourceGeometry.instance.id, copyGeometry.instance.id);
  assert.deepEqual(copyGeometry.instance.operations, sourceGeometry.instance.operations.map((op, index) => ({
    ...op, id: copyGeometry.instance.operations[index].id,
  })));
  const sourceX = source.geometry.getAttribute('position').array[0];
  const copyX = copy.geometry.getAttribute('position').array[0];
  assert.equal(copyX, sourceX);
  updatePrimitiveGeometryOperation(copy, copyGeometry.instance.operations[0].id, {
    parameters: { translation: [4, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
  });
  assert.notDeepEqual(copyGeometry.instance.operations, sourceGeometry.instance.operations);
  source.geometry.dispose();
  source.material.dispose();
  copy.geometry.dispose();
  copy.material.dispose();
});
