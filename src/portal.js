// Portal: a primeira porta é azul, a segunda é laranja, e quem entra numa sai pela outra.
import { coversPoint, protectedPoints } from './cow_drop.js';
import { GRENADES } from './config.js';
import { hasLineOfSight } from './physics.js';
import { placedBox, PLACED_TYPES } from './placed_item_shapes.js';
import { isSafeSpot, setUtilityCooldown, warpPlayer } from './utility_warp.js';

const LINK_SECONDS = 15;
const HALF_WIDTH = 0.6;
const HALF_DEPTH = 0.45;
const HEIGHT_REACH = 1.2;
const EXIT_GAP = 0.9;
const EXIT_SPEED = 4;
const WAIT_MS = 800;
// Parede mais perto que isto não pode ficar de frente para a porta.
const FRONT_CLEAR = 1;
// Só conta como parede o sólido que ocupa a parte de baixo da porta.
const BODY_LOW = 0.1;
const BODY_HIGH = 1;
// Folga para o toque de lado não contar como toque em cima.
const TOP_REACH = 0.1;
const COLORS = { blue: 0x38bdf8, orange: 0xfb923c };

const ownDoors = (items, ownerId) => [...items.values()].filter((item) => item.itemType === 'portal' && item.ownerId === ownerId);

const ownPortal = (placed, ownerId, door) => ownDoors(placed.items, ownerId).find((item) => item.door === door);

// A cor sai da ordem de criação, igual em todas as máquinas: a primeira é azul.
export function assignDoor(items, item) {
  item.door ??= ownDoors(items, item.ownerId).some((other) => other !== item && other.door === 'blue') ? 'orange' : 'blue';
  return item.door;
}

const frontOf = (portal) => ({ x: -Math.sin(portal.yaw), z: -Math.cos(portal.yaw) });

const pendingOf = (game) => (game._portalPending ??= new Map());

function hasClearFront(game, point, yaw) {
  const front = frontOf({ yaw });
  const x = point.x + front.x * FRONT_CLEAR, z = point.z + front.z * FRONT_CLEAR;
  const half = game.mapData.size / 2;
  return Math.abs(x) < half && Math.abs(z) < half &&
    hasLineOfSight(point.x, point.y + 0.9, point.z, x, point.y + 0.9, z, game.world.getColliders());
}

// Em cima de um sólido, a porta nasce no topo; o colisor vale mesmo sem malha.
function supportUnder(colliders, spot, contactY) {
  const tops = colliders.filter((box) => box.maxY <= contactY + 0.05 &&
    spot.x > box.minX - TOP_REACH && spot.x < box.maxX + TOP_REACH &&
    spot.z > box.minZ - TOP_REACH && spot.z < box.maxZ + TOP_REACH).map((box) => box.maxY);
  return Math.max(spot.y, ...tops);
}

const blocks = (box, spot) => {
  const door = placedBox({ itemType: 'portal', ...spot, yaw: 0 });
  return box.maxY > spot.y + BODY_LOW && box.minY < spot.y + BODY_HIGH &&
    door.maxX > box.minX && door.minX < box.maxX && door.maxZ > box.minZ && door.minZ < box.maxZ;
};

// Sai pela face mais próxima, que é a batida.
function pushOut(box, spot) {
  const { half } = PLACED_TYPES.portal;
  const exits = [['x', box.minX - half], ['x', box.maxX + half], ['z', box.minZ - half], ['z', box.maxZ + half]];
  const [axis, value] = exits.sort((a, b) => Math.abs(a[1] - spot[a[0]]) - Math.abs(b[1] - spot[b[0]]))[0];
  spot[axis] = value;
}

// O lugar da porta, fora de qualquer sólido; sem lugar, nada.
function doorSpot(game, ground, contact) {
  const colliders = game.world.getColliders();
  const spot = { ...ground };
  spot.y = supportUnder(colliders, spot, contact.y);
  for (let pass = 0; pass < 3; pass++) {
    const box = colliders.find((other) => blocks(other, spot));
    if (!box) return spot;
    pushOut(box, spot);
  }
  const buried = colliders.some((box) => box.maxY > spot.y + BODY_LOW && box.minY < spot.y + BODY_HIGH &&
    spot.x > box.minX && spot.x < box.maxX && spot.z > box.minZ && spot.z < box.maxZ);
  return buried ? null : spot;
}

