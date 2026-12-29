// O tanque do Aspirador: o que entra, o que sai cuspido e o que cai na morte. Só o host guarda o conteúdo.
import { GRENADES, WEAPONS } from './config.js';
import { startLaserFlight } from './laser_flight.js';
import { PLACED_TYPES } from './placed_item_shapes.js';

export const TANK_LIMIT = 5;
const MIN_TIME_LEFT = 0.6;
const SPIT_SPEED = 30;
const DROP_SPEED = 0.3;
const RESUCK_DELAY_MS = 600;
const MIN_SPIT_MS = 150;

const tanks = (game) => (game._vacuumTanks ??= new Map());

export const tankOf = (game, playerId) => tanks(game).get(playerId);

export function openTank(game, player) {
  const found = tanks(game).get(player.id);
  if (found) return found;
  const tank = { items: [], deaths: player.deaths, position: { x: player.x, y: player.y, z: player.z } };
  tanks(game).set(player.id, tank);
  return tank;
}

export function announceTank(game, playerId) {
  game._emitOddWeaponEffect({ kind: 'fight_tank', targetId: playerId, count: tankOf(game, playerId)?.items.length ?? 0 });
}

function describe(game, group, thing) {
  if (group === 'rocket') {
    const { weaponId, splashRadius, damage } = thing;
    return { group, weaponId, splashRadius, damage, left: (thing.maxAge ?? 3.5) - thing.age };
  }
  if (group === 'grenade') {
    const { grenadeType, color, directImpactDamage, weaponId } = thing;
    return { group, grenadeType, color, directImpactDamage, weaponId, left: thing.fuse };
  }
  return { group, itemType: thing.itemType, health: thing.health, left: PLACED_TYPES[thing.itemType].lifetime - thing.age };
}

// Sai do mundo na mesma hora: outro aspirador já não o encontra.
export function storeThing(game, player, group, thing) {
  openTank(game, player).items.push(describe(game, group, thing));
  if (group === 'item') game.placed.remove(thing.id);
  else {
    const point = { x: thing.x, y: thing.y, z: thing.z };
    game._emitOddWeaponEffect({ kind: 'fight_take', removed: [{ id: thing.id, group, point }] });
  }
  announceTank(game, player.id);
}

// Em todas as máquinas: foguete e granada voltam ao mundo com o tempo que restava.
export function spawnStored(game, { id, ownerId, ownerDeaths, object, origin, direction, speed }) {
  const left = Math.max(MIN_TIME_LEFT, object.left);
  if (object.group === 'grenade') {
    game.world.spawnGrenade({ ...object, id, shooterId: ownerId, origin, fuse: left,
      velocity: { x: direction.x * speed, y: direction.y * speed, z: direction.z * speed },
      color: object.color ?? GRENADES[object.grenadeType]?.color });
    const grenade = game.world.grenades.get(id);
    if (grenade) Object.assign(grenade, { ownerId, noSuckUntil: game._gameTimeMs + RESUCK_DELAY_MS });
    return;
  }
  const cfg = WEAPONS[object.weaponId];
  const rocket = game.world.spawnRocket({ ...object, id, shooterId: ownerId, ownerDeaths, origin, direction, speed,
    gravity: 0 }) ?? game.world.rockets.get(id);
  if (!rocket) return;
  Object.assign(rocket, { maxAge: Math.min(left, cfg?.projectileLifetime ?? 3.5), noSuckUntil: game._gameTimeMs + RESUCK_DELAY_MS });
}

// A utilitária viva é objeto do host: os convidados a recebem pelo aviso de colocação.
function releaseItem(game, ownerId, id, object, origin, velocity) {
  const point = { x: origin.x, y: origin.y, z: origin.z };
  game.placed.create({ id, itemType: object.itemType, ownerId, point, yaw: 0 });
  const item = game.placed.items.get(id);
  if (!item) return;
  const lifetime = PLACED_TYPES[object.itemType].lifetime;
  Object.assign(item, { health: object.health, age: lifetime - Math.max(MIN_TIME_LEFT, object.left),
    vx: velocity.x, vy: velocity.y, vz: velocity.z, grounded: false, noSuckUntil: game._gameTimeMs + RESUCK_DELAY_MS });
  startLaserFlight(item, true);
}

function release(game, owner, object, origin, direction, speed) {
  const id = `vac-${owner.id}-${(game._vacuumSeq = (game._vacuumSeq ?? 0) + 1)}`;
  if (object.group === 'item') {
    const velocity = { x: direction.x * speed, y: direction.y * speed, z: direction.z * speed };
    releaseItem(game, owner.id, id, object, origin, velocity);
    return;
  }
  game._emitOddWeaponEffect({ kind: 'fight_spit', id, ownerId: owner.id, ownerDeaths: owner.deaths,
    object, origin, direction, speed });
}

// O convidado manda o pedido: sem intervalo, ele esvaziaria o tanque num instante.
export function admitSpit(game, playerId) {
  const spitAt = (game._spitAt ??= new Map());
  const age = game._gameTimeMs - (spitAt.get(playerId) ?? -Infinity);
  // Idade negativa: o relógio recomeçou numa partida nova.
  if (age >= 0 && age < MIN_SPIT_MS) return false;
  spitAt.set(playerId, game._gameTimeMs);
  return true;
}

// Último que entrou, primeiro que sai.
export function spitLast(game, player, origin, direction) {
  const object = tankOf(game, player.id)?.items.pop();
  if (!object) return false;
  release(game, player, object, origin, direction, SPIT_SPEED);
  announceTank(game, player.id);
  return true;
}

function dropAll(game, player, tank) {
  const { x, y, z } = tank.position;
  tank.items.forEach((object, index) => {
    const angle = (index / TANK_LIMIT) * Math.PI * 2;
    const spot = { x: x + Math.cos(angle) * 0.4, y: y + 0.9, z: z + Math.sin(angle) * 0.4 };
    release(game, player, object, spot, { x: 0, y: -1, z: 0 }, DROP_SPEED);
  });
}

// No host: quem morre derruba o que guardava; quem sai leva junto.
export function stepTanks(game) {
  for (const [playerId, tank] of tanks(game)) {
    const player = game.players.get(playerId);
    if (player?.alive && player.deaths === tank.deaths) {
      Object.assign(tank.position, { x: player.x, y: player.y, z: player.z });
      continue;
    }
    tanks(game).delete(playerId);
    if (!player || game._matchEnded) continue;
    dropAll(game, player, tank);
    game._emitOddWeaponEffect({ kind: 'fight_tank', targetId: playerId, count: 0 });
  }
}

export const clearTanks = (game) => tanks(game).clear();
