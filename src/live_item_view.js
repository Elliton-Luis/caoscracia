// Modelos da Bolha, do Boneco de Posto e da Galinha-Bomba.
import * as THREE from 'three';
import { BUBBLE_RADIUS } from './bubble_shell.js';
import { MATCH } from './config.js';
import { animateCowFall, buildCowFall } from './cow_model.js';
import { hasLineOfSight } from './physics.js';
import { boxCenter, placedBox } from './placed_item_shapes.js';
import { buildGeometry } from './placed_items_view.js';
import { Player } from './player.js';

const WILT_SECONDS = 0.7;
const LIVE_TYPES = new Set(['bubble', 'decoy', 'chicken_bomb', 'cow_fall']);

export const isLiveItem = (item) => LIVE_TYPES.has(item.itemType);

const part = (size, position, color, tilt = 0) => ({ size, position, color, tilt });

// A frente é -Z, como nos jogadores.
function chickenParts() {
  const white = 0xf8f8f2, shade = 0xd9d9cf, red = 0xe11d2a, orange = 0xf59e0b, black = 0x111111;
  const parts = [
    part([0.34, 0.27, 0.42], [0, 0.34, 0.04], white), part([0.28, 0.1, 0.32], [0, 0.19, 0.04], shade),
    part([0.18, 0.24, 0.16], [0, 0.53, -0.17], white), part([0.21, 0.18, 0.2], [0, 0.68, -0.2], white),
    part([0.05, 0.08, 0.07], [0, 0.81, -0.24], red), part([0.05, 0.11, 0.07], [0, 0.82, -0.17], red),
    part([0.05, 0.07, 0.06], [0, 0.8, -0.11], red), part([0.09, 0.05, 0.12], [0, 0.67, -0.35], orange),
    part([0.06, 0.09, 0.04], [0, 0.6, -0.31], red), part([0.26, 0.2, 0.08], [0, 0.49, 0.26], white),
    part([0.18, 0.18, 0.07], [0, 0.6, 0.31], shade), part([0.08, 0.14, 0.06], [0, 0.69, 0.33], white),
    // Banana de dinamite nas costas, com o pavio aceso.
    part([0.12, 0.11, 0.28], [0, 0.52, 0.06], 0xb91c1c), part([0.13, 0.12, 0.04], [0, 0.52, 0.06], black),
    part([0.02, 0.11, 0.02], [0, 0.62, 0.14], 0x44403c), part([0.06, 0.06, 0.06], [0, 0.69, 0.14], 0xfde047),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      part([0.012, 0.045, 0.045], [side * 0.11, 0.71, -0.23], black),
      part([0.06, 0.19, 0.3], [side * 0.2, 0.36, 0.06], shade),
      part([0.045, 0.19, 0.045], [side * 0.09, 0.1, 0.03], orange),
      part([0.12, 0.03, 0.16], [side * 0.09, 0.015, -0.03], orange),
    );
  }
  return parts;
}

function buildChicken(world) {
  const material = world._getCachedMat('placed', () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  return new THREE.Mesh(world._getCachedGeo('placed_chicken', () => buildGeometry(chickenParts())), material);
}

function buildBubble(world) {
  const geometry = world._getCachedGeo('placed_bubble', () =>
    new THREE.SphereGeometry(BUBBLE_RADIUS, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2));
  const material = (key, options) => world._getCachedMat(key, () => new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, ...options,
  }));
  const dome = new THREE.Mesh(geometry, material('bubble_skin', { color: 0x7dd3fc, opacity: 0.2 }));
  dome.add(new THREE.Mesh(geometry, material('bubble_lines', { color: 0xe0f2fe, opacity: 0.22, wireframe: true })));
  return dome;
}

// Corpo igual ao do dono, fora de `players`: não conta como jogador.
function buildDecoy(item, game) {
  const owner = game.players.get(item.ownerId);
  const body = new Player({
    id: item.id, name: owner?.name ?? '', appearance: owner?.appearance, skinId: owner?.skinId,
    weaponId: owner?.weaponId ?? MATCH.DEFAULT_WEAPON,
  });
  if (body.spotMarker) body.spotMarker.visible = false;
  if (body.nameTag) body.nameTag.visible = false;
  return body;
}

function buildHitTarget(world, item) {
  const box = placedBox(item);
  const size = [box.maxX - box.minX, box.maxY - box.minY, box.maxZ - box.minZ];
  const hit = new THREE.Mesh(
    world._getCachedGeo(`placed_hit_${size.map((n) => n.toFixed(2)).join('_')}`, () => new THREE.BoxGeometry(...size)),
    world._getCachedMat('placed_hit', () => new THREE.MeshBasicMaterial({ visible: false })),
  );
  // A Galinha anda: o tiro diz em qual delas acertou.
  if (item.itemType === 'chicken_bomb') {
    hit.userData.placedId = item.id;
  }
  const center = boxCenter(box);
  hit.position.set(center.x, center.y, center.z);
  hit.updateMatrixWorld(true);
  world.addPlacedTarget(item.id, hit, box);
  return { hit, box };
}

