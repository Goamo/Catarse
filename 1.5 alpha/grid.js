import {
  GridHelper, Group, Vector3, Quaternion, Matrix4, PlaneGeometry, EdgesGeometry, DoubleSide,
  Mesh, MeshBasicMaterial, LineSegments, LineBasicMaterial,
} from './vendor/three/build/three.module.js';
import { camera, controls, currentMode, scene } from './globals.js';
import { findDrawingAnchor } from './drawingAnchor.js';
import { resolveDrawingPlaneSettings } from './drawingPlaneMath.js';
import { t, onLanguageChange } from './i18n.js';

const GRID_STEP = 0.1;
const GRID_DIVISIONS = 400;
const GUIDE_DIVISIONS = 24;
const PLANE_NORMALS = { x: ['y', 'z'], y: ['x', 'z'], z: ['x', 'y'] };
const drawingOffsets = { x: 0, y: 0, z: 0, view: 0 };
const gridVisibility = { '2D': false, '3D': true };
let grid;
let screenGrid;
let movementGrid;
let movingOnAxis = false;
let rotationGrid;
let rotationPlanes;
let rotationCenter = null;
let rotationAxis = null;
let previewGrid = false;
let editingNormal = null; // Оставляем прежний режим трансформаций по умолчанию.
let drawingNormal = 'view'; // По умолчанию движение кисти совпадает с движением по экрану.
let depthGestureHeld = false;
let snapDrawing = false;
let gridButton;
let planeTools;
let planeAxis;
let planeOffset;
let pickDepthButton;
let planePreviewButton;
let planePreview;
let pickDepthPending = false;
let planePreviewEnabled = true;
let onPlaneChangeCallback = () => {};

export function snapToGrid(position) {
  return Math.round(position / GRID_STEP) * GRID_STEP;
}

function createGrid(divisions, centerColor, lineColor) {
  const helper = new GridHelper(GRID_STEP * divisions, divisions, centerColor, lineColor);
  helper.material.transparent = true;
  helper.material.depthWrite = false;
  return helper;
}

export function setupGrid(onPlaneChange) {
  onPlaneChangeCallback = onPlaneChange;
  grid = createGrid(GRID_DIVISIONS, 0x64748b, 0x94a3b8);
  grid.name = 'workspaceGrid';
  grid.userData.isHelper = true;
  grid.rotation.x = Math.PI / 2; // Плоскость XY совпадает с плоскостью рисования.
  grid.renderOrder = -0.5;
  grid.material.opacity = 0.4;
  scene.add(grid);

  screenGrid = createGrid(GRID_DIVISIONS, 0x64748b, 0x94a3b8);
  screenGrid.name = 'screenDrawingGrid';
  screenGrid.userData.isHelper = true;
  screenGrid.renderOrder = -0.5;
  screenGrid.material.opacity = 0.4;
  scene.add(screenGrid);

  movementGrid = createGrid(GUIDE_DIVISIONS, 0x475569, 0x94a3b8);
  movementGrid.name = 'movementGrid';
  movementGrid.userData.isHelper = true;
  movementGrid.renderOrder = -0.5;
  movementGrid.material.opacity = 0.5;
  scene.add(movementGrid);

  // Каждая плоскость перпендикулярна одноимённой оси вращения.
  rotationPlanes = {
    x: createGrid(GUIDE_DIVISIONS, 0xd04444, 0xdf9797),
    y: createGrid(GUIDE_DIVISIONS, 0x318354, 0x86b99a),
    z: createGrid(GUIDE_DIVISIONS, 0x3b73c6, 0x91afdc),
  };
  rotationPlanes.x.rotation.z = Math.PI / 2; // YZ
  rotationPlanes.z.rotation.x = Math.PI / 2; // XY; плоскость XZ не требует поворота.
  rotationGrid = new Group();
  rotationGrid.name = 'rotationGrid';
  rotationGrid.userData.isHelper = true;
  rotationGrid.renderOrder = -0.5;
  rotationGrid.add(...Object.values(rotationPlanes));
  scene.add(rotationGrid);

  gridButton = document.getElementById('gridButton');
  gridButton.addEventListener('click', () => {
    gridVisibility[currentMode] = !gridVisibility[currentMode];
    updateGrid();
  });
  planeTools = document.getElementById('drawingPlaneTools');
  planeAxis = document.getElementById('drawingPlaneAxis');
  planeOffset = document.getElementById('drawingPlaneOffset');
  const planePicker = document.getElementById('gridPlane');
  planePicker.value = drawingNormal;
  planePicker.addEventListener('change', () => {
    const selected = planePicker.value;
    editingNormal = ['x', 'y'].includes(selected) ? selected : null;
    drawingNormal = selected || 'view';
    syncDrawingPlaneControls();
    updateGrid();
    onPlaneChange();
  });
  planeOffset.addEventListener('change', () => {
    const axis = drawingNormal;
    const offset = drawingOffsets[axis];
    const next = planeOffset.valueAsNumber;
    if (!Number.isFinite(next) || planeOffset.validity.rangeUnderflow || planeOffset.validity.rangeOverflow) {
      planeOffset.value = offset;
      return;
    }
    drawingOffsets[axis] = next;
    onPlaneChange();
  });
  planeOffset.addEventListener('keydown', event => {
    if (event.key === 'Enter') planeOffset.blur();
  });
  const snapButton = document.getElementById('snapDrawingButton');
  snapButton.addEventListener('click', () => {
    snapDrawing = !snapDrawing;
    snapButton.setAttribute('aria-pressed', String(snapDrawing));
  });

  pickDepthButton = document.getElementById('pickDrawingDepthButton');
  pickDepthButton.addEventListener('click', () => {
    pickDepthPending = !pickDepthPending;
    syncPickDepthButton();
  });
  onLanguageChange(syncPickDepthButton);
  onLanguageChange(syncDrawingPlaneControls);
  setupDepthGesture();

  planePreviewButton = document.getElementById('drawingPlanePreviewButton');
  planePreviewButton.setAttribute('aria-pressed', String(planePreviewEnabled));
  planePreviewButton.addEventListener('click', () => {
    planePreviewEnabled = !planePreviewEnabled;
    planePreviewButton.setAttribute('aria-pressed', String(planePreviewEnabled));
    updateDrawingPlanePreview();
  });
  createDrawingPlanePreview();
  syncPickDepthButton();
  syncDrawingPlaneControls();
  updateGrid();
}

