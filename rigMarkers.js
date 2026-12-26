// Значки объектов сцены рисуются поверх редактора и не входят в кадры.
import * as THREE from './vendor/three/build/three.module.js';
import * as globals from './globals.js';
import { createMoveGizmo } from './gizmos.js';
import { setGridPreview, setMovementGrid, snapToGrid } from './grid.js';
import { getRig, setRigObjectPosition, setRigObjectRotation, previewLightPosition, previewRigObjectRotation } from './sceneRig.js';
import { pushAction } from './history.js';
import { TAP_SLOP_PX } from './gestureMath.js';
import { t } from './i18n.js';

const markers = new Map();
const viewPoint = new THREE.Vector3();
const offset = new THREE.Vector3();
const AXIS_VECTORS = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
};
const GIZMO_SCREEN_RATIO = 0.21;
const HELPER_RENDER_ORDER = 10000;
const DIRECTION_HANDLE_RADIUS = 15;
const DIRECTION_TARGET_DISTANCE = 2.4;
const AIM_PIXELS_PER_UNIT = 120;
let overlay;
let selectObject;
let updateFields;
let drag = null;
let aimDrag = null;
let selectedId = null;
let interactionMode = false;
let aimMode = false;
let precisionMode = false;
let moveGizmo;
let gizmoDrag = null;

export function setupRigMarkers(onSelect, onMove) {
  overlay = document.getElementById('rigMarkers');
  selectObject = onSelect;
  updateFields = onMove;
  moveGizmo = createMoveGizmo();
  moveGizmo.name = 'rigMoveGizmo';
  moveGizmo.renderOrder = HELPER_RENDER_ORDER;
  moveGizmo.visible = false;
  moveGizmo.traverse(object => {
    object.renderOrder = HELPER_RENDER_ORDER;
    object.userData.isHelper = true;
    if (object.material) {
      object.material.depthTest = false;
      object.material.depthWrite = false;
      object.material.needsUpdate = true;
    }
  });
  globals.scene.add(moveGizmo);
  window.addEventListener('pointermove', moveDrag);
  window.addEventListener('pointermove', moveAimDrag);
  window.addEventListener('pointerup', event => {
    if (drag?.pointerId === event.pointerId) finishDrag(true);
    if (aimDrag?.pointerId === event.pointerId) finishAimDrag(true);
  });
  window.addEventListener('pointercancel', event => {
    if (drag?.pointerId === event.pointerId || aimDrag?.pointerId === event.pointerId) cancelRigDrag();
  });
  window.addEventListener('blur', cancelRigDrag);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') cancelRigDrag();
  });
}

export function setRigInteractionMode(active) {
  interactionMode = Boolean(active);
  if (!interactionMode) {
    cancelRigDrag();
    aimMode = false;
    precisionMode = false;
  }
  if (overlay) {
    overlay.hidden = !interactionMode;
    overlay.classList.toggle('rig-interaction-mode', interactionMode);
    overlay.classList.toggle('rig-aim-mode', aimMode);
    overlay.classList.toggle('rig-precision-mode', precisionMode);
  }
  if (interactionMode) updateRigMarkers();
  else updateRigGizmo();
}

export function isRigInteractionModeActive() {
  return interactionMode;
}

export function setRigAimMode(active) {
  aimMode = Boolean(active) && interactionMode && Boolean(selectedId);
  if (aimMode) precisionMode = false;
  if (overlay) {
    overlay.classList.toggle('rig-aim-mode', aimMode);
    overlay.classList.toggle('rig-precision-mode', precisionMode);
  }
  updateRigMarkers();
}

export function isRigAimModeActive() {
  return aimMode;
}

export function setRigPrecisionMode(active) {
  precisionMode = Boolean(active) && interactionMode && Boolean(selectedId);
  if (precisionMode) aimMode = false;
  if (overlay) {
    overlay.classList.toggle('rig-precision-mode', precisionMode);
    overlay.classList.toggle('rig-aim-mode', aimMode);
  }
  updateRigMarkers();
}

export function isRigPrecisionModeActive() {
  return precisionMode;
}

