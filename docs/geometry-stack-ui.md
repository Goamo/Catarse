# Procedural Geometry Stack UI

The Transform Properties panel exposes Geometry Core for a selected 3D primitive.

## Current controls

- Add a `Transform Geometry` operation.
- Edit local translation, Euler rotation (shown in degrees in the UI), and positive scale.
- Enable or disable an operation.
- Move an operation up or down in evaluation order.
- Remove an operation.
- Undo and redo stack edits through the application's history controls.

Each edit updates the Geometry Instance through Geometry Store APIs, increments its revision, evaluates the full stack against the original primitive BufferGeometry snapshot, and applies the result only when evaluation succeeds. This avoids cumulative transforms when parameters are edited repeatedly.

The source Geometry Asset remains unchanged. The stack is serialized as part of the primitive project data and restored when the project is loaded.

Duplicating a primitive creates a new Geometry Instance with independent operation IDs and parameters while retaining a shared source Asset.

## Scope and limitations

- The panel is available for selected 3D primitives, not strokes, cameras, lights, or 2D objects.
- Only `Transform Geometry` is currently exposed in the add-operation control.
- Scale components must be greater than zero. Mirroring and negative scale need separate winding and tangent-handedness handling.
- Geometry stack edits are undoable, but they are not yet part of a dedicated visual node graph.
