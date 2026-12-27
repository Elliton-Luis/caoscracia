// Galinha-Bomba: o host a move pela rota do Caçador e manda a posição; o convidado a acompanha.
import { PLAYER } from './config.js';
import { bodyScaleOf } from './shrink.js';
import { HunterNavigation } from './hunter_navigation.js';
import { MSG } from './network/protocol.js';
import { hasLineOfSight, stepPlayerPhysics } from './physics.js';
import { PLACED_TYPES, placedBox } from './placed_item_shapes.js';
import { explodeItem } from './placed_items_damage.js';
import { areAllies } from './teams.js';

const CHICKEN_PHYSICS = {
  ...PLAYER, HEIGHT: 0.7, RADIUS: 0.3, MOVE_SPEED: 7, JUMP_SPEED_BOOST: 1, GROUND_ACCEL: 28,
};
const TRIGGER_REACH = 1.3;
const HEIGHT_REACH = 1.5;
const SEND_INTERVAL = 0.1;
const REPLAN_SECONDS = 0.4;
const ORBIT_RADIUS = 2;
const VOID_HEIGHT = -4;
const WAYPOINT_REACH = 0.4;

const findRivals = (game, item) => {
  const owner = game.players.get(item.ownerId);
  return [...game.players.values()].filter((p) => p.alive && p.id !== item.ownerId && !areAllies(owner, p));
};

const measure = (item, player) => Math.hypot(player.x - item.x, player.y - item.y, player.z - item.z);

export const findNearestRival = (game, item) =>
  findRivals(game, item).sort((a, b) => measure(item, a) - measure(item, b))[0];

export function explodeChicken(placed, item, attackerId = item.ownerId) {
  placed.remove(item.id);
  explodeItem(placed, item, attackerId, { x: item.x, y: item.y + 0.35, z: item.z });
}

function findNavigation(placed) {
  const { world, mapData } = placed.game;
  const colliders = world.getColliders();
  if (placed.navigation?.colliders !== colliders) {
    placed.navigation = new HunterNavigation(colliders, world.getRamps(), mapData.size / 2 - 0.4,
      mapData.groundHoles, mapData.hunterNodes);
  }
  return placed.navigation;
}

// A busca avança um passo por quadro; sem rota pronta, corre direto e a física a segura na parede.
function findNextPoint(placed, item, goal, dt) {
  const navigation = findNavigation(placed);
  item.brain ??= { route: [], search: null, replanIn: 0 };
  const brain = item.brain;
  if (brain.navigation !== navigation) Object.assign(brain, { navigation, search: null, route: [] });
  if (navigation.canGoStraight(item, goal)) {
    Object.assign(brain, { search: null, route: [] });
    return goal;
  }
  brain.replanIn -= dt;
  if (!brain.search && item.grounded && brain.replanIn <= 0) {
    brain.search = navigation.plan({ x: item.x, y: item.y, z: item.z }, goal);
    brain.replanIn = REPLAN_SECONDS;
    brain.queuedAt = placed.searchCount = (placed.searchCount ?? 0) + 1;
  }
  while (brain.route.length &&
      Math.hypot(item.x - brain.route[0].x, item.y - brain.route[0].y, item.z - brain.route[0].z) < WAYPOINT_REACH) {
    brain.route.shift();
  }
  return brain.route[0] ?? goal;
}

// Uma busca avança por passo do jogo, em rodízio: a que terminar volta para o fim da fila.
export function advanceRouteSearch(placed) {
  let next = null;
  for (const item of placed.items.values()) {
    if (item.brain?.search && !(next?.brain.queuedAt <= item.brain.queuedAt)) next = item;
  }
  const result = next?.brain.search.next();
  if (!result?.done) return;
  next.brain.route = next.brain.navigation.dropPassed(next, result.value);
  next.brain.search = null;
}

function findOrbitPoint(item) {
  const angle = item.age * 2.4;
  return { x: item.home.x + Math.cos(angle) * ORBIT_RADIUS, y: item.home.y, z: item.home.z + Math.sin(angle) * ORBIT_RADIUS };
}

