# Catarse 1.5.0 Alpha.21 — Hybrid Layers tree polish

Built on Alpha.20.

## Changes
- Added visible hierarchy guide rails for nested groups and objects.
- Added precise drag hover feedback: top/bottom insertion-edge indicators and a distinct inside-target state.
- Improved drop-target feedback for the per-layer root drop target.
- Added explicit depth metadata to tree rows for accessibility/debugging and styling.

## Scope
This is a visual/navigation polish pass. It does not change the underlying project hierarchy or introduce new cross-layer movement rules. Groups and objects remain required to belong to a layer. Existing expand/collapse behavior is retained.

## Validation
Automated tests and static checks are recorded in the accompanying test report. Browser and tablet manual QA remain required.
