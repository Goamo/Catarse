// transformTools.js — выбор фигур, перемещение (T), поворот (R), масштаб (S), удаление (Delete), копия (Ctrl+D).
// Все изменения записываются в историю, поэтому их можно отменить.
import * as THREE from './vendor/three/build/three.module.js';
import * as globals from './globals.js';
import { pushAction } from './history.js';
import { updateObjectList } from './objectPanel.js';
import { createMoveGizmo, createRotateGizmo, createScaleGizmo, setGizmoHover } from './gizmos.js';
import { scheduleAutosave } from './project.js';
import { getEditingPlaneNormal, setEditingGridCenter, setGridPreview, setMovementGrid, setRotationGrid, snapToGrid } from './grid.js';
import { DEFAULT_SCALE } from './primitives.js';
import {
  addPrimitiveGeometryOperation,
  clonePrimitiveGeometryBinding,
  evaluateAndApplyPrimitiveMeshGeometry,
  getPrimitiveGeometry,
  movePrimitiveGeometryOperation,
  removePrimitiveGeometryOperation,
  updatePrimitiveGeometryOperation,
} from './geometryBindings.js';
import { updatePoseButton } from './timeline.js';
import { t, onLanguageChange } from './i18n.js';
import { updatePlacementFeedback, clearPlacementFeedback } from './placementFeedback.js';
import { shouldIsolateBodyDragSelection, resolveLayerObject } from './selectionPolicy.js';
import { isOutlinerSelectable } from './outlinerModel.js';

const GIZMO_FACTORIES = { move: createMoveGizmo, rotate: createRotateGizmo, scale: createScaleGizmo };
const AXIS_VECTORS = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const SCALE_SENSITIVITY = 0.5;
const MIN_SCALE = 0.1;

let mode = null;                 // null | 'move' | 'rotate' | 'scale'
const selected = new Set();      // выбранные фигуры
const boxes = new Map();         // фигура -> рамка выделения
let groupOutline;
const groupBounds = new THREE.Box3();
const objectBounds = new THREE.Box3();
const gizmos = new Map();
let gizmo = null;
let drag = null;                 // состояние текущего перетаскивания
let selectingMultiple = false;
let lastMode = 'move';
let directSelection = true;
let panelCollapsed = false;
let propertiesPanel;
let propertiesButton;
let propertyInputs;
let geometryStackPanel;
let geometryStackOperations;
let transformReadout;

// Пока включён любой режим, мышь управляет фигурами, а не кистью
export function isTransformModeActive() {
  return mode !== null;
}

export function getTransformMode() {
  return mode;
}

export function isTransformDragging() {
  return drag !== null;
}

export function selectedSceneObject() {
  if (selected.size !== 1) return null;
  const [object] = selected;
  return object.userData.sceneId ? object : null;
}

/** Selection bridge for the Scene Outliner. Group selection is an explicit multi-object selection. */
export function selectSceneObjects(objects, { additive = false } = {}) {
  const eligible = [...new Set(objects)].filter(object =>
    object && (object.userData.isPrimitive || object.userData.isStroke) &&
    object.parent?.visible && !object.userData.outlinerLocked &&
    selectableObjects().includes(object),
  );
  if (!additive) clearSelection();
  for (const object of eligible) {
    selected.add(object);
    if (!boxes.has(object)) createSelectionBox(object);
  }
  if (eligible.length) {
    mode = 'move';
    lastMode = 'move';
    selectingMultiple = false;
    panelCollapsed = false;
  }
  rebuildGizmo();
  return eligible.length;
}

export function getSelectedSceneObjects() {
  return [...selected];
}

// === Режимы ===
export function setMode(next) {
  if (!directSelection) return;
  cancelTransformDrag();
  mode = globals.currentMode === '3D' ? next : mode === next ? null : next;
  lastMode = next;
  panelCollapsed = false;
  selectingMultiple = false;
  if (mode === null) clearSelection();
  rebuildGizmo();
  updateButtons();
}

export function exitAllModes() {
  cancelTransformDrag();
  mode = null;
  selectingMultiple = false;
  clearSelection();
  rebuildGizmo();
  updateButtons();
}

