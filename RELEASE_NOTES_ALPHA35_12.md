# Catarse 1.5.0-alpha.35.12 — Universal Object Interaction

- Added a persistent object-interaction control to the top toolbar.
- Added a compact Wii-inspired popover card with an accessible switch and localized explanation.
- Unified canvas object interaction for both 2D and 3D modes.
- When enabled, users can select and edit scene objects in either workspace mode.
- When disabled, canvas object selection and transform modes are suppressed so drawing can pass over scene objects.
- The switch state is shared across 2D/3D mode changes for the current session.
- Added Russian, English, German and Simplified Chinese labels.
- Bumped the service-worker cache and registration query to alpha.35.12.

Validation: `npm test` (200/200) and `npm run check` (56 JavaScript files) pass.
