// Regras do host a cada passo: duração, Mina de Sapo e Muro à espera de lugar.
import { advanceRouteSearch, stepChicken } from './chicken.js';
import { PLAYER } from './config.js';
import { landCow } from './cow_drop.js';
import { MSG } from './network/protocol.js';
import { hasLineOfSight } from './physics.js';
import { stepUtilityItem } from './utility_items.js';
import { bodyTouchesBox, PLACED_TYPES, placedBox } from './placed_item_shapes.js';
import { explodeItem } from './placed_items_damage.js';
import { bodyScaleOf } from './shrink.js';
import { areAllies } from './teams.js';

export const MINE_FUSE = 0.35;
export const WALL_WAIT_SECONDS = 2;
const MINE_ARM_SECONDS = 1;
const MINE_REACH = 2.2;
const MINE_HEIGHT_REACH = 1.5;
const WALL_CLEARANCE = 0.25;

export function stepMinesAndWalls(placed, dt) {
  for (const item of [...placed.items.values()]) stepItem(placed, item, dt);
  advanceRouteSearch(placed);
  for (const waiting of [...placed.pending]) {
    waiting.wait -= dt;
    const { item } = waiting;
    const free = isSpotFree(placed.game, placedBox({ itemType: item.itemType, ...item.point, yaw: item.yaw }));
    if (!free && waiting.wait > 0) continue;
    placed.pending = placed.pending.filter((other) => other !== waiting);
    if (free) placed.create(item);
  }
  checkRemoteBodies(placed);
}

// O convidado sem saída não remove nada: o host vê a posição dele e tira o Muro. A cópia não o move.
function checkRemoteBodies(placed) {
  for (const player of placed.game.players.values()) {
    if (!player.alive || player.isLocal || player.isDummy) continue;
    const { x, y, z, oddStatus } = player;
    placed.moveBody({ x, y, z, vx: 0, vy: 0, vz: 0, oddStatus });
  }
}

function stepItem(placed, item, dt) {
  // Uma explosão neste mesmo passo pode já ter removido o objeto.
  if (!placed.items.has(item.id)) return;
  item.age += dt;
  stepUtilityItem(placed, item, dt);
  if (!placed.items.has(item.id)) return;
  if (PLACED_TYPES[item.itemType].moves) {
    stepChicken(placed, item, dt);
  } else if (item.triggerLeft !== null) {
    item.triggerLeft -= dt;
    if (item.triggerLeft > 0) return;
    placed.remove(item.id);
    explodeItem(placed, item, item.ownerId, { x: item.x, y: item.y + 1, z: item.z });
  } else if (item.itemType === 'cow_fall' && item.age >= PLACED_TYPES.cow_fall.lifetime) {
    landCow(placed, item);
  } else if (item.age >= PLACED_TYPES[item.itemType].lifetime) {
    placed.remove(item.id);
  } else if (item.itemType === 'frog_mine' && item.age >= MINE_ARM_SECONDS && findMineTarget(placed.game, item)) {
    item.triggerLeft = MINE_FUSE;
    placed.game.net.broadcastEvent({ type: MSG.PLACED_TRIGGER, id: item.id });
  }
}

function findMineTarget(game, mine) {
  const owner = game.players.get(mine.ownerId);
  const colliders = game.world.getColliders();
  return [...game.players.values()].find((player) => {
    if (!player.alive || player.id === mine.ownerId || areAllies(owner, player)) return false;
    const centerY = player.y + 0.9 * bodyScaleOf(player);
    return Math.hypot(player.x - mine.x, player.z - mine.z) <= MINE_REACH &&
      Math.abs(centerY - mine.y) <= MINE_HEIGHT_REACH &&
      !game.world.isShieldedFrom({ x: mine.x, y: mine.y + 0.3, z: mine.z }, player) &&
      hasLineOfSight(mine.x, mine.y + 0.3, mine.z, player.x, centerY, player.z, colliders);
  });
}

export function isSpotFree(game, box) {
  const bodies = [...game.players.values()].filter((player) => player.alive);
  if (game.world.hunter) bodies.push(game.world.hunter);
  return !bodies.some((body) => bodyTouchesBox(body, box, PLAYER.RADIUS + WALL_CLEARANCE, PLAYER.HEIGHT));
}
