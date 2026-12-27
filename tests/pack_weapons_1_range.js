// Estande da task 51: host "a" e convidado "b" atiram de verdade um no outro, com o alvo na frente.
import * as THREE from 'three';
import { MSG } from '../src/network/protocol.js';
import { armed, FRAME, relay } from './double_barrel_range.js';
import { idleInput, place, player, sentOf } from './fake_party_game.js';

export { FRAME, relay };
export const ROLES = [['host', 'a'], ['convidado', 'b']];

// Guarda cada chamada em "log" e repassa para o dublê original.
export function recorded(target, log) {
  return new Proxy(target, {
    get: (object, key) => {
      const value = object[key];
      // Campo que não é função (hunter null, mapa de mísseis) passa direto.
      if (typeof value !== 'function') return value;
      return (...args) => {
        log.push([key, ...args]);
        return value.apply(object, args);
      };
    },
  });
}

export async function duel(t, shooterId, weaponId, { distance = 3 } = {}) {
  const base = await armed(t, shooterId, weaponId);
  const { host, guest, shooter } = base;
  // Sorteio em 0: o tiro sai no centro da mira.
  Math.random.mock.mockImplementation(() => 0);
  const targetId = shooterId === 'a' ? 'b' : 'a';
  const victim = shooterId === 'a' ? guest : host;
  const peers = [host, guest];
  for (const peer of peers) {
    place(peer, shooterId, 0, 0);
    place(peer, targetId, 0, -distance);
  }
  const aim = (x, y, z) => {
    const eye = player(shooter, shooterId).getEyePosition();
    const direction = new THREE.Vector3(x, y, z).sub(eye).normalize();
    shooter.game.camera.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), direction);
  };
  const render = () => {
    for (const body of shooter.game.players.values()) {
      body.meshGroup?.position.set(body.x, body.y, body.z);
      body.meshGroup?.updateMatrixWorld(true);
    }
  };
  render();
  const aimBody = () => aim(0, 1.0, -distance);
  const aimHead = () => aim(0, 1.7, -distance);
  const aimSky = () => aim(0, 30, -distance);
  aimBody();
  const health = (id = targetId) => player(host, id).health;
  const heal = (value = 100, id = targetId) => {
    for (const peer of peers) {
      const body = player(peer, id);
      if (!body.alive) body.setAlive(true);
      body.health = value;
    }
  };
  const shots = () => sentOf(host, MSG.SHOT).filter((msg) => msg.shooterId === shooterId);
  return { ...base, peers, targetId, victim, aim, aimBody, aimHead, aimSky, render, health, heal, shots };
}

// Os dois lados andam um quadro e trocam as mensagens, com a entrada que o teste deu a cada um.
export function both({ host, guest }, frames, each = () => {}) {
  for (let i = 0; i < frames; i++) {
    each();
    host.game._fixedUpdate(FRAME);
    guest.game._fixedUpdate(FRAME);
    relay(host, guest);
  }
}

export function drive(peer, input = {}) {
  peer.game.input.getMoveInput = () => ({ ...idleInput(), ...input });
}

export const shotMessage = (weaponId, targetId, extra = {}, distance = 3) => ({
  type: MSG.SHOT, weaponId, origin: { x: 0, y: 1.6, z: 0 },
  pellets: [{ hitPoint: { x: 0, y: 1, z: -distance }, hitPlayerId: targetId, isHead: false, hitZone: 'body', distance }],
  ...extra,
});

// Injeta um tiro pronto do convidado "b" no host; devolve se o host aceitou.
export function inject(host, msg, afterMs = 0, shooterId = 'b') {
  host.game._gameTimeMs += afterMs;
  player(host, shooterId).setWeaponModel(msg.weaponId);
  const count = () => sentOf(host, MSG.SHOT).length;
  const before = count();
  host.game._handleIncomingShot(shooterId, { ...msg, shooterId });
  return count() > before;
}
