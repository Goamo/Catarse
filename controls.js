// controls.js — события мыши/касаний/пера, горячие клавиши, режим 2D/3D
import { MOUSE } from './vendor/three/build/three.module.js';
import {
  controls,
  currentMode,
  drawingPlane,
  setCurrentMode,
  camera,
  renderer,
  cameraPositions
} from './globals.js';
import {
  startDrawing, draw, stopDrawing, cancelDrawing, isDrawingNow, drawingPointerType,
  hasPenContact, isPenEraserEvent, isErasing
} from './brushTools.js';
import { fingerDraws } from './globals.js';
import { onTouchDown, onTouchMove, onTouchUp, onWheel, resetTouches, resetView, resetViewAxes, isBigContact, faceDrawingPlane } from './viewGestures.js';
import { TAP_SLOP_PX } from './gestureMath.js';
import {
  onPointerDown as transformPointerDown, selectAtPointer, isTransformDragging, isTransformModeActive,
  moveTransformDrag, endTransformDrag, cancelTransformDrag, exitAllModes, refreshSelection, setupTransformTools,
  getTransformMode, tryStartHandleDrag, updateMoveGridSnap, bodyDragTarget, startBodyDrag, updateTransformHover
} from './transformTools.js';
import { setupGrid, handleDrawingDepthPick, syncGridVisibility } from './grid.js';
import { undo, redo } from './history.js';
import { t, onLanguageChange } from './i18n.js';
import { updateBrushCursor } from './ui.js';
import { syncStage } from './sceneRig.js';
import { leaveRigInteractionMode } from './scenePanel.js';
import { setupPenButtonDebug } from './penButtonDebug.js';
import { isSmartAnchorEnabled, updateSmartAnchorPointer, activateSmartAnchor, deactivateSmartAnchor } from './smartAnchor.js';
import { selectDrawingTool } from './toolbar.js';
import { pointerTermination, isMatchingPointer } from './pointerLifecycle.js';
import {
  cancelRigDrag, tryStartRigGizmoDrag, isRigGizmoDragging, isRigMarkerDragging, moveRigGizmoDrag,
  endRigGizmoDrag, updateRigGizmoSnap, isRigInteractionModeActive
} from './rigMarkers.js';

let isShiftPressed = false;
let isCtrlPressed = false;
let orbitMode = false;
let shiftOrbitPointer = null;
let pendingSelection = null;

// === Защита от ладони ===
// Пока перо рядом с экраном (парит или рисует), касания пальцем игнорируются.
// Слишком большое пятно касания — тоже ладонь (браузеры, которые не сообщают размер, дают 0 или 1).
// Касание двумя и более пальцами — жест вида (viewGestures.js), его перо не отменяет.
const PEN_GUARD_MS = 800;
let penLastSeen = -Infinity;

// Отслеживаем присутствие пера для защиты от случайных касаний ладонью.
function trackPen(event) {
  if (event.pointerType === 'pen') penLastSeen = performance.now();
}

function isPalm(event) {
  if (event.pointerType !== 'touch') return false;
  return performance.now() - penLastSeen < PEN_GUARD_MS || isBigContact(event);
}

export function setupEventListeners() {
  const canvas = renderer.domElement;
  canvas.style.touchAction = 'none'; // касания рисуют, а не прокручивают страницу

  canvas.addEventListener("pointerdown", prepareOrbit, { capture: true });
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("lostpointercapture", onLostPointerCapture);
  canvas.addEventListener("wheel", (event) => {
    if (!controls.enabled && !isTransformDragging()) onWheel(event);
  }, { passive: false });
  canvas.addEventListener("pointerover", trackPen);
  canvas.addEventListener("pointerleave", trackPen);
  canvas.addEventListener("pointerleave", () => {
    if (!controls.enabled) updateBrushCursor(null);
  });
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("blur", () => {
    // Focus loss interrupts an in-progress gesture; do not commit a partial stroke.
    cancelDrawing();
    cancelRigDrag();
    cancelTransformDrag();
    resetTouches();
    pendingSelection = null;
    deactivateSmartAnchor();
    isShiftPressed = false;
    isCtrlPressed = false;
    shiftOrbitPointer = null;
    syncOrbitMode();
  });
  document.getElementById("resetViewButton")?.addEventListener("click", resetView);
  document.getElementById('faceDrawingPlaneButton').addEventListener('click', () => {
    stopDrawing();
    resumeDrawing();
    anime.remove(camera.position);
    faceDrawingPlane();
  });
  document.getElementById("orbitModeButton").addEventListener("click", () => setOrbitMode(!orbitMode));
  // Safari на iPad иначе масштабирует всю страницу жестом двух пальцев
  document.addEventListener("gesturestart", (event) => event.preventDefault());

  canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  // Shift в режиме 3D включает вращение камеры (OrbitControls)
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("keyup", onKeyUp);
  onLanguageChange(updateMouseIndicator);

  setupTransformTools(() => {
    leaveRigInteractionMode();
    stopDrawing();
    pendingSelection = null;
    setOrbitMode(false);
  });
  setupGrid(() => {
    stopDrawing();
    cancelTransformDrag();
    refreshSelection();
  });
  setupHotkeys();
  setupPenButtonDebug();
  syncOrbitMode();
}