export function renderRigMarkers(objects, selectedId, activeCamera) {
  if (!overlay) return;
  const ids = new Set(objects.map(entry => entry.id));
  for (const [id, marker] of markers) {
    if (ids.has(id)) continue;
    if (drag?.id === id || aimDrag?.id === id) cancelRigDrag();
    marker.button.remove();
    marker.directionHandle.remove();
    marker.directionLine.remove();
    markers.delete(id);
  }
  for (const entry of objects) {
    let marker = markers.get(entry.id);
    if (!marker) {
      marker = createMarker(entry.id);
      markers.set(entry.id, marker);
      overlay.append(marker.directionLine, marker.directionHandle, marker.button);
    }
    marker.entry = entry;
    marker.button.dataset.kind = entry.kind;
    marker.icon.setAttribute('href', entry.kind === 'camera' ? '#icon-camera' : '#icon-scene-light');
    const name = t('rig.' + entry.kind, { number: entry.name });
    marker.caption.textContent = entry.name;
    const label = entry.id === activeCamera ? t('rig.activeLabel', { name }) : name;
    marker.button.setAttribute('aria-label', label);
    marker.button.title = label;
    marker.directionHandle.setAttribute('aria-label', t('rig.dragDirection'));
    marker.directionHandle.title = t('rig.dragDirection');
  }
  selectRigMarker(selectedId);
  updateRigMarkers();
}

export function selectRigMarker(id) {
  const nextId = id ?? null;
  if (nextId !== selectedId) {
    aimMode = false;
    precisionMode = false;
    overlay?.classList.remove('rig-aim-mode', 'rig-precision-mode');
  }
  selectedId = nextId;
  for (const [key, { button }] of markers) {
    button.setAttribute('aria-pressed', String(key === selectedId));
  }
  updateRigGizmo();
}

function createMarker(id) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'rig-marker';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('icon');
  svg.setAttribute('aria-hidden', 'true');
  const icon = document.createElementNS(svg.namespaceURI, 'use');
  svg.append(icon);
  const caption = document.createElement('span');
  caption.className = 'rig-marker-name';
  caption.setAttribute('aria-hidden', 'true');
  button.append(svg, caption);

  const directionLine = document.createElement('div');
  directionLine.className = 'rig-direction-line';
  directionLine.hidden = true;
  const directionHandle = document.createElement('button');
  directionHandle.type = 'button';
  directionHandle.className = 'rig-direction-handle';
  directionHandle.title = t('rig.dragDirection');
  directionHandle.setAttribute('aria-label', t('rig.dragDirection'));
  directionHandle.hidden = true;
  directionHandle.addEventListener('pointerdown', event => beginAimDrag(event, id));
  directionHandle.addEventListener('click', event => event.stopPropagation());
  directionHandle.addEventListener('lostpointercapture', event => {
    if (aimDrag?.pointerId === event.pointerId) cancelRigDrag();
  });

  button.addEventListener('pointerdown', event => beginDrag(event, id));
  button.addEventListener('lostpointercapture', event => {
    if (drag?.pointerId === event.pointerId) cancelRigDrag();
  });
  button.addEventListener('click', () => selectObject(id));
  return { button, icon, caption, directionLine, directionHandle };
}

function projectPosition(position, canvas) {
  viewPoint.fromArray(position).applyMatrix4(globals.camera.matrixWorldInverse);
  // У объектов в точке обзора и за ней остаётся доступная метка.
  const depth = -viewPoint.z > globals.camera.near ? -viewPoint.z : Math.max(0.45, 2 * globals.camera.near);
  const units = 2 * depth / (canvas.height * globals.camera.projectionMatrix.elements[5]);
  return {
    x: canvas.left + canvas.width / 2 + viewPoint.x / units,
    y: canvas.top + canvas.height / 2 - viewPoint.y / units,
    units,
  };
}

