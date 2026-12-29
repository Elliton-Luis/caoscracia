// Flecha guiada na tela: sai na direção da mira e curva até o corpo. O dano já saiu na hora do tiro.
const PIECES = 10;
const SECONDS = 0.5;
// Fração do caminho reto que a flecha segue a mira antes de virar.
const AIM_SHARE = 0.6;

export const isPoint = (point) => [point?.x, point?.y, point?.z].every(Number.isFinite);

const between = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

export function arrowCurve(from, aim, to, pieces = PIECES) {
  const reach = between(from, aim);
  // O ponto de controle fica na linha da mira: é ela que dá a direção da saída.
  const share = reach > 0 ? Math.min(reach, between(from, to) * AIM_SHARE) / reach : 0;
  return Array.from({ length: pieces + 1 }, (_, index) => {
    const u = index / pieces;
    const point = {};
    for (const axis of ['x', 'y', 'z']) {
      const control = from[axis] + (aim[axis] - from[axis]) * share;
      point[axis] = (1 - u) ** 2 * from[axis] + 2 * (1 - u) * u * control + u * u * to[axis];
    }
    return point;
  });
}

export function drawGuidedArrow(world, from, pellet, config) {
  const points = arrowCurve(from, pellet.aimPoint, pellet.hitPoint);
  for (let index = 0; index < PIECES; index++) {
    const slot = world.addTracer(points[index], points[index + 1], config.tracerColor, SECONDS, config.tracerSpeed);
    // Cada pedaço aparece quando a ponta chega nele.
    if (slot) slot.reveal = index / PIECES;
  }
}
