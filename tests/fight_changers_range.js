// Estande da task 65, sobre o da task 55 (Game real no host "a" e no convidado "b"; "c" só existe no host).
// Suposições: gatilho = fire; botão direito = input.onScopeToggle; o WebAudio do estande ganha as rampas.
import * as THREE from 'three';
import { MSG } from '../src/network/protocol.js';
import { player } from './fake_party_game.js';
import { arena, FRAME, seconds } from './pack_weapons_5_range.js';

export { arena, FRAME, player, seconds };
import { face, hold as equip } from './pack_weapons_6_range.js';
export { skill, face, height, hold as equip } from './pack_weapons_6_range.js';
export const ROLES = [['host', 'a'], ['convidado', 'b']];

export async function ready(t, id, weaponId, distance = 6) {
  const game = await arena(t, id, weaponId);
  for (const peer of game.peers) {
    addRamps(peer.game.audio.ctx);
    peer.game._setupBindings();
    peer.game.input.isLocked = true;
  }
  game.put(game.targetId, 0, -distance);
  game.heal();
  game.aim(0, 1, -distance);
  game.frames(2);
  return game;
}

function addRamps(ctx) {
  for (const create of ['createGain', 'createOscillator']) {
    const make = ctx[create];
    ctx[create] = () => {
      const node = make();
      const param = node.gain ?? node.frequency;
      for (const name of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime']) param[name] ??= () => {};
      return node;
    };
  }
}

// Um disparo e o tempo de o efeito chegar (0,5 s).
export function shoot(game, wait = 0.5) {
  game.trigger();
  game.frames(seconds(wait));
}

// Maior velocidade no chão de "id" durante "time" segundos.
export function peak(game, id = game.targetId, time = 0.5, held = {}, each = () => {}) {
  const top = { h: 0, vx: 0, vz: 0, up: 0 };
  game.frames(seconds(time), held, (i) => {
    const body = game.body(id);
    const h = Math.hypot(body.vx, body.vz);
    if (h > top.h) Object.assign(top, { h, vx: body.vx, vz: body.vz });
    top.up = Math.max(top.up, body.vy);
    each(i);
  });
  return top;
}

export const setAll = (game, id, values) => game.peers.forEach((peer) => Object.assign(player(peer, id), values));

// O convidado passa a ver "id" em "spot"; o host continua com a posição verdadeira.
export function lie(game, id, spot) {
  const [, guest] = game.peers;
  const tell = () => Object.assign(player(guest, id), spot, { vx: 0, vy: 0, vz: 0 });
  tell();
  return tell;
}

// Grava o que o convidado manda no botão direito, para repetir.
export function capture(game) {
  const [host] = game.peers;
  const receive = host.game._onEventMessage.bind(host.game);
  const log = [];
  host.game._onEventMessage = (peerId, msg) => { log.push(structuredClone(msg)); receive(peerId, msg); };
  const replay = (msg) => receive('b', structuredClone(msg));
  return { log, replay };
}

// Mapa sem as paredes de fora, para distâncias longas.
export const openMap = (game) => game.peers.forEach((peer) => {
  peer.game.world.colliders.splice(0, 4);
  peer.game.world.solidMeshes.splice(0, 4);
  peer.game.mapData.size = 600;
});

// O rival ergue o Escudo de frente para o atirador.
export function shielded(game) {
  equip(game, game.targetId, 'melee', 'riot_shield');
  face(game, game.targetId, Math.PI);
  game.frames(2);
}

export const shotsOf = (game, id) => game.shots(id).length;

export function putItem(game, itemType, x, z, { ownerId = 'c' } = {}) {
  for (const peer of game.peers) {
    peer.game.world._geoCache ??= new Map();
    peer.game.world._matCache ??= new Map();
  }
  const id = `${itemType}-${x}-${z}`;
  game.peers[0].game.placed.create({ id, itemType, ownerId, point: { x, y: 0, z }, yaw: 0, thrownAt: 0 });
  game.frames(1);
  return (peer = game.peers[0]) => [...peer.game.placed.items.values()].filter((item) => item.itemType === itemType);
}

// Meshes visíveis em cada tela: sobra de sapo, corda ou punho aparece aqui.
export function visible(game) {
  return game.peers.map((peer) => {
    let count = 0;
    for (const scene of new Set([peer.game.scene, peer.game.world.scene])) {
      scene.traverseVisible((object) => { if (object.isMesh || object.isLine) count++; });
    }
    return count;
  });
}

export function rocket(game, origin, direction, { speed = 0.5, owner = 'c' } = {}) {
  for (const peer of game.peers) {
    peer.game.world._geoCache ??= new Map();
    peer.game.world._matCache ??= new Map();
    peer.game.world.spawnRocket({ id: 'r', shooterId: owner, ownerDeaths: 0, weaponId: 'bazooka', origin, direction,
      speed, splashRadius: 4.5, damage: 136, gravity: 0 });
  }
}

export { THREE, MSG };
