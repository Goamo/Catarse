// geometryModifiers.js — базовые операции над сериализованной mesh-геометрией.
// Модуль не зависит от Three.js и работает только с Geometry Data payload.

const FORMAT = 'catarse.buffer-geometry';

function vector3(value, fallback, label) {
  const result = value ?? fallback;
  if (!Array.isArray(result) || result.length !== 3 ||
      result.some(component => typeof component !== 'number' || !Number.isFinite(component))) {
    throw new TypeError(`${label} must be an array of three finite numbers`);
  }
  return result;
}

function readTransform(parameters = {}) {
  const translation = vector3(parameters.translation, [0, 0, 0], 'translation');
  const rotation = vector3(parameters.rotation, [0, 0, 0], 'rotation');
  const scale = vector3(parameters.scale, [1, 1, 1], 'scale');
  if (scale.some(component => component <= 0)) {
    throw new RangeError('Scale components must be greater than zero; mirroring is not supported yet');
  }
  return { translation, rotation, scale };
}

// Euler XYZ, in radians. Kept in plain math so the modifier is backend-independent.
function rotateXYZ(x, y, z, rotation) {
  const [rx, ry, rz] = rotation;
  const c1 = Math.cos(rx), c2 = Math.cos(ry), c3 = Math.cos(rz);
  const s1 = Math.sin(rx), s2 = Math.sin(ry), s3 = Math.sin(rz);
  return [
    c2 * c3 * x - c2 * s3 * y + s2 * z,
    (c1 * s3 + s1 * s2 * c3) * x + (c1 * c3 - s1 * s2 * s3) * y - s1 * c2 * z,
    (s1 * s3 - c1 * s2 * c3) * x + (s1 * c3 + c1 * s2 * s3) * y + c1 * c2 * z,
  ];
}

function transformGeometryData(data, parameters) {
  if (!data || data.format !== FORMAT || !data.attributes?.position) {
    throw new TypeError('Transform requires Catarse BufferGeometry mesh data');
  }
  const { translation, rotation, scale } = readTransform(parameters);
  const output = {
    ...data,
    attributes: { ...data.attributes },
    groups: data.groups.map(group => ({ ...group })),
    drawRange: { ...data.drawRange },
  };

  const position = data.attributes.position;
  if (position.itemSize < 3 || position.values.length % position.itemSize !== 0) {
    throw new TypeError('Position attribute must contain XYZ vertices');
  }
  const positions = position.values.slice();
  for (let offset = 0; offset < positions.length; offset += position.itemSize) {
    const scaled = [
      positions[offset] * scale[0],
      positions[offset + 1] * scale[1],
      positions[offset + 2] * scale[2],
    ];
    const rotated = rotateXYZ(...scaled, rotation);
    positions[offset] = rotated[0] + translation[0];
    positions[offset + 1] = rotated[1] + translation[1];
    positions[offset + 2] = rotated[2] + translation[2];
  }
  output.attributes.position = { ...position, arrayType: 'Float32Array', values: positions };

  const tangent = data.attributes.tangent;
  if (tangent) {
    if (tangent.itemSize < 3 || tangent.values.length % tangent.itemSize !== 0) {
      throw new TypeError('Tangent attribute must contain XYZ vectors');
    }
    const tangents = tangent.values.slice();
    for (let offset = 0; offset < tangents.length; offset += tangent.itemSize) {
      const rotated = rotateXYZ(
        tangents[offset] * scale[0],
        tangents[offset + 1] * scale[1],
        tangents[offset + 2] * scale[2],
        rotation,
      );
      const length = Math.hypot(...rotated);
      if (length > 0) {
        tangents[offset] = rotated[0] / length;
        tangents[offset + 1] = rotated[1] / length;
        tangents[offset + 2] = rotated[2] / length;
      }
    }
    output.attributes.tangent = { ...tangent, arrayType: 'Float32Array', values: tangents };
  }

  const normal = data.attributes.normal;
  if (normal) {
    if (normal.itemSize < 3 || normal.values.length % normal.itemSize !== 0) {
      throw new TypeError('Normal attribute must contain XYZ vectors');
    }
    const normals = normal.values.slice();
    for (let offset = 0; offset < normals.length; offset += normal.itemSize) {
      const rotated = rotateXYZ(
        normals[offset] / scale[0],
        normals[offset + 1] / scale[1],
        normals[offset + 2] / scale[2],
        rotation,
      );
      const length = Math.hypot(...rotated);
      if (length > 0) {
        normals[offset] = rotated[0] / length;
        normals[offset + 1] = rotated[1] / length;
        normals[offset + 2] = rotated[2] / length;
      }
    }
    output.attributes.normal = { ...normal, arrayType: 'Float32Array', values: normals };
  }
  return output;
}

/** Регистрирует штатные операции в переданном Geometry Operation Registry. */
export function registerBuiltinGeometryOperations(registry) {
  if (!registry || typeof registry.register !== 'function') {
    throw new TypeError('A Geometry Operation Registry is required');
  }
  if (!registry.has('transform')) {
    registry.register({
      type: 'transform',
      label: 'Transform Geometry',
      inputKinds: ['mesh'],
      outputKinds: ['mesh'],
      validateParameters(parameters) {
        try { readTransform(parameters); return true; }
        catch (error) { return error.message; }
      },
      execute({ data, parameters }) {
        return { data: transformGeometryData(data, parameters), kind: 'mesh' };
      },
    });
  }
  return registry;
}

export { transformGeometryData };
