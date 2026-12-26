import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveDrawingPlaneSettings, screenDeltaToDepth } from '../drawingPlaneMath.js';

test('по умолчанию можно выбрать экранную плоскость', () => {
  assert.deepEqual(resolveDrawingPlaneSettings('view', { view: 0 }, false), {
    axis: 'view', offset: 0, snap: false,
  });
});

test('плоскость глубины включается отдельным жестом', () => {
  assert.deepEqual(resolveDrawingPlaneSettings('viewDepth', { viewDepth: 0 }, false), {
    axis: 'viewDepth', offset: 0, snap: false,
  });
});

test('координата выбранной плоскости берётся из её собственного поля', () => {
  assert.deepEqual(resolveDrawingPlaneSettings('y', { x: 2, y: -1.25, z: 0 }, false), {
    axis: 'y', offset: -1.25, snap: false,
  });
});

test('привязка задаётся отдельно от оси и координаты', () => {
  assert.deepEqual(resolveDrawingPlaneSettings('x', { x: 0.7 }, true), {
    axis: 'x', offset: 0.7, snap: true,
  });
});

test('неизвестная ось безопасно возвращает XY', () => {
  assert.deepEqual(resolveDrawingPlaneSettings('unknown', { z: 4 }, false), {
    axis: 'z', offset: 4, snap: false,
  });
});

test('в глубинном жесте вертикаль экрана становится направлением камеры', () => {
  assert.deepEqual(screenDeltaToDepth(10, 20, 0.5), { right: 5, forward: 10 });
  assert.deepEqual(screenDeltaToDepth(0, -20, 0.5), { right: 0, forward: -10 });
});

test('некорректная координата не допускается', () => {
  assert.throws(() => resolveDrawingPlaneSettings('z', { z: Number.NaN }, false), TypeError);
});
