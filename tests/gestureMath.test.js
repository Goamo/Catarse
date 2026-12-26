import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gestureState, gestureDelta, clampScale, isTap } from '../gestureMath.js';

test('gestureState: центр, расстояние и угол', () => {
  const s = gestureState({ x: 0, y: 0 }, { x: 30, y: 40 });
  assert.equal(s.cx, 15);
  assert.equal(s.cy, 20);
  assert.equal(s.dist, 50);
  assert.ok(Math.abs(s.angle - Math.atan2(40, 30)) < 1e-12);
});

test('gestureDelta: пальцы разошлись вдвое — масштаб 2, поворота нет', () => {
  const prev = gestureState({ x: 0, y: 0 }, { x: 100, y: 0 });
  const next = gestureState({ x: -50, y: 0 }, { x: 150, y: 0 });
  const d = gestureDelta(prev, next);
  assert.equal(d.scale, 2);
  assert.equal(d.rotation, 0);
});

test('gestureDelta: поворот по часовой стрелке на экране даёт положительный угол', () => {
  const prev = gestureState({ x: 0, y: 0 }, { x: 100, y: 0 });
  const next = gestureState({ x: 0, y: 0 }, { x: 0, y: 100 }); // правый палец ушёл вниз
  assert.ok(Math.abs(gestureDelta(prev, next).rotation - Math.PI / 2) < 1e-12);
});

test('gestureDelta: переход через ±π не даёт скачка на 2π', () => {
  const prev = { cx: 0, cy: 0, dist: 100, angle: Math.PI - 0.05 };
  const next = { cx: 0, cy: 0, dist: 100, angle: -Math.PI + 0.05 };
  assert.ok(Math.abs(gestureDelta(prev, next).rotation - 0.1) < 1e-12);
});

test('gestureDelta: нулевое расстояние не ломает масштаб', () => {
  const d = gestureDelta({ dist: 0, angle: 0 }, { dist: 50, angle: 0 });
  assert.equal(d.scale, 1);
});

test('clampScale: использует широкий диапазон приближения и отдаления', () => {
  const minDistance = 0.0001;
  const maxDistance = 10000;
  assert.equal(clampScale(1, 2, minDistance, maxDistance), 2); // 1/2 = 0.5, в пределах
  assert.ok(Math.abs(clampScale(1, 100000, minDistance, maxDistance) - 1 / minDistance) < 1e-6);
  assert.ok(Math.abs(clampScale(10, 0.0001, minDistance, maxDistance) - 10 / maxDistance) < 1e-9);
  assert.equal(clampScale(0, 2, minDistance, maxDistance), 1);
  assert.equal(clampScale(1, 0, minDistance, maxDistance), 1);
});

test('isTap: короткое неподвижное касание — тап', () => {
  assert.equal(isTap({ duration: 120, moved: false }), true);
  assert.equal(isTap({ duration: 120, moved: true }), false);
  assert.equal(isTap({ duration: 900, moved: false }), false);
});
