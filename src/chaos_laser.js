// Raio do Caos: o host decide quem o raio empurra e fere; a máquina da vítima move o próprio corpo.
import { isPinned } from './chaos_laser_contact.js';
import { trackLaserFlight } from './chaos_laser_slam.js';
import { PLAYER, WEAPONS } from './config.js';
import { startLaserFlight } from './laser_flight.js';
import { hasLineOfSight } from './physics.js';
import { doesSegmentCrossRamp } from './ramp_solid.js';
import { canStopShot, damageShield } from './riot_shield.js';
import { bodyPhysics, bodyScaleOf } from './shrink.js';
import { areAllies } from './teams.js';

const PULSE_WINDOW_MS = 1000;
const MAX_PULSES_PER_WINDOW = 10;
// Queda no vazio dentro deste prazo conta para quem empurrou.
const FALL_CREDIT_MS = 5000;
const RANGE_SLACK = 4;
const PUSH_SPEED = 75;
// Tira do chão com folga; com a mira na horizontal o voo fica perto de 2 m de altura.
const MIN_LIFT = 8;
// Mira mais inclinada para baixo que isto prensa o rival em vez de levantar.
const PRESS_BELOW = -0.5;
// Com o rival encostado, só a mira acima disto o sobe.
const CLIMB_ABOVE = 0.25;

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
export function applyBeamPush(body, direction, pinned = false, speed = PUSH_SPEED) {
  if (![direction?.x, direction?.y, direction?.z].every(Number.isFinite)) return;
  const along = body.vx * direction.x + body.vy * direction.y + body.vz * direction.z;
  const gain = Math.max(0, speed - along);
  const rise = body.vy;
  body.vx += direction.x * gain;
  body.vy += direction.y * gain;
  body.vz += direction.z * gain;
  // Com a parede a barrar a horizontal, o vertical não acumula além do que o raio dá.
  const rayRise = speed * direction.y;
  body.vy = Math.max(Math.min(rise, rayRise), Math.min(Math.max(rise, rayRise), body.vy));
  // O levante só vence o atrito do chão. Encostado, subiria a parede e escaparia.
  if (pinned && direction.y < CLIMB_ABOVE) body.vy = Math.min(body.vy, rise, 0);
  else if (!pinned && body.grounded && direction.y > PRESS_BELOW) body.vy = Math.max(body.vy, MIN_LIFT);
  if (body.vy > 0) body.grounded = false;
  startLaserFlight(body, direction.y >= CLIMB_ABOVE);
}

export function eyeOf(player) {
  const height = player.crouching ? PLAYER.CROUCH_EYE_HEIGHT : PLAYER.EYE_HEIGHT;
  return { x: player.x, y: player.y + height * bodyScaleOf(player), z: player.z };
}

export function seesVictim(game, eye, victim) {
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
export function beamDirection(eye, hitPoint, victim) {
  const { RADIUS, HEIGHT } = bodyPhysics(PLAYER, victim);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const x = clamp(hitPoint.x, victim.x - RADIUS, victim.x + RADIUS) - eye.x;
  const y = clamp(hitPoint.y, victim.y, victim.y + HEIGHT) - eye.y;
  const z = clamp(hitPoint.z, victim.z - RADIUS, victim.z + RADIUS) - eye.z;
  const length = Math.hypot(x, y, z) || 1;
  return { x: x / length, y: y / length, z: z / length };
}

function canReach(game, shooter, victim, cfg, from) {
  if (!victim.alive || victim === shooter || areAllies(shooter, victim) || victim.spawnProtectionTimer > 0) return false;
  if (game._matchEnded || game.coup.blocksActions) return false;
  const distance = Math.hypot(victim.x - shooter.x, victim.y - shooter.y, victim.z - shooter.z);
  return distance <= cfg.maxRange + RANGE_SLACK && seesVictim(game, from, victim);
}

function pulseVictim(game, shooter, victim, cfg, pellet) {
  // Depois de quicar, o raio chega da última quicada: é dela que o Escudo e a direção contam.
  const from = pellet.beamFrom ?? eyeOf(shooter);
  if (canStopShot(game, shooter.id, victim, pellet.beamFrom ?? shooter)) {
    damageShield(game, victim, cfg.damage);
    return;
  }
  const pinned = isPinned(game, victim);
  trackLaserFlight(game, shooter.id, victim, !pinned);
  game._emitOddWeaponEffect({ kind: 'beam_push', targetId: victim.id, weaponId: cfg.id,
    direction: beamDirection(from, pellet.hitPoint, victim), pinned });
  (game._beamShoves ??= new Map()).set(victim.id, { attackerId: shooter.id, weaponId: cfg.id, at: game._gameTimeMs });
  if (pinned) game._hostProcessHit(shooter.id, victim.id, cfg.pinnedDamage, false, false, cfg.id);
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
  game._beamFlights?.delete(victimId);
}

export function forgetAllShoves(game) {
  game._beamShoves?.clear();
  game._beamFlights?.clear();
}

export function forgetAuthor(game, authorId) {
  forgetShoves(game, authorId);
  for (const [victimId, shove] of game._beamShoves ?? []) {
    if (shove.attackerId === authorId) game._beamShoves.delete(victimId);
  }
  for (const [victimId, flight] of game._beamFlights ?? []) {
    if (flight.attackerId === authorId) game._beamFlights.delete(victimId);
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
  if (canReach(game, shooter, victim, cfg, pellet.beamFrom ?? eyeOf(shooter))) pulseVictim(game, shooter, victim, cfg, pellet);
  return [];
}
