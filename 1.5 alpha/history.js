// history.js — история действий для undo/redo.
// Не зависит от Three.js: «хозяин» (host) умеет добавлять и убирать объекты в сцене,
// поэтому модуль легко тестируется. См. setHistoryHost() и tests/history.test.js.
//
// Типы действий:
//   change    { layerId, added: [], removed: [] }  — штрих, фигура, удаление, стирание.
//             undo убирает added и возвращает removed; redo делает наоборот.
//   transform { objects: [], before: [], after: [] } — перемещение/поворот/масштаб.
//             before/after — снимки {position, quaternion, scale}.
//   promote   { objects: [object], sceneId } — перенос фигуры из кадра в сцену.
//   pose      { objects: [object], before, after } — сохранение позы на кадре.
//   rig-position { id, before, after } — координаты камеры или источника света.
//   rig-rotation { id, before, after } — направление камеры или источника света.
//   geometry-stack { object, before, after } — процедурный стек геометрии.
// Объекты при отмене не пересоздаются, а убираются из сцены и возвращаются обратно,
// поэтому внешний вид (кисть, цвет, прозрачность) не меняется.

const MAX_HISTORY = 200;
const undoStack = [];
const redoStack = [];

let host = {
  attach() {},
  detach() {},
  applyTransform() {},
  applyRigPosition() {},
  applyRigRotation() {},
  applyGeometryStack() {},
  onChange() {},
};

export function setHistoryHost(value) {
  host = { ...host, ...value };
}

function dispose(objects) {
  for (const obj of objects) {
    obj.traverse?.(child => {
      child.dispose?.(); // InstancedMesh
      if (child.geometry && !child.geometry.userData?.shared) child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of materials) {
        if (m && !m.userData?.shared) m.dispose();
      }
    });
  }
}

// Объекты, которых нет в сцене и которые уже не вернуть, освобождаем из памяти
function discard(action) {
  if (action.type !== 'change') return;
  dispose([...action.added, ...action.removed].filter(obj => !obj.parent));
}

function apply(action, direction) {
  if (action.type === 'change') {
    const toAttach = direction === 'undo' ? action.removed : action.added;
    const toDetach = direction === 'undo' ? action.added : action.removed;
    toDetach.forEach(obj => host.detach(obj, action.layerId));
    toAttach.forEach(obj => host.attach(obj, action.layerId));
  } else if (action.type === 'rig-position') {
    host.applyRigPosition(action.id, direction === 'undo' ? action.before : action.after);
  } else if (action.type === 'rig-rotation') {
    host.applyRigRotation(action.id, direction === 'undo' ? action.before : action.after);
  } else if (action.type === 'geometry-stack') {
    host.applyGeometryStack(action.object, direction === 'undo' ? action.before : action.after);
  } else if (action.type === 'promote') {
    const [object] = action.objects;
    if (direction === 'undo') delete object.userData.sceneId;
    else object.userData.sceneId = action.sceneId;
  } else if (action.type === 'pose') {
    const [object] = action.objects;
    const undo = direction === 'undo';
    object.userData.poseTrack = undo ? action.before : action.after;
    const pose = undo ? action.beforePose : action.afterPose;
    object.position.fromArray(pose.position);
    object.quaternion.fromArray(pose.quaternion);
    object.scale.fromArray(pose.scale);
  } else {
    const snapshots = direction === 'undo' ? action.before : action.after;
    action.objects.forEach((obj, i) => host.applyTransform(obj, snapshots[i]));
  }
}

/** Записать уже выполненное действие. Пустые действия игнорируются. */
export function pushAction(action) {
  let empty;
  if (action.type === 'change') empty = !action.added.length && !action.removed.length;
  else if (action.type === 'rig-position' || action.type === 'rig-rotation') {
    empty = action.before.every((value, i) => value === action.after[i]);
  }
  else if (action.type === 'geometry-stack') {
    empty = JSON.stringify(action.before) === JSON.stringify(action.after);
  }
  else empty = !action.objects.length;
  if (empty) return;

  undoStack.push(action);
  if (undoStack.length > MAX_HISTORY) discard(undoStack.shift());
  redoStack.forEach(discard);
  redoStack.length = 0;
  host.onChange();
}

export function undo() {
  const action = undoStack.pop();
  if (!action) return false;
  apply(action, 'undo');
  redoStack.push(action);
  host.onChange();
  return true;
}

export function redo() {
  const action = redoStack.pop();
  if (!action) return false;
  apply(action, 'redo');
  undoStack.push(action);
  host.onChange();
  return true;
}

export function canUndo() { return undoStack.length > 0; }
export function canRedo() { return redoStack.length > 0; }

function purgeActions(matches) {
  for (const stack of [undoStack, redoStack]) {
    for (let i = stack.length - 1; i >= 0; i--) {
      if (matches(stack[i])) {
        discard(stack[i]);
        stack.splice(i, 1);
      }
    }
  }
  host.onChange();
}

/** Слой удалён — действия над ним больше не имеют смысла. */
export function purgeLayer(layerId) {
  purgeActions(action => action.type === 'change' ? action.layerId === layerId :
    action.objects?.some(obj => obj.userData?.layerId === layerId));
}

export function purgeRigPositionHistory(id) {
  purgeActions(action => ['rig-position', 'rig-rotation'].includes(action.type) && action.id === id);
}

/** Полный сброс (новый проект, загрузка файла). */
export function clearHistory() {
  [...undoStack, ...redoStack].forEach(discard);
  undoStack.length = 0;
  redoStack.length = 0;
  host.onChange();
}

export function disposeObjects(objects) {
  dispose(objects);
}
