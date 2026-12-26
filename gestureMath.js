// gestureMath.js — чистая математика жестов двумя пальцами (без Three.js, поэтому легко тестируется)

export const ROTATION_DEADZONE = (8 * Math.PI) / 180; // поворот включается, когда пальцы повернулись больше чем на 8°
export const TAP_MAX_MS = 350;                        // касание длиннее — уже не «тап»
export const TAP_SLOP_PX = 14;                        // палец сдвинулся дальше — это жест, а не тап

/** Центр, расстояние и угол между двумя точками (угол — в экранных координатах, ось Y вниз). */
export function gestureState(a, b) {
  return {
    cx: (a.x + b.x) / 2,
    cy: (a.y + b.y) / 2,
    dist: Math.hypot(b.x - a.x, b.y - a.y),
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

/** Во сколько раз изменилось расстояние между пальцами и на сколько повернулась пара (−π..π). */
export function gestureDelta(prev, next) {
  const scale = prev.dist > 0 && next.dist > 0 ? next.dist / prev.dist : 1;
  let rotation = next.angle - prev.angle;
  while (rotation > Math.PI) rotation -= 2 * Math.PI;
  while (rotation <= -Math.PI) rotation += 2 * Math.PI;
  return { scale, rotation };
}

/** Ограничивает масштаб так, чтобы расстояние до холста dist / scale осталось в [min, max]. */
export function clampScale(dist, scale, min, max) {
  if (!(dist > 0) || !(scale > 0)) return 1;
  const target = Math.min(max, Math.max(min, dist / scale));
  return dist / target;
}

export function isTap({ duration, moved }) {
  return !moved && duration < TAP_MAX_MS;
}
