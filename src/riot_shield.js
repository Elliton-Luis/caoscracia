// Escudo de Choque: o host decide o que o escudo para e quem a investida acerta.
import { PLAYER, WEAPONS } from './config.js';
import { getRampHeightAt, hasLineOfSight } from './physics.js';
import { bodyScaleOf } from './shrink.js';
import { areAllies } from './teams.js';
import { computeEyePoint, computeHitTarget, isClearBouncePath } from './wall_pierce.js';

const CHARGE_HIT_REACH = 2.1;
const CHARGE_STOP_REACH = 1.7;
const CHARGE_HEIGHT_REACH = 1.4;
const CHARGE_RANGE_SLACK = 1.5;
// Cobre o atraso entre o aviso do golpe e as posições do convidado.
const CHARGE_WINDOW_MS = 700;
const CHARGE_FRONT_COS = 0.75;
const CHEST_HEIGHT = 0.9;
// Distância máxima entre um quique e a superfície em que ele bateu.
const SURFACE_GAP = 0.15;

function shieldState(game, player, stats) {
  const state = (player.oddStatus.shield ??= { health: stats.health, brokenUntil: 0 });
  if (state.brokenUntil && game._gameTimeMs >= state.brokenUntil) {
    Object.assign(state, { health: stats.health, brokenUntil: 0 });
  }
  return state;
}

// Cosseno entre a frente do jogador e o ponto, no plano do chão.
function facingCos(player, point) {
  const dx = point.x - player.x;
  const dz = point.z - player.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-3) return -1;
  return (-Math.sin(player.yaw) * dx - Math.cos(player.yaw) * dz) / length;
}

// No host: verdadeiro quando o escudo está na frente do tiro que chega de `source`.
export function canStopShot(game, attackerId, victim, source) {
  const stats = WEAPONS[victim?.weaponId]?.riotShield;
  const attacker = game.players.get(attackerId);
  if (!stats || !source || !victim.alive || victim.spawnProtectionTimer > 0) return false;
  if (!attacker || attacker === victim || areAllies(attacker, victim)) return false;
  const state = shieldState(game, victim, stats);
  return !state.brokenUntil && facingCos(victim, source) >= Math.cos((stats.arcDegrees / 2) * (Math.PI / 180));
}

// O dano que passa da vida do escudo se perde junto com ele.
export function damageShield(game, victim, damage) {
  const stats = WEAPONS[victim.weaponId].riotShield;
  const state = shieldState(game, victim, stats);
  state.health = Math.max(0, state.health - damage);
  game._emitOddWeaponEffect({
    kind: 'shield', targetId: victim.id, weaponId: victim.weaponId,
    shieldHealth: state.health, durationMs: state.health > 0 ? 0 : stats.brokenSeconds * 1000,
  });
}

export function absorbsShot(game, attackerId, victim, damage, source) {
  if (!canStopShot(game, attackerId, victim, source)) return false;
  damageShield(game, victim, damage);
  return true;
}

function isOnSurface(point, colliders) {
  if (Math.abs(point.y) <= SURFACE_GAP) return true;
  const isNearBox = colliders.some((box) => ['x', 'y', 'z'].every((axis) => {
    const [min, max] = [box[`min${axis.toUpperCase()}`], box[`max${axis.toUpperCase()}`]];
    return point[axis] >= min - SURFACE_GAP && point[axis] <= max + SURFACE_GAP;
  }));
  return isNearBox || Boolean(colliders.ramps?.some((ramp) => point.x >= ramp.minX - SURFACE_GAP &&
    point.x <= ramp.maxX + SURFACE_GAP && point.z >= ramp.minZ - SURFACE_GAP && point.z <= ramp.maxZ + SURFACE_GAP &&
    point.y <= getRampHeightAt(ramp, point.x, point.z) + SURFACE_GAP));
}

// De onde o chumbo chega. Os quiques vêm do convidado: sem conferir, vale a posição do atirador.
export function shotSource(game, shooterId, pellet, victim) {
  const shooter = game.players.get(shooterId);
  const bounces = pellet.bouncePoints;
  if (!shooter || !victim || !bounces?.length) return shooter;
  const colliders = game.world.getColliders();
  const target = computeHitTarget(pellet.hitPoint ?? victim, victim, colliders);
  const isTrusted = bounces.every((point) => [point?.x, point?.y, point?.z].every(Number.isFinite) &&
      isOnSurface(point, colliders)) &&
    isClearBouncePath([computeEyePoint(shooter), ...bounces, target], colliders);
  return isTrusted ? bounces.at(-1) : shooter;
}

