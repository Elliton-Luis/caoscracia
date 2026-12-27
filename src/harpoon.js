// Puxões do Arpão (o rival vem) e do Gancho (quem atira vai). Cada máquina move o próprio jogador.
import { PLAYER } from './config.js';
import { hasLineOfSight } from './physics.js';
import { bodyScaleOf } from './shrink.js';
import { computeEyePoint } from './wall_pierce.js';

const RANGE_SLACK = 1.5;
const PULL_MARGIN = 1.2;
const MIN_REEL_SPEED = 12;
const HOOK_EXTRA_SECONDS = 0.3;
const HOOK_MIN_LIFT = 2.5;
const BODY_HEIGHTS = [PLAYER.HEIGHT / 2, PLAYER.EYE_HEIGHT - 0.1];

export function seesBody(from, target, colliders) {
  return BODY_HEIGHTS.some((height) =>
    hasLineOfSight(from.x, from.y, from.z, target.x, target.y + height * bodyScaleOf(target), target.z, colliders));
}

// No host: sem alcance e vista, o arpão não fere nem puxa.
export function admitHarpoonShot(game, shooterId, config, pellets) {
  const shooter = game.players.get(shooterId);
  return pellets.map((pellet) => {
    const victim = game.players.get(pellet.hitPlayerId);
    if (!victim || !shooter) return pellet;
    const eye = computeEyePoint(shooter);
    const distance = Math.hypot(victim.x - shooter.x, victim.y - shooter.y, victim.z - shooter.z);
    const reaches = distance <= config.maxRange + RANGE_SLACK && !game.world.isShieldedFrom?.(eye, victim) &&
      seesBody(eye, victim, game.world.getColliders());
    return reaches ? pellet : { ...pellet, hitPlayerId: null };
  });
}

export function startHarpoonPull(game, shooterId, victim, weaponId, { stopDistance, duration }) {
  const shooter = game.players.get(shooterId);
  if (!shooter || (victim !== game.localPlayer && !victim.isDummy)) return;
  const gap = { x: shooter.x - victim.x, y: shooter.y - victim.y, z: shooter.z - victim.z };
  const distance = Math.hypot(gap.x, gap.y, gap.z);
  if (distance <= stopDistance) {
    victim.grapple = null;
    return;
  }
  const speed = Math.max(MIN_REEL_SPEED, ((distance - stopDistance) / duration) * PULL_MARGIN);
  victim.grapple = {
    weaponId, shooterId, speed, ttl: duration, stopAt: stopDistance, keepOnGround: true,
    x: shooter.x, y: shooter.y + (PLAYER.HEIGHT / 2) * bodyScaleOf(shooter), z: shooter.z,
  };
  Object.assign(victim, { vx: (gap.x / distance) * speed, vy: (gap.y / distance) * speed, vz: (gap.z / distance) * speed, grounded: false });
  game.party.shoved(victim.id);
}

// Gancho: só superfície prende. Pessoa, projétil ou nada é tiro perdido.
export function startHookPull(player, pellet, config) {
  if (!pellet?.hitNormal || pellet.hitPlayerId || pellet.hitRocketId || pellet.hitGrenadeId) return;
  const { x, y, z } = pellet.hitPoint;
  const gap = { x: x - player.x, y: y - (player.y + (PLAYER.HEIGHT / 2) * bodyScaleOf(player)), z: z - player.z };
  const distance = Math.hypot(gap.x, gap.y, gap.z) || 1;
  const speed = config.hook.pullSpeed;
  player.grapple = {
    weaponId: config.id, hook: true, x, y, z, speed, ttl: distance / speed + HOOK_EXTRA_SECONDS,
    keepOnGround: true, releaseOnJump: true,
  };
  player.vx = (gap.x / distance) * speed;
  player.vy = Math.max(HOOK_MIN_LIFT, (gap.y / distance) * speed);
  player.vz = (gap.z / distance) * speed;
  player.grounded = false;
}

function keepsPull(game, player) {
  const pull = player.grapple;
  if (!player.alive) return false;
  if (pull.hook) return player.weaponId === pull.weaponId;
  const shooter = game.players.get(pull.shooterId);
  if (!shooter?.alive || shooter.weaponId !== pull.weaponId) return false;
  const chest = { x: player.x, y: player.y + (PLAYER.HEIGHT / 2) * bodyScaleOf(player), z: player.z };
  if (game.world.isShieldedFrom?.(chest, shooter) || !seesBody(chest, shooter, game.world.getColliders())) return false;
  Object.assign(pull, { x: shooter.x, y: shooter.y + (PLAYER.HEIGHT / 2) * bodyScaleOf(shooter), z: shooter.z });
  return true;
}

// O puxão da Ventosa não tem `weaponId` e fica como está.
export function stepPulls(game) {
  for (const player of game.players.values()) {
    if (player.grapple?.weaponId && !keepsPull(game, player)) player.grapple = null;
  }
}

export function releasePulls(players) {
  for (const player of players.values()) {
    if (player.grapple?.weaponId) player.grapple = null;
  }
}
