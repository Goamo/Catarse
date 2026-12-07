import { Group } from './vendor/three/build/three.module.js';
import { scene, applyRenderOrder } from './globals.js';
import { createFrameItem, getStoredFrame, getTimeline } from './project.js';
import { disposeObjects } from './history.js';

let onionGroup;

export function buildFrameGroup(frame, ghost) {
  const root = new Group();
  frame.layers.forEach((layer, index) => {
    if (layer.visible === false) return;
    const group = new Group();
    // В 2D белая плоскость (порядок -1) должна рисоваться раньше подсказок.
    // Оставляем их в той же группе сортировки, что и плоскость.
    group.renderOrder = ghost ? 0 : index;
    root.add(group);
    layer.items.forEach((item, order) => {
      const object = createFrameItem(item, layer.id, ghost);
      if (!object) return;
      object.userData.order = ghost
        ? -1 + (index + (order + 1) / (layer.items.length + 1)) / frame.layers.length
        : order;
      applyRenderOrder(object);
      group.add(object);
    });
  });
  return root;
}

export function refreshOnionSkin() {
  if (onionGroup) {
    scene.remove(onionGroup);
    disposeObjects([onionGroup]);
    onionGroup = null;
  }
  if (!document.getElementById('onionSkin').checked) return;

  const { activeFrame } = getTimeline();
  const count = Number(document.getElementById('onionCount').value);
  const opacity = Number(document.getElementById('onionOpacity').value) / 100;
  onionGroup = new Group();
  onionGroup.name = 'onionSkin';
  onionGroup.userData.isHelper = true;
  for (let distance = count; distance >= 1; distance--) {
    const previous = getStoredFrame(activeFrame - distance);
    const next = getStoredFrame(activeFrame + distance);
    if (previous) onionGroup.add(buildFrameGroup(previous, { color: '#d94b55', opacity: opacity / distance }));
    if (next) onionGroup.add(buildFrameGroup(next, { color: '#248b60', opacity: opacity / distance }));
  }
  scene.add(onionGroup);
}
