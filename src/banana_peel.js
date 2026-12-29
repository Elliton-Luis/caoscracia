// Casca de Banana: o host vê quem pisa; a máquina que move o corpo faz o deslize.
const REACH = 0.6;
const HEIGHT_REACH = 0.45;
const SLIDE_MS = 1500;
const SLIDE_SPEED = 9;
// Abaixo disto a pessoa conta como parada: o rumo sai do olhar.
const MOVING_SPEED = 0.3;

export const isSliding = (player, nowMs) => (player?.oddStatus?.banana?.until ?? 0) > nowMs;

export function stepBanana(placed, item, areAllies) {
  const { game } = placed;
  const owner = game.players.get(item.ownerId);
  const victim = [...game.players.values()].find((player) => player.alive && player.id !== item.ownerId &&
    !areAllies(owner, player) && !isSliding(player, game._gameTimeMs) &&
    Math.hypot(player.x - item.x, player.z - item.z) <= REACH && Math.abs(player.y - item.y) <= HEIGHT_REACH);
  if (!victim) return;
  placed.remove(item.id);
  game._emitOddWeaponEffect({ kind: 'fight_banana', targetId: victim.id });
}

export function applyBananaSlip(game, { targetId }) {
  const player = game.players.get(targetId);
  if (!player?.alive) return;
  player.oddStatus.banana = { until: game._gameTimeMs + SLIDE_MS, velocity: null };
  if (player === game.localPlayer) game.weapon.cancelQueuedShot?.();
  if (player !== game.localPlayer && player.cloakInvisible) return;
  game.audio.playSweep({ from: 900, to: 180, seconds: 0.45, type: 'triangle', position: player });
}

function headingOf(player) {
  const speed = Math.hypot(player.vx, player.vz);
  const forward = speed > MOVING_SPEED
    ? { x: player.vx / speed, z: player.vz / speed }
    : { x: -Math.sin(player.yaw || 0), z: -Math.cos(player.yaw || 0) };
  const slide = Math.max(SLIDE_SPEED, speed);
  return { x: forward.x * slide, z: forward.z * slide };
}

// O rumo é o que a pessoa tinha ao pisar; as teclas não o mudam.
export function applySlide(game, body, input) {
  const slip = body.oddStatus?.banana;
  if (!slip || slip.until <= game._gameTimeMs) return;
  slip.velocity ??= headingOf(body);
  Object.assign(input, { moveX: 0, moveZ: 0, jump: false, manualJump: false, sprint: false, fire: false,
    pullX: slip.velocity.x, pullZ: slip.velocity.z });
  body.vx = slip.velocity.x;
  body.vz = slip.velocity.z;
}
