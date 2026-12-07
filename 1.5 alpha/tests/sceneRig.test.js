import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene } from '../vendor/three/build/three.module.js';
import { setCamera, setScene } from '../globals.js';
import {
  addRigObject, createDefaultRig, deleteRigObject, getRig, loadRig, normalizeRig, projectCamera,
} from '../sceneRig.js';

beforeEach(() => {
  setScene(new Scene());
  setCamera(new PerspectiveCamera(75, 2, 10, 100));
  loadRig();
});

test('новая сцена содержит активную камеру и направленный свет', () => {
  const { objects, activeCamera } = getRig();
  assert.deepEqual(objects.map(entry => entry.kind), ['camera', 'light']);
  assert.equal(activeCamera, objects[0].id);
  assert.equal(objects[1].lightType, 'directional');
  assert.deepEqual(projectCamera().position.toArray(), objects[0].position);
  assert.ok(projectCamera().near < 1, 'плоскость холста попадает в кадр после отдаления редактора');

  objects[0].position[0] = 4;
  assert.equal(createDefaultRig().objects[0].position[0], 0);
});

test('старый проект открывается без камеры или с автоматическим выбором имеющейся камеры', () => {
  const legacyRig = normalizeRig();
  loadRig(legacyRig);
  assert.equal(projectCamera(), null);

  const { objects } = createDefaultRig();
  assert.equal(normalizeRig({ objects, activeCamera: null }).activeCamera, objects[0].id);
});

test('после удаления активной камеры следующая становится активной', () => {
  const firstCamera = getRig().activeCamera;
  const secondCamera = addRigObject('camera');
  deleteRigObject(firstCamera);
  assert.equal(getRig().activeCamera, secondCamera);
  assert.ok(projectCamera());
  deleteRigObject(secondCamera);
  assert.equal(getRig().activeCamera, null);
  assert.equal(projectCamera(), null);
  const replacement = addRigObject('camera');
  assert.equal(getRig().activeCamera, replacement);
  assert.ok(projectCamera());
});
