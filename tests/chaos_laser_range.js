// Estande da task 58, sobre o da task 55. A arma é liberada pelo menu real antes de cada partida.
// Suposições (o contrato não fixa): o feixe é malha ou linha em cena; o som é um oscilador WebAudio
// pedido ao audio do jogo. O estande não tem o laço de desenho: laser() chama game.laserBeams.update
// depois de cada quadro, como o laço faz.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mountMenu } from './fake_menu_dom.js';
import { player } from './fake_party_game.js';
import { arena, FRAME } from './pack_weapons_5_range.js';

export { arena, FRAME, gap, ROLES, seconds } from './pack_weapons_5_range.js';
export { player };

export const ID = 'chaos_laser';
export const PULSE = 2; // o que o jogador prensado perde por pulso (task 63)
export const SLAM = 10; // o que ele perde na batida (task 63)
export const RADIUS = 0.3;

export function typeCode(t, text, options) {
  const menu = mountMenu(t, options);
  menu.$('#room-code-input').value = text;
  menu.$('#btn-join').click();
  return menu;
}

export async function laser(t, shooterId = 'a', options = {}) {
  typeCode(t, 'LASERCAOS');
  const game = await arena(t, shooterId, ID, options);
  withDrawing(game);
  return game;
}

// O WebAudio do estande só tem setTargetAtTime; o som da rajada também usa rampas.
function withRamps(ctx) {
  for (const create of ['createGain', 'createOscillator']) {
    const make = ctx[create];
    ctx[create] = () => {
      const node = make();
      const param = node.gain ?? node.frequency;
      param.setValueAtTime ??= () => {};
      param.exponentialRampToValueAtTime ??= () => {};
      return node;
    };
  }
}

// Desenho do feixe, o estado "atirando" que a interpolação entrega e a mira que os outros veem.
function withDrawing(game) {
  for (const peer of game.peers) {
    withRamps(peer.game.audio.ctx);
    const update = peer.game._fixedUpdate.bind(peer.game);
    peer.game._fixedUpdate = (dt) => { update(dt); peer.game.laserBeams?.update(dt); };
    const receive = peer.game._onStateMessage.bind(peer.game);
    peer.game._onStateMessage = (peerId, msg) => {
      receive(peerId, msg);
      const sender = player(peer, msg.id ?? peerId);
      if (sender && sender.id !== peer.id) sender.beaming = Boolean(msg.beaming);
    };
  }
  const aim = game.aim;
  game.aim = (x, y, z, id = game.shooterId) => {
    aim(x, y, z, id);
    const eye = player(game.peerOf(id), id).getEyePosition();
    const length = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
    setAll(game, id, { yaw: Math.atan2(eye.x - x, eye.z - z), pitch: Math.asin((y - eye.y) / length) });
  };
}

// Um só pulso, e alguns quadros para a rede entregar.
export function pulse(game, id = game.shooterId) {
  game.frames(1, { [id]: { fire: true } });
  game.frames(3);
}

// Segura o gatilho; com "follow", a mira acompanha o rival.
export function hold(game, count, { id = game.shooterId, follow = false, each = () => {} } = {}) {
  const track = () => {
    if (!follow) return;
    const rival = game.body(game.targetId);
    game.aim(rival.x, rival.y + 1.0, rival.z, id);
  };
  game.frames(count, { [id]: { fire: true } }, (i) => { each(i); track(); });
}

// Parede logo atrás do rival (6 m à frente): ele fica encostado e não sai do lugar.
export function backWall(game, z = -6) {
  return game.wall({ z: [z - RADIUS - 1, z - RADIUS - 0.05] });
}

export const speed = (body) => Math.hypot(body.vx, body.vy, body.vz);

export function assertStill(game, id = game.targetId) {
  const body = game.body(id);
  assert.ok(Math.hypot(body.vx, body.vz) < 0.01, `empurrado: ${body.vx}, ${body.vz}`);
  assert.ok(Math.hypot(body.x, body.z + 6) < 0.01, `saiu do lugar: ${body.x}, ${body.z}`);
}

export const setAll = (game, id, values) => game.peers.forEach((peer) => Object.assign(player(peer, id), values));

// O host cria o objeto no ponto; o convidado recebe pela rede.
export function putItem(game, itemType, x, z, { y = 0, ownerId = 'c' } = {}) {
  for (const peer of game.peers) {
    peer.game.world._geoCache ??= new Map();
    peer.game.world._matCache ??= new Map();
  }
  const id = `${itemType}-${x}-${z}`;
  game.peers[0].game.placed.create({ id, itemType, ownerId, point: { x, y, z }, yaw: 0, thrownAt: 0 });
  game.frames(1);
  return () => game.peers[0].game.placed.items.get(id);
}

// Bloco sólido numa só tela: as duas máquinas passam a discordar do cenário.
export function peerWall(peer, { x, y = [0, 7], z }) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(x[1] - x[0], y[1] - y[0], z[1] - z[0]), new THREE.MeshBasicMaterial());
  mesh.position.set((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2);
  mesh.updateMatrixWorld(true);
  peer.game.world.solidMeshes.push(mesh);
  peer.game.world.colliders.push({ minX: x[0], maxX: x[1], minY: y[0], maxY: y[1], minZ: z[0], maxZ: z[1] });
}

// Granada parada no ar, nas duas telas, já armada.
export function grenade(game, spot, { owner = 'c', fuse = 30, id = 'u', wait = 20 } = {}) {
  for (const peer of game.peers) {
    peer.game.world.spawnGrenade({ id, shooterId: owner, grenadeType: 'frag', origin: { ...spot },
      velocity: { x: 0, y: 0, z: 0 }, fuse });
  }
  const still = () => game.peers.forEach((peer) => {
    const item = peer.game.world.grenades.get(id);
    if (item) Object.assign(item, { ...spot, vx: 0, vy: 0, vz: 0 });
  });
  game.frames(wait, {}, still);
  still();
  return { still, get: (peer = game.peers[0]) => peer.game.world.grenades.get(id) };
}