export function applyShieldHit(game, player, { shieldHealth, durationMs, weaponId }) {
  const stats = WEAPONS[weaponId]?.riotShield;
  if (!stats) return;
  player.oddStatus.shield = {
    health: shieldHealth, brokenUntil: durationMs > 0 ? game._gameTimeMs + durationMs : 0,
  };
  const front = { x: player.x - Math.sin(player.yaw) * 0.55, y: player.y + 1.05, z: player.z - Math.cos(player.yaw) * 0.55 };
  game.world.addImpactSparks(front, null, 0xfde047, durationMs > 0 ? 22 : 7);
}

// Investida do próprio jogador: um puxão curto para a frente, que a parede encerra.
export function startShieldCharge(game, cfg) {
  const local = game.localPlayer;
  const { range, duration } = cfg.skill;
  local.grapple = {
    weaponId: cfg.id, hook: true, charge: true, keepOnGround: true, stopAt: 0.05, ttl: duration, speed: range / duration,
    x: local.x - Math.sin(local.yaw) * range,
    y: local.y + (game._chaosPhysics ?? PLAYER).HEIGHT / 2,
    z: local.z - Math.cos(local.yaw) * range,
  };
}

export function armShieldCharge(game, attacker, cfg) {
  (game._shieldCharges ??= new Map()).set(attacker.id, {
    cfg, until: game._gameTimeMs + CHARGE_WINDOW_MS, from: { x: attacker.x, z: attacker.z },
  });
}

function stopCharge(player) {
  if (!player.grapple?.charge) return;
  player.grapple = null;
  player.vx = player.vz = 0;
}

function findRivalAhead(game, attacker, reach) {
  let best = null;
  let bestDistance = reach;
  for (const rival of game.players.values()) {
    if (rival === attacker || !rival.alive || areAllies(attacker, rival)) continue;
    const distance = Math.hypot(rival.x - attacker.x, rival.z - attacker.z);
    if (distance > bestDistance || Math.abs(rival.y - attacker.y) > CHARGE_HEIGHT_REACH) continue;
    if (facingCos(attacker, rival) < CHARGE_FRONT_COS) continue;
    if (!hasLineOfSight(attacker.x, attacker.y + CHEST_HEIGHT * bodyScaleOf(attacker), attacker.z,
      rival.x, rival.y + CHEST_HEIGHT * 0.5 * bodyScaleOf(rival), rival.z, game.world.getColliders())) continue;
    best = rival;
    bestDistance = distance;
  }
  return best;
}

function hitWithCharge(game, attacker, target, cfg) {
  if (!game._hostProcessHit(attacker.id, target.id, cfg.skill.damage, false, false, cfg.id) || !target.alive) return;
  const dx = target.x - attacker.x;
  const dz = target.z - attacker.z;
  const length = Math.hypot(dx, dz) || 1;
  game._hostWeaponEffect({
    kind: 'spring', playerId: target.id, to: { x: target.x, y: target.y + CHEST_HEIGHT, z: target.z },
    vx: (dx / length) * cfg.skill.push, vz: (dz / length) * cfg.skill.push,
  });
}

function stepArmedCharges(game) {
  for (const [attackerId, { cfg, until, from }] of game._shieldCharges ?? []) {
    const attacker = game.players.get(attackerId);
    const travelled = attacker ? Math.hypot(attacker.x - from.x, attacker.z - from.z) : Infinity;
    if (!attacker?.alive || attacker.weaponId !== cfg.id || game._gameTimeMs > until ||
        travelled > cfg.skill.range + CHARGE_RANGE_SLACK) {
      game._shieldCharges.delete(attackerId);
      continue;
    }
    const target = findRivalAhead(game, attacker, CHARGE_HIT_REACH);
    if (!target) continue;
    game._shieldCharges.delete(attackerId);
    if (attacker === game.localPlayer) stopCharge(attacker);
    hitWithCharge(game, attacker, target, cfg);
  }
}

function showShieldStatus(game, local) {
  const stats = WEAPONS[local?.weaponId]?.riotShield;
  if (!stats || !local.alive) {
    game.ui.setShieldStatus(null);
    return;
  }
  const state = shieldState(game, local, stats);
  game.ui.setShieldStatus({
    ratio: state.health / stats.health, health: Math.ceil(state.health),
    brokenMs: state.brokenUntil ? state.brokenUntil - game._gameTimeMs : 0,
  });
}

export function stepRiotShield(game) {
  const local = game.localPlayer;
  if (local?.grapple?.charge && findRivalAhead(game, local, CHARGE_STOP_REACH)) {
    stopCharge(local);
  }
  if (game.isHost) stepArmedCharges(game);
  showShieldStatus(game, local);
}

export function clearShieldCharges(game) {
  game._shieldCharges?.clear();
}
