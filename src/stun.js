// Atordoamento (Taser): o host decide, com imunidade depois de cada choque.
import { isSliding } from './banana_peel.js';
const STUN_IMMUNITY_MS = 2000;
const MAX_STUN_MS = 2000;
const SPARK_INTERVAL_MS = 140;

export function isStunned(player, nowMs) {
  return (player?.oddStatus?.stun ?? 0) > nowMs;
}

// Atordoado ou sapo: não usa utilitária nem aparelho.
export function handsBusy(player, nowMs) {
  return isStunned(player, nowMs) || Boolean(player?.oddStatus?.frog);
}

// O susto também impede os golpes e os tiros, mas não o movimento.
export function cannotAttack(player, nowMs) {
  return handsBusy(player, nowMs) || isSliding(player, nowMs) || (player?.oddStatus?.startle ?? 0) > nowMs;
}

export function admitStun(victim, nowMs, durationMs) {
  if ((victim.oddStatus.stunImmuneUntil ?? 0) > nowMs) return false;
  victim.oddStatus.stunImmuneUntil = nowMs + durationMs + STUN_IMMUNITY_MS;
  return true;
}

export function applyStun(player, nowMs, durationMs) {
  player.oddStatus.stun = nowMs + Math.max(0, Math.min(MAX_STUN_MS, Number(durationMs) || 0));
}

export function freezeInput(moveInput) {
  Object.assign(moveInput, { moveX: 0, moveZ: 0, jump: false, manualJump: false, sprint: false, fire: false });
}

export function sparkStunnedPlayers(players, localPlayer, nowMs, world) {
  for (const player of players) {
    if (player === localPlayer || !player.alive || player.cloakInvisible || !isStunned(player, nowMs)) continue;
    if (nowMs < (player.oddStatus.nextStunSparkAt ?? 0)) continue;
    player.oddStatus.nextStunSparkAt = nowMs + SPARK_INTERVAL_MS;
    world.addImpactSparks({ x: player.x, y: player.y + 0.5 + Math.random(), z: player.z }, null, 0x7dd3fc, 5);
  }
}
