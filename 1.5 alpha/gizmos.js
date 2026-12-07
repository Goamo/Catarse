// gizmos.js — визуальные манипуляторы Catarse. Геометрия отделена от логики захвата.
import * as THREE from './vendor/three/build/three.module.js';

const AXES = [
  { name: 'x', color: 0xe56b6b, dir: new THREE.Vector3(1, 0, 0) },
  { name: 'y', color: 0x65b985, dir: new THREE.Vector3(0, 1, 0) },
  { name: 'z', color: 0x6b9de5, dir: new THREE.Vector3(0, 0, 1) },
];

const touchMaterial = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
const rotateTouchGeometry = new THREE.TorusGeometry(2, 0.24, 12, 64);
const scaleTouchGeometry = new THREE.BoxGeometry(0.82, 0.82, 0.82);
const moveAxisTouchGeometry = new THREE.CylinderGeometry(0.22, 0.22, 2.25, 12);
moveAxisTouchGeometry.translate(0, 1.08, 0);

function helperGroup() {
  const group = new THREE.Group();
  group.userData.isHelper = true;
  return group;
}

function addTouchTarget(group, geometry, handle) {
  const target = new THREE.Mesh(geometry, touchMaterial);
  target.name = handle.name;
  target.position.copy(handle.position);
  target.rotation.copy(handle.rotation);
  target.userData.touchTarget = true;
  group.add(target);
  return target;
}

function orientY(object, direction) {
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
}

function rodBetween(start, end, radius, material, radialSegments = 12) {
  const delta = new THREE.Vector3().subVectors(end, start);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.88, radius, delta.length(), radialSegments),
    material
  );
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  return mesh;
}

