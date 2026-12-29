// Lança-Bumerangues: cada tiro solta um bumerangue em curva. O host decide os acertos; as telas desenham o mesmo voo.
import { buildBoomerangMesh, endBoomerang, followBoomerang, hitRivals, SPIN_SPEED } from './boomerang.js';
import { bounceAt, castSolids, handOf, KICK_SECONDS, MAX_AIR_SECONDS, newTrail, startReturn, stepReturn, trackTrail } from './bounce_flight.js';
import { WEAPONS } from './config.js';
import { followHost, publishBounce, publishEnd, publishFlight, showExpired } from './flight_sync.js';
import { computeEyePoint } from './wall_pierce.js';

const SPEED = 26;
const RANGE = 20;
// Distância do lado da linha da mira, quando o ponto mirado está no alcance todo.
const BOW = 1.8;
// De muito perto a curva não caberia.
const MIN_AIM = 4;
const LIMIT = 6;
const INFINITE_LIMIT = 12;
// O convidado espera o host encerrar o voo; isto só vale se o aviso se perder.
const GUEST_GRACE_SECONDS = 1.5;
// Tiro que o host não lançou nesse prazo volta para o pente do convidado.
const PENDING_MS = 1000;
const GUN_ID = 'boomerang_gun';
const MESH_SCALE = 0.7;

const stateOf = (game) => (game._boomerangGun ??= { flights: [], sides: new Map(), pending: [], serial: 0 });

const isVector = (v) => [v?.x, v?.y, v?.z].every(Number.isFinite);

// No host: o tiro vira um bumerangue; o raio do tiro só diz para onde se mira.
export function resolveBoomerangShot(game, shooterId, cfg, pellets) {
  const shooter = game.players.get(shooterId);
  const point = pellets[0]?.hitPoint;
  if (!shooter?.alive || !isVector(point)) return [];
  const origin = computeEyePoint(shooter);
  const aim = { x: point.x - origin.x, y: point.y - origin.y, z: point.z - origin.z };
  const length = Math.hypot(aim.x, aim.y, aim.z);
  if (!(length > 0.01)) return [];
  const state = stateOf(game);
  const { sides } = state;
  const side = sides.get(shooterId) ?? 1;
  sides.set(shooterId, -side);
  game._emitOddWeaponEffect({
    kind: 'fight_boomerang', id: `${shooterId}-${++state.serial}`, shooterId, weaponId: cfg.id, side, origin,
    direction: { x: aim.x / length, y: aim.y / length, z: aim.z / length },
    distance: Math.min(RANGE, Math.max(MIN_AIM, length)),
  });
  return [];
}

function removeFlight(state, flight) {
  flight.mesh.removeFromParent?.();
  state.flights.splice(state.flights.indexOf(flight), 1);
}

// Em todas as máquinas.
export function launchBoomerang(game, { id, shooterId, weaponId, origin, direction, distance, side }) {
  const owner = game.players.get(shooterId);
  if (!owner?.alive || !WEAPONS[weaponId] || !isVector(origin) || !isVector(direction)) return;
  const state = stateOf(game);
  if (shooterId === game.localPlayer?.id) state.pending.shift();
  const owned = state.flights.filter((flight) => flight.ownerId === shooterId);
  const limit = game._chaosEffects?.infiniteAmmo ? INFINITE_LIMIT : LIMIT;
  for (const old of owned.slice(0, Math.max(0, owned.length - limit + 1))) removeFlight(state, old);
  const { holder: mesh, spinner } = buildBoomerangMesh('boomerang', owner.yaw);
  mesh.scale?.setScalar(MESH_SCALE);
  mesh.position?.set(origin.x, origin.y, origin.z);
  game.scene?.add(mesh);
  const flat = Math.hypot(direction.x, direction.z);
  // Mirando reto para cima ou para baixo, o lado sai da direção do corpo.
  const right = flat > 0.01
    ? { x: -direction.z / flat, z: direction.x / flat }
    : { x: Math.cos(owner.yaw), z: -Math.sin(owner.yaw) };
  state.flights.push({
    id, speed: SPEED, trail: newTrail(origin), ownerTrail: newTrail(handOf(owner)),
    ownerId: shooterId, weaponId, deaths: owner.deaths, mesh, spinner, side, distance, right,
    origin: { ...origin }, aim: { ...direction }, position: { ...origin }, direction: { ...direction },
    age: 0, traveled: 0, returning: false, hits: [new Set(), new Set()], hitItems: new Set(),
  });
}

function curvePoint({ origin, aim, right, side, distance }, traveled) {
  const bow = traveled < distance ? BOW * (distance / RANGE) * Math.sin((Math.PI * traveled) / distance) * side : 0;
  return {
    x: origin.x + aim.x * traveled + right.x * bow,
    y: origin.y + aim.y * traveled,
    z: origin.z + aim.z * traveled + right.z * bow,
  };
}

