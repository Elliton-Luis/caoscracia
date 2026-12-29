// Pistola Sapo: o host transforma o rival; o tamanho e a volta ficam com as regras de tamanho (shrink.js).
import { isCloakedFromView } from './cloak.js';
import { canAffect } from './fight_admit.js';
import { applyFrog, isFrog } from './shrink.js';

const CROAK_GAP_MS = 130;

const isImmune = (victim, now) => (victim.oddStatus.frogImmuneUntil ?? 0) > now;

export function resolveFrogShot(game, shooterId, config, pellets) {
  const shooter = game.players.get(shooterId);
  for (const pellet of pellets) {
    const victim = game.players.get(pellet.hitPlayerId);
    if (!victim || isFrog(victim) || isImmune(victim, game._gameTimeMs)) continue;
    if (!canAffect(game, shooter, victim, config.maxRange)) continue;
    game._emitOddWeaponEffect({ kind: 'fight_frog', targetId: victim.id, durationMs: config.frogDuration * 1000 });
  }
  // A arma não fere: o acerto não segue para o dano.
  return pellets.map((pellet) => ({ ...pellet, hitPlayerId: null }));
}

function croak(game, player) {
  const source = player === game.localPlayer ? null : { x: player.x, y: player.y + 0.4, z: player.z };
  game.audio.playBounce(source);
  setTimeout(() => game.audio.playBounce(source), CROAK_GAP_MS);
}

export function showFrog(game, { targetId, durationMs }) {
  const player = game.players.get(targetId);
  if (!player?.alive) return;
  applyFrog(game, player, durationMs);
  player.umbrellaOpen = false;
  if (player === game.localPlayer) {
    game.weapon.cancelQueuedShot();
    game._pendingBurst = null;
    game._setScoped(false);
  }
  if (!isCloakedFromView(game, player)) {
    game.world.addSmokePuff?.({ x: player.x, y: player.y + 0.6, z: player.z },
      { color: 0x4ade80, startScale: 0.6, endScale: 1.8, duration: 0.5, maxOpacity: 0.8, vy: 0.8 });
  }
  croak(game, player);
}

export function updateFrogHud(game) {
  const local = game.localPlayer;
  const frog = local?.alive && isFrog(local);
  game.ui.setFrog?.(frog ? Math.max(0, local.oddStatus.frog.until - game._gameTimeMs) / 1000 : null);
}
