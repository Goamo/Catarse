// strokeMath.js — чистая геометрия штрихов (без Three.js, поэтому легко тестируется)

export function dist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Добавляет между точками `from` и `to` промежуточные так, чтобы шаг не превышал maxStep.
 * Возвращает новые точки, начиная с первой после `from` и заканчивая `to`.
 * Благодаря этому быстрый ход мыши не оставляет разрывов у спрея и акварели.
 */
export function densify(from, to, maxStep) {
  const d = dist(from, to);
  if (d === 0) return [];
  const n = Math.max(1, Math.ceil(d / maxStep));
  const out = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    out.push([
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
      from[2] + (to[2] - from[2]) * t,
    ]);
  }
  return out;
}

/**
 * То же, что densify, но ещё и плавно меняет давление от pFrom до pTo.
 * Возвращает { points, pressures } одинаковой длины.
 */
export function densifyPressure(from, to, maxStep, pFrom, pTo) {
  const points = densify(from, to, maxStep);
  const n = points.length;
  const pressures = points.map((_, i) => pFrom + (pTo - pFrom) * ((i + 1) / n));
  return { points, pressures };
}

/** Сдвигает точку prev к target на долю alpha (0..1). alpha = 1 — без сглаживания. */
export function smoothToward(prev, target, alpha) {
  return [
    prev[0] + (target[0] - prev[0]) * alpha,
    prev[1] + (target[1] - prev[1]) * alpha,
    prev[2] + (target[2] - prev[2]) * alpha,
  ];
}

/**
 * Плавно распределяет финальную коррекцию сглаженного штриха по нескольким
 * последним точкам. Не добавляет отдельный прямой «хвост», который образует
 * крючок на конце линии.
 */
export function settleStrokeTail(points, pressures, target, targetPressure, tailLength = 6) {
  if (!points.length || !target) return { points, pressures };
  const nextPoints = points.map(point => point.slice());
  const nextPressures = pressures ? pressures.slice() : pressures;
  const count = Math.min(points.length, Math.max(1, Math.floor(tailLength)));
  const start = points.length - count;
  const last = points.at(-1);
  const offset = target.map((value, axis) => value - last[axis]);
  const pressureOffset = pressures && Number.isFinite(targetPressure)
    ? targetPressure - pressures.at(-1)
    : 0;

  for (let i = start; i < points.length; i++) {
    const t = count === 1 ? 1 : (i - start) / (count - 1);
    const weight = t * t * (3 - 2 * t); // smoothstep: без резкого излома в начале коррекции
    nextPoints[i] = points[i].map((value, axis) => value + offset[axis] * weight);
    if (nextPressures && Number.isFinite(targetPressure)) {
      nextPressures[i] = pressures[i] + pressureOffset * weight;
    }
  }
  return { points: nextPoints, pressures: nextPressures };
}

export const PRESSURE_MIN = 0.15; // множитель толщины при самом лёгком нажиме
export const PRESSURE_MAX = 1.6;  // множитель толщины при полном нажиме

/** Множитель толщины кисти по давлению пера (0..1). Среднее давление 0,5 даёт примерно обычную толщину. */
export function pressureScale(pressure, curve = 0.7) {
  const p = Math.min(1, Math.max(0, pressure));
  const exponent = Math.max(0.01, Number(curve) || 0.7);
  return PRESSURE_MIN + (PRESSURE_MAX - PRESSURE_MIN) * Math.pow(p, exponent);
}

const OPACITY_MIN = 0.3;     // доля непрозрачности при самом лёгком нажиме
const OPACITY_FULL_AT = 0.4; // начиная с этого давления кисть держит полную непрозрачность

/** Множитель непрозрачности по давлению: бледнеет только при лёгком нажиме, обычное давление даёт полный цвет. */
export function pressureOpacity(pressure) {
  const p = Math.min(1, Math.max(0, pressure));
  return OPACITY_MIN + (1 - OPACITY_MIN) * Math.min(1, p / OPACITY_FULL_AT);
}

/** Расстояние от точки (px, py) до отрезка a-b на плоскости. */
export function distToSegment2D(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Делит список точек на непрерывные куски из тех, что НЕ стёрты.
 * erased[i] === true — точка i стёрта. Кусок короче minPoints выбрасывается.
 */
export function splitByMask(points, erased, minPoints = 1) {
  const runs = [];
  let run = [];
  for (let i = 0; i < points.length; i++) {
    if (erased[i]) {
      if (run.length >= minPoints) runs.push(run);
      run = [];
    } else {
      run.push(points[i]);
    }
  }
  if (run.length >= minPoints) runs.push(run);
  return runs;
}

/** Детерминированный «случайный» набор из 0..1 по координатам точки — для спрея, чтобы узор не менялся при перерисовке. */
export function hash01(x, y, z, k) {
  let h = Math.imul(Math.round(x * 4096) | 0, 374761393)
        ^ Math.imul(Math.round(y * 4096) | 0, 668265263)
        ^ Math.imul(Math.round(z * 4096) | 0, 2147483647)
        ^ Math.imul(k | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
