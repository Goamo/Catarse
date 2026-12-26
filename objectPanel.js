// Hybrid Layers: one compact hierarchy keeps layers primary and exposes their contents inline.
import * as globals from './globals.js';
import * as THREE from './vendor/three/build/three.module.js';
import { currentLayer, getLayerObjects } from './globals.js';
import { updateLayerList } from './layers.js';
import { t } from './i18n.js';
import { scoreSearchQuery, tokenizeSearch } from './smartSearch.js';
import { detectFaceLikeSketches } from './visualSketchRecognition.js';
import { promoteToScene, scheduleAutosave } from './project.js';
import { selectSceneObjects, getSelectedSceneObjects, deleteSelected } from './transformTools.js';
import { groupMembers, groupChildren, groupDescendantIds, applyHierarchyState } from './outlinerModel.js';

const $ = id => document.getElementById(id);
let selection = new Set();
let groupCounter = 1;
const searchState = { query: '', results: [] };
function describeSearchObject(object, layer, index) {
  const rawType = object.userData.type ?? '';
  const type = object.userData.isStroke ? 'stroke штрих линия контур drawing' : `object объект ${rawType} ${t('prim.' + rawType) || ''}`;
  const group = groupFor(object, layer)?.name ?? '';
  return `${nameFor(object, index)} ${type} ${layer.name ?? ''} ${group}`;
}
function runSmartSearch(query) {
  const host = $('smartSearchResults'); if (!host) return;
  const terms = tokenizeSearch(query); host.replaceChildren();
  if (!terms.length) { host.hidden = true; return; }
  const candidates = [];
  const wantsFace = /\b(face|faces|smiley|drawing|sketch)\b|лиц|рожиц|смайл|мордашк|рисунк|изображен/i.test(query);
  for (const layer of globals.layers) {
    const items = sceneItems(layer);
    items.forEach((object, index) => {
      const score = scoreSearchQuery(query, describeSearchObject(object, layer, index));
      if (score > 0) candidates.push({ object, layer, score, index });
    });
    if (wantsFace) {
      for (const match of detectFaceLikeSketches(items.filter(item => item.userData.isStroke))) {
        candidates.push({ objects: match.objects, object: match.objects[0], layer, score: 2 + match.confidence, index: items.indexOf(match.objects[0]), visualLabel: `Рисунок: лицо · ${match.objects.length} штриха · оценка ${Math.round(match.confidence * 100)}%` });
      }
    }
  }
  candidates.sort((a,b) => b.score-a.score);
  const title = document.createElement('div'); title.className = 'smart-search-summary';
  title.textContent = candidates.length ? `${candidates.length} совпадений · выбери элементы для предпросмотра` : 'Совпадений пока нет'; host.append(title);
  candidates.slice(0, 30).forEach(({object,objects,layer,index,score,visualLabel}) => {
    const row = document.createElement('div'); row.className = 'smart-search-result-row';
    const button = document.createElement('button'); button.type = 'button'; button.className = 'smart-search-result';
    const label = document.createElement('span'); label.textContent = visualLabel ? 'Рисунок: лицо' : nameFor(object,index);
    const meta = document.createElement('small'); meta.textContent = visualLabel ? `${layer.name} · ${visualLabel}` : `${layer.name} · ${object.userData.isStroke ? 'Штрих' : 'Объект'}`;
    button.append(label,meta); button.addEventListener('click', () => {
      // Reveal the selected item even when its layer or parent groups were collapsed.
      collapsedLayers.delete(layer.id);
      let parentLayer = globals.layers.find(entry => entry.id === layer.parentId);
      while (parentLayer) { collapsedLayers.delete(parentLayer.id); parentLayer = globals.layers.find(entry => entry.id === parentLayer.parentId); }
      let group = groupFor(object, layer);
      while (group) { collapsedGroups.delete(group.id); group = groupsFor(layer).find(entry => entry.id === group.parentId) ?? null; }
      const selectedObjects = objects ?? [object];
      selectSceneObjects(selectedObjects); selection = new Set(selectedObjects); updateObjectList();
      document.querySelectorAll('.smart-search-result').forEach(row => row.classList.remove('is-active'));
      button.classList.add('is-active');
      const treeRow = [...$('objectList').querySelectorAll('[data-object-id]')].find(row => row.dataset.objectId === object.uuid);
      treeRow?.scrollIntoView({block:'nearest',behavior:'smooth'});
      if (globals.controls && object.position) { /* selection remains in the existing scene transform workflow */ }
    });
    const focusButton = document.createElement('button');
    focusButton.type = 'button'; focusButton.className = 'smart-search-focus';
    focusButton.textContent = '⌖'; focusButton.title = 'Переместиться к найденному';
    focusButton.setAttribute('aria-label', 'Переместиться к найденному');
    focusButton.addEventListener('click', event => {
      event.stopPropagation();
      focusSceneObjects(objects ?? [object]);
      button.click();
    });
    row.append(button, focusButton); host.append(row);
  });
  host.hidden = false;
}

