// project.js — сохранение, открытие и автосохранение проекта.
// Проект — это JSON с общей сценой и слоями каждого кадра.
import { MathUtils } from './vendor/three/build/three.module.js';
import * as globals from './globals.js';
import { createStrokeObject, reserveStrokeIds } from './strokes.js';
import { createPrimitiveMesh } from './primitives.js';
import { serializePrimitiveGeometry } from './geometryBindings.js';
import { clearHistory, disposeObjects, pushAction } from './history.js';
import { updateLayerList } from './layers.js';
import { updateObjectList } from './objectPanel.js';
import { applyViewFilter } from './exportImage.js';
import { exitAllModes } from './transformTools.js';
import { cancelRigDrag } from './rigMarkers.js';
import { t } from './i18n.js';
import { stopDrawing } from './brushTools.js';
import { openFramePicker, renderTimeline } from './timeline.js';
import { createDefaultRig, getRig, loadRig, normalizeRig } from './sceneRig.js';
import { leaveRigInteractionMode, renderScenePanel } from './scenePanel.js';

export const PROJECT_VERSION = 10;
export const FRAME_RATE = 6;
export const MAX_FRAME_DURATION = 60;
const BRUSHES = ['round', 'square', 'spray', 'watercolor', 'oil'];
const COLOR = /^#[0-9a-f]{6}$/i;
let frames = [null];
let activeFrame = 0;

// === Сохранение ===
const round = (n) => Math.round(n * 1e5) / 1e5;
const roundAll = (arr) => arr.map(round);

export function serializeProject() {
  return {
    app: 'catarse',
    savedAt: new Date().toISOString(),
    brightness: Number(globals.brightness),
    contrast: Number(globals.contrast),
    version: PROJECT_VERSION,
    scene: captureScene(),
    rig: getRig(),
    activeFrame,
    frames: captureFrames(),
  };
}

function captureFrames() {
  return frames.map((stored, i) => i === activeFrame ? captureFrame() : stored);
}

export function getStoredFrame(index) {
  return index === activeFrame ? null : frames[index];
}

function captureFrame() {
  return {
    duration: frames[activeFrame]?.duration ?? 1,
    currentLayerId: globals.currentLayer()?.id ?? null,
    layers: globals.layers.map(layer => ({
      id: layer.id,
      name: layer.name,
      visible: layer.visible,
      locked: layer.locked === true,
      parentId: Number.isInteger(layer.parentId) ? layer.parentId : null,
      groups: (layer.groups ?? []).map(group => ({ ...group })),
      items: layer.group.children
        .filter(obj => !obj.userData.sceneId)
        .map(serializeItem).filter(Boolean),
    })),
  };
}

function sceneObjects() {
  return globals.layers.flatMap(layer => layer.group.children
    .filter(object => object.userData.sceneId)
    .map(object => ({ layerId: layer.id, layerName: layer.name, object })));
}

function captureScene() {
  return sceneObjects().map(({ layerId, layerName, object }) => ({
    layerId, layerName, item: serializeItem(object),
  }));
}

// В старом кадре может не быть слоя, на котором позже появилась общая фигура.
// Такой слой добавляется при сборке кадра, чтобы фигура оставалась видимой.
function layersWithScene(frame, entries) {
  const layers = new Map(frame.layers.map(layer => [layer.id, { ...layer, sceneItems: [] }]));
  for (const entry of entries) {
    if (!layers.has(entry.layerId)) {
      layers.set(entry.layerId, { id: entry.layerId, name: entry.layerName, visible: true, locked: false, items: [], sceneItems: [] });
    }
    layers.get(entry.layerId).sceneItems.push(entry);
  }
  return [...layers.values()];
}

export function captureRenderedFrames() {
  const scene = captureScene();
  return captureFrames().map((frame, index) => ({
    ...frame,
    layers: layersWithScene(frame, scene).map(({ sceneItems, ...layer }) => ({
      ...layer,
      items: [...layer.items, ...sceneItems.map(({ item }) => ({
        ...item, ...poseAt(item, item.poses, index),
      }))].sort((a, b) => a.order - b.order),
    })),
  }));
}

