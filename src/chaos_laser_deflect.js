// O raio e a rajada não explodem o que voa: jogam na direção deles, e a posse passa a quem jogou de volta.
import { eyeOf } from './chaos_laser.js';
import { startLaserFlight } from './laser_flight.js';
import { hasLineOfSight } from './physics.js';
import { PLACED_TYPES } from './placed_item_shapes.js';
import { doesSegmentCrossRamp } from './ramp_solid.js';
import { applyUtilityPushes } from './grenade_shots.js';
import { isCarried } from './sticky.js';
import { cannotAttack } from './stun.js';

const DEFLECT_SPEED = 35;
// O convidado vê o objeto atrasado em relação ao host.
const HIT_GAP = 10;
const RANGE_SLACK = 4;
const ITEM_LIFT = 6;

const isFinitePoint = (p) => [p?.x, p?.y, p?.z].every(Number.isFinite);

export function directionTo(from, to) {
  const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z;
  const length = Math.hypot(x, y, z) || 1;
  return { x: x / length, y: y / length, z: z / length, length };
}

export function isClear(game, from, to) {
  if (game.world.isShielded?.(from, to)) return false;
  if (!hasLineOfSight(from.x, from.y, from.z, to.x, to.y, to.z, game.world.getColliders())) return false;
  return !(game.world.getRamps?.() ?? []).some((ramp) => doesSegmentCrossRamp(from.x, from.y, from.z, to.x, to.y, to.z, ramp));
}

// Faca e disco não são foguete: o disco some se o dono troca de arma.
export const isRocket = (rocket) => Boolean(rocket) && !rocket.knife && !rocket.disc;
export const isLoose = (grenade) => Boolean(grenade) && !isCarried(grenade);
export const isMoving = (item) => Boolean(item && PLACED_TYPES[item.itemType].moves);

// No host: manda a nova velocidade e o novo dono para todas as máquinas.
export function deflect(game, shooter, group, thing, direction) {
  const speed = group === 'rocket' ? Math.max(DEFLECT_SPEED, thing.speed) : DEFLECT_SPEED;
  const state = { x: thing.x, y: thing.y, z: thing.z,
    vx: direction.x * speed, vy: direction.y * speed, vz: direction.z * speed };
  if (group === 'item') {
    Object.assign(thing, { vx: state.vx, vy: Math.max(state.vy, ITEM_LIFT), vz: state.vz, grounded: false });
    // Os mesmos passos curtos de quem o raio empurra, sem o passo dela frear.
    startLaserFlight(thing, true);
  }
  game._emitOddWeaponEffect({ kind: 'beam_deflect', group, id: thing.id, ownerId: shooter.id,
    ownerDeaths: shooter.deaths, ...state });
}

function turnRocket(world, { id, ownerId, ownerDeaths, x, y, z, vx, vy, vz }) {
  const rocket = world.rockets.get(id);
  if (!rocket) return;
  Object.assign(rocket, { x, y, z, gravity: 0, shooterId: ownerId, ownerDeaths });
  world.redirectProjectile(rocket, vx, vy, vz);
  const speed = Math.hypot(vx, vy, vz) || 1;
  Object.assign(rocket, { speed, dx: vx / speed, dy: vy / speed, dz: vz / speed });
  rocket.group.position.set(x, y, z);
}

// Em todas as máquinas. O pavio e a idade não mudam: o prazo não reinicia.
export function applyBeamDeflect(game, msg) {
  if (!isFinitePoint(msg) || ![msg.vx, msg.vy, msg.vz].every(Number.isFinite)) return;
  if (msg.group === 'rocket') turnRocket(game.world, msg);
  if (msg.group === 'grenade') {
    applyUtilityPushes(game.world.grenades, [msg]);
    const grenade = game.world.grenades.get(msg.id);
    if (grenade) Object.assign(grenade, { shooterId: msg.ownerId, ownerId: msg.ownerId });
  }
  const item = msg.group === 'item' ? game.placed.items.get(msg.id) : null;
  if (item) item.ownerId = msg.ownerId;
}

function findTarget(game, pellet) {
  const rocket = game.world.rockets.get(pellet.hitRocketId);
  if (isRocket(rocket)) return ['rocket', rocket];
  const grenade = game.world.grenades.get(pellet.hitGrenadeId);
  if (isLoose(grenade)) return ['grenade', grenade];
  const item = game.placed.items.get(pellet.hitPlacedId);
  return isMoving(item) ? ['item', item] : null;
}

const canAct = (game, shooter) => Boolean(shooter?.alive) && !game._matchEnded && !game.coup.blocksActions &&
  !cannotAttack(shooter, game._gameTimeMs);

// No host: desvia o que o pulso tocou. Devolve os acertos que ainda podem ferir.
export function deflectPulse(game, shooterId, cfg, pellets) {
  const shooter = game.players.get(shooterId);
  const [pellet] = pellets;
  const target = pellet && canAct(game, shooter) ? findTarget(game, pellet) : null;
  if (!target) return pellets;
  const [group, thing] = target;
  const from = pellet.beamFrom ?? eyeOf(shooter);
  const gap = directionTo(pellet.hitPoint, thing).length;
  const reach = directionTo(from, thing).length;
  if (gap <= HIT_GAP && reach <= cfg.maxRange + RANGE_SLACK && isClear(game, from, thing)) {
    deflect(game, shooter, group, thing, directionTo(from, pellet.hitPoint));
  }
  // A utilitária que anda é empurrada e não se fere.
  return group === 'item' ? [] : pellets;
}

// No host: desvia tudo o que voa ou anda dentro do cone da rajada.
export function deflectCone(game, shooter, isInCone) {
  const eye = eyeOf(shooter);
  const groups = [['rocket', game.world.rockets, isRocket], ['grenade', game.world.grenades, isLoose],
    ['item', game.placed.items, isMoving]];
  for (const [group, things, isTarget] of groups) {
    for (const thing of [...things.values()]) {
      if (isTarget(thing) && isInCone(thing) && isClear(game, eye, thing)) {
        deflect(game, shooter, group, thing, directionTo(eye, thing));
      }
    }
  }
}
