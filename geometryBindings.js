// geometryBindings.js — связь существующих Three.js-примитивов с Geometry Core.
// Здесь нет зависимости от Three.js: модуль управляет только данными и ссылками.
import { createGeometryStore } from './geometryCore.js';
import { createGeometryOperationRegistry, evaluateGeometryStack } from './geometryOperations.js';
import {
  bufferGeometryToData,
  bufferGeometryFromData,
} from './geometryDataAdapter.js';
import { registerBuiltinGeometryOperations } from './geometryModifiers.js';

let nextId = 1;
const store = createGeometryStore({ idFactory: prefix => `${prefix}-${nextId++}` });
const operationRegistry = createGeometryOperationRegistry();
registerBuiltinGeometryOperations(operationRegistry);
const primitiveBaseGeometry = new WeakMap();

function normalizeBinding(binding) {
  if (!binding || typeof binding !== 'object') return null;
  const { assetId, instanceId, operations = [] } = binding;
  if (typeof assetId !== 'string' || !assetId || typeof instanceId !== 'string' || !instanceId) return null;
  if (!Array.isArray(operations)) return null;
  return { assetId, instanceId, operations };
}

/** Создаёт или восстанавливает Geometry Asset / Instance для примитива. */
export function bindPrimitiveGeometry(mesh, { type, color, binding } = {}) {
  if (!mesh || typeof type !== 'string' || !type) throw new TypeError('Primitive type is required');
  const saved = normalizeBinding(binding);
  if (mesh.geometry?.isBufferGeometry) primitiveBaseGeometry.set(mesh, mesh.geometry.clone());
  let asset = saved ? store.getAsset(saved.assetId) : null;

  if (!asset) {
    const assetId = saved?.assetId;
    asset = store.createAsset({
      ...(assetId ? { id: assetId } : {}),
      kind: 'mesh',
      data: { source: 'primitive', primitiveType: type, color },
      metadata: { generator: 'catarse.primitive' },
    });
  }

  if (saved && store.getInstance(saved.instanceId)) store.removeInstance(saved.instanceId);
  const instance = store.createInstance({
    ...(saved ? { id: saved.instanceId } : {}),
    assetId: asset.id,
    operations: saved?.operations ?? [],
  });

  const ref = { assetId: asset.id, instanceId: instance.id };
  mesh.userData.geometryRef = ref;
  return ref;
}

export function getPrimitiveGeometry(mesh) {
  const ref = normalizeBinding(mesh?.userData?.geometryRef);
  if (!ref) return null;
  const asset = store.getAsset(ref.assetId);
  const instance = store.getInstance(ref.instanceId);
  if (!asset || !instance) return null;
  return { asset, instance };
}

/** Возвращает компактные проектные данные, без runtime payload Three.js. */
export function serializePrimitiveGeometry(mesh) {
  const geometry = getPrimitiveGeometry(mesh);
  if (!geometry) return undefined;
  return {
    assetId: geometry.asset.id,
    instanceId: geometry.instance.id,
    operations: geometry.instance.operations.map(operation => ({
      id: operation.id,
      type: operation.type,
      enabled: operation.enabled,
      parameters: JSON.parse(JSON.stringify(operation.parameters)),
    })),
  };
}

export function getGeometryStore() {
  return store;
}


/** Регистрирует вычислитель конкретной геометрической операции. */
export function registerGeometryOperation(definition) {
  return operationRegistry.register(definition);
}

/** Возвращает реестр операций для системных модулей и тестов. */
export function getGeometryOperationRegistry() {
  return operationRegistry;
}

/** Вычисляет процедурный стек примитива без изменения исходного Three.js-меша. */
export function evaluatePrimitiveGeometry(mesh, context = {}) {
  const geometry = getPrimitiveGeometry(mesh);
  if (!geometry) return null;
  return evaluateGeometryStack({
    asset: geometry.asset,
    instance: geometry.instance,
    registry: operationRegistry,
    context,
  });
}


/** Вычисляет стек на неизменяемом снимке исходной BufferGeometry примитива. */
export function evaluatePrimitiveMeshGeometry(mesh, context = {}) {
  const geometry = getPrimitiveGeometry(mesh);
  if (!geometry) return null;
  const base = primitiveBaseGeometry.get(mesh) ?? mesh.geometry;
  if (!base?.isBufferGeometry) {
    return {
      ok: false, kind: 'mesh', data: null, applied: [], skipped: [],
      errors: [{ code: 'missing-source-buffer-geometry', message: 'Primitive has no source BufferGeometry' }],
    };
  }
  const data = bufferGeometryToData(base);
  return evaluateGeometryStack({
    asset: { ...geometry.asset, kind: 'mesh', data },
    instance: geometry.instance,
    registry: operationRegistry,
    context,
  });
}