function updateButtons() {
  const in3D = globals.currentMode === '3D';
  const hasSelection = selected.size > 0;
  const panel = document.getElementById('transformPanel');
  // Не показываем плавающую панель, пока пользователь рисует или ещё не выбрал объект.
  // В 3D она появляется только вместе с выбранной фигурой и следует за ней.
  panel.hidden = !hasSelection || mode === null;
  panel.classList.toggle('is-object-attached', in3D && hasSelection && mode !== null);
  panel.classList.toggle('collapsed', in3D && panelCollapsed);
  const collapseButton = document.getElementById('collapseTransformButton');
  collapseButton.hidden = !in3D;
  collapseButton.textContent = panelCollapsed ? '▸' : '▾';
  collapseButton.setAttribute('aria-expanded', String(!panelCollapsed));
  const interactionTrigger = document.getElementById('objectInteractionTrigger');
  const interactionSwitch = document.getElementById('objectInteractionSwitch');
  interactionTrigger?.classList.toggle('is-enabled', directSelection);
  interactionTrigger?.setAttribute('aria-label', t('workspace.objectInteraction'));
  interactionSwitch?.setAttribute('aria-checked', String(directSelection));
  const interactionState = directSelection ? t('workspace.objectInteractionOn') : t('workspace.objectInteractionOff');
  if (interactionSwitch) interactionSwitch.querySelector('[data-i18n]')?.replaceChildren(interactionState);
  document.querySelectorAll('#transformPanel [data-mode]').forEach(button => {
    const active = button.dataset.mode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const multiButton = document.getElementById('multiSelectButton');
  multiButton.hidden = mode === null;
  multiButton.classList.toggle('active', selectingMultiple);
  updatePoseButton();
  multiButton.setAttribute('aria-pressed', String(selectingMultiple));
}

// === Выделение ===
function selectionCenter() {
  const center = new THREE.Vector3();
  selected.forEach(obj => center.add(obj.position));
  return center.divideScalar(selected.size);
}

// Служебные объекты рисуются поверх содержимого всех слоёв (у Group renderOrder становится порядком группы)
const HELPER_RENDER_ORDER = 10000;

function createSelectionBox(object) {
  let box;
  if (object.userData.isStroke || !object.geometry) {
    // Штрих — Object3D/Group с дочерними линиями и штампами, а не Mesh.
    // Для него используем рамку по фактическим границам всего объекта.
    object.updateWorldMatrix(true, true);
    const bounds = new THREE.Box3().setFromObject(object);
    if (bounds.isEmpty()) bounds.setFromCenterAndSize(object.position, new THREE.Vector3(0.1, 0.1, 0.01));
    box = new THREE.Box3Helper(bounds, 0xffa500);
    box.userData.boundsHelper = true;
    box.material.transparent = true;
    box.material.opacity = 0.9;
    box.material.depthTest = false;
    box.material.depthWrite = false;
  } else {
    box = new THREE.Group();
    box.add(new THREE.Mesh(
      object.geometry.clone(),
      new THREE.MeshBasicMaterial({ color: 0xffa500, transparent: true, opacity: 0.5, side: THREE.DoubleSide, wireframe: true })
    ));
  }
  box.renderOrder = HELPER_RENDER_ORDER;
  box.userData.isHelper = true;
  syncBox(object, box);
  globals.scene.add(box);
  boxes.set(object, box);
}

function syncBox(object, box) {
  if (box.userData.boundsHelper) {
    object.updateWorldMatrix(true, true);
    box.box.setFromObject(object);
    box.updateMatrixWorld(true);
    return;
  }
  box.position.copy(object.position);
  box.quaternion.copy(object.quaternion);
  box.scale.copy(object.scale);
}

function removeSelectionBox(object) {
  const box = boxes.get(object);
  if (!box) return;
  globals.scene.remove(box);
  if (box.userData.boundsHelper) {
    box.geometry.dispose();
    box.material.dispose();
  } else {
    box.children[0].geometry.dispose();
    box.children[0].material.dispose();
  }
  boxes.delete(object);
}

function clearSelection() {
  [...boxes.keys()].forEach(removeSelectionBox);
  selected.clear();
}

function select(object, additive) {
  if (additive) {
    if (selected.has(object)) {
      selected.delete(object);
      removeSelectionBox(object);
    } else {
      selected.add(object);
      createSelectionBox(object);
    }
  } else if (selected.size !== 1 || !selected.has(object)) {
    clearSelection();
    selected.add(object);
    createSelectionBox(object);
  }
}

function rebuildGizmo() {
  if (gizmo) {
    globals.scene.remove(gizmo);
    gizmo = null;
  }
  if (mode && selected.size > 0 && !selectingMultiple) {
    if (!gizmos.has(mode)) {
      const helper = GIZMO_FACTORIES[mode]();
      helper.renderOrder = HELPER_RENDER_ORDER;
      gizmos.set(mode, helper);
    }
    gizmo = gizmos.get(mode);
    const editingNormal = getEditingPlaneNormal();
    if (mode === 'move') {
      const normal = editingNormal ?? (globals.currentMode === '2D' ? 'z' : null);
      for (const child of gizmo.children) {
        child.visible = child.name.endsWith('-plane')
          ? globals.currentMode === '3D' && (!normal || child.name === `${normal}-plane`)
          : child.name !== `${normal}-axis`;
      }
    }
    if (mode === 'scale') {
      for (const child of gizmo.children) {
        if (globals.currentMode === '2D') {
          child.visible = child.name === 'x-scale' || child.name === 'y-scale';
        } else if (child.name === 'uniform-scale') {
          child.visible = true;
        }
      }
    }
    if (mode === 'rotate') {
      const allowTilt = globals.currentMode === '3D' && selected.size === 1;
      const normal = globals.currentMode === '2D' ? 'z' : editingNormal ?? (allowTilt ? null : 'z');
      for (const child of gizmo.children) {
        child.visible = normal === null || child.name === `${normal}-rotation`;
      }
    }
    globals.scene.add(gizmo);
  }
  syncAll();
  updateButtons();
}

// Ручки должны выглядеть одинаково крупными на экране при любом расстоянии до камеры
const GIZMO_SCREEN_RATIO = 0.21;

// The transform dock follows the selected object in 3D, keeping the canvas clear
// in drawing mode and keeping controls close to the object they affect.
function updateTransformPanelPosition() {
  const panel = document.getElementById('transformPanel');
  if (!panel || panel.hidden || globals.currentMode !== '3D' || !mode || !selected.size) return;
  const canvas = globals.renderer?.domElement;
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const bounds = new THREE.Box3();
  for (const object of selected) {
    object.updateWorldMatrix(true, true);
    bounds.expandByObject(object);
  }
  if (bounds.isEmpty()) bounds.setFromCenterAndSize(selectionCenter(), new THREE.Vector3(0.5, 0.5, 0.5));
  const top = new THREE.Vector3(
    (bounds.min.x + bounds.max.x) / 2,
    bounds.max.y,
    (bounds.min.z + bounds.max.z) / 2,
  ).project(globals.camera);
  if (!Number.isFinite(top.x) || !Number.isFinite(top.y) || top.z < -1 || top.z > 1) return;

  const halfWidth = Math.max(112, panel.offsetWidth / 2);
  const x = Math.min(rect.right - halfWidth - 8, Math.max(rect.left + halfWidth + 8, rect.left + (top.x + 1) * rect.width / 2));
  const projectedY = rect.top + (1 - top.y) * rect.height / 2 - 18;
  const y = Math.max(92, Math.min(rect.bottom - 72, projectedY));
  panel.style.setProperty('--transform-dock-x', `${x}px`);
  panel.style.setProperty('--transform-dock-y', `${y}px`);
}

export function updateGizmoScale() {
  updateTransformPanelPosition();
  if (!gizmo) return;
  const distance = globals.camera.position.distanceTo(gizmo.position);
  gizmo.scale.setScalar(Math.max(0.05, distance * GIZMO_SCREEN_RATIO));
  if (mode === 'scale') {
    const uniform = gizmo.getObjectByName('uniform-scale');
    if (uniform.visible) globals.camera.getWorldQuaternion(uniform.quaternion);
  }
}

function ensureTransformReadout() {
  if (transformReadout) return transformReadout;
  transformReadout = document.createElement('div');
  transformReadout.id = 'transformReadout';
  transformReadout.className = 'transform-readout';
  transformReadout.hidden = true;
  document.body.append(transformReadout);
  return transformReadout;
}

function syncTransformReadout() {
  if (!drag || !gizmo || selected.size !== 1) {
    if (transformReadout) transformReadout.hidden = true;
    return;
  }
  const object = [...selected][0];
  const axis = drag.axis;
  let label = '';
  if (mode === 'move') {
    const axes = drag.moveNormal ? ['x', 'y', 'z'].filter(key => key !== drag.moveNormal) :
      drag.screenRotation ? ['x', 'y', 'z'] : [axis];
    label = axes.map(key => `${key.toUpperCase()}: ${object.position[key].toFixed(2)}${globals.currentMode === '3D' ? ' м' : ''}`).join('  ·  ');
  } else if (mode === 'rotate') {
    label = `${axis.toUpperCase()}: ${THREE.MathUtils.radToDeg(drag.angle).toFixed(1)}°`;
  } else if (mode === 'scale') {
    if (drag.scaleDirection) {
      const initial = drag.before.get(object)?.scale.x ?? 1;
      const value = initial ? object.scale.x / initial : 1;
      label = `XYZ: ${value.toFixed(2)}`;
    } else {
      const initial = drag.before.get(object)?.scale[axis] ?? 1;
      const value = initial ? object.scale[axis] / initial : 1;
      label = `${axis.toUpperCase()}: ${value.toFixed(2)}`;
    }
  }
  if (!label) return;
  const element = ensureTransformReadout();
  element.textContent = label;
  const anchor = gizmo.position.clone().project(globals.camera);
  const rect = globals.renderer.domElement.getBoundingClientRect();
  element.style.left = `${rect.left + (anchor.x + 1) * rect.width / 2 + 18}px`;
  element.style.top = `${rect.top + (1 - anchor.y) * rect.height / 2 - 34}px`;
  element.hidden = false;
}

function syncAll() {
  const hasGroup = selected.size > 1;
  boxes.forEach((box, obj) => {
    box.visible = !hasGroup || selectingMultiple;
    syncBox(obj, box);
  });
  syncGroupOutline(hasGroup);
  if (gizmo) {
    gizmo.position.copy(selectionCenter());
    updateGizmoScale();
  }
  syncTransformGrids();
  syncProperties();
  if (drag && mode === 'move') updatePlacementFeedback([...selected]);
  else clearPlacementFeedback();
  syncTransformReadout();
}

function syncGroupOutline(visible) {
  if (!visible) {
    if (groupOutline) groupOutline.visible = false;
    return;
  }
  if (!groupOutline) {
    groupOutline = new THREE.Box3Helper(groupBounds, 0xe58112);
    groupOutline.name = 'groupSelectionOutline';
    groupOutline.userData.isHelper = true;
    groupOutline.renderOrder = HELPER_RENDER_ORDER - 1;
    groupOutline.material.transparent = true;
    groupOutline.material.depthTest = false;
    groupOutline.material.depthWrite = false;
    globals.scene.add(groupOutline);
  }
  groupBounds.makeEmpty();
  for (const object of selected) {
    object.updateWorldMatrix(true, true);
    objectBounds.setFromObject(object);
    if (!objectBounds.isEmpty()) groupBounds.union(objectBounds);
  }
  groupOutline.visible = true;
}

function syncTransformGrids() {
  const automatic3D = globals.currentMode === '3D' && getEditingPlaneNormal() === null;
  setEditingGridCenter(gizmo?.position ?? null);
  if (automatic3D && mode === 'move' && drag) {
    setMovementGrid(gizmo.position, drag.axis, drag.moveNormal, drag.screenRotation);
  } else {
    setMovementGrid(null);
  }
  if (automatic3D && mode === 'rotate' && gizmo) {
    setRotationGrid(drag?.center ?? gizmo.position, drag?.axis);
  } else {
    setRotationGrid(null);
  }
}

/** Вызывается после undo/redo: убираем из выделения исчезнувшие фигуры и обновляем рамки. */
export function refreshGeometrySelection(object) {
  if (boxes.has(object)) {
    removeSelectionBox(object);
    createSelectionBox(object);
  }
  syncAll();
}

export function refreshSelection() {
  const isSelectable = object => object.parent?.visible && object.parent.parent === globals.contentRoot;
  if (drag && [...selected].every(isSelectable)) return;
  cancelTransformDrag();
  const hadSelection = selected.size > 0;
  for (const obj of [...selected]) {
    if (!isSelectable(obj)) {
      selected.delete(obj);
      removeSelectionBox(obj);
    }
  }
  if (globals.currentMode === '3D' && hadSelection && selected.size === 0) {
    exitAllModes();
    return;
  }
  rebuildGizmo();
}

function selectableObjects() {
  return globals.layers
    .filter(layer => layer.visible && !layer.locked)
    .flatMap(layer => layer.group.children.filter(obj =>
      (obj.userData.isPrimitive || obj.userData.isStroke) && obj.visible && !obj.userData.outlinerLocked &&
      !obj.userData.outlinerGroupHidden && layer.visible,
    ));
}

// === Мышь / касания ===
function setRayFromEvent(event) {
  const rect = globals.renderer.domElement.getBoundingClientRect();
  globals.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  globals.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  globals.raycaster.setFromCamera(globals.mouse, globals.camera);
}

function snapshot(obj) {
  return { position: obj.position.clone(), quaternion: obj.quaternion.clone(), scale: obj.scale.clone() };
}

function handleFromHit(hit) {
  let node = hit.object;
  while (node.parent && node.parent !== gizmo) node = node.parent;
  return node.name;
}

// Плоскость, в которой двигается мышь при перетаскивании вдоль оси
function axisDragPlane(axisVector, point) {
  const cameraDirection = globals.camera.getWorldDirection(new THREE.Vector3());
  const normal = new THREE.Vector3().crossVectors(axisVector, cameraDirection);
  normal.crossVectors(normal, axisVector).normalize();
  return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point);
}

function angleOnAxis(axis, p) {
  switch (axis) {
    case 'x': return Math.atan2(p.z, p.y);
    case 'y': return Math.atan2(p.x, p.z);
    default:  return Math.atan2(p.y, p.x);
  }
}

export function updateTransformHover(event) {
  if (!gizmo || drag || !mode || event.buttons) {
    if (!drag) setGizmoHover(gizmo, null);
    return;
  }
  setRayFromEvent(event);
  const line = globals.raycaster.params.Line;
  const previous = line.threshold;
  line.threshold = 0.15 * gizmo.scale.x;
  gizmo.updateMatrixWorld(true);
  const hits = globals.raycaster.intersectObjects(gizmo.children.filter(child => child.visible), true);
  line.threshold = previous;
  const hit = hits.find(item => !item.object.userData.touchTarget) ?? hits.find(item => item.object.userData.touchTarget);
  setGizmoHover(gizmo, hit ? handleFromHit(hit) : null);
  globals.renderer.domElement.style.cursor = hit ? 'grab' : 'default';
}

/** @returns {boolean} true, если событие обработано здесь (рисовать кистью не нужно) */
export function onPointerDown(event) {
  if (event.button !== 0 || drag) return false;
  if (mode === null && !directSelection) return false;
  if (tryStartHandleDrag(event)) return true;
  if (event.shiftKey) return false;
  if (bodyDragTarget(event)) return true;
  if (event.pointerType !== 'touch') return selectAtPointer(event);
  return mode !== null || Boolean(primitiveAtPointer(event));
}

export function tryStartHandleDrag(event) {
  if (!gizmo || drag || event.ctrlKey || event.metaKey || (event.shiftKey && mode !== 'move')) return false;
  setRayFromEvent(event);
  // Порог зависит от размера ручки, чтобы ось, направленная в камеру, не перехватывала весь холст.
  const line = globals.raycaster.params.Line;
  const previous = line.threshold;
  line.threshold = (event.pointerType === 'mouse' ? 0.15 : 0.25) * gizmo.scale.x;
  gizmo.updateMatrixWorld(true);
  const hits = globals.raycaster.intersectObjects(gizmo.children.filter(child => child.visible), true);
  line.threshold = previous;
  const visibleHit = hits.find(({ object }) => !object.userData.touchTarget);
  if (visibleHit && beginGizmoDrag(handleFromHit(visibleHit), event)) return true;

  // Расширенные невидимые зоны теперь работают и мышью, и пером/касанием.
  // Приоритет остаётся у видимой геометрии, чтобы соседние оси не перехватывали точный клик.
  const forgivingHit = hits.find(({ object }) => object.userData.touchTarget);
  return Boolean(forgivingHit && beginGizmoDrag(handleFromHit(forgivingHit), event));
}

export function selectAtPointer(event) {
  if (mode === null && !directSelection) return false;
  const object = primitiveAtPointer(event);
  const additive = selectingMultiple || event.ctrlKey || event.metaKey;
  if (object) {
    if (!selected.has(object) || mode === null) panelCollapsed = false;
    mode ??= lastMode;
    select(object, additive);
    rebuildGizmo();
    updateObjectList();
    return true;
  }
  if (mode === null) return false;
  if (!additive) {
    if (globals.currentMode === '3D') exitAllModes();
    else {
      clearSelection();
      rebuildGizmo();
      updateObjectList();
    }
  }
  return true;
}

function primitiveAtPointer(event) {
  setRayFromEvent(event);
  const hit = globals.raycaster.intersectObjects(selectableObjects(), true)[0];
  if (!hit) return null;
  // Возвращаем корневой объект слоя — конкретную фигуру или штрих, не саму группу слоя.
  // Иначе трансформация группы сдвигает сразу все линии и фигуры этого слоя.
  return resolveLayerObject(hit.object, globals.contentRoot);
}

export function bodyDragTarget(event) {
  if (selectingMultiple || event.button !== 0 ||
      event.shiftKey || event.ctrlKey || event.metaKey) return null;
  if (mode === null && !directSelection) return null;
  if ((mode ?? (globals.currentMode === '3D' ? lastMode : null)) !== 'move') return null;
  return primitiveAtPointer(event);
}

export function startBodyDrag(object, event) {
  if (drag || (mode ?? (globals.currentMode === '3D' ? lastMode : null)) !== 'move' ||
      !object.parent?.visible || !selectableObjects().includes(object)) return false;
  // Dragging directly on an object means moving that object alone.
  // A multi-selection is moved as a group only through the shared gizmo,
  // which makes group movement an intentional action rather than a side effect.
  if (!selected.has(object) || shouldIsolateBodyDragSelection({
    selectedCount: selected.size,
    clickedIsSelected: selected.has(object),
    multiSelectMode: selectingMultiple,
  })) {
    mode = 'move';
    panelCollapsed = false;
    select(object, false);
    rebuildGizmo();
  }
  setRayFromEvent(event);
  const normal = getEditingPlaneNormal();
  return beginGizmoDrag(normal ? `${normal}-plane` : 'screen-plane', event);
}

function beginGizmoDrag(handle, event) {
  const [axis, kind] = handle.split('-');
  const center = gizmo.position.clone();
  const next = {
    axis,
    pointerId: event.pointerId,
    before: new Map([...selected].map(obj => [obj, snapshot(obj)])),
    center,
  };

  if (mode === 'rotate') {
    next.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(AXIS_VECTORS[axis], center);
    const point = new THREE.Vector3();
    if (!globals.raycaster.ray.intersectPlane(next.plane, point)) return false;
    next.lastAngle = angleOnAxis(axis, point.sub(center));
    next.angle = 0;
  } else {
    const screenAligned = axis === 'screen' || axis === 'uniform';
    if (screenAligned) {
      next.screenRotation = globals.camera.getWorldQuaternion(new THREE.Quaternion());
      next.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
        new THREE.Vector3(0, 0, 1).applyQuaternion(next.screenRotation), center);
    } else if (kind === 'plane') {
      next.moveNormal = axis;
      next.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(AXIS_VECTORS[axis], center);
    } else {
      next.plane = axisDragPlane(AXIS_VECTORS[axis], center);
    }
    if (Math.abs(next.plane.normal.dot(globals.raycaster.ray.direction)) < 1e-5) return false;
    const point = new THREE.Vector3();
    if (!next.plane.normal.lengthSq() || !globals.raycaster.ray.intersectPlane(next.plane, point)) return false;
    next.start = point;
    if (axis === 'uniform') {
      next.scaleDirection = point.clone().sub(center);
      if (next.scaleDirection.lengthSq() < 1e-8) return false;
      next.scaleDirection.divideScalar(next.scaleDirection.lengthSq());
    }
  }

  drag = next;
  setGizmoHover(gizmo, handle);
  // Захватываем указатель на canvas, а не на отдельной ручке: после старта
  // перетаскивание продолжается, даже если курсор покинул её геометрию.
  try { globals.renderer.domElement.setPointerCapture(event.pointerId); }
  catch { /* Некоторые устройства/браузеры могут не поддерживать захват в этот момент. */ }
  syncTransformGrids();
  updateMoveGridSnap(event.shiftKey);
  return true;
}

