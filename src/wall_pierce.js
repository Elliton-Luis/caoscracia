// Tiro que atravessa uma parede fina (Canhão Gauss). A medida é sempre pelos colisores.
import * as THREE from 'three';
import { PLAYER } from './config.js';
import { hasLineOfSight } from './physics.js';
import { bodyScaleOf } from './shrink.js';

// Os quatro primeiros colisores são o muro externo (buildCollidersFromMap).
const OUTER_WALL_COUNT = 4;
const EPSILON = 0.001;
const MAX_HIT_GAP = 2.5;
const RANGE_SLACK = 1;
// Folga para o quique, que fica em cima da superfície, não contar como parede.
const BOUNCE_CLEARANCE = 0.05;
const AXES = [['x', 'minX', 'maxX'], ['y', 'minY', 'maxY'], ['z', 'minZ', 'maxZ']];

const raycaster = new THREE.Raycaster();

export function computeEyePoint(player) {
  return { x: player.x, y: player.y + (player.crouching ? PLAYER.CROUCH_EYE_HEIGHT : PLAYER.EYE_HEIGHT) * bodyScaleOf(player), z: player.z };
}

// Trecho do segmento (0 a 1) que passa por dentro do bloco, com o eixo da face de entrada e de saída.
function crossBox(from, to, box) {
  const span = { enter: 0, exit: 1, enterAxis: null, exitAxis: null };
  for (const [axis, min, max] of AXES) {
    const delta = to[axis] - from[axis];
    if (Math.abs(delta) < 1e-8) {
      if (from[axis] < box[min] || from[axis] > box[max]) return null;
      continue;
    }
    const a = (box[min] - from[axis]) / delta;
    const b = (box[max] - from[axis]) / delta;
    if (Math.min(a, b) > span.enter) Object.assign(span, { enter: Math.min(a, b), enterAxis: axis });
    if (Math.max(a, b) < span.exit) Object.assign(span, { exit: Math.max(a, b), exitAxis: axis });
    if (span.enter > span.exit) return null;
  }
  return span;
}

// Blocos encostados ou sobrepostos contam como uma parede só.
function listWallSpans(from, to, colliders) {
  const crossed = [];
  for (let i = 0; i < colliders.length; i++) {
    const span = crossBox(from, to, colliders[i]);
    if (span) crossed.push({ ...span, outer: i < OUTER_WALL_COUNT });
  }
  crossed.sort((a, b) => a.enter - b.enter);
  const walls = [];
  for (const span of crossed) {
    const last = walls.at(-1);
    if (!last || span.enter > last.exit + EPSILON) {
      walls.push(span);
      continue;
    }
    last.outer ||= span.outer;
    if (span.exit > last.exit) Object.assign(last, { exit: span.exit, exitAxis: span.exitAxis });
  }
  return walls;
}

// Entre faces opostas vale a espessura da parede; num canto, o trecho do tiro dentro dele.
function measureThickness(from, to, { enter, exit, enterAxis, exitAxis }) {
  const across = enterAxis === exitAxis
    ? Math.abs(to[enterAxis] - from[enterAxis])
    : Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  return (exit - enter) * across;
}

// Exatamente uma parede, atravessada pelas faces laterais: chão, teto, muro externo e rampa não passam.
export function isSingleThinWall(from, to, colliders, maxThickness) {
  const walls = listWallSpans(from, to, colliders);
  if (walls.length !== 1) return false;
  const [wall] = walls;
  const isSide = (axis) => axis === 'x' || axis === 'z';
  if (wall.outer || !isSide(wall.enterAxis) || !isSide(wall.exitAxis)) return false;
  if (measureThickness(from, to, wall) > maxThickness + EPSILON) return false;
  const rampsOnly = Object.assign([], { ramps: colliders.ramps });
  return hasLineOfSight(from.x, from.y, from.z, to.x, to.y, to.z, rampsOnly);
}

function computeWallEntry(from, to, colliders) {
  const [{ enter }] = listWallSpans(from, to, colliders);
  return {
    x: from.x + (to.x - from.x) * enter, y: from.y + (to.y - from.y) * enter, z: from.z + (to.z - from.z) * enter,
  };
}

