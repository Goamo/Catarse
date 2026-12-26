# Catarse 1.5.0 Alpha.13 — Hybrid Layers state refresh

## Fix
- Hybrid Layers action buttons now explicitly refresh the Outliner from the current scene model after every action.
- Lock/unlock and show/hide icons, accessible labels, and `aria-pressed` states are rebuilt immediately after interaction.
- Service-worker cache key bumped to Alpha.13 to prevent the browser from reusing the previous Alpha.12 application cache.

## Verification
- Automated test suite and JavaScript syntax checks are run for this build.
- Browser and physical tablet interaction still require manual verification.
