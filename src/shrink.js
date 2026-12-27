// Encolhimento (Pistola Encolhedora): o host decide o acerto; cada tela cresce o alvo quando há espaço.
import { PLAYER } from './config.js';
import { isStuckUnderRamp } from './ramp_solid.js';

const SHRINK_SCALE = 0.5;
const SHRINK_DAMAGE_MULT = 1.5;
const MAX_SHRINK_MS = 5000;
const STEP_HEIGHT = 0.42;
const SKIN = 0.01;
const ESCAPE_DIRECTIONS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

export const isShrunk = (player) => Boolean(player?.oddStatus?.shrink);

export const bodyScaleOf = (player) => (isShrunk(player) ? SHRINK_SCALE : 1);

export function bodyPhysics(physics, player) {
  if (!isShrunk(player)) return physics;
  return {
    ...physics,
    HEIGHT: physics.HEIGHT * SHRINK_SCALE,
    EYE_HEIGHT: physics.EYE_HEIGHT * SHRINK_SCALE,
    CROUCH_EYE_HEIGHT: physics.CROUCH_EYE_HEIGHT * SHRINK_SCALE,
    RADIUS: physics.RADIUS * SHRINK_SCALE,
  };
}

export function applyShrink(game, player, durationMs) {
  const duration = Math.max(0, Math.min(MAX_SHRINK_MS, Number(durationMs) || 0));
  player.oddStatus.shrink = { until: game._gameTimeMs + duration };
}

export function shrunkDamage(damage, attacker, victim, weapon) {
  if (!isShrunk(victim) || attacker === victim || !weapon || weapon.melee) return damage;
  return Math.round(damage * SHRINK_DAMAGE_MULT);
}

// Quem entra no meio recebe o tempo que falta. Preso sob um teto, o tempo já acabou e vale o mínimo.
export function shrinkSnapshot(game, player) {
  if (!isShrunk(player)) return {};
  return { shrinkMs: Math.max(1, player.oddStatus.shrink.until - game._gameTimeMs) };
}

function fits(x, y, z, { RADIUS, HEIGHT }, colliders, ramps) {
  const reach = (RADIUS - SKIN) ** 2;
  const blocked = colliders.some((box) => {
    if (box.maxY <= y + STEP_HEIGHT || box.minY >= y + HEIGHT - SKIN) return false;
    const dx = x - Math.max(box.minX, Math.min(box.maxX, x));
    const dz = z - Math.max(box.minZ, Math.min(box.maxZ, z));
    return dx * dx + dz * dz < reach;
  });
  return !blocked && !ramps.some((ramp) => isStuckUnderRamp(ramp, x, y, z, RADIUS - SKIN, HEIGHT));
}

// Encostado na parede, o corpo normal cabe um pouco ao lado; sob teto baixo não cabe em lugar nenhum.
function findRoomToGrow(game, player) {
  const physics = game._chaosPhysics ?? PLAYER;
  const nudge = physics.RADIUS * (1 - SHRINK_SCALE);
  const colliders = game.world.getColliders?.() ?? [];
  const ramps = game.world.getRamps?.() ?? [];
  for (const [dx, dz] of ESCAPE_DIRECTIONS) {
    const spot = { x: player.x + dx * nudge, z: player.z + dz * nudge };
    if (fits(spot.x, player.y, spot.z, physics, colliders, ramps)) return spot;
  }
  return null;
}

export function stepShrink(game) {
  for (const player of game.players.values()) {
    if (!isShrunk(player) || !player.alive || game._gameTimeMs < player.oddStatus.shrink.until) continue;
    const spot = findRoomToGrow(game, player);
    if (!spot) continue;
    delete player.oddStatus.shrink;
    // Só a máquina que move o corpo ajusta a posição.
    if (player === game.localPlayer || player.isDummy) Object.assign(player, spot);
  }
}
