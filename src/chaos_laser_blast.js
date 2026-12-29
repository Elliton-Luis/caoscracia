// Rajada larga do Raio do Caos (botão direito): empurra num cone. O host escolhe os alvos.
import * as THREE from 'three';
import { eyeOf, seesVictim } from './chaos_laser.js';
import { isPinned } from './chaos_laser_contact.js';
import { deflectCone, directionTo } from './chaos_laser_deflect.js';
import { applyLaserRecoil } from './chaos_laser_recoil.js';
import { trackLaserFlight } from './chaos_laser_slam.js';
import { PLAYER, WEAPONS } from './config.js';
import { playBlast } from './laser_hum.js';
import { MSG } from './network/protocol.js';
import { canStopShot, damageShield } from './riot_shield.js';
import { bodyScaleOf } from './shrink.js';
import { cannotAttack } from './stun.js';
import { areAllies } from './teams.js';

export const BLAST_RANGE = 14;
export const BLAST_COOLDOWN = 1.5;
const HALF_ANGLE_COS = Math.cos((35 * Math.PI) / 180);
// Alturas do corpo: de perto, um ponto só deixaria o rival fora do cone.
const BODY_PARTS = [0.5, 0.9, 0.15];
const NEAR_SPEED = 75;
const FAR_SPEED = 45;
// Os avisos do convidado chegam com o intervalo encurtado pela rede.
const COOLDOWN_SLACK_MS = 100;
const SELF_REACH = 12;
const SELF_SCALE = 1.3;

const raycaster = new THREE.Raycaster();

function canBlast(game, shooter) {
  return Boolean(shooter?.alive) && !game._matchEnded && !game.coup.blocksActions && !cannotAttack(shooter, game._gameTimeMs);
}

// A superfície do mapa na frente da mira, até 12 m, serve de apoio para o coice.
function pushSelf(game, local, eye, aim) {
  const origin = new THREE.Vector3(eye.x, eye.y, eye.z);
  const direction = new THREE.Vector3(aim.x, aim.y, aim.z);
  raycaster.set(origin, direction);
  raycaster.far = SELF_REACH;
  const meshes = game.world.getSolidMeshesForRay?.(origin, direction, SELF_REACH) ?? game.world.getSolidMeshes();
  const [hit] = raycaster.intersectObjects(meshes, false);
  if (!hit?.face) return;
  const [pellet] = game.world.clipShot?.(eye, [{ hitPoint: hit.point, hitNormal: hit.face.normal }]) ??
    [{ hitPoint: hit.point, hitNormal: hit.face.normal }];
  applyLaserRecoil(game, local, eye, pellet, aim, SELF_SCALE);
}

export function showLaserBlast(game, shooterId, aim) {
  const shooter = game.players.get(shooterId);
  if (!shooter?.alive) return;
  game.laserBeams.blast(shooter, aim);
  playBlast(game.audio, shooter);
}

// Na máquina de quem atira: coice e desenho na hora; os alvos quem escolhe é o host.
export function tryLaserBlast(game) {
  const local = game.localPlayer;
  const cfg = game.weapon.config;
  if (!canBlast(game, local) || game.weapon.reloading) return;
  if ((game._skillCooldowns.get(cfg.id) ?? 0) > 0) {
    game.audio.playEmptyClick();
    return;
  }
  game._skillCooldowns.set(cfg.id, BLAST_COOLDOWN);
  const { x, y, z } = new THREE.Vector3(0, 0, -1).applyQuaternion(game.camera.quaternion).normalize();
  const aim = { x, y, z };
  local.spawnProtectionTimer = 0;
  game.coup.playerFired(local.id);
  pushSelf(game, local, eyeOf(local), aim);
  showLaserBlast(game, local.id, aim);
  if (game.isHost) hostLaserBlast(game, local.id, aim);
  else game.net.broadcastEvent({ type: MSG.WEAPON_EFFECT, kind: 'beam_blast_request', direction: aim });
}

function admitBlast(game, shooterId) {
  const ready = (game._blastReadyAt ??= new Map());
  const now = game._gameTimeMs;
  const readyAt = ready.get(shooterId) ?? -Infinity;
  // Uma partida nova recomeça o relógio: o prazo antigo não vale.
  if (now < readyAt - COOLDOWN_SLACK_MS && readyAt - now <= BLAST_COOLDOWN * 1000) return false;
  ready.set(shooterId, now + BLAST_COOLDOWN * 1000);
  return true;
}

function blastVictim(game, shooter, victim, eye, aim, distance) {
  const cfg = WEAPONS.chaos_laser;
  if (canStopShot(game, shooter.id, victim, shooter)) {
    damageShield(game, victim, cfg.damage);
    return;
  }
  const pinned = isPinned(game, victim);
  trackLaserFlight(game, shooter.id, victim, !pinned);
  const flat = { x: victim.x - eye.x, y: Math.max(0, victim.y - shooter.y), z: victim.z - eye.z };
  const length = Math.hypot(flat.x, flat.y, flat.z);
  const direction = length > 0.01 ? { x: flat.x / length, y: flat.y / length, z: flat.z / length } : aim;
  const speed = NEAR_SPEED - (NEAR_SPEED - FAR_SPEED) * Math.min(1, distance / BLAST_RANGE);
  game._emitOddWeaponEffect({ kind: 'beam_push', targetId: victim.id, weaponId: cfg.id, direction, pinned, speed });
  (game._beamShoves ??= new Map()).set(victim.id, { attackerId: shooter.id, weaponId: cfg.id, at: game._gameTimeMs });
}

export function hostLaserBlast(game, shooterId, direction) {
  const shooter = game.players.get(shooterId);
  if (!game.isHost || shooter?.weaponId !== 'chaos_laser' || !canBlast(game, shooter)) return;
  if (!game._allowsChaosWeapon('chaos_laser', shooterId)) return;
  const size = Math.hypot(direction?.x, direction?.y, direction?.z);
  if (!(size > 0.01 && size < Infinity) || !admitBlast(game, shooterId)) return;
  const aim = { x: direction.x / size, y: direction.y / size, z: direction.z / size };
  shooter.spawnProtectionTimer = 0;
  game._markChaosShooter(shooter);
  game.party.shoved(shooterId);
  game._emitOddWeaponEffect({ kind: 'beam_blast', shooterId, direction: aim });
  const eye = eyeOf(shooter);
  const measure = (point) => {
    const to = directionTo(eye, point);
    const cos = to.x * aim.x + to.y * aim.y + to.z * aim.z;
    return { distance: to.length, isIn: to.length <= BLAST_RANGE && cos >= HALF_ANGLE_COS };
  };
  for (const victim of game.players.values()) {
    if (!victim.alive || victim === shooter || areAllies(shooter, victim) || victim.spawnProtectionTimer > 0) continue;
    const hits = BODY_PARTS.map((part) => measure({ x: victim.x, z: victim.z, y: victim.y + PLAYER.HEIGHT * part * bodyScaleOf(victim) }));
    const distance = hits[0].distance;
    if (hits.some((hit) => hit.isIn) && seesVictim(game, eye, victim)) blastVictim(game, shooter, victim, eye, aim, distance);
  }
  deflectCone(game, shooter, (thing) => measure(thing).isIn);
}
