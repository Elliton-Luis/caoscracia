// Pistola Clarão: o tiro explode em luz onde para. O host decide quem fica cego e por quanto tempo.
import { eyeOf } from './chaos_laser.js';
import { isClear } from './chaos_laser_deflect.js';
import { canStopShot } from './riot_shield.js';
import { areAllies } from './teams.js';

// O convidado vê o alvo atrasado em relação ao host.
const RANGE_SLACK = 1.5;
const BODY_SLACK = 2;
// A luz sai um pouco antes da superfície: o ponto exato fica dentro da parede ou na casca da Bolha.
const PULL_BACK = 0.1;

const isPoint = (point) => [point?.x, point?.y, point?.z].every(Number.isFinite);
const between = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

function pullBack(from, point) {
  const length = between(from, point);
  const share = length > PULL_BACK ? (length - PULL_BACK) / length : 0;
  return { x: from.x + (point.x - from.x) * share, y: from.y + (point.y - from.y) * share,
    z: from.z + (point.z - from.z) * share };
}

// O ponto vem de outra máquina: cada trecho até ele tem de estar livre e caber no alcance.
function burstPoint(game, shooter, config, pellet) {
  const path = [eyeOf(shooter), ...(pellet?.bouncePoints ?? []), pellet?.hitPoint];
  if (!path.every(isPoint)) return null;
  let travelled = 0;
  let point = null;
  for (let index = 1; index < path.length; index++) {
    travelled += between(path[index - 1], path[index]);
    point = pullBack(path[index - 1], path[index]);
    if (travelled > config.maxRange + RANGE_SLACK || !isClear(game, path[index - 1], point)) return null;
  }
  return point;
}

const isNearBody = (point, victim) => Math.hypot(point.x - victim.x, point.z - victim.z) <= BODY_SLACK &&
  Math.abs(point.y - victim.y - 1) <= BODY_SLACK;

function facesPoint(victim, eye, point, arcDegrees) {
  const look = { x: -Math.sin(victim.yaw) * Math.cos(victim.pitch), y: Math.sin(victim.pitch),
    z: -Math.cos(victim.yaw) * Math.cos(victim.pitch) };
  const distance = between(eye, point);
  if (!(distance > 0)) return true;
  const cos = (look.x * (point.x - eye.x) + look.y * (point.y - eye.y) + look.z * (point.z - eye.z)) / distance;
  return cos >= Math.cos((arcDegrees * Math.PI) / 180);
}

// Segundos de tela branca de quem não levou o tiro; 0 quando a luz não chega.
function nearbySeconds(game, victim, point, burst) {
  const eye = eyeOf(victim);
  const distance = between(point, eye);
  if (distance > burst.radius || !isClear(game, point, eye)) return 0;
  if (!facesPoint(victim, eye, point, burst.arcDegrees)) return burst.awaySeconds;
  const share = Math.max(0, (distance - burst.nearDistance) / (burst.radius - burst.nearDistance));
  return burst.nearSeconds + (burst.farSeconds - burst.nearSeconds) * share;
}

export function resolveFlashBurst(game, shooterId, config, pellets) {
  const shooter = game.players.get(shooterId);
  const point = shooter && burstPoint(game, shooter, config, pellets[0]);
  if (!point) return;
  game._emitOddWeaponEffect({ kind: 'flash_burst', point });
  for (const victim of game.players.values()) {
    if (victim === shooter || !victim.alive || victim.spawnProtectionTimer > 0 || areAllies(shooter, victim)) continue;
    const direct = pellets[0].hitPlayerId === victim.id && isNearBody(point, victim);
    const seconds = direct ? config.blindDuration : nearbySeconds(game, victim, point, config.flashBurst);
    if (!seconds || canStopShot(game, shooterId, victim, direct ? shooter : point)) continue;
    game._emitOddWeaponEffect({ kind: 'flash', shooterId, targetId: victim.id, weaponId: config.id,
      durationMs: Math.round(seconds * 1000) });
  }
}

export function showFlashBurst(game, point) {
  if (!isPoint(point)) return;
  game.world.addImpactSparks(point, null, 0xffffff, 24);
  game.world.addSmokePuff(point, { color: 0xffffff, startScale: 0.8, endScale: 4, duration: 0.3, maxOpacity: 0.95, vy: 0 });
  game.audio.playFlashbang(0.7, point);
}
