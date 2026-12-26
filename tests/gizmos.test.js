import test from 'node:test';
import assert from 'node:assert/strict';
import { createMoveGizmo, createRotateGizmo, createScaleGizmo, setGizmoHover } from '../gizmos.js';

function hitTargets(group) {
  const result = [];
  group.traverse(object => {
    if (object.userData.touchTarget) result.push(object);
  });
  return result;
}

test('Move consists only of six paired rounded arrow grips, with no rings or shafts', () => {
  const gizmo = createMoveGizmo();
  for (const axis of ['x', 'y', 'z']) {
    const group = gizmo.getObjectByName(`${axis}-axis`);
    assert.ok(group, `missing ${axis} move axis`);
    assert.ok(group.getObjectByName(`${axis}-axis-grip-positive`));
    assert.ok(group.getObjectByName(`${axis}-axis-grip-negative`));
    assert.equal(group.children.length, 2, 'each axis has exactly two opposing arrow grips');
    for (const grip of group.children) {
      const body = grip.getObjectByName(`${axis}-axis-grip-body`);
      assert.ok(body?.isMesh);
      assert.equal(body.geometry.type, 'ExtrudeGeometry');
      assert.equal(grip.children.filter(child => child.userData.touchTarget).length, 1);
    }
  }
  assert.equal(hitTargets(gizmo).length, 6);
  assert.ok(!gizmo.getObjectByName('x-rotation-ring'));
  assert.ok(!gizmo.getObjectByName('move-hub-core'));
  assert.ok(!gizmo.getObjectByName('x-shaft'));
  assert.ok(!gizmo.getObjectByName('x-plane'));
});

test('Move arrow grips are placed at both ends of each axis', () => {
  const gizmo = createMoveGizmo();
  for (const axis of ['x', 'y', 'z']) {
    const positive = gizmo.getObjectByName(`${axis}-axis-grip-positive`);
    const negative = gizmo.getObjectByName(`${axis}-axis-grip-negative`);
    assert.ok(positive.position[axis] > 1.5);
    assert.ok(negative.position[axis] < -1.5);
    for (const other of ['x', 'y', 'z'].filter(value => value !== axis)) {
      assert.ok(Math.abs(positive.position[other]) < 1e-10);
      assert.ok(Math.abs(negative.position[other]) < 1e-10);
    }
  }
});

test('Move highlights the selected axis and restores its neutral appearance', () => {
  const gizmo = createMoveGizmo();
  const body = gizmo.getObjectByName('x-axis-grip-body');
  const baseColor = body.material.color.getHex();
  setGizmoHover(gizmo, 'x-axis');
  assert.equal(body.material.color.getHex(), 0xe56b6b);
  setGizmoHover(gizmo, null);
  assert.equal(body.material.color.getHex(), baseColor);
  assert.equal(gizmo.getObjectByName('x-axis').scale.x, 1);
});

test('rotation gizmo retains three uninterrupted soft-beveled rings', () => {
  const gizmo = createRotateGizmo();
  const targets = hitTargets(gizmo);
  for (const axis of ['x', 'y', 'z']) {
    const group = gizmo.getObjectByName(`${axis}-rotation`);
    const ring = gizmo.getObjectByName(`${axis}-rotation-ring`);
    assert.ok(group && ring, `missing ${axis} rotation ring`);
    assert.equal(ring.geometry.type, 'BufferGeometry');
    assert.ok(ring.geometry.getAttribute('position').count > 3000);
    assert.equal(group.children.length, 1, 'Rotate has a ring only, without arrow grips');
    assert.ok(targets.some(target => target.name === `${axis}-rotation`));
  }
  assert.equal(targets.length, 3);
});

test('scale gizmo retains three axis handles and a uniform-scale handle', () => {
  const gizmo = createScaleGizmo();
  const targets = hitTargets(gizmo);
  for (const axis of ['x', 'y', 'z']) {
    assert.ok(gizmo.getObjectByName(`${axis}-scale`));
  }
  assert.ok(gizmo.getObjectByName('uniform-scale'));
  assert.equal(targets.length, 4);
});

