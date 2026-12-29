// Quem as armas que mudam a luta podem afetar. Só o host decide.
import { eyeOf } from './chaos_laser.js';
import { seesBody } from './harpoon.js';
import { canStopShot } from './riot_shield.js';
import { cannotAttack } from './stun.js';
import { areAllies } from './teams.js';

// O convidado vê o alvo atrasado em relação ao host.
const RANGE_SLACK = 1.5;

export const canUseFightWeapon = (game, shooter) => Boolean(shooter?.alive) && !game._matchEnded &&
  !game.coup.blocksActions && !cannotAttack(shooter, game._gameTimeMs);

export function canAffect(game, shooter, victim, range) {
  if (!shooter || !victim?.alive || victim === shooter || areAllies(shooter, victim)) return false;
  if (victim.spawnProtectionTimer > 0) return false;
  const eye = eyeOf(shooter);
  const distance = Math.hypot(victim.x - shooter.x, victim.y - shooter.y, victim.z - shooter.z);
  return distance <= range + RANGE_SLACK && !game.world.isShieldedFrom?.(eye, victim) &&
    seesBody(eye, victim, game.world.getColliders()) && !canStopShot(game, shooter.id, victim, shooter);
}
