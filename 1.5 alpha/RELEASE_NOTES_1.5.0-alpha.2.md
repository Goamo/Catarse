# Catarse 1.5.0-alpha.2

## Smart Anchor: free screen-plane drawing

- When Ctrl/Smart Anchor selects a point on an existing stroke while the drawing plane is set to **Screen/View**, the active screen-parallel drawing plane is moved through that exact world-space anchor point.
- Subsequent pointer samples therefore remain on the same depth plane as the anchored start point, instead of being projected onto the previous camera-target plane.
- XYZ world-plane modes and the separate View Depth gesture are unchanged.
- Added regression tests for the rebased screen plane and for preserving XYZ/View Depth behavior.

This release still requires interactive verification in the browser with a mouse and pen/stylus.
