// viewGestures.js — навигация по холсту: два пальца (сдвиг, масштаб, поворот), колесо мыши,
// тап двумя пальцами — отмена, тап тремя — повтор.
//
// Камера всегда смотрит в controls.target (OrbitControls каждый кадр её туда направляет),
// поэтому сдвиг — это перенос камеры и цели на один вектор, масштаб — изменение расстояния до цели,
// а поворот холста — это поворот вектора «верх» камеры (camera.up) вокруг направления взгляда.
import * as THREE from './vendor/three/build/three.module.js';
import * as globals from './globals.js';
import { undo, redo } from './history.js';
import { cancelDrawing, drawingPointerType } from './brushTools.js';
import { gestureState, gestureDelta, clampScale, isTap, ROTATION_DEADZONE, TAP_SLOP_PX } from './gestureMath.js';
import { getDrawingPlaneSettings } from './grid.js';

// Широкий диапазон навигации: от макроскопического обзора до очень близкого
// рассмотрения деталей. Ограничения оставлены только для численной устойчивости WebGL.
const MIN_DIST = 0.0001;
const MAX_DIST = 10000;
const PALM_SIZE_PX = 60; // пятно касания больше этого — ладонь

const touches = new Map(); // pointerId → { x, y, sx, sy }
let gesture = null;        // { ids: [a, b], prev, accRot, rotating }
let tap = null;            // { start, max, moved } — последовательность касаний, пока хоть один палец на экране

const raycaster = new THREE.Raycaster();
const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

export function isBigContact(event) {
  return Math.max(event.width || 0, event.height || 0) > PALM_SIZE_PX;
}

// === Касания ===
/** @returns {boolean} true — событие забрал жест или это ладонь; рисовать по нему не нужно */
export function onTouchDown(event) {
  if (isBigContact(event)) return true;
  touches.set(event.pointerId, { x: event.clientX, y: event.clientY, sx: event.clientX, sy: event.clientY });

  if (touches.size === 1) tap = { start: performance.now(), max: 1, moved: false };
  else if (tap) tap.max = Math.max(tap.max, touches.size);

  if (touches.size < 2) return false;
  // Второй палец: то, что рисовал первый палец, — не штрих
  if (drawingPointerType() === 'touch') cancelDrawing();
  startGesture();
  return true;
}

/** @returns {boolean} true — движение пальца относится к жесту */
export function onTouchMove(event) {
  const t = touches.get(event.pointerId);
  if (!t) return false;
  t.x = event.clientX;
  t.y = event.clientY;
  if (tap && Math.hypot(t.x - t.sx, t.y - t.sy) > TAP_SLOP_PX) tap.moved = true;
  if (!gesture || !gesture.ids.includes(event.pointerId)) return false;
  updateGesture();
  return true;
}

export function onTouchUp(event) {
  if (!touches.has(event.pointerId)) return;
  touches.delete(event.pointerId);
  if (event.type === 'pointercancel' && tap) tap.moved = true; // система отняла касание — это не тап

  if (touches.size === 0 && tap) {
    const finished = tap;
    tap = null;
    if (isTap({ duration: performance.now() - finished.start, moved: finished.moved })) {
      if (finished.max === 2) undo();
      else if (finished.max === 3) redo();
    }
  }
  if (gesture) {
    if (touches.size >= 2) startGesture(); // остались два других пальца — продолжаем с ними
    else gesture = null;
  }
}

/** Окно потеряло фокус: касания «зависнуть» не должны. */
export function resetTouches() {
  touches.clear();
  gesture = null;
  tap = null;
}

function startGesture() {
  const ids = [...touches.keys()].slice(0, 2);
  const [a, b] = ids.map(id => touches.get(id));
  gesture = { ids, prev: gestureState(a, b), accRot: 0, rotating: false };
}

