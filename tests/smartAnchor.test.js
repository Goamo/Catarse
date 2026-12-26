import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Object3D, PerspectiveCamera, Vector3 } from '../vendor/three/build/three.module.js';
import { addToLayer, clearLayers, createLayer, setCamera, setContentRoot, setRenderer, setCurrentMode } from '../globals.js';
import { findSmartAnchorCandidates, activateSmartAnchor, deactivateSmartAnchor, isSmartAnchorEnabled, selectSmartAnchorAtPointer, updateSmartAnchorPointer, getSmartAnchorPoint, cycleSmartAnchorCandidate } from '../smartAnchor.js';

const camera = new PerspectiveCamera(60, 4 / 3, 0.1, 100);
camera.position.z = 2;
camera.updateMatrixWorld(true);

beforeEach(() => {
  clearLayers();
  setContentRoot(new Group());
  setCamera(camera);
  setRenderer({ domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) } });
  camera.updateMatrixWorld(true);
});

function addStroke(layer, points) {
  const stroke = new Object3D();
  stroke.userData.stroke = { points };
  addToLayer(layer, stroke);
  return stroke;
}
function screenPoint(x,y,z) {
  const p=new Vector3(x,y,z).project(camera);
  return { clientX:(1+p.x)*400, clientY:(1-p.y)*300 };
}

test('Smart Anchor находит ближайший штрих в экранном пространстве и возвращает мировую точку', () => {
  const layer=createLayer('Рисунок');
  addStroke(layer,[[-1,0,0],[1,0,0]]);
  const event=screenPoint(0,0,0);
  const found=findSmartAnchorCandidates(event);
  assert.equal(found.length,1);
  assert.ok(found[0].point.distanceTo(new Vector3(0,0,0))<1e-8);
});
test('Smart Anchor игнорирует скрытые слои и ограничивает число кандидатов тремя', () => {
  addStroke(createLayer('Скрытый',{visible:false}),[[0,0,0],[1,0,0]]);
  const layer=createLayer('Видимый');
  for(let i=0;i<5;i++) addStroke(layer,[[-1,i*.002,0],[1,i*.002,0]]);
  const found=findSmartAnchorCandidates(screenPoint(0,0,0));
  assert.equal(found.length,3);
  assert.ok(found.every(item=>item.layerId===layer.id));
  assert.ok(found[0].distance<=found[1].distance);
});
test('Smart Anchor возвращает разные линии как независимые кандидаты', () => {
  const layer=createLayer('Несколько линий');
  addStroke(layer,[[-1,0,0],[1,0,0]]);
  addStroke(layer,[[-1,.03,0],[1,.03,0]]);
  const found=findSmartAnchorCandidates(screenPoint(0,0,0));
  assert.equal(found.length,2);
  assert.notEqual(found[0].object,found[1].object);
});


test('Smart Anchor можно включить в 3D по удержанию управляющего сигнала и он не блокирует пустое место', () => {
  setCurrentMode('3D');
  assert.equal(activateSmartAnchor(), true);
  assert.equal(isSmartAnchorEnabled(), true);
  assert.equal(selectSmartAnchorAtPointer({ ...screenPoint(0.7, 0.7, 0), button: 0 }), false);
  deactivateSmartAnchor();
  setCurrentMode('2D');
});

test('Smart Anchor показывает hover-кандидата, но клик не подтверждает привязку', () => {
  setCurrentMode('3D');
  const layer = createLayer('Для привязки');
  addStroke(layer, [[-1, 0, 0], [1, 0, 0]]);
  activateSmartAnchor();
  const event = { ...screenPoint(0, 0, 0), button: 0 };
  updateSmartAnchorPointer(event);
  assert.equal(selectSmartAnchorAtPointer(event), false);
  assert.ok(getSmartAnchorPoint().distanceTo(new Vector3(0, 0, 0)) < 1e-8);
  assert.equal(cycleSmartAnchorCandidate(), false);
  assert.equal(isSmartAnchorEnabled(), true);
  deactivateSmartAnchor();
  setCurrentMode('2D');
});