export function promoteToScene(object) {
  if (!object.userData.isPrimitive || object.userData.sceneId || !object.parent) return;
  const sceneId = MathUtils.generateUUID();
  object.userData.sceneId = sceneId;
  pushAction({ type: 'promote', objects: [object], sceneId });
}

function readPose(object) {
  return {
    position: roundAll(object.position.toArray()),
    quaternion: roundAll(object.quaternion.toArray()),
    scale: roundAll(object.scale.toArray()),
  };
}

function applyPose(object, pose) {
  object.position.fromArray(pose.position);
  object.quaternion.fromArray(pose.quaternion);
  object.scale.fromArray(pose.scale);
}

function poseAt(base, poses, index) {
  let pose = base;
  for (const key of poses ?? []) {
    if (key.frame > index) break;
    pose = key;
  }
  return pose;
}

export function saveScenePose(object) {
  if (!object?.userData.sceneId || !object.parent) return;
  const before = object.userData.poseTrack;
  const pose = readPose(object);
  const keys = before?.keys ?? [];
  const previous = keys.find(key => key.frame === activeFrame);
  if (previous && ['position', 'quaternion', 'scale'].every(
    part => pose[part].every((value, i) => value === previous[part][i]),
  )) return;

  const after = {
    base: before?.base ?? object.userData.frameStartPose ?? pose,
    keys: [...keys.filter(key => key.frame !== activeFrame), { frame: activeFrame, ...pose }]
      .sort((a, b) => a.frame - b.frame),
  };
  object.userData.poseTrack = after;
  pushAction({
    type: 'pose', objects: [object], before, after,
    beforePose: poseAt(after.base, before?.keys, activeFrame),
    afterPose: pose,
  });
}

function serializeItem(obj) {
  if (obj.userData.isStroke) {
    const s = obj.userData.stroke;
    return {
      kind: 'stroke', id: s.id, order: obj.userData.order, brush: s.brush, style: s.style, mode: s.mode,
      upp: s.upp, facing: roundAll(s.facing), points: s.points.map(roundAll),
      ...(s.pressures ? { pressures: s.pressures.map(v => Math.round(v * 1000) / 1000) } : {}),
      ...(obj.userData.outlinerGroupId ? { groupId: obj.userData.outlinerGroupId } : {}),
      ...(obj.userData.outlinerName ? { objectName: obj.userData.outlinerName } : {}),
      ...(obj.userData.outlinerVisible === false ? { outlinerVisible: false } : {}),
      ...(obj.userData.outlinerLocked ? { outlinerLocked: true } : {}),
    };
  }
  if (obj.userData.isPrimitive) {
    const track = obj.userData.sceneId ? obj.userData.poseTrack : undefined;
    const geometry = serializePrimitiveGeometry(obj);
    return {
      kind: 'primitive', type: obj.userData.type, color: obj.userData.color, order: obj.userData.order,
      ...(geometry ? { geometry } : {}),
      ...(obj.userData.sceneId ? { id: obj.userData.sceneId } : {}),
      ...(track?.base ?? readPose(obj)),
      ...(track ? { poses: track.keys } : {}),
      ...(obj.userData.outlinerGroupId ? { groupId: obj.userData.outlinerGroupId } : {}),
      ...(obj.userData.outlinerName ? { objectName: obj.userData.outlinerName } : {}),
      ...(obj.userData.outlinerVisible === false ? { outlinerVisible: false } : {}),
      ...(obj.userData.outlinerLocked ? { outlinerLocked: true } : {}),
    };
  }
  return null;
}

