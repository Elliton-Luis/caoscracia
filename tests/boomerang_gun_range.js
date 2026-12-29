// Estande da task 68, sobre o da task 55: host "a", convidado "b" e "c", com Game real nos dois.
// O voo é lido nas malhas novas da cena: o contrato não diz onde o bumerangue mora.
import * as THREE from 'three';
import { player } from './fake_party_game.js';
import { arena, seconds } from './pack_weapons_5_range.js';

export { arena, FRAME, ROLES, seconds } from './pack_weapons_5_range.js';
export const ID = 'boomerang_gun';
// A 19,5 m, perto do fim da ida: a curva já cruza a mira.
export const FAR = 19.5;

export async function ready(t, shooterId, distance = FAR) {
  const game = await arena(t, shooterId, ID, { distance });
  game.heal(500);
  game.heal(500, 'c');
  game.aim(0, 1.1, -distance);
  const taken = (id) => 500 - game.health(id);
  const hold = (time) => game.frames(seconds(time), { [shooterId]: { fire: true } });
  const wait = (time) => game.frames(seconds(time));
  return { ...game, taken, hold, wait };
}

const sceneOf = (peer) => [...new Set([peer.game.scene, peer.game.world.scene])].filter(Boolean);

// Malhas do cenário e do mundo, sem os bonecos.
export function meshes(peer) {
  const bodies = new Set([...peer.game.players.values()].map((body) => body.meshGroup));
  const found = [];
  const walk = (node) => {
    if (bodies.has(node) || node === peer.game.camera || !node.visible) return;
    if (node.isMesh || node.isSprite) found.push(node);
    node.children.forEach(walk);
  };
  sceneOf(peer).forEach(walk);
  return found;
}

// Um tiro; devolve, por tela, o caminho do que apareceu na cena: {x, y, z} a cada quadro.
export function flight(game, time = 2.4, each = () => {}) {
  const before = new Map(game.peers.map((peer) => [peer, new Set(meshes(peer))]));
  const paths = new Map(game.peers.map((peer) => [peer, []]));
  const sample = () => {
    for (const peer of game.peers) {
      sceneOf(peer).forEach((scene) => scene.updateMatrixWorld(true));
      const fresh = meshes(peer).filter((mesh) => !before.get(peer).has(mesh));
      const points = fresh.map((mesh) => new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld));
      if (!points.length) continue;
      const sum = points.reduce((all, point) => all.add(point), new THREE.Vector3());
      paths.get(peer).push(sum.divideScalar(points.length));
    }
  };
  game.trigger();
  sample();
  for (let i = 0; i < seconds(time); i++) {
    each(i);
    game.frames(1);
    sample();
  }
  return { paths, before };
}

export const left = (peer, before) => meshes(peer).filter((mesh) => !before.get(peer).has(mesh)).length;

export function team(game, ids) {
  for (const peer of game.peers) for (const [id, side] of Object.entries(ids)) player(peer, id).teamId = side;
}
