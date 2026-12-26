# Catarse 1.5.0 Alpha.10 — Hybrid Layers

## Main change
The former separate Layers and Scene Outliner lists are presented as one hierarchy. Layers remain the primary organizational units; expanding a layer reveals its groups and individual 2D/3D objects.

## Included
- Unified Layers & Objects tree.
- Expand/collapse controls for layers and groups.
- Active-layer selection from the tree.
- Layer visibility and lock controls.
- Layer lock is respected by canvas selection, transforms, drawing and primitive creation.
- Existing per-object and per-group visibility, locking, renaming, grouping and deletion remain available.
- Layer lock state is saved in project frames and restored when reopening projects.
- Existing Alpha.9 SVG icon style is reused.
- Existing projects without a layer-lock field remain compatible; missing values default to unlocked.

## Deliberately not included yet
- Nested folders or groups.
- Drag-and-drop reordering of layers or objects.
- Moving objects between layers.
- Layer opacity and blend modes.
- Full-scene camera/light tree integration.

## Validation
- Automated tests: 156 passed, 0 failed.
- JavaScript syntax check: 46 files passed.
- Browser interaction and physical-device QA have not yet been performed.
