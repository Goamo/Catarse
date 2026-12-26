# Catarse 1.5 Alpha — validation report

Build: `1.5.0-alpha.9`

## Automated checks

- `node scripts/check.mjs`: passed — JavaScript syntax checked for all 46 application-root `.js` files.
- `node --test tests/*.test.js`: passed — 156 tests, 0 failures.
- HTTP smoke test on port 8083: `/`, `controls.js`, `brushTools.js`, `pointerLifecycle.js` and `sw.js` returned HTTP 200.
- Runtime dependencies: no npm package installation required; browser libraries are bundled in `vendor/`.

## Alpha.5 interaction changes

- An interrupted drawing operation is rolled back on `pointercancel` instead of being committed as a completed stroke.
- Cancellation is scoped to the pointer that started the drawing operation.
- Unexpected pointer-capture loss clears the matching drawing, touch, pending-selection and Shift-orbit state.
- Transform drags retain their rollback behavior on lost pointer capture.
- Window focus loss cancels unfinished drawing and rig interactions.
- Added four regression tests for pointer termination policy and pointer identity.

## Not covered by these checks

- Browser interaction QA with actual pointer hardware.
- Real-device QA on OPPO Reno14, iPad Pro and desktop hardware.
- Full end-to-end verification of all drawing, selection, touch, stylus, save/open and export workflows.

A passing automated test suite is not a claim that every device-specific interaction is verified. The release remains Alpha.


## Alpha.7 selection correction

- Fixed raycast ancestry resolution: a hit on nested primitive or stroke render geometry now resolves to that exact top-level scene object within its layer.
- Layer containers are rejected as selection targets, preventing a transform from moving every primitive and stroke on the same layer.
- Added three regression tests covering nested primitive hits, nested stroke hits, and rejection of the layer container.

Browser interaction QA with a real pointer/stylus is still required; automated tests validate the selection ancestry policy but do not replace device testing.


## Alpha.8 Scene Outliner

- Added a scene structure panel for individual primitives and strokes in the active layer.
- Added logical groups, group selection, collective transforms, ungrouping, rename, visibility, lock and delete controls.
- Group and item metadata are included in project serialization and restored on load.
- Added four tests for group membership, group visibility, group locking and item selection eligibility.
- Grouping is metadata-based rather than a Three.js parent hierarchy; nested groups and drag-reordering are not part of this increment.

Manual browser QA is still required for creating groups, collective transforms, save/reopen, and touch/stylus operation.


## Alpha.9 SVG icon integration

- Replaced Scene Outliner placeholder glyphs with in-document SVG symbols.
- Added standalone SVG files and a reusable sprite under `icons/outliner/`.
- Updated service-worker precache for all Outliner icon assets.
- Automated validation: 156 tests passed; JavaScript syntax check passed for 46 files.
- Browser rendering and interaction QA for the icon appearance has not yet been performed.
