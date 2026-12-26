# Catarse 1.5.0 Alpha.14 — Hybrid Layers: hierarchical groups

## Included

- Introduced recursive group hierarchy using `parentId` while preserving the existing layer-first panel.
- Added nested subgroup creation from a parent group. Direct object members move into the new subgroup; existing child groups remain nested.
- Rendered groups recursively with depth-aware indentation and descendant counts.
- Parent visibility and lock states now propagate through nested groups to contained objects.
- Selecting a group selects its descendant objects; deleting a group removes its descendant group tree and contained objects.
- Ungrouping selected contents reparents surviving child groups and objects to the nearest surviving parent.
- Project format version increased to 10; group parent relationships are saved and restored.
- Added Russian, English, German and Simplified Chinese text for subgroup creation.

## Scope note

This is the first structural increment. Existing drawing layers remain the primary canvas units and are still listed at the top level. Recursive groups and subgroups are now supported inside each layer. Reparenting layers between groups, drag-and-drop, colors, collections, dependencies and group transforms remain later roadmap items.

## Validation

- `npm test`: 158 tests passed.
- `npm run check`: 46 JavaScript files passed syntax checking.
- Browser and tablet interaction testing is still required.
