// Regras dos tiros, explosões e ventos sobre os utilitários. Não conhece o Game nem a rede.
import { hasLineOfSight } from './physics.js';
import { isCarried } from './sticky.js';

export const UTILITY_HIT_RADIUS = 0.28;
export const UTILITY_ARM_SECONDS = 0.25;
const EXPLODE_DAMAGE = 40;
const PUSH_PER_DAMAGE = 0.35;
const MAX_UTILITY_SPEED = 26;
const MIN_LIFT_SHARE = 0.2;
const MAX_HIT_GAP = 3;
const GRAVITY_PULL_SPEED = 13;
const FIELDS = ['x', 'y', 'z', 'vx', 'vy', 'vz'];

const isFinitePoint = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);
const isArmed = (grenade) => (grenade.age ?? 0) >= UTILITY_ARM_SECONDS;
const scaleVector = (v, factor) => ({ x: v.x * factor, y: v.y * factor, z: v.z * factor });
const subtract = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const length = (v) => Math.hypot(v.x, v.y, v.z);

export function listArmedUtilities(grenades) {
  // A Cola-Tudo presa a alguém não é alvo: o tiro fere a pessoa.
  return [...grenades.values()].filter((grenade) => isArmed(grenade) && !isCarried(grenade));
}

export function findTouchedUtility(grenades, from, to) {
  const segment = subtract(to, from);
  const lengthSquared = length(segment) ** 2;
  let touched = null;
  let best = Infinity;
  for (const grenade of listArmedUtilities(grenades)) {
    const offset = subtract(grenade, from);
    const along = lengthSquared > 0
      ? Math.max(0, Math.min(1, (offset.x * segment.x + offset.y * segment.y + offset.z * segment.z) / lengthSquared))
      : 0;
    const point = { x: from.x + segment.x * along, y: from.y + segment.y * along, z: from.z + segment.z * along };
    if (along >= best || length(subtract(grenade, point)) > UTILITY_HIT_RADIUS) continue;
    best = along;
    touched = { grenade, point };
  }
  return touched;
}

// Garante a parte mínima do impulso para cima sem mudar a velocidade ganha.
function liftPush(direction, speed) {
  if (direction.y >= MIN_LIFT_SHARE) return scaleVector(direction, speed);
  const flat = Math.hypot(direction.x, direction.z);
  const flatScale = flat > 1e-6 ? Math.sqrt(1 - MIN_LIFT_SHARE ** 2) / flat : 0;
  return { x: direction.x * flatScale * speed, y: MIN_LIFT_SHARE * speed, z: direction.z * flatScale * speed };
}

// Direção do tiro, desviada para o lado oposto ao ponto acertado.
function computeShotPush(grenade, from, hitPoint, damage) {
  const shot = subtract(hitPoint, from);
  const distance = length(shot);
  if (!(distance > 1e-6)) return { x: 0, y: 0, z: 0 };
  const direction = scaleVector(shot, 1 / distance);
  const offset = subtract(grenade, hitPoint);
  const along = offset.x * direction.x + offset.y * direction.y + offset.z * direction.z;
  let side = scaleVector(subtract(offset, scaleVector(direction, along)), 1 / UTILITY_HIT_RADIUS);
  const sideLength = length(side);
  if (sideLength > 1) side = scaleVector(side, 1 / sideLength);
  const aim = { x: direction.x + side.x, y: direction.y + side.y, z: direction.z + side.z };
  return liftPush(scaleVector(aim, 1 / length(aim)), damage * PUSH_PER_DAMAGE);
}

// Soma os projéteis do mesmo disparo por utilitário, antes de decidir o efeito.
export function collectShotReactions(pellets, grenades, { damage, maxPellets, origin }) {
  // Tiro sem dano (arma forjada pelo convidado) não empurra nem troca o dono.
  if (!(damage > 0)) return [];
  const hits = new Map();
  for (const pellet of pellets.slice(0, maxPellets)) {
    const grenade = grenades.get(pellet.hitGrenadeId);
    const from = pellet.bouncePoints?.at(-1) ?? origin;
    if (!grenade || !isFinitePoint(pellet.hitPoint) || !isFinitePoint(from)) continue;
    if (length(subtract(grenade, pellet.hitPoint)) > MAX_HIT_GAP) continue;
    const hit = hits.get(grenade) ?? { count: 0, sum: { x: 0, y: 0, z: 0 }, from };
    hit.count += 1;
    for (const axis of ['x', 'y', 'z']) hit.sum[axis] += pellet.hitPoint[axis];
    hits.set(grenade, hit);
  }
  return [...hits].map(([grenade, { count, sum, from }]) => ({
    grenade,
    damage: damage * count,
    gain: computeShotPush(grenade, from, scaleVector(sum, 1 / count), damage * count),
  }));
}

function listUtilitiesInReach(grenades, colliders, center, radius, excludeId = null, isShielded = null) {
  const reached = [];
  for (const grenade of grenades.values()) {
    const distance = length(subtract(grenade, center));
    if (grenade.id === excludeId || !(distance <= radius) || isCarried(grenade) || isShielded?.(center, grenade)) continue;
    if (!hasLineOfSight(center.x, center.y, center.z, grenade.x, grenade.y, grenade.z, colliders)) continue;
    reached.push({ grenade, distance });
  }
  return reached;
}

