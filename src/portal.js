// Portal: a primeira porta é azul, a segunda é laranja, e quem entra numa sai pela outra.
import { coversPoint, protectedPoints } from './cow_drop.js';
import { GRENADES } from './config.js';
import { placedBox } from './placed_item_shapes.js';
import { isSafeSpot, setUtilityCooldown, warpPlayer } from './utility_warp.js';

const LINK_SECONDS = 15;
const HALF_WIDTH = 0.6;
const HALF_DEPTH = 0.45;
const HEIGHT_REACH = 1.2;
const EXIT_GAP = 0.9;
const EXIT_SPEED = 4;
const WAIT_MS = 800;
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

// No host: a porta arremessada assentou.
export function placePortal(placed, item) {
  const { game } = placed;
  const { ownerId, point } = item;
  // A frente olha de volta para quem jogou.
  const yaw = item.yaw + Math.PI;
  if (coversPoint(placedBox({ itemType: 'portal', ...point, yaw }), protectedPoints(game))) {
    if (!ownPortal(placed, ownerId, 'blue')) setUtilityCooldown(game, ownerId, 'portal', 0);
    return;
  }
  const blue = ownPortal(placed, ownerId, 'blue');
  if (blue && !ownPortal(placed, ownerId, 'orange')) {
    pendingOf(game).delete(ownerId);
    placed.create({ ...item, yaw });
    const orange = placed.items.get(item.id);
    if (!orange) return;
    Object.assign(blue, { age: 0, linked: true });
    orange.linked = true;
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
