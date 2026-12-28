// O que conta como encostar em algo para o Raio do Caos. O chão não conta.
import { PLAYER } from './config.js';
import { getRampHeightAt } from './physics.js';
import { getRampCeilingOver } from './ramp_solid.js';
import { bodyPhysics } from './shrink.js';

const TOUCH_GAP = 0.15;
// O que dá para subir andando conta como chão.
const STEP_HEIGHT = 0.42;

function touchesBox(body, { RADIUS, HEIGHT }, box) {
  if (box.maxY <= body.y + STEP_HEIGHT || box.minY - (body.y + HEIGHT) > TOUCH_GAP) return false;
  const dx = body.x - Math.max(box.minX, Math.min(box.maxX, body.x));
  const dz = body.z - Math.max(box.minZ, Math.min(box.maxZ, body.z));
  return Math.hypot(dx, dz) <= RADIUS + TOUCH_GAP;
}

function touchesRamp(body, { RADIUS, HEIGHT }, ramp) {
  const x = Math.max(ramp.minX, Math.min(ramp.maxX, body.x));
  const z = Math.max(ramp.minZ, Math.min(ramp.maxZ, body.z));
  const reach = RADIUS + TOUCH_GAP;
  if (Math.hypot(body.x - x, body.z - z) > reach || getRampHeightAt(ramp, x, z) <= body.y + STEP_HEIGHT) return false;
  const ceiling = getRampCeilingOver(ramp, body.x, body.z, reach);
  return ceiling === null || ceiling <= body.y + HEIGHT + TOUCH_GAP;
}

// A borda segura o empurrado em qualquer altura. Quem está além dela, em cima da parede, não conta.
function touchesArenaEdge(body, { RADIUS }, half) {
  const gap = half - Math.max(Math.abs(body.x), Math.abs(body.z));
  return gap >= RADIUS - 0.01 && gap <= RADIUS + TOUCH_GAP;
}

// Encostado em parede, borda, caixa, teto, Muro ou lado de rampa. O chão não conta.
export function isPinned(game, player) {
  const physics = bodyPhysics(game._chaosPhysics ?? PLAYER, player);
  return touchesArenaEdge(player, physics, game.mapData?.size / 2) ||
    game.world.getColliders().some((box) => touchesBox(player, physics, box)) ||
    (game.world.getRamps?.() ?? []).some((ramp) => touchesRamp(player, physics, ramp));
}
