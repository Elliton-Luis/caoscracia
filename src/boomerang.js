// Arremesso do Bumerangue: todas as telas desenham o voo; só o host decide quem ele acertou.
import * as THREE from 'three';
import { PLAYER, WEAPONS } from './config.js';
import { hasLineOfSight } from './physics.js';
import { hitItemsWithThrown } from './placed_items_damage.js';
import { absorbsShot } from './riot_shield.js';
import { bodyScaleOf } from './shrink.js';
import { createExtrudedWeaponGeometry } from './textures.js';
import { computeEyePoint } from './wall_pierce.js';

const FLIGHT_SPEED = 24;
const MAX_FLIGHT_SECONDS = 3;
const HIT_REACH = 0.45;
const CATCH_REACH = 0.6;
const CHEST_HEIGHT = 0.95;
export const SPIN_SPEED = 22;
// Inclinado para quem arremessa ver a forma, e não só o perfil.
const FLIGHT_TILT = 0.45;

let material = null;

const flightsOf = (game) => (game._boomerangs ??= new Map());

export const isBoomerangAway = (game, ownerId, weaponId) => game._boomerangs?.get(ownerId)?.weaponId === weaponId;

export function buildBoomerangMesh(weaponId, yaw) {
  material ??= new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const blade = new THREE.Mesh(createExtrudedWeaponGeometry(weaponId), material);
  blade.rotation.z = Math.PI / 2;
  blade.scale.setScalar(1.6);
  const spinner = new THREE.Group();
  spinner.add(blade);
  const tilt = new THREE.Group();
  tilt.rotation.x = FLIGHT_TILT;
  tilt.add(spinner);
  const holder = new THREE.Group();
  holder.rotation.y = yaw;
  holder.add(tilt);
  return { holder, spinner };
}

export function throwBoomerang(game, owner, cfg, direction) {
  const length = Math.hypot(direction?.x, direction?.y, direction?.z);
  if (!(length > 0) || !Number.isFinite(length)) return;
  const order = {
    weaponId: cfg.id, armed: false,
    direction: { x: direction.x / length, y: direction.y / length, z: direction.z / length },
  };
  const current = flightsOf(game).get(owner.id);
  // O convidado pega antes de o host ver a volta acabar: o pedido espera, sem encurtar o voo atual.
  // Na ida ninguém pegou ainda, então o pedido não vale.
  if (!current) launch(game, owner, order);
  else if (current.returning) current.queued = order;
}

function launch(game, owner, { weaponId, armed, direction }) {
  const { holder: mesh, spinner } = buildBoomerangMesh(weaponId, owner.yaw);
  const position = computeEyePoint(owner);
  mesh.position?.set(position.x, position.y, position.z);
  game.scene?.add(mesh);
  flightsOf(game).set(owner.id, {
    weaponId, deaths: owner.deaths, mesh, spinner, position, age: 0, traveled: 0, returning: false, armed,
    direction: { ...direction },
    hits: [new Set(), new Set()], hitItems: new Set(),
  });
}

export function armBoomerang(game, ownerId) {
  const flight = game._boomerangs?.get(ownerId);
  if (flight) (flight.queued ?? flight).armed = true;
}

function removeFlight(game, ownerId) {
  game._boomerangs.get(ownerId)?.mesh.removeFromParent?.();
  game._boomerangs.delete(ownerId);
}

// Voo que acabou com o dono vivo: o pedido que esperava sai agora.
function finishFlight(game, owner, { queued }) {
  removeFlight(game, owner.id);
  if (queued) launch(game, owner, queued);
}

export function clearBoomerangs(game) {
  for (const ownerId of [...(game._boomerangs?.keys() ?? [])]) removeFlight(game, ownerId);
}