function clampCenter(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function placeMarker(x, y, width, height, top, bottom, placed) {
  const fits = next => placed.every(point => Math.abs(point.x - x) >= (point.width + width) / 2 + 4 ||
    Math.abs(point.y - next) >= (point.height + height) / 2 + 4);
  if (fits(y)) return y;
  for (let shift = height + 4; shift <= bottom - top; shift += height + 4) {
    if (y + shift <= bottom && fits(y + shift)) return y + shift;
    if (y - shift >= top && fits(y - shift)) return y - shift;
  }
  return y;
}

function placeDirectionHandle(anchor, dx, dy, radius, bounds, placed) {
  const handleRadius = DIRECTION_HANDLE_RADIUS;
  const left = bounds.left + handleRadius;
  const right = bounds.right - handleRadius;
  const top = bounds.top + handleRadius;
  const bottom = bounds.bottom - handleRadius;
  const angle = Math.hypot(dx, dy) > 1 ? Math.atan2(dy, dx) : 0;
  const distance = radius + handleRadius + 10;
  let fallback;
  for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
    const direction = angle + turn * Math.PI / 4;
    const x = anchor.x + distance * Math.cos(direction);
    const y = anchor.y + distance * Math.sin(direction);
    if (x < left || x > right || y < top || y > bottom) continue;
    fallback ??= { x, y };
    if (placed.every(marker => Math.hypot(marker.x - x, marker.y - y) >=
        Math.max(marker.width, marker.height) / 2 + handleRadius + 3)) return { x, y };
  }
  return fallback ?? { x: clampCenter(anchor.x + distance, left, right), y: clampCenter(anchor.y, top, bottom) };
}

export function updateRigMarkers() {
  if (!overlay || overlay.hidden || markers.size === 0) {
    if (moveGizmo) moveGizmo.visible = false;
    return;
  }
  const bounds = overlay.getBoundingClientRect();
  const canvas = globals.renderer.domElement.getBoundingClientRect();
  const placed = [];
  for (const marker of markers.values()) {
    const { button, entry, directionLine, directionHandle } = marker;
    const width = button.offsetWidth;
    const height = button.offsetHeight;
    const activeDrag = drag?.entry === entry ? drag : gizmoDrag?.entry === entry ? gizmoDrag : null;
    const position = activeDrag?.position ?? entry.position;
    const point = projectPosition(position, canvas);
    const x = clampCenter(point.x, bounds.left + width / 2, bounds.right - width / 2);
    const top = bounds.top + height / 2;
    const bottom = bounds.bottom - height / 2;
    const anchorY = clampCenter(point.y, top, bottom);
    const y = placeMarker(x, anchorY, width, height, top, bottom, placed);
    marker.projection = point;
    marker.anchor = { x, y };
    placed.push({ x, y, width, height });
    button.style.transform = `translate(${x - bounds.left - width / 2}px, ${y - bounds.top - height / 2}px)`;

    const showDirection = aimMode && entry.id === selectedId;
    directionHandle.hidden = !showDirection;
    directionLine.hidden = !showDirection;
  }
  if (aimMode && markers.has(selectedId)) updateDirectionHandle(markers.get(selectedId), bounds, canvas, placed);
  updateRigGizmo();
}

function updateDirectionHandle(marker, bounds, canvas, placed) {
  const { anchor, button, directionHandle, directionLine, entry, projection } = marker;
  const radius = DIRECTION_HANDLE_RADIUS;
  const drag = aimDrag?.id === entry.id ? aimDrag : null;
  const worldTarget = new THREE.Vector3(...entry.position).addScaledVector(
    directionForRotation(entry.rotation), DIRECTION_TARGET_DISTANCE,
  );
  const target = projectPosition(worldTarget.toArray(), canvas);
  const position = drag?.position ?? placeDirectionHandle(
    anchor, target.x - projection.x, target.y - projection.y, Math.max(button.offsetWidth, button.offsetHeight) / 2, bounds, placed,
  );
  marker.aimAnchor = position;
  directionHandle.style.transform = `translate(${position.x - bounds.left - radius}px, ${position.y - bounds.top - radius}px)`;
  const dx = position.x - anchor.x;
  const dy = position.y - anchor.y;
  directionLine.style.width = `${Math.hypot(dx, dy)}px`;
  directionLine.style.transform = `translate(${anchor.x - bounds.left}px, ${anchor.y - bounds.top}px) rotate(${Math.atan2(dy, dx)}rad)`;
}