function flyOut(game, flight, step) {
  const { position, direction } = flight;
  flight.traveled = Math.min(RANGE, flight.traveled + step);
  const next = curvePoint(flight, flight.traveled);
  trackTrail(game, flight.trail, position);
  if (game.world.isShielded?.(position, next)) return startReturn(flight, SPEED);
  const length = Math.hypot(next.x - position.x, next.y - position.y, next.z - position.z) || 1;
  for (const axis of ['x', 'y', 'z']) direction[axis] = (next[axis] - position[axis]) / length;
  const hit = castSolids(game, position, next);
  if (hit) {
    startReturn(flight, SPEED);
    const point = bounceAt(flight, next, hit);
    flight.kick = KICK_SECONDS;
    if (game.isHost) publishBounce(game, flight, point);
    return undefined;
  }
  Object.assign(position, next);
  if (flight.traveled >= RANGE) startReturn(flight, SPEED);
  return undefined;
}

// Verdadeiro quando o voo acaba: na mão, ou parado pela Bolha na volta.
function advance(game, flight, owner, dt) {
  if (!flight.returning) {
    // O caminho da mão é guardado desde a ida: é por ele que o voo acha quem dobrou a esquina.
    trackTrail(game, flight.ownerTrail, handOf(owner));
    flyOut(game, flight, SPEED * dt);
    return false;
  }
  const from = { ...flight.position };
  const caught = stepReturn(game, flight, owner, dt, (point) => {
    if (game.isHost) publishBounce(game, flight, point);
  });
  return caught || Boolean(game.world.isShielded?.(from, flight.position));
}

function endFlight(game, state, flight, expired) {
  if (expired) showExpired(game, flight.position);
  publishEnd(game, flight, expired);
  removeFlight(state, flight);
}

function stepFlight(game, state, flight, dt) {
  const owner = game.players.get(flight.ownerId);
  flight.age += dt;
  if (!owner?.alive || owner.deaths !== flight.deaths) return removeFlight(state, flight);
  if (flight.age > MAX_AIR_SECONDS + (game.isHost ? 0 : GUEST_GRACE_SECONDS)) return endFlight(game, state, flight, true);
  const from = { ...flight.position };
  if (advance(game, flight, owner, dt) && game.isHost) return endFlight(game, state, flight, false);
  const { x, y, z } = flight.position;
  flight.mesh.position?.set(x, y, z);
  flight.spinner.rotation.y += SPIN_SPEED * dt;
  if (!game.isHost) return undefined;
  const parried = hitRivals(game, flight.ownerId, flight, from, WEAPONS[flight.weaponId].damage);
  if (parried && !flight.returning) startReturn(flight, SPEED);
  return publishFlight(game, flight, dt);
}

export function followFlight(game, effect) {
  if (effect.id?.startsWith('arm:')) return followBoomerang(game, effect);
  const flight = stateOf(game).flights.find((entry) => entry.id === effect.id);
  if (!game.isHost && flight) followHost(game, flight, effect, startReturn);
  return undefined;
}

export function endHostFlight(game, effect) {
  if (effect.id?.startsWith('arm:')) return endBoomerang(game, effect);
  const state = stateOf(game);
  const flight = state.flights.find((entry) => entry.id === effect.id);
  if (game.isHost || !flight) return undefined;
  if (effect.expired) showExpired(game, effect.point);
  removeFlight(state, flight);
  return refillLocal(game, state);
}

export const countInAir = (game, ownerId) => stateOf(game).flights.filter((flight) => flight.ownerId === ownerId).length;

export const noteBoomerangShot = (game) => stateOf(game).pending.push(game._gameTimeMs);

// O pente é o que não está no ar: cada volta põe um de novo, com a arma na mão ou guardada.
function refillLocal(game, state) {
  const local = game.localPlayer;
  if (!local || game.weapon?.infiniteAmmo) return;
  state.pending = state.pending.filter((at) => game._gameTimeMs - at >= 0 && game._gameTimeMs - at < PENDING_MS);
  const free = WEAPONS[GUN_ID].magSize - countInAir(game, local.id) - state.pending.length;
  game.weapon?.setStoredAmmo?.(GUN_ID, Math.max(0, free));
}

export function stepBoomerangGun(game, dt) {
  const state = stateOf(game);
  for (const flight of [...state.flights]) stepFlight(game, state, flight, dt);
  refillLocal(game, state);
}

export function clearBoomerangGun(game) {
  const state = stateOf(game);
  for (const flight of [...state.flights]) removeFlight(state, flight);
  state.sides.clear();
  state.pending = [];
}
