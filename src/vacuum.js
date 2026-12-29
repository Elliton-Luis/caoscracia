// Aspirador: suga o que voa e anda, puxa rivais devagar e cospe de volta. O host decide tudo.
import * as THREE from 'three';
import { eyeOf, seesVictim } from './chaos_laser.js';
import { directionTo, isClear, isLoose, isMoving, isRocket } from './chaos_laser_deflect.js';
import { WEAPONS } from './config.js';
import { canAffect, canUseFightWeapon } from './fight_admit.js';
import { startLaserFlight } from './laser_flight.js';
import { MSG } from './network/protocol.js';
import { bodyScaleOf } from './shrink.js';
import { admitSpit, spitLast, storeThing, TANK_LIMIT, tankOf } from './vacuum_tank.js';

const SUCK_RANGE = 10;
const SUCK_COS = Math.cos((25 * Math.PI) / 180);
const CAPTURE_DISTANCE = 1;
const OBJECT_SPEED = 21;
const RIVAL_SPEED = 10.5;
// Entre dois pulsos de sucção o efeito continua; sem pulso novo, acaba.
const PULSE_MS = 100;
const HOLD_MS = 180;
const MIN_PULSE_MS = 70;
const PUFF_RANGE = 8;
const PUFF_SPEED = 8;
const PUFF_COOLDOWN_MS = 1500;
const SOUND_GAP_MS = 350;

const isVacuum = (player) => WEAPONS[player?.weaponId]?.fight === 'vacuum';

function readAim(direction) {
  const size = Math.hypot(direction?.x, direction?.y, direction?.z);
  if (!(size > 0.01 && size < Infinity)) return null;
  return { x: direction.x / size, y: direction.y / size, z: direction.z / size };
}

function isInCone(eye, aim, point, range) {
  const to = directionTo(eye, point);
  return to.length <= range && to.x * aim.x + to.y * aim.y + to.z * aim.z >= SUCK_COS;
}

// Distância até o corpo, dos pés aos olhos: a galinha no chão também chega.
function gapToBody(player, thing) {
  const y = Math.max(player.y, Math.min(eyeOf(player).y, thing.y));
  return Math.hypot(thing.x - player.x, thing.y - y, thing.z - player.z);
}

const chestOf = (player) => ({ x: player.x, y: player.y + 1.1 * bodyScaleOf(player), z: player.z });

// O que acabou de ser cuspido ainda não volta para o cano.
const isFree = (game, thing) => !(thing.noSuckUntil > game._gameTimeMs);

const listSuckable = (game) => [['rocket', game.world.rockets, isRocket], ['grenade', game.world.grenades, isLoose],
  ['item', game.placed.items, isMoving]].flatMap(([group, things, isTarget]) =>
  [...things.values()].filter((thing) => isTarget(thing) && isFree(game, thing)).map((thing) => ({ group, thing })));

function pullThing(game, shooter, group, thing) {
  const to = directionTo(thing, chestOf(shooter));
  const velocity = { vx: to.x * OBJECT_SPEED, vy: to.y * OBJECT_SPEED, vz: to.z * OBJECT_SPEED };
  if (group === 'item') {
    Object.assign(thing, velocity, { vy: Math.max(2, velocity.vy), grounded: false });
    startLaserFlight(thing, true);
  }
  // Enquanto é puxado, é de quem suga: não explode nele nem o persegue.
  game._emitOddWeaponEffect({ kind: 'beam_deflect', group, id: thing.id, ownerId: shooter.id,
    ownerDeaths: shooter.deaths, x: thing.x, y: thing.y, z: thing.z, ...velocity });
}

function hostPulse(game, shooter, aim) {
  const eye = eyeOf(shooter);
  game._emitOddWeaponEffect({ kind: 'fight_suck', shooterId: shooter.id, direction: aim });
  for (const victim of game.players.values()) {
    if (!canAffect(game, shooter, victim, SUCK_RANGE) || !isInCone(eye, aim, chestOf(victim), SUCK_RANGE)) continue;
    game._emitOddWeaponEffect({ kind: 'fight_pull', targetId: victim.id, point: eye });
  }
  if ((tankOf(game, shooter.id)?.items.length ?? 0) >= TANK_LIMIT) return;
  for (const { group, thing } of listSuckable(game)) {
    if (isInCone(eye, aim, thing, SUCK_RANGE) && isClear(game, eye, thing)) pullThing(game, shooter, group, thing);
  }
}

export function hostSuck(game, shooterId, direction) {
  const shooter = game.players.get(shooterId);
  const aim = readAim(direction);
  if (!game.isHost || !aim || !isVacuum(shooter) || !canUseFightWeapon(game, shooter)) return;
  if (!game._allowsChaosWeapon(shooter.weaponId, shooterId)) return;
  const sucking = (game._vacuumSucking ??= new Map());
  const previous = sucking.get(shooterId);
  const age = game._gameTimeMs - (previous?.at ?? -Infinity);
  if (age >= 0 && age < MIN_PULSE_MS) return;
  sucking.set(shooterId, { at: game._gameTimeMs, aim });
  shooter.spawnProtectionTimer = 0;
  game._markChaosShooter(shooter);
  hostPulse(game, shooter, aim);
}

