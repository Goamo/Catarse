import { t, onLanguageChange } from './i18n.js';
import { scheduleAutosave } from './project.js';
import { purgeRigPositionHistory } from './history.js';
import { setupRigMarkers, renderRigMarkers, selectRigMarker, setRigInteractionMode, isRigInteractionModeActive, setRigAimMode, isRigAimModeActive, setRigPrecisionMode, isRigPrecisionModeActive, cancelRigDrag } from './rigMarkers.js';
import { previewScene } from './exportImage.js';
import { addRigObject, applySpotlightPreset, deleteRigObject, getRig, setActiveCamera, setAmbientLight, setStageEnabled, updateRigObject } from './sceneRig.js';

const $ = id => document.getElementById(id);
let selectedId = null;

export function renderScenePanel({ reset = false } = {}) {
  const { objects, activeCamera, ambient, stageEnabled } = getRig();
  if (reset || !objects.some(entry => entry.id === selectedId)) selectedId = activeCamera ?? objects[0]?.id;
  const list = $('rigList');
  list.replaceChildren();
  for (const { id, kind, name } of objects) {
    const text = t('rig.' + kind, { number: name });
    list.add(new Option(id === activeCamera ? t('rig.activeLabel', { name: text }) : text, id));
  }
  list.value = selectedId ?? '';
  $('rigAmbient').value = ambient;
  $('rigStage').checked = stageEnabled;
  renderRigMarkers(objects, selectedId, activeCamera);
  $('rigInteractionMode').checked = isRigInteractionModeActive();
  $('rigModeHint').hidden = !isRigInteractionModeActive();
  renderFields();
}

function renderFields() {
  const { objects, activeCamera } = getRig();
  const entry = objects.find(object => object.id === selectedId);
  $('rigFields').hidden = !entry;
  $('rigPreviewButton').disabled = !activeCamera;
  if (!entry) { renderQuickControls(null); return; }
  refreshRigPositionFields(entry.id);
  for (const input of $('rigFields').querySelectorAll('[data-vector="rotation"]')) {
    input.value = Number(entry.rotation[Number(input.dataset.axis)].toFixed(5));
  }
  $('rigFovRow').hidden = entry.kind !== 'camera';
  $('rigLightFields').hidden = entry.kind !== 'light';
  $('rigFov').value = entry.fov ?? 75;
  $('rigColor').value = entry.color ?? '#ffffff';
  $('rigIntensity').value = entry.intensity ?? 1;
  $('rigLightType').value = entry.lightType ?? 'directional';
  $('rigConeRow').hidden = entry.lightType !== 'spot';
  $('rigCone').value = entry.cone ?? 30;
  $('rigActivate').hidden = entry.kind !== 'camera';
  $('rigActivate').disabled = entry.id === activeCamera;
  renderQuickControls(entry);
}

function renderQuickControls(entry) {
  const controls = $('rigQuickControls');
  controls.hidden = !entry;
  if (!entry) return;
  $('rigQuickCamera').hidden = entry.kind !== 'camera';
  $('rigQuickLight').hidden = entry.kind !== 'light';
  const objectName = t('rig.' + entry.kind, { number: entry.name });
  const activeCamera = getRig().activeCamera;
  $('rigQuickTitle').textContent = entry.kind === 'camera' && activeCamera === entry.id
    ? t('rig.activeLabel', { name: objectName }) : objectName;
  $('rigQuickFov').value = entry.fov ?? 75;
  $('rigQuickFovValue').textContent = `${Math.round(entry.fov ?? 75)}°`;
  $('rigQuickIntensity').value = entry.intensity ?? 1;
  $('rigQuickIntensityValue').textContent = Number(entry.intensity ?? 1).toFixed(1);
  $('rigQuickColor').value = entry.color ?? '#ffffff';
  $('rigQuickCone').value = entry.cone ?? 30;
  $('rigQuickConeValue').textContent = `${Math.round(entry.cone ?? 30)}°`;
  $('rigQuickConeRow').hidden = entry.kind !== 'light' || entry.lightType !== 'spot';
  const aimActive = isRigAimModeActive();
  const precisionActive = isRigPrecisionModeActive();
  $('rigPrecisionButton').disabled = !isRigInteractionModeActive();
  $('rigAimButton').setAttribute('aria-pressed', String(aimActive));
  $('rigAimButton').textContent = t(aimActive ? 'rig.directionDone' : 'rig.setDirection');
  $('rigPrecisionButton').setAttribute('aria-pressed', String(precisionActive));
  $('rigPrecisionButton').textContent = t(precisionActive ? 'rig.preciseMoveDone' : 'rig.preciseMove');
  $('rigAimHint').hidden = !aimActive;
}

export function refreshRigPositionFields(id, previewPosition, previewRotation) {
  if (id !== selectedId) return;
  const entry = getRig().objects.find(object => object.id === id);
  if (!entry) return;
  const position = previewPosition ?? entry.position;
  for (const input of $('rigPosition').querySelectorAll('[data-vector="position"]')) {
    input.value = Number(position[Number(input.dataset.axis)].toFixed(5));
  }
  const rotation = previewRotation ?? entry.rotation;
  for (const input of $('rigFields').querySelectorAll('[data-vector="rotation"]')) {
    input.value = Number(rotation[Number(input.dataset.axis)].toFixed(5));
  }
}

