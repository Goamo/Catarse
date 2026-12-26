# Catarse 1.5.0-alpha.5 — Phase 1 stabilization

## Implemented
- An interrupted drawing stroke is rolled back on `pointercancel`; it is no longer committed as a completed history action.
- Drawing cancellation is pointer-specific.
- Unexpected loss of pointer capture clears the matching drawing, touch, pending-selection and Shift-orbit state.
- Window focus loss cancels unfinished drawing and rig interactions; it does not commit a partial stroke.
- Transform drags retain their existing rollback behavior on lost capture.
- Added pure regression tests for pointer termination and pointer identity.

## Validation boundary
Automated checks verify syntax and the pointer lifecycle helper. Browser behavior still needs validation after this code change. Device testing is intentionally deferred until this build is ready for hands-on QA.
