import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bindPrimitiveGeometry,
  getPrimitiveGeometry,
  serializePrimitiveGeometry,
  registerGeometryOperation,
  evaluatePrimitiveGeometry,
} from '../geometryBindings.js';

function mesh() { return { userData: {} }; }

test('примитив получает Geometry Asset и отдельный Geometry Instance', () => {
  const object = mesh();
  const ref = bindPrimitiveGeometry(object, { type: 'cube', color: '#123456' });
  const geometry = getPrimitiveGeometry(object);
  assert.equal(geometry.asset.kind, 'mesh');
  assert.deepEqual(geometry.asset.data, { source: 'primitive', primitiveType: 'cube', color: '#123456' });
  assert.equal(geometry.instance.assetId, ref.assetId);
  assert.equal(geometry.instance.operations.length, 0);
});

test('процедурный стек сохраняется и восстанавливается с идентификаторами', () => {
  const original = mesh();
  bindPrimitiveGeometry(original, { type: 'sphere', color: '#abcdef' });
  const first = getPrimitiveGeometry(original);
  first.instance.operations.push({ id: 'op-1', type: 'subdivision', enabled: false, parameters: { level: 2 } });
  const saved = serializePrimitiveGeometry(original);

  const restored = mesh();
  bindPrimitiveGeometry(restored, { type: 'sphere', color: '#abcdef', binding: saved });
  assert.deepEqual(serializePrimitiveGeometry(restored), saved);
});

test('экземпляры могут ссылаться на общий asset, сохраняя независимые стеки', () => {
  const source = mesh();
  const ref = bindPrimitiveGeometry(source, { type: 'cube', color: '#123456' });
  const duplicate = mesh();
  bindPrimitiveGeometry(duplicate, {
    type: 'cube', color: '#123456',
    binding: { assetId: ref.assetId, instanceId: 'instance-duplicate', operations: [] },
  });
  getPrimitiveGeometry(source).instance.operations.push({ id: 'source-op', type: 'bevel', enabled: true, parameters: {} });
  assert.equal(getPrimitiveGeometry(duplicate).instance.operations.length, 0);
  assert.equal(getPrimitiveGeometry(source).asset.id, getPrimitiveGeometry(duplicate).asset.id);
});


test('Geometry Bindings запускает зарегистрированные операции, не меняя исходный asset', () => {
  const object = mesh();
  bindPrimitiveGeometry(object, { type: 'cube', color: '#123456' });
  const geometry = getPrimitiveGeometry(object);
  geometry.instance.operations.push({
    id: 'scale-data', type: 'testScale', enabled: true, parameters: { factor: 3 },
  });
  registerGeometryOperation({
    type: 'testScale',
    inputKinds: ['mesh'],
    outputKinds: ['mesh'],
    execute: ({ data, parameters }) => ({ data: { ...data, testFactor: parameters.factor } }),
  });

  const result = evaluatePrimitiveGeometry(object, { source: 'test' });
  assert.equal(result.ok, true);
  assert.equal(result.data.testFactor, 3);
  assert.equal(geometry.asset.data.testFactor, undefined);
});
