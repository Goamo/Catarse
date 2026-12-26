# Catarse 1.5.0 Alpha.28 — Search Result Focus

## Added
- Each Catarse Intelligence search result now has a separate “Переместиться к найденному” focus control.
- Focusing computes the world-space bounds of all objects in that result, moves the camera target to their center, and adjusts camera distance to frame the complete result.
- The focus action also selects the corresponding result so the Outliner and canvas stay synchronized.

## Validation
- `npm test`: 172 passed.
- `npm run check`: syntax check passed for 48 JavaScript files.
- Browser/device interaction has not yet been manually tested.
