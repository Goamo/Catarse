# Catarse 1.5.0-alpha.34.1 — Assistant and Outliner integration

## Changes
- Kept the existing Outliner search as the single scene-search interface; it is hidden and disabled while Catarse Intelligence is expanded, then restored when the assistant is closed.
- Scoped the visibility behavior explicitly to the search field and results inside the existing Layers/Scene panel. The layer tree and its controls remain visible and unchanged.
- Increased capability-intent priority and made matching tolerant of conversational prefixes, punctuation, and `ё`/`е` spelling.
- Added a versioned service-worker script URL, `updateViaCache: 'none'`, an explicit update check, and a new cache namespace to prevent an old cached assistant bundle from masking the updated intent handler.
- Added intent regression tests for capability questions and non-capability requests.

## Verification
- `npm test`: 185 tests passed.
- `npm run check`: 56 JavaScript files passed syntax checks.

## Manual testing still required
- Verify panel layout and keyboard/touch interaction in Firefox on desktop, tablet, and phone.
- Verify service-worker replacement in the user's existing browser profile.
- Verify selection synchronization in the live Three.js scene.
