// Raio do Caos: o host decide quem o raio empurra e fere; a máquina da vítima move o próprio corpo.
import { PLAYER, WEAPONS } from './config.js';
import { getRampHeightAt, hasLineOfSight } from './physics.js';
import { doesSegmentCrossRamp, getRampCeilingOver } from './ramp_solid.js';
import { canStopShot, damageShield } from './riot_shield.js';
import { bodyPhysics, bodyScaleOf } from './shrink.js';
import { areAllies } from './teams.js';

const PULSE_WINDOW_MS = 1000;
const MAX_PULSES_PER_WINDOW = 10;
// Queda no vazio dentro deste prazo conta para quem empurrou.
const FALL_CREDIT_MS = 5000;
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

// No host: no máximo 10 pulsos por segundo de cada convidado.
export function admitLaserPulse(game, shooterId) {
  const pulses = (game._laserPulses ??= new Map());
  const now = game._gameTimeMs;
  const recent = (pulses.get(shooterId) ?? []).filter((at) => at <= now && now - at < PULSE_WINDOW_MS);
  const isAllowed = recent.length < MAX_PULSES_PER_WINDOW;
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
  // Com a parede a barrar a horizontal, o vertical não acumula além do que o raio dá.
  const rayRise = PUSH_SPEED * direction.y;
  body.vy = Math.max(Math.min(rise, rayRise), Math.min(Math.max(rise, rayRise), body.vy));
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

// A borda segura o empurrado em qualquer altura. Quem está além dela, em cima da parede, não conta.
function touchesArenaEdge(body, { RADIUS }, half) {
  const gap = half - Math.max(Math.abs(body.x), Math.abs(body.z));
  return gap >= RADIUS - 0.01 && gap <= RADIUS + TOUCH_GAP;
}

// Encostado em parede, borda, caixa, teto, Muro ou lado de rampa. O chão não conta.
export function isPinned(game, player) {
  const physics = bodyPhysics(game._chaosPhysics ?? PLAYER, player);
  return touchesArenaEdge(player, physics, game.mapData?.size / 2) ||
    game.world.getColliders().some((box) => touchesBox(player, physics, box)) ||
    (game.world.getRamps?.() ?? []).some((ramp) => touchesRamp(player, physics, ramp));
}

function eyeOf(player) {
  const height = player.crouching ? PLAYER.CROUCH_EYE_HEIGHT : PLAYER.EYE_HEIGHT;
  return { x: player.x, y: player.y + height * bodyScaleOf(player), z: player.z };
}

function seesVictim(game, eye, victim) {
  if (game.world.isShieldedFrom?.(eye, victim)) return false;
  const colliders = game.world.getColliders();
  const ramps = game.world.getRamps?.() ?? [];
  return [0.5, 0.9, 0.15].some((part) => {
    const y = victim.y + PLAYER.HEIGHT * part * bodyScaleOf(victim);
    return hasLineOfSight(eye.x, eye.y, eye.z, victim.x, y, victim.z, colliders) &&
      !ramps.some((ramp) => doesSegmentCrossRamp(eye.x, eye.y, eye.z, victim.x, y, victim.z, ramp));
  });
}

// Do olho do atirador até o ponto atingido, trazido para dentro do corpo: um ponto forjado não vira o empurrão.
function beamDirection(eye, hitPoint, victim) {
  const { RADIUS, HEIGHT } = bodyPhysics(PLAYER, victim);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const x = clamp(hitPoint.x, victim.x - RADIUS, victim.x + RADIUS) - eye.x;
  const y = clamp(hitPoint.y, victim.y, victim.y + HEIGHT) - eye.y;
  const z = clamp(hitPoint.z, victim.z - RADIUS, victim.z + RADIUS) - eye.z;
  const length = Math.hypot(x, y, z) || 1;
  return { x: x / length, y: y / length, z: z / length };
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
  (game._beamShoves ??= new Map()).set(victim.id, { attackerId: shooter.id, weaponId: cfg.id, at: game._gameTimeMs });
  if (pinned) game._hostProcessHit(shooter.id, victim.id, cfg.damage, false, false, cfg.id);
}

// No host: quem leva o crédito se a vítima cair no vazio agora.
export function findFallCredit(game, victim) {
  const shove = game._beamShoves?.get(victim.id);
  const age = game._gameTimeMs - shove?.at;
  if (!(age >= 0 && age <= FALL_CREDIT_MS)) return null;
  const attacker = game.players.get(shove.attackerId);
  if (!attacker || areAllies(attacker, victim)) return null;
  return { attacker, weaponId: shove.weaponId, weaponName: WEAPONS[shove.weaponId].name };
}

// Morte ou renascimento: esquece o empurrão sofrido. Na saída, também os que o jogador deu.
export function forgetShoves(game, victimId) {
  game._beamShoves?.delete(victimId);
}

export function forgetAuthor(game, authorId) {
  forgetShoves(game, authorId);
  for (const [victimId, shove] of game._beamShoves ?? []) {
    if (shove.attackerId === authorId) game._beamShoves.delete(victimId);
  }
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
