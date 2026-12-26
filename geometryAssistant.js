import { getCurrentContext, describeSelection } from './contextAssistant.js';
import { pushAction } from './history.js';
import * as globals from './globals.js';

const AXES = { x: 0, y: 1, z: 2, 'икс': 0, 'игрек': 1, 'зет': 2 };
const numberPattern = '(-?\\d+(?:[.,]\\d+)?)';

export function prepareGeometryAction(request, context = getCurrentContext()) {
  const selected = context.selected ?? [];
  if (!selected.length) return { ok: false, message: 'Сначала выберите один или несколько объектов.' };
  if (selected.some(item => item.locked) || context.activeLayerLocked) return { ok: false, message: 'Операция недоступна: выбранный объект или активный слой заблокирован.' };
  const move = new RegExp(`(?:перемест|сдвин|move|translate).*?${numberPattern}.*?(?:ось|оси|axis)?\\s*(x|y|z|икс|игрек|зет)`, 'i').exec(request);
  if (move) {
    const amount = Number(move[1].replace(',', '.'));
    const axis = AXES[move[2].toLowerCase()];
    if (globals.currentMode === '2D' && axis === 2) return { ok: false, message: 'В режиме 2D перемещение по оси Z недоступно. Используйте X или Y.' };
    if (!Number.isFinite(amount)) return { ok: false, message: 'Не удалось прочитать величину перемещения.' };
    const objects = selected.map(item => item.object);
    const before = objects.map(object => ({ position: object.position.clone(), quaternion: object.quaternion.clone(), scale: object.scale.clone() }));
    const after = before.map(snapshot => ({ ...snapshot, position: snapshot.position.clone().setComponent(axis, snapshot.position.getComponent(axis) + amount) }));
    return { ok: true, kind: 'transform', title: 'Перемещение объектов', description: `Сдвинуть ${objects.length} объект(ов) на ${amount} по локальной оси ${['X','Y','Z'][axis]}.`, objects, before, after };
  }
  const scale = /(?:увелич|масштаб|scale|размер)/i.test(request) && (new RegExp(`(?:на|by|to)\\s*${numberPattern}`, 'i').exec(request) || new RegExp(numberPattern).exec(request));
  if (scale) {
    const raw = Number(scale[1].replace(',', '.'));
    const factor = /%|процент/i.test(request) ? 1 + raw / 100 : raw;
    if (!(factor > 0) || !Number.isFinite(factor) || factor > 100) return { ok: false, message: 'Масштаб должен быть положительным и не превышать ×100.' };
    const objects = selected.map(item => item.object);
    const before = objects.map(object => ({ position: object.position.clone(), quaternion: object.quaternion.clone(), scale: object.scale.clone() }));
    const after = before.map(snapshot => ({ ...snapshot, scale: snapshot.scale.clone().multiplyScalar(factor) }));
    return { ok: true, kind: 'transform', title: 'Изменение масштаба', description: `Изменить масштаб ${objects.length} объект(ов) в ${factor.toFixed(3)} раза.`, objects, before, after };
  }
  return { ok: false, message: `${describeSelection(context)}\n\nПока могу подготовить безопасное перемещение по оси и изменение масштаба. Симметрия, булевы операции и перестройка топологии ещё не подключены.` };
}

export function applyPreparedGeometryAction(action) {
  if (!action || action.kind !== 'transform' || !action.objects?.length) throw new TypeError('Нет подготовленной операции для применения.');
  // Сначала проверяем всю группу: ошибка на одном объекте не должна оставить частичное изменение остальных.
  action.objects.forEach((object, index) => {
    const before = action.before[index];
    if (!object.parent || !object.parent.visible || object.visible === false || object.userData.outlinerLocked || globals.layers.find(layer => layer.group === object.parent)?.locked) throw new Error('Объект больше недоступен для изменения. Подготовьте операцию заново.');
    if (!object.position.equals(before.position) || !object.quaternion.equals(before.quaternion) || !object.scale.equals(before.scale)) throw new Error('Объект изменился после предпросмотра. Подготовьте операцию заново.');
  });
  action.objects.forEach((object, index) => {
    const snapshot = action.after[index];
    object.position.copy(snapshot.position);
    object.quaternion.copy(snapshot.quaternion);
    object.scale.copy(snapshot.scale);
  });
  pushAction({ type: 'transform', objects: action.objects, before: action.before, after: action.after });
  return true;
}
