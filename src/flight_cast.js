// Primeira superfície no trecho de um voo que quica: parede, chão, teto, rampa ou objeto sólido.
import { isOverHole } from './physics.js';
import { OUTSIDE_PLANES } from './ramp_solid.js';

const FLOOR_GAP = 0.1;
const AXES = ['x', 'y', 'z'];

export const along = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });

function enterBox(box, from, to) {
  let enter = 0;
  let exit = 1;
  let normal = null;
  for (const axis of AXES) {
    const min = box[`min${axis.toUpperCase()}`];
    const max = box[`max${axis.toUpperCase()}`];
    const delta = to[axis] - from[axis];
    if (Math.abs(delta) < 1e-9) {
      if (from[axis] < min || from[axis] > max) return null;
      continue;
    }
    const near = ((delta > 0 ? min : max) - from[axis]) / delta;
    const far = ((delta > 0 ? max : min) - from[axis]) / delta;
    if (near > enter) {
      enter = near;
      normal = { x: 0, y: 0, z: 0, [axis]: delta > 0 ? -1 : 1 };
    }
    exit = Math.min(exit, far);
    if (enter > exit) return null;
  }
  return normal && { t: enter, normal };
}

// A normal de um plano linear é a variação dele em cada eixo.
function planeNormal(ramp, outside, point) {
  const here = outside(ramp, point.x, point.y, point.z);
  const normal = {};
  for (const axis of AXES) {
    const moved = { ...point, [axis]: point[axis] + 1 };
    normal[axis] = outside(ramp, moved.x, moved.y, moved.z) - here;
  }
  const length = Math.hypot(normal.x, normal.y, normal.z) || 1;
  return { x: normal.x / length, y: normal.y / length, z: normal.z / length };
}

function enterRamp(ramp, from, to) {
  let enter = 0;
  let exit = 1;
  let face = null;
  for (const outside of OUTSIDE_PLANES) {
    const start = outside(ramp, from.x, from.y, from.z);
    const end = outside(ramp, to.x, to.y, to.z);
    if (start > 0 && end > 0) return null;
    if (start > 0 && start / (start - end) > enter) {
      enter = start / (start - end);
      face = outside;
    } else if (end > 0 && start <= 0) exit = Math.min(exit, start / (start - end));
    if (enter > exit) return null;
  }
  return face && { t: enter, normal: planeNormal(ramp, face, from) };
}

// Primeira superfície no trecho: { t, normal } ou null.
export function castSolids(game, from, to) {
  const colliders = game.world.getColliders();
  let best = null;
  const keep = (hit) => (hit && (!best || hit.t < best.t) ? (best = hit) : null);
  for (const box of colliders) keep(enterBox(box, from, to));
  for (const ramp of colliders.ramps ?? []) keep(enterRamp(ramp, from, to));
  if (from.y >= FLOOR_GAP && to.y < FLOOR_GAP) {
    const t = (from.y - FLOOR_GAP) / (from.y - to.y);
    const point = along(from, to, t);
    if (!isOverHole(game.mapData?.groundHoles, point.x, point.z)) keep({ t, normal: { x: 0, y: 1, z: 0 } });
  }
  return best;
}
