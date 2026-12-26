# Catarse 1.5.0-alpha.35.11 — Transform Dock Visibility Fix

- The transform toolbar is now hidden while drawing if no scene object is selected.
- In 3D mode, selecting a primitive or stroke reveals the transform dock attached above the selected object.
- The dock follows the object as the camera moves or the object transforms.
- The 2D transform workflow remains available after selecting an object; the dock is not shown as an idle bottom overlay.

## Quick test
1. Launch Catarse and switch the workspace from 2D to 3D with the 2D/3D toggle.
2. Add a primitive using the cube/geometry tool.
3. Select the primitive. The move/rotate/scale dock should appear above it.
4. Orbit or zoom the camera; the dock should stay attached to the selected primitive.
5. Click empty canvas or exit transform mode; the dock should disappear.
6. Return to drawing mode; no idle transform dock should cover the canvas.
