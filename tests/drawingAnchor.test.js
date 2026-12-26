import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Object3D, PerspectiveCamera, Vector3 } from '../vendor/three/build/three.module.js';
import { addToLayer, clearLayers, createLayer, setCamera, setContentRoot, setRenderer } from '../globals.js';
import { findDrawingAnchor } from '../drawingAnchor.js';

const camera = new PerspectiveCamera(60, 4 / 3, 0.1, 100);
camera.position.z = 2;
camera.updateMatrixWorld();

beforeEach(() => {
  clearLayers();
  setContentRoot(new Group());
  setCamera(camera);
  setRenderer({ domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) } });
});

function addStroke(layer, points) {
  const stroke = new Object3D();
  stroke.userData.stroke = { points };
  addToLayer(layer, stroke);
  return stroke;
}

function screenPoint(x, y, z) {
  const point = new Vector3(x, y, z).project(camera);
  return { clientX: (1 + point.x) * 400, clientY: (1 - point.y) * 300 };
}

test('глубина середины штриха рассчитывается с учётом перспективы', () => {
  addStroke(createLayer('Рисунок'), [[-1, 0, 0], [1, 0, -2]]);
  const anchor = findDrawingAnchor(screenPoint(0, 0, -1));
  assert.ok(anchor.distanceTo(new Vector3(0, 0, -1)) < 1e-9);
});

test('привязка конца на соседней плоскости находит точку пересечения', () => {
  addStroke(createLayer('Рисунок'), [[-1, 0, 0], [1, 0, -2]]);
  const event = screenPoint(0.25, 0, -1.25);
  event.clientY += 4;
  const anchor = findDrawingAnchor(event, { plane: { axis: 'x', offset: 0.25 } });
  assert.deepEqual(anchor.toArray(), [0.25, 0, -1.25]);
});

test('привязка пропускает скрытый слой и текущий штрих', () => {
  addStroke(createLayer('Скрытый слой', { visible: false }), [[0, 0, 1]]);
  const layer = createLayer('Рисунок');
  addStroke(layer, [[0, 0, -1]]);
  const current = addStroke(layer, [[0, 0, 0]]);
  const anchor = findDrawingAnchor(screenPoint(0, 0, 0), { exclude: current });
  assert.deepEqual(anchor.toArray(), [0, 0, -1]);
});