export function saveProjectFile() {
  if (!getRig().activeCamera) {
    alert(t('rig.cameraRequired'));
    return;
  }
  stopDrawing();
  const blob = new Blob([JSON.stringify(serializeProject())], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = 'catarse-project.json';
  link.href = url;
  link.click();
  URL.revokeObjectURL(url);
}

// === Загрузка ===
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isVec = (v, n) => Array.isArray(v) && v.length === n && v.every(isNum);

function fail(message) {
  throw new Error(message);
}

function validateStroke(item) {
  if (!BRUSHES.includes(item.brush)) fail(`brush: ${item.brush}`);
  if (!item.style || !COLOR.test(item.style.color) || !isNum(item.style.thickness) || !isNum(item.style.opacity)) fail('style');
  if (!isNum(item.upp) || item.upp <= 0) fail('upp');
  if (!isVec(item.facing, 4)) fail('facing');
  if (!Array.isArray(item.points) || item.points.length === 0 || !item.points.every(p => isVec(p, 3))) fail('points');
  // Давление необязательно (старые файлы его не содержат); если поле битое — просто игнорируем
  if (item.pressures !== undefined && !(Array.isArray(item.pressures) && item.pressures.length === item.points.length && item.pressures.every(isNum))) delete item.pressures;
}

function validatePrimitive(item) {
  if (!COLOR.test(item.color)) fail('color');
  validatePose(item);
  if (item.geometry !== undefined) {
    const geometry = item.geometry;
    if (!geometry || typeof geometry !== 'object' ||
        typeof geometry.assetId !== 'string' || !geometry.assetId ||
        typeof geometry.instanceId !== 'string' || !geometry.instanceId ||
        !Array.isArray(geometry.operations)) fail('geometry');
    for (const operation of geometry.operations) {
      if (!operation || typeof operation.id !== 'string' || !operation.id ||
          typeof operation.type !== 'string' || !operation.type ||
          typeof operation.enabled !== 'boolean' ||
          !operation.parameters || typeof operation.parameters !== 'object' || Array.isArray(operation.parameters)) fail('geometry operation');
    }
  }
}

function validatePose(pose) {
  if (!isVec(pose?.position, 3) || !isVec(pose.quaternion, 4) || !isVec(pose.scale, 3)) fail('transform');
}

function restoredFrameIndex(projectFrames, savedIndex) {
  const hasContent = index => projectFrames[index]?.layers.some(layer =>
    layer.visible !== false && layer.items.length > 0,
  );
  if (hasContent(savedIndex)) return savedIndex;
  for (let distance = 1; distance < projectFrames.length; distance++) {
    if (hasContent(savedIndex - distance)) return savedIndex - distance;
    if (hasContent(savedIndex + distance)) return savedIndex + distance;
  }
  return savedIndex;
}

/** Заменяет текущий рисунок содержимым проекта. Бросает Error, если файл не подходит. */
export function loadProject(data) {
  if (!data || data.app !== 'catarse') fail(t('project.badFile'));
  if (!Number.isInteger(data.version) || data.version > PROJECT_VERSION) fail(t('project.newerVersion'));

  const incoming = data.version >= 3 ? data.frames : [data];
  const index = data.version >= 3 ? data.activeFrame : 0;
  if (!Array.isArray(incoming) || !Number.isInteger(index) || index < 0 || index >= incoming.length) fail('frames');
  incoming.forEach(validateFrame);
  const scene = [];
  const normalizedFrames = incoming.map(frame => ({
    duration: Number.isInteger(frame.duration) && frame.duration >= 1 && frame.duration <= MAX_FRAME_DURATION
      ? frame.duration : 1,
    currentLayerId: frame.currentLayerId,
    layers: frame.layers.map(layer => {
      const items = [];
      layer.items.forEach((item, order) => {
        const normalized = { ...item, order: isNum(item.order) ? item.order : order + 1 };
        if (data.version <= 2 && item.kind === 'primitive') {
          scene.push({ layerId: layer.id, layerName: layer.name, item: { ...normalized, id: MathUtils.generateUUID() } });
        } else {
          items.push(normalized);
        }
      });
      return { ...layer, items };
    }),
  }));
  if (data.version >= 4) {
    if (!Array.isArray(data.scene)) fail('scene');
    const ids = new Set();
    for (const entry of data.scene) {
      const item = entry?.item;
      if (!isNum(entry?.layerId) || typeof entry.layerName !== 'string' || item?.kind !== 'primitive' ||
          typeof item.id !== 'string' || !item.id || ids.has(item.id) || !isNum(item.order)) fail('scene object');
      validatePrimitive(item);
      if (item.poses !== undefined) {
        if (!Array.isArray(item.poses) || item.poses.length === 0) fail('poses');
        let lastFrame = -1;
        for (const key of item.poses) {
          validatePose(key);
          if (!Number.isInteger(key.frame) || key.frame <= lastFrame || key.frame >= incoming.length) fail('pose frame');
          lastFrame = key.frame;
        }
      }
      ids.add(item.id);
      scene.push(entry);
    }
  }

  const rig = normalizeRig(data.rig);
  cancelRigDrag();
  loadRig(rig);
  renderScenePanel({ reset: true });
  frames = normalizedFrames;
  activeFrame = restoredFrameIndex(frames, index);
  showFrame(frames[activeFrame], scene, { loading: true });
  setViewAdjust(data.brightness, data.contrast);
  renderTimeline();
  if (frames.length > 1) openFramePicker();
}

function validateFrame(frame) {
  if (!Array.isArray(frame?.layers)) fail('layers');
  for (const layer of frame.layers) {
    if (!layer || !isNum(layer.id) || typeof layer.name !== 'string' || !Array.isArray(layer.items)) fail('layer');
    for (const item of layer.items) {
      if (item?.kind === 'stroke') validateStroke(item);
      else if (item?.kind === 'primitive') validatePrimitive(item);
      else fail('item');
    }
  }
}

export function createFrameItem(item, layerId, ghost) {
  if (item.kind === 'stroke') {
    const style = ghost ? { ...item.style, color: ghost.color, opacity: item.style.opacity * ghost.opacity } : item.style;
    const stroke = createStrokeObject({
      id: item.id, layerId, brush: item.brush, style,
      mode: item.mode === '3D' ? '3D' : '2D', upp: item.upp, facing: item.facing,
      points: item.points, pressures: item.pressures,
    });
    applyOutlinerMetadata(stroke, item, ghost);
    return stroke;
  }
  const object = createPrimitiveMesh(item.type, ghost?.color ?? item.color, ghost ? null : (item.geometry ?? null));
  if (!object) return null;
  applyPose(object, item);
  object.userData.layerId = layerId;
  applyOutlinerMetadata(object, item, ghost);
  if (ghost) {
    object.castShadow = false;
    object.material.opacity = ghost.opacity;
    object.material.depthWrite = false;
    object.material.depthTest = false;
  }
  return object;
}

function applyOutlinerMetadata(object, item, ghost) {
  if (ghost) return;
  if (typeof item.groupId === 'string') object.userData.outlinerGroupId = item.groupId;
  if (typeof item.objectName === 'string') object.userData.outlinerName = item.objectName;
  object.userData.outlinerVisible = item.outlinerVisible !== false;
  object.userData.outlinerLocked = item.outlinerLocked === true;
  object.visible = object.userData.outlinerVisible;
}

function applyLayerGroupState(object, layer) {
  const groups = layer.groups ?? [];
  const byId = new Map(groups.map(group => [group.id, group]));
  let current = byId.get(object.userData.outlinerGroupId);
  let hidden = false;
  let locked = false;
  const seen = new Set();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    hidden ||= current.visible === false;
    locked ||= current.locked === true;
    current = byId.get(current.parentId);
  }
  object.userData.outlinerGroupHidden = hidden;
  object.userData.outlinerGroupLocked = locked;
  object.visible = object.userData.outlinerVisible !== false && !hidden;
}