/** Применяет только успешный mesh-result; исходный снимок остаётся нетронутым. */
export function applyPrimitiveMeshGeometry(mesh, result) {
  if (!mesh || !result || result.ok !== true || result.kind !== 'mesh') return false;
  const nextGeometry = bufferGeometryFromData(result.data);
  const previous = mesh.geometry;
  mesh.geometry = nextGeometry;
  if (previous?.isBufferGeometry && previous !== primitiveBaseGeometry.get(mesh)) previous.dispose();
  return true;
}

/** Возвращает исходную геометрию, не затрагивая процедурный стек. */
export function resetPrimitiveMeshGeometry(mesh) {
  const base = primitiveBaseGeometry.get(mesh);
  if (!base) return false;
  const previous = mesh.geometry;
  mesh.geometry = base.clone();
  if (previous?.isBufferGeometry && previous !== base) previous.dispose();
  return true;
}

/** Полный проход: вычислить стек и применить результат только при успехе. */
export function evaluateAndApplyPrimitiveMeshGeometry(mesh, context = {}) {
  const result = evaluatePrimitiveMeshGeometry(mesh, context);
  if (!result) return null;
  if (!result.ok) return result;
  return { ...result, appliedToMesh: applyPrimitiveMeshGeometry(mesh, result) };
}


/** Изменяет процедурный стек через Geometry Store, сохраняя revision-контроль. */
export function addPrimitiveGeometryOperation(mesh, operation) {
  const geometry = getPrimitiveGeometry(mesh);
  if (!geometry) return null;
  return store.addOperation(geometry.instance.id, operation);
}

export function updatePrimitiveGeometryOperation(mesh, operationId, patch) {
  const geometry = getPrimitiveGeometry(mesh);
  if (!geometry) return null;
  return store.updateOperation(geometry.instance.id, operationId, patch);
}

export function movePrimitiveGeometryOperation(mesh, operationId, targetIndex) {
  const geometry = getPrimitiveGeometry(mesh);
  if (!geometry) return null;
  return store.moveOperation(geometry.instance.id, operationId, targetIndex);
}

export function removePrimitiveGeometryOperation(mesh, operationId) {
  const geometry = getPrimitiveGeometry(mesh);
  if (!geometry) return null;
  return store.removeOperation(geometry.instance.id, operationId);
}


/** Создаёт независимый Geometry Instance для дубликата, сохраняя общий исходный Asset. */
export function clonePrimitiveGeometryBinding(sourceMesh, targetMesh) {
  const source = getPrimitiveGeometry(sourceMesh);
  if (!source || !targetMesh?.geometry?.isBufferGeometry) return null;
  const sourceBase = primitiveBaseGeometry.get(sourceMesh) ?? sourceMesh.geometry;
  const targetBase = sourceBase.clone();
  const previous = targetMesh.geometry;
  targetMesh.geometry = targetBase.clone();
  if (previous?.isBufferGeometry) previous.dispose();
  primitiveBaseGeometry.set(targetMesh, targetBase);
  const instance = store.createInstance({
    assetId: source.asset.id,
    operations: source.instance.operations.map(operation => ({
      id: undefined,
      type: operation.type,
      enabled: operation.enabled,
      parameters: JSON.parse(JSON.stringify(operation.parameters)),
    })),
  });
  targetMesh.userData.geometryRef = { assetId: source.asset.id, instanceId: instance.id };
  if (instance.operations.length) evaluateAndApplyPrimitiveMeshGeometry(targetMesh);
  return targetMesh.userData.geometryRef;
}


/** Восстанавливает полный стек с исходными идентификаторами (для undo/redo). */
export function replacePrimitiveGeometryOperations(mesh, operations) {
  const geometry = getPrimitiveGeometry(mesh);
  if (!geometry || !Array.isArray(operations)) return false;
  const instance = geometry.instance;
  instance.operations = operations.map(operation => ({
    id: operation.id,
    type: operation.type,
    enabled: operation.enabled !== false,
    parameters: JSON.parse(JSON.stringify(operation.parameters ?? {})),
  }));
  instance.revision++;
  return true;
}
