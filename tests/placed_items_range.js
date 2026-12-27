// Estande da task 53: Game e World reais no host "a" e no convidado "b"; "c" é um alvo sem tela.
// Os nomes das mensagens e do HUD ficam neste arquivo.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Game } from '../src/game.js';
import { MSG } from '../src/network/protocol.js';
import { World } from '../src/world.js';
import { armed, FRAME, relay } from './double_barrel_range.js';
import { connect, idleInput, openMap, place, player, sentOf } from './fake_party_game.js';

export { FRAME, relay };
export const TYPES = ['frog_mine', 'c4', 'instant_wall', 'trampoline'];
export const ADD = MSG.PLACED_ADD ?? 'placed_add';
export const REMOVE = MSG.PLACED_REMOVE ?? 'placed_remove';
// PLACED_ADD { id, itemType, ownerId, point, yaw } e PLACED_REMOVE { id }.
const read = (msg) => ({ id: msg.id, type: msg.itemType, ownerId: msg.ownerId, point: msg.point });
// HUD: ui.setDetonatorReady(boolean).
export const detonatorShown = (peer) => Boolean(peer.ui.filter(([name]) => name === 'setDetonatorReady').at(-1)?.[1]);

const STEP = 0.05;
// Parede alta a leste e laje a oeste, longe de tudo, para a C4 grudar.
export const yardMap = ({ obstacles = [], ramps = [] } = {}) => openMap('placed_yard', 'deathmatch', { ramps, obstacles: [
  ...obstacles,
  { x: 15, y: 2, z: -3, w: 6, h: 4, d: 1, mat: 'crate' },
  { x: -15, y: 3.2, z: 0, w: 8, h: 0.4, d: 8, mat: 'crate' },
] });

function realWorld(peer, extra) {
  peer.game.mapData = yardMap(extra);
  peer.game.world = new World(peer.game.scene, peer.game.mapData);
}

export const sceneMeshes = (peer) => {
  const bodies = new Set([...peer.game.players.values()].map((body) => body.meshGroup));
  const found = [];
  const walk = (node) => {
    if (bodies.has(node)) return;
    if (node.isMesh || node.isLine || node.isSprite || node.isPoints) found.push(node);
    node.children.forEach(walk);
  };
  walk(peer.game.scene);
  return found;
};

export const attached = (peer, mesh) => {
  for (let node = mesh; node; node = node.parent) {
    if (!node.visible) return false;
    if (node === peer.game.scene) return true;
  }
  return false;
};

