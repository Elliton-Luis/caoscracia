// Modelos da Vaca de Paraquedas: a vaca, o paraquedas e o círculo de aviso.
import * as THREE from 'three';
import { mooAt } from './cow_drop.js';
import { PLACED_TYPES } from './placed_item_shapes.js';
import { buildGeometry } from './placed_items_view.js';

const DROP_HEIGHT = 14;
const WARNING_RADIUS = 1.4;
const SECOND_MOO = 1.3;

const part = (size, position, color, tilt = 0) => ({ size, position, color, tilt });

// O comprimento segue X, como a largura da caixa sólida.
export function cowParts(cracked = false) {
  const white = 0xf4f1ea, black = 0x1c1c1c, pink = 0xf2a0ad, horn = 0xd9c48f;
  const parts = [
    part([1.6, 0.8, 1.02], [0.12, 0.85, 0], white), part([1.5, 0.1, 0.9], [0.12, 1.3, 0], white),
    part([0.5, 0.56, 0.62], [-0.83, 1.05, 0], white), part([0.14, 0.26, 0.5], [-1.03, 0.9, 0], pink),
    part([0.44, 0.14, 0.42], [0.35, 0.39, 0], pink), part([0.07, 0.6, 0.07], [0.98, 0.9, 0], white, 0.25),
    part([0.11, 0.16, 0.11], [1.05, 0.55, 0], black),
    part([0.52, 0.42, 1.04], [-0.2, 0.95, 0], black), part([0.36, 0.3, 1.04], [0.62, 0.72, 0], black),
    part([0.5, 0.11, 0.5], [0.45, 1.305, 0.1], black),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      part([0.02, 0.1, 0.09], [-1.09, 1.16, side * 0.17], black), part([0.02, 0.06, 0.08], [-1.11, 0.9, side * 0.13], black),
      part([0.09, 0.2, 0.09], [-0.8, 1.42, side * 0.2], horn), part([0.12, 0.1, 0.24], [-0.74, 1.2, side * 0.42], black),
    );
    for (const x of [-0.5, 0.74]) {
      parts.push(part([0.24, 0.4, 0.24], [x, 0.3, side * 0.32], white), part([0.26, 0.12, 0.26], [x, 0.06, side * 0.32], black));
    }
  }
  if (!cracked) return parts;
  // Ataduras e machucados: a vida passou da metade.
  for (const [x, y, tilt] of [[-0.45, 0.9, 0.7], [0.15, 1.05, -0.6], [0.5, 0.85, 0.5]]) {
    parts.push(part([0.55, 0.13, 1.07], [x, y, 0], horn, tilt), part([0.3, 0.05, 1.08], [x + 0.1, y - 0.2, 0], 0x9f1d1d, -tilt));
  }
  return parts;
}

function parachuteParts() {
  const cord = 0x3f3f46;
  const parts = [];
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    parts.push(part([0.04, 1.9, 0.04], [x * 0.95, 2.2, z * 0.45], cord, -x * 0.35));
  }
  return parts;
}

function buildCanopy(world) {
  const canopy = new THREE.Group();
  const geometry = world._getCachedGeo('cow_canopy', () =>
    new THREE.SphereGeometry(1.7, 8, 4, 0, Math.PI / 4, 0, Math.PI / 2.4));
  for (let i = 0; i < 8; i++) {
    const material = world._getCachedMat(`cow_canopy_${i % 2}`, () =>
      new THREE.MeshLambertMaterial({ color: i % 2 ? 0xffffff : 0xdc2626, side: THREE.DoubleSide, flatShading: true }));
    const slice = new THREE.Mesh(geometry, material);
    slice.rotation.y = (i * Math.PI) / 4;
    canopy.add(slice);
  }
  canopy.position.y = 2.2;
  return canopy;
}

function buildWarning(world) {
  const material = (key, opacity) => world._getCachedMat(key, () => new THREE.MeshBasicMaterial({
    color: 0xef4444, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide,
  }));
  const disc = new THREE.Mesh(world._getCachedGeo('cow_disc', () => new THREE.CircleGeometry(WARNING_RADIUS, 32)),
    material('cow_disc', 0.28));
  disc.add(new THREE.Mesh(world._getCachedGeo('cow_ring', () => new THREE.RingGeometry(WARNING_RADIUS - 0.14, WARNING_RADIUS, 32)),
    material('cow_ring', 0.95)));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.04;
  return disc;
}

export function buildCowFall(world, item, game) {
  const material = world._getCachedMat('placed', () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const falling = new THREE.Group();
  falling.name = 'falling';
  falling.add(new THREE.Mesh(world._getCachedGeo('placed_cow_drop', () => buildGeometry(cowParts())), material),
    new THREE.Mesh(world._getCachedGeo('cow_cords', () => buildGeometry(parachuteParts())), material), buildCanopy(world));
  falling.position.y = DROP_HEIGHT;
  const group = new THREE.Group();
  const warning = buildWarning(world);
  warning.name = 'warning';
  group.add(falling, warning);
  mooAt(game, item);
  return group;
}

export function animateCowFall(game, item) {
  const { mesh } = item.view;
  const share = Math.min(1, item.age / PLACED_TYPES.cow_fall.lifetime);
  const falling = mesh.getObjectByName('falling');
  falling.position.y = DROP_HEIGHT * (1 - share);
  falling.rotation.z = Math.sin(item.age * 3) * 0.08;
  mesh.getObjectByName('warning').scale.setScalar(1 + Math.sin(item.age * 12) * 0.07);
  if (item.view.moos || item.age < SECOND_MOO) return;
  item.view.moos = 1;
  mooAt(game, item);
}