function showFrame(data, shared, { loading = false } = {}) {
  stopDrawing();
  exitAllModes();
  clearHistory();
  if (!loading) shared.forEach(({ object }) => object.removeFromParent());
  disposeObjects([globals.contentRoot]);
  globals.clearLayers({ resetIds: loading });
  if (loading) {
    for (const frame of frames) {
      globals.reserveLayerIds(frame.layers.map(layer => layer.id));
      for (const layer of frame.layers) {
        for (const item of layer.items) globals.bumpOrder(item.order);
      }
    }
    globals.reserveLayerIds(shared.map(entry => entry.layerId));
  }

  let maxStrokeId = 0;
  for (const layerData of layersWithScene(data, shared)) {
    const layer = globals.createLayer(layerData.name.slice(0, 40), { id: layerData.id, visible: layerData.visible !== false, locked: layerData.locked === true, parentId: Number.isInteger(layerData.parentId) ? layerData.parentId : null });
    layer.groups = Array.isArray(layerData.groups) ? layerData.groups.filter(group =>
      group && typeof group.id === 'string' && typeof group.name === 'string',
    ).map(group => ({ id: group.id, name: group.name.slice(0, 40), parentId: typeof group.parentId === 'string' ? group.parentId : null, visible: group.visible !== false, locked: group.locked === true })) : [];
    for (const item of layerData.items) {
      if (item.kind === 'stroke') maxStrokeId = Math.max(maxStrokeId, item.id ?? 0);
      const object = createFrameItem(item, layer.id);
      if (object) {
        object.userData.order = item.order;
        globals.bumpOrder(item.order);
        globals.addToLayer(layer, object);
        applyLayerGroupState(object, layer);
      }
    }
    for (const entry of layerData.sceneItems) {
      const object = entry.object ?? createFrameItem(entry.item, layer.id);
      if (!object) continue;
      if (entry.item) {
        object.userData.sceneId = entry.item.id;
        object.userData.order = entry.item.order;
        globals.bumpOrder(entry.item.order);
        if (entry.item.poses) {
          const { position, quaternion, scale, poses: keys } = entry.item;
          object.userData.poseTrack = { base: { position, quaternion, scale }, keys };
        }
      }
      const track = object.userData.poseTrack;
      if (track) applyPose(object, poseAt(track.base, track.keys, activeFrame));
      object.userData.frameStartPose = readPose(object);
      globals.addToLayer(layer, object);
      applyLayerGroupState(object, layer);
    }
  }
  reserveStrokeIds(maxStrokeId);

  if (globals.layers.length === 0) globals.createLayer(`${t('layer.default')} 1`);
  const index = globals.layers.findIndex(l => l.id === data.currentLayerId);
  globals.setCurrentLayerIndex(index === -1 ? globals.layers.length - 1 : index);

  updateLayerList();
  updateObjectList();
}

