// Voo que quica: bate, reflete e é puxado de volta para a mão. Se ficar preso, refaz um caminho livre.
import { along, castSolids } from './flight_cast.js';
import { findWaypoint, newTrail, trackTrail } from './flight_path.js';
import { bodyScaleOf } from './shrink.js';

export { castSolids, newTrail, trackTrail };

export const MAX_AIR_SECONDS = 6;
const MIN_SPEED = 18;
const MAX_SPEED = 30;
const PULL_ACCEL = 14;
const BOUNCE_KEEP = 0.86;
const SKIN = 0.05;
const CATCH_REACH = 0.6;
const CHEST_HEIGHT = 0.95;
// Força da atração, com a mão à vista e sem ela.
const STEER_OPEN = 9;
const STEER_BLOCKED = 2.5;
const NEAR_HAND = 5;
// Depois de quicar, a mão só puxa aos poucos por este tempo: é o que faz o voo parecer que quica.
export const KICK_SECONDS = 0.25;
const PROGRESS = 1;
const STUCK_BOUNCES = 3;
const STUCK_SECONDS = 0.8;
const SOUND_GAP_MS = 80;
const AXES = ['x', 'y', 'z'];

const between = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

export const handOf = (owner) => ({ x: owner.x, y: owner.y + CHEST_HEIGHT * bodyScaleOf(owner), z: owner.z });

// Bate em `to`: para antes da superfície e devolve o ponto, com a direção já refletida.
export function bounceAt(flight, to, { t, normal }) {
  const point = along(flight.position, to, t);
  for (const axis of AXES) point[axis] += normal[axis] * SKIN;
  const { direction } = flight;
  const dot = direction.x * normal.x + direction.y * normal.y + direction.z * normal.z;
  for (const axis of AXES) direction[axis] -= 2 * dot * normal[axis];
  Object.assign(flight.position, point);
  return point;
}

export function startReturn(flight, speed) {
  Object.assign(flight, { returning: true, speed: Math.min(MAX_SPEED, Math.max(MIN_SPEED, speed)),
    best: Infinity, bounces: 0, sinceProgress: 0, guided: false, kick: 0, via: [] });
}

function aimAt(direction, position, target, weight) {
  const length = between(position, target) || 1;
  const unit = (axis) => (target[axis] - position[axis]) / length;
  // A mistura não vira uma direção oposta exata: ela só encurta o vetor. Vira de uma vez.
  const opposite = AXES.reduce((sum, axis) => sum + direction[axis] * unit(axis), 0) < -0.999;
  for (const axis of AXES) direction[axis] += (unit(axis) - direction[axis]) * (opposite ? 1 : weight);
  const size = Math.hypot(direction.x, direction.y, direction.z) || 1;
  for (const axis of AXES) direction[axis] /= size;
}

function steer(game, flight, hand, step, dt) {
  const { position, direction } = flight;
  if (flight.guided) {
    const target = findWaypoint(game, flight, hand);
    // Sem passagem à vista, o voo segue e quica: nunca fica parado no ar.
    if (!target) return step;
    aimAt(direction, position, target, 1);
    return Math.min(step, between(position, target));
  }
  const open = !castSolids(game, position, hand);
  flight.kick = Math.max(0, (flight.kick ?? 0) - dt);
  const straight = open && (flight.kick === 0 || between(position, hand) < NEAR_HAND);
  aimAt(direction, position, hand, straight ? 1 : Math.min(1, (open ? STEER_OPEN : STEER_BLOCKED) * dt));
  return step;
}

function advance(game, flight, step, onBounce) {
  let left = step;
  for (let bounce = 0; bounce < 3 && left > 1e-3; bounce++) {
    const to = { ...flight.position };
    for (const axis of AXES) to[axis] += flight.direction[axis] * left;
    const hit = castSolids(game, flight.position, to);
    if (!hit) {
      Object.assign(flight.position, to);
      return;
    }
    left *= 1 - hit.t;
    flight.bounces += 1;
    flight.kick = KICK_SECONDS;
    flight.speed = Math.max(MIN_SPEED, flight.speed * BOUNCE_KEEP);
    onBounce(bounceAt(flight, to, hit));
  }
}

function watchProgress(flight, hand, dt) {
  const distance = between(flight.position, hand);
  flight.sinceProgress += dt;
  if (distance <= flight.best - PROGRESS) Object.assign(flight, { best: distance, bounces: 0, sinceProgress: 0 });
  else if (flight.bounces >= STUCK_BOUNCES || flight.sinceProgress > STUCK_SECONDS) flight.guided = true;
}

// Um passo da volta. Devolve verdadeiro quando a mão alcança o voo sem nada no meio.
export function stepReturn(game, flight, owner, dt, onBounce) {
  const hand = handOf(owner);
  trackTrail(game, flight.ownerTrail, hand);
  if (!flight.guided) trackTrail(game, flight.trail, flight.position);
  flight.speed = Math.min(MAX_SPEED, flight.speed + PULL_ACCEL * dt);
  const step = flight.speed * dt;
  if (between(flight.position, hand) <= step + CATCH_REACH && !castSolids(game, flight.position, hand)) return true;
  advance(game, flight, steer(game, flight, hand, step, dt), onBounce);
  watchProgress(flight, hand, dt);
  return false;
}

export function showBounce(game, point, ownerId) {
  game.world.addImpactSparks(point, null, 0xfde047, 5);
  const heard = (game._bounceSoundAt ??= new Map());
  const age = game._gameTimeMs - (heard.get(ownerId) ?? -Infinity);
  if (age >= 0 && age < SOUND_GAP_MS) return;
  heard.set(ownerId, game._gameTimeMs);
  game.audio.playBounce(point);
}
