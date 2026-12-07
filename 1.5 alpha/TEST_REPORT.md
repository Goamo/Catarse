# Catarse 1.5 Alpha — validation report

Build: `1.5.0-alpha.4`

## Automated checks

- `node scripts/check.mjs`: passed — JavaScript syntax checked for all application-root `.js` files.
- `node --test`: passed — 141 tests, 0 failures.
- Runtime dependencies: no npm package installation required; browser libraries are bundled in `vendor/`.

## Alpha.4 interaction changes

- 2D transform mode activation and plane restrictions are covered by regression tests.
- 2D selectable objects include primitives and complete stroke groups.
- Stroke selection bounds use object bounds instead of assuming every selectable object is a single Mesh.
- Direct body dragging is enabled for 2D move mode.

## Not covered by these checks

- Full browser visual QA.
- Real-device QA on OPPO Reno14, iPad Pro and desktop hardware.
- Full end-to-end verification of all drawing, selection, touch, stylus, save/open and export workflows.

A passing automated test suite is not a claim that every device-specific interaction is verified. The release remains Alpha.