export function moveTransformDrag(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  setRayFromEvent(event);
  const point = new THREE.Vector3();
  if (!globals.raycaster.ray.intersectPlane(drag.plane, point)) return;

  if (mode === 'rotate') {
    const angle = angleOnAxis(drag.axis, point.sub(drag.center));
    const delta = angle - drag.lastAngle;
    drag.lastAngle = angle;
    drag.angle += Math.atan2(Math.sin(delta), Math.cos(delta));
    const rotation = new THREE.Quaternion().setFromAxisAngle(AXIS_VECTORS[drag.axis], drag.angle);
    for (const [obj, before] of drag.before) {
      obj.position.copy(before.position).sub(drag.center).applyQuaternion(rotation).add(drag.center);
      obj.quaternion.copy(before.quaternion).premultiply(rotation);
    }
  } else if (mode === 'scale') {
    const offset = point.sub(drag.start);
    const delta = drag.scaleDirection ? offset.dot(drag.scaleDirection) : offset[drag.axis] * SCALE_SENSITIVITY;
    const factor = Math.max(1 + delta, MIN_SCALE);
    for (const [obj, before] of drag.before) {
      obj.scale.copy(before.scale);
      if (drag.before.size === 1 && !drag.scaleDirection) {
        obj.scale[drag.axis] *= factor;
      } else {
        obj.scale.multiplyScalar(factor);
        obj.position.copy(before.position).sub(drag.center).multiplyScalar(factor).add(drag.center);
      }
    }
  } else if (mode === 'move') {
    const rawDelta = point.sub(drag.start);
    if (!drag.moveNormal && !drag.screenRotation) {
      rawDelta.multiply(AXIS_VECTORS[drag.axis]);
    }
    if (!drag.rawDelta && rawDelta.lengthSq() < 1e-18) return;
    drag.rawDelta = rawDelta;
    drag.snap = event.shiftKey;
    setGridPreview(drag.snap);
    applyMoveDrag();
    return;
  }
  syncAll();
}

