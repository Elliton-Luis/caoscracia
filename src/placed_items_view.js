// Modelos dos objetos colocados: uma malha por objeto, com geometria e material no cache do mundo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cowParts } from './cow_model.js';
import { attachLiveView, detachLiveView, isLiveItem } from './live_item_view.js';
import { UTILITY_MODELS } from './pack_utility_art.js';
import { assignDoor } from './portal.js';
import { boxCenter, PLACED_TYPES, placedBox } from './placed_item_shapes.js';

const C4_LIFT = 0.14;
const HOP_HEIGHT = 1;

const part = (size, position, color, tilt = 0) => ({ size, position, color, tilt });

export function frogParts() {
  const green = 0x3fbf2f, dark = 0x1f7a1c, belly = 0xe8e36a, white = 0xffffff, black = 0x101010;
  const parts = [
    part([0.38, 0.14, 0.34], [0, 0.12, 0.02], green), part([0.4, 0.06, 0.3], [0, 0.05, 0], belly),
    part([0.32, 0.1, 0.14], [0, 0.17, -0.18], green), part([0.26, 0.02, 0.012], [0, 0.14, -0.256], 0x8f1d1d),
    part([0.12, 0.05, 0.12], [0, 0.2, 0.06], dark),
  ];
  for (const side of [-1, 1]) {
    // Olhos grandes e brancos acima da cabeça: o rival reconhece o sapo de qualquer lado.
    parts.push(
      part([0.14, 0.07, 0.13], [side * 0.11, 0.235, -0.15], green), part([0.12, 0.12, 0.11], [side * 0.11, 0.33, -0.15], white),
      part([0.055, 0.07, 0.015], [side * 0.11, 0.33, -0.21], black), part([0.055, 0.015, 0.05], [side * 0.11, 0.393, -0.17], black),
      part([0.14, 0.11, 0.24], [side * 0.24, 0.08, 0.1], dark),
      part([0.16, 0.03, 0.1], [side * 0.27, 0.015, -0.02], green), part([0.07, 0.12, 0.07], [side * 0.17, 0.06, -0.17], green),
      part([0.13, 0.025, 0.08], [side * 0.19, 0.012, -0.22], belly),
    );
  }
  return parts;
}

const c4Parts = () => [
  part([0.34, 0.11, 0.24], [0, 0.055, 0], 0xd9c48f), part([0.07, 0.125, 0.25], [-0.09, 0.062, 0], 0x222222),
  part([0.07, 0.125, 0.25], [0.09, 0.062, 0], 0x222222), part([0.09, 0.03, 0.13], [0, 0.125, 0], 0x3b3f45),
  part([0.035, 0.035, 0.035], [0, 0.155, -0.035], 0xff2222), part([0.012, 0.11, 0.012], [0.02, 0.19, 0.04], 0x222222),
];

function wallParts(cracked) {
  const { width, height, thickness } = PLACED_TYPES.instant_wall;
  const frame = 0x2f4858, panel = 0x7fa7bd;
  const parts = [part([width - 0.02, height - 0.02, thickness - 0.04], [0, height / 2, 0], panel)];
  for (const y of [0.08, height - 0.08]) parts.push(part([width, 0.16, thickness], [0, y, 0], frame));
  for (const x of [-width / 2 + 0.08, -0.6, 0.6, width / 2 - 0.08]) parts.push(part([0.16, height - 0.32, thickness], [x, height / 2, 0], frame));
  for (let i = 0; i < 12; i++) parts.push(part([0.16, 0.17, thickness + 0.004], [-1.65 + i * 0.3, 0.08, 0], 0xf2c230));
  if (!cracked) return parts;
  const cracks = [
    [-1.2, 1.75, 0.8, -0.9], [-0.85, 1.35, 0.6, 0.5], [-0.55, 1.05, 0.7, -0.7], [-0.15, 0.75, 0.6, -1.2], [-1.0, 1.1, 0.5, 0.9],
    [0.1, 1.6, 0.9, 0.7], [0.5, 1.95, 0.5, 1.2], [0.45, 1.3, 0.7, -0.5], [1.05, 1.1, 0.8, -1], [1.35, 0.65, 0.6, -0.4],
    [1.2, 1.7, 0.55, 0.6], [-1.4, 0.6, 0.5, 0.3],
  ];
  for (const [x, y, length, tilt] of cracks) {
    parts.push(part([length, 0.05, thickness + 0.02], [x, y, 0], 0x0b1015, tilt),
      part([length * 0.6, 0.02, thickness + 0.03], [x + 0.08, y + 0.1, 0], 0xe8f4fb, tilt + 0.5));
  }
  return parts;
}

function trampolineParts() {
  const red = 0xd93a3a, mat = 0x1d3fa8, steel = 0x9aa4ad;
  const parts = [part([1.44, 0.04, 1.44], [0, 0.25, 0], mat), part([0.4, 0.045, 0.4], [0, 0.251, 0], 0xf2c230)];
  for (const side of [-1, 1]) {
    parts.push(part([1.8, 0.1, 0.18], [0, 0.25, side * 0.81], red), part([0.18, 0.1, 1.44], [side * 0.81, 0.25, 0], red));
    for (const other of [-1, 1]) parts.push(part([0.1, 0.22, 0.1], [side * 0.78, 0.11, other * 0.78], steel));
  }
  return parts;
}