// Devolve verdadeiro quando o bumerangue chega à mão.
function advance(game, flight, owner, dt) {
  const { position, direction } = flight;
  const step = FLIGHT_SPEED * dt;
  if (!flight.returning) {
    const next = {
      x: position.x + direction.x * step, y: position.y + direction.y * step, z: position.z + direction.z * step,
    };
    flight.traveled += step;
    const clear = !game.world.isShielded?.(position, next) &&
      hasLineOfSight(position.x, position.y, position.z, next.x, next.y, next.z, game.world.getColliders());
    if (clear) Object.assign(position, next);
    if (!clear || flight.traveled >= WEAPONS[flight.weaponId].skill.range) flight.returning = true;
    return false;
  }
  return flyBack(game, position, direction, owner, step);
}

// Um passo da volta, por dentro das paredes. Devolve verdadeiro quando o voo acaba.
export function flyBack(game, position, direction, owner, step) {
  const gap = {
    x: owner.x - position.x, y: owner.y + CHEST_HEIGHT * bodyScaleOf(owner) - position.y, z: owner.z - position.z,
  };
  const distance = Math.hypot(gap.x, gap.y, gap.z);
  if (distance <= step + CATCH_REACH) return true;
  for (const axis of ['x', 'y', 'z']) direction[axis] = gap[axis] / distance;
  const next = { ...position };
  for (const axis of ['x', 'y', 'z']) next[axis] += direction[axis] * step;
  // A Bolha corta a volta: o voo acaba ali e a arma reaparece na mão.
  if (game.world.isShielded?.(position, next)) return true;
  Object.assign(position, next);
  return false;
}

// Devolve verdadeiro quando um Escudo aparou o bumerangue.
export function hitRivals(game, ownerId, flight, from, damage) {
  let parried = false;
  const hits = flight.hits[flight.returning ? 1 : 0];
  const { position, direction } = flight;
  if (game.placed) hitItemsWithThrown(game.placed, from, position, HIT_REACH, damage, ownerId, flight.hitItems);
  for (const victim of game.players.values()) {
    if (victim.id === ownerId || !victim.alive || hits.has(victim.id)) continue;
    const scale = bodyScaleOf(victim);
    if (Math.hypot(position.x - victim.x, position.z - victim.z) > PLAYER.RADIUS * scale + HIT_REACH) continue;
    if (position.y < victim.y - 0.2 || position.y > victim.y + 2 * scale) continue;
    if (game.world.isShieldedFrom?.(from, victim)) continue;
    if (!hasLineOfSight(from.x, from.y, from.z, victim.x, victim.y + CHEST_HEIGHT * scale, victim.z,
      game.world.getColliders())) continue;
    hits.add(victim.id);
    const source = { x: victim.x - direction.x, z: victim.z - direction.z };
    if (absorbsShot(game, ownerId, victim, damage, source)) parried = true;
    else game._hostProcessHit(ownerId, victim.id, damage, false, false, flight.weaponId);
  }
  return parried;
}

// A arma some da mão enquanto está no ar.
function showHeldBoomerangs(game) {
  for (const player of game.players.values()) {
    if (WEAPONS[player.weaponId]?.skill?.type !== 'boomerang') continue;
    const held = !isBoomerangAway(game, player.id, player.weaponId);
    for (const mesh of [player.viewmodelWeapon, player.remoteWeaponMesh]) {
      if (mesh) mesh.visible = held;
    }
  }
}

export function stepBoomerangs(game, dt) {
  // Cópia: o voo que sai da fila começa a andar só no próximo passo.
  for (const [ownerId, flight] of [...(game._boomerangs ?? [])]) {
    const owner = game.players.get(ownerId);
    flight.age += dt;
    if (!owner?.alive || owner.deaths !== flight.deaths) {
      removeFlight(game, ownerId);
      continue;
    }
    if (flight.age > MAX_FLIGHT_SECONDS) {
      finishFlight(game, owner, flight);
      continue;
    }
    const from = { ...flight.position };
    if (advance(game, flight, owner, dt)) {
      finishFlight(game, owner, flight);
      continue;
    }
    flight.mesh.position?.set(flight.position.x, flight.position.y, flight.position.z);
    flight.spinner.rotation.y += SPIN_SPEED * dt;
    if (game.isHost && flight.armed) hitRivals(game, ownerId, flight, from, WEAPONS[flight.weaponId].skill.damage);
  }
  showHeldBoomerangs(game);
}