export function refreshRigRotationFields(id, previewRotation) {
  refreshRigPositionFields(id, undefined, previewRotation);
}

function selectObject(id) {
  selectedId = id;
  $('rigList').value = id;
  selectRigMarker(id);
  renderFields();
}

function setSceneInteractionMode(active) {
  setRigInteractionMode(active);
  $('rigInteractionMode').checked = active;
  $('rigModeHint').hidden = !active;
  renderQuickControls(getRig().objects.find(object => object.id === selectedId));
}

export function leaveRigInteractionMode() {
  if (!isRigInteractionModeActive()) return false;
  setSceneInteractionMode(false);
  return true;
}

function changed() {
  renderScenePanel();
  scheduleAutosave();
}

export function setupScenePanel() {
  setupRigMarkers(selectObject, refreshRigPositionFields);
  $('rigInteractionMode').addEventListener('change', event => {
    setSceneInteractionMode(event.target.checked);
  });
  $('rigAimButton').addEventListener('click', () => {
    if (!isRigInteractionModeActive()) setSceneInteractionMode(true);
    setRigAimMode(!isRigAimModeActive());
    renderQuickControls(getRig().objects.find(object => object.id === selectedId));
  });
  $('rigPrecisionButton').addEventListener('click', () => {
    setRigPrecisionMode(!isRigPrecisionModeActive());
    renderQuickControls(getRig().objects.find(object => object.id === selectedId));
  });
  $('rigQuickControls').addEventListener('input', event => {
    const entry = getRig().objects.find(object => object.id === selectedId);
    if (!entry) return;
    const target = event.target;
    let setting;
    if (target.id === 'rigQuickFov' && entry.kind === 'camera') setting = 'fov';
    else if (target.id === 'rigQuickIntensity' && entry.kind === 'light') setting = 'intensity';
    else if (target.id === 'rigQuickCone' && entry.kind === 'light') setting = 'cone';
    else if (target.id === 'rigQuickColor' && entry.kind === 'light') setting = 'color';
    if (!setting) return;
    const value = target.type === 'range' ? target.valueAsNumber : target.value;
    updateRigObject(selectedId, { [setting]: value });
    if (setting === 'fov') {
      $('rigQuickFovValue').textContent = `${Math.round(value)}°`;
      $('rigFov').value = value;
    } else if (setting === 'intensity') {
      $('rigQuickIntensityValue').textContent = Number(value).toFixed(1);
      $('rigIntensity').value = value;
    } else if (setting === 'cone') {
      $('rigQuickConeValue').textContent = `${Math.round(value)}°`;
      $('rigCone').value = value;
    } else {
      $('rigColor').value = value;
    }
    scheduleAutosave();
  });
  for (const [button, kind] of [['rigAddCamera', 'camera'], ['rigAddLight', 'light']]) {
    $(button).addEventListener('click', () => {
      cancelRigDrag();
      selectedId = addRigObject(kind);
      changed();
      setSceneInteractionMode(true);
    });
  }
  $('rigList').addEventListener('change', event => {
    cancelRigDrag();
    selectObject(event.target.value);
  });
  $('rigActivate').addEventListener('click', () => { setActiveCamera(selectedId); changed(); });
  $('rigDelete').addEventListener('click', () => {
    cancelRigDrag();
    const id = selectedId;
    deleteRigObject(id);
    purgeRigPositionHistory(id);
    changed();
  });
  $('rigAmbient').addEventListener('input', event => {
    setAmbientLight(event.target.valueAsNumber);
    scheduleAutosave();
  });
  $('rigStage').addEventListener('change', event => {
    cancelRigDrag();
    setStageEnabled(event.target.checked);
    changed();
  });
  $('rigSpotlightPreset').addEventListener('click', () => {
    cancelRigDrag();
    selectedId = applySpotlightPreset();
    changed();
    setSceneInteractionMode(true);
  });
  $('rigFields').addEventListener('change', ({ target }) => {
    const { vector, axis, setting } = target.dataset;
    if (!vector && !setting) return;
    cancelRigDrag();
    if (!target.validity.valid) { renderFields(); return; }
    const entry = getRig().objects.find(object => object.id === selectedId);
    if (vector) {
      const values = [...entry[vector]];
      values[Number(axis)] = target.valueAsNumber;
      updateRigObject(selectedId, { [vector]: values });
    } else {
      updateRigObject(selectedId, { [setting]: target.type === 'number' ? target.valueAsNumber : target.value });
    }
    changed();
  });
  const dialog = $('rigPreview');
  $('rigPreviewButton').addEventListener('click', () => {
    cancelRigDrag();
    const preview = previewScene();
    if (!preview) return;
    $('rigPreviewCanvas').replaceChildren(preview);
    dialog.showModal();
  });
  $('rigPreviewClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => $('rigPreviewCanvas').replaceChildren());
  onLanguageChange(() => renderScenePanel());
  renderScenePanel();
}
