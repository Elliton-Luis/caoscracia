import { PLAYER } from './config.js';
import { hasLineOfSight } from './physics.js';
import { bodyScaleOf } from './shrink.js';
import { areAllies } from './teams.js';

const BODY_LINE_BOTTOM = 0.3;
const BODY_LINE_TOP = 1.5;
const BODY_CENTER_HEIGHT = (BODY_LINE_BOTTOM + BODY_LINE_TOP) / 2;

// Empate entre dois corpos à mesma distância do caminho.
const TIE = 1e-6;

const clamp01 = (value) => Math.min(1, Math.max(0, value));

const distanceBetween = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

// Pontos mais próximos entre o segmento do tiro e a linha vertical do corpo.
function findClosestPoints(origin, shot, player) {
  const scale = bodyScaleOf(player);
  const bottomY = player.y + BODY_LINE_BOTTOM * scale;
  const height = (BODY_LINE_TOP - BODY_LINE_BOTTOM) * scale;
  const toOrigin = { x: origin.x - player.x, y: origin.y - bottomY, z: origin.z - player.z };
  const shotLengthSq = shot.x * shot.x + shot.y * shot.y + shot.z * shot.z;
  const shotDotOrigin = shot.x * toOrigin.x + shot.y * toOrigin.y + shot.z * toOrigin.z;
  const denominator = shotLengthSq - shot.y * shot.y;
  // Tiro vertical é paralelo ao corpo: qualquer ponto de partida serve.
  let along = denominator > 1e-9 ? clamp01((shot.y * toOrigin.y - shotDotOrigin) / denominator) : 0;
  let up = (shot.y * along + toOrigin.y) / height;
  if (up < 0 || up > 1 || denominator <= 1e-9) {
    up = clamp01(up);
    along = clamp01((up * height * shot.y - shotDotOrigin) / shotLengthSq);
  }
  const bodyPoint = { x: player.x, y: bottomY + up * height, z: player.z };
  const gap = Math.hypot(
    origin.x + shot.x * along - bodyPoint.x,
    origin.y + shot.y * along - bodyPoint.y,
    origin.z + shot.z * along - bodyPoint.z,
  );
  return { along, bodyPoint, distanceToBody: gap - PLAYER.RADIUS * scale };
}

// A Besta acerta o primeiro rival do caminho. A flecha guiada escolhe o corpo mais perto do caminho.
function isBetter(candidate, best, guided, end) {
  if (!best) return true;
  if (!guided) return candidate.along < best.along;
  const gap = candidate.distanceToBody - best.distanceToBody;
  if (Math.abs(gap) > TIE) return gap < 0;
  return distanceBetween(end, candidate.bodyPoint) < distanceBetween(end, best.bodyPoint);
}

// A guia não entrega quem está invisível.
const isUnseen = (player) => Boolean(player.cloakInvisible || player.chaosInvisible);

function findTarget(end, { origin, shooter, players, colliders, nearMissRadius, maxRange = Infinity, guided }) {
  const shot = { x: end.x - origin.x, y: end.y - origin.y, z: end.z - origin.z };
  if (!(shot.x || shot.y || shot.z)) return null;

  let best = null;
  for (const player of players.values()) {
    if (player.id === shooter.id || !player.alive || areAllies(shooter, player) || (guided && isUnseen(player))) continue;
    const closest = findClosestPoints(origin, shot, player);
    // along 0 é o rival atrás da origem.
    if (closest.along <= 0 || closest.distanceToBody > nearMissRadius) continue;
    // O raspão não estica o alcance da carga.
    if (distanceBetween(origin, closest.bodyPoint) > maxRange || !isBetter(closest, best, guided, end)) continue;
    if (!hasLineOfSight(origin.x, origin.y, origin.z, player.x, player.y + BODY_CENTER_HEIGHT * bodyScaleOf(player), player.z, colliders)) continue;
    best = { ...closest, playerId: player.id };
  }
  return best;
}

export function applyNearMiss(pellet, options) {
  if (!options.nearMissRadius || pellet.hitPlayerId || pellet.hitRocketId || pellet.hitGrenadeId || pellet.bouncePoints?.length) return pellet;
  const target = findTarget(pellet.hitPoint, options);
  if (!target) return pellet;

  const { bodyPoint } = target;
  return {
    ...pellet,
    // Onde a flecha ia parar: as outras telas precisam dele para desenhar a curva.
    ...(options.guided ? { aimPoint: pellet.hitPoint } : {}),
    hitPlayerId: target.playerId,
    hitRocketId: null,
    isHead: false,
    hitZone: 'body',
    hitNormal: null,
    hitPoint: bodyPoint,
    distance: distanceBetween(options.origin, bodyPoint),
  };
}
