# Catarse 1.5.0-alpha.35.6 — Integrated Search & Animation Access

- Removed the user-facing AI enable/disable checkbox. Catarse Intelligence is now treated as a built-in part of the editor.
- Submitting a command in the centered project search now opens a compact response panel directly below the search field. It no longer forces Project Management open or switches the workspace to the Intelligence tab.
- Search results and supported confirmation actions are rendered in the response panel. The full assistant workspace remains available under Project Management → Intelligence.
- Moved the frame/timeline control to a dedicated lower-left dock with a higher stacking order so it remains visible when Project Management or other floating controls are open. The frame picker opens inward from that dock.
- Kept the shared scene-search integration: the duplicate search field in Layers & Objects remains hidden while the Intelligence workspace is active.

## Verification

- `npm test`: 197 tests passed.
- `npm run check`: syntax check passed for 56 JavaScript files.

Visual verification on desktop, phone portrait and phone landscape is still recommended.