function directionForRotation(rotation) {
  return new THREE.Vector3(0, 0, -1)
    .applyEuler(new THREE.Euler(...rotation.map(THREE.MathUtils.degToRad), 'YXZ'))
    .normalize();
}

function beginDrag(event, id) {
  if (event.button !== 0 || drag || aimDrag) return;
  const marker = markers.get(id);
  if (!marker?.anchor) return;
  const { entry, button, projection, anchor } = marker;
  selectObject(id);
  drag = {
    id, entry, button, pointerId: event.pointerId,
    before: [...entry.position], position: entry.position,
    startX: event.clientX, startY: event.clientY,
    adjustX: anchor.x - projection.x, adjustY: anchor.y - projection.y,
    units: projection.units,
    orientation: globals.camera.getWorldQuaternion(new THREE.Quaternion()),
    in2D: globals.currentMode === '2D',
  };
  button.setPointerCapture(event.pointerId);
}

function moveDrag(event) {
  if (drag?.pointerId !== event.pointerId) return;
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  if (drag.position === drag.entry.position && Math.hypot(dx, dy) <= TAP_SLOP_PX) return;
  // Для метки у края отсчёт начинается от её видимого положения.
  offset.set((dx + drag.adjustX) * drag.units, -(dy + drag.adjustY) * drag.units, 0)
    .applyQuaternion(drag.orientation);
  if (drag.in2D) offset.z = 0;
  const position = drag.before.map((coordinate, axis) => coordinate + offset.getComponent(axis));
  if (!position.every(Number.isFinite)) return;
  drag.position = position;
  previewLightPosition(drag.id, position);
  updateFields(drag.id, position);
  updateRigMarkers();
}

function beginAimDrag(event, id) {
  if (event.button !== 0 || aimDrag || drag || !aimMode) return;
  const marker = markers.get(id);
  if (!marker?.aimAnchor || id !== selectedId) return;
  event.preventDefault();
  event.stopPropagation();
  const entry = marker.entry;
  aimDrag = {
    id, entry, pointerId: event.pointerId, button: marker.directionHandle,
    startX: event.clientX, startY: event.clientY, anchor: marker.aimAnchor,
    orientation: globals.camera.getWorldQuaternion(new THREE.Quaternion()),
    direction: directionForRotation(entry.rotation),
    before: [...entry.rotation], rotation: [...entry.rotation],
  };
  marker.directionHandle.setPointerCapture(event.pointerId);
}

function rotationFromDirection(origin, direction) {
  const target = origin.clone().add(direction);
  const aimingCamera = new THREE.PerspectiveCamera();
  aimingCamera.position.copy(origin);
  aimingCamera.up.set(0, 1, 0);
  aimingCamera.lookAt(target);
  const euler = new THREE.Euler().setFromQuaternion(aimingCamera.quaternion, 'YXZ');
  return [euler.x, euler.y, euler.z].map(THREE.MathUtils.radToDeg);
}

function moveAimDrag(event) {
  if (!aimDrag || event.pointerId !== aimDrag.pointerId) return;
  const bounds = overlay.getBoundingClientRect();
  const radius = DIRECTION_HANDLE_RADIUS;
  const { anchor, startX, startY, entry, orientation } = aimDrag;
  const x = clampCenter(anchor.x + event.clientX - startX, bounds.left + radius, bounds.right - radius);
  const y = clampCenter(anchor.y + event.clientY - startY, bounds.top + radius, bounds.bottom - radius);
  aimDrag.position = { x, y };
  offset.set(x - anchor.x, anchor.y - y, 0).divideScalar(AIM_PIXELS_PER_UNIT).applyQuaternion(orientation);
  const direction = aimDrag.direction.clone().add(offset);
  if (direction.lengthSq() >= 0.0025) {
    aimDrag.rotation = offset.lengthSq() < 1e-8
      ? [...aimDrag.before]
      : rotationFromDirection(new THREE.Vector3(...entry.position), direction.normalize());
    aimDrag.rotation[2] = aimDrag.before[2];
  }
  previewRigObjectRotation(aimDrag.id, aimDrag.rotation);
  updateFields(aimDrag.id, undefined, aimDrag.rotation);
  updateRigMarkers();
}