export function getTimeline() {
  const start = frames.slice(0, activeFrame).reduce((sum, frame) => sum + frame.duration, 0);
  return { count: frames.length, activeFrame, duration: frames[activeFrame]?.duration ?? 1, start };
}

export function setFrameDuration(duration) {
  if (!Number.isInteger(duration) || duration < 1 || duration > MAX_FRAME_DURATION) return;
  frames[activeFrame] = { ...captureFrame(), duration };
  renderTimeline();
  scheduleAutosave();
}

export function getPoseFrames() {
  const indexes = new Set();
  for (const { object } of sceneObjects()) {
    for (const key of object.userData.poseTrack?.keys ?? []) indexes.add(key.frame);
  }
  return indexes;
}

export function selectFrame(index) {
  if (!Number.isInteger(index) || index < 0 || index >= frames.length || index === activeFrame) return;
  stopDrawing();
  exitAllModes();
  frames[activeFrame] = captureFrame();
  activeFrame = index;
  showFrame(frames[index], sceneObjects());
  renderTimeline();
  scheduleAutosave();
}

export function addFrame() {
  insertFrame(frames.length);
}

export function insertFrame(index = activeFrame + 1, duplicate = false) {
  editFrames((next, current) => {
    const source = next[current];
    const frame = duplicate ? structuredClone(source) : {
      duration: 1, currentLayerId: source.currentLayerId,
      layers: source.layers.map(layer => ({ ...layer, items: [] })),
    };
    next.splice(index, 0, frame);
    return { index, duplicateSource: duplicate ? source : undefined };
  });
}

