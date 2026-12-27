// Estande da task 56, sobre o da task 55 (Game real no host e no convidado, física e paredes do World real).
// Suposições: o botão direito é input.onScopeToggle; o golpe é o gatilho; a faísca do Escudo é addImpactSparks
// com cor diferente do vermelho de sangue.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { player } from './fake_party_game.js';
import { arena, seconds } from './pack_weapons_5_range.js';

export { arena, FRAME, other, recorded, ROLES, seconds } from './pack_weapons_5_range.js';

const CATEGORY = { shrink_pistol: 'secondary', boomerang: 'melee', riot_shield: 'melee' };

// Botão direito de "id".
export function skill(game, id) {
  game.peerOf(id).game.input.onScopeToggle();
  game.frames(1);
}

// Aponta o corpo de "id" (e a câmera dele) para "yaw", nas duas telas.
export function face(game, id, yaw) {
  for (const peer of game.peers) player(peer, id).yaw = yaw;
}

// O jogador que não é o atirador do estande pega uma arma.
export function hold(game, id, category, weaponId) {
  const peer = game.peerOf(id);
  peer.game._setupBindings();
  peer.game.input.isLocked = true;
  peer.game._requestWeaponSwitch(category, weaponId);
  game.frames(20);
  assert.equal(peer.game.weapon.config.id, weaponId, `a arma ${weaponId} não existe`);
}

// Altura da área de acerto de "id" desenhada na tela de "peer" (só para quem não é o dono da tela).
// Também desenha o boneco: o estande não tem o laço de desenho, que no jogo aplica o tamanho às caixas de acerto.
export function height(peer, id, part = 'all') {
  const body = player(peer, id);
  // 0,3 s de desenho: a reação ao tiro, que inclina o boneco e aumenta a caixa, já acabou.
  for (let i = 0; i < 20; i++) body.updateVisuals(1 / 64, false);
  body.meshGroup.position.set(body.x, body.y, body.z);
  body.meshGroup.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const mesh of part === 'head' ? [body.headHitMesh] : body.getHitMeshes()) box.expandByObject(mesh);
  return box.max.y - box.min.y;
}

export function eye(peer, id) {
  const body = player(peer, id);
  return body.getEyePosition().y - body.y;
}

// O atirador encolhe o rival, a 6 m, com um tiro de verdade.
export async function shrunk(t, shooterId) {
  const game = await arena(t, shooterId, 'shrink_pistol');
  const { targetId } = game;
  const before = new Map(game.peers.filter((peer) => peer.id !== targetId).map((peer) => [peer, height(peer, targetId)]));
  game.trigger();
  game.frames(20);
  return { ...game, before };
}

// Atirador com AK-47 e rival a 6 m segurando o Escudo de frente para ele.
export async function shielded(t, shooterId, { angle = 0 } = {}) {
  const game = await arena(t, shooterId, 'ak47');
  const { targetId, peers } = game;
  hold(game, targetId, CATEGORY.riot_shield, 'riot_shield');
  face(game, targetId, Math.PI + angle);
  game.frames(1);
  const sparks = [];
  for (const peer of peers) {
    peer.game.world.addImpactSparks = (point, normal, color) => sparks.push({ peer: peer.id, x: point.x, z: point.z, color });
  }
  // Um tiro da AK, com o intervalo da cadência depois.
  const shoot = (y = 1) => {
    const rival = game.body(targetId);
    game.aim(rival.x, y, rival.z);
    game.trigger();
    game.frames(12);
  };
  const volley = (count) => { for (let i = 0; i < count; i++) shoot(); };
  // Faíscas que não são de sangue, perto do rival.
  const deflections = (peerId) => sparks.filter((s) => s.peer === peerId && s.color !== 0xef4444 &&
    Math.hypot(s.x - game.body(targetId).x, s.z - game.body(targetId).z) < 1.5);
  const wait = (value) => game.frames(seconds(value));
  return { ...game, shoot, volley, deflections, wait };
}