function updateGesture() {
  const [a, b] = gesture.ids.map(id => touches.get(id));
  const next = gestureState(a, b);
  // Пока пальцы не сдвинулись дальше «допуска тапа», вид не трогаем — иначе тап для отмены сдвигал бы холст.
  // Начальное состояние жеста при этом не обновляем, чтобы первые миллиметры движения не потерялись.
  if (tap && !tap.moved) return;
  const { prev } = gesture;
  gesture.prev = next;

  const { scale, rotation } = gestureDelta(prev, next);
  // Поворот включается не сразу, чтобы сдвиг и масштаб не «закручивали» холст случайно
  gesture.accRot += rotation;
  let rot = 0;
  if (gesture.rotating) {
    rot = rotation;
  } else if (Math.abs(gesture.accRot) > ROTATION_DEADZONE) {
    gesture.rotating = true;
    rot = gesture.accRot;
  }
  transformView({ fromX: prev.cx, fromY: prev.cy, toX: next.cx, toY: next.cy, scale, rotation: rot });
}

// === Колесо мыши и щипок на тачпаде (приходит как wheel с ctrlKey) ===
export function onWheel(event) {
  event.preventDefault();
  const lines = event.deltaMode === 1 ? 16 : 1;
  const speed = event.ctrlKey ? 0.01 : 0.0015;
  const scale = Math.exp(-event.deltaY * lines * speed);
  transformView({ fromX: event.clientX, fromY: event.clientY, toX: event.clientX, toY: event.clientY, scale });
}

// === Камера ===
function hitPlane(x, y, plane) {
  const rect = globals.renderer.domElement.getBoundingClientRect();
  raycaster.setFromCamera(
    new THREE.Vector2(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1),
    globals.camera
  );
  return raycaster.ray.intersectPlane(plane, new THREE.Vector3());
}

/**
 * Сдвиг, масштаб и поворот вида так, что точка холста под экранной точкой (fromX, fromY)
 * оказывается под (toX, toY). scale > 1 приближает, rotation > 0 вращает холст по часовой стрелке.
 */
export function transformView({ fromX, fromY, toX, toY, scale = 1, rotation = 0 }) {
  const { camera, controls } = globals;
  if (!camera || !controls) return;
  camera.updateMatrixWorld();

  const forward = controls.target.clone().sub(camera.position).normalize();
  // В 2D работаем строго в плоскости рисования (z = 0), в 3D — в плоскости, перпендикулярной взгляду
  const plane = globals.currentMode === '2D'
    ? planeZ
    : new THREE.Plane().setFromNormalAndCoplanarPoint(forward, controls.target);

  const before = hitPlane(fromX, fromY, plane);
  if (!before) return;

  if (rotation) camera.up.applyAxisAngle(forward, -rotation);

  const offset = camera.position.clone().sub(controls.target);
  offset.divideScalar(clampScale(offset.length(), scale, MIN_DIST, MAX_DIST));
  camera.position.copy(controls.target).add(offset);
  camera.lookAt(controls.target);
  camera.updateMatrixWorld();

  const after = hitPlane(toX, toY, plane);
  if (!after) return;
  const shift = before.sub(after);
  camera.position.add(shift);
  controls.target.add(shift);
  camera.lookAt(controls.target);
  camera.updateMatrixWorld();
}

/** Сбрасывает цель и «верх» камеры (при смене режима 2D/3D положение камеры задаёт анимация). */
export function resetViewAxes() {
  globals.controls.target.set(0, 0, 0);
  globals.camera.up.set(0, 1, 0);
}

/** Возвращает исходный вид текущего режима: по центру, без поворота, на исходном расстоянии. */
export function resetView() {
  resetViewAxes();
  const home = globals.cameraPositions[globals.currentMode];
  globals.camera.position.set(home.x, home.y, home.z);
  globals.camera.lookAt(0, 0, 0);
  globals.camera.updateMatrixWorld();
}

export function faceDrawingPlane() {
  const { camera, controls } = globals;
  const { axis, offset } = getDrawingPlaneSettings();
  if (axis === 'view' || axis === 'viewDepth') return;
  const distance = camera.position.distanceTo(controls.target);
  controls.target[axis] = offset;
  camera.position.copy(controls.target);
  camera.position[axis] += distance;
  // При взгляде сверху задаём азимут, сохраняя мировой верх для Orbit.
  if (axis === 'y') camera.position.z += distance * 1e-6;
  camera.up.set(0, 1, 0);
  controls.update();
  camera.updateMatrixWorld();
}