const isChargedToPierce = (config) => config.wallPierce && (config.chargeLevel ?? 0) >= config.wallPierce.minCharge;

// Na máquina de quem atira: se o tiro parou numa parede fina, acha o rival atrás dela.
export function pierceThinWall(game, { config, origin, pellet, targetMeshes }) {
  if (!isChargedToPierce(config) || pellet.hitPlayerId || pellet.bouncePoints?.length) return pellet;
  const direction = new THREE.Vector3().copy(pellet.hitPoint).sub(origin).normalize();
  raycaster.set(origin, direction);
  raycaster.near = 0.05;
  raycaster.far = config.maxRange;
  const hit = raycaster.intersectObjects(targetMeshes, false).find((h) => game.players.has(h.object.userData.playerId));
  if (!hit || !isSingleThinWall(origin, hit.point, game.world.getColliders(), config.wallPierce.maxThickness)) return pellet;
  const { playerId, isHead, hitZone } = hit.object.userData;
  return {
    hitPoint: { x: hit.point.x, y: hit.point.y, z: hit.point.z }, hitNormal: null, hitPlayerId: playerId,
    hitRocketId: null, isHead: Boolean(isHead), hitZone: hitZone || (isHead ? 'head' : 'body'), distance: hit.distance,
  };
}

const measureDistance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

// O ponto do convidado só vale perto da vítima e sem parede até o peito dela.
export function computeHitTarget(claimed, victim, colliders) {
  const chest = { x: victim.x, y: victim.y + (PLAYER.HEIGHT / 2) * bodyScaleOf(victim), z: victim.z };
  const isTrusted = measureDistance(claimed, chest) <= MAX_HIT_GAP &&
    hasLineOfSight(claimed.x, claimed.y, claimed.z, chest.x, chest.y, chest.z, colliders);
  return isTrusted ? claimed : chest;
}

function isClearLeg(from, to, colliders, startGap, endGap) {
  const length = measureDistance(from, to);
  if (length <= startGap + endGap) return true;
  const at = (share) => ({
    x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: from.z + (to.z - from.z) * share,
  });
  const a = at(startGap / length);
  const b = at(1 - endGap / length);
  return hasLineOfSight(a.x, a.y, a.z, b.x, b.y, b.z, colliders);
}

// Tiro com quique: todo trecho precisa de vista livre. Parede só se atravessa em tiro reto.
export function isClearBouncePath(path, colliders) {
  return path.slice(1).every((point, i) => isClearLeg(path[i], point, colliders,
    i > 0 ? BOUNCE_CLEARANCE : 0, i < path.length - 2 ? BOUNCE_CLEARANCE : 0));
}

// No host: confere alcance, vista e parede. Atrás da parede o dano cai.
export function admitPiercingShot(game, shooterId, config, pellets) {
  const shooter = game.players.get(shooterId);
  const [pellet, ...rest] = pellets;
  const victim = game.players.get(pellet?.hitPlayerId);
  if (!shooter || !victim) return { config, pellets };
  const rejected = { config, pellets: [{ ...pellet, hitPlayerId: null }, ...rest] };
  const colliders = game.world.getColliders();
  const to = computeHitTarget(pellet.hitPoint, victim, colliders);
  const bounces = pellet.bouncePoints ?? [];
  const path = [computeEyePoint(shooter), ...bounces, to];
  const travelled = path.slice(1).reduce((sum, point, i) => sum + measureDistance(path[i], point), 0);
  if (!(travelled <= config.maxRange + RANGE_SLACK)) return rejected;
  if (bounces.length) return isClearBouncePath(path, colliders) ? { config, pellets } : rejected;
  // A casca da Bolha não é parede: nenhum trecho do tiro a cruza.
  if (path.slice(1).some((point, i) => game.world.isShielded?.(path[i], point))) return rejected;
  const [from] = path;
  if (hasLineOfSight(from.x, from.y, from.z, to.x, to.y, to.z, colliders)) return { config, pellets };
  if (!isChargedToPierce(config) || !isSingleThinWall(from, to, colliders, config.wallPierce.maxThickness)) return rejected;
  const damage = Math.round(config.damage * config.wallPierce.damageScale);
  return { config: { ...config, damage }, pellets, wallPoint: computeWallEntry(from, to, colliders) };
}
