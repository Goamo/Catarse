import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGeometryOperationRegistry, evaluateGeometryStack } from '../geometryOperations.js';

function setup() {
  const registry = createGeometryOperationRegistry();
  const asset = { id: 'asset-1', kind: 'mesh', data: { value: 2 }, revision: 3 };
  const instance = { id: 'instance-1', assetId: asset.id, revision: 4, operations: [] };
  return { registry, asset, instance };
}

test('реестр регистрирует, находит и перечисляет операции', () => {
  const { registry } = setup();
  const descriptor = registry.register({ type: 'add', execute: ({ data }) => ({ data }) });
  assert.equal(registry.get('add'), descriptor);
  assert.equal(registry.has('add'), true);
  assert.equal(registry.size, 1);
  assert.deepEqual(registry.list().map(item => item.type), ['add']);
});

test('реестр отклоняет некорректные и повторные определения', () => {
  const { registry } = setup();
  assert.throws(() => registry.register({ type: '' }), /non-empty/);
  assert.throws(() => registry.register({ type: 'missing-runner' }), /execute/);
  registry.register({ type: 'unique', execute: () => ({ data: null }) });
  assert.throws(() => registry.register({ type: 'unique', execute: () => ({ data: null }) }), /already registered/);
  assert.throws(() => registry.register({ type: 'bad-kind', inputKinds: ['unknown'], execute: () => ({ data: 1 }) }), /supported/);
});

test('исполняет операции последовательно и передаёт результат следующей операции', () => {
  const { registry, asset, instance } = setup();
  registry.register({ type: 'double', execute: ({ data }) => ({ data: { value: data.value * 2 } }) });
  registry.register({ type: 'add', execute: ({ data, parameters }) => ({ data: { value: data.value + parameters.amount } }) });
  instance.operations = [
    { id: 'op-1', type: 'double', enabled: true, parameters: {} },
    { id: 'op-2', type: 'add', enabled: true, parameters: { amount: 3 } },
  ];
  const result = evaluateGeometryStack({ asset, instance, registry });
  assert.equal(result.ok, true);
  assert.deepEqual(result.data, { value: 7 });
  assert.deepEqual(result.applied.map(item => item.id), ['op-1', 'op-2']);
  assert.deepEqual(result.errors, []);
});

test('отключённые операции пропускаются', () => {
  const { registry, asset, instance } = setup();
  registry.register({ type: 'increment', execute: ({ data }) => ({ data: data + 1 }) });
  instance.operations = [
    { id: 'off', type: 'increment', enabled: false, parameters: {} },
    { id: 'on', type: 'increment', enabled: true, parameters: {} },
  ];
  const result = evaluateGeometryStack({ asset: { ...asset, data: 10 }, instance, registry });
  assert.equal(result.data, 11);
  assert.deepEqual(result.skipped, [{ index: 0, id: 'off', reason: 'disabled' }]);
});

test('неизвестная операция останавливает стек и возвращает диагностическую ошибку', () => {
  const { registry, asset, instance } = setup();
  instance.operations = [{ id: 'unknown-1', type: 'notRegistered', enabled: true, parameters: {} }];
  const result = evaluateGeometryStack({ asset, instance, registry });
  assert.equal(result.ok, false);
  assert.equal(result.data, asset.data);
  assert.equal(result.errors[0].code, 'unknown-operation');
});

test('проверяет совместимость входного типа геометрии', () => {
  const { registry, asset, instance } = setup();
  registry.register({
    type: 'mesh-only',
    inputKinds: ['mesh'],
    execute: ({ data }) => ({ data, kind: 'curves' }),
    outputKinds: ['curves'],
  });
  instance.operations = [{ type: 'mesh-only', enabled: true, parameters: {} }];
  const result = evaluateGeometryStack({ asset: { ...asset, kind: 'voxel' }, instance, registry });
  assert.equal(result.ok, false);
  assert.equal(result.errors[0].code, 'incompatible-input-kind');
});

test('поддерживает смену типа геометрии, если выход разрешён определением', () => {
  const { registry, asset, instance } = setup();
  registry.register({
    type: 'mesh-to-curves',
    inputKinds: ['mesh'],
    outputKinds: ['curves'],
    execute: ({ data }) => ({ data: [data], kind: 'curves' }),
  });
  instance.operations = [{ type: 'mesh-to-curves', enabled: true, parameters: {} }];
  const result = evaluateGeometryStack({ asset, instance, registry });
  assert.equal(result.ok, true);
  assert.equal(result.kind, 'curves');
  assert.deepEqual(result.data, [asset.data]);
});

test('параметры передаются копией, а не изменяются в проектном стеке', () => {
  const { registry, asset, instance } = setup();
  registry.register({ type: 'inspect', execute: ({ data, parameters }) => {
    parameters.nested.value = 'changed';
    return { data };
  } });
  instance.operations = [{ type: 'inspect', enabled: true, parameters: { nested: { value: 'original' } } }];
  evaluateGeometryStack({ asset, instance, registry });
  assert.equal(instance.operations[0].parameters.nested.value, 'original');
});

test('проверка параметров и ошибки алгоритма останавливают стек', () => {
  const { registry, asset, instance } = setup();
  registry.register({
    type: 'validated',
    validateParameters: params => params.amount > 0 || 'amount must be positive',
    execute: ({ data }) => ({ data }),
  });
  instance.operations = [{ type: 'validated', enabled: true, parameters: { amount: 0 } }];
  const result = evaluateGeometryStack({ asset, instance, registry });
  assert.equal(result.ok, false);
  assert.match(result.errors[0].message, /amount must be positive/);
});

test('проверяет ссылки asset/instance и обязательные аргументы', () => {
  const { registry, asset, instance } = setup();
  assert.throws(() => evaluateGeometryStack({ asset, instance, registry: null }), /registry/);
  assert.throws(() => evaluateGeometryStack({ asset, instance: { ...instance, assetId: 'other' }, registry }), /does not reference/);
});
