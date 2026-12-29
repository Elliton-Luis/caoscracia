// Luva de Boxe de Mola: o soco arremessa; o host acompanha o voo e confere a batida.
import { isCloakedFromView } from './cloak.js';
import { applyBeamPush, beamDirection, eyeOf, seesVictim } from './chaos_laser.js';
import { isPinned } from './chaos_laser_contact.js';
import { canAffect } from './fight_admit.js';
import { PLAYER, WEAPONS } from './config.js';
import { bodyScaleOf } from './shrink.js';
import { admitStun } from './stun.js';
import { areAllies } from './teams.js';

const PUNCH_SPEED = 32;
const LIFT_SHARE = 0.3;
const FLIGHT_MS = 1500;
const CRASH_STUN_MS = 800;
const WALL_STUN_MS = 500;
const CRASH_DAMAGE = 10;
const BODY_GAP = 0.35;
// Um salto maior que isto entre dois passos do host é teleporte.
const TELEPORT_DISTANCE = 28;

function punchDirection(pellet, shooter, victim) {
  // O ponto é trazido para dentro do corpo: um ponto forjado não escolhe o rumo do arremesso.
  const aim = beamDirection(eyeOf(shooter), pellet.hitPoint, victim);
  if (Math.hypot(aim.x, aim.z) < 0.05) Object.assign(aim, { x: victim.x - shooter.x, z: victim.z - shooter.z });
  const length = Math.hypot(aim.x, aim.y, aim.z) || 1;
  const y = Math.max(LIFT_SHARE, aim.y / length);
  const size = Math.hypot(aim.x / length, y, aim.z / length);
  return { x: aim.x / length / size, y: y / size, z: aim.z / length / size };
}

function launch(game, shooter, victim, pellet, weaponId) {
  const direction = punchDirection(pellet, shooter, victim);
  game._emitOddWeaponEffect({ kind: 'fight_punch', targetId: victim.id, direction });
  (game._beamShoves ??= new Map()).set(victim.id, { attackerId: shooter.id, weaponId, at: game._gameTimeMs });
  (game._punches ??= new Map()).set(victim.id, {
    attackerId: shooter.id, weaponId, until: game._gameTimeMs + FLIGHT_MS,
    isTouching: isPinned(game, victim), last: { x: victim.x, y: victim.y, z: victim.z },
  });
}

// O dano do soco segue o caminho comum; quem não pode ser afetado sai da lista.
export function resolvePunch(game, shooterId, config, pellets) {
  const shooter = game.players.get(shooterId);
  return pellets.map((pellet) => {
    const victim = game.players.get(pellet.hitPlayerId);
    if (!victim) return pellet;
    if (!canAffect(game, shooter, victim, config.maxRange)) return { ...pellet, hitPlayerId: null };
    launch(game, shooter, victim, pellet, config.id);
    return pellet;
  });
}

export function applyPunch(game, { targetId, direction }) {
  const victim = game.players.get(targetId);
  if (!victim?.alive) return;
  game.party.shoved(victim.id);
  game.audio.playMeleeHit(true);
  if (!isCloakedFromView(game, victim)) {
    game.world.addImpactSparks({ x: victim.x, y: victim.y + 1.1 * bodyScaleOf(victim), z: victim.z }, null, 0xef4444, 14);
  }
  // Só a máquina que move o corpo aplica o empurrão.
  if (victim === game.localPlayer || victim.isDummy) applyBeamPush(victim, direction, false, PUNCH_SPEED);
}

function stun(game, player, durationMs, weaponId) {
  if (admitStun(player, game._gameTimeMs, durationMs)) {
    game._emitOddWeaponEffect({ kind: 'stun', targetId: player.id, weaponId, durationMs });
  }
}

function isTouchingBody(a, b) {
  const reach = PLAYER.RADIUS * (bodyScaleOf(a) + bodyScaleOf(b)) + BODY_GAP;
  return Math.hypot(a.x - b.x, a.z - b.z) <= reach &&
    a.y < b.y + PLAYER.HEIGHT * bodyScaleOf(b) && b.y < a.y + PLAYER.HEIGHT * bodyScaleOf(a);
}

function findHitBody(game, flyer, attacker) {
  for (const other of game.players.values()) {
    if (other === flyer || other === attacker || !other.alive || other.spawnProtectionTimer > 0) continue;
    if (areAllies(attacker, other) || !isTouchingBody(flyer, other)) continue;
    if (seesVictim(game, { x: flyer.x, y: flyer.y + 0.9 * bodyScaleOf(flyer), z: flyer.z }, other)) return other;
  }
  return null;
}

function crash(game, punch, flyer, other) {
  for (const player of [flyer, other]) {
    stun(game, player, CRASH_STUN_MS, punch.weaponId);
    game._hostProcessHit(punch.attackerId, player.id, CRASH_DAMAGE, false, false, punch.weaponId);
  }
  if (isCloakedFromView(game, other)) return;
  game.world.addImpactSparks({ x: other.x, y: other.y + 1, z: other.z }, null, WEAPONS[punch.weaponId].tracerColor, 20);
}

// Uma batida por voo: em alguém ou na parede.
function stepPunch(game, punch, flyer) {
  const attacker = game.players.get(punch.attackerId);
  if (!attacker) return true;
  const other = findHitBody(game, flyer, attacker);
  if (other) {
    crash(game, punch, flyer, other);
    return true;
  }
  const isTouching = isPinned(game, flyer);
  const hasHit = isTouching && !punch.isTouching;
  punch.isTouching = isTouching;
  if (hasHit) stun(game, flyer, WALL_STUN_MS, punch.weaponId);
  return hasHit;
}

export function stepPunches(game) {
  for (const [victimId, punch] of game._punches ?? []) {
    const flyer = game.players.get(victimId);
    const jump = flyer && Math.hypot(flyer.x - punch.last.x, flyer.y - punch.last.y, flyer.z - punch.last.z);
    if (!flyer?.alive || game._matchEnded || game._gameTimeMs > punch.until || jump > TELEPORT_DISTANCE) {
      game._punches.delete(victimId);
      continue;
    }
    punch.last = { x: flyer.x, y: flyer.y, z: flyer.z };
    if (stepPunch(game, punch, flyer)) game._punches.delete(victimId);
  }
}
