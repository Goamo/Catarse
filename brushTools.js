// brushTools.js — рисование кистями и ластик
import * as THREE from './vendor/three/build/three.module.js';
import * as globals from './globals.js';
import { pushAction, disposeObjects } from './history.js';
import { isTransformModeActive } from './transformTools.js';
import { createStrokeObject, updateStrokeObject, newStrokeId, strokeStep } from './strokes.js';
import { densify, densifyPressure, dist, distToSegment2D, splitByMask } from './strokeMath.js';
import { updateObjectList } from './objectPanel.js';
import { getPenSettings } from './penSettings.js';
import { getDrawingPlaneSettings, snapToGrid } from './grid.js';
import { screenDeltaToDepth } from './drawingPlaneMath.js';
import { isSmartAnchorEnabled, getSmartAnchorPoint } from './smartAnchor.js';
import { rebaseViewStrokePlaneToAnchor } from './strokeAnchorPlane.js';

const ERASE_INTERVAL = 8; // мс между обработкой точек ластика
let lastEraseTime = 0;

const STAMP_NORMAL = new THREE.Vector3(0, 0, 1);
const MAX_3D_SAMPLES_PER_MOVE = 512;

// Только перо отдаёт настоящее давление: у мыши оно всегда 0,5, у пальца непредсказуемо
function isPen(event) {
  return event.pointerType === 'pen';
}

// У пера касание может прийти с основной кнопкой, обратным концом или только с давлением.
export function hasPenContact(event) {
  return isPen(event) && (event.pressure > 0 || (event.buttons & (1 | 32)) !== 0 ||
    (event.type === 'pointerdown' && event.button === 0));
}

export function isPenEraserEvent(event) {
  if (!isPen(event)) return false;
  // На XP-Pen Deco 01 V3 нижняя кнопка в диагностике Catarse
  // определилась как PointerEvent.button=2 / buttons=2.
  // Теперь этот сигнал используется только для ластика.
  return (event.buttons & 2) !== 0 ||
    (event.type === 'pointerdown' && event.button === 2);
}

export function isErasing(event) {
  return globals.brushType === 'eraser' || isPenEraserEvent(event);
}

function readPressure(event) {
  return Math.min(1, Math.max(event.pressure || 0, 0.05));
}

// Текущая операция, пока зажата кнопка: рисование штриха или стирание
let current = null;

/** @returns {boolean} true, если операция началась (тогда вызывающий захватывает указатель) */
export function startDrawing(event) {
  if (current) return false; // уже рисуем другим указателем (например, второй палец)
  const contact = isPen(event) ? hasPenContact(event) : event.button === 0;
  return contact && beginDrawing(event);
}