test('all gizmos use neutral handles and color only the actively hovered axis', () => {
  const cases = [
    { create: createMoveGizmo, handle: 'x-axis', activeName: 'x-axis-grip-body' },
    { create: createRotateGizmo, handle: 'x-rotation', activeName: 'x-rotation-ring' },
    { create: createScaleGizmo, handle: 'x-scale', activeName: 'x-scale-handle' },
  ];
  for (const item of cases) {
    const gizmo = item.create();
    const active = gizmo.getObjectByName(item.activeName);
    const base = active.material.color.getHex();
    setGizmoHover(gizmo, item.handle);
    assert.equal(active.material.color.getHex(), 0xe56b6b);
    setGizmoHover(gizmo, null);
    assert.equal(active.material.color.getHex(), base);
  }
});

test('scale uniform handle keeps its cool accent only while active', () => {
  const gizmo = createScaleGizmo();
  const handle = gizmo.getObjectByName('uniform-scale-handle');
  const base = handle.material.color.getHex();
  setGizmoHover(gizmo, 'uniform-scale');
  assert.equal(handle.material.color.getHex(), 0x8db7ee);
  setGizmoHover(gizmo, null);
  assert.equal(handle.material.color.getHex(), base);
});


test('each Move arrow has its own invisible hit target named for the axis', () => {
  const gizmo = createMoveGizmo();
  for (const axis of ['x', 'y', 'z']) {
    const group = gizmo.getObjectByName(`${axis}-axis`);
    const targets = group.children.flatMap(grip => grip.children.filter(child => child.userData.touchTarget));
    assert.equal(targets.length, 2);
    assert.ok(targets.every(target => target.name === `${axis}-axis-grip-body`));
  }
});

test('Move arrow bodies reuse one shared rounded arrow geometry', () => {
  const gizmo = createMoveGizmo();
  const bodies = [];
  gizmo.traverse(object => { if (object.name.endsWith('-axis-grip-body') && !object.userData.isOutline && !object.userData.touchTarget) bodies.push(object); });
  assert.equal(bodies.length, 6);
  assert.ok(bodies.every(body => body.geometry === bodies[0].geometry));
});

test('Move arrows use neutral unlit materials', () => {
  const gizmo = createMoveGizmo();
  const bodies = [];
  gizmo.traverse(object => { if (object.name.endsWith('-axis-grip-body') && !object.userData.isOutline && !object.userData.touchTarget) bodies.push(object); });
  assert.ok(bodies.every(body => body.material.isMeshBasicMaterial));
  assert.ok(bodies.every(body => body.material.toneMapped === false));
  assert.ok(bodies.every(body => body.material.color.getHex() === 0xebeff5));
});

test('Move has no remaining legacy plane pads, central hub, or shaft geometry', () => {
  const gizmo = createMoveGizmo();
  for (const name of ['move-hub', 'x-plane', 'y-plane', 'z-plane', 'x-shaft', 'y-shaft', 'z-shaft']) {
    assert.ok(!gizmo.getObjectByName(name), `unexpected legacy part ${name}`);
  }
});

test('Move and Rotate have separate geometry and interaction groups', () => {
  const move = createMoveGizmo();
  const rotate = createRotateGizmo();
  assert.ok(move.getObjectByName('x-axis'));
  assert.ok(!move.getObjectByName('x-rotation'));
  assert.ok(rotate.getObjectByName('x-rotation'));
  assert.ok(!rotate.getObjectByName('x-axis'));
});


test('Move arrows sit closer to the object while remaining symmetric on each axis', () => {
  const gizmo = createMoveGizmo();
  for (const axis of ['x', 'y', 'z']) {
    const group = gizmo.getObjectByName(`${axis}-axis`);
    assert.equal(group.children.length, 2);
    const distances = group.children.map(grip => grip.position.length());
    assert.ok(distances.every(distance => Math.abs(distance - 1.62) < 1e-6));
    assert.ok(group.children[0].position.dot(group.children[1].position) < 0);
  }
});


test('all visible transform gizmo parts use unlit materials independent of scene lights', () => {
  for (const create of [createMoveGizmo, createRotateGizmo, createScaleGizmo]) {
    const gizmo = create();
    const visibleParts = [];
    gizmo.traverse(object => {
      if (!object.isMesh || object.userData.touchTarget) return;
      visibleParts.push(object);
    });
    assert.ok(visibleParts.length > 0);
    for (const part of visibleParts) {
      const materials = Array.isArray(part.material) ? part.material : [part.material];
      assert.ok(materials.every(material => material.isMeshBasicMaterial),
        `${part.name} must not use a light-dependent material`);
      assert.ok(materials.every(material => material.toneMapped === false),
        `${part.name} must not be changed by scene tone mapping`);
    }
  }
});
