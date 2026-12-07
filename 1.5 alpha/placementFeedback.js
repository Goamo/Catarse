// Визуальная подсказка при перемещении фигур: зелёное — свободное место,
// красное — возможное наложение или пересечение пола. Перемещение не блокируется.
import * as THREE from './vendor/three/build/three.module.js';
import * as globals from './globals.js';
import { getRig } from './sceneRig.js';
import { boxesMayIntersect, isBelowFloor } from './placementMath.js';
import { t } from './i18n.js';

const FLOOR_Y = -0.25;
const HELPER_ORDER = 9900;
const VALID_COLOR = 0x20b978;
const INVALID_COLOR = 0xef4444;
const MIN_FOOTPRINT = 0.025;

let footprint;
let outline;
let status;
let lastStatus = '';

function ensureHelpers() {
  if (footprint) return;
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.MeshBasicMaterial({
    color: VALID_COLOR,
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
  });
  footprint = new THREE.Mesh(geometry, material);
  footprint.name = 'placementFootprint';
  footprint.userData.isHelper = true;
  footprint.renderOrder = HELPER_ORDER;
  footprint.visible = false;
  globals.scene.add(footprint);

  outline = new THREE.Box3Helper(new THREE.Box3(), VALID_COLOR);
  outline.name = 'placementBounds';
  outline.userData.isHelper = true;
  outline.renderOrder = HELPER_ORDER + 1;
  outline.material.transparent = true;
  outline.material.opacity = 0.95;
  outline.material.depthTest = false;
  outline.material.depthWrite = false;
  outline.visible = false;
  globals.scene.add(outline);

  status = document.getElementById('placementStatus');
}

function setStatus(message, invalid) {
  if (!status) status = document.getElementById('placementStatus');
  if (!status) return;
  const key = `${invalid ? 'bad' : 'good'}|${message}`;
  if (key !== lastStatus) {
    status.textContent = message;
    lastStatus = key;
  }
  status.hidden = false;
  status.dataset.state = invalid ? 'invalid' : 'valid';
}

function hideStatus() {
  if (!status) status = document.getElementById('placementStatus');
  if (status) status.hidden = true;
  lastStatus = '';
}

function boundsForObject(object) {
  object.updateWorldMatrix?.(true, true);
  const bounds = new THREE.Box3();

  if (object.userData?.isStroke && Array.isArray(object.userData.stroke?.points)) {
    const points = object.userData.stroke.points;
    for (const point of points) {
      if (Array.isArray(point) && point.length >= 3 && point.every(Number.isFinite)) {
        bounds.expandByPoint(new THREE.Vector3(point[0], point[1], point[2]));
      }
    }
    if (!bounds.isEmpty()) {
      const stroke = object.userData.stroke;
      const padding = Math.max(0.002, (stroke.style?.thickness ?? 4) * (stroke.upp ?? 0.002));
      bounds.expandByScalar(padding);
      return bounds;
    }
  }

  object.traverse?.(child => {
    if (!child.geometry) return;
    if (child.isInstancedMesh && typeof child.computeBoundingBox === 'function') child.computeBoundingBox();
    if (!child.geometry.boundingBox) child.geometry.computeBoundingBox?.();
    if (child.isInstancedMesh && child.boundingBox) {
      bounds.union(child.boundingBox.clone().applyMatrix4(child.matrixWorld));
    } else if (child.geometry.boundingBox) {
      bounds.union(child.geometry.boundingBox.clone().applyMatrix4(child.matrixWorld));
    }
  });
  return bounds.isEmpty() ? null : bounds;
}

function visibleContentObjects() {
  return globals.layers.filter(layer => layer.visible)
    .flatMap(layer => layer.group.children.filter(object => object.userData?.isPrimitive || object.userData?.isStroke));
}

function collectFeedback(selectedObjects) {
  const selected = new Set(selectedObjects);
  const selectedBounds = [];
  for (const object of selectedObjects) {
    const bounds = boundsForObject(object);
    if (bounds && !bounds.isEmpty()) selectedBounds.push({ object, bounds });
  }
  if (!selectedBounds.length) return null;

  const combined = new THREE.Box3();
  for (const item of selectedBounds) combined.union(item.bounds);

  let overlaps = 0;
  const obstacles = visibleContentObjects().filter(object => !selected.has(object));
  for (const obstacle of obstacles) {
    const obstacleBounds = boundsForObject(obstacle);
    if (!obstacleBounds) continue;
    if (selectedBounds.some(item => boxesMayIntersect(item.bounds, obstacleBounds, globals.currentMode))) overlaps++;
  }

  const stageEnabled = getRig().stageEnabled;
  const belowFloor = globals.currentMode === '3D' && stageEnabled &&
    selectedBounds.some(item => isBelowFloor(item.bounds, FLOOR_Y));

  return { bounds: combined, overlaps, belowFloor, stageEnabled };
}

export function updatePlacementFeedback(selectedObjects) {
  if (!selectedObjects?.length || !globals.scene) {
    clearPlacementFeedback();
    return;
  }
  ensureHelpers();
  const result = collectFeedback(selectedObjects);
  if (!result) {
    clearPlacementFeedback();
    return;
  }

  const invalid = result.overlaps > 0 || result.belowFloor;
  const color = invalid ? INVALID_COLOR : VALID_COLOR;
  const bounds = result.bounds;
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());

  footprint.material.color.setHex(color);
  footprint.visible = true;
  footprint.rotation.set(0, 0, 0);
  if (globals.currentMode === '3D') {
    footprint.rotation.x = -Math.PI / 2;
    const planeY = result.stageEnabled ? FLOOR_Y + 0.003 : bounds.min.y + 0.003;
    footprint.position.set(center.x, planeY, center.z);
    footprint.scale.set(Math.max(MIN_FOOTPRINT, size.x), Math.max(MIN_FOOTPRINT, size.z), 1);
  } else {
    footprint.position.set(center.x, center.y, bounds.max.z + 0.003);
    footprint.scale.set(Math.max(MIN_FOOTPRINT, size.x), Math.max(MIN_FOOTPRINT, size.y), 1);
  }

  outline.box.copy(bounds);
  outline.material.color.setHex(color);
  outline.visible = true;

  const reasons = [];
  if (result.belowFloor) reasons.push(t('placement.belowFloor'));
  if (result.overlaps) reasons.push(t('placement.overlap', { count: result.overlaps }));
  setStatus(reasons.length ? reasons.join(' · ') : t('placement.valid'), invalid);
}

export function clearPlacementFeedback() {
  if (footprint) footprint.visible = false;
  if (outline) outline.visible = false;
  hideStatus();
}
