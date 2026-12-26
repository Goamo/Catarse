# Catarse 1.5.0-alpha.33 — Hybrid Touch Workspace

## Goal
A hybrid mobile workspace combining a canvas-first layout, compact persistent controls, and contextual panels that expand only when needed. The desktop layout and shared application code remain intact.

## Changes
- The Layers & Scene panel is presented as a rounded, translucent bottom sheet on coarse-pointer phones.
- The sheet has a visible drag grip and three snap heights (approximately 20%, 42%, and 70% of viewport height).
- The panel remains scrollable independently of the canvas and respects safe-area insets.
- Outliner helper copy is hidden on narrow touch screens to reduce clutter; search and scene controls remain available.
- Touch targets inside the panel are enlarged.
- Transform controls remain a compact floating dock above the drawing toolbar.
- Added no separate mobile application and did not change Vision Core or recognition behavior.

## Validation
- `npm test`: 178 passed, 0 failed.
- `npm run check`: 48 JavaScript files passed syntax check.
- ZIP structure checked for one project root and its `package.json`.
- Physical-device interaction still requires user testing; no claim of Android browser QA is made.