function walk(placed, item, goal, dt) {
  const { game } = placed;
  const next = findNextPoint(placed, item, goal, dt);
  const dx = next.x - item.x, dz = next.z - item.z;
  const moving = Math.hypot(dx, dz) > 0.05;
  if (moving) item.yaw = Math.atan2(-dx, -dz);
  const jump = moving && item.grounded && findNavigation(placed).shouldJump(item, dx, dz);
  const before = { x: item.x, y: item.y + 0.35, z: item.z };
  item.momentum = 0;
  const { groundHoles, waterZones, size } = game.mapData;
  stepPlayerPhysics(item, { moveX: 0, moveZ: moving ? 1 : 0, jump, speedMult: 1 }, game.world.getColliders(), dt,
    CHICKEN_PHYSICS, game.world.getRamps(), { groundHoles, waterZones });
  const half = size / 2 - CHICKEN_PHYSICS.RADIUS;
  item.x = Math.max(-half, Math.min(half, item.x));
  item.z = Math.max(-half, Math.min(half, item.z));
  if (game.world.findShellCrossing(before, { x: item.x, y: item.y + 0.35, z: item.z })) {
    Object.assign(item, { x: before.x, z: before.z, vx: 0, vz: 0 });
  }
  placed.moveBody(item, CHICKEN_PHYSICS.RADIUS, CHICKEN_PHYSICS.HEIGHT);
}

function isInReach(game, item, player) {
  if (Math.hypot(player.x - item.x, player.z - item.z) > TRIGGER_REACH || Math.abs(player.y - item.y) > HEIGHT_REACH) return false;
  const from = { x: item.x, y: item.y + 0.35, z: item.z };
  return !game.world.isShieldedFrom(from, player) &&
    hasLineOfSight(from.x, from.y, from.z, player.x, player.y + 0.9 * bodyScaleOf(player), player.z, game.world.getColliders());
}

function sendPosition(placed, item, dt) {
  item.sendIn = (item.sendIn ?? 0) - dt;
  if (item.sendIn > 0) return;
  item.sendIn = SEND_INTERVAL;
  const { id, x, y, z, yaw } = item;
  placed.game.net.broadcastEvent({ type: MSG.PLACED_MOVE, id, point: { x, y, z }, yaw });
}

export function stepChicken(placed, item, dt) {
  const { game } = placed;
  if (item.age >= PLACED_TYPES[item.itemType].lifetime) return explodeChicken(placed, item);
  item.home ??= { x: item.x, y: item.y, z: item.z };
  Object.assign(item, { vx: item.vx ?? 0, vy: item.vy ?? 0, vz: item.vz ?? 0, grounded: item.grounded ?? true });
  const target = findNearestRival(game, item);
  const goal = target ? { x: target.x, y: Math.max(0, target.y), z: target.z } : findOrbitPoint(item);
  walk(placed, item, goal, dt);
  if (item.y < VOID_HEIGHT) return placed.remove(item.id);
  if (findRivals(game, item).some((player) => isInReach(game, item, player))) return explodeChicken(placed, item);
  sendPosition(placed, item, dt);
}

export function receiveChickenMove(item, { point, yaw }) {
  if ([point?.x, point?.y, point?.z, yaw].every(Number.isFinite)) item.target = { ...point, yaw };
}

// Acompanha o host e cacareja mais rápido perto do alvo.
export function followChicken(placed, item, dt) {
  const { game } = placed;
  if (item.target) {
    const blend = Math.min(1, dt * 14);
    for (const axis of ['x', 'y', 'z']) item[axis] += (item.target[axis] - item[axis]) * blend;
    item.yaw = item.target.yaw;
  }
  game.world.movePlacedTarget(item.id, placedBox(item));
  item.cluckIn = (item.cluckIn ?? 0) - dt;
  if (item.cluckIn > 0) return;
  const target = findNearestRival(game, item);
  item.cluckIn = Math.max(0.14, Math.min(0.9, (target ? measure(item, target) : 20) * 0.07));
  game.audio.playChickenCluck?.({ x: item.x, y: item.y, z: item.z });
}
