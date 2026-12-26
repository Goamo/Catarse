# Catarse 1.5.0 Alpha.27 — Visual Result Grouping

## What changed
- Visual grouping now estimates a local neighbourhood from nearest-stroke spacing, rather than scaling the grouping radius to the entire scene.
- Separate face-like drawings on the same layer can appear as independent results.
- Results are labelled “Рисунок: лицо” and show how many strokes contribute to the hypothesis.
- Selecting a result highlights only its matched strokes, not every stroke in the spatial cluster.
- Added regression coverage for two independent faces on one layer.

## Limitations
- This remains a local geometric heuristic, not a trained neural network.
- Dense or overlapping drawings may still be grouped incorrectly; one-stroke and arbitrary objects are not generally recognized.
- The displayed percentage is a heuristic score, not a calibrated probability.

## Verification
- Automated tests: 172 passed.
- JavaScript syntax check: 48 files passed.
- Browser/device manual QA: not performed.
