# Catarse 1.5.0 Alpha.17 — Hybrid Layers workflow and localization

## Changes
- The Group action now creates an empty group when there is no selection, so project structure can be prepared before drawing. With a selection, it still groups selected scene objects.
- Outliner objects and groups can be dragged into another group within the same layer. Group drops reparent the group and preserve its descendants; cycle-forming drops are rejected.
- Added localized labels and tooltips for empty-group creation and drag/drop in Russian, English, German, and Simplified Chinese.
- Completed the remaining German translations that were still identical to English in the frame, primitive, and scene controls.
- Updated the service-worker cache key and package version.

## Scope note
Nested layers (a layer as a child of another layer) are not implemented in this build. Drag/drop currently organizes objects and groups inside one layer. This keeps the current layer rendering and serialization model intact while improving the group workflow.

## Validation
- Automated tests and syntax checks run locally; browser interaction still requires manual QA.
