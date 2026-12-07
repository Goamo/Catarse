import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setHistoryHost, pushAction, undo, redo, canUndo, canRedo, purgeLayer, purgeRigPositionHistory, clearHistory } from '../history.js';

// Минимальная «сцена»: у объекта есть parent, как у Object3D
const scene = new Map(); // layerId -> Set объектов
const rigPositions = new Map();
const rigRotations = new Map();
let changes = 0;

const obj = (name, layerId = 1) => ({ name, parent: null, userData: { layerId }, transform: 'initial' });

setHistoryHost({
  attach(o, layerId) { (scene.get(layerId) ?? scene.set(layerId, new Set()).get(layerId)).add(o); o.parent = {}; },
  detach(o, layerId) { scene.get(layerId)?.delete(o); o.parent = null; },
  applyTransform(o, snapshot) { o.transform = snapshot; },
  applyRigPosition(id, position) { rigPositions.set(id, position); },
  applyRigRotation(id, rotation) { rigRotations.set(id, rotation); },
  onChange() { changes++; },
});

const names = (layerId = 1) => [...(scene.get(layerId) ?? [])].map(o => o.name);
const add = (o) => { scene.get(o.userData.layerId) ?? scene.set(o.userData.layerId, new Set()); scene.get(o.userData.layerId).add(o); o.parent = {}; };

beforeEach(() => {
  clearHistory();
  scene.clear();
  rigPositions.clear();
  rigRotations.clear();
  changes = 0;
});

test('undo/redo добавления', () => {
  const a = obj('a');
  add(a);
  pushAction({ type: 'change', layerId: 1, added: [a], removed: [] });
  assert.deepEqual(names(), ['a']);
  assert.ok(undo());
  assert.deepEqual(names(), []);
  assert.ok(redo());
  assert.deepEqual(names(), ['a']);
});

test('undo/redo удаления возвращает объект', () => {
  const a = obj('a');
  pushAction({ type: 'change', layerId: 1, added: [], removed: [a] });
  undo();
  assert.deepEqual(names(), ['a']);
  redo();
  assert.deepEqual(names(), []);
});

test('стирание: замена одного объекта несколькими отменяется целиком', () => {
  const original = obj('original');
  const p1 = obj('piece1');
  const p2 = obj('piece2');
  add(p1); add(p2);
  pushAction({ type: 'change', layerId: 1, added: [p1, p2], removed: [original] });
  undo();
  assert.deepEqual(names(), ['original']);
  redo();
  assert.deepEqual(names().sort(), ['piece1', 'piece2']);
});

test('transform: undo возвращает снимок before, redo — after', () => {
  const a = obj('a');
  pushAction({ type: 'transform', objects: [a], before: ['B'], after: ['A'] });
  undo();
  assert.equal(a.transform, 'B');
  redo();
  assert.equal(a.transform, 'A');
});

test('новое действие очищает redo', () => {
  const a = obj('a'), b = obj('b');
  add(a);
  pushAction({ type: 'change', layerId: 1, added: [a], removed: [] });
  undo();
  assert.ok(canRedo());
  add(b);
  pushAction({ type: 'change', layerId: 1, added: [b], removed: [] });
  assert.ok(!canRedo());
  assert.ok(!redo());
});

test('пустые действия не попадают в историю', () => {
  pushAction({ type: 'change', layerId: 1, added: [], removed: [] });
  pushAction({ type: 'transform', objects: [], before: [], after: [] });
  assert.ok(!canUndo());
});

test('undo/redo на пустой истории возвращают false', () => {
  assert.equal(undo(), false);
  assert.equal(redo(), false);
});

test('purgeLayer убирает действия только этого слоя', () => {
  const a = obj('a', 1), b = obj('b', 2);
  add(a); add(b);
  pushAction({ type: 'change', layerId: 1, added: [a], removed: [] });
  pushAction({ type: 'change', layerId: 2, added: [b], removed: [] });
  purgeLayer(1);
  undo();
  assert.deepEqual(names(2), []);   // действие слоя 2 осталось и отменилось
  assert.deepEqual(names(1), ['a']); // действие слоя 1 удалено из истории
  assert.ok(!canUndo());
});

test('purgeLayer учитывает и transform-действия по слою объектов', () => {
  const a = obj('a', 1);
  pushAction({ type: 'transform', objects: [a], before: ['B'], after: ['A'] });
  purgeLayer(1);
  assert.ok(!canUndo());
});

test('rig-position отменяется и повторяется независимо от слоёв', () => {
  const before = [0, 0, 1];
  const after = [1, -2, 1];
  pushAction({ type: 'rig-position', id: 'camera', before, after });
  purgeLayer(1);
  assert.ok(undo());
  assert.deepEqual(rigPositions.get('camera'), before);
  assert.ok(redo());
  assert.deepEqual(rigPositions.get('camera'), after);
});

test('rig-rotation отменяется и повторяется независимо от координат объекта', () => {
  const before = [0, 0, 0];
  const after = [-35, 45, 0];
  pushAction({ type: 'rig-rotation', id: 'camera', before, after });
  assert.ok(undo());
  assert.deepEqual(rigRotations.get('camera'), before);
  assert.ok(redo());
  assert.deepEqual(rigRotations.get('camera'), after);
});

test('удаление объекта убирает только его перемещения из истории и повтора', () => {
  const before = [0, 0, 1];
  const after = [1, -2, 1];
  pushAction({ type: 'rig-position', id: 'light', before, after });
  pushAction({ type: 'rig-position', id: 'light', before: after, after: [1, 0, 1] });
  pushAction({ type: 'rig-rotation', id: 'light', before: [0, 0, 0], after: [10, 20, 0] });
  pushAction({ type: 'rig-position', id: 'camera', before, after });
  undo();
  undo();
  undo();
  purgeRigPositionHistory('light');
  assert.equal(canUndo(), false);
  assert.ok(redo());
  assert.equal(canRedo(), false);
  assert.deepEqual(rigPositions.get('light'), after);
  assert.deepEqual(rigPositions.get('camera'), after);
});

test('onChange вызывается при каждом изменении истории', () => {
  const a = obj('a');
  add(a);
  pushAction({ type: 'change', layerId: 1, added: [a], removed: [] });
  const afterPush = changes;
  undo();
  redo();
  assert.equal(changes, afterPush + 2);
});

test('история ограничена по размеру', () => {
  for (let i = 0; i < 250; i++) {
    const o = obj(`o${i}`);
    add(o);
    pushAction({ type: 'change', layerId: 1, added: [o], removed: [] });
  }
  let steps = 0;
  while (undo()) steps++;
  assert.equal(steps, 200);
});


test('geometry-stack: undo/redo восстанавливает процедурные операции', () => {
  const object = {};
  let current = [];
  const before = [];
  const after = [{ id: 'op-1', type: 'transform', enabled: true, parameters: { translation: [1, 0, 0] } }];
  setHistoryHost({
    applyGeometryStack(target, operations) {
      assert.equal(target, object);
      current = structuredClone(operations);
    },
  });
  pushAction({ type: 'geometry-stack', object, before, after });
  assert.equal(undo(), true);
  assert.deepEqual(current, before);
  assert.equal(redo(), true);
  assert.deepEqual(current, after);
});