// No host, a cada passo: o que chegou a 1 m entra no tanque.
export function stepSucking(game) {
  for (const [shooterId, { at }] of game._vacuumSucking ?? []) {
    const shooter = game.players.get(shooterId);
    if (!isVacuum(shooter) || !canUseFightWeapon(game, shooter) || game._gameTimeMs - at > HOLD_MS) {
      game._vacuumSucking.delete(shooterId);
      continue;
    }
    for (const { group, thing } of listSuckable(game)) {
      if ((tankOf(game, shooterId)?.items.length ?? 0) >= TANK_LIMIT) break;
      if (gapToBody(shooter, thing) <= CAPTURE_DISTANCE && isClear(game, eyeOf(shooter), chestOf(shooter))) {
        storeThing(game, shooter, group, thing);
      }
    }
  }
}

function puff(game, shooter, aim) {
  const ready = (game._puffReadyAt ??= new Map());
  const wait = (ready.get(shooter.id) ?? -Infinity) - game._gameTimeMs;
  if (wait > 0 && wait <= PUFF_COOLDOWN_MS) return;
  ready.set(shooter.id, game._gameTimeMs + PUFF_COOLDOWN_MS);
  const eye = eyeOf(shooter);
  game._emitOddWeaponEffect({ kind: 'fight_puff', shooterId: shooter.id, direction: aim });
  for (const victim of game.players.values()) {
    if (!canAffect(game, shooter, victim, PUFF_RANGE) || !seesVictim(game, eye, victim) ||
        !isInCone(eye, aim, chestOf(victim), PUFF_RANGE)) continue;
    const away = directionTo(eye, chestOf(victim));
    game._emitOddWeaponEffect({ kind: 'beam_push', targetId: victim.id, direction: away, pinned: false, speed: PUFF_SPEED });
  }
}

export function hostSpit(game, shooterId, direction) {
  const shooter = game.players.get(shooterId);
  const aim = readAim(direction);
  if (!game.isHost || !aim || !isVacuum(shooter) || !canUseFightWeapon(game, shooter)) return;
  if (!game._allowsChaosWeapon(shooter.weaponId, shooterId) || !admitSpit(game, shooterId)) return;
  shooter.spawnProtectionTimer = 0;
  const eye = eyeOf(shooter);
  // O objeto nasce à frente; com parede colada, nasce nos olhos.
  const ahead = { x: eye.x + aim.x, y: eye.y + aim.y, z: eye.z + aim.z };
  if (!spitLast(game, shooter, isClear(game, eye, ahead) ? ahead : eye, aim)) puff(game, shooter, aim);
}

function localAim(game) {
  return readAim(new THREE.Vector3(0, 0, -1).applyQuaternion(game.camera.quaternion));
}

function send(game, kind, host) {
  const local = game.localPlayer;
  const direction = localAim(game);
  if (game.isHost) host(game, local.id, direction);
  else game.net.broadcastEvent({ type: MSG.WEAPON_EFFECT, kind, direction });
}

// Gatilho segurado: um pedido de sucção por pulso.
export function useVacuum(game) {
  const local = game.localPlayer;
  local.spawnProtectionTimer = 0;
  if (game._gameTimeMs - (game._suckSentAt ?? -Infinity) < PULSE_MS - 5 && game._gameTimeMs >= game._suckSentAt) return;
  game._suckSentAt = game._gameTimeMs;
  send(game, 'fight_suck_request', hostSuck);
}

export function spitVacuum(game) {
  if (!canUseFightWeapon(game, game.localPlayer)) return;
  game.coup.playerFired(game.localPlayer.id);
  send(game, 'fight_spit_request', hostSpit);
}

// Poeira no cone, do cano para fora (sopro) ou de fora para o cano (sucção).
function drawCone(game, shooter, aim, isPuff) {
  const eye = eyeOf(shooter);
  for (const distance of [2, 4, 7]) {
    const jitter = () => (Math.random() - 0.5) * distance * 0.5;
    const point = { x: eye.x + aim.x * distance + jitter(), y: eye.y + aim.y * distance + jitter() - 0.3,
      z: eye.z + aim.z * distance + jitter() };
    game.world.addSmokePuff?.(point, { color: isPuff ? 0xffffff : 0x93c5fd, startScale: 0.35, endScale: 0.1,
      duration: 0.25, maxOpacity: 0.55, vy: 0 });
  }
}

export function showSuck(game, { shooterId, direction }, isPuff = false) {
  const shooter = game.players.get(shooterId);
  if (!shooter?.alive) return;
  drawCone(game, shooter, direction, isPuff);
  if (!isPuff && game._gameTimeMs - (shooter.oddStatus.suckSoundAt ?? -Infinity) < SOUND_GAP_MS) return;
  shooter.oddStatus.suckSoundAt = game._gameTimeMs;
  const isLocal = shooter === game.localPlayer;
  game.audio.playWindBurst(isLocal, isPuff, isLocal ? null : shooter);
}

export function markPull(game, { targetId, point }) {
  const victim = game.players.get(targetId);
  if (!victim?.alive) return;
  game.party.shoved(victim.id);
  victim.oddStatus.vacuumPull = { x: point.x, z: point.z, until: game._gameTimeMs + HOLD_MS };
}

export function pullByVacuum(game, body, input) {
  const pull = body.oddStatus?.vacuumPull;
  if (!pull || game._gameTimeMs >= pull.until) return;
  const x = pull.x - body.x, z = pull.z - body.z, distance = Math.hypot(x, z);
  if (distance < 1) return;
  input.pullX = (input.pullX ?? 0) + (x / distance) * RIVAL_SPEED;
  input.pullZ = (input.pullZ ?? 0) + (z / distance) * RIVAL_SPEED;
}