function applyMoveDrag() {
  const { axis, center, snap, rawDelta, before, moveNormal, screenRotation } = drag;
  const delta = rawDelta.clone();
  if (snap && screenRotation) {
    const inverse = screenRotation.clone().invert();
    const origin = center.clone().applyQuaternion(inverse);
    delta.applyQuaternion(inverse);
    delta.set(snapToGrid(origin.x + delta.x) - origin.x, snapToGrid(origin.y + delta.y) - origin.y, 0);
    delta.applyQuaternion(screenRotation);
  } else if (snap) {
    for (const component of moveNormal ? Object.keys(AXIS_VECTORS).filter(key => key !== moveNormal) : [axis]) {
      delta[component] = snapToGrid(center[component] + delta[component]) - center[component];
    }
  }
  for (const [obj, original] of before) {
    obj.position.copy(original.position).add(delta);
  }
  syncAll();
}

export function updateMoveGridSnap(active) {
  if (!drag || mode !== 'move' || drag.snap === active) return;
  drag.snap = active;
  setGridPreview(active);
  if (drag.rawDelta !== undefined) applyMoveDrag();
}

export function cancelTransformDrag() {
  if (!drag) return;
  for (const [obj, before] of drag.before) {
    obj.position.copy(before.position);
    obj.quaternion.copy(before.quaternion);
    obj.scale.copy(before.scale);
  }
  drag = null;
  setGizmoHover(gizmo, null);
  if (transformReadout) transformReadout.hidden = true;
  setGridPreview(false);
  syncAll();
}

