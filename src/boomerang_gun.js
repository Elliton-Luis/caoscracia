// Lança-Bumerangues: cada tiro solta um bumerangue em curva. O host decide os acertos; as telas desenham o mesmo voo.
import { WEAPONS } from './config.js';
import { buildBoomerangMesh, flyBack, hitRivals, SPIN_SPEED } from './boomerang.js';
import { hasLineOfSight, isOverHole } from './physics.js';
import { computeEyePoint } from './wall_pierce.js';

const SPEED = 26;
const RANGE = 20;
// Distância do lado da linha da mira, quando o ponto mirado está no alcance todo.
const BOW = 1.8;
// De muito perto a curva não caberia.
const MIN_AIM = 4;
const LIMIT = 6;
const INFINITE_LIMIT = 12;
const MAX_SECONDS = 4;
const FLOOR_GAP = 0.1;
const MESH_SCALE = 0.7;

const stateOf = (game) => (game._boomerangGun ??= { flights: [], sides: new Map() });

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
  const { sides } = stateOf(game);
  const side = sides.get(shooterId) ?? 1;
  sides.set(shooterId, -side);
  game._emitOddWeaponEffect({
    kind: 'fight_boomerang', shooterId, weaponId: cfg.id, side, origin,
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
export function launchBoomerang(game, { shooterId, weaponId, origin, direction, distance, side }) {
  const owner = game.players.get(shooterId);
  if (!owner?.alive || !WEAPONS[weaponId] || !isVector(origin) || !isVector(direction)) return;
  const state = stateOf(game);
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

function isBlocked(game, from, to) {
  if (to.y < FLOOR_GAP && !isOverHole(game.mapData?.groundHoles, to.x, to.z)) return true;
  return game.world.isShielded?.(from, to) ||
    !hasLineOfSight(from.x, from.y, from.z, to.x, to.y, to.z, game.world.getColliders());
}

function flyOut(game, flight, step) {
  const { position, direction } = flight;
  flight.traveled = Math.min(RANGE, flight.traveled + step);
  const next = curvePoint(flight, flight.traveled);
  if (isBlocked(game, position, next)) {
    flight.returning = true;
    return;
  }
  const length = Math.hypot(next.x - position.x, next.y - position.y, next.z - position.z) || 1;
  for (const axis of ['x', 'y', 'z']) direction[axis] = (next[axis] - position[axis]) / length;
  Object.assign(position, next);
  if (flight.traveled >= RANGE) flight.returning = true;
}

function stepFlight(game, state, flight, dt) {
  const owner = game.players.get(flight.ownerId);
  flight.age += dt;
  if (!owner?.alive || owner.deaths !== flight.deaths || flight.age > MAX_SECONDS) return removeFlight(state, flight);
  const from = { ...flight.position };
  if (!flight.returning) flyOut(game, flight, SPEED * dt);
  else if (flyBack(game, flight.position, flight.direction, owner, SPEED * dt)) return removeFlight(state, flight);
  const { x, y, z } = flight.position;
  flight.mesh.position?.set(x, y, z);
  flight.spinner.rotation.y += SPIN_SPEED * dt;
  if (!game.isHost) return;
  const parried = hitRivals(game, flight.ownerId, flight, from, WEAPONS[flight.weaponId].damage);
  if (parried) flight.returning = true;
}

export function stepBoomerangGun(game, dt) {
  const state = stateOf(game);
  for (const flight of [...state.flights]) stepFlight(game, state, flight, dt);
}

export function clearBoomerangGun(game) {
  const state = stateOf(game);
  for (const flight of [...state.flights]) removeFlight(state, flight);
  state.sides.clear();
}