function beginDrawing(event) {
  const layer = globals.currentLayer();
  if (!layer?.group.visible || layer.locked || isTransformModeActive()) return false;
  if (isErasing(event)) {
    current = { type: 'erase', pointerId: event.pointerId, pointerType: event.pointerType, layer, originals: new Set(), created: new Set(), last: null };
    eraseAt(event);
    return true;
  }

  const settings = globals.currentMode === '3D' ? getDrawingPlaneSettings() : null;
  // В 3D удержание Ctrl включает Smart Anchor, поэтому не смешиваем его
  // с привязкой к сетке. В 2D и при выключенном якоре сетка работает штатно.
  const snap = settings && (settings.snap || (event.ctrlKey && !isSmartAnchorEnabled()));
  let workPlane = settings ? createStrokePlane(settings) : null;

  // При активном Smart Anchor новый штрих начинается точно в выбранной
  // мировой точке существующего штриха. Если кандидата нет, рисуем обычно.
  const hit = getIntersectionPoint(event, workPlane);
  const anchorPoint = settings && isSmartAnchorEnabled() ? getSmartAnchorPoint() : null;
  if (!hit && !anchorPoint) return false;
  // В свободном экранном режиме переносим рабочую плоскость к найденной точке.
  // Иначе первый узел штриха находится на глубине старой линии, а следующие
  // узлы — на исходной плоскости камеры, из-за чего визуально остаётся разрыв.
  if (anchorPoint && workPlane?.axis === 'view') {
    rebaseViewStrokePlaneToAnchor(workPlane, anchorPoint);
  }
  // В обычном рисовании координаты определяет только указатель и выбранная плоскость.
  // Сетка привязывает к узлам лишь по явной кнопке или при удержании Ctrl.
  if (workPlane?.axis === 'viewDepth') {
    // В режиме глубины первый щелчок задаёт опорную точку на плоскости экрана.
    // Дальше вертикальное движение указателя превращается в движение вдоль взгляда камеры.
    workPlane.origin = (anchorPoint ?? hit).clone();
    workPlane.pointerOrigin = { x: event.clientX, y: event.clientY };
    workPlane.unitsPerPixel = unitsPerPixel(anchorPoint ?? hit);
  }
  const point = anchorPoint ? anchorPoint.clone() : (snap ? snapStrokePoint(hit, workPlane) : hit);

  const brush = globals.brushType;
  const stroke = {
    id: newStrokeId(),
    layerId: layer.id,
    brush,
    style: { ...globals.brushSettings[brush] },
    points: [point.toArray()],
    upp: unitsPerPixel(point),
    facing: workPlane
      ? new THREE.Quaternion().setFromUnitVectors(STAMP_NORMAL, workPlane.normal ?? workPlane.plane.normal).toArray()
      : globals.camera.quaternion.toArray(),
    mode: globals.currentMode,
  };
  const pen = isPen(event);
  if (pen) stroke.pressures = [readPressure(event)];
  const group = createStrokeObject(stroke);
  globals.addToLayer(layer, group);
  current = {
    type: 'draw', pointerId: event.pointerId, pointerType: event.pointerType, layer, stroke, group, workPlane,
    pressure: pen ? stroke.pressures[0] : 1, // сглаженное давление последней точки
    raw: null, rawPressure: 1,               // последнее «сырое» положение пера (для хвоста штриха)
  };
  return true;
}

export function draw(event) {
  if (!current || event.pointerId !== current.pointerId) return; // чужие указатели (парящее перо, второй палец) не рисуют

  if (isPen(event) && !hasPenContact(event)) {
    stopDrawing(event);
    return;
  }
  if (isErasing(event) !== (current.type === 'erase')) {
    stopDrawing(event);
    // При смене инструмента на ходу button у мыши и пальца обычно равен -1.
    beginDrawing(event);
    return;
  }

  if (current.type === 'erase') {
    const now = performance.now();
    if (now - lastEraseTime < ERASE_INTERVAL) return;
    lastEraseTime = now;
    eraseAt(event);
    return;
  }

  // Браузер может объединять несколько движений пера в одно событие — берём их все,
  // иначе быстрая линия получается ломаной
  const batch = event.getCoalescedEvents?.() ?? [];
  let added = false;
  for (const e of batch.length ? batch : [event]) {
    added = addStrokePoint(e) || added;
  }
  if (added) updateStrokeObject(current.group);
}

/** Добавляет к текущему штриху точку по событию указателя. @returns {boolean} true, если точка добавилась */
function addStrokePoint(event) {
  const { stroke } = current;
  const last = stroke.points[stroke.points.length - 1];
  const hit = getIntersectionPoint(event, current.workPlane);
  if (!hit) return false;

  current.raw = hit.toArray();
  const pen = !!stroke.pressures;
  let target = current.raw;
  let pressure = 1;
  if (pen) {
    current.rawPressure = readPressure(event);
    // Не отстаём от пера по координатам: запаздывание приходится компенсировать
    // при отпускании, из-за чего на конце появлялся крючок. Сглаживание давления отдельно.
    target = current.raw;
    const smoothing = getPenSettings().pressureSmoothing;
    pressure = current.pressure + (current.rawPressure - current.pressure) * smoothing;
  }

  const distance = dist(last, target);
  const step = sampleStep(stroke, distance);
  if (distance < step * 0.3) return false; // слишком мелкое движение

  if (pen) {
    const part = densifyPressure(last, target, step, current.pressure, pressure);
    stroke.points.push(...part.points);
    stroke.pressures.push(...part.pressures);
    current.pressure = pressure;
  } else {
    stroke.points.push(...densify(last, target, step));
  }
  return true;
}

// Штрих или стирание целиком попадает в историю одним действием
export function stopDrawing(event) {
  if (!current) return;
  if (event && event.pointerId !== current.pointerId) return; // отпустили другой указатель
  const op = current;
  current = null;

  if (op.type === 'draw') {
    finishStrokeTail(op, event);
    pushAction({ type: 'change', layerId: op.layer.id, added: [op.group], removed: [] });
  } else {
    pushAction({ type: 'change', layerId: op.layer.id, added: [...op.created], removed: [...op.originals] });
  }
  updateObjectList();
}