// Тёмная контурная оболочка подчёркивает силуэт, не меняя геометрию захвата.
function addDarkOutline(mesh, expansion = 1.075) {
  if (!mesh?.isMesh || mesh.userData.hasOutline) return mesh;
  const outline = new THREE.Mesh(
    mesh.geometry,
    new THREE.MeshBasicMaterial({
      color: 0x303844,
      side: THREE.BackSide,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  outline.name = `${mesh.name || 'gizmo-part'}-outline`;
  outline.scale.setScalar(expansion);
  outline.renderOrder = (mesh.renderOrder || 0) - 1;
  outline.userData.isOutline = true;
  mesh.userData.hasOutline = true;
  mesh.add(outline);
  return mesh;
}

// Subtle silhouette edge: keeps the editor's restrained satin style while
// improving readability on pale workplanes. It is visual-only and does not
// participate in hit testing or transform calculations.
function addSoftOutline(mesh, expansion = 1.045) {
  if (!mesh?.isMesh || mesh.userData.hasOutline) return mesh;
  const outline = new THREE.Mesh(
    mesh.geometry,
    new THREE.MeshBasicMaterial({
      color: 0x46515f,
      transparent: true,
      opacity: 0.62,
      side: THREE.BackSide,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  outline.name = `${mesh.name || 'gizmo-part'}-outline`;
  outline.scale.setScalar(expansion);
  outline.renderOrder = (mesh.renderOrder || 0) - 1;
  outline.userData.isOutline = true;
  mesh.userData.hasOutline = true;
  mesh.add(outline);
  return mesh;
}

function arrowheadGeometry() {
  // Sims-like silhouette: a clean pointed cone with a softly flared,
  // rounded lower lip. The sampled spline avoids the stepped profile of
  // a low-poly cone while keeping the mesh lightweight.
  const profilePoints = [
    new THREE.Vector2(0.145, 0.000),
    new THREE.Vector2(0.195, 0.010),
    new THREE.Vector2(0.228, 0.032),
    new THREE.Vector2(0.238, 0.062),
    new THREE.Vector2(0.230, 0.088),
    new THREE.Vector2(0.205, 0.112),
    new THREE.Vector2(0.174, 0.145),
    new THREE.Vector2(0.142, 0.205),
    new THREE.Vector2(0.108, 0.285),
    new THREE.Vector2(0.073, 0.382),
    new THREE.Vector2(0.039, 0.485),
    new THREE.Vector2(0.014, 0.555),
    new THREE.Vector2(0.000, 0.575),
  ];
  const curve = new THREE.SplineCurve(profilePoints);
  const smoothProfile = curve.getPoints(64);
  return new THREE.LatheGeometry(smoothProfile, 48);
}

function roundedAxisCollarGeometry() {
  const profilePoints = [
    new THREE.Vector2(0.000, -0.090),
    new THREE.Vector2(0.105, -0.090),
    new THREE.Vector2(0.145, -0.075),
    new THREE.Vector2(0.165, -0.045),
    new THREE.Vector2(0.165, 0.010),
    new THREE.Vector2(0.150, 0.045),
    new THREE.Vector2(0.115, 0.075),
    new THREE.Vector2(0.080, 0.090),
    new THREE.Vector2(0.000, 0.090),
  ];
  return new THREE.LatheGeometry(new THREE.SplineCurve(profilePoints).getPoints(40), 40);
}

export function createMoveGizmo() {
  const gizmo = helperGroup();
  // Move повторяет утверждённую форму направленных ручек из прежнего Rotate:
  // по две объёмные стрелки на каждую ось. Кольца и соединяющие их дуги отсутствуют.
  const gripGeometry = minimalArrowGeometry();
  const gripTouchGeometry = new THREE.BoxGeometry(0.78, 0.92, 0.34);

  for (const { name, color, dir } of AXES) {
    const axis = new THREE.Group();
    axis.name = `${name}-axis`;
    axis.userData.axisColor = color;
    axis.userData.isHoverGroup = true;

    for (const sign of [-1, 1]) {
      const grip = new THREE.Group();
      grip.name = `${name}-axis-grip-${sign > 0 ? 'positive' : 'negative'}`;
      grip.position.copy(dir).multiplyScalar(sign * 1.62);
      orientY(grip, dir.clone().multiplyScalar(sign));

      const body = new THREE.Mesh(
        gripGeometry,
        new THREE.MeshBasicMaterial({
          // Transform controls are UI, not scene geometry: ignore every scene
          // light, tone mapping and physically based shading calculation.
          color: 0xebeff5,
          toneMapped: false,
        })
      );
      body.name = `${name}-axis-grip-body`;
      body.userData.axisColor = color;
      addSoftOutline(body, 1.045);
      grip.add(body);

      // Обе невидимые зоны запускают перемещение вдоль одной оси.
      addTouchTarget(grip, gripTouchGeometry, body);
      axis.add(grip);
    }

    gizmo.add(axis);
  }

  return gizmo;
}

function softBeveledRingGeometry(radius = 2, radialRadius = 0.078, axialRadius = 0.052, radialSegments = 128, profileSegments = 24) {
  // Elliptical cross-section: softly rounded in the ring plane and slightly
  // shallower through depth, giving the Rotate control a molded, satin profile.
  const positions = [];
  const indices = [];
  for (let i = 0; i <= radialSegments; i += 1) {
    const u = (i / radialSegments) * Math.PI * 2;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let j = 0; j <= profileSegments; j += 1) {
      const v = (j / profileSegments) * Math.PI * 2;
      const radial = radius + radialRadius * Math.cos(v);
      positions.push(radial * cosU, radial * sinU, axialRadius * Math.sin(v));
    }
  }
  const row = profileSegments + 1;
  for (let i = 0; i < radialSegments; i += 1) {
    for (let j = 0; j < profileSegments; j += 1) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function minimalArrowGeometry() {
  // Broad, compact arrow silhouette with a rounded shaft and shoulders.
  // The softened outline is extruded with a restrained bevel so it reads
  // as a molded industrial-design part rather than a sharp CAD arrow.
  const shape = new THREE.Shape();
  shape.moveTo(-0.105, -0.365);
  shape.quadraticCurveTo(-0.145, -0.365, -0.145, -0.315);
  shape.lineTo(-0.145, 0.055);
  shape.quadraticCurveTo(-0.145, 0.105, -0.195, 0.105);
  shape.lineTo(-0.245, 0.105);
  shape.quadraticCurveTo(-0.305, 0.105, -0.270, 0.160);
  shape.lineTo(-0.035, 0.405);
  shape.quadraticCurveTo(0, 0.445, 0.035, 0.405);
  shape.lineTo(0.270, 0.160);
  shape.quadraticCurveTo(0.305, 0.105, 0.245, 0.105);
  shape.lineTo(0.195, 0.105);
  shape.quadraticCurveTo(0.145, 0.105, 0.145, 0.055);
  shape.lineTo(0.145, -0.315);
  shape.quadraticCurveTo(0.145, -0.365, 0.105, -0.365);
  shape.closePath();

  const depth = 0.135;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: true,
    bevelSegments: 4,
    bevelSize: 0.025,
    bevelThickness: 0.025,
    curveSegments: 12,
  });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();
  return geometry;
}

export function createRotateGizmo() {
  const gizmo = helperGroup();
  const rotations = { x: [0, Math.PI / 2, 0], y: [Math.PI / 2, 0, 0], z: [0, 0, 0] };
  const ringGeometry = softBeveledRingGeometry();
  for (const { name, color } of AXES) {
    const axis = new THREE.Group();
    axis.name = `${name}-rotation`;
    axis.userData.axisColor = color;
    axis.userData.isHoverGroup = true;

    const ring = new THREE.Mesh(
      ringGeometry,
      new THREE.MeshBasicMaterial({
        // Keep the Rotate ring readable regardless of scene lighting.
        color: 0xe8edf5,
        toneMapped: false,
      })
    );
    ring.rotation.set(...rotations[name]);
    ring.name = `${name}-rotation-ring`;
    ring.userData.axisColor = color;
    addSoftOutline(ring, 1.035);
    axis.add(ring);

    gizmo.add(axis);
    // The invisible target follows the ring and remains deliberately wider
    // than its visible profile for reliable pointer and touch acquisition.
    const hitTarget = addTouchTarget(gizmo, rotateTouchGeometry, axis);
    hitTarget.rotation.set(...rotations[name]);
  }
  return gizmo;
}

export function createScaleGizmo() {
  const gizmo = helperGroup();
  const boxSize = 0.38;
  const axisLength = 2;
  for (const { name, color, dir } of AXES) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(boxSize, boxSize, boxSize),
      new THREE.MeshBasicMaterial({ color: 0xe9eef5, transparent: true, opacity: 0.97, depthTest: false, toneMapped: false })
    );
    box.position.copy(dir).multiplyScalar(axisLength);
    box.name = `${name}-scale-handle`;
    addSoftOutline(box, 1.045);
    const line = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, axisLength, 12),
      new THREE.MeshBasicMaterial({
        // Scale axis lines are part of the editor UI and must remain unlit.
        color: 0xe8edf4,
        toneMapped: false,
      })
    );
    line.position.copy(dir).multiplyScalar(axisLength / 2);
    orientY(line, dir);
    line.name = `${name}-scale-line`;
    addSoftOutline(line, 1.22);
    const axis = new THREE.Group();
    axis.name = `${name}-scale`;
    axis.userData.isHoverGroup = true;
    axis.userData.axisColor = color;
    box.userData.axisColor = color;
    line.userData.axisColor = color;
    axis.add(line, box);
    addTouchTarget(axis, scaleTouchGeometry, box);
    gizmo.add(axis);
  }
  const uniform = new THREE.Group();
  uniform.name = 'uniform-scale';
  const handle = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), new THREE.MeshBasicMaterial({
    color: 0xe9eef5, depthTest: false, transparent: true, opacity: 0.98, toneMapped: false,
  }));
  handle.position.set(1.35, 1.35, 0);
  handle.name = 'uniform-scale-handle';
  addSoftOutline(handle, 1.045);
  handle.userData.axisColor = 0x8db7ee;
  uniform.add(handle);
  addTouchTarget(uniform, scaleTouchGeometry, handle);
  gizmo.add(uniform);
  return gizmo;
}