export function collectBlastReactions(grenades, colliders, { center, radius, damageAt, excludeId, isShielded }) {
  return listUtilitiesInReach(grenades, colliders, center, radius, excludeId, isShielded).map(({ grenade, distance }) => {
    const damage = Math.round(damageAt(distance));
    const away = distance > 0.001 ? scaleVector(subtract(grenade, center), 1 / distance) : { x: 0, y: 1, z: 0 };
    return { grenade, damage, gain: liftPush(away, damage * PUSH_PER_DAMAGE) };
  });
}

// Vento, impulso e puxão: empurram sem dano, por isso nunca estouram.
export function collectForceReactions(grenades, colliders, { center, radius, computeGain, isShielded }) {
  return listUtilitiesInReach(grenades, colliders, center, radius, null, isShielded)
    .map(({ grenade }) => ({ grenade, damage: 0, gain: computeGain(grenade) }));
}

export function computeGravityPull(grenade, center) {
  const toCenter = subtract(center, grenade);
  const distance = length(toCenter);
  const speed = distance > 0.1 ? GRAVITY_PULL_SPEED / distance : 0;
  return { x: toCenter.x * speed - grenade.vx, y: toCenter.y * speed - grenade.vy, z: toCenter.z * speed - grenade.vz };
}

export function computeWindPush(rocket, point, target, { radius, strength, direct = false, yaw = 0 }) {
  const dx = target.x - point.x;
  const dy = target.y - point.y;
  const dz = target.z - point.z;
  const dist = Math.hypot(dx, dy, dz);
  // Impacto direto segue o voo; a rajada em área afasta do ponto da explosão.
  const useFlightDir = direct || dist < 0.01;
  const push = strength * (direct ? 1 : 1 - (dist / radius) * 0.8);
  const y = useFlightDir ? rocket.dy : dy / dist;
  const lift = Math.abs(y) < 0.2 ? 0.2 : y;
  const upY = Math.min(18, lift * push);
  let hx = useFlightDir ? rocket.dx : dx;
  let hz = useFlightDir ? rocket.dz : dz;
  let hLen = Math.hypot(hx, hz);
  if (hLen < 0.05) {
    hx = -rocket.dx || Math.sin(yaw);
    hz = -rocket.dz || Math.cos(yaw);
    hLen = Math.hypot(hx, hz) || 1;
  }
  const rawHoriz = Math.hypot((useFlightDir ? rocket.dx : dx / dist) * push, (useFlightDir ? rocket.dz : dz / dist) * push);
  const horizMag = Math.max(Math.abs(upY), rawHoriz);
  return { x: (hx / hLen) * horizMag, y: upY, z: (hz / hLen) * horizMag };
}

export function computeImpulsePush(point, target, { radius, impulseStrength }) {
  const dx = target.x - point.x;
  const dz = target.z - point.z;
  const factor = Math.max(0.45, 1 - Math.hypot(dx, target.y - point.y, dz) / radius);
  const hLen = Math.hypot(dx, dz) || 1;
  const strength = impulseStrength * factor;
  return { x: (dx / hLen) * strength * 0.92, y: Math.max(8.5, strength * 0.72), z: (dz / hLen) * strength * 0.92 };
}

function computePushedState(grenade, gain) {
  const velocity = { x: grenade.vx + gain.x, y: grenade.vy + gain.y, z: grenade.vz + gain.z };
  const speed = length(velocity);
  const factor = speed > MAX_UTILITY_SPEED ? MAX_UTILITY_SPEED / speed : 1;
  return { id: grenade.id, x: grenade.x, y: grenade.y, z: grenade.z,
    vx: velocity.x * factor, vy: velocity.y * factor, vz: velocity.z * factor };
}

export function applyUtilityPushes(grenades, pushes) {
  if (!Array.isArray(pushes)) return;
  for (const push of pushes) {
    const grenade = grenades.get(push?.id);
    if (!grenade || !FIELDS.every((field) => Number.isFinite(push[field]))) continue;
    for (const field of FIELDS) grenade[field] = push[field];
    // Empurrada, a Cola-Tudo presa numa superfície se solta.
    if (grenade.stuck && !grenade.stuck.playerId) Object.assign(grenade, { stuck: null, touched: false });
    grenade.group.position.set(push.x, push.y, push.z);
  }
}

// Quem acertou por último vira o dono. Uma reação em cadeia pode remover o utilitário antes da vez dele.
export function resolveReactions(reactions, ownerId, grenades, { push, detonate }) {
  const isHot = (reaction) => reaction.damage >= EXPLODE_DAMAGE;
  const pushes = [];
  for (const reaction of reactions.filter((r) => !isHot(r))) {
    reaction.grenade.shooterId = ownerId;
    pushes.push(computePushedState(reaction.grenade, reaction.gain));
  }
  if (pushes.length) push(pushes);
  for (const { grenade } of reactions.filter(isHot)) {
    if (grenades.get(grenade.id) !== grenade) continue;
    grenade.shooterId = ownerId;
    detonate(grenade);
  }
}
