import * as globals from './globals.js';
import { getSelectedSceneObjects } from './transformTools.js';
import { getSceneSnapshot } from './sceneIntelligence.js';

export function getCurrentContext() {
  const snapshot = getSceneSnapshot();
  const selected = getSelectedSceneObjects().map(object => ({
    object, name: object.userData.outlinerName || object.userData.type || (object.userData.isStroke ? 'Штрих' : 'Объект'),
    type: object.userData.isStroke ? 'stroke' : object.userData.type || 'object',
    position: object.position?.toArray?.() ?? null,
    scale: object.scale?.toArray?.() ?? null,
    visible: object.visible !== false,
    locked: Boolean(object.userData.outlinerLocked || globals.layers.find(layer => layer.group === object.parent)?.locked),
    hasGeometry: Boolean(object.geometry),
    geometryType: object.geometry?.type ?? null,
    geometryBinding: Boolean(object.userData.geometryRef?.assetId),
  }));
  const activeLayer = globals.currentLayer();
  return { mode: globals.currentMode, activeTool: globals.brushType, activeLayer: activeLayer?.name ?? null, activeLayerLocked: Boolean(activeLayer?.locked), selected, scene: snapshot };
}

export function describeSelection(context = getCurrentContext()) {
  if (!context.selected.length) return 'Сейчас ничего не выбрано. Выберите объект в сцене или в списке слоёв.';
  const details = context.selected.map((item, index) => `${index + 1}. ${item.name} (${item.type}); позиция ${item.position?.map(v => Number(v.toFixed(2))).join(', ') ?? 'неизвестна'}; масштаб ${item.scale?.map(v => Number(v.toFixed(2))).join(', ') ?? 'неизвестен'}; геометрия ${item.geometryType ?? 'нет'}.`).join('\n');
  const suggestions = ['Доступны штатные перемещение, вращение и масштабирование через инструменты Catarse.', 'Можно попросить помощника переместить объект по локальной оси или изменить его равномерный масштаб — операция будет показана до подтверждения.'];
  if (context.selected.some(item => item.geometryBinding)) suggestions.push('У геометрии есть привязка к процедурному стеку; параметры Transform Geometry доступны в штатной панели геометрии.');
  return `${details}\n\nЧто можно сделать:\n• ${suggestions.join('\n• ')}`;
}