export function setGizmoHover(gizmo, handleName = null) {
  if (!gizmo) return;
  const active = handleName?.split('-').slice(0, 2).join('-');
  gizmo.traverse(object => {
    const highlighted = Boolean(active && object.name === active);
    if (object.userData.isHoverGroup) object.scale.setScalar(highlighted ? 1.035 : 1);
    if (!object.isMesh && !object.isLine) return;
    if (object.userData.touchTarget || !object.material || !object.userData.axisColor) return;

    const isActive = Boolean(active && (
      object.name.startsWith(`${active}-`) || object.parent?.name === active || object.name === active
    ));
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (material.color) {
        if (object.userData.baseColor === undefined) object.userData.baseColor = material.color.getHex();
        material.color.setHex(isActive ? object.userData.axisColor : object.userData.baseColor);
      }
      if (material.emissive) {
        if (object.userData.baseEmissiveIntensity === undefined) {
          object.userData.baseEmissiveIntensity = material.emissiveIntensity;
        }
        if (object.userData.baseEmissive === undefined) object.userData.baseEmissive = material.emissive.getHex();
        material.emissive.setHex(isActive ? object.userData.axisColor : object.userData.baseEmissive);
        material.emissiveIntensity = isActive
          ? Math.max(object.userData.baseEmissiveIntensity, 0.16)
          : object.userData.baseEmissiveIntensity;
      }
      if (material.opacity !== undefined && object.userData.baseOpacity === undefined) {
        object.userData.baseOpacity = material.opacity;
      }
      if (material.opacity !== undefined && isActive) {
        material.opacity = Math.min(1, object.userData.baseOpacity + 0.08);
      } else if (material.opacity !== undefined && object.userData.baseOpacity !== undefined) {
        material.opacity = object.userData.baseOpacity;
      }
    }
  });
}