export function endTransformDrag(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  if (event.type !== 'pointerup') {
    cancelTransformDrag();
    return;
  }

  const original = drag.before;
  drag = null;
  setGizmoHover(gizmo, null);
  if (transformReadout) transformReadout.hidden = true;
  setGridPreview(false);
  clearPlacementFeedback();
  syncTransformGrids();
  commitTransform(original);
}

function commitTransform(original) {
  const objects = [...original.keys()];
  const before = [...original.values()];
  const after = objects.map(snapshot);
  const changed = objects.some((obj, i) =>
    !before[i].position.equals(after[i].position) ||
    !before[i].quaternion.equals(after[i].quaternion) ||
    !before[i].scale.equals(after[i].scale));
  if (changed) {
    pushAction({ type: 'transform', objects, before, after });
  }
}

// === Числовые параметры ===
function syncProperties() {
  if (!propertiesPanel) return;
  const single = selected.size === 1 && !selectingMultiple;
  propertiesButton.hidden = !single;
  propertiesPanel.hidden = !single;
  if (!single) return;

  const [object] = selected;
  for (const input of propertyInputs) {
    const { transform, axis } = input.dataset;
    const value = object[transform][axis];
    const displayValue = transform === 'rotation' ? THREE.MathUtils.radToDeg(value) : value;
    input.value = Number(displayValue.toFixed(5));
    input.disabled = globals.currentMode === '2D' && (
      (transform === 'position' && axis === 'z') ||
      (transform === 'rotation' && axis !== 'z') ||
      (transform === 'scale' && axis === 'z')
    );
  }
  syncGeometryStack(object);
}