const openYaw = (game, point, wanted) =>
  [0, Math.PI, Math.PI / 2, -Math.PI / 2].map((turn) => wanted + turn).find((yaw) => hasClearFront(game, point, yaw)) ?? wanted;

// No host: a porta arremessada assentou.
export function placePortal(placed, thrown, contact) {
  const { game } = placed;
  const { ownerId } = thrown;
  const point = doorSpot(game, thrown.point, contact);
  const item = { ...thrown, point: point ?? thrown.point };
  // A frente olha de volta para quem jogou, salvo se der numa parede.
  const yaw = openYaw(game, item.point, item.yaw + Math.PI);
  if (!point || coversPoint(placedBox({ itemType: 'portal', ...point, yaw }), protectedPoints(game))) {
    if (!ownPortal(placed, ownerId, 'blue')) setUtilityCooldown(game, ownerId, 'portal', 0);
    return;
  }
  const blue = ownPortal(placed, ownerId, 'blue');
  if (blue && !ownPortal(placed, ownerId, 'orange')) {
    pendingOf(game).delete(ownerId);
    placed.create({ ...item, yaw });
    const orange = placed.items.get(item.id);
    if (!orange) return;
    // O prazo do par conta do segundo arremesso, como a recarga.
    const age = (game._gameTimeMs - item.thrownAt) / 1000;
    for (const door of [blue, orange]) Object.assign(door, { age, linked: true });
  } else {
    for (const old of ownDoors(placed.items, ownerId)) placed.remove(old.id);
    placed.create({ ...item, yaw });
    pendingOf(game).set(ownerId, item.id);
    // A segunda porta não espera a recarga.
    setUtilityCooldown(game, ownerId, 'portal', 0);
  }
  game.audio.playSweep({ from: 180, to: 700, seconds: 0.5, type: 'triangle', position: point });
}

function isInside(portal, player) {
  const front = frontOf(portal);
  const dx = player.x - portal.x, dz = player.z - portal.z;
  return Math.abs(dx * front.x + dz * front.z) <= HALF_DEPTH && Math.abs(dx * front.z - dz * front.x) <= HALF_WIDTH &&
    Math.abs(player.y - portal.y) <= HEIGHT_REACH;
}

function sendThrough(game, player, exit) {
  const front = frontOf(exit);
  const landing = { x: exit.x + front.x * EXIT_GAP, y: exit.y, z: exit.z + front.z * EXIT_GAP };
  if (!isSafeSpot(game, landing, player)) return;
  player.portalReadyAt = game._gameTimeMs + WAIT_MS;
  const speed = Math.max(EXIT_SPEED, Math.hypot(player.vx || 0, player.vz || 0));
  warpPlayer(game, player, landing, { x: front.x * speed, z: front.z * speed }, COLORS[exit.door]);
}

export function stepPortal(placed, item) {
  if (!item.linked) {
    if (item.age >= LINK_SECONDS) placed.remove(item.id);
    return;
  }
  const other = ownPortal(placed, item.ownerId, item.door === 'blue' ? 'orange' : 'blue');
  // Quebrar uma porta tira as duas.
  if (!other) return placed.remove(item.id);
  const { game } = placed;
  for (const player of game.players.values()) {
    if (player.alive && !(player.portalReadyAt > game._gameTimeMs) && isInside(item, player)) sendThrough(game, player, other);
  }
}

// A primeira porta que some sem a segunda começa a recarga.
export function stepPendingPortals(game) {
  for (const [ownerId, id] of pendingOf(game)) {
    if (game.placed.items.has(id)) continue;
    pendingOf(game).delete(ownerId);
    if (game.players.get(ownerId)?.alive) setUtilityCooldown(game, ownerId, 'portal', GRENADES.portal.cooldown);
  }
}

export const clearPortals = (game) => pendingOf(game).clear();