function prepareOrbit(event) {
  // Манипулятор камеры/света должен перехватить жест раньше OrbitControls.
  if (tryStartRigGizmoDrag(event)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    capturePointer(event);
    return;
  }
  const activeField = document.activeElement;
  if (activeField?.matches('#transformProperties input, #drawingPlaneOffset')) activeField.blur();
  if (currentMode !== '3D' || event.pointerType === 'touch' || event.button !== 0) return;
  if (isTransformDragging() || isDrawingNow()) return;
  if (event.shiftKey && !orbitMode && shiftOrbitPointer === null) {
    if (!isRigInteractionModeActive() && tryStartHandleDrag(event)) {
      captureTransformPointer(event);
      return;
    }
    shiftOrbitPointer = event.pointerId;
    pendingSelection = null;
    resetTouches();
    syncOrbitMode();
  }
  // OrbitControls меняет действие левой кнопки при Shift. Меняем назначение
  // перед его обработчиком, чтобы Shift + ЛКМ именно вращало камеру.
  controls.mouseButtons.LEFT = event.shiftKey ? MOUSE.PAN : MOUSE.ROTATE;
}

function capturePointer(event) {
  try { renderer.domElement.setPointerCapture(event.pointerId); }
  catch { /* Указатель уже завершил касание. */ }
}

function captureTransformPointer(event) {
  pendingSelection = null;
  resetTouches();
  capturePointer(event);
  updateMouseIndicator();
}

function onPointerDown(event) {
  trackPen(event);
  if (handleDrawingDepthPick(event)) {
    event.preventDefault();
    return;
  }
  if (isRigGizmoDragging() || controls.enabled || isTransformDragging()) return;
  if (event.pointerType === 'touch' && onTouchDown(event)) {
    if (!isBigContact(event)) pendingSelection = null; // второй палец начинает жест вида
    return;
  }
  if (isPalm(event)) return;
  // В режиме камеры и света холст не рисует и не выбирает примитивы.
  // Значки и манипулятор камеры/света обрабатываются отдельным overlay.
  if (isRigInteractionModeActive()) {
    pendingSelection = null;
    return;
  }
  if (event.pointerType === 'pen') {
    if (!hasPenContact(event)) {
      updateBrushCursor(event);
      return;
    }
    // Касание пера отменяет незавершённый штрих ладони.
    if (drawingPointerType() === 'touch') cancelDrawing();
    if (isPenEraserEvent(event)) {
      handlePenEraser(event);
      return;
    }
  }
  // Обновляем кандидата непосредственно в точке нажатия: pointermove мог
  // ещё не прийти после Ctrl или указатель мог остановиться над штрихом.
  if (isSmartAnchorEnabled()) updateSmartAnchorPointer(event);
  const smartAnchorHeld = isSmartAnchorEnabled();
  // Пока Ctrl удерживается, указатель не должен переключаться в выбор/перетаскивание объектов.
  if (!smartAnchorHeld && !isDrawingNow() && (isTransformModeActive() || !isErasing(event)) && transformPointerDown(event)) {
    if (isTransformDragging()) {
      captureTransformPointer(event);
    } else {
      const target = bodyDragTarget(event);
      if (target || event.pointerType === 'touch') {
        pendingSelection = { id: event.pointerId, x: event.clientX, y: event.clientY, target, event };
      }
    }
    return;
  }
  if (event.pointerType === 'touch' && !fingerDraws) return;
  if (startDrawing(event)) capturePointer(event);
}

function handlePenEraser(event) {
  pendingSelection = null;
  if (isTransformModeActive()) exitAllModes();
  if (isDrawingNow()) draw(event);
  else if (startDrawing(event)) capturePointer(event);
  updateBrushCursor(event);
}

