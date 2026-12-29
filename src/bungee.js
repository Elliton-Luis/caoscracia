// Corda Elástica: o host marca, liga e desliga; cada máquina puxa o próprio corpo.
import { isCloakedFromView } from './cloak.js';
import * as THREE from 'three';
import { canAffect } from './fight_admit.js';
import { eyeOf } from './chaos_laser.js';
import { castToward } from './chaos_laser_bounce.js';
import { isClear } from './chaos_laser_deflect.js';
import { bodyScaleOf } from './shrink.js';

const MARK_SECONDS = 5;
const ROPE_MS = 5000;
const SLACK = 4;
const MAX_PULL = 25;
// Velocidade do puxão por metro além da folga.
const PULL_PER_METER = 4;
const LIFT_FROM = 2;
const RANGE_SLACK = 1.5;
// Distância máxima entre o ponto avisado e a superfície que o host acha no mesmo rumo.
const POINT_SLACK = 0.25;
const SURFACE_LIFT = 0.05;
const CHEST = 0.95;

const isPerson = (end) => end.id !== undefined;
const sameEnd = (a, b) => (isPerson(a) ? a.id === b.id : false);

export function ropeEndPoint(game, end) {
  if (!isPerson(end)) return end.point;
  const player = game.players.get(end.id);
  return player && { x: player.x, y: player.y + CHEST * bodyScaleOf(player), z: player.z };
}

// O ponto vem de outra máquina: o apoio e a normal são os que o host acha nas próprias malhas.
// `hitNormal` só diz que o tiro parou numa superfície (a Bolha o apaga); o valor dele não é usado.
function surfaceEnd(game, shooter, config, { hitPoint, hitNormal }) {
  if (!hitNormal) return null;
  const eye = eyeOf(shooter);
  const claimed = new THREE.Vector3(hitPoint.x, hitPoint.y, hitPoint.z);
  const { hit, direction } = castToward(game.world, new THREE.Vector3(eye.x, eye.y, eye.z), claimed);
  if (!hit?.face || hit.point.distanceTo(claimed) > POINT_SLACK || hit.distance > config.maxRange + RANGE_SLACK) return null;
  const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  if (normal.dot(direction) > 0) normal.negate();
  const { x, y, z } = hit.point.addScaledVector(normal, SURFACE_LIFT);
  return isClear(game, eye, { x, y, z }) ? { point: { x, y, z } } : null;
}

function findEnd(game, shooter, config, pellet) {
  if (!pellet) return null;
  if (!pellet.hitPlayerId) return surfaceEnd(game, shooter, config, pellet);
  const victim = game.players.get(pellet.hitPlayerId);
  return canAffect(game, shooter, victim, config.maxRange) ? { id: victim.id, deaths: victim.deaths } : null;
}

export function resolveBungeeShot(game, shooterId, config, pellets) {
  const shooter = game.players.get(shooterId);
  const end = shooter && findEnd(game, shooter, config, pellets[0]);
  if (end) tieOrMark(game, shooterId, end);
  return pellets.map((pellet) => ({ ...pellet, hitPlayerId: null }));
}

function tieOrMark(game, shooterId, end) {
  const marks = (game._bungeeMarks ??= new Map());
  const mark = marks.get(shooterId);
  const isLive = mark && game._gameTimeMs < mark.until && (!isPerson(mark.end) || isAlive(game, mark.end));
  // Precisa de pelo menos um rival, e de dois diferentes quando são dois.
  if (isLive && (isPerson(mark.end) || isPerson(end)) && !sameEnd(mark.end, end)) {
    marks.delete(shooterId);
    game._emitOddWeaponEffect({ kind: 'fight_rope', ropeId: `rope-${shooterId}-${Math.round(game._gameTimeMs)}`,
      ownerId: shooterId, a: mark.end, b: end, durationMs: ROPE_MS });
    return;
  }
  marks.set(shooterId, { end, until: game._gameTimeMs + MARK_SECONDS * 1000 });
  game._emitOddWeaponEffect({ kind: 'fight_mark', point: ropeEndPoint(game, end), targetId: end.id });
}

