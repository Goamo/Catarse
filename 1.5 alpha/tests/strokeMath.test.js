import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dist, densify, densifyPressure, smoothToward, settleStrokeTail, pressureScale, pressureOpacity, PRESSURE_MIN, PRESSURE_MAX,
  distToSegment2D, splitByMask, hash01,
} from '../strokeMath.js';

test('densify: шаг не превышает maxStep и последняя точка — цель', () => {
  const pts = densify([0, 0, 0], [10, 0, 0], 3);
  assert.equal(pts.length, 4);
  assert.deepEqual(pts.at(-1), [10, 0, 0]);
  let prev = [0, 0, 0];
  for (const p of pts) {
    assert.ok(dist(prev, p) <= 3 + 1e-9);
    prev = p;
  }
});

test('densify: одинаковые точки дают пустой результат', () => {
  assert.deepEqual(densify([1, 2, 3], [1, 2, 3], 1), []);
});

test('densify: короткий отрезок даёт одну точку', () => {
  assert.deepEqual(densify([0, 0, 0], [1, 0, 0], 5), [[1, 0, 0]]);
});

test('distToSegment2D: внутри, за концами, вырожденный отрезок', () => {
  assert.equal(distToSegment2D(5, 3, 0, 0, 10, 0), 3);
  assert.equal(distToSegment2D(-4, 3, 0, 0, 10, 0), 5);
  assert.equal(distToSegment2D(13, 4, 0, 0, 10, 0), 5);
  assert.equal(distToSegment2D(3, 4, 0, 0, 0, 0), 5);
});

test('splitByMask: делит на куски между стёртыми точками', () => {
  const pts = [0, 1, 2, 3, 4, 5].map(x => [x, 0, 0]);
  const runs = splitByMask(pts, [false, false, true, false, true, false], 1);
  assert.deepEqual(runs.map(r => r.map(p => p[0])), [[0, 1], [3], [5]]);
});

test('splitByMask: куски короче minPoints отбрасываются', () => {
  const pts = [0, 1, 2, 3, 4].map(x => [x, 0, 0]);
  const runs = splitByMask(pts, [false, true, false, false, false], 2);
  assert.deepEqual(runs.map(r => r.length), [3]);
});

test('splitByMask: ничего не стёрто — один кусок, всё стёрто — пусто', () => {
  const pts = [0, 1, 2].map(x => [x, 0, 0]);
  assert.equal(splitByMask(pts, [false, false, false]).length, 1);
  assert.equal(splitByMask(pts, [true, true, true]).length, 0);
});

test('hash01: детерминирован и лежит в [0, 1)', () => {
  assert.equal(hash01(1.5, -2, 0, 7), hash01(1.5, -2, 0, 7));
  assert.notEqual(hash01(1.5, -2, 0, 7), hash01(1.5, -2, 0, 8));
  for (let i = 0; i < 500; i++) {
    const v = hash01(i * 0.37, i * -1.1, i % 5, i);
    assert.ok(v >= 0 && v < 1);
  }
});

test('densifyPressure: давление плавно меняется и длина совпадает с точками', () => {
  const { points, pressures } = densifyPressure([0, 0, 0], [10, 0, 0], 2.5, 0.2, 0.8);
  assert.equal(points.length, 4);
  assert.equal(pressures.length, points.length);
  assert.ok(Math.abs(pressures.at(-1) - 0.8) < 1e-9);
  assert.ok(pressures.every((p, i) => i === 0 || p > pressures[i - 1]));
});

test('densifyPressure: одинаковые точки дают пустой результат', () => {
  assert.deepEqual(densifyPressure([1, 1, 1], [1, 1, 1], 1, 0.3, 0.9), { points: [], pressures: [] });
});

test('smoothToward: alpha 1 — цель, alpha 0 — остаёмся, середина — посередине', () => {
  assert.deepEqual(smoothToward([0, 0, 0], [10, 20, 30], 1), [10, 20, 30]);
  assert.deepEqual(smoothToward([1, 2, 3], [10, 20, 30], 0), [1, 2, 3]);
  assert.deepEqual(smoothToward([0, 0, 0], [10, 20, 30], 0.5), [5, 10, 15]);
});

test('pressureScale: границы, рост и ограничение вне 0..1', () => {
  assert.equal(pressureScale(0), PRESSURE_MIN);
  assert.ok(Math.abs(pressureScale(1) - PRESSURE_MAX) < 1e-9);
  assert.equal(pressureScale(-5), PRESSURE_MIN);
  assert.ok(Math.abs(pressureScale(7) - PRESSURE_MAX) < 1e-9);
  assert.ok(pressureScale(0.3) < pressureScale(0.6));
  // среднее давление даёт примерно обычную толщину
  assert.ok(Math.abs(pressureScale(0.5) - 1) < 0.1);
});

test('pressureOpacity: бледнеет только при лёгком нажиме, обычное давление — полный цвет', () => {
  assert.ok(pressureOpacity(0) > 0 && pressureOpacity(0) < 0.5);
  assert.ok(pressureOpacity(0.2) < pressureOpacity(0.3));
  assert.equal(pressureOpacity(0.5), 1); // перо без датчика давления (всегда 0,5) рисует сплошным
  assert.equal(pressureOpacity(1), 1);
  assert.equal(pressureOpacity(-1), pressureOpacity(0));
});


test('settleStrokeTail: распределяет коррекцию по последним точкам без отдельного хвоста', () => {
  const points = [[0, 0, 0], [1, 0, 0], [2, 1, 0], [3, 2, 0], [4, 3, 0], [5, 4, 0]];
  const pressures = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7];
  const result = settleStrokeTail(points, pressures, [6, 4, 0], 0.9, 4);
  assert.deepEqual(result.points[0], points[0]);
  assert.deepEqual(result.points.at(-1), [6, 4, 0]);
  assert.equal(result.pressures.at(-1), 0.9);
  assert.ok(result.points[3][0] > points[3][0]);
  assert.ok(result.points[3][0] < result.points.at(-1)[0]);
  assert.ok(result.pressures[3] > pressures[3]);
  assert.equal(points.at(-1)[0], 5); // исходный штрих не мутируется
});

test('settleStrokeTail: корректно обрабатывает единственную точку и пустой штрих', () => {
  assert.deepEqual(settleStrokeTail([[1, 2, 3]], [0.4], [4, 5, 6], 0.8), {
    points: [[4, 5, 6]], pressures: [0.8],
  });
  assert.deepEqual(settleStrokeTail([], [], [4, 5, 6], 0.8), { points: [], pressures: [] });
});
