# Catarse 1.5.0-alpha.4

## UI adjustment
- The primitive picker is now positioned beside the Shapes button instead of being forced to the top/bottom edge of the viewport.
- The picker flips to the opposite side when there is not enough horizontal room.
- Its vertical position is centered around the triggering button and clamped to the visible viewport.
- On small screens, the picker remains scrollable and stays within the visible viewport.

No primitive creation behavior or drawing logic was intentionally changed.

## 2D object interactions
- 2D mode now supports selecting primitives and drawn strokes, moving, rotating around Z, scaling in X/Y and deleting selected objects.
- Selected objects can be moved by dragging their body while the Move tool is active; the transform gizmo remains available for precise manipulation.
- Multiple selection and undo/redo continue to use the shared transform history.
- 2D mode does not expose depth movement, Z scaling or X/Y rotation.
