import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Plane, Vector3 } from '../vendor/three/build/three.module.js';
import { rebaseViewStrokePlaneToAnchor } from '../strokeAnchorPlane.js';

test('Smart Anchor переносит свободную экранную плоскость через выбранную точку штриха', () => {
  const normal = new Vector3(0, 0, 1);
  const workPlane = {
    axis: 'view',
    origin: new Vector3(0, 0, 0),
    forward: normal,
    plane: new Plane(normal.clone(), 0),
  };
  const anchor = new Vector3(1.25, -0.5, -3);
  assert.equal(rebaseViewStrokePlaneToAnchor(workPlane, anchor), true);
  assert.ok(workPlane.origin.distanceTo(anchor) < 1e-10);
  assert.ok(Math.abs(workPlane.plane.distanceToPoint(anchor)) < 1e-10);
  assert.ok(Math.abs(workPlane.plane.distanceToPoint(new Vector3(0, 0, -3))) < 1e-10);
});

test('Smart Anchor не меняет выбранные мировые плоскости XYZ и режим глубины', () => {
  const anchor = new Vector3(1, 2, 3);
  for (const axis of ['x', 'y', 'z', 'viewDepth']) {
    const plane = { axis, origin: new Vector3(), forward: new Vector3(0, 0, 1), plane: new Plane() };
    assert.equal(rebaseViewStrokePlaneToAnchor(plane, anchor), false);
    assert.deepEqual(plane.origin.toArray(), [0, 0, 0]);
  }
});
