## Catarse 1.5.0-alpha.1

- Fixed Smart Anchor: when Ctrl is held in 3D mode, a new stroke starts at the selected point on the nearest visible existing stroke. The target is refreshed on pointer down, and the marker now corresponds to the actual anchor point.

# Catarse 1.5 Alpha — 1.5.0-alpha.0

Catarse 1.5 Alpha is an experimental milestone for the browser-based 2D graphics editor with 3D support.

## Included in this archive

- Current editor source and locally bundled runtime libraries.
- Four interface languages: Russian, English, Simplified Chinese and German.
- Drawing, layers, primitives, transforms, project save/open and PNG export workflows.
- Experimental 3D drawing assistance, Smart Anchor and timeline/frame controls.
- Offline cache support through the service worker.
- A Node.js development server that works without installing npm dependencies.
- Automated regression tests and JavaScript syntax checks.

## Validation

- `npm run check` — passed (42 application-root JavaScript files checked).
- `npm test` — passed (134 tests, 0 failures).
- Local HTTP smoke test — passed (application HTML and JavaScript module returned HTTP 200).

## Known limitations

This is an alpha release. The mobile/tablet interface is still being refined, and complete real-device visual QA has not been performed on OPPO Reno14, iPad Pro and the full range of desktop browsers. Stylus pressure and button behavior vary by device/browser. Some 3D, Smart Anchor and timeline workflows remain experimental.

Please keep backups of important projects when testing this build and report reproducible issues with device, operating system, browser and steps.
