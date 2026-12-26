// geometryDataAdapter.js — граница между Three.js BufferGeometry и данными Geometry Core.
// Runtime-объекты Three.js не попадают в сериализуемые Geometry Asset payload.
import * as THREE from './vendor/three/build/three.module.js';

const FORMAT = 'catarse.buffer-geometry';
const VERSION = 1;
const ARRAY_TYPES = Object.freeze({
  Float32Array,
  Float64Array,
  Uint8Array,
  Uint8ClampedArray,
  Uint16Array,
  Uint32Array,
  Int8Array,
  Int16Array,
  Int32Array,
});
const MAX_ATTRIBUTE_VALUES = 30_000_000;

function assertFiniteArray(values, label) {
  if (!Array.isArray(values) || values.length > MAX_ATTRIBUTE_VALUES) {
    throw new TypeError(`${label} must be an array within the supported size limit`);
  }
  for (let i = 0; i < values.length; i++) {
    if (typeof values[i] !== 'number' || !Number.isFinite(values[i])) {
      throw new TypeError(`${label}[${i}] must be a finite number`);
    }
  }
}

function normalizeAttribute(attribute, name) {
  if (!attribute || !attribute.isBufferAttribute || attribute.isInterleavedBufferAttribute) {
    throw new TypeError(`Attribute "${name}" must be a non-interleaved BufferAttribute`);
  }
  const arrayType = attribute.array?.constructor?.name;
  if (!ARRAY_TYPES[arrayType]) throw new TypeError(`Unsupported array type for attribute "${name}"`);
  const values = Array.from(attribute.array);
  assertFiniteArray(values, `Attribute "${name}"`);
  return {
    itemSize: attribute.itemSize,
    normalized: Boolean(attribute.normalized),
    arrayType,
    usage: attribute.usage,
    values,
  };
}

/** Преобразует BufferGeometry в JSON-совместимый payload без потери атрибутов и групп. */
export function bufferGeometryToData(geometry) {
  if (!geometry?.isBufferGeometry) throw new TypeError('A Three.js BufferGeometry is required');
  const attributes = {};
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    attributes[name] = normalizeAttribute(attribute, name);
  }
  if (!attributes.position) throw new TypeError('Geometry must contain a position attribute');

  const index = geometry.index ? Array.from(geometry.index.array) : null;
  if (index) {
    assertFiniteArray(index, 'Geometry index');
    const vertexCount = attributes.position.values.length / attributes.position.itemSize;
    if (index.some(value => !Number.isInteger(value) || value < 0 || value >= vertexCount)) {
      throw new RangeError('Geometry index contains an out-of-range vertex');
    }
  }

  return {
    format: FORMAT,
    version: VERSION,
    attributes,
    index,
    groups: geometry.groups.map(group => ({
      start: group.start, count: group.count, materialIndex: group.materialIndex,
    })),
    drawRange: { start: geometry.drawRange.start, count: Number.isFinite(geometry.drawRange.count) ? geometry.drawRange.count : null },
  };
}

/** Проверяет payload до выделения GPU/runtime ресурсов. */
export function validateGeometryData(data) {
  if (!data || data.format !== FORMAT || data.version !== VERSION) {
    throw new TypeError('Unsupported Catarse BufferGeometry data format');
  }
  if (!data.attributes || typeof data.attributes !== 'object' || Array.isArray(data.attributes)) {
    throw new TypeError('Geometry attributes are required');
  }
  const position = data.attributes.position;
  if (!position || !Number.isInteger(position.itemSize) || position.itemSize < 3) {
    throw new TypeError('A position attribute with itemSize >= 3 is required');
  }
  for (const [name, attribute] of Object.entries(data.attributes)) {
    if (!attribute || !Number.isInteger(attribute.itemSize) || attribute.itemSize < 1 ||
        !ARRAY_TYPES[attribute.arrayType]) {
      throw new TypeError(`Invalid attribute definition: ${name}`);
    }
    assertFiniteArray(attribute.values, `Attribute "${name}"`);
    if (attribute.values.length % attribute.itemSize !== 0) {
      throw new RangeError(`Attribute "${name}" length is not divisible by itemSize`);
    }
    if (attribute.values.length / attribute.itemSize !== position.values.length / position.itemSize) {
      throw new RangeError(`Attribute "${name}" vertex count does not match position`);
    }
  }
  if (data.index !== null) {
    assertFiniteArray(data.index, 'Geometry index');
    const vertexCount = position.values.length / position.itemSize;
    if (data.index.some(value => !Number.isInteger(value) || value < 0 || value >= vertexCount)) {
      throw new RangeError('Geometry index contains an out-of-range vertex');
    }
  }
  if (!Array.isArray(data.groups) || data.groups.some(group =>
    !Number.isInteger(group.start) || group.start < 0 ||
    !Number.isInteger(group.count) || group.count < 0 ||
    !Number.isInteger(group.materialIndex) || group.materialIndex < 0
  )) throw new TypeError('Invalid geometry groups');
  const elementCount = data.index === null
    ? position.values.length / position.itemSize
    : data.index.length;
  if (!data.drawRange || !Number.isInteger(data.drawRange.start) ||
      !(Number.isInteger(data.drawRange.count) || data.drawRange.count === null) ||
      data.drawRange.start < 0 || (data.drawRange.count !== null && data.drawRange.count < 0) ||
      data.drawRange.start > elementCount ||
      (data.drawRange.count !== null && data.drawRange.start + data.drawRange.count > elementCount)) {
    throw new TypeError('Invalid geometry draw range');
  }
  if (data.groups.some(group => group.start + group.count > elementCount)) {
    throw new RangeError('Geometry group exceeds the available elements');
  }
  return true;
}

/** Создаёт независимый Three.js BufferGeometry из проверенного payload. */
export function bufferGeometryFromData(data) {
  validateGeometryData(data);
  const geometry = new THREE.BufferGeometry();
  try {
    for (const [name, attribute] of Object.entries(data.attributes)) {
      const ArrayType = ARRAY_TYPES[attribute.arrayType];
      const buffer = new ArrayType(attribute.values);
      const result = new THREE.BufferAttribute(buffer, attribute.itemSize, attribute.normalized);
      if (Number.isInteger(attribute.usage)) result.setUsage(attribute.usage);
      geometry.setAttribute(name, result);
    }
    if (data.index !== null) geometry.setIndex(data.index);
    for (const group of data.groups) geometry.addGroup(group.start, group.count, group.materialIndex);
    geometry.setDrawRange(data.drawRange.start, data.drawRange.count === null ? Infinity : data.drawRange.count);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  } catch (error) {
    geometry.dispose();
    throw error;
  }
}

export const GEOMETRY_DATA_FORMAT = FORMAT;