function focusSceneObjects(objects) {
  const { camera, controls } = globals;
  if (!camera || !controls || !objects?.length) return;
  const bounds = new THREE.Box3();
  for (const object of objects) {
    object.updateWorldMatrix(true, true);
    bounds.expandByObject(object);
  }
  if (bounds.isEmpty()) return;
  const center = bounds.getCenter(new THREE.Vector3());

  // Search focus for drawn sketches must be face-on, not along the user's
  // current orbit direction. Use the drawing plane's world orientation.
  const drawingPlane = globals.drawingPlane;
  drawingPlane?.updateWorldMatrix(true, false);
  const planeQuaternion = drawingPlane?.getWorldQuaternion(new THREE.Quaternion())
    ?? new THREE.Quaternion();
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(planeQuaternion).normalize();
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(planeQuaternion).normalize();
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(planeQuaternion).normalize();

  // Measure the full world-space bounds in the drawing plane's own axes.
  // This also works if the drawing plane is rotated in a 3D scene.
  let halfWidth = 0;
  let halfHeight = 0;
  const corner = new THREE.Vector3();
  for (let x = 0; x <= 1; x++) for (let y = 0; y <= 1; y++) for (let z = 0; z <= 1; z++) {
    corner.set(x ? bounds.max.x : bounds.min.x, y ? bounds.max.y : bounds.min.y, z ? bounds.max.z : bounds.min.z);
    const offset = corner.clone().sub(center);
    halfWidth = Math.max(halfWidth, Math.abs(offset.dot(right)));
    halfHeight = Math.max(halfHeight, Math.abs(offset.dot(up)));
  }
  halfWidth = Math.max(halfWidth, 0.5);
  halfHeight = Math.max(halfHeight, 0.5);
  const fov = THREE.MathUtils.degToRad(camera.fov ?? 50);
  const aspect = camera.aspect || 1;
  const fitHeight = halfHeight / Math.tan(fov / 2);
  const fitWidth = halfWidth / (Math.tan(fov / 2) * aspect);
  const distance = Math.max(fitHeight, fitWidth) * 1.35 + 0.5;
  controls.target.copy(center);
  camera.up.copy(up);
  camera.position.copy(center).add(normal.multiplyScalar(distance));
  camera.lookAt(center);
  camera.updateProjectionMatrix?.();
  camera.updateMatrixWorld(true);
  controls.update();
}

const collapsedLayers = new Set();
const collapsedGroups = new Set();