export function getEditingPlaneNormal() {
  return currentMode === '3D' ? editingNormal : null;
}

export function getDrawingPlaneSettings() {
  // По умолчанию курсор движется по плоскости экрана. Удержание Space
  // временно меняет только смысл вертикального движения: оно становится глубиной.
  const settings = resolveDrawingPlaneSettings(drawingNormal, drawingOffsets, snapDrawing);
  return depthGestureHeld && drawingNormal === 'view'
    ? { ...settings, axis: 'viewDepth' }
    : settings;
}

function setupDepthGesture() {
  const isEditing = target => target?.closest?.('input, textarea, select, button, [contenteditable="true"]');
  document.addEventListener('keydown', event => {
    if (event.code !== 'Space' || event.repeat || currentMode !== '3D' || drawingNormal !== 'view' || isEditing(event.target)) return;
    depthGestureHeld = true;
    event.preventDefault();
    syncDrawingPlaneControls();
    updateGrid();
  });
  document.addEventListener('keyup', event => {
    if (event.code !== 'Space' || !depthGestureHeld) return;
    depthGestureHeld = false;
    syncDrawingPlaneControls();
    updateGrid();
  });
  window.addEventListener('blur', () => {
    if (!depthGestureHeld) return;
    depthGestureHeld = false;
    syncDrawingPlaneControls();
    updateGrid();
  });
}

/**
 * Режим явного выбора глубины: следующий щелчок по существующему штриху
 * берёт его координату по нормали выбранной рабочей плоскости.
 * Само рисование этот поиск никогда не вызывает.
 */
export function handleDrawingDepthPick(event) {
  if (!pickDepthPending) return false;
  if (event.button !== 0 && event.pointerType !== 'pen') return false;

  const point = findDrawingAnchor(event);
  if (point) {
    if (drawingNormal === 'view') {
      camera.updateMatrixWorld();
      const forward = camera.getWorldDirection(new Vector3()).normalize();
      drawingOffsets.view = point.clone().sub(controls.target).dot(forward);
    } else {
      drawingOffsets[drawingNormal] = point[drawingNormal];
    }
    pickDepthPending = false;
    syncDrawingPlaneControls();
    syncPickDepthButton();
    updateDrawingPlanePreview();
    onPlaneChangeCallback();
  }
  // Даже если рядом нет штриха, этот щелчок не должен начать рисование.
  return true;
}

function createDrawingPlanePreview() {
  planePreview = new Group();
  planePreview.name = 'drawingPlanePreview';
  planePreview.userData.isHelper = true;

  const geometry = new PlaneGeometry(1, 1);
  const surface = new Mesh(geometry, new MeshBasicMaterial({
    color: 0x16a6b6, transparent: true, opacity: 0.035,
    depthWrite: false, side: DoubleSide,
  }));
  surface.userData.isHelper = true;
  surface.renderOrder = -0.45;

  const border = new LineSegments(new EdgesGeometry(geometry), new LineBasicMaterial({
    color: 0x0e8796, transparent: true, opacity: 0.72,
    depthWrite: false,
  }));
  border.userData.isHelper = true;
  border.renderOrder = 0.45;
  planePreview.add(surface, border);
  scene.add(planePreview);
  updateDrawingPlanePreview();
}

