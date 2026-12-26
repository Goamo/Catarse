import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxesMayIntersect, isBelowFloor } from '../placementMath.js';

const box = (minX, minY, minZ, maxX, maxY, maxZ) => ({
  min: { x: minX, y: minY, z: minZ },
  max: { x: maxX, y: maxY, z: maxZ },
});

test('раздельные объекты не считаются пересекающимися', () => {
  assert.equal(boxesMayIntersect(box(0, 0, 0, 1, 1, 1), box(2, 2, 2, 3, 3, 3), '3D'), false);
});

test('заметное наложение 2D-объектов обнаруживается без учёта глубины', () => {
  assert.equal(boxesMayIntersect(box(0, 0, 0, 1, 1, 0), box(0.4, 0.4, 0.8, 1.4, 1.4, 0.8), '2D'), true);
});

test('простое касание границ не считается наложением', () => {
  assert.equal(boxesMayIntersect(box(0, 0, 0, 1, 1, 1), box(1, 0, 0, 2, 1, 1), '3D'), false);
});

test('пересечение объёмных 3D-объектов обнаруживается', () => {
  assert.equal(boxesMayIntersect(box(0, 0, 0, 1, 1, 1), box(0.5, 0.5, 0.5, 1.5, 1.5, 1.5), '3D'), true);
});

test('плоский объект внутри объёмного объекта определяется как возможное пересечение', () => {
  assert.equal(boxesMayIntersect(box(0, 0, 0.5, 1, 1, 0.5), box(0.2, 0.2, 0, 0.8, 0.8, 1), '3D'), true);
});

test('проникновение ниже пола определяется с небольшим допуском', () => {
  assert.equal(isBelowFloor(box(0, -0.3, 0, 1, 0.2, 1), -0.25), true);
  assert.equal(isBelowFloor(box(0, -0.251, 0, 1, 0.2, 1), -0.25), false);
});