function onPointerMove(event) {
  trackPen(event);

  if (isSmartAnchorEnabled() && !isDrawingNow()) {
    updateSmartAnchorPointer(event);
  }

  if (isRigMarkerDragging()) return;
  if (isRigGizmoDragging()) {
    moveRigGizmoDrag(event);
    return;
  }
  if (controls.enabled) return;
  if (isTransformDragging()) {
    moveTransformDrag(event);
    return;
  }
  if (isTransformModeActive() && event.pointerType !== 'touch') updateTransformHover(event);
  // Если кнопку пера нажали в воздухе, касание может прийти первым движением.
  if (!isDrawingNow() && isPenEraserEvent(event) && hasPenContact(event)) {
    handlePenEraser(event);
    return;
  }
  if (pendingSelection?.id === event.pointerId &&
      Math.hypot(event.clientX - pendingSelection.x, event.clientY - pendingSelection.y) > TAP_SLOP_PX) {
    const { target, event: start } = pendingSelection;
    pendingSelection = null;
    if (target && startBodyDrag(target, start)) {
      captureTransformPointer(event);
      moveTransformDrag(event);
      return;
    }
  }
  if (event.pointerType === 'touch' && onTouchMove(event)) return; // движение пальцев в жесте
  if (isTransformModeActive()) {
    updateBrushCursor(null);
    renderer.domElement.style.cursor = 'default';
    return;
  }
  updateBrushCursor(event);
  draw(event);
}

function onPointerUp(event) {
  trackPen(event);
  if (isRigMarkerDragging()) return;
  if (isRigGizmoDragging()) {
    endRigGizmoDrag(event);
    updateMouseIndicator();
    return;
  }
  if (event.pointerId === shiftOrbitPointer) {
    shiftOrbitPointer = null;
    syncOrbitMode();
    return;
  }
  if (controls.enabled) return;
  if (isTransformDragging()) {
    endTransformDrag(event);
    updateMouseIndicator();
    return;
  }
  if (event.pointerType === 'touch') onTouchUp(event);
  if (event.type === 'pointerup' && hasPenContact(event) && drawingPointerType() === 'pen') {
    draw(event);
    updateBrushCursor(event);
    return;
  }
  if (pendingSelection?.id === event.pointerId) {
    const { x, y, target } = pendingSelection;
    pendingSelection = null;
    if ((target || event.pointerType === 'touch') && event.type === 'pointerup' &&
        Math.hypot(event.clientX - x, event.clientY - y) <= TAP_SLOP_PX) selectAtPointer(event);
  }
  // An interrupted gesture is not a completed drawing operation.
  const termination = pointerTermination(event.type);
  if (termination === 'cancel') cancelDrawing(event);
  else if (termination === 'commit') stopDrawing(event);
  if (event.pointerType === 'pen') {
    const canvas = renderer.domElement;
    if (event.type === 'pointercancel' || event.target !== canvas) updateBrushCursor(null);
    else if (!isTransformModeActive()) updateBrushCursor(event);
  }
}

function onLostPointerCapture(event) {
  // Keep transform rollback and release any state owned by this pointer.
  endTransformDrag(event);
  cancelDrawing(event);
  if (event.pointerType === 'touch') {
    onTouchUp({ pointerId: event.pointerId, type: 'pointercancel' });
  }
  if (isMatchingPointer(pendingSelection?.id, event.pointerId)) pendingSelection = null;
  if (isMatchingPointer(shiftOrbitPointer, event.pointerId)) {
    shiftOrbitPointer = null;
    syncOrbitMode();
  }
}

function isTyping(event) {
  const tag = event.target?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable;
}

// E — ластик, B — предыдущая кисть. Физические клавиши работают при любой раскладке.
export function setupHotkeys() {
  document.addEventListener("keydown", (event) => {
    if (isTyping(event)) return;
    if (event.code === 'Home') { resetView(); return; }
    if (!event.ctrlKey && !event.metaKey && !event.altKey && !event.repeat) {
      const key = event.code && event.code !== 'Unidentified' ? event.code : `Key${event.key.toUpperCase()}`;
      if (key === 'KeyE' || key === 'KeyB') {
        event.preventDefault();
        selectDrawingTool(key === 'KeyE' ? 'eraser' : undefined);
        return;
      }
    }
    if (!(event.ctrlKey || event.metaKey)) return;
    if (event.code === "KeyZ" && !event.shiftKey) {
      event.preventDefault();
      cancelRigDrag();
      cancelTransformDrag();
      undo();
    } else if ((event.code === "KeyZ" && event.shiftKey) || event.code === "KeyY") {
      event.preventDefault();
      cancelRigDrag();
      cancelTransformDrag();
      redo();
    }
  });
}

