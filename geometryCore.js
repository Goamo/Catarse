// geometryCore.js — базовая модель данных Geometry Core.
// Не зависит от Three.js и UI: хранит Geometry Assets, Instances и их процедурные операции.
// Геометрические payload остаются непрозрачными для этого слоя и могут быть Mesh/SDF/Voxel и т.д.

export const GEOMETRY_KINDS = Object.freeze([
  'mesh',
  'curves',
  'pointCloud',
  'sdf',
  'voxel',
]);

const KIND_SET = new Set(GEOMETRY_KINDS);

function requireId(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`${label} must be a non-empty string`);
  }
  return value;
}

function requireKind(kind) {
  if (!KIND_SET.has(kind)) {
    throw new TypeError(`Unsupported geometry kind: ${kind}`);
  }
  return kind;
}

function cloneParameters(value) {
  if (value == null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('Operation parameters must be an object');
  }
  // Operation parameters are project data, not runtime geometry buffers.
  return JSON.parse(JSON.stringify(value));
}

/**
 * Creates an isolated registry for geometry assets and scene instances.
 * An asset owns the source geometry payload; instances share that asset but
 * keep independent procedural operation stacks.
 */
export function createGeometryStore({ idFactory } = {}) {
  let nextId = 1;
  const makeId = idFactory ?? (prefix => `${prefix}-${nextId++}`);
  const assets = new Map();
  const instances = new Map();

  function createAsset({ id = makeId('geometry'), kind, data, metadata = {}, sourceAssetId = null } = {}) {
    requireKind(kind);
    requireId(id, 'Asset id');
    if (assets.has(id)) throw new Error(`Geometry asset already exists: ${id}`);
    if (sourceAssetId !== null && !assets.has(sourceAssetId)) {
      throw new Error(`Unknown source geometry asset: ${sourceAssetId}`);
    }
    const asset = {
      id,
      kind,
      data,
      metadata: { ...metadata },
      sourceAssetId,
      revision: 0,
    };
    assets.set(id, asset);
    return asset;
  }

  function createInstance({ id = makeId('instance'), assetId, operations = [] } = {}) {
    requireId(id, 'Instance id');
    requireId(assetId, 'Asset id');
    if (instances.has(id)) throw new Error(`Geometry instance already exists: ${id}`);
    if (!assets.has(assetId)) throw new Error(`Unknown geometry asset: ${assetId}`);
    if (!Array.isArray(operations)) throw new TypeError('Instance operations must be an array');

    const instance = {
      id,
      assetId,
      operations: operations.map(operation => normalizeOperation(operation)),
      revision: 0,
    };
    instances.set(id, instance);
    return instance;
  }

  function normalizeOperation(operation = {}) {
    const type = requireId(operation.type, 'Operation type');
    const id = requireId(operation.id ?? makeId('operation'), 'Operation id');
    return {
      id,
      type,
      enabled: operation.enabled !== false,
      parameters: cloneParameters(operation.parameters),
    };
  }

  function getAsset(id) { return assets.get(id) ?? null; }
  function getInstance(id) { return instances.get(id) ?? null; }

  function replaceAssetData(id, data) {
    const asset = getAsset(id);
    if (!asset) throw new Error(`Unknown geometry asset: ${id}`);
    asset.data = data;
    asset.revision++;
    return asset;
  }

  function setInstanceAsset(instanceId, assetId) {
    const instance = getInstance(instanceId);
    if (!instance) throw new Error(`Unknown geometry instance: ${instanceId}`);
    if (!getAsset(assetId)) throw new Error(`Unknown geometry asset: ${assetId}`);
    if (instance.assetId !== assetId) {
      instance.assetId = assetId;
      instance.revision++;
    }
    return instance;
  }

  function addOperation(instanceId, operation) {
    const instance = getInstance(instanceId);
    if (!instance) throw new Error(`Unknown geometry instance: ${instanceId}`);
    const normalized = normalizeOperation(operation);
    if (instance.operations.some(item => item.id === normalized.id)) {
      throw new Error(`Operation already exists: ${normalized.id}`);
    }
    instance.operations.push(normalized);
    instance.revision++;
    return normalized;
  }

  function updateOperation(instanceId, operationId, patch = {}) {
    const instance = getInstance(instanceId);
    if (!instance) throw new Error(`Unknown geometry instance: ${instanceId}`);
    const operation = instance.operations.find(item => item.id === operationId);
    if (!operation) throw new Error(`Unknown operation: ${operationId}`);
    if ('type' in patch) operation.type = requireId(patch.type, 'Operation type');
    if ('enabled' in patch) operation.enabled = Boolean(patch.enabled);
    if ('parameters' in patch) operation.parameters = cloneParameters(patch.parameters);
    instance.revision++;
    return operation;
  }

  function moveOperation(instanceId, operationId, targetIndex) {
    const instance = getInstance(instanceId);
    if (!instance) throw new Error(`Unknown geometry instance: ${instanceId}`);
    const fromIndex = instance.operations.findIndex(item => item.id === operationId);
    if (fromIndex < 0) throw new Error(`Unknown operation: ${operationId}`);
    if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= instance.operations.length) {
      throw new RangeError('Target operation index is out of range');
    }
    if (fromIndex === targetIndex) return instance;
    const [operation] = instance.operations.splice(fromIndex, 1);
    instance.operations.splice(targetIndex, 0, operation);
    instance.revision++;
    return instance;
  }

  function removeOperation(instanceId, operationId) {
    const instance = getInstance(instanceId);
    if (!instance) throw new Error(`Unknown geometry instance: ${instanceId}`);
    const index = instance.operations.findIndex(item => item.id === operationId);
    if (index < 0) return null;
    const [removed] = instance.operations.splice(index, 1);
    instance.revision++;
    return removed;
  }

  function removeInstance(id) {
    return instances.delete(id);
  }

  return Object.freeze({
    createAsset,
    createInstance,
    getAsset,
    getInstance,
    replaceAssetData,
    setInstanceAsset,
    addOperation,
    updateOperation,
    moveOperation,
    removeOperation,
    removeInstance,
    get assetCount() { return assets.size; },
    get instanceCount() { return instances.size; },
  });
}