// Фиксируем фактическую конечную позицию пера. Координатное сглаживание отключено:
// оно создавало отставание, а последующая коррекция хвоста визуально давала «кочергу».
function finishStrokeTail(op, event) {
  const { stroke, workPlane } = op;
  const snapEnd = workPlane && event?.type === 'pointerup' && (workPlane.snap || event.ctrlKey);
  const hit = event?.type === 'pointerup' ? getIntersectionPoint(event, workPlane) : null;
  let target = stroke.pressures ? op.raw : null;
  if (hit) target = (snapEnd ? snapStrokePoint(hit, workPlane) : hit).toArray();
  if (!target) return;

  const last = stroke.points[stroke.points.length - 1];
  const distance = dist(last, target);
  if (distance === 0) return;
  const step = sampleStep(stroke, distance);
  if (stroke.pressures) {
    // На отпускании давление часто становится нулевым — сохраняем последнее
    // рабочее давление, чтобы конец линии не получил случайный скачок толщины.
    const pressure = op.pressure ?? stroke.pressures.at(-1) ?? 0.5;
    const part = densifyPressure(last, target, step, pressure, pressure);
    stroke.points.push(...part.points);
    stroke.pressures.push(...part.pressures);
  } else {
    stroke.points.push(...densify(last, target, step));
  }
  updateStrokeObject(op.group);
}

function sampleStep(stroke, distance) {
  const step = strokeStep(stroke);
  return stroke.mode === '3D' ? Math.max(step, distance / MAX_3D_SAMPLES_PER_MOVE) : step;
}

export function isDrawingNow() {
  return current !== null;
}

/** Чем сейчас рисуют: 'pen', 'touch', 'mouse' или null, если ничего не рисуется. */
export function drawingPointerType() {
  return current?.pointerType ?? null;
}

/** Бросает незаконченный штрих без записи в историю (например, это оказалась ладонь). Ластик просто завершается. */
export function cancelDrawing(event) {
  if (!current) return;
  // A cancellation from another active pointer must not discard this operation.
  if (event && event.pointerId !== current.pointerId) return;
  if (current.type === 'erase') {
    stopDrawing();
    return;
  }
  const { group } = current;
  current = null;
  group.removeFromParent();
  disposeObjects([group]);
  updateObjectList();
}

// === Ластик ===
// Стирает только те части штрихов текущего слоя, до которых дотронулся курсор:
// штрих делится на оставшиеся куски. Расстояния считаются в пикселях экрана, поэтому
// всё работает одинаково в 2D и 3D. Примитивы ластик не трогает.
function eraseAt(event) {
  const rect = globals.renderer.domElement.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;
  const from = current.last ?? { x: px, y: py };
  current.last = { x: px, y: py };
  const radius = eraserRadiusPx();

  globals.camera.updateMatrixWorld();
  const v = new THREE.Vector3();
  let changed = false;

  for (const group of [...current.layer.group.children]) {
    const { stroke } = group.userData;
    if (!group.userData.isStroke) continue;

    const erased = stroke.points.map(p => {
      v.set(p[0], p[1], p[2]).project(globals.camera);
      if (v.z > 1) return false; // за камерой
      const sx = (v.x + 1) / 2 * rect.width;
      const sy = (1 - v.y) / 2 * rect.height;
      return distToSegment2D(sx, sy, from.x, from.y, px, py) <= radius;
    });
    if (!erased.some(Boolean)) continue;

    // Делим список номеров точек, чтобы вместе с точками резалось и давление пера
    const indexRuns = splitByMask(stroke.points.map((_, i) => i), erased, stroke.brush === 'round' ? 2 : 1);
    group.removeFromParent();
    if (current.created.has(group)) {
      current.created.delete(group);
      disposeObjects([group]);
    } else {
      current.originals.add(group);
    }

    indexRuns.forEach((indices, k) => {
      const piece = createStrokeObject({
        ...stroke, id: newStrokeId(),
        points: indices.map(i => stroke.points[i]),
        ...(stroke.pressures ? { pressures: indices.map(i => stroke.pressures[i]) } : {}),
      });
      piece.userData.order = group.userData.order + (k + 1) * 1e-3;
      globals.addToLayer(current.layer, piece);
      current.created.add(piece);
    });
    changed = true;
  }
  if (changed) updateObjectList();
}

