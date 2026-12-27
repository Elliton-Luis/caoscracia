// Disco do Lança-Serras: atravessa jogadores e quica. Cada alvo leva um corte entre dois quiques.
import * as THREE from 'three';
import { PLAYER } from './config.js';
import { bodyScaleOf } from './shrink.js';

const DISC_RADIUS = 0.24;
const TEETH = 8;
const DISC_TILT = 0.45;

// O disco voa quase deitado; `spinner` gira no eixo do próprio disco.
export function addSawDisc(world, group, rocketId) {
  const holder = new THREE.Group();
  // Inclinado para aparecer também para quem atirou, e não só uma linha de perfil.
  holder.rotation.x = -Math.PI / 2 + DISC_TILT;
  const spinner = new THREE.Group();
  const paint = (color) => world._getCachedMat(`saw_${color}`, () => new THREE.MeshLambertMaterial({ color, flatShading: true }));
  const part = (key, create, color) => new THREE.Mesh(world._getCachedGeo(key, create), paint(color));
  const flat = (radius, height) => () => new THREE.CylinderGeometry(radius, radius, height, 12).rotateX(Math.PI / 2);
  spinner.add(part('saw_plate', flat(DISC_RADIUS, 0.035), 0xcbd5e1), part('saw_hub', flat(0.08, 0.06), 0xf97316));
  for (let i = 0; i < TEETH; i++) {
    const angle = (i / TEETH) * Math.PI * 2;
    const tooth = part('saw_tooth', () => new THREE.ConeGeometry(0.05, 0.11, 3), 0x64748b);
    tooth.position.set(Math.cos(angle) * DISC_RADIUS, Math.sin(angle) * DISC_RADIUS, 0);
    tooth.rotation.z = angle - Math.PI / 5;
    spinner.add(tooth);
  }
  holder.add(spinner);
  const hitMesh = new THREE.Mesh(
    world._getCachedGeo('saw_hit', () => new THREE.BoxGeometry(0.55, 0.22, 0.55)),
    world._getCachedMat('r_hit', () => new THREE.MeshBasicMaterial({ visible: false })),
  );
  hitMesh.userData.rocketId = rocketId;
  group.add(holder, hitMesh);
  return { spinner, hitMesh };
}

// Alvos que o disco encosta agora e que ainda não cortou desde o último quique.
export function listNewDiscCuts(disc, players) {
  const cut = [];
  for (const player of players.values()) {
    if (!player.alive || player.id === disc.shooterId || disc.cutIds.has(player.id)) continue;
    const scale = bodyScaleOf(player);
    const height = (player.crouching ? PLAYER.CROUCH_EYE_HEIGHT + 0.2 : PLAYER.HEIGHT + 0.1) * scale;
    if (Math.hypot(disc.x - player.x, disc.z - player.z) > PLAYER.RADIUS * scale + DISC_RADIUS) continue;
    if (disc.y < player.y - 0.1 || disc.y > player.y + height) continue;
    disc.cutIds.add(player.id);
    cut.push(player.id);
  }
  return cut;
}

// O disco some junto com o dono: saída, morte ou troca de arma.
export function isDiscAbandoned(disc, players) {
  const owner = players.get(disc.shooterId);
  return !owner || !owner.alive || owner.deaths !== disc.ownerDeaths || owner.weaponId !== disc.weaponId;
}
