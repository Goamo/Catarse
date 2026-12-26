# Catarse 1.5.0 Alpha.23 — Catarse Intelligence: Smart Scene Search

Based on Alpha.22.

## Added
- A quiet, on-demand search field in the Scene Outliner.
- Local scene indexing at query time across all layers, including strokes, primitives, layer names, group names, and custom object names.
- Basic Russian query normalization and aliases for common stroke/line and cube terms.
- Ranked results with layer/type context.
- Selecting a result selects the actual scene object and automatically expands its layer/group ancestry in the Outliner.
- Escape clears and closes the result list.

## Scope and limitations
This is the first functional foundation, not a semantic AI model. It currently searches available names and object types; it does not yet infer semantic parts of an illustration (for example, identify which strokes depict a character's hand), continuously monitor user behavior, or perform spatial/visual recognition. No geometry or project hierarchy is changed by search.

## Validation
- Automated tests: 163/163 passed.
- JavaScript syntax check: 46 files passed.
- Service worker cache version updated.
- Browser and tablet manual QA has not been performed.