export function eraserRadiusPx() {
  return globals.brushSizePx(globals.brushSettings.eraser.thickness);
}

// === Координаты ===
function createStrokePlane({ axis, offset, snap }) {
  if (axis === 'view' || axis === 'viewDepth') {
    globals.camera.updateMatrixWorld();
    const forward = globals.camera.getWorldDirection(new THREE.Vector3()).normalize();
    const right = new THREE.Vector3().setFromMatrixColumn(globals.camera.matrixWorld, 0).normalize();
    const up = new THREE.Vector3().setFromMatrixColumn(globals.camera.matrixWorld, 1).normalize();
    const origin = globals.controls.target.clone().addScaledVector(forward, offset);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(forward, origin);
    const normal = axis === 'viewDepth'
      ? new THREE.Vector3().crossVectors(right, forward).normalize()
      : forward.clone();
    return { axis, offset, snap, plane, normal, origin, right, up, forward };
  }
  const normal = new THREE.Vector3();
  normal[axis] = 1;
  return { axis, offset, snap, normal, plane: new THREE.Plane(normal, -offset) };
}

function snapStrokePoint(point, workPlane) {
  if (workPlane.axis === 'view' || workPlane.axis === 'viewDepth') {
    const basisV = workPlane.axis === 'viewDepth' ? workPlane.forward : workPlane.up;
    const origin = workPlane.origin;
    const relative = point.clone().sub(origin);
    const u = snapToGrid(relative.dot(workPlane.right));
    const v = snapToGrid(relative.dot(basisV));
    return origin.clone().addScaledVector(workPlane.right, u).addScaledVector(basisV, v);
  }
  for (const component of ['x', 'y', 'z']) {
    if (component !== workPlane.axis) point[component] = snapToGrid(point[component]);
  }
  return point;
}

function getIntersectionPoint(event, workPlane) {
  // Считаем от самого канваса: курсор может быть над панелью, а event.target — другим элементом
  const rect = globals.renderer.domElement.getBoundingClientRect();
  globals.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  globals.mouse.y = (-(event.clientY - rect.top) / rect.height) * 2 + 1;
  // OrbitControls can change camera.position/quaternion between render frames.
  // Refresh the world matrix immediately before constructing the pointer ray;
  // otherwise the first stroke after an orbit may use the previous camera pose.
  globals.camera.updateMatrixWorld(true);
  globals.raycaster.setFromCamera(globals.mouse, globals.camera);

  if (!workPlane) {
    const intersects = globals.raycaster.intersectObject(globals.drawingPlane);
    return intersects.length ? new THREE.Vector3(intersects[0].point.x, intersects[0].point.y, 0) : null;
  }

  if (workPlane.axis === 'viewDepth' && workPlane.origin && workPlane.pointerOrigin) {
    const dx = event.clientX - workPlane.pointerOrigin.x;
    const dy = event.clientY - workPlane.pointerOrigin.y;
    const delta = screenDeltaToDepth(dx, dy, workPlane.unitsPerPixel);
    return workPlane.origin.clone()
      .addScaledVector(workPlane.right, delta.right)
      .addScaledVector(workPlane.forward, delta.forward);
  }

  const { ray } = globals.raycaster;
  if (Math.abs(ray.direction.dot(workPlane.plane.normal)) < 0.01) return null;
  const hit = ray.intersectPlane(workPlane.plane, new THREE.Vector3());
  if (!hit) return null;
  const depth = -hit.clone().applyMatrix4(globals.camera.matrixWorldInverse).z;
  if (depth < globals.camera.near || depth > globals.camera.far) return null;
  if (workPlane.axis !== 'view' && workPlane.axis !== 'viewDepth' && workPlane.axis !== 'anchorPlane') {
    hit[workPlane.axis] = workPlane.offset;
  }
  return hit;
}

// Сколько единиц сцены в одном пикселе экрана на расстоянии точки от камеры
function unitsPerPixel(point) {
  const cam = globals.camera;
  const d = cam.position.distanceTo(point);
  return (2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / globals.renderer.domElement.clientHeight;
}
