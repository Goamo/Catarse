// index.js — единственная точка входа приложения
import {
  initCanvasScene,
  initCamera,
  initRenderer,
  initControls,
  createDrawingPlane,
  handleResize,
  animate
} from './coreCanvas.js';
import * as globals from './globals.js';
import { setHistoryHost } from './history.js';
import { replacePrimitiveGeometryOperations, evaluateAndApplyPrimitiveMeshGeometry } from './geometryBindings.js';
import { toggleDrawingMode, setupEventListeners } from './controls.js';
import { addLayer } from './layers.js';
import { updateLayerList } from './layers.js';
import { updateObjectList, setupObjectPanel } from './objectPanel.js';
import { refreshSelection, refreshGeometrySelection } from './transformTools.js';
import { setupToolbar } from './toolbar.js';
import { setupUI, syncHistoryButtons } from './ui.js';
import { restoreAutosave, startAutosave, scheduleAutosave } from './project.js';
import { onLanguageChange } from './i18n.js';
import { setupTimeline, updatePoseMarkers } from './timeline.js';
import { setupScenePanel, refreshRigPositionFields, refreshRigRotationFields } from './scenePanel.js';
import { setRigObjectPosition, setRigObjectRotation } from './sceneRig.js';
import { setupDrawingPlaneTooltips } from './tooltip.js';
import { setupAssistantPanel } from './assistantPanel.js';

// «Хозяин» истории: как вернуть объект в сцену, убрать его и применить сохранённое положение
setHistoryHost({
  attach(object, layerId) {
    const layer = globals.findLayer(layerId);
    if (layer) globals.addToLayer(layer, object);
  },
  detach(object) {
    object.removeFromParent();
  },
  applyTransform(object, snapshot) {
    object.position.copy(snapshot.position);
    object.quaternion.copy(snapshot.quaternion);
    object.scale.copy(snapshot.scale);
  },
  applyRigPosition(id, position) {
    setRigObjectPosition(id, position);
    refreshRigPositionFields(id);
  },
  applyRigRotation(id, rotation) {
    setRigObjectRotation(id, rotation);
    refreshRigRotationFields(id);
  },
  applyGeometryStack(object, operations) {
    replacePrimitiveGeometryOperations(object, operations);
    evaluateAndApplyPrimitiveMeshGeometry(object);
    refreshGeometrySelection(object);
  },
  onChange() {
    syncHistoryButtons();
    updateObjectList();
    refreshSelection();
    updatePoseMarkers();
    scheduleAutosave();
  },
});

window.addEventListener('load', async function() {
  // 1) Сцена, камера, рендерер, управление камерой
  initCanvasScene();
  initCamera();
  initRenderer();
  initControls();
  createDrawingPlane();
  handleResize();
  window.addEventListener('resize', handleResize);
  window.addEventListener('orientationchange', () => setTimeout(handleResize, 250)); // iPad присылает размер экрана с задержкой
  animate();

  // 2) Восстановить проект до подключения обработчиков рисования и таймлайна.
  if (!(await restoreAutosave())) addLayer();

  // 3) Интерфейс
  setupToolbar();
  setupUI();
  setupDrawingPlaneTooltips();
  setupEventListeners();
  setupTimeline();
  setupScenePanel();
  setupObjectPanel();
  setupAssistantPanel();
  document.getElementById('toggleModeButton').addEventListener('click', toggleDrawingMode);
  onLanguageChange(() => { updateLayerList(); updateObjectList(); });

  updateLayerList();
  updateObjectList();
  startAutosave();

  // Офлайн-режим и установка как приложения (нужен https или localhost)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js?v=1.5.0-alpha.35.15', { updateViaCache: 'none' })
      .then(registration => registration.update().catch(() => {}))
      .catch(() => { /* без офлайн-режима программа работает как обычно */ });
  }

  console.log("Initialization complete");
});
