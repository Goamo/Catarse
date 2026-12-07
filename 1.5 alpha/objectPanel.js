// objectPanel.js
import { currentLayer, getLayerObjects } from './globals.js';
import { t } from './i18n.js';
import { promoteToScene } from './project.js';

/**
 * Обновляет список объектов текущего слоя в интерфейсе:
 * фигуры перечисляются по именам, штрихи — количеством.
 */
export function updateObjectList() {
  const objectListEl = document.getElementById('objectList');
  if (!objectListEl) return;

  objectListEl.innerHTML = '';
  const layer = currentLayer();
  const objs = layer ? getLayerObjects(layer.id) : [];
  const primitives = objs.filter(o => o.userData.isPrimitive);
  const strokes = objs.filter(o => o.userData.isStroke);

  if (primitives.length === 0 && strokes.length === 0) {
    const li = document.createElement('li');
    li.textContent = t('objects.none');
    objectListEl.appendChild(li);
    return;
  }

  const addHeader = (text) => {
    const header = document.createElement('li');
    header.textContent = text;
    header.style.fontWeight = 'bold';
    objectListEl.appendChild(header);
  };

  if (primitives.length) {
    addHeader(`${t('objects.primitives')} (${primitives.length})`);
    for (const obj of primitives) {
      const li = document.createElement('li');
      li.textContent = t('prim.' + obj.userData.type);
      if (obj.userData.sceneId) {
        li.append(` · ${t('objects.shared')}`);
      } else {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = t('objects.promote');
        button.addEventListener('click', () => promoteToScene(obj));
        li.append(' ', button);
      }
      objectListEl.appendChild(li);
    }
  }
  if (strokes.length) {
    addHeader(`${t('objects.strokes')} (${strokes.length})`);
  }
}