function sceneItems(layer = currentLayer()) {
  return layer ? getLayerObjects(layer.id).filter(object => object.userData.isPrimitive || object.userData.isStroke) : [];
}
function groupsFor(layer = currentLayer()) { return layer?.groups ?? []; }
function groupFor(object, layer) {
  return groupsFor(layer).find(group => group.id === object.userData.outlinerGroupId) ?? null;
}
function directMembers(group, items) { return membersOf(group.id, items); }
function descendantsFor(group, layer) {
  const ids = groupDescendantIds(groupsFor(layer), group.id);
  return sceneItems(layer).filter(object => ids.has(object.userData.outlinerGroupId));
}
function refreshGroupState(layer) { applyHierarchyState(groupsFor(layer), sceneItems(layer)); }
function nameFor(object, index) {
  if (object.userData.outlinerName) return object.userData.outlinerName;
  if (object.userData.isStroke) return `Штрих ${index + 1}`;
  const type = object.userData.type ?? 'Объект';
  return `${t('prim.' + type) || type} ${index + 1}`;
}
function membersOf(groupId, items) { return groupMembers(items, groupId); }
function layerIndex(layer) { return globals.layers.indexOf(layer); }
function layerAncestors(layer) {
  const result = []; const seen = new Set(); let parentId = layer?.parentId ?? null;
  while (parentId !== null && !seen.has(parentId)) {
    seen.add(parentId);
    const parent = globals.layers.find(entry => entry.id === parentId);
    if (!parent) break;
    result.push(parent); parentId = parent.parentId ?? null;
  }
  return result;
}
function applyLayerHierarchyState() {
  for (const layer of globals.layers) {
    const ancestors = layerAncestors(layer);
    layer.group.visible = layer.visible !== false && ancestors.every(parent => parent.visible !== false);
    layer.userData = { ...(layer.userData ?? {}), inheritedLocked: ancestors.some(parent => parent.locked === true), inheritedHidden: ancestors.some(parent => parent.visible === false) };
  }
}
function objectLocallyVisible(object) {
  return object.userData.outlinerVisible !== false;
}
function objectLocallyLocked(object) {
  return object.userData.outlinerLocked === true;
}
function isEligible(object) {
  const layer = globals.layers.find(entry => entry.group === object.parent);
  return Boolean(layer && !layer.locked && !layer.userData?.inheritedLocked && layer.visible && !layer.userData?.inheritedHidden && object.visible !== false &&
    !object.userData.outlinerLocked && !object.userData.outlinerGroupLocked && !object.userData.outlinerGroupHidden);
}
function refreshPanels() {
  // Keep the layer list and the Hybrid Layers tree on the same model revision.
  updateLayerList();
  updateObjectList();
}
function commit() {
  applyLayerHierarchyState();
  refreshPanels();
  scheduleAutosave();
}
function setSelection(objects, additive = false) {
  const eligible = objects.filter(isEligible);
  if (!additive) selection.clear();
  for (const object of eligible) {
    if (additive && selection.has(object)) selection.delete(object);
    else selection.add(object);
  }
  selectSceneObjects([...selection]);
  renderSelectionState();
}
function renderSelectionState() {
  const list = $('objectList');
  if (!list) return;
  list.querySelectorAll('[data-object-id]').forEach(row => {
    const object = globals.layers.flatMap(layer => sceneItems(layer)).find(item => item.uuid === row.dataset.objectId);
    row.classList.toggle('is-selected', Boolean(object && selection.has(object)));
    row.setAttribute('aria-selected', String(Boolean(object && selection.has(object))));
  });
  list.querySelectorAll('[data-group-id]').forEach(row => {
    const layer = globals.layers.find(entry => entry.id === Number(row.dataset.layerId));
    const members = layer ? membersOf(row.dataset.groupId, sceneItems(layer)) : [];
    row.classList.toggle('is-selected', members.length > 0 && members.every(object => selection.has(object)));
  });
}
function makeIcon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon'); svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', name === 'plus' ? '#icon-plus' : `#icon-outliner-${name}`); svg.append(use); return svg;
}
function showActionFeedback(title) {
  const feedback = $('outlinerFeedback');
  if (!feedback) return;
  feedback.textContent = `✓ ${title}`;
  feedback.classList.remove('is-visible');
  // Reflow restarts the tiny CSS animation without adding an animation library.
  void feedback.offsetWidth;
  feedback.classList.add('is-visible');
}
function makeButton(iconName, title, action, className = '', pressed = null) {
  const button = document.createElement('button'); button.type = 'button'; button.className = className;
  if (pressed !== null) {
    button.setAttribute('aria-pressed', String(Boolean(pressed)));
    if (pressed) button.classList.add('is-on');
  }
  button.append(makeIcon(iconName)); button.title = title; button.setAttribute('aria-label', title);
  button.addEventListener('click', event => {
    event.stopPropagation();
    let result;
    try { result = action(); }
    catch (error) { console.error('Hybrid Layers action failed:', error); return; }
    const refresh = () => {
      refreshPanels();
      showActionFeedback(title);
    };
    // Some actions (notably layer deletion) finish after a dynamic import.
    // Refresh after completion as well as immediately for synchronous actions.
    if (result && typeof result.then === 'function') {
      refresh();
      result.then(refresh).catch(error => console.error('Hybrid Layers action failed:', error));
    } else refresh();
  });
  return button;
}
function rowActivate(row, action) {
  row.addEventListener('click', action);
  row.addEventListener('keydown', event => {
    if (!['Enter', ' '].includes(event.key)) return;
    event.preventDefault(); action(event);
  });
}
function renameObject(object, layer) {
  const current = object.userData.outlinerName || nameFor(object, sceneItems(layer).indexOf(object));
  const value = window.prompt(t('outliner.renameObject'), current);
  if (value === null || !value.trim()) return;
  object.userData.outlinerName = value.trim().slice(0, 40); commit();
}
function renameGroup(group) {
  const value = window.prompt(t('outliner.renameGroup'), group.name);
  if (value === null || !value.trim()) return;
  group.name = value.trim().slice(0, 40); commit();
}
function toggleObjectVisibility(object, layer) {
  object.userData.outlinerVisible = !objectLocallyVisible(object);
  const group = groupFor(object, layer);
  refreshGroupState(layer);
  if (!object.visible) selection.delete(object);
  selectSceneObjects([...selection]); commit();
}
function toggleObjectLock(object) {
  object.userData.outlinerLocked = !object.userData.outlinerLocked;
  if (object.userData.outlinerLocked) selection.delete(object);
  selectSceneObjects([...selection]); commit();
}
function toggleGroupVisibility(group, layer) {
  group.visible = group.visible === false;
  refreshGroupState(layer);
  if (!group.visible) for (const object of descendantsFor(group, layer)) selection.delete(object);
  selectSceneObjects([...selection]); commit();
}
function toggleGroupLock(group, layer) {
  group.locked = !group.locked; refreshGroupState(layer);
  if (group.locked) for (const object of descendantsFor(group, layer)) selection.delete(object);
  selectSceneObjects([...selection]); commit();
}
function createGroup() {
  const layer = currentLayer();
  const items = [...selection].filter(object => object.parent === layer?.group);
  if (!layer) return;
  layer.groups ??= [];
  const group = { id: `outliner-group-${Date.now()}-${groupCounter++}`, name: `${t('outliner.group')} ${layer.groups.length + 1}`, visible: true, locked: false };
  layer.groups.push(group);
  for (const object of items) object.userData.outlinerGroupId = group.id;
  refreshGroupState(layer); collapsedLayers.delete(layer.id); collapsedGroups.delete(group.id);
  commit();
  if (items.length) setSelection(items);
  else { selection.clear(); selectSceneObjects([]); }
}
function createSubgroup(parentGroup, layer) {
  const groups = groupsFor(layer);
  const child = {
    id: `outliner-group-${Date.now()}-${groupCounter++}`,
    name: `${t('outliner.group')} ${groups.length + 1}`,
    parentId: parentGroup.id,
    visible: true,
    locked: false,
  };
  groups.push(child);
  // Move only direct object members. Existing child groups remain nested under
  // the parent, so creating a subgroup never flattens the existing hierarchy.
  for (const object of directMembers(parentGroup, sceneItems(layer))) {
    object.userData.outlinerGroupId = child.id;
  }
  collapsedGroups.delete(parentGroup.id);
  collapsedGroups.delete(child.id);
  refreshGroupState(layer);
  commit();
}

