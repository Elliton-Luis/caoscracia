// Raio do Caos: o host decide quem o raio empurra e fere; a máquina da vítima move o próprio corpo.
import { PLAYER } from './config.js';
import { getRampHeightAt, hasLineOfSight } from './physics.js';
import { getRampCeilingOver } from './ramp_solid.js';
import { canStopShot, damageShield } from './riot_shield.js';
import { bodyPhysics, bodyScaleOf } from './shrink.js';
import { areAllies } from './teams.js';

const PULSE_WINDOW_MS = 1000;
const MAX_PULSES_PER_WINDOW = 10;
const MIN_PULSE_GAP_MS = 50;
const RANGE_SLACK = 4;
// Acima dos 34 m/s pedidos, para o arrasto do ar não deixar o rival abaixo disso.
const PUSH_SPEED = 36;
const MIN_LIFT = 3;
// Mira mais inclinada para baixo que isto prensa o rival em vez de levantar.
const PRESS_BELOW = -0.5;
// Com o rival encostado, só a mira acima disto o sobe.
const CLIMB_ABOVE = 0.25;
const TOUCH_GAP = 0.15;
// O que dá para subir andando conta como chão.
const STEP_HEIGHT = 0.42;
const HIT_POINT_SLACK = 3;

// No host: no máximo 10 pulsos por segundo de cada convidado.
export function admitLaserPulse(game, shooterId) {
  const pulses = (game._laserPulses ??= new Map());
  const now = game._gameTimeMs;
  const recent = (pulses.get(shooterId) ?? []).filter((at) => at <= now && now - at < PULSE_WINDOW_MS);
  const isAllowed = recent.length < MAX_PULSES_PER_WINDOW && !(now - recent.at(-1) < MIN_PULSE_GAP_MS);
  if (isAllowed) recent.push(now);
  pulses.set(shooterId, recent);
  return isAllowed;
}

// `pinned` vem do host: a máquina da vítima não decide de novo.
export function applyBeamPush(body, direction, pinned = false) {
  if (![direction?.x, direction?.y, direction?.z].every(Number.isFinite)) return;
  const along = body.vx * direction.x + body.vy * direction.y + body.vz * direction.z;
  const gain = Math.max(0, PUSH_SPEED - along);
  const rise = body.vy;
  body.vx += direction.x * gain;
  body.vy += direction.y * gain;
  body.vz += direction.z * gain;
  // O levante só vence o atrito do chão. Encostado, subiria a parede e escaparia.
  if (pinned && direction.y < CLIMB_ABOVE) body.vy = Math.min(body.vy, rise, 0);
  else if (!pinned && body.grounded && direction.y > PRESS_BELOW) body.vy = Math.max(body.vy, MIN_LIFT);
  if (body.vy > 0) body.grounded = false;
  body.beamPushed = true;
}

function touchesBox(body, { RADIUS, HEIGHT }, box) {
  if (box.maxY <= body.y + STEP_HEIGHT || box.minY - (body.y + HEIGHT) > TOUCH_GAP) return false;
  const dx = body.x - Math.max(box.minX, Math.min(box.maxX, body.x));
  const dz = body.z - Math.max(box.minZ, Math.min(box.maxZ, body.z));
  return Math.hypot(dx, dz) <= RADIUS + TOUCH_GAP;
}

function touchesRamp(body, { RADIUS, HEIGHT }, ramp) {
  const x = Math.max(ramp.minX, Math.min(ramp.maxX, body.x));
  const z = Math.max(ramp.minZ, Math.min(ramp.maxZ, body.z));
  const reach = RADIUS + TOUCH_GAP;
  if (Math.hypot(body.x - x, body.z - z) > reach || getRampHeightAt(ramp, x, z) <= body.y + STEP_HEIGHT) return false;
  const ceiling = getRampCeilingOver(ramp, body.x, body.z, reach);
  return ceiling === null || ceiling <= body.y + HEIGHT + TOUCH_GAP;
}

// Encostado em parede, caixa, teto, Muro ou lado de rampa. O chão não conta.
export function isPinned(game, player) {
  const physics = bodyPhysics(game._chaosPhysics ?? PLAYER, player);
  return game.world.getColliders().some((box) => touchesBox(player, physics, box)) ||
    (game.world.getRamps?.() ?? []).some((ramp) => touchesRamp(player, physics, ramp));
}

function eyeOf(player) {
  const height = player.crouching ? PLAYER.CROUCH_EYE_HEIGHT : PLAYER.EYE_HEIGHT;
  return { x: player.x, y: player.y + height * bodyScaleOf(player), z: player.z };
}

function seesVictim(game, eye, victim) {
  if (game.world.isShieldedFrom?.(eye, victim)) return false;
  const colliders = game.world.getColliders();
  return [0.5, 0.9, 0.15].some((part) => hasLineOfSight(eye.x, eye.y, eye.z,
    victim.x, victim.y + PLAYER.HEIGHT * part * bodyScaleOf(victim), victim.z, colliders));
}

// Do olho do atirador até o ponto atingido. Um ponto longe do corpo veio errado: vale o peito.
function beamDirection(eye, hitPoint, victim) {
  const chest = { x: victim.x, y: victim.y + PLAYER.HEIGHT * 0.5 * bodyScaleOf(victim), z: victim.z };
  const isNear = Math.hypot(hitPoint.x - chest.x, hitPoint.y - chest.y, hitPoint.z - chest.z) <= HIT_POINT_SLACK;
  const end = isNear ? hitPoint : chest;
  const length = Math.hypot(end.x - eye.x, end.y - eye.y, end.z - eye.z) || 1;
  return { x: (end.x - eye.x) / length, y: (end.y - eye.y) / length, z: (end.z - eye.z) / length };
}

function canReach(game, shooter, victim, cfg) {
  if (!victim.alive || victim === shooter || areAllies(shooter, victim) || victim.spawnProtectionTimer > 0) return false;
  if (game._matchEnded || game.coup.blocksActions) return false;
  const distance = Math.hypot(victim.x - shooter.x, victim.y - shooter.y, victim.z - shooter.z);
  return distance <= cfg.maxRange + RANGE_SLACK && seesVictim(game, eyeOf(shooter), victim);
}

function pulseVictim(game, shooter, victim, cfg, pellet) {
  const eye = eyeOf(shooter);
  if (canStopShot(game, shooter.id, victim, shooter)) {
    damageShield(game, victim, cfg.damage);
    return;
  }
  const pinned = isPinned(game, victim);
  game._emitOddWeaponEffect({ kind: 'beam_push', targetId: victim.id, weaponId: cfg.id,
    direction: beamDirection(eye, pellet.hitPoint, victim), pinned });
  if (pinned) game._hostProcessHit(shooter.id, victim.id, cfg.damage, false, false, cfg.id);
}

// Trata o pulso em jogadores e devolve só os chefes, que seguem a regra comum de dano. O Caçador não é empurrado.
export function resolveLaserPulse(game, shooterId, cfg, pellets) {
  const shooter = game.players.get(shooterId);
  const [pellet] = pellets;
  const targetId = pellet?.hitPlayerId;
  if (!shooter || !targetId) return [];
  const victim = game.players.get(targetId);
  if (!victim) return game.world.company?.getTarget(targetId) ? [pellet] : [];
  if (canReach(game, shooter, victim, cfg)) pulseVictim(game, shooter, victim, cfg, pellet);
  return [];
}
