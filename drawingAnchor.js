import { Vector3, Vector4, Matrix4 } from './vendor/three/build/three.module.js';
import { camera, layers, renderer } from './globals.js';

const PICK_RADIUS = 10;
const PLANE_TOLERANCE = 1e-5;

// Поиск точки по видимой линии в экранных координатах.
// В 1.2.11 вызывается только по явной команде «Взять глубину с линии».
export function findDrawingAnchor(event, { plane, exclude, preferEnds = false } = {}) {
  const rect = renderer.domElement.getBoundingClientRect();
  const projection = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  let previous = new Vector4();
  let next = new Vector4();
  const crossing = new Vector4();
  let bestScore = Infinity;
  let bestDepth = Infinity;
  let bestPoint = null;

  function project(point, out) {
    out.set(point[0], point[1], point[2], 1).applyMatrix4(projection);
    if (out.w < camera.near || out.w > camera.far) return false;
    out.x = rect.left + rect.width * (1 + out.x / out.w) / 2;
    out.y = rect.top + rect.height * (1 - out.y / out.w) / 2;
    return true;
  }

  function consider(x, y, depth, from, to = from, fraction = 0, endpoint = false) {
    const distance = Math.hypot(event.clientX - x, event.clientY - y);
    if (distance > PICK_RADIUS) return;
    const score = distance - (preferEnds && endpoint ? 6 : 0);
    if (score > bestScore || (score === bestScore && depth >= bestDepth)) return;
    bestScore = score;
    bestDepth = depth;
    bestPoint = from.map((value, i) => value + fraction * (to[i] - value));
  }

  const planeAxis = plane ? ['x', 'y', 'z'].indexOf(plane.axis) : -1;
  for (const layer of layers) {
    if (!layer.group.visible) continue;
    for (const object of layer.group.children) {
      const points = object.userData.stroke?.points;
      if (!points?.length || !object.visible || object === exclude) continue;
      let previousVisible = false;
      let previousDistance = 0;
      for (let index = 0; index < points.length; index++) {
        const point = points[index];
        const visible = project(point, next);
        const distance = plane ? point[planeAxis] - plane.offset : 0;
        const onPlane = Math.abs(distance) <= PLANE_TOLERANCE;
        if (visible && onPlane) consider(next.x, next.y, next.w, point, point, 0, index === 0 || index === points.length - 1);

        if (index && onPlane && Math.abs(previousDistance) <= PLANE_TOLERANCE && previousVisible && visible) {
          const dx = next.x - previous.x;
          const dy = next.y - previous.y;
          const lengthSquared = dx * dx + dy * dy;
          if (lengthSquared > 0) {
            const screenFraction = ((event.clientX - previous.x) * dx + (event.clientY - previous.y) * dy) / lengthSquared;
            if (screenFraction > 0 && screenFraction < 1) {
              // Доля отрезка на экране отличается от доли в перспективной 3D-сцене.
              const fraction = screenFraction * previous.w / ((1 - screenFraction) * next.w + screenFraction * previous.w);
              const depth = previous.w + fraction * (next.w - previous.w);
              consider(previous.x + screenFraction * dx, previous.y + screenFraction * dy, depth, points[index - 1], point, fraction);
            }
          }
        } else if (index && distance * previousDistance < 0) {
          const from = points[index - 1];
          const fraction = previousDistance / (previousDistance - distance);
          const intersection = from.map((value, i) => value + fraction * (point[i] - value));
          if (project(intersection, crossing)) consider(crossing.x, crossing.y, crossing.w, intersection);
        }
        const projected = previous;
        previous = next;
        next = projected;
        previousVisible = visible;
        previousDistance = distance;
      }
    }
  }
  return bestPoint ? new Vector3().fromArray(bestPoint) : null;
}
