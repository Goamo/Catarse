// Чистая логика настроек рабочей плоскости, не зависящая от видимости сетки.
const AXES = new Set(['x', 'y', 'z']);
const VIEW_MODES = new Set(['view', 'viewDepth']);

export function screenDeltaToDepth(dx, dy, unitsPerPixel) {
  if (![dx, dy, unitsPerPixel].every(Number.isFinite) || unitsPerPixel <= 0) {
    throw new TypeError('Смещение указателя и масштаб должны быть конечными числами');
  }
  return { right: dx * unitsPerPixel, forward: dy * unitsPerPixel };
}

export function resolveDrawingPlaneSettings(axis, offsets, snap) {
  const normal = AXES.has(axis) || VIEW_MODES.has(axis) ? axis : 'z';
  const rawOffset = offsets?.[normal] ?? 0;
  if (!Number.isFinite(rawOffset)) throw new TypeError('Координата рабочей плоскости должна быть числом');
  return { axis: normal, offset: rawOffset, snap: Boolean(snap) };
}