function finishAimDrag(commit) {
  if (!aimDrag) return;
  const current = aimDrag;
  aimDrag = null;
  if (current.button.hasPointerCapture(current.pointerId)) current.button.releasePointerCapture(current.pointerId);
  if (!getRig().objects.includes(current.entry)) return;
  const after = current.rotation;
  const changed = current.before.some((value, index) => Math.abs(value - after[index]) > 1e-6);
  if (commit && changed) {
    setRigObjectRotation(current.id, after);
    pushAction({ type: 'rig-rotation', id: current.id, before: current.before, after: [...after] });
  } else {
    previewRigObjectRotation(current.id, current.entry.rotation);
    updateFields(current.id);
  }
  updateRigMarkers();
}

function updateRigGizmo() {
  if (!moveGizmo || !overlay || overlay.hidden || drag || !precisionMode) {
    if (moveGizmo) moveGizmo.visible = false;
    return;
  }
  const entry = getRig().objects.find(object => object.id === selectedId);
  if (!entry) {
    moveGizmo.visible = false;
    return;
  }

  moveGizmo.visible = true;
  moveGizmo.position.fromArray(gizmoDrag?.entry === entry ? gizmoDrag.position : entry.position);
  const distance = globals.camera.position.distanceTo(moveGizmo.position);
  moveGizmo.scale.setScalar(Math.max(0.05, distance * GIZMO_SCREEN_RATIO));

  // В 2D доступны только X/Y. В 3D также доступны оси и плоскости перемещения.
  for (const child of moveGizmo.children) {
    child.visible = child.name.endsWith('-plane')
      ? globals.currentMode === '3D'
      : !(globals.currentMode === '2D' && child.name === 'z-axis');
  }
  moveGizmo.updateMatrixWorld(true);
}

function setRayFromEvent(event) {
  const rect = globals.renderer.domElement.getBoundingClientRect();
  globals.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  globals.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  globals.raycaster.setFromCamera(globals.mouse, globals.camera);
}

function handleFromHit(hit) {
  let node = hit.object;
  while (node.parent && node.parent !== moveGizmo) node = node.parent;
  return node.name;
}

function axisDragPlane(axisVector, point) {
  const cameraDirection = globals.camera.getWorldDirection(new THREE.Vector3());
  const normal = new THREE.Vector3().crossVectors(axisVector, cameraDirection);
  normal.crossVectors(normal, axisVector).normalize();
  return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point);
}

export function tryStartRigGizmoDrag(event) {
  if (event.button !== 0 || gizmoDrag || drag || !moveGizmo?.visible ||
      event.ctrlKey || event.metaKey) return false;
  setRayFromEvent(event);
  const line = globals.raycaster.params.Line;
  const previousThreshold = line.threshold;
  line.threshold = (event.pointerType === 'mouse' ? 0.15 : 0.25) * moveGizmo.scale.x;
  moveGizmo.updateMatrixWorld(true);
  const hits = globals.raycaster.intersectObjects(moveGizmo.children.filter(child => child.visible), true);
  line.threshold = previousThreshold;
  const visibleHit = hits.find(({ object }) => !object.userData.touchTarget);
  const touchHit = hits[0];
  const hit = visibleHit ?? (event.pointerType !== 'mouse' ? touchHit : null);
  if (!hit) return false;

  const handle = handleFromHit(hit);
  const [axis, kind] = handle.split('-');
  const entry = getRig().objects.find(object => object.id === selectedId);
  if (!entry || !AXIS_VECTORS[axis]) return false;

  const center = new THREE.Vector3().fromArray(entry.position);
  const moveNormal = kind === 'plane' ? axis : null;
  const normal = moveNormal ? AXIS_VECTORS[axis] : axisDragPlane(AXIS_VECTORS[axis], center).normal;
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, center);
  if (Math.abs(plane.normal.dot(globals.raycaster.ray.direction)) < 1e-5) return false;
  const start = new THREE.Vector3();
  if (!globals.raycaster.ray.intersectPlane(plane, start)) return false;

  gizmoDrag = {
    id: entry.id,
    entry,
    pointerId: event.pointerId,
    before: [...entry.position],
    position: [...entry.position],
    center,
    axis,
    moveNormal,
    plane,
    start,
    rawDelta: null,
    snap: event.shiftKey,
  };
  setMovementGrid(center, axis, moveNormal, null);
  setGridPreview(event.shiftKey);
  return true;
}

