# Geometry Transform Modifier

The built-in `transform` operation is registered with the Geometry Operation Registry
when `geometryBindings.js` is loaded.

Parameters (all optional):

- `translation`: `[x, y, z]`, in geometry-local units
- `rotation`: `[x, y, z]`, Euler XYZ angles in radians
- `scale`: `[x, y, z]`, positive scale factors

The operation returns a new Geometry Data payload. It does not mutate the source asset
or the stored operation parameters. Position, normal, and tangent attributes are updated;
other attributes, topology, groups, and draw range are preserved.

Zero and negative scale values are rejected in this first iteration. Negative scale needs
explicit mirrored winding and tangent-handedness handling, so it is reserved for a later
dedicated implementation rather than producing potentially inverted surfaces.
