// Cria no jogo o efeito sorteado pela Loteria, pelos caminhos das armas e utilitárias originais.
import * as THREE from 'three';
import { limitPelletsToRange } from './charge_shot.js';
import { GRENADES, WEAPONS } from './config.js';
import { getRicochetLimit } from './extra_chaos.js';
import { grenadeLaunch } from './grenade_launch.js';
import {
  admitLotteryAim, createLotteryProjectileId, drawLotteryEffect, LOTTERY_EFFECTS, LOTTERY_ID, LOTTERY_NAME,
} from './lottery_shot.js';
import { createShotMessage, MSG } from './network/protocol.js';
import { Weapon } from './weapon.js';

const ROCKET_START = 0.55;
const MUZZLE_FORWARD = 0.6;
const MUZZLE_DROP = 0.13;
// Em volta do cano na tela, no espaço da câmera: à direita e abaixo da mira.
const OWN_MUZZLE = { hip: [0.24, -0.17, -1], aim: [0.14, -0.22, -1] };
// Dois papéis de Confete cabem no pool de faíscas junto com o do clique.
const CONFETTI_COLORS = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x3b82f6, 0xa855f7];
const PAPER_GRAVITY = 2.4;
const SHOT_CONFETTI = { count: 4, size: 0.75, duration: 0.65 };
const BURST_CONFETTI = { count: 11, size: 1.4, duration: 1.1 };

const pointAhead = (origin, direction, distance, drop = 0) => ({
  x: origin.x + direction.x * distance,
  y: origin.y + direction.y * distance - drop,
  z: origin.z + direction.z * distance,
});

// Papéis das seis cores que saem na direção `forward`, abrem dentro de `sideRange` e caem devagar.
function tossConfetti(world, point, forward, side, { count, size, duration }, [sideMin, sideMax]) {
  const paper = () => {
    const ahead = 0.15 + Math.random() * 0.55;
    const across = sideMin + Math.random() * (sideMax - sideMin);
    return {
      vx: forward.x * ahead + side.x * across, vy: forward.y * ahead + Math.random() * 0.85,
      vz: forward.z * ahead + side.z * across, gravity: PAPER_GRAVITY,
      duration: duration * (0.8 + Math.random() * 0.2), fragmentScale: size * (0.75 + Math.random() * 0.5),
    };
  };
  for (const color of CONFETTI_COLORS) world.addImpactSparks(point, null, color, count, paper);
}

// Quem atira vê o confete sair do cano da própria arma, para o lado de fora da mira.
export function spawnOwnConfetti(game, paper = SHOT_CONFETTI, sideRange = [0, 1]) {
  const turn = game.camera.quaternion;
  const eye = game.localPlayer.getEyePosition();
  const muzzle = new THREE.Vector3(...OWN_MUZZLE[game._isAiming ? 'aim' : 'hip']).applyQuaternion(turn).add(eye);
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(turn);
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(turn);
  tossConfetti(game.world, muzzle, forward, side, paper, sideRange);
}

function spawnRemoteConfetti(world, muzzle, direction, paper = SHOT_CONFETTI) {
  const flat = Math.hypot(direction.x, direction.z) || 1;
  const side = { x: -direction.z / flat, y: 0, z: direction.x / flat };
  tossConfetti(world, muzzle, direction, side, paper, [-0.8, 0.8]);
}

// Números da arma de origem, crédito da Loteria.
const lotteryBulletConfig = (effect) => ({ ...WEAPONS[effect.source], id: LOTTERY_ID, name: LOTTERY_NAME });

// Clique de quem atira: o host sorteia na hora. O convidado manda a mira e os acertos dos três tiros
// diretos, porque só ele vê os corpos que mirou; o host usa apenas os do efeito sorteado.
export function requestLotteryShot(game, origin, direction) {
  const aim = { origin: { x: origin.x, y: origin.y, z: origin.z }, direction: { x: direction.x, y: direction.y, z: direction.z } };
  const shooterId = game.localPlayer.id;
  const shooter = game.players.get(shooterId);
  if (game.isHost) {
    fireLotteryEffect(game, shooter, aim, (effect, cfg) => traceLotteryBullets(game, shooter, cfg, aim));
    return;
  }
  const shots = Object.fromEntries(LOTTERY_EFFECTS.filter(({ kind }) => kind === 'hitscan')
    .map((effect) => [effect.id, traceLotteryBullets(game, shooter, lotteryBulletConfig(effect), aim)]));
  game.net.broadcastEvent({ type: MSG.SHOT, shooterId, weaponId: LOTTERY_ID, ...aim, shots });
}