function geometryText(key) {
  return t(key);
}

function copyGeometryOperations(object) {
  const geometry = getPrimitiveGeometry(object);
  return geometry ? geometry.instance.operations.map(operation => ({
    id: operation.id,
    type: operation.type,
    enabled: operation.enabled,
    parameters: JSON.parse(JSON.stringify(operation.parameters)),
  })) : [];
}

function commitGeometryStackChange(object, mutate) {
  const before = copyGeometryOperations(object);
  mutate();
  const after = copyGeometryOperations(object);
  pushAction({ type: 'geometry-stack', object, before, after });
  refreshPrimitiveGeometry(object);
}

function refreshPrimitiveGeometry(object) {
  const result = evaluateAndApplyPrimitiveMeshGeometry(object);
  if (!result?.ok || !result.appliedToMesh) return false;
  removeSelectionBox(object);
  createSelectionBox(object);
  syncAll();
  scheduleAutosave();
  return true;
}

function syncGeometryStack(object) {
  if (!geometryStackPanel || !geometryStackOperations) return;
  const geometry = object.userData.isPrimitive ? getPrimitiveGeometry(object) : null;
  geometryStackPanel.hidden = !geometry || globals.currentMode !== '3D';
  if (!geometry) return;
  geometryStackOperations.replaceChildren();
  geometry.instance.operations.forEach((operation, index) => {
    const card = document.createElement('div');
    card.className = 'geometry-operation';
    const header = document.createElement('div');
    header.className = 'geometry-operation-header';
    const enabled = document.createElement('label');
    enabled.className = 'geometry-operation-enabled';
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = operation.enabled;
    toggle.addEventListener('change', () => {
      commitGeometryStackChange(object, () => {
        updatePrimitiveGeometryOperation(object, operation.id, { enabled: toggle.checked });
      });
    });
    enabled.append(toggle, document.createTextNode(` ${geometryText('geometry.enabled')}`));
    const name = document.createElement('strong');
    name.textContent = geometryText('geometry.transform');
    header.append(enabled, name);
    const actions = document.createElement('div');
    actions.className = 'geometry-operation-actions';
    const makeAction = (label, title, action, disabled = false) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.title = title;
      button.disabled = disabled;
      button.addEventListener('click', action);
      return button;
    };
    actions.append(
      makeAction('↑', geometryText('geometry.up'), () => {
        commitGeometryStackChange(object, () => {
          movePrimitiveGeometryOperation(object, operation.id, index - 1);
        });
        syncProperties();
      }, index === 0),
      makeAction('↓', geometryText('geometry.down'), () => {
        commitGeometryStackChange(object, () => {
          movePrimitiveGeometryOperation(object, operation.id, index + 1);
        });
        syncProperties();
      }, index === geometry.instance.operations.length - 1),
      makeAction('×', geometryText('geometry.remove'), () => {
        commitGeometryStackChange(object, () => {
          removePrimitiveGeometryOperation(object, operation.id);
        });
        syncProperties();
      }),
    );
    header.append(actions);
    card.append(header);
    const parameters = operation.parameters ?? {};
    const fields = [
      ['translation', 'geometry.translation', [0, 0, 0]],
      ['rotation', 'geometry.rotation', [0, 0, 0]],
      ['scale', 'geometry.scale', [1, 1, 1]],
    ];
    for (const [parameter, labelKey, defaults] of fields) {
      const fieldset = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = geometryText(labelKey);
      fieldset.append(legend);
      ['X', 'Y', 'Z'].forEach((axis, axisIndex) => {
        const label = document.createElement('label');
        label.textContent = axis;
        const input = document.createElement('input');
        input.type = 'number';
        input.step = 'any';
        if (parameter === 'scale') input.min = '0.00001';
        input.value = String((parameters[parameter] ?? defaults)[axisIndex]);
        input.addEventListener('change', () => {
          const value = input.valueAsNumber;
          if (!input.validity.valid || !Number.isFinite(value) || (parameter === 'scale' && value <= 0)) {
            syncProperties();
            return;
          }
          const next = [...(parameters[parameter] ?? defaults)];
          next[axisIndex] = parameter === 'rotation' ? THREE.MathUtils.degToRad(value) : value;
          commitGeometryStackChange(object, () => {
            updatePrimitiveGeometryOperation(object, operation.id, {
              parameters: { ...parameters, [parameter]: next },
            });
          });
          syncProperties();
        });
        label.append(input);
        fieldset.append(label);
      });
      card.append(fieldset);
    }
    geometryStackOperations.append(card);
  });
}

