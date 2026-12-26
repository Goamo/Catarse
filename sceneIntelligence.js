import * as globals from './globals.js';
import { scoreSearchQuery } from './smartSearch.js';
import { selectSceneObjects, getSelectedSceneObjects } from './transformTools.js';
import { updateObjectList } from './objectPanel.js';

export function getSceneSnapshot() {
  const layers = globals.layers.map((layer, layerIndex) => {
    const objects = layer.group.children.map((object, index) => ({
      object,
      uuid: object.uuid,
      name: object.userData.outlinerName || `${object.userData.isStroke ? 'Штрих' : object.userData.type || 'Объект'} ${index + 1}`,
      type: object.userData.isStroke ? 'stroke' : object.userData.type || 'object',
      visible: object.visible !== false,
      locked: Boolean(object.userData.outlinerLocked || layer.locked),
      selected: getSelectedSceneObjects().includes(object),
      group: layer.groups?.find(group => group.id === object.userData.outlinerGroupId)?.name ?? null,
      position: object.position?.toArray?.() ?? null,
      geometry: object.geometry?.type ?? null,
    }));
    return { id: layer.id, name: layer.name, visible: layer.visible !== false, locked: Boolean(layer.locked), layerIndex, objects };
  });
  return { mode: globals.currentMode, layerCount: layers.length, objectCount: layers.reduce((sum, layer) => sum + layer.objects.length, 0), layers, selected: getSelectedSceneObjects() };
}

export function describeScene() {
  const snapshot = getSceneSnapshot();
  if (!snapshot.objectCount) return `Сцена пуста. Слоёв: ${snapshot.layerCount}. Режим: ${snapshot.mode}.`;
  const lines = [`Сцена: ${snapshot.objectCount} объектов, ${snapshot.layerCount} слоёв, режим ${snapshot.mode}.`];
  for (const layer of snapshot.layers) {
    lines.push(`• ${layer.name}: ${layer.objects.length} объектов${layer.visible ? '' : ' (слой скрыт)'}${layer.locked ? ' (заблокирован)' : ''}`);
    for (const object of layer.objects.slice(0, 8)) lines.push(`  – ${object.name}${object.visible ? '' : ' · скрыт'}${object.locked ? ' · заблокирован' : ''}`);
    if (layer.objects.length > 8) lines.push(`  … ещё ${layer.objects.length - 8}`);
  }
  return lines.join('\n');
}

export function searchScene(query) {
  const snapshot = getSceneSnapshot();
  const results = [];
  for (const layer of snapshot.layers) {
    layer.objects.forEach((entry, index) => {
      const text = `${entry.name} ${entry.type} ${layer.name} ${entry.group ?? ''}`;
      const score = scoreSearchQuery(query, text);
      if (score > 0) results.push({ ...entry, layerId: layer.id, layerName: layer.name, score });
    });
  }
  results.sort((a, b) => b.score - a.score);
  return results;
}

export function selectSearchResult(result) {
  if (!result?.object) return false;
  const count = selectSceneObjects([result.object]);
  updateObjectList();
  return count > 0;
}
