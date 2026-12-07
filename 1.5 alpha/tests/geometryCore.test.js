import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGeometryStore, GEOMETRY_KINDS } from '../geometryCore.js';

function setup() {
  let id = 0;
  return createGeometryStore({ idFactory: prefix => `${prefix}-${++id}` });
}

test('поддерживает предусмотренные типы геометрических данных', () => {
  assert.deepEqual(GEOMETRY_KINDS, ['mesh', 'curves', 'pointCloud', 'sdf', 'voxel']);
});

test('несколько экземпляров могут ссылаться на один Geometry Asset', () => {
  const store = setup();
  const payload = { positions: [0, 0, 0] };
  const asset = store.createAsset({ kind: 'mesh', data: payload });
  const first = store.createInstance({ assetId: asset.id });
  const second = store.createInstance({ assetId: asset.id });

  assert.equal(first.assetId, second.assetId);
  assert.equal(store.getAsset(first.assetId).data, payload);
  assert.equal(store.assetCount, 1);
  assert.equal(store.instanceCount, 2);
});

test('процедурные операции принадлежат экземпляру, а не общему asset', () => {
  const store = setup();
  const asset = store.createAsset({ kind: 'mesh', data: {} });
  const first = store.createInstance({ assetId: asset.id });
  const second = store.createInstance({ assetId: asset.id });

  store.addOperation(first.id, { id: 'cut-1', type: 'booleanSubtract', parameters: { radius: 0.5 } });
  assert.equal(first.operations.length, 1);
  assert.equal(second.operations.length, 0);
});

test('параметры операции копируются и не меняются через исходный объект', () => {
  const store = setup();
  const asset = store.createAsset({ kind: 'mesh', data: {} });
  const instance = store.createInstance({ assetId: asset.id });
  const parameters = { radius: 0.5, shape: { type: 'sphere' } };
  store.addOperation(instance.id, { type: 'volumeStroke', parameters });
  parameters.shape.type = 'cube';
  assert.equal(instance.operations[0].parameters.shape.type, 'sphere');
});

test('операции можно отключать, менять параметры, переставлять и удалять', () => {
  const store = setup();
  const asset = store.createAsset({ kind: 'mesh', data: {} });
  const instance = store.createInstance({ assetId: asset.id });
  store.addOperation(instance.id, { id: 'a', type: 'subdivision' });
  store.addOperation(instance.id, { id: 'b', type: 'booleanSubtract' });

  store.updateOperation(instance.id, 'b', { enabled: false, parameters: { depth: 2 } });
  assert.equal(instance.operations[1].enabled, false);
  assert.deepEqual(instance.operations[1].parameters, { depth: 2 });

  store.moveOperation(instance.id, 'b', 0);
  assert.deepEqual(instance.operations.map(item => item.id), ['b', 'a']);
  assert.equal(store.removeOperation(instance.id, 'b').id, 'b');
  assert.deepEqual(instance.operations.map(item => item.id), ['a']);
});

test('замена данных asset увеличивает revision для отслеживания инвалидирования кэша', () => {
  const store = setup();
  const asset = store.createAsset({ kind: 'mesh', data: 'source' });
  store.replaceAssetData(asset.id, 'updated');
  assert.equal(asset.data, 'updated');
  assert.equal(asset.revision, 1);
});

test('экземпляр можно переключить на другой asset без изменения соседнего', () => {
  const store = setup();
  const original = store.createAsset({ kind: 'mesh', data: 'shared' });
  const derived = store.createAsset({ kind: 'mesh', data: 'edited', sourceAssetId: original.id });
  const first = store.createInstance({ assetId: original.id });
  const second = store.createInstance({ assetId: original.id });

  store.setInstanceAsset(first.id, derived.id);
  assert.equal(first.assetId, derived.id);
  assert.equal(second.assetId, original.id);
  assert.equal(derived.sourceAssetId, original.id);
});

test('отклоняет неизвестные типы и ссылки на несуществующие данные', () => {
  const store = setup();
  assert.throws(() => store.createAsset({ kind: 'unknown' }), /Unsupported geometry kind/);
  assert.throws(() => store.createInstance({ assetId: 'missing' }), /Unknown geometry asset/);
  const asset = store.createAsset({ kind: 'mesh', data: {} });
  const instance = store.createInstance({ assetId: asset.id });
  assert.throws(() => store.addOperation(instance.id, { type: '' }), /Operation type/);
});
