# Catarse — Scene Outliner SVG icons

A compact, consistent 24×24 outline icon set for the Scene Outliner.

## Style
- `viewBox="0 0 24 24"`
- `fill="none"`, `stroke="currentColor"`
- Rounded caps and joins
- Default stroke width: 1.7

The icons inherit the CSS `color`, so they can be themed without editing the SVG.

## Files
- `object-cube.svg`, `object-stroke.svg` — scene item types
- `visibility.svg`, `visibility-off.svg` — visibility
- `lock.svg`, `unlock.svg` — edit lock
- `group.svg`, `ungroup.svg` — grouping
- `more-horizontal.svg` — item actions
- `chevron-right.svg`, `chevron-down.svg` — tree expand/collapse
- `camera.svg`, `light.svg` — cameras and lights section
- `layer.svg`, `plus.svg`, `close.svg` — panel/layer controls

## Sprite usage
The `catarse-icons-sprite.svg` file contains symbols. If the sprite is served from the same origin:

```html
<svg class="icon" aria-hidden="true">
  <use href="/icons/catarse-icons-sprite.svg#object_cube"></use>
</svg>
```

```css
.icon { width: 18px; height: 18px; color: #64748b; }
```

For standalone files, use an `<img>` only if a fixed color is acceptable; for themeable icons, inline the SVG markup or use the sprite.
