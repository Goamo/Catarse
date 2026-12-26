// Геометрия подсказки размещения. Проверка намеренно ориентировочная:
// она использует ограничивающие коробки, а не точное пересечение полигонов.
const AXES = ['x', 'y', 'z'];
const EPSILON = 1e-4;
const PLANAR_LIMIT = 0.008;
const MIN_AREA_RATIO = 0.1;
const MIN_VOLUME_RATIO = 0.06;

function extent(box, axis) {
  return Math.max(0, box.max[axis] - box.min[axis]);
}

function overlapLength(a, b, axis) {
  return Math.max(0, Math.min(a.max[axis], b.max[axis]) - Math.max(a.min[axis], b.min[axis]));
}

function smallestAxis(box) {
  return AXES.reduce((best, axis) => extent(box, axis) < extent(box, best) ? axis : best, 'x');
}

function axesExcept(axis) {
  return AXES.filter(value => value !== axis);
}

function projectedArea(box, axes) {
  return axes.reduce((area, axis) => area * Math.max(EPSILON, extent(box, axis)), 1);
}

function projectedOverlapRatio(a, b, axes) {
  const [u, v] = axes;
  const overlapU = overlapLength(a, b, u);
  const overlapV = overlapLength(a, b, v);
  if (overlapU <= EPSILON || overlapV <= EPSILON) return 0;
  const overlap = overlapU * overlapV;
  return overlap / Math.max(EPSILON, Math.min(projectedArea(a, axes), projectedArea(b, axes)));
}

function planeInsideBox(planeBox, solidBox, normalAxis) {
  const coordinate = (planeBox.min[normalAxis] + planeBox.max[normalAxis]) / 2;
  return coordinate >= solidBox.min[normalAxis] - PLANAR_LIMIT &&
    coordinate <= solidBox.max[normalAxis] + PLANAR_LIMIT;
}

export function isBelowFloor(box, floorY, epsilon = 0.002) {
  return Number.isFinite(floorY) && box.min.y < floorY - epsilon;
}

/**
 * Returns true when two bounds overlap enough to be worth warning about.
 * In 2D, depth is ignored because objects are layered on the same drawing plane.
 * In 3D, planar objects are tested against solids as surfaces; solid pairs use volume.
 */
export function boxesMayIntersect(a, b, mode = '3D') {
  if (!a || !b) return false;

  if (mode === '2D') {
    return projectedOverlapRatio(a, b, ['x', 'y']) >= MIN_AREA_RATIO;
  }

  const thinA = extent(a, smallestAxis(a)) <= PLANAR_LIMIT ? smallestAxis(a) : null;
  const thinB = extent(b, smallestAxis(b)) <= PLANAR_LIMIT ? smallestAxis(b) : null;

  if (thinA !== null && thinB !== null) {
    if (thinA !== thinB) {
      // Две плоскости, пересекающиеся под углом: проверяем их общие габариты по всем осям.
      return AXES.every(axis => overlapLength(a, b, axis) > PLANAR_LIMIT);
    }
    const axis = thinA;
    const aPlane = (a.min[axis] + a.max[axis]) / 2;
    const bPlane = (b.min[axis] + b.max[axis]) / 2;
    if (Math.abs(aPlane - bPlane) > PLANAR_LIMIT * 2) return false;
    return projectedOverlapRatio(a, b, axesExcept(axis)) >= MIN_AREA_RATIO;
  }

  if (thinA !== null || thinB !== null) {
    const planeBox = thinA !== null ? a : b;
    const solidBox = thinA !== null ? b : a;
    const axis = thinA ?? thinB;
    return planeInsideBox(planeBox, solidBox, axis) &&
      projectedOverlapRatio(planeBox, solidBox, axesExcept(axis)) >= MIN_AREA_RATIO;
  }

  const overlap = AXES.reduce((volume, axis) => volume * overlapLength(a, b, axis), 1);
  if (overlap <= EPSILON) return false;
  const minVolume = Math.min(AXES.reduce((v, axis) => v * extent(a, axis), 1),
    AXES.reduce((v, axis) => v * extent(b, axis), 1));
  return overlap / Math.max(EPSILON, minVolume) >= MIN_VOLUME_RATIO;
}