const MESHES = { bubble: buildBubble, chicken_bomb: buildChicken, cow_fall: buildCowFall };

export function attachLiveView(world, item, game) {
  const body = item.itemType === 'decoy' ? buildDecoy(item, game) : null;
  const mesh = body?.meshGroup ?? MESHES[item.itemType](world, item, game);
  mesh.position.set(item.x, item.y, item.z);
  mesh.rotation.y = item.yaw;
  world.scene.add(mesh);
  item.view = { mesh, body };
  if (item.itemType === 'bubble') world.addBubble(item.id, { x: item.x, y: item.y, z: item.z });
  else if (item.itemType !== 'cow_fall') Object.assign(item.view, buildHitTarget(world, item));
}

function disposeView(world, { mesh, body }) {
  world.scene.remove(mesh);
  body?.disposeVisuals();
}

export function detachLiveView(world, item, broken, wilting) {
  if (item.itemType === 'bubble') world.removeBubble(item.id);
  else world.removePlacedTarget(item.id);
  const center = { x: item.x, y: item.y + 0.5, z: item.z };
  if (item.itemType === 'chicken_bomb') world.addImpactSparks(center, null, 0xf8fafc, 10);
  const { view } = item;
  if (!broken || item.itemType !== 'decoy') return disposeView(world, view);
  view.body.nameTag && (view.body.nameTag.visible = false);
  wilting?.push({ view, left: WILT_SECONDS, dispose: () => disposeView(world, view) });
}

function swayDecoy(game, item) {
  const { body, mesh } = item.view;
  const time = item.age;
  mesh.rotation.z = Math.sin(time * 2.3) * 0.09;
  mesh.rotation.x = Math.sin(time * 1.6) * 0.05;
  if (body.leftArmPivot) body.leftArmPivot.rotation.x = Math.sin(time * 3.1) * 0.3;
  showDecoyMarkers(game, item);
}

// Nome e marcador de rival como os de um jogador, só à vista: sem eles o Boneco se entregaria de longe.
function showDecoyMarkers(game, item) {
  const { body } = item.view;
  const camera = game.camera?.position;
  if (!camera) return;
  const headY = item.y + 1.56;
  const inSight = hasLineOfSight(camera.x, camera.y, camera.z, item.x, headY, item.z, game.world.getColliders());
  if (body.nameTag) body.nameTag.visible = inSight;
  const local = game.localPlayer;
  const owner = game.players.get(item.ownerId);
  if (!body.spotMarker) return;
  body.spotMarker.visible = inSight && owner?.teamId == null && local?.id !== item.ownerId;
  const distance = Math.hypot(item.x - camera.x, headY - camera.y, item.z - camera.z);
  const fovFactor = Math.tan(THREE.MathUtils.degToRad((game.camera.fov || 75) / 2));
  const size = Math.max(0.38, Math.min(4.2, distance * fovFactor * 0.055));
  body.spotMarker.scale.set(size, size, 1);
  body.spotMarker.position.y = 2.38 + Math.min(1.8, size * 0.55);
}

export function stepLiveViews(placed, dt) {
  const { game } = placed;
  for (const item of placed.items.values()) {
    if (!isLiveItem(item)) continue;
    // A idade do convidado serve só para a animação.
    if (!game.isHost) item.age += dt;
    if (item.itemType === 'decoy') swayDecoy(game, item);
    if (item.itemType === 'cow_fall') animateCowFall(game, item);
    if (item.itemType !== 'chicken_bomb') continue;
    const running = Math.abs(Math.sin(item.age * 16));
    item.view.mesh.position.set(item.x, item.y + running * 0.09, item.z);
    item.view.mesh.rotation.set(0, item.yaw, Math.sin(item.age * 16) * 0.12);
  }
  for (const ghost of [...placed.wilting]) {
    ghost.left -= dt;
    const share = Math.max(0, ghost.left / WILT_SECONDS);
    ghost.view.mesh.scale.set(1, 0.08 + share * 0.92, 1);
    ghost.view.mesh.rotation.z = (1 - share) * 0.9;
    if (ghost.left > 0) continue;
    ghost.dispose();
    placed.wilting.splice(placed.wilting.indexOf(ghost), 1);
  }
}

export function listDecoyShadows(items) {
  return [...items.values()].filter((item) => item.itemType === 'decoy')
    .map(({ x, y, z }) => ({ x, y, z, alive: true, grounded: true }));
}