function ungroupSelection() {
  const selectedGroups = new Set([...selection].map(object => object.userData.outlinerGroupId).filter(Boolean));
  if (!selectedGroups.size) return;
  for (const layer of globals.layers) {
    const removed = new Map(groupsFor(layer).filter(group => selectedGroups.has(group.id)).map(group => [group.id, group]));
    if (!removed.size) continue;
    const survivingParent = id => {
      let parentId = removed.get(id)?.parentId ?? null;
      const seen = new Set([id]);
      while (parentId && removed.has(parentId) && !seen.has(parentId)) {
        seen.add(parentId);
        parentId = removed.get(parentId)?.parentId ?? null;
      }
      return parentId;
    };
    for (const group of groupsFor(layer)) {
      if (removed.has(group.parentId)) group.parentId = survivingParent(group.parentId);
    }
    for (const object of sceneItems(layer)) {
      if (!selectedGroups.has(object.userData.outlinerGroupId)) continue;
      const parentId = survivingParent(object.userData.outlinerGroupId);
      if (parentId) object.userData.outlinerGroupId = parentId;
      else delete object.userData.outlinerGroupId;
    }
    layer.groups = groupsFor(layer).filter(group => !selectedGroups.has(group.id));
    refreshGroupState(layer);
  }
  commit(); setSelection([...selection]);
}
function toggleDisclosure(event, id, collapsedSet, row, boundarySelector) {
  event.stopPropagation();
  const collapsing = !collapsedSet.has(id);
  if (!collapsing) {
    collapsedSet.delete(id);
    const list = row.parentElement;
    list?.classList.add('is-expanding');
    updateObjectList();
    const refreshedList = $('objectList');
    if (refreshedList) {
      refreshedList.classList.add('is-expanding');
      window.setTimeout(() => refreshedList.classList.remove('is-expanding'), 240);
    }
    return;
  }
  collapsedSet.add(id);
  let sibling = row.nextElementSibling;
  while (sibling && !sibling.matches(boundarySelector)) {
    sibling.classList.add('is-collapsing');
    sibling = sibling.nextElementSibling;
  }
  window.setTimeout(updateObjectList, 180);
}
function setDropTarget(row, onDrop) {
  row.title = t('outliner.dragToGroup');
  row.setAttribute('aria-description', t('outliner.dragToGroup'));
  row.addEventListener('dragover', event => {
    if (!event.dataTransfer?.types?.includes('application/x-catarse-outliner')) return;
    event.preventDefault();
    const bounds = row.getBoundingClientRect();
    const ratio = bounds.height ? (event.clientY - bounds.top) / bounds.height : 0.5;
    row.classList.toggle('is-drop-before', ratio < 0.25);
    row.classList.toggle('is-drop-after', ratio > 0.75);
    row.classList.toggle('is-drop-target', ratio >= 0.25 && ratio <= 0.75);
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  });
  row.addEventListener('dragleave', event => {
    if (!row.contains(event.relatedTarget)) row.classList.remove('is-drop-target', 'is-drop-before', 'is-drop-after');
  });
  row.addEventListener('drop', event => {
    event.preventDefault(); event.stopPropagation();
    const bounds = row.getBoundingClientRect();
    const ratio = bounds.height ? (event.clientY - bounds.top) / bounds.height : 0.5;
    const placement = ratio < 0.25 ? 'before' : ratio > 0.75 ? 'after' : 'inside';
    row.classList.remove('is-drop-target', 'is-drop-before', 'is-drop-after');
    let payload;
    try { payload = JSON.parse(event.dataTransfer.getData('application/x-catarse-outliner')); } catch { return; }
    onDrop(payload, placement);
  });
}
function beginDrag(row, payload) {
  row.draggable = true;
  row.setAttribute('aria-description', t('outliner.dragHandle'));
  row.addEventListener('dragstart', event => {
    event.dataTransfer.setData('application/x-catarse-outliner', JSON.stringify(payload));
    event.dataTransfer.effectAllowed = 'move';
    row.classList.add('is-dragging');
  });
  row.addEventListener('dragend', () => row.classList.remove('is-dragging'));
}
function movePayload(payload, target, targetLayer = null) {
  if (!payload) return;
  const sourceLayer = globals.layers.find(layer => layer.id === Number(payload.layerId));
  if (!sourceLayer) return;
  // Groups and objects always belong to a layer. A layer-row drop means the
  // destination layer's root, not the project root.
  const destinationLayer = targetLayer ?? (target?.kind === 'layer' || target?.kind === 'layer-root'
    ? globals.layers.find(layer => layer.id === Number(target.id))
    : null);
  if (payload.kind === 'layer') {
    const moving = sourceLayer;
    if (!destinationLayer || moving === destinationLayer) return;
    // Layer nesting is organizational; render/compositing order remains global.
    let cursor = destinationLayer;
    while (cursor) {
      if (cursor === moving) return;
      cursor = globals.layers.find(layer => layer.id === cursor.parentId) ?? null;
    }
    moving.parentId = target?.kind === 'layer' ? destinationLayer.id : null;
    commit(); return;
  }
  if (!destinationLayer) return;
  const targetGroupId = target?.kind === 'group' ? target.id : null;
  if (!destinationLayer) return;
  if (payload.kind === 'group') {
    const moving = groupsFor(sourceLayer).find(group => group.id === payload.id);
    if (!moving) return;
    const movingIds = groupDescendantIds(groupsFor(sourceLayer), moving.id);
    if (targetGroupId && sourceLayer === destinationLayer && movingIds.has(targetGroupId)) return;
    const transferredGroups = groupsFor(sourceLayer).filter(group => movingIds.has(group.id));
    const transferredObjects = sceneItems(sourceLayer).filter(object => movingIds.has(object.userData.outlinerGroupId));
    sourceLayer.groups = groupsFor(sourceLayer).filter(group => !movingIds.has(group.id));
    destinationLayer.groups ??= [];
    moving.parentId = targetGroupId;
    transferredGroups.forEach(group => destinationLayer.groups.push(group));
    transferredObjects.forEach(object => {
      destinationLayer.group.attach(object); // preserve world transform while changing Three.js parent
      object.userData.layerId = destinationLayer.id;
    });
  } else if (payload.kind === 'object') {
    const object = sceneItems(sourceLayer).find(item => item.uuid === payload.id);
    if (!object) return;
    object.userData.outlinerGroupId = targetGroupId ?? undefined;
    destinationLayer.group.attach(object);
    object.userData.layerId = destinationLayer.id;
    if (sourceLayer !== destinationLayer) {
      const ordered = [...destinationLayer.group.children].sort((a, b) => (a.userData.order ?? 0) - (b.userData.order ?? 0));
      ordered.forEach(child => destinationLayer.group.add(child));
    }
  } else return;
  if (sourceLayer !== destinationLayer) {
    refreshGroupState(sourceLayer);
    refreshGroupState(destinationLayer);
  } else refreshGroupState(destinationLayer);
  commit();
}
function renderObjectRow(object, index, list, layer, depth = 1) {
  const group = groupFor(object, layer);
  const row = document.createElement('div'); row.className = 'outliner-row outliner-object';
  if (!objectLocallyVisible(object) || object.userData.outlinerGroupHidden) row.classList.add('is-hidden');
  if (objectLocallyLocked(object) || object.userData.outlinerGroupLocked) row.classList.add('is-locked');
  row.style.setProperty('--outliner-depth', String(depth));
  row.dataset.depth = String(depth);
  row.dataset.objectId = object.uuid; row.setAttribute('role', 'treeitem'); row.tabIndex = 0;
  beginDrag(row, { kind: 'object', id: object.uuid, layerId: layer.id });
  const icon = document.createElement('span'); icon.className = 'outliner-kind'; icon.append(makeIcon(object.userData.isStroke ? 'stroke' : 'cube'));
  const name = document.createElement('span'); name.className = 'outliner-name'; name.textContent = nameFor(object, index);
  row.append(icon, name);
  if (object.userData.sceneId) { const shared = document.createElement('span'); shared.className = 'outliner-tag'; shared.textContent = t('objects.shared'); row.append(shared); }
  const actions = document.createElement('span'); actions.className = 'outliner-actions';
  actions.append(
    makeButton(objectLocallyVisible(object) ? 'eye' : 'eye-off', t(objectLocallyVisible(object) ? 'outliner.hide' : 'outliner.show'), () => toggleObjectVisibility(object, layer), 'outliner-toggle outliner-visibility-toggle', !objectLocallyVisible(object)),
    makeButton(objectLocallyLocked(object) ? 'lock' : 'unlock', t(objectLocallyLocked(object) ? 'outliner.unlock' : 'outliner.lock'), () => toggleObjectLock(object), 'outliner-toggle outliner-lock-toggle', objectLocallyLocked(object)),
    makeButton('more', t('outliner.more'), () => renameObject(object, layer)),
    makeButton('close', t('outliner.delete'), () => { selectSceneObjects([object]); deleteSelected(); }),
  ); row.append(actions);
  rowActivate(row, event => setSelection([object], event?.ctrlKey || event?.metaKey || event?.shiftKey));
  list.append(row);
}
function renderGroupRow(group, list, items, layer, depth = 1) {
  const members = directMembers(group, items);
  const childGroups = groupChildren(groupsFor(layer), group.id);
  const totalCount = descendantsFor(group, layer).length + childGroups.reduce((sum, child) => sum + 1, 0);
  const row = document.createElement('div'); row.className = 'outliner-row outliner-group';
  row.style.setProperty('--outliner-depth', String(depth));
  row.dataset.depth = String(depth);
  row.dataset.groupId = group.id; row.dataset.layerId = String(layer.id); row.setAttribute('role', 'treeitem'); row.tabIndex = 0;
  beginDrag(row, { kind: 'group', id: group.id, layerId: layer.id });
  setDropTarget(row, payload => movePayload(payload, { kind: 'group', id: group.id }, layer));
  const disclosure = document.createElement('button'); disclosure.type = 'button'; disclosure.className = 'outliner-disclosure';
  disclosure.textContent = collapsedGroups.has(group.id) ? '▸' : '▾'; disclosure.title = t('outliner.expandGroup'); disclosure.setAttribute('aria-expanded', String(!collapsedGroups.has(group.id)));
  disclosure.addEventListener('click', event => toggleDisclosure(event, group.id, collapsedGroups, row, '.outliner-group, .outliner-layer'));
  const icon = document.createElement('span'); icon.className = 'outliner-kind'; icon.append(makeIcon('group'));
  const name = document.createElement('span'); name.className = 'outliner-name'; name.textContent = group.name;
  const count = document.createElement('span'); count.className = 'outliner-tag'; count.textContent = String(totalCount);
  const actions = document.createElement('span'); actions.className = 'outliner-actions';
  actions.append(
    makeButton('plus', t('outliner.createSubgroup'), () => createSubgroup(group, layer)),
    makeButton(group.visible === false ? 'eye-off' : 'eye', t(group.visible === false ? 'outliner.show' : 'outliner.hide'), () => toggleGroupVisibility(group, layer), 'outliner-toggle outliner-visibility-toggle', group.visible === false),
    makeButton(group.locked ? 'lock' : 'unlock', t(group.locked ? 'outliner.unlock' : 'outliner.lock'), () => toggleGroupLock(group, layer), 'outliner-toggle outliner-lock-toggle', group.locked),
    makeButton('more', t('outliner.more'), () => renameGroup(group)),
    makeButton('close', t('outliner.deleteGroup'), () => {
      if (group.locked || group.visible === false) return;
      const ids = groupDescendantIds(groupsFor(layer), group.id);
      const descendants = items.filter(object => ids.has(object.userData.outlinerGroupId));
      selectSceneObjects(descendants); deleteSelected();
      layer.groups = groupsFor(layer).filter(entry => !ids.has(entry.id)); commit();
    }),
  ); row.append(disclosure, icon, name, count, actions);
  rowActivate(row, event => setSelection(descendantsFor(group, layer), event?.ctrlKey || event?.metaKey || event?.shiftKey));
  if (group.visible === false || group.userData?.outlinerGroupHidden) row.classList.add('is-hidden');
  if (group.locked || group.userData?.outlinerGroupLocked) row.classList.add('is-locked');
  list.append(row);
  if (collapsedGroups.has(group.id)) return;
  childGroups.forEach(child => renderGroupRow(child, list, items, layer, depth + 1));
  members.forEach(object => renderObjectRow(object, items.indexOf(object), list, layer, depth + 1));
}
function renderLayerRow(layer, list, depth = 0) {
  const index = layerIndex(layer); const items = sceneItems(layer);
  const row = document.createElement('div'); row.className = 'outliner-row outliner-layer';
  if (index === globals.currentLayerIndex) row.classList.add('is-active-layer');
  row.style.setProperty('--outliner-depth', String(depth));
  row.dataset.depth = String(depth);
  row.dataset.layerId = String(layer.id); row.setAttribute('role', 'treeitem'); row.tabIndex = 0;
  beginDrag(row, { kind: 'layer', id: layer.id, layerId: layer.id });
  // The full layer row accepts drops; the dedicated root target makes the
  // destination unambiguous, including for empty layers and nested groups.
  setDropTarget(row, payload => movePayload(payload, { kind: 'layer-root', id: layer.id }, layer));
  const disclosure = document.createElement('button'); disclosure.type = 'button'; disclosure.className = 'outliner-disclosure';
  disclosure.textContent = collapsedLayers.has(layer.id) ? '▸' : '▾'; disclosure.title = t('outliner.expandLayer'); disclosure.setAttribute('aria-expanded', String(!collapsedLayers.has(layer.id)));
  disclosure.addEventListener('click', event => toggleDisclosure(event, layer.id, collapsedLayers, row, '.outliner-layer'));
  const icon = document.createElement('span'); icon.className = 'outliner-kind'; icon.append(makeIcon('layer'));
  const name = document.createElement('span'); name.className = 'outliner-name'; name.textContent = layer.name;
  const rootDrop = document.createElement('span'); rootDrop.className = 'outliner-layer-root-drop';
  rootDrop.textContent = t('outliner.layerRoot') || 'В слой';
  rootDrop.title = t('outliner.layerRootHint') || 'Переместить в корень этого слоя';
  rootDrop.setAttribute('aria-label', rootDrop.title);
  setDropTarget(rootDrop, payload => movePayload(payload, { kind: 'layer-root', id: layer.id }, layer));
  const tag = document.createElement('span'); tag.className = 'outliner-tag'; tag.textContent = String(items.length);
  const actions = document.createElement('span'); actions.className = 'outliner-actions';
  actions.append(
    makeButton(layer.visible ? 'eye' : 'eye-off', t(layer.visible ? 'layer.hide' : 'layer.show'), () => { layer.visible = !layer.visible; layer.group.visible = layer.visible; if (!layer.visible) for (const object of items) selection.delete(object); selectSceneObjects([...selection]); commit(); }, 'outliner-toggle outliner-visibility-toggle', !layer.visible),
    makeButton(layer.locked ? 'lock' : 'unlock', t(layer.locked ? 'layer.unlock' : 'layer.lock'), () => { layer.locked = !layer.locked; if (layer.locked) for (const object of items) selection.delete(object); selectSceneObjects([...selection]); commit(); }, 'outliner-toggle outliner-lock-toggle', layer.locked),
    makeButton('more', t('layer.renameHint'), () => { const value = window.prompt(t('layer.renameHint'), layer.name); if (value?.trim()) { layer.name = value.trim().slice(0, 40); commit(); } }),
    makeButton('close', t('layer.delete'), () => import('./layers.js').then(module => module.deleteLayer(index))),
  ); row.append(disclosure, icon, name, rootDrop, tag, actions);
  rowActivate(row, () => { globals.setCurrentLayerIndex(index); updateLayerList(); updateObjectList(); });
  if (!layer.visible || layer.userData?.inheritedHidden) row.classList.add('is-hidden');
  if (layer.locked || layer.userData?.inheritedLocked) row.classList.add('is-locked');
  list.append(row);
  if (collapsedLayers.has(layer.id)) return;
  const childLayers = globals.layers.filter(entry => entry.parentId === layer.id);
  childLayers.slice().reverse().forEach(child => renderLayerRow(child, list, depth + 1));
  const groups = groupsFor(layer); const groupedIds = new Set(groups.map(group => group.id));
  // Keep loose objects at the top of each layer; grouped content follows.
  // This makes the layer root easier to scan and keeps groups visually distinct.
  items.forEach((object, itemIndex) => {
    if (!object.userData.outlinerGroupId || !groupedIds.has(object.userData.outlinerGroupId)) {
      renderObjectRow(object, itemIndex, list, layer, depth + 1);
    }
  });
  groupChildren(groups, null).forEach(group => renderGroupRow(group, list, items, layer, depth + 1));
}