function applyProperty(input) {
  if (selected.size !== 1 || input.disabled || propertiesPanel.hidden) return;
  const value = input.valueAsNumber;
  if (!input.validity.valid || !Number.isFinite(value)) {
    syncProperties();
    return;
  }
  cancelTransformDrag();
  const [object] = selected;
  const { transform, axis } = input.dataset;
  const before = new Map([[object, snapshot(object)]]);
  if (transform === 'scale' && document.getElementById('linkScaleAxes').checked) {
    const previous = object.scale[axis];
    const linked = previous > 0 ? object.scale.clone().multiplyScalar(value / previous) : new THREE.Vector3().setScalar(value);
    if (globals.currentMode === '2D') linked.z = object.scale.z;
    if (!linked.toArray().every(component => Number.isFinite(component) && component >= Number(input.min))) {
      syncProperties();
      return;
    }
    object.scale.copy(linked);
    object.scale[axis] = value;
  } else {
    object[transform][axis] = transform === 'rotation' ? THREE.MathUtils.degToRad(value % 360) : value;
  }
  syncAll();
  commitTransform(before);
}

function setupProperties() {
  propertiesPanel = document.getElementById('transformProperties');
  propertiesButton = document.getElementById('transformPropertiesButton');
  propertyInputs = propertiesPanel.querySelectorAll('[data-transform]');
  geometryStackPanel = document.getElementById('geometryStack');
  geometryStackOperations = document.getElementById('geometryStackOperations');
  onLanguageChange(() => { syncProperties(); updateButtons(); });
  document.getElementById('addTransformModifier').addEventListener('click', () => {
    const object = selectedSceneObject();
    if (!object?.userData.isPrimitive) return;
    commitGeometryStackChange(object, () => {
      addPrimitiveGeometryOperation(object, {
        type: 'transform',
        parameters: { translation: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
      });
    });
    syncProperties();
  });
  document.getElementById('resetTransformButton').addEventListener('click', () => {
    if (selected.size !== 1 || selectingMultiple) return;
    cancelTransformDrag();
    const [object] = selected;
    const before = new Map([[object, snapshot(object)]]);
    object.position.set(0, 0, 0);
    object.quaternion.identity();
    object.scale.setScalar(DEFAULT_SCALE);
    syncAll();
    commitTransform(before);
  });
  for (const input of propertyInputs) {
    input.addEventListener('change', () => applyProperty(input));
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        syncProperties();
      } else if (event.key !== 'Enter') return;
      event.preventDefault();
      input.blur();
    });
  }
}

