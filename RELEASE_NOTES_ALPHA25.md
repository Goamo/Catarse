# Catarse 1.5.0 Alpha.25 — First Visual Sketch Recognition

## What's new
- Added a lightweight geometric recognizer for simple face-like arrangements made from multiple independent drawing strokes.
- Catarse Intelligence can now search for `лицо`, `рожица`, `смайл`, `face`, or `smiley` and show a probable sketch match when the strokes form a basic two-upper-elements / one-lower-element arrangement.
- Selecting a match selects all contributing strokes together and synchronizes the Outliner selection.
- Added regression tests for positive and negative recognition cases.

## Important limitations
- This is a deterministic geometric heuristic, not a trained AI/computer-vision model.
- It currently recognizes only simple face-like layouts assembled from at least three separate strokes in the same layer.
- It may miss faces drawn as one continuous stroke, complex sketches, rotated/unusual layouts, or components separated by large distances. It may also produce false positives for other arrangements.
- No drawing data is sent to a cloud service. No automatic grouping or modification is performed.

## Verification
- `npm test`: 170 tests passed.
- `npm run check`: syntax check passed for 48 JavaScript files.
- Browser and stylus/tablet manual QA has not yet been performed.