/** Обновляет полупрозрачную рамку рабочей плоскости и её размер вслед за видом. */
export function updateDrawingPlanePreview() {
  if (!planePreview || !camera || !controls) return;
  planePreview.visible = currentMode === '3D' && planePreviewEnabled;

  const axis = drawingNormal;
  const normal = new Vector3();
  const center = controls.target.clone();
  if (axis === 'view') {
    camera.updateMatrixWorld();
    const forward = camera.getWorldDirection(new Vector3()).normalize();
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    normal.copy(forward);
    center.addScaledVector(forward, drawingOffsets.view);
    // Отдельная экранная сетка не вмешивается в сетку трансформаций.
    if (screenGrid) {
      const gridZ = right.clone().cross(forward).normalize();
      const frame = new Matrix4().makeBasis(right, forward, gridZ);
      screenGrid.position.copy(center);
      screenGrid.quaternion.setFromRotationMatrix(frame);
    }
  } else {
    normal[axis] = 1;
    center[axis] = drawingOffsets[axis];
  }
  if (!planePreview.visible) return;
  planePreview.position.copy(center);
  planePreview.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), normal));

  const distance = camera.position.distanceTo(controls.target);
  const size = Math.min(1000, Math.max(4, distance * 2.5));
  planePreview.scale.set(size, size, 1);
}

function syncPickDepthButton() {
  if (!pickDepthButton) return;
  pickDepthButton.textContent = t(pickDepthPending ? 'tool.pickDepthArmed' : 'tool.pickDepth');
  pickDepthButton.setAttribute('aria-pressed', String(pickDepthPending));
}

function syncDrawingPlaneControls() {
  const axis = drawingNormal;
  const faceButton = document.getElementById('faceDrawingPlaneButton');
  if (faceButton) faceButton.disabled = axis === 'view';
  if (axis === 'view') {
    planeAxis.textContent = t(depthGestureHeld ? 'tool.depthGestureActive' : 'tool.planeScreen');
    planeOffset.value = drawingOffsets.view;
  } else {
    planeAxis.textContent = axis.toUpperCase();
    planeOffset.value = drawingOffsets[axis];
  }
}

function orientGrid(helper, normal) {
  helper.rotation.set(normal === 'z' ? Math.PI / 2 : 0, 0, normal === 'x' ? Math.PI / 2 : 0);
}

export function setEditingGridCenter(center) {
  if (!grid) return;
  const normal = drawingNormal === 'view' ? 'z' : drawingNormal;
  orientGrid(grid, normal);
  grid.position.set(0, 0, 0);
  if (currentMode === '3D') {
    const axis = normal;
    grid.position[axis] = center ? center[axis] : drawingOffsets[axis];
  }
  updateGrid();
}

export function syncGridVisibility() {
  updateGrid();
}

function updateGrid() {
  const showGrid = gridVisibility[currentMode];
  gridButton.setAttribute('aria-pressed', String(showGrid));
  planeTools.hidden = currentMode !== '3D';
  planeOffset.parentElement.hidden = currentMode !== '3D';
  movementGrid.visible = movingOnAxis;
  rotationGrid.visible = rotationCenter !== null && (showGrid || rotationAxis !== null);
  const screenMode = currentMode === '3D' && drawingNormal === 'view';
  const useScreenGrid = screenMode && showGrid && !depthGestureHeld && !previewGrid && !movementGrid.visible && !rotationGrid.visible;
  screenGrid.visible = useScreenGrid;
  const suppressWorldGrid = screenMode && !previewGrid;
  grid.visible = !suppressWorldGrid && !movementGrid.visible && !rotationGrid.visible && (showGrid || previewGrid);
  updateDrawingPlanePreview();
}

export function setGridPreview(active) {
  if (previewGrid === active) return;
  previewGrid = active;
  updateGrid();
}

export function setMovementGrid(center, axis, moveNormal, screenRotation) {
  if (center) {
    movementGrid.position.copy(center);
    if (screenRotation) {
      movementGrid.position.applyQuaternion(screenRotation.clone().invert());
      movementGrid.position.x = snapToGrid(movementGrid.position.x);
      movementGrid.position.y = snapToGrid(movementGrid.position.y);
      movementGrid.position.applyQuaternion(screenRotation);
      orientGrid(movementGrid, 'z');
      movementGrid.quaternion.premultiply(screenRotation);
    } else if (moveNormal) {
      orientGrid(movementGrid, moveNormal);
      for (const component of PLANE_NORMALS[moveNormal]) {
        movementGrid.position[component] = snapToGrid(center[component]);
      }
    } else {
      // Из двух плоскостей, содержащих ось движения, выбираем ту, которую лучше видно из камеры.
      const [first, second] = PLANE_NORMALS[axis];
      const firstDistance = Math.abs(camera.position[first] - center[first]);
      const secondDistance = Math.abs(camera.position[second] - center[second]);
      const normal = firstDistance >= secondDistance ? first : second;
      orientGrid(movementGrid, normal);
      // При сдвиге сетки вслед за фигурой деления остаются на мировых координатах привязки.
      movementGrid.position[axis] = snapToGrid(center[axis]);
    }
  }
  const active = center !== null;
  if (movingOnAxis === active) return;
  movingOnAxis = active;
  updateGrid();
}

export function setRotationGrid(center, axis = null) {
  rotationCenter = center;
  rotationAxis = axis;
  if (!rotationGrid) return;
  if (center) rotationGrid.position.copy(center);
  for (const [name, plane] of Object.entries(rotationPlanes)) {
    plane.material.opacity = axis === null ? 0.28 : name === axis ? 0.58 : 0.16;
  }
  updateGrid();
}
