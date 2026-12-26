/**
 * A body drag is always an object-level gesture. Moving a whole multi-selection
 * must be an explicit action through the shared transform gizmo.
 */
export function shouldIsolateBodyDragSelection({ selectedCount, clickedIsSelected, multiSelectMode }) {
  return !multiSelectMode && clickedIsSelected && selectedCount > 1;
}


/**
 * Resolve a raycast hit to the selectable object directly inside a layer.
 * Scene structure: contentRoot -> layer group -> selectable object -> render children.
 * Returning the layer group would transform every drawing and primitive on that layer.
 */
export function resolveLayerObject(hitObject, contentRoot) {
  let object = hitObject;
  while (object?.parent && object.parent !== contentRoot && object.parent.parent !== contentRoot) {
    object = object.parent;
  }
  if (!object || object.parent === contentRoot || object.parent?.parent !== contentRoot) return null;
  return object;
}