export function updateObjectList() {
  applyLayerHierarchyState();
  const list = $('objectList'); if (!list) return;
  selection = new Set(getSelectedSceneObjects().filter(isEligible));
  list.replaceChildren();
  if (!globals.layers.length) { const empty = document.createElement('div'); empty.className = 'outliner-empty'; empty.textContent = t('objects.none'); list.append(empty); return; }
  const roots = globals.layers.filter(layer => !globals.layers.some(parent => parent.id === layer.parentId));
  roots.slice().reverse().forEach(layer => renderLayerRow(layer, list));
  // Project root is a valid destination for layers only. Groups and objects
  // must always remain inside a concrete layer.
  setDropTarget(list, payload => {
    if (payload?.kind === 'layer') {
      const moving = globals.layers.find(layer => layer.id === Number(payload.layerId));
      if (moving) { moving.parentId = null; commit(); }
    }
  });
  renderSelectionState();
}

export function setupObjectPanel() {
  const search = $('smartSearchInput');
  search?.addEventListener('input', () => runSmartSearch(search.value));
  search?.addEventListener('keydown', event => { if (event.key === 'Escape') { search.value = ''; runSmartSearch(''); search.blur(); } });
  $('outlinerGroupButton')?.addEventListener('click', createGroup);
  $('outlinerUngroupButton')?.addEventListener('click', ungroupSelection);
  $('outlinerPromoteButton')?.addEventListener('click', () => {
    for (const object of selection) if (object.userData.isPrimitive && !object.userData.sceneId) promoteToScene(object);
  });
}
