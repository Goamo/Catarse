// geometryOperations.js — реестр и исполнитель процедурного стека.
// Не зависит от Three.js: операции получают непрозрачный payload и возвращают новый payload.
import { GEOMETRY_KINDS } from './geometryCore.js';

const KIND_SET = new Set(GEOMETRY_KINDS);

function cloneParameters(value) {
  if (value == null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('Operation parameters must be an object');
  }
  return JSON.parse(JSON.stringify(value));
}

function normalizeKinds(kinds, label) {
  if (kinds == null) return [...GEOMETRY_KINDS];
  if (!Array.isArray(kinds) || kinds.length === 0 || kinds.some(kind => !KIND_SET.has(kind))) {
    throw new TypeError(`${label} must contain supported geometry kinds`);
  }
  return [...new Set(kinds)];
}

/** Изолированный реестр: конкретные алгоритмы подключаются отдельными модулями. */
export function createGeometryOperationRegistry() {
  const operations = new Map();

  function register(definition = {}) {
    const { type, execute, validateParameters = null } = definition;
    if (typeof type !== 'string' || !type.trim()) throw new TypeError('Operation type must be a non-empty string');
    if (typeof execute !== 'function') throw new TypeError(`Operation "${type}" must provide execute()`);
    if (operations.has(type)) throw new Error(`Geometry operation already registered: ${type}`);
    if (validateParameters !== null && typeof validateParameters !== 'function') {
      throw new TypeError('validateParameters must be a function');
    }

    const descriptor = Object.freeze({
      type,
      label: typeof definition.label === 'string' ? definition.label : type,
      inputKinds: Object.freeze(normalizeKinds(definition.inputKinds, 'inputKinds')),
      outputKinds: Object.freeze(normalizeKinds(definition.outputKinds, 'outputKinds')),
      validateParameters,
      execute,
    });
    operations.set(type, descriptor);
    return descriptor;
  }

  return Object.freeze({
    register,
    get(type) { return operations.get(type) ?? null; },
    has(type) { return operations.has(type); },
    list() { return [...operations.values()]; },
    get size() { return operations.size; },
  });
}

/**
 * Выполняет включённые операции строго по порядку стека.
 * При неизвестной операции, несовместимом типе или ошибке вычисления стек останавливается:
 * частичный результат возвращается только как диагностические данные и не маскируется под успех.
 */
export function evaluateGeometryStack({ asset, instance, registry, context = {} } = {}) {
  if (!asset || typeof asset !== 'object' || !KIND_SET.has(asset.kind)) {
    throw new TypeError('A valid geometry asset is required');
  }
  if (!instance || typeof instance !== 'object' || !Array.isArray(instance.operations)) {
    throw new TypeError('A valid geometry instance is required');
  }
  if (!registry || typeof registry.get !== 'function') {
    throw new TypeError('A geometry operation registry is required');
  }
  if (instance.assetId && instance.assetId !== asset.id) {
    throw new Error('Geometry instance does not reference the supplied asset');
  }

  let data = asset.data;
  let kind = asset.kind;
  const applied = [];
  const skipped = [];
  const errors = [];

  for (let index = 0; index < instance.operations.length; index++) {
    const operation = instance.operations[index];
    if (!operation || operation.enabled === false) {
      skipped.push({ index, id: operation?.id ?? null, reason: 'disabled' });
      continue;
    }

    const descriptor = registry.get(operation.type);
    if (!descriptor) {
      errors.push({ index, id: operation.id ?? null, type: operation.type ?? null, code: 'unknown-operation' });
      break;
    }
    if (!descriptor.inputKinds.includes(kind)) {
      errors.push({
        index, id: operation.id ?? null, type: operation.type,
        code: 'incompatible-input-kind', actual: kind, expected: [...descriptor.inputKinds],
      });
      break;
    }

    let parameters;
    try {
      parameters = cloneParameters(operation.parameters);
      if (descriptor.validateParameters) {
        const validation = descriptor.validateParameters(parameters);
        if (validation !== true && validation != null) {
          throw new TypeError(typeof validation === 'string' ? validation : 'Invalid operation parameters');
        }
      }
      const result = descriptor.execute({
        data,
        kind,
        parameters,
        asset,
        instance,
        operation,
        context,
        index,
      });
      if (!result || typeof result !== 'object' || !Object.hasOwn(result, 'data')) {
        throw new TypeError('Operation execute() must return an object containing data');
      }
      const nextKind = result.kind ?? kind;
      if (!descriptor.outputKinds.includes(nextKind)) {
        throw new TypeError(`Unsupported output geometry kind: ${nextKind}`);
      }
      data = result.data;
      kind = nextKind;
      applied.push({ index, id: operation.id ?? null, type: operation.type });
    } catch (error) {
      errors.push({
        index,
        id: operation.id ?? null,
        type: operation.type,
        code: 'execution-failed',
        message: error instanceof Error ? error.message : String(error),
      });
      break;
    }
  }

  return Object.freeze({
    ok: errors.length === 0,
    data,
    kind,
    applied: Object.freeze(applied),
    skipped: Object.freeze(skipped),
    errors: Object.freeze(errors),
    sourceRevision: asset.revision ?? 0,
    stackRevision: instance.revision ?? 0,
  });
}