function onKeyDown(event) {
  if (event.key === 'Escape' && !isTyping(event)) {
    if (!leaveRigInteractionMode()) setOrbitMode(false);
  }

  // Smart Anchor работает только пока Ctrl удерживается в режиме 3D.
  // Ctrl+Z / Ctrl+Y остаются командами отмены/повтора, а не включают привязку.
  if ((event.code === 'ControlLeft' || event.code === 'ControlRight' || event.key === 'Control') &&
      !isTyping(event) && !event.altKey && !event.metaKey) {
    isCtrlPressed = true;
    if (currentMode === '3D') activateSmartAnchor();
  }

  if (event.key === "Shift") {
    isShiftPressed = event.shiftKey;
    updateMoveGridSnap(isShiftPressed);
    updateRigGizmoSnap(isShiftPressed);
    updateMouseIndicator();
  }
}

function onKeyUp(event) {
  if (event.code === 'ControlLeft' || event.code === 'ControlRight' || event.key === 'Control') {
    isCtrlPressed = !!event.ctrlKey;
    if (!isCtrlPressed) deactivateSmartAnchor();
  }

  if (event.key === "Shift") {
    isShiftPressed = event.shiftKey;
    updateMoveGridSnap(isShiftPressed);
    updateRigGizmoSnap(isShiftPressed);
    updateMouseIndicator();
  }
}

// Явный выбор кисти или ластика возвращает управление холстом.
export function resumeDrawing() {
  const rigModeChanged = leaveRigInteractionMode();
  if (!rigModeChanged && !isTransformModeActive() && !controls.enabled) return false;
  exitAllModes();
  shiftOrbitPointer = null;
  pendingSelection = null;
  if (orbitMode) setOrbitMode(false);
  else syncOrbitMode();
  return true;
}

function setOrbitMode(active) {
  if (active === orbitMode || (active && currentMode !== '3D')) return;
  if (active) {
    leaveRigInteractionMode();
    stopDrawing();
    exitAllModes();
  }
  orbitMode = active;
  pendingSelection = null;
  resetTouches();
  syncOrbitMode();
}

function syncOrbitMode() {
  const in3D = currentMode === '3D';
  controls.enabled = in3D && (orbitMode || shiftOrbitPointer !== null);
  const button = document.getElementById("orbitModeButton");
  button.hidden = !in3D;
  button.classList.toggle('active', orbitMode);
  button.setAttribute('aria-pressed', String(orbitMode));
  updateBrushCursor(null);
  if (controls.enabled) renderer.domElement.style.cursor = 'grab';
  updateMouseIndicator();
}

function updateMouseIndicator() {
  const indicator = document.getElementById("mouseIndicator");
  if (!indicator) return;
  if (isShiftPressed && isTransformDragging() && getTransformMode() === 'move') {
    indicator.textContent = t('mode.gridSnap');
    indicator.dataset.mode = 'snap';
  } else if (currentMode === "3D" && (controls.enabled || (isShiftPressed && !isTransformDragging()))) {
    indicator.textContent = t('mode.orbit');
    indicator.dataset.mode = 'orbit';
  } else {
    indicator.textContent = t('mode.draw');
    indicator.dataset.mode = 'draw';
  }
}

export function toggleDrawingMode() {
  leaveRigInteractionMode();
  cancelRigDrag();
  const button = document.getElementById("toggleModeButton");
  const to3D = currentMode === "2D";
  const target = cameraPositions[to3D ? "3D" : "2D"];

  stopDrawing();
  cancelTransformDrag();
  orbitMode = false;
  shiftOrbitPointer = null;
  pendingSelection = null;
  resetTouches();
  setCurrentMode(to3D ? "3D" : "2D");
  // В 3D Smart Anchor включается только при удержании Ctrl.
  // Если Ctrl уже зажат во время переключения режима — сразу активируем.
  if (to3D && isCtrlPressed) activateSmartAnchor();
  else deactivateSmartAnchor();
  syncGridVisibility();
  syncStage();
  refreshSelection();
  button.textContent = to3D ? "3D" : "2D";
  button.setAttribute('aria-pressed', String(to3D));
  syncOrbitMode();
  resetViewAxes(); // сдвиг и поворот холста относятся к прошлому режиму

  if (!to3D) {
    drawingPlane.rotation.set(0, 0, 0);
    drawingPlane.position.set(0, 0, 0);
  }

  anime({
    targets: camera.position,
    x: target.x,
    y: target.y,
    z: target.z,
    duration: 1000,
    easing: 'easeOutQuad',
    complete: () => { if (!to3D) camera.lookAt(0, 0, 0); }
  });

  document.getElementById("mouseIndicator").style.display = to3D ? "block" : "none";
}