export function duplicateFrame() {
  insertFrame(activeFrame + 1, true);
}

export function deleteFrame() {
  if (frames.length < 2) return;
  editFrames((next, current) => {
    next.splice(current, 1);
    return { index: Math.min(current, next.length - 1) };
  });
}

export function moveFrame(delta) {
  const index = activeFrame + delta;
  if (index < 0 || index >= frames.length || index === activeFrame) return;
  editFrames((next, current) => {
    const [frame] = next.splice(current, 1);
    next.splice(index, 0, frame);
    return { index };
  });
}

function editFrames(edit) {
  stopDrawing();
  exitAllModes();
  const previous = captureFrames();
  const next = previous.slice();
  const { index, duplicateSource } = edit(next, activeFrame);
  const indexes = new Map(next.map((frame, i) => [frame, i]));
  const shared = sceneObjects();
  for (const { object } of shared) {
    const track = object.userData.poseTrack;
    if (!track) continue;
    const keys = [];
    for (const key of track.keys) {
      const frame = previous[key.frame];
      const newIndex = indexes.get(frame);
      if (newIndex !== undefined) keys.push({ ...key, frame: newIndex });
      if (frame === duplicateSource) keys.push({ ...key, frame: index });
    }
    if (keys.length) {
      object.userData.poseTrack = { ...track, keys: keys.sort((a, b) => a.frame - b.frame) };
    } else {
      applyPose(object, track.base);
      delete object.userData.poseTrack;
    }
  }
  frames = next;
  activeFrame = index;
  showFrame(frames[activeFrame], shared);
  renderTimeline();
  scheduleAutosave();
}

function setViewAdjust(brightness, contrast) {
  const clamp = (v) => (isNum(v) ? Math.max(-100, Math.min(100, v)) : 0);
  globals.setBrightness(clamp(brightness));
  globals.setContrast(clamp(contrast));
  const b = document.getElementById('brightnessSetting');
  const c = document.getElementById('contrastSetting');
  if (b) b.value = globals.brightness;
  if (c) c.value = globals.contrast;
  applyViewFilter();
}

export async function openProjectFile(file) {
  try {
    loadProject(JSON.parse(await file.text()));
    scheduleAutosave();
  } catch (error) {
    alert(`${t('project.openFailed')}\n${error.message}`);
  }
}

export function newProject() {
  if (!confirm(t('project.confirmNew'))) return;
  leaveRigInteractionMode();
  loadProject({
    app: 'catarse', version: PROJECT_VERSION, rig: createDefaultRig(),
    scene: [], activeFrame: 0, frames: [{ layers: [] }],
  });
  scheduleAutosave();
}

// === Автосохранение (IndexedDB: влезает больше, чем в localStorage) ===
const DB_NAME = 'catarse';
const STORE = 'kv';
const KEY = 'autosave';

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function idb(mode, action) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = action(db.transaction(STORE, mode).objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

let autosaveTimer = null;
let autosaveEnabled = false;

export function scheduleAutosave() {
  if (!autosaveEnabled) return;
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(autosaveNow, 800);
}

function autosaveNow() {
  clearTimeout(autosaveTimer);
  const data = serializeProject();
  idb('readwrite', store => store.put(data, KEY)).catch(() => {
    // Приватный режим или нет места — автосохранение просто не работает, рисовать это не мешает
  });
}

/** Восстанавливает рисунок после перезагрузки страницы. Возвращает true, если что-то загружено. */
export async function restoreAutosave() {
  try {
    const data = await idb('readonly', store => store.get(KEY));
    if (data) {
      loadProject(data);
      return true;
    }
  } catch (error) {
    console.warn('Автосохранение не загружено:', error);
  }
  return false;
}

export function startAutosave() {
  autosaveEnabled = true;
  window.addEventListener('pagehide', autosaveNow);
}
