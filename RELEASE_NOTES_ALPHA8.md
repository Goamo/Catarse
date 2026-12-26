# Catarse 1.5.0 Alpha.8 — Scene Outliner

This build introduces the first functional version of the Scene Outliner.

## Included
- Dedicated structure panel for objects in the active layer.
- Separate rows for individual 3D primitives and individual drawing strokes.
- Logical groups: create a group from the current multi-selection and ungroup selected group members.
- Selecting a group selects all its members; the existing multi-object transform system moves, rotates or scales them together.
- Rename, show/hide and lock/unlock for individual objects and groups.
- Delete controls for individual objects and groups.
- Group and item metadata are persisted in the project file and restored on load.
- Russian, English, German and Simplified Chinese labels.

## Interaction
1. Open the Layers/Scene panel.
2. In Scene Outliner, Ctrl-click or Shift-click multiple items.
3. Press the group button (▰+) to create a group.
4. Click the group row to select all members and use the move/rotate/scale tools.
5. Use the ungroup button (▱−) to remove grouping without deleting the objects.

The grouping model is logical rather than a Three.js parent transform. Every stroke and primitive remains an independent scene object; the group only provides collective selection and transforms. This is deliberate for the first stage and keeps the existing 2D/3D scene graph intact. Nested groups, drag-and-drop reordering, and a full scene-wide tree are not included yet.

## Validation
- Automated tests: 156 passed, 0 failed.
- JavaScript syntax check: 46 application-root JavaScript files passed.
- Real-browser and hardware interaction still require manual verification.
