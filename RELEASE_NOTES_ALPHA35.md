# Catarse 1.5.0-alpha.35 — Creative Intelligence Workspace

## Interface direction
- Unified the scene outliner, Catarse Intelligence, geometry controls and contextual properties into one workspace panel.
- Added four workspace modes: Scene, Intelligence, Geometry and Properties.
- Reused the existing scene/outliner and geometry DOM nodes so their existing event handlers and editing behavior remain intact.
- The assistant drawer is now embedded in the workspace instead of opening as a second floating window.
- The original Catarse white/blue visual language and green active-state accents are preserved.

## Responsive behavior
- Desktop: docked right workspace.
- Tablet: narrower right dock that preserves canvas space.
- Phone portrait: draggable bottom-sheet workspace with compact AI launcher.
- Phone landscape: right-side dock with the canvas remaining on the left.
- Safe-area insets are respected; touch controls retain minimum target sizes.

## Context and navigation
- Intelligence tab uses the existing Intelligence Core modules and current scene context.
- Opening the assistant hides the duplicate Outliner search field; leaving Intelligence restores it.
- Geometry mode reuses existing transform properties and procedural geometry stack.
- Properties mode shows current selection, tool, mode and active layer context; it does not invent editable properties that are not yet implemented.

## Limitations for this alpha
- Visual layout has been validated through source-level checks and automated tests, not on physical phone/tablet hardware.
- Properties is currently a contextual summary; richer editable property inspectors remain future work.
- Responsive breakpoints and sheet sizing need hands-on testing on real devices, especially very short landscape screens.
