# Catarse 1.5.0-alpha.35.9 — Object-attached Transform Dock

- The six-button transform dock now follows the selected 3D object instead of occupying a fixed position at the bottom of the canvas.
- The dock is projected from the selected object's world-space bounds and stays within the visible canvas area.
- The existing 3D move/rotate/scale gizmos remain attached to the object and continue to handle direct manipulation.
- In 3D drawing mode, the transform dock is hidden so the user can draw freely around objects.
- Touch layouts keep compact, reachable controls; reduced-motion preferences disable the dock entrance animation.
- The dock retains its existing actions: move, rotate, scale, multi-select, properties, and exit.

Validation: `npm test` — 197 tests passed.
