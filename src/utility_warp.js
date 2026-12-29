// Teleporte das utilitárias: o host escolhe o lugar e todas as máquinas movem o corpo na mesma hora.
import { PLAYER } from './config.js';
import { isCloakedFromView } from './cloak.js';
import { endLaserFlight } from './laser_flight.js';
import { isOverHole } from './physics.js';
import { isFreeSpot } from './placed_items_bodies.js';
import { bodyScaleOf } from './shrink.js';

const PLACED_COOLDOWN_SHARE = 900;

// Sem parede, objeto sólido, buraco nem fora do mapa.
export function isSafeSpot(game, spot, body) {
  const scale = bodyScaleOf(body);
  if (spot.y < -0.1) return false;
  if (isOverHole(game.mapData.groundHoles, spot.x, spot.z) && game.world.getGroundBelow(spot).y <= 0.1) return false;
  return isFreeSpot(spot, game.world.getColliders(), game.mapData.size / 2, PLAYER.RADIUS * scale, PLAYER.HEIGHT * scale);
}

// No host: o número do teleporte faz o host recusar a posição antiga que ainda chega.
export function warpPlayer(game, player, landing, velocity, color) {
  game._warpSeq = (game._warpSeq ?? 0) + 1;
  game._emitOddWeaponEffect({ kind: 'fight_warp', id: `warp-${Math.round(game._gameTimeMs)}-${game._warpSeq}`,
    targetId: player.id, from: { x: player.x, y: player.y, z: player.z }, landing, velocity, color });
}

export function applyWarp(game, { id, targetId, from, landing, velocity, color }) {
  const player = game.players.get(targetId);
  if (!player?.alive) return;
  player.warpId = id;
  game.party.teleported(player.id);
  endLaserFlight(player);
  Object.assign(player, { x: landing.x, y: landing.y, z: landing.z, vx: velocity.x, vy: 0, vz: velocity.z, grounded: false });
  game.interpolator.clearPlayer(player.id);
  player.syncVisuals();
  if (player === game.localPlayer) game._syncCamera(true);
  // O som e o vento entregariam o lugar de quem está camuflado.
  if (isCloakedFromView(game, player)) return;
  game.audio.playSweep({ from: 320, to: 1200, seconds: 0.3, position: landing });
  game.world.addWindBurst?.(from, 1.5, color);
  game.world.addWindBurst?.(landing, 1.5, color);
}

// No host: acerta a recarga de quem jogou, na tela dele e na conferência do convidado.
export function setUtilityCooldown(game, playerId, utility, seconds) {
  const player = game.players.get(playerId);
  if (seconds > 0) player?.nextPlacedAt?.set(utility, game._gameTimeMs + seconds * PLACED_COOLDOWN_SHARE);
  else player?.nextPlacedAt?.delete(utility);
  game._emitOddWeaponEffect({ kind: 'fight_cooldown', targetId: playerId, utility, seconds });
}

export function applyUtilityCooldown(game, { targetId, utility, seconds }) {
  if (targetId !== game.localPlayer?.id || !Number.isFinite(seconds)) return;
  game._grenadeCooldowns[utility] = Math.max(0, seconds);
  game.ui.updateGrenadeCooldowns(game._grenadeCooldowns, Boolean(game._chaosEffects.infiniteAmmo));
}
