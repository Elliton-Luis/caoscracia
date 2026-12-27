// Host: tiros, golpes, projéteis e explosões sobre os objetos colocados, e a explosão da Mina e da C4.
import { GRENADES } from './config.js';
import { creditDamage } from './lottery_shot.js';
import { MSG } from './network/protocol.js';
import { hasLineOfSight } from './physics.js';
import { boxCenter, closestPointOnBox, distanceToBox, PLACED_TYPES, placedBox } from './placed_item_shapes.js';
import { crackPlacedView } from './placed_items_view.js';

// O acerto chega arredondado pela rede.
const HIT_TOLERANCE = 0.05;
const RANGE_SLACK = 4;
const EXPLOSION_COLOR = 0xf97316;
const SELF_DAMAGE_FACTOR = 0.55;
const SWING_TOLERANCE = 0.75;
const STRIKE_HEIGHT = 1.3;

export function hurtItem(placed, item, damage, attackerId) {
  const amount = Math.round(damage);
  if (!(amount > 0) || !placed.items.has(item.id)) return;
  const { health: full, blast, solid } = PLACED_TYPES[item.itemType];
  const wasCracked = item.health < full / 2;
  item.health -= amount;
  if (item.health <= 0) {
    placed.remove(item.id, !blast);
    if (blast) explodeItem(placed, item, attackerId ?? item.ownerId, { x: item.x, y: item.y, z: item.z });
  } else if (solid && !wasCracked && item.health < full / 2) {
    crackPlacedView(placed.game.world, item);
    placed.game.net.broadcastEvent({ type: MSG.PLACED_HURT, id: item.id, health: item.health });
  }
}

// Linha de visão até o objeto, sem contar o próprio corpo dele.
function canSee(placed, from, item, target) {
  const colliders = placed.game.world.getColliders();
  const own = placedBox(item);
  const others = colliders.filter((box) => !(box.minX === own.minX && box.maxX === own.maxX &&
    box.minZ === own.minZ && box.maxZ === own.maxZ && box.minY === own.minY));
  return hasLineOfSight(from.x, from.y, from.z, target.x, target.y, target.z, others);
}

export function blastItems(placed, center, radius, damageAt, attackerId) {
  for (const item of [...placed.items.values()]) {
    if (!placed.items.has(item.id)) continue;
    const box = placedBox(item);
    const distance = distanceToBox(center, box);
    const sightPoint = PLACED_TYPES[item.itemType].solid ? closestPointOnBox(center, box) : boxCenter(box);
    if (distance > radius || !canSee(placed, center, item, sightPoint)) continue;
    hurtItem(placed, item, damageAt(distance), attackerId);
  }
}

// Segue a Granada: atinge através de parede, com queda pela distância. Quem chama já tirou o objeto do mapa.
export function explodeItem(placed, item, attackerId, point) {
  const { game } = placed;
  const { damage, radius } = PLACED_TYPES[item.itemType].blast;
  const event = {
    type: MSG.GRENADE_EXPLODE, id: `${item.id}-blast`, grenadeId: item.id, grenadeType: 'frag',
    point, radius, color: EXPLOSION_COLOR,
  };
  game._applyGrenadeExplode(event);
  game.net.broadcastEvent(event);
  const damageAt = (distance) => damage * Math.max(0.2, 1 - (distance / radius) * 0.8);
  const reactions = game._collectBlastUtilityReactions(point, radius, damageAt);
  for (const victim of game.players.values()) {
    const distance = Math.hypot(victim.x - point.x, victim.y + 0.9 - point.y, victim.z - point.z);
    if (!victim.alive || distance > radius) continue;
    const amount = Math.round(damageAt(distance) * (victim.id === attackerId ? SELF_DAMAGE_FACTOR : 1));
    game._hostProcessHit(attackerId, victim.id, amount, false, true,
      ...creditDamage(item.id, null, GRENADES[item.itemType].name));
  }
  blastItems(placed, point, radius, damageAt, attackerId);
  game._hostReactUtilities(reactions, attackerId);
}

const findItemAt = (placed, point) =>
  [...placed.items.values()].find((item) => distanceToBox(point, placedBox(item)) <= HIT_TOLERANCE);

export function shootItems(placed, shooterId, weaponCfg, pellets, damageAtDistance) {
  if (!placed.items.size || weaponCfg.explosive || weaponCfg.isGrenadeLauncher) return;
  const shooter = placed.game.players.get(shooterId);
  const totals = new Map();
  for (const pellet of pellets.slice(0, weaponCfg.pellets ?? 1)) {
    // O tiro que vara jogadores ainda termina na parede de trás.
    if ((pellet.hitPlayerId && !pellet.piercedPlayers?.length) || pellet.hitRocketId || pellet.hitGrenadeId || !pellet.hitPoint) continue;
    // O tiro que ricocheteia fere o objeto em cada quique, além do ponto final.
    for (const point of [...(pellet.bouncePoints ?? []), pellet.hitPoint]) {
      const item = findItemAt(placed, point);
      if (!item || !shooter || Math.hypot(shooter.x - item.x, shooter.y - item.y, shooter.z - item.z) >
          weaponCfg.maxRange + RANGE_SLACK) continue;
      totals.set(item, (totals.get(item) ?? 0) + damageAtDistance(pellet.distance || 0));
    }
  }
  for (const [item, damage] of totals) hurtItem(placed, item, damage, shooterId);
}

