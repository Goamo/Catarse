# Catarse 1.5.0 Alpha.18 — Panel refresh dependency fix

- Removed the static circular dependency between `layers.js` and `objectPanel.js`.
- Layer operations now refresh the layer list synchronously and resolve the Hybrid Layers tree updater after module initialization.
- Added a regression test that prevents reintroducing the static circular import.
- Updated the service-worker cache version to Alpha.18.

Automated checks do not replace manual browser testing. Please verify that newly created layers/groups and visibility/lock changes appear immediately without clicking the canvas.
