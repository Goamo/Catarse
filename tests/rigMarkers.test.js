import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isRigGizmoDragging, isRigMarkerDragging, setRigInteractionMode
} from '../rigMarkers.js';

test('управление камерой и светом не перехватывает ввод до начала перетаскивания', () => {
  assert.equal(isRigGizmoDragging(), false, 'манипулятор свободен при запуске');
  assert.equal(isRigMarkerDragging(), false, 'значки и точка направления свободны при запуске');

  setRigInteractionMode(true);
  setRigInteractionMode(false);
  assert.equal(isRigGizmoDragging(), false);
  assert.equal(isRigMarkerDragging(), false);
});
