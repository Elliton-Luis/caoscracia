// Estande da task 55: host "a", convidado "b" e alvo "c", com a física do World real, paredes e rede de estado.
// Suposições (o contrato não fixa): o disco mora em world.rockets; a corda é addTracer ou uma malha/linha em cena;
// o zumbido é um oscilador WebAudio pedido ao audio do jogo.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Game } from '../src/game.js';
import { MSG } from '../src/network/protocol.js';
import { FRAME, range, relay } from './grenade_range.js';
import { idleInput, place, player, sentOf } from './fake_party_game.js';
import { recorded } from './pack_weapons_1_range.js';

export { FRAME, recorded };
export const ROLES = [['host', 'a'], ['convidado', 'b']];
export const other = (id) => (id === 'a' ? 'b' : 'a');
export const seconds = (value) => Math.ceil(value / FRAME);

// WebAudio de mentira: guarda cada oscilador, os tons pedidos e de onde o som foi medido.
function fakeSound(audio) {
  const heard = { oscillators: [], sources: [] };
  const node = (extra = {}) => ({ connect: (next) => next, ...extra });
  const param = () => ({ value: 0, targets: [], setTargetAtTime(value) { this.targets.push(value); } });
  const ctx = {
    currentTime: 0, destination: node(),
    createGain: () => node({ gain: param() }),
    createStereoPanner: () => node({ pan: param() }),
    createOscillator: () => {
      const osc = node({ frequency: param(), stopped: false, start() {}, stop() { this.stopped = true; } });
      heard.oscillators.push(osc);
      return osc;
    },
  };
  Object.assign(audio, {
    ctx, sfxEnabled: true, masterVolume: 1, _ensureContext: () => ctx, computeStereoPan: () => 0,
    computeDistanceGain: (source) => { heard.sources.push({ x: source.x, z: source.z }); return 1; },
  });
  return heard;
}