// A bolinha fere o objeto pelo dano base, sem o ajuste por distância; os outros, como nas explosões. Com o ganho por quique.
const impactDamage = (placed, rocket, weaponCfg, point) =>
  (weaponCfg?.utilityImpact === 'pellet' ? rocket.damage : placed.game._rocketBlastDamage(rocket, point)) *
  (1 + (weaponCfg?.bounceDamageBonus || 0) * (rocket.bounceCount || 0));

export function bounceRocketOnItem(placed, rocket, weaponCfg, point, itemId) {
  const item = placed.items.get(itemId);
  if (item && rocket.damage > 0 && !weaponCfg?.windImpulse) {
    hurtItem(placed, item, impactDamage(placed, rocket, weaponCfg, point), rocket.shooterId);
  }
}

// Impacto de míssil, faca ou outro projétil: direto em quem foi tocado, em área se explodir.
export function hitItemsWithRocket(placed, rocket, weaponCfg, point, attackerId) {
  if (!(rocket.damage > 0) || weaponCfg?.windImpulse) return;
  const direct = weaponCfg?.isThrowingKnife || weaponCfg?.sawDisc || ['pellet', 'flare'].includes(weaponCfg?.utilityImpact);
  const radius = direct ? 0.2 : rocket.splashRadius || 4.5;
  const source = { x: point.x - rocket.dx * 0.14, y: point.y - rocket.dy * 0.14, z: point.z - rocket.dz * 0.14 };
  const full = direct ? impactDamage(placed, rocket, weaponCfg, point) : placed.game._rocketBlastDamage(rocket, point);
  const damageAt = (distance) => (direct ? full : full * Math.max(0.25, 1 - (distance / radius) * 0.75));
  blastItems(placed, source, radius, damageAt, attackerId);
}

export function strikeItems(placed, attacker, cfg, isSkill, direction) {
  const skill = isSkill ? cfg.skill : null;
  const damage = isSkill ? skill?.damage : cfg.damage;
  // O arremesso e a investida não são golpes à distância: quem acerta é o voo ou o corpo.
  if (skill?.hostAims || !placed.items.size || !(damage > 0) || ![direction?.x, direction?.y, direction?.z].every(Number.isFinite)) return;
  if (!isStrikeReady(placed, attacker, cfg, skill)) return;
  const isAround = skill && ['ground_slam', 'reap_spin', 'golden_burst'].includes(skill.type);
  const reach = (skill ? skill.radius || skill.range || cfg.range : cfg.range) + 0.35;
  const minDot = cfg.swingType === 'thrust' ? 0.72 : 0.42;
  const eye = { x: attacker.x, y: attacker.y + STRIKE_HEIGHT, z: attacker.z };
  for (const item of [...placed.items.values()]) {
    if (!placed.items.has(item.id)) continue;
    const near = closestPointOnBox(eye, placedBox(item));
    const distance = Math.hypot(near.x - eye.x, near.y - eye.y, near.z - eye.z);
    if (distance > reach || !canSee(placed, eye, item, near)) continue;
    const dot = ((near.x - eye.x) * direction.x + (near.y - eye.y) * direction.y + (near.z - eye.z) * direction.z) /
      (distance || 1);
    if (!isAround && distance > 0.01 && dot < minDot) continue;
    hurtItem(placed, item, damage, attacker.id);
  }
}

// Arma arremessada: fere cada objeto que encosta e vê, uma vez por arremesso.
export function hitItemsWithThrown(placed, from, point, reach, damage, attackerId, alreadyHit) {
  for (const item of [...placed.items.values()]) {
    if (!placed.items.has(item.id) || alreadyHit.has(item.id)) continue;
    const box = placedBox(item);
    if (distanceToBox(point, box) > reach || !canSee(placed, from, item, closestPointOnBox(from, box))) continue;
    alreadyHit.add(item.id);
    hurtItem(placed, item, damage, attackerId);
  }
}

// O golpe do convidado chega pela rede: a cadência vale aqui também.
function isStrikeReady(placed, attacker, cfg, skill) {
  const now = placed.game._gameTimeMs;
  const key = `${cfg.id}:${skill ? 'skill' : 'swing'}`;
  attacker.placedStrikeReady ??= new Map();
  if ((attacker.placedStrikeReady.get(key) ?? 0) > now) return false;
  const interval = skill ? (skill.cooldown || 0) * 1000 : 60_000 / (cfg.rpm || 120);
  attacker.placedStrikeReady.set(key, now + interval * SWING_TOLERANCE);
  return true;
}