export async function yard(t, { shooterId = 'a', map } = {}) {
  const base = await armed(t, shooterId, 'ak47');
  const { host, guest } = base;
  Math.random.mock.mockImplementation(() => 0);
  const peers = [host, guest];
  peers.forEach((peer) => realWorld(peer, map));
  const peerOf = (id) => (id === 'b' ? guest : host);
  const stand = (id, x, z, y = 0) => peers.forEach((peer) => player(peer, id) && place(peer, id, x, z, y));
  const park = () => { stand('a', 22, 22); stand('b', -22, 22); stand('c', 22, -22); };
  park();
  const baseColliders = new Map(peers.map((peer) => [peer, new Set(peer.game.world.getColliders())]));
  const colliders = (peer = host) => peer.game.world.getColliders().filter((box) => !baseColliders.get(peer).has(box));
  const boxOf = (list) => list.reduce((all, b) => all.union(new THREE.Box3(
    new THREE.Vector3(b.minX, b.minY, b.minZ), new THREE.Vector3(b.maxX, b.maxY, b.maxZ))), new THREE.Box3());

  const step = (frames = 1, dt = STEP, each = () => {}) => {
    for (let i = 0; i < frames; i++) {
      host.game._fixedUpdate(dt);
      guest.game._fixedUpdate(dt);
      relay(host, guest);
      each();
    }
  };
  const wait = (seconds) => step(Math.round(seconds / STEP));
  const adds = (type) => sentOf(host, ADD).map(read).filter((item) => !type || item.type === type);
  const removedIds = () => sentOf(host, REMOVE).map((msg) => msg.id);
  const live = (type) => adds(type).filter((item) => !removedIds().includes(item.id));
  const alive = (item) => !removedIds().includes(item.id);

  const aim = (id, x, y, z) => {
    const peer = peerOf(id);
    const direction = new THREE.Vector3(x, y, z).sub(player(peer, id).getEyePosition()).normalize();
    peer.game.camera.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), direction);
  };
  // Aperta a tecla Q (slot 0) com a utilitária equipada; o input.js liga KeyQ a este callback.
  const press = (type, id = shooterId) => {
    const peer = peerOf(id);
    if (peer !== base.shooter) { peer.game._setupBindings(); peer.game.input.isLocked = true; }
    peer.game.equippedUtilities = [type, 'flash'];
    peer.game.input.onGrenadePressed(0);
    relay(host, guest);
  };
  // Arremesso de verdade, da origem, para a frente e para baixo (ou na direção dada).
  const toss = (type, { by = shooterId, from = [0, 0], look = [0, -0.7, -0.7] } = {}) => {
    stand(by, ...from);
    const eye = player(peerOf(by), by).getEyePosition();
    aim(by, eye.x + look[0], eye.y + look[1], eye.z + look[2]);
    press(type, by);
  };
  // Arremessa e espera assentar. Devolve o objeto, com as malhas novas de cada tela.
  const put = (type, options = {}) => {
    const before = new Map(peers.map((peer) => [peer, new Set(sceneMeshes(peer))]));
    const known = adds().length;
    toss(type, options);
    for (let i = 0; i < 100 && adds().length === known; i++) step();
    const item = adds()[known];
    assert.ok(item, `${type} não virou um objeto no mapa (nenhum PLACED_ADD)`);
    stand(options.by ?? shooterId, -22, -22);
    // A C4 só detona 0,5 s depois do arremesso.
    wait(0.6);
    const meshes = new Map(peers.map((peer) => [peer, sceneMeshes(peer).filter((m) => !before.get(peer).has(m))]));
    return { ...item, meshes };
  };
  const centerOf = (item, peer = host) => {
    peer.game.scene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const mesh of item.meshes.get(peer)) if (attached(peer, mesh)) box.expandByObject(mesh);
    assert.ok(!box.isEmpty(), `${item.type} sem malha na tela de ${peer.id}`);
    return box.getCenter(new THREE.Vector3());
  };
  const render = (peer) => {
    peer.game.scene.updateMatrixWorld(true);
    for (const body of peer.game.players.values()) {
      body.meshGroup?.position.set(body.x, body.y, body.z);
      body.meshGroup?.updateMatrixWorld(true);
    }
  };
  // Um quadro com o gatilho apertado, mirando no ponto.
  const trigger = (point, id = shooterId) => {
    const peer = peerOf(id);
    peers.forEach(render);
    aim(id, point.x, point.y, point.z);
    peer.game.input.getMoveInput = () => ({ ...idleInput(), fire: true });
    peer.game._fixedUpdate(FRAME);
    peer.game.input.getMoveInput = idleInput;
    relay(host, guest);
  };
  const equip = (category, weaponId, id = shooterId) => {
    peerOf(id).game._requestWeaponSwitch(category, weaponId);
    relay(host, guest);
    wait(1.5);
  };
  // Atira de verdade no objeto, a 3 m dele.
  const shoot = (item, id = shooterId) => {
    const center = centerOf(item, peerOf(id));
    stand(id, item.point.x, item.point.z + 3);
    trigger(center, id);
    wait(0.3);
  };
  const infinite = () => peers.forEach((peer) => { peer.game._chaosEffects = { infiniteAmmo: true }; });
  // Uma Granada de verdade do mundo, parada no ponto, que estoura quase na hora.
  const frag = (point, owner = 'c') => {
    for (const peer of peers) {
      peer.game.world.spawnGrenade({ id: `frag-${point.x}-${point.z}-${peer.game._gameTimeMs}`, shooterId: owner,
        grenadeType: 'frag', origin: { ...point }, velocity: { x: 0, y: 0, z: 0 }, fuse: 0.1 });
    }
    wait(0.3);
  };
  const health = (id = 'c') => player(host, id).health;
  const heal = (id = 'c', value = 100) => peers.forEach((peer) => {
    const body = player(peer, id);
    if (!body) return;
    if (!body.alive) body.setAlive(true);
    body.health = value;
  });
  // Entra no meio da partida com um World real já montado antes do WELCOME.
  const late = async (id = 'd') => {
    const join = Game.prototype._joinRoom;
    const hook = t.mock.method(Game.prototype, '_joinRoom', function joinWithWorld(...args) {
      realWorld({ game: this }, map);
      return join.apply(this, args);
    });
    const newcomer = await connect(t, host, id);
    hook.mock.restore();
    return newcomer;
  };
  wait(0.5);
  host.outbox.length = 0;
  guest.read = 0;
  guest.outbox.length = 0;
  return { ...base, peers, peerOf, stand, park, step, wait, adds, live, alive, removedIds, aim, press, toss, put,
    centerOf, trigger, equip, shoot, infinite, frag, health, heal, late, colliders, boxOf };
}
