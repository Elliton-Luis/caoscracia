// Regra da Vaca de Paraquedas. O host escolhe o ponto, derruba a vaca e fere quem está embaixo.
import { GRENADES, PLAYER } from './config.js';
import { creditDamage } from './lottery_shot.js';
import { MSG } from './network/protocol.js';
import { getRampHeightAt, isOverHole } from './physics.js';
import { bodyTouchesBox, distanceToBox, PLACED_TYPES, placedBox, snapYaw } from './placed_item_shapes.js';
import { crackPlacedView } from './placed_items_view.js';
import { bodyScaleOf } from './shrink.js';

const DAMAGE = 60;
const PUSH_SPEED = 9;
const PUSH_LIFT = 0.35;
const MOO_GAP = 0.8;
// Distância livre em volta da bandeira, do dispositivo e do respawn.
const CLEAR_REACH = 1.2;
const CLEAR_HEIGHT = 2;
const EDGE = 0.05;
const SHIFT_DISTANCES = [2, 3.5, 5];

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const overlaps = (box, area) => area.maxX > box.minX + EDGE && area.minX < box.maxX - EDGE &&
  area.maxZ > box.minZ + EDGE && area.minZ < box.maxZ - EDGE;

const boxAt = (spot, yaw) => placedBox({ itemType: 'cow_drop', ...spot, yaw });

// O topo mais alto que o corpo da vaca toca; sobre o vazio, nenhum.
function findSurface(world, mapData, x, z, yaw) {
  const box = boxAt({ x, y: 0, z }, yaw);
  let top = isOverHole(mapData.groundHoles, x, z) ? -Infinity : 0;
  for (const solid of world.getColliders()) {
    // O Muro e a vaca de outra pessoa não seguram: o pouso os quebra.
    if (!world.placedSolids?.has(solid) && overlaps(box, solid)) top = Math.max(top, solid.maxY);
  }
  for (const ramp of world.ramps ?? []) {
    if (!overlaps(box, ramp)) continue;
    for (const px of [box.minX, box.maxX]) {
      for (const pz of [box.minZ, box.maxZ]) {
        top = Math.max(top, getRampHeightAt(ramp, clamp(px, ramp.minX, ramp.maxX), clamp(pz, ramp.minZ, ramp.maxZ)));
      }
    }
  }
  return Number.isFinite(top) ? top : null;
}

export function protectedPoints(game) {
  const flag = game.flagRound;
  return [...(game.mapData.spawns ?? []), flag?.home, flag?.position, ...(game.coup.places?.sites ?? []),
    game.coup.round?.dropped, game.coup.round?.armedAt].filter(Boolean);
}

export const coversPoint = (box, points) => points.some((point) => {
  const y = point.y ?? 0;
  return Math.abs(box.minY - y) < CLEAR_HEIGHT && distanceToBox({ x: point.x, y: box.minY, z: point.z }, box) < CLEAR_REACH;
});

// O ponto do marcador; se ele tapar a passagem, o ponto livre mais perto.
function findLanding(game, point, yaw) {
  const { world, mapData } = game;
  const size = boxAt({ x: 0, y: 0, z: 0 }, yaw);
  const limitX = mapData.size / 2 - size.maxX, limitZ = mapData.size / 2 - size.maxZ;
  const points = protectedPoints(game);
  const shifts = SHIFT_DISTANCES.flatMap((distance) => Array.from({ length: 8 }, (_, i) =>
    [Math.cos((i * Math.PI) / 4) * distance, Math.sin((i * Math.PI) / 4) * distance]));
  for (const [dx, dz] of [[0, 0], ...shifts]) {
    const x = clamp(point.x + dx, -limitX, limitX), z = clamp(point.z + dz, -limitZ, limitZ);
    const y = findSurface(world, mapData, x, z, yaw);
    if (y !== null && !coversPoint(boxAt({ x, y, z }, yaw), points)) return { x, y, z };
  }
  return null;
}

export function startCowDrop(placed, item) {
  const yaw = snapYaw(item.yaw);
  const point = findLanding(placed.game, item.point, yaw);
  if (point) placed.create({ ...item, itemType: 'cow_fall', point, yaw });
}

function crushSolids(placed, box, ownerId) {
  for (const item of [...placed.items.values()]) {
    if (!PLACED_TYPES[item.itemType].solid || (item.itemType === 'cow_drop' && item.ownerId === ownerId)) continue;
    const other = placedBox(item);
    if (overlaps(box, other) && box.maxY > other.minY + EDGE && box.minY < other.maxY - EDGE) placed.remove(item.id, true);
  }
}

function isUnder(player, box) {
  const scale = bodyScaleOf(player);
  return player.alive && bodyTouchesBox(player, box, PLAYER.RADIUS * scale, PLAYER.HEIGHT * scale);
}

function pushAside(game, victim, box) {
  const axis = box.maxX - box.minX < box.maxZ - box.minZ ? 'x' : 'z';
  const center = axis === 'x' ? (box.minX + box.maxX) / 2 : (box.minZ + box.maxZ) / 2;
  const side = Math.sign(victim[axis] - center) || 1;
  const length = Math.hypot(1, PUSH_LIFT);
  const direction = { x: 0, y: PUSH_LIFT / length, z: 0, [axis]: side / length };
  game._emitOddWeaponEffect({ kind: 'beam_push', targetId: victim.id, direction, pinned: false, speed: PUSH_SPEED });
}

// No host: a queda acabou.
export function landCow(placed, fall) {
  const { game } = placed;
  const { id, ownerId, x, y, z, yaw, thrownAt } = fall;
  placed.remove(id);
  if (!game.players.has(ownerId)) return;
  const box = boxAt({ x, y, z }, yaw);
  crushSolids(placed, box, ownerId);
  const under = [...game.players.values()].filter((player) => isUnder(player, box));
  // Antes do pouso virar sólido: quem morre aqui não precisa sair de dentro da vaca.
  for (const victim of under) {
    game._hostProcessHit(ownerId, victim.id, DAMAGE, false, true, ...creditDamage(id, null, GRENADES.cow_drop.name));
  }
  placed.create({ id, itemType: 'cow_drop', ownerId, point: { x, y, z }, yaw, thrownAt });
  for (const victim of under.filter((player) => player.alive)) {
    // A cópia do convidado sai já no host; a posição que ele mandar vale depois.
    placed.moveBody(victim);
    pushAside(game, victim, box);
  }
}

// No convidado: o aviso de dano do host.
export function showHurt(game, item, health) {
  item.health = health;
  if (item.itemType === 'cow_drop') mooAt(game, item);
  if (health < PLACED_TYPES[item.itemType].health / 2) crackPlacedView(game.world, item);
}

export function mooAt(game, item) {
  game.audio.playCowMoo({ x: item.x, y: item.y + 1, z: item.z });
}

// No host: o tiro faz a vaca mugir em todas as máquinas.
export function mooOnShot(placed, item) {
  if (item.age < (item.nextMooAt ?? 0)) return;
  item.nextMooAt = item.age + MOO_GAP;
  mooAt(placed.game, item);
  placed.game.net.broadcastEvent({ type: MSG.PLACED_HURT, id: item.id, health: item.health });
}