// === Удаление и копирование ===
export function deleteSelected() {
  cancelTransformDrag();
  if (selected.size === 0) return;

  // Удаление можно отменить: группируем по слоям и записываем в историю
  const byLayer = new Map();
  for (const obj of selected) {
    const layerId = obj.userData.layerId;
    obj.removeFromParent();
    if (!byLayer.has(layerId)) byLayer.set(layerId, []);
    byLayer.get(layerId).push(obj);
  }
  for (const [layerId, removed] of byLayer) {
    pushAction({ type: 'change', layerId, added: [], removed });
  }
  clearSelection();
  rebuildGizmo();
  updateObjectList();
  scheduleAutosave();
}

export function duplicateSelected() {
  cancelTransformDrag();
  if (selected.size === 0) return;
  const copies = new Map();
  for (const obj of selected) {
    const copy = obj.clone();
    copy.geometry = obj.geometry.clone();
    copy.material = obj.material.clone();
    copy.userData = { ...obj.userData };
    if (obj.userData.isPrimitive) clonePrimitiveGeometryBinding(obj, copy);
    delete copy.userData.order;
    delete copy.userData.poseTrack;
    delete copy.userData.frameStartPose;
    if (copy.userData.sceneId) copy.userData.sceneId = THREE.MathUtils.generateUUID();
    copy.position.x += 0.2;
    copy.position.y -= 0.2;
    const layer = globals.findLayer(obj.userData.layerId);
    if (!layer) continue;
    globals.addToLayer(layer, copy);
    if (!copies.has(layer.id)) copies.set(layer.id, []);
    copies.get(layer.id).push(copy);
  }
  for (const [layerId, added] of copies) {
    pushAction({ type: 'change', layerId, added, removed: [] });
  }
  // Выделяем копии
  clearSelection();
  copies.forEach(list => list.forEach(copy => { selected.add(copy); createSelectionBox(copy); }));
  rebuildGizmo();
  updateObjectList();
  scheduleAutosave();
}

// === Клавиатура и панель ===
function isTyping(event) {
  const tag = event.target?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function setupTransformTools(onSelectMode) {
  setupProperties();
  const interactionTrigger = document.getElementById('objectInteractionTrigger');
  const interactionCard = document.getElementById('objectInteractionCard');
  const interactionSwitch = document.getElementById('objectInteractionSwitch');
  interactionTrigger.addEventListener('click', () => {
    const open = interactionCard.hidden;
    interactionCard.hidden = !open;
    interactionTrigger.setAttribute('aria-expanded', String(open));
  });
  interactionSwitch.addEventListener('click', () => {
    onSelectMode();
    directSelection = !directSelection;
    if (!directSelection) exitAllModes();
    updateButtons();
  });
  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('#objectInteractionControl')) {
      interactionCard.hidden = true;
      interactionTrigger.setAttribute('aria-expanded', 'false');
    }
  });
  document.getElementById('collapseTransformButton').addEventListener('click', () => {
    panelCollapsed = !panelCollapsed;
    updateButtons();
  });
  const selectMode = (next) => {
    onSelectMode();
    setMode(next);
  };
  window.addEventListener('keydown', (event) => {
    if (event.repeat || isTyping(event)) return;

    if ((event.ctrlKey || event.metaKey) && event.code === 'KeyD') {
      event.preventDefault();
      duplicateSelected();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === 'Escape') exitAllModes();
    else if (event.code === 'KeyT') selectMode('move');
    else if (event.code === 'KeyR') selectMode('rotate');
    else if (event.code === 'KeyS') selectMode('scale');
    else if (event.key === 'Delete' || event.key === 'Backspace') deleteSelected();
  });

  document.querySelectorAll('#transformPanel [data-mode]').forEach(button => {
    button.addEventListener('click', () => selectMode(button.dataset.mode));
  });
  document.getElementById('multiSelectButton').addEventListener('click', () => {
    cancelTransformDrag();
    selectingMultiple = !selectingMultiple;
    rebuildGizmo();
    updateButtons();
  });
  document.getElementById('exitModesButton')?.addEventListener('click', exitAllModes);
  updateButtons();
}