function isAlive(game, end) {
  const player = game.players.get(end.id);
  return Boolean(player?.alive) && player.deaths === end.deaths;
}

const ropes = (game) => (game._bungees ??= new Map());

function removeRope(game, ropeId) {
  ropes(game).delete(ropeId);
  game.ropes.untie(ropeId);
}

export function applyBungeeEffect(game, effect) {
  if (effect.kind === 'fight_rope_end') return removeRope(game, effect.ropeId);
  if (effect.kind === 'fight_mark') {
    if (isCloakedFromView(game, game.players.get(effect.targetId))) return undefined;
    return game.world.addImpactSparks(effect.point, null, 0xfacc15, 8);
  }
  const { ropeId, ownerId, a, b, durationMs } = effect;
  const people = [a, b].filter(isPerson);
  // Cada pessoa tem no máximo uma corda: a nova tira a antiga.
  for (const [id, rope] of ropes(game)) {
    if ([rope.a, rope.b].some((end) => people.some((person) => sameEnd(end, person)))) removeRope(game, id);
  }
  ropes(game).set(ropeId, { ownerId, a, b, until: game._gameTimeMs + Math.min(ROPE_MS, durationMs) });
  game.ropes.tie(ropeId, () => ropeEndPoint(game, a), () => ropeEndPoint(game, b),
    () => people.some((person) => isCloakedFromView(game, game.players.get(person.id))));
}

// A parede no meio não corta a corda: a colisão impede o puxão de atravessar.
function isBroken(game, rope) {
  if (game._gameTimeMs >= rope.until || !game.players.get(rope.ownerId)?.alive) return true;
  return [rope.a, rope.b].some((end) => isPerson(end) && !isAlive(game, end));
}

export function stepBungees(game) {
  for (const [ropeId, rope] of ropes(game)) {
    // Só o host decide o fim; o convidado tira a corda cujo dono ou preso sumiu.
    const isGone = game.isHost ? isBroken(game, rope)
      : game._gameTimeMs >= rope.until || [rope.a, rope.b].some((end) => isPerson(end) && !game.players.get(end.id)?.alive);
    if (!isGone) {
      for (const end of [rope.a, rope.b]) if (game.isHost && isPerson(end)) game.party.shoved(end.id);
      continue;
    }
    if (game.isHost) game._emitOddWeaponEffect({ kind: 'fight_rope_end', ropeId });
    else removeRope(game, ropeId);
  }
}

// Elástico: até a folga não faz nada; além dela puxa mais forte quanto mais longe.
export function pullByRope(game, body, input, dt) {
  for (const { a, b } of ropes(game).values()) {
    const own = [a, b].find((end) => end.id === body.id);
    const other = own && ropeEndPoint(game, own === a ? b : a);
    if (!other) continue;
    const from = ropeEndPoint(game, own);
    const gap = { x: other.x - from.x, y: other.y - from.y, z: other.z - from.z };
    const distance = Math.hypot(gap.x, gap.y, gap.z);
    if (distance <= SLACK) continue;
    const speed = Math.min(MAX_PULL, (distance - SLACK) * PULL_PER_METER);
    input.pullX = (input.pullX ?? 0) + (gap.x / distance) * speed;
    input.pullZ = (input.pullZ ?? 0) + (gap.z / distance) * speed;
    const rise = (gap.y / distance) * speed;
    if (rise > LIFT_FROM && body.vy < rise) {
      body.vy += (rise - body.vy) * Math.min(1, dt * 8);
      body.grounded = false;
    }
  }
}

export function clearBungees(game) {
  for (const ropeId of [...ropes(game).keys()]) removeRope(game, ropeId);
  game._bungeeMarks?.clear();
}
