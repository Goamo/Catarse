# Catarse 1.5.0 Alpha.20 — Layer-root drop targets

## Fix
- Added a dedicated, visible `To layer` drop target to every layer row, including empty and nested layers.
- Dropping a group on that target moves the complete group subtree to the destination layer root; it no longer requires dropping onto another group.
- Dropping a group on a group still nests it under that group.
- Groups and objects cannot be dropped onto the project-root area: they always remain inside a concrete layer. Only layers can be moved to the project root.
- Added RU/EN/DE/ZH-CN labels and regression assertions for the explicit layer-root target.

## Verification
- Automated tests and syntax checks are recorded in the accompanying build report.
- Browser and tablet drag-and-drop behavior still requires manual verification.