export async function arena(t, shooterId, weaponId, { distance = 6 } = {}) {
  const game = await range(t, { shooterId, weaponId });
  const { host, guest, shooter, peers } = game;
  assert.equal(shooter.game.weapon.config.id, weaponId, `a arma ${weaponId} não existe`);
  const targetId = other(shooterId);
  const peerOf = (id) => (id === 'a' ? host : guest);
  const inputs = {};
  const tracers = new Map(peers.map((peer) => [peer, []]));
  const sounds = new Map();
  let frame = 0;
  for (const peer of peers) {
    peer.game.world.addTracer = (from, to) => tracers.get(peer).push({ frame, from: { ...from }, to: { ...to } });
    sounds.set(peer, fakeSound(peer.game.audio));
    peer.game.net.hasConnectedPeers = () => true;
    peer.states = [];
    peer.game.net.broadcastState = (msg) => peer.states.push(structuredClone(msg));
    peer.game.input.isLocked = true;
  }

  const render = () => peers.forEach((peer) => {
    const own = player(peer, peer.id);
    peer.game.camera.position.set(own.x, own.y + own.currentEyeHeight, own.z);
    for (const body of peer.game.players.values()) {
      body.meshGroup?.position.set(body.x, body.y, body.z);
      body.meshGroup?.updateMatrixWorld(true);
    }
  });
  // Cada máquina manda na própria posição, como a rede de estado faz no jogo.
  const mirror = () => {
    for (const peer of peers) {
      const own = player(peer, peer.id);
      const copy = player(peer === host ? guest : host, peer.id);
      for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'crouching']) copy[key] = own[key];
    }
    for (const [from, to] of [[host, guest], [guest, host]]) {
      for (const msg of from.states.splice(0)) {
        to.game._onStateMessage(from.id, msg);
        // O estande não interpola: a carga que veio na rede vai direto para o boneco.
        // O host repassa o estado do convidado: esse não volta para o dono.
        if (msg.id !== to.id) player(to, msg.id).charging = Boolean(msg.charging);
      }
    }
  };
  // Anda os dois lados; "held" dá a entrada de cada jogador nesses quadros.
  const frames = (count, held = {}, each = () => {}) => {
    // Reinstalado aqui porque spawn() do estande das granadas troca a entrada do atirador.
    for (const peer of peers) {
      inputs[peer.id] = held[peer.id] ?? {};
      peer.game.input.getMoveInput = () => ({ ...idleInput(), ...inputs[peer.id] });
    }
    for (let i = 0; i < count; i++) {
      frame++;
      render();
      host.game._fixedUpdate(FRAME);
      guest.game._fixedUpdate(FRAME);
      mirror();
      relay(host, guest);
      each(i);
    }
  };

  const put = (id, x, z, y = 0) => peers.forEach((peer) => place(peer, id, x, z, y));
  const aim = (x, y, z, id = shooterId) => {
    const eye = player(peerOf(id), id).getEyePosition();
    const direction = new THREE.Vector3(x, y, z).sub(eye).normalize();
    peerOf(id).game.camera.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), direction);
  };
  const trigger = (id = shooterId) => { frames(1, { [id]: { fire: true } }); frames(1); };
  // Segura o gatilho "count" quadros e solta.
  const charge = (count, id = shooterId) => { frames(count, { [id]: { fire: true } }); frames(3); };

  // Bloco sólido nas duas telas; devolve a função que o tira.
  const wall = ({ x = [-5, 5], y = [0, 7], z }) => {
    const box = { minX: x[0], maxX: x[1], minY: y[0], maxY: y[1], minZ: z[0], maxZ: z[1] };
    const added = peers.map((peer) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(x[1] - x[0], y[1] - y[0], z[1] - z[0]), new THREE.MeshBasicMaterial());
      mesh.position.set((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2);
      mesh.updateMatrixWorld(true);
      peer.game.world.solidMeshes.push(mesh);
      peer.game.world.colliders.push({ ...box });
      return { world: peer.game.world, mesh };
    });
    return () => added.forEach(({ world, mesh }) => {
      world.solidMeshes.splice(world.solidMeshes.indexOf(mesh), 1);
      world.colliders.splice(world.colliders.findIndex((c) => c.minZ === box.minZ && c.minX === box.minX), 1);
    });
  };
  const floor = () => peers.forEach((peer) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial());
    mesh.rotation.x = -Math.PI / 2;
    mesh.updateMatrixWorld(true);
    peer.game.world.solidMeshes.push(mesh);
  });

  const body = (id = targetId, peer = peerOf(id === 'c' ? 'a' : id)) => player(peer, id);
  const health = (id = targetId) => player(host, id).health;
  const heal = (value = 100, id = targetId) => peers.forEach((peer) => {
    const target = player(peer, id);
    if (!target.alive) target.setAlive(true);
    target.health = value;
  });
  const kill = (id, by = other(id)) => { host.game._hostProcessHit(by, id, 9999, false, false, 'ak47'); relay(host, guest); };
  const discs = (peer = host) => [...peer.game.world.rockets.values()].filter((r) => r.weaponId === 'saw_launcher');
  const shots = (id = shooterId) => sentOf(host, MSG.SHOT).filter((msg) => msg.shooterId === id);

  // Há corda ligando os dois pontos (no plano do chão) na tela de "peer"?
  const rope = (peer, from, to) => {
    const near = (p, q) => Math.hypot(p.x - q.x, p.z - q.z) < 1.5;
    const traced = tracers.get(peer).some((line) => line.frame >= frame - 2 &&
      ((near(line.from, from) && near(line.to, to)) || (near(line.from, to) && near(line.to, from))));
    let drawn = false;
    // Corpos e cenário não são corda, e uma corda não é muito maior que o vão que liga.
    const skip = new Set([...peer.game.players.values()].map((body) => body.meshGroup).concat(peer.game.world.group));
    const reach = Math.hypot(from.x - to.x, from.z - to.z) + 3;
    const look = (object) => {
      if (!object.visible || skip.has(object)) return;
      if (object.isMesh || object.isLine) {
        const box = new THREE.Box3().setFromObject(object, true);
        drawn ||= box.max.x - box.min.x <= reach && box.max.z - box.min.z <= reach && [from, to].every((p) =>
          p.x > box.min.x - 1.2 && p.x < box.max.x + 1.2 && p.z > box.min.z - 1.2 && p.z < box.max.z + 1.2);
      }
      object.children.forEach(look);
    };
    for (const scene of [peer.game.scene, peer.game.world.scene]) {
      scene?.updateMatrixWorld(true);
      if (scene) look(scene);
    }
    return traced || drawn;
  };

  // Troca de mapa de verdade (o estande das partidas usa um _loadMap de mentira). O Mapa de Teste é o mais leve.
  const changeMap = () => peers.forEach((peer) => {
    peer.game.world = null;
    peer.game._loadMap = Game.prototype._loadMap;
    peer.game._applyMapChange('shooting_range');
  });

  // Os quatro primeiros colisores de todo mapa são o muro externo (mapa de 60 m, muro de 1 m).
  for (const [x, z] of [[[-31, 31], [-31, -30]], [[-31, 31], [30, 31]], [[-31, -30], [-30, 30]], [[30, 31], [-30, 30]]]) wall({ x, z });
  put(shooterId, 0, 0);
  put(targetId, 0, -distance);
  put('c', 25, -25);
  aim(0, 1.0, -distance);
  frames(1);
  return {
    ...game, targetId, peerOf, frames, put, aim, trigger, charge, wall, floor, body, health, heal, kill, discs,
    shots, rope, changeMap, sound: (peer) => sounds.get(peer),
  };
}

export const gap = (game, from, to) => Math.hypot(game.body(from).x - game.body(to).x, game.body(from).z - game.body(to).z);
