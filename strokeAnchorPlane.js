// Геометрия свободной экранной плоскости при Smart Anchor.
// Новая линия рисуется в плоскости, параллельной экрану и проходящей через
// выбранную мировую точку существующего штриха.
export function rebaseViewStrokePlaneToAnchor(workPlane, anchorPoint) {
  if (!workPlane || workPlane.axis !== 'view' || !workPlane.plane || !anchorPoint) return false;
  workPlane.origin = anchorPoint.clone();
  workPlane.plane.setFromNormalAndCoplanarPoint(workPlane.forward, anchorPoint);
  return true;
}
