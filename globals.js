// globals.js — общее состояние приложения
import * as THREE from './vendor/three/build/three.module.js';

// В Three.js r128 нет Object3D.removeFromParent (появился в r129) — добавляем, чтобы код не менялся при обновлении библиотеки
if (!THREE.Object3D.prototype.removeFromParent) {
  THREE.Object3D.prototype.removeFromParent = function () {
    this.parent?.remove(this);
    return this;
  };
}

export let brushType = "round";
export let brushColor = "#000000";
export let layers = [];
export let currentLayerIndex = 0;
export let brightness = 0;
export let contrast = 0;
export let renderer;
export let camera;
export let controls;
export let scene;
// Группа со всем, что нарисовал пользователь. Внутри — по одной группе на слой.
// Свет, плоскость рисования и гизмо лежат в scene отдельно.
export let contentRoot;
export let raycaster = new THREE.Raycaster();
export let mouse = new THREE.Vector2();
export let currentMode = "2D";
export let drawingPlane;

// Настройки кистей. thickness — ползунок 1..20, на экране кисть в 2 раза толще (см. brushSizePx)
export let brushSettings = {
  round:      { thickness: 5,  color: "#000000", opacity: 1.0 },
  square:     { thickness: 5,  color: "#000000", opacity: 1.0 },
  spray:      { thickness: 5,  color: "#000000", opacity: 0.5, sprayDensity: 30 },
  watercolor: { thickness: 10, color: "#000000", opacity: 0.3 },
  oil:        { thickness: 8,  color: "#000000", opacity: 0.8 },
  eraser:     { thickness: 10, color: "#ffffff", opacity: 1.0 }
};

export function brushSizePx(thickness) {
  return thickness * 2;
}

export function setScene(value) { scene = value; }
export function setContentRoot(value) { contentRoot = value; }
export function setCamera(value) { camera = value; }
export function setControls(value) { controls = value; }
export function setRenderer(value) { renderer = value; }
export function setBrushType(value) {
  brushType = value;

  if (value !== "eraser") {
    brushSettings[value].color = brushColor;
  }
}
export function setBrushColor(value) {
  brushColor = value;

  if (brushType !== "eraser") {
    brushSettings[brushType].color = value;
  }
}

// Может ли палец рисовать. Перо и мышь рисуют всегда
export let fingerDraws = true;
export function setFingerDraws(value) { fingerDraws = !!value; }

export function setCurrentMode(value) { currentMode = value; }
export function setBrightness(value) { brightness = value; }
export function setContrast(value) { contrast = value; }
export function setDrawingPlane(value) { drawingPlane = value; }

// === Слои ===
let nextLayerId = 1;

export function currentLayer() {
  return layers[currentLayerIndex];
}

export function findLayer(layerId) {
  return layers.find(l => l.id === layerId);
}

// Объекты слоя — это дети его группы в сцене
export function getLayerObjects(layerId) {
  return findLayer(layerId)?.group.children ?? [];
}

// === Порядок объектов внутри слоя ===
// У каждого объекта есть порядковый номер userData.order; в слое объекты лежат по возрастанию номера.
// Поэтому после «отменить стирание» штрих возвращается на прежнее место, а не наверх.
let orderCounter = 0;
export function nextOrder() { return ++orderCounter; }
export function bumpOrder(value) { orderCounter = Math.max(orderCounter, Math.ceil(value)); }

// Порядок рисования: сначала по слою (renderOrder группы слоя), внутри слоя — по номеру объекта.
// renderOrder не наследуется детьми обычных Object3D, поэтому проставляем его всем потомкам.
export function applyRenderOrder(object) {
  object.traverse(child => { child.renderOrder = object.userData.order; });
}

export function addToLayer(layer, object) {
  if (object.userData.order === undefined) object.userData.order = nextOrder();
  applyRenderOrder(object);
  const children = layer.group.children;
  let index = children.length;
  while (index > 0 && children[index - 1].userData.order > object.userData.order) index--;
  layer.group.add(object);
  // add() кладёт в конец — переставляем на нужное место
  if (index < children.length - 1) {
    children.pop();
    children.splice(index, 0, object);
  }
}

export function createLayer(name, { id, visible = true, locked = false, parentId = null } = {}) {
  const layer = { id: id ?? nextLayerId, name, visible, locked, parentId, groups: [], group: new THREE.Group() };
  nextLayerId = Math.max(nextLayerId, layer.id + 1);
  layer.group.name = `layer-${layer.id}`;
  layer.group.visible = visible;
  contentRoot.add(layer.group);
  layers.push(layer);
  refreshLayerOrder();
  return layer;
}

export function reserveLayerIds(ids) {
  for (const id of ids) nextLayerId = Math.max(nextLayerId, id + 1);
}

export function removeLayerAt(index) {
  const [layer] = layers.splice(index, 1);
  if (layer) contentRoot.remove(layer.group);
  refreshLayerOrder();
  return layer;
}

export function moveLayer(index, delta) {
  const target = index + delta;
  if (target < 0 || target >= layers.length) return false;
  const [layer] = layers.splice(index, 1);
  layers.splice(target, 0, layer);
  refreshLayerOrder();
  return true;
}

// Слой выше в списке рисуется поверх: у группы слоя renderOrder равен его позиции
export function refreshLayerOrder() {
  layers.forEach((layer, i) => { layer.group.renderOrder = i; });
}

export function clearLayers({ resetIds = true } = {}) {
  while (layers.length) removeLayerAt(layers.length - 1);
  if (resetIds) nextLayerId = 1;
  currentLayerIndex = 0;
}

export function setCurrentLayerIndex(value) {
  currentLayerIndex = value;
}

export const cameraPositions = {
    "2D": { x: 0.01, y: 0.01, z: 1.00},
    "3D": { x: 0.00, y: 0.00, z: 1.00 }
};