export function hostFireIncomingLottery(game, shooter, msg) {
  const aim = admitLotteryAim(shooter.getEyePosition(), msg, game.world.getColliders());
  if (!aim || !game._hostValidateAmmoAndCadence(shooter.id, WEAPONS[LOTTERY_ID])) return;
  shooter.spawnProtectionTimer = 0;
  game.coup.playerFired(shooter.id);
  game._markChaosShooter(shooter);
  game._forgiveRecoil(shooter.id, WEAPONS[LOTTERY_ID]);
  fireLotteryEffect(game, shooter, aim, (effect, cfg) => game._admitShotPellets(msg.shots?.[effect.id], cfg));
}

function fireLotteryEffect(game, shooter, aim, findPellets) {
  const effect = drawLotteryEffect();
  const cfg = effect.kind === 'hitscan' ? lotteryBulletConfig(effect) : null;
  const msg = {
    type: MSG.WEAPON_EFFECT, kind: 'lottery', shooterId: shooter.id, effectId: effect.id,
    origin: pointAhead(aim.origin, aim.direction, MUZZLE_FORWARD, MUZZLE_DROP), direction: aim.direction,
  };
  if (cfg) msg.pellets = findPellets(effect, cfg);
  if (effect.kind === 'rocket') {
    msg.rocket = { id: createLotteryProjectileId(shooter.id, ++game._rocketSeq),
      origin: pointAhead(aim.origin, aim.direction, ROCKET_START), direction: aim.direction };
  }
  if (effect.kind === 'grenade') {
    msg.grenade = { id: createLotteryProjectileId(shooter.id, ++game._grenadeSeq),
      ...grenadeLaunch(aim.origin, aim.direction, GRENADES[effect.source], shooter) };
  }
  applyLotteryShot(game, msg);
  game.net.broadcastEvent(msg);
  if (cfg) game._hostResolveShotDamage(shooter.id, cfg, limitPelletsToRange(msg.pellets, cfg), aim.origin);
}

function traceLotteryBullets(game, shooter, cfg, aim) {
  const origin = new THREE.Vector3(aim.origin.x, aim.origin.y, aim.origin.z);
  const direction = new THREE.Vector3(aim.direction.x, aim.direction.y, aim.direction.z);
  const pellets = new Weapon(cfg).performHitscan(
    origin, direction, game.world.spatialGrid || game.world.getSolidMeshes(), game._listShotTargetMeshes(shooter.id), true,
    game.world.getGrenadeHitMeshes(game.world.getRocketHitMeshes()), null, getRicochetLimit(cfg, game._chaosEffects),
  );
  return createShotMessage(shooter.id, LOTTERY_ID, origin, game.world.clipShot?.(origin, pellets) ?? pellets).pellets;
}

// Roda em todas as máquinas com o efeito que o host decidiu.
export function applyLotteryShot(game, msg) {
  const effect = LOTTERY_EFFECTS.find(({ id }) => id === msg.effectId);
  const shooter = game.players.get(msg.shooterId);
  if (!effect || !shooter) return;
  const isOwnShot = msg.shooterId === game.localPlayer?.id;
  if (isOwnShot) game.ui.showLotteryNotice(effect.name);
  else {
    shooter.triggerMuzzleFlash();
    spawnRemoteConfetti(game.world, msg.origin, msg.direction);
  }
  if (effect.kind === 'hitscan') showBullets(game, msg, WEAPONS[effect.source], isOwnShot);
  else if (effect.kind === 'rocket') launchRocket(game, shooter, msg.rocket, WEAPONS[effect.source], isOwnShot);
  else if (effect.kind === 'grenade') launchGrenade(game, shooter, msg.grenade, GRENADES[effect.source]);
  else {
    if (isOwnShot) spawnOwnConfetti(game, BURST_CONFETTI, [-0.7, 1.3]);
    else spawnRemoteConfetti(game.world, msg.origin, msg.direction, BURST_CONFETTI);
    game.audio.playConfetti(isOwnShot, msg.origin);
  }
}

function showBullets(game, msg, cfg, isOwnShot) {
  if (!isOwnShot) game.audio.playShoot(false, cfg.soundProfile, msg.origin);
  game._drawShotImpacts(msg.origin, msg.pellets, cfg);
}

function launchRocket(game, shooter, rocket, cfg, isOwnShot) {
  game.audio.playShoot(isOwnShot, cfg.soundProfile, isOwnShot ? null : rocket.origin);
  game._spawnWeaponRocket(shooter, cfg, rocket);
}

function launchGrenade(game, shooter, grenade, cfg) {
  game.audio.playThrow(grenade.origin);
  game.world.spawnGrenade({ ...grenade, shooterId: shooter.id, grenadeType: cfg.id, fuse: cfg.fuse, color: cfg.color });
}
