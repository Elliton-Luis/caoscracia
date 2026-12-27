// Geometria da casca da Bolha: onde um trecho a cruza, e o que ela faz com tiro e granada.
export const BUBBLE_RADIUS = 3.5;
// A cúpula desce um pouco abaixo do centro para não deixar fresta no chão irregular.
const BASE_DEPTH = 0.5;
// Folga para o ponto de parada ficar do lado de quem veio.
const STOP_GAP = 0.05;
const BOUNCE_DAMPING = 0.5;

const pointAt = (from, to, t) => ({
  x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: from.z + (to.z - from.z) * t,
});

// Primeiro cruzamento: { point, distance, center }, com o ponto já recuado para o lado de partida.
export function findShellCrossing(bubbles, from, to) {
  let best = null;
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const a = dx * dx + dy * dy + dz * dz;
  if (!(a > 1e-9)) return null;
  for (const center of bubbles) {
    const ox = from.x - center.x, oy = from.y - center.y, oz = from.z - center.z;
    const b = 2 * (ox * dx + oy * dy + oz * dz);
    const c = ox * ox + oy * oy + oz * oz - BUBBLE_RADIUS ** 2;
    const root = Math.sqrt(b * b - 4 * a * c);
    if (Number.isNaN(root)) continue;
    for (const t of [(-b - root) / (2 * a), (-b + root) / (2 * a)]) {
      if (t < 0 || t > 1 || from.y + dy * t < center.y - BASE_DEPTH) continue;
      const length = Math.sqrt(a);
      const distance = t * length;
      if (!best || distance < best.distance) {
        best = { point: pointAt(from, to, Math.max(0, t - STOP_GAP / length)), distance, center };
      }
      break;
    }
  }
  return best;
}

// O acerto do hitscan termina na primeira casca do caminho, inclusive depois de ricochetear.
export function clipPellet(bubbles, origin, pellet) {
  const path = [origin, ...(pellet.bouncePoints ?? []), pellet.hitPoint];
  let travelled = 0;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const crossing = findShellCrossing(bubbles, from, to);
    if (!crossing) {
      travelled += Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
      continue;
    }
    const reach = travelled + crossing.distance;
    const pierced = pellet.piercedPlayers?.filter((hit) => hit.distance < reach);
    return {
      ...pellet,
      hitPoint: crossing.point,
      bouncePoints: pellet.bouncePoints?.slice(0, i - 1),
      hitNormal: null,
      hitRocketId: null,
      hitGrenadeId: null,
      hitPlacedId: undefined,
      hitPlayerId: pierced?.[0]?.playerId ?? null,
      piercedPlayers: pierced?.length ? pierced : null,
      isHead: Boolean(pierced?.[0]?.isHead),
      hitZone: pierced?.[0]?.hitZone ?? null,
      distance: pierced?.[0]?.distance ?? reach,
    };
  }
  return pellet;
}

// A granada quica fraco na casca e escorrega por ela.
export function bounceOffShell(grenade, { point, center }) {
  Object.assign(grenade, point);
  const nx = point.x - center.x, ny = point.y - center.y, nz = point.z - center.z;
  const length = Math.hypot(nx, ny, nz) || 1;
  const along = (grenade.vx * nx + grenade.vy * ny + grenade.vz * nz) / length;
  for (const [axis, normal] of [['vx', nx], ['vy', ny], ['vz', nz]]) {
    grenade[axis] = (grenade[axis] - 2 * along * (normal / length)) * BOUNCE_DAMPING;
  }
}