function applyRigGizmoDelta() {
  if (!gizmoDrag?.rawDelta) return;
  const { axis, center, moveNormal, rawDelta, before, snap } = gizmoDrag;
  const delta = rawDelta.clone();
  if (snap) {
    const components = moveNormal
      ? ['x', 'y', 'z'].filter(component => component !== moveNormal)
      : [axis];
    for (const component of components) {
      delta[component] = snapToGrid(center[component] + delta[component]) - center[component];
    }
  }
  const position = before.map((value, index) => value + delta.getComponent(index));
  if (!position.every(Number.isFinite)) return;
  gizmoDrag.position = position;
  previewLightPosition(gizmoDrag.id, position);
  updateFields(gizmoDrag.id, position);
  updateRigGizmo();
}

export function moveRigGizmoDrag(event) {
  if (!gizmoDrag || event.pointerId !== gizmoDrag.pointerId) return;
  setRayFromEvent(event);
  const point = new THREE.Vector3();
  if (!globals.raycaster.ray.intersectPlane(gizmoDrag.plane, point)) return;
  const delta = point.sub(gizmoDrag.start);
  if (!gizmoDrag.moveNormal) delta.multiply(AXIS_VECTORS[gizmoDrag.axis]);
  else delta[gizmoDrag.moveNormal] = 0;
  gizmoDrag.rawDelta = delta;
  applyRigGizmoDelta();
}

export function updateRigGizmoSnap(active) {
  if (!gizmoDrag || gizmoDrag.snap === active) return;
  gizmoDrag.snap = active;
  setGridPreview(active);
  applyRigGizmoDelta();
}

export function isRigGizmoDragging() {
  return gizmoDrag !== null;
}

export function isRigMarkerDragging() {
  return drag !== null || aimDrag !== null;
}

export function endRigGizmoDrag(event) {
  if (!gizmoDrag || event.pointerId !== gizmoDrag.pointerId) return;
  const current = gizmoDrag;
  gizmoDrag = null;
  setMovementGrid(null);
  setGridPreview(false);
  const canvas = globals.renderer.domElement;
  if (canvas.hasPointerCapture(event.pointerId)) {
    try { canvas.releasePointerCapture(event.pointerId); } catch { /* Указатель уже освобождён. */ }
  }
  if (event.type !== 'pointerup') {
    previewLightPosition(current.id, current.entry.position);
    updateFields(current.id);
    updateRigGizmo();
    return;
  }
  const after = current.position;
  const changed = current.before.some((value, index) => Math.abs(value - after[index]) > 1e-10);
  if (changed) {
    setRigObjectPosition(current.id, after);
    pushAction({ type: 'rig-position', id: current.id, before: current.before, after: [...after] });
  } else {
    previewLightPosition(current.id, current.entry.position);
    updateFields(current.id);
  }
  updateRigGizmo();
}

function finishDrag(commit) {
  if (!drag) return;
  const { id, entry, button, pointerId, before, position } = drag;
  drag = null;
  if (button.hasPointerCapture(pointerId)) button.releasePointerCapture(pointerId);
  if (position === entry.position || !getRig().objects.includes(entry)) return;
  if (commit) {
    setRigObjectPosition(id, position);
    pushAction({ type: 'rig-position', id, before, after: position });
  } else {
    previewLightPosition(id, entry.position);
    updateFields(id);
  }
}

export function cancelRigDrag() {
  finishDrag(false);
  finishAimDrag(false);
  if (gizmoDrag) endRigGizmoDrag({ pointerId: gizmoDrag.pointerId, type: 'pointercancel' });
}
