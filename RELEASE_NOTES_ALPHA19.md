# Catarse 1.5.0 Alpha.19 — Hybrid Layers full-tree movement

## Changes
- Drag objects from groups to other groups, to a layer root, or across layers.
- Drag groups between groups, across layers, and to a layer root.
- Drag layers into other layers and back to the project root.
- Prevent layer hierarchy cycles.
- Preserve object world transforms when moving between layer scene groups.
- Parent layer visibility and locking are inherited by nested layers.
- Persist layer parent relationships in project frames; older projects default to root layers.

## Validation
- Automated tests: 163 passed.
- JavaScript syntax checks and project checks run before packaging.
- Manual browser/tablet interaction testing remains required.
