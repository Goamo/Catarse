# Catarse 1.5.0 Alpha.26 — Catarse Intelligence Visual Analysis

## What changed
- Replaced the first rigid face-layout check with a local visual sketch analyser.
- Extracts stroke descriptors: bounds, aspect ratio, path length, endpoint closure and compactness.
- Groups spatially related strokes and evaluates candidate face compositions in either vertical coordinate orientation.
- Search results identify the result as a visual hypothesis and show a match score; selection highlights the contributing strokes together.
- Expanded visual-search triggers to include drawing/sketch/image terms in supported languages.
- Updated the Service Worker cache version.

## Important limitations
- This is an explainable geometric/visual feature analyser, not a trained neural network or general-purpose vision model.
- The current classifier only tests a face-like composition. It can miss one-stroke faces, unusual layouts, overlapping strokes, or drawings outside its geometric assumptions.
- The percentage is a heuristic match score, not a calibrated probability.
- Analysis is local and does not upload drawings.

## Verification
- Automated tests: 171 passed.
- JavaScript syntax check: see build verification.
- Browser and stylus/tablet testing: not performed in this build environment.