const MODELS = {
  frog_mine: () => frogParts(), c4: () => c4Parts(), instant_wall: () => wallParts(false),
  instant_wall_cracked: () => wallParts(true), trampoline: () => trampolineParts(),
  cow_drop: () => cowParts(), cow_drop_cracked: () => cowParts(true),
  ...UTILITY_MODELS,
};

export function buildGeometry(parts) {
  const pieces = parts.map(({ size, position, color, tilt }) => {
    const geometry = new THREE.BoxGeometry(...size);
    geometry.rotateZ(tilt);
    geometry.translate(...position);
    const tone = new THREE.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([tone.r, tone.g, tone.b], i);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  });
  const merged = mergeGeometries(pieces);
  pieces.forEach((piece) => piece.dispose());
  return merged;
}

const modelGeometry = (world, key) => world._getCachedGeo(`placed_${key}`, () => buildGeometry(MODELS[key]()));

// A face sólida mais próxima diz para que lado a C4 fica colada; sem nenhuma, é o chão.
function findSurfaceNormal(point, colliders) {
  let best = 0.25;
  const normal = new THREE.Vector3(0, 1, 0);
  for (const box of colliders) {
    for (const [axis, other, third] of [['x', 'y', 'z'], ['y', 'x', 'z'], ['z', 'x', 'y']]) {
      const upper = axis.toUpperCase();
      const inFace = [other, third].every((a) =>
        point[a] >= box[`min${a.toUpperCase()}`] && point[a] <= box[`max${a.toUpperCase()}`]);
      if (!inFace) continue;
      for (const [face, sign] of [[box[`min${upper}`], -1], [box[`max${upper}`], 1]]) {
        const gap = (point[axis] - face) * sign;
        if (gap < -0.02 || gap >= best) continue;
        best = gap;
        normal.set(0, 0, 0)[axis] = sign;
      }
    }
  }
  return normal;
}

export function attachPlacedView(world, item, game) {
  if (isLiveItem(item)) return attachLiveView(world, item, game);
  const material = world._getCachedMat('placed', () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const model = item.itemType === 'portal' ? `portal_${assignDoor(game.placed.items, item)}` : item.itemType;
  const mesh = new THREE.Mesh(modelGeometry(world, model), material);
  mesh.position.set(item.x, item.y, item.z);
  mesh.rotation.y = item.yaw;
  if (item.itemType === 'c4') {
    const normal = findSurfaceNormal(item, world.getColliders());
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    mesh.position.addScaledVector(normal, -C4_LIFT);
  }
  world.scene.add(mesh);

  // Alvo dos tiros: fora da cena, para não custar desenho.
  const box = placedBox(item);
  const size = [box.maxX - box.minX, box.maxY - box.minY, box.maxZ - box.minZ];
  const hit = new THREE.Mesh(
    world._getCachedGeo(`placed_hit_${size.map((n) => n.toFixed(2)).join('_')}`, () => new THREE.BoxGeometry(...size)),
    world._getCachedMat('placed_hit', () => new THREE.MeshBasicMaterial({ visible: false })),
  );
  const center = boxCenter(box);
  hit.position.set(center.x, center.y, center.z);
  hit.updateMatrixWorld(true);
  hit.userData.placedId = item.id;
  item.view = { mesh, hit, box, baseY: mesh.position.y };
  if (PLACED_TYPES[item.itemType].solid) world.addPlacedSolid(hit, box);
  else world.addPlacedTarget(item.id, hit, box);
}

export function detachPlacedView(world, item, broken, wilting) {
  if (isLiveItem(item)) return detachLiveView(world, item, broken, wilting);
  const { mesh, hit, box } = item.view;
  world.scene.remove(mesh);
  if (PLACED_TYPES[item.itemType].solid) world.removePlacedSolid(hit, box);
  else world.removePlacedTarget(item.id);
  if (!broken) return;
  const center = boxCenter(box);
  for (const side of [-1, 0, 1]) {
    const point = { x: center.x + (side * (box.maxX - box.minX)) / 3, y: center.y, z: center.z + (side * (box.maxZ - box.minZ)) / 3 };
    world.addImpactSparks(point, null, 0x9fc4d8, 14);
    world.addSmokePuff(point, { color: 0x94a3b8, startScale: 0.6, endScale: 1.6, duration: 0.5 });
  }
}

export function crackPlacedView(world, item) {
  item.view.mesh.geometry = modelGeometry(world, `${item.itemType}_cracked`);
  world.addImpactSparks(boxCenter(item.view.box), null, 0x9fc4d8, 12);
}

// O pulo da Mina antes de explodir.
export function animatePlacedView(item, dt, fuse) {
  if (item.triggerLeft === null) return;
  item.view.hopped = Math.min(fuse, (item.view.hopped ?? 0) + dt);
  item.view.mesh.position.y = item.view.baseY + HOP_HEIGHT * Math.sin((item.view.hopped / fuse) * (Math.PI / 2));
}
