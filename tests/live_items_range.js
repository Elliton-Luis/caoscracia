// Estande da task 54, sobre o da task 53. TODA suposição de nome que o contrato 54 não fixa está aqui:
//   Boneco, Bolha e Galinha chegam por PLACED_ADD/PLACED_REMOVE; "point" é o pé do Boneco e o centro da Bolha.
//   A Cola-Tudo explode por GRENADE_EXPLODE { grenadeType: 'sticky_grenade', point }.
//   HUD de quem está com ela: ui.setStickyCountdown(segundos) e, ao acabar, null ou 0.
//   Cacarejo: audio.playChickenCluck() (qualquer método com "cluck" ou "chicken" no nome serve).
//   Explosões aparecem em world.addExplosion(ponto, raio). O que se mexe é atualizado em _fixedUpdate.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Game } from '../src/game.js';
import { MSG } from '../src/network/protocol.js';
import { World } from '../src/world.js';
import { connect, player, sentOf } from './fake_party_game.js';
import { attached, sceneMeshes, yard, yardMap } from './placed_items_range.js';

export { attached, sceneMeshes };
export const LIVE_TYPES = ['decoy', 'bubble', 'chicken_bomb'];
export const DT = 0.05;
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const near = (point, dx = 0, dz = 0, y = 0) => ({ x: point.x + dx, y: point.y + y, z: point.z + dz });
const EFFECT_NAMES = /cluck|chicken/i;

export async function live(t, options) {
  const game = await yard(t, options);
  const booms = new Map();
  const clucks = new Map();
  for (const peer of game.peers) {
    booms.set(peer, []);
    clucks.set(peer, []);
    const draw = peer.game.world.addExplosion.bind(peer.game.world);
    peer.game.world.addExplosion = (point, radius, color) => {
      booms.get(peer).push({ point: { x: point.x, y: point.y, z: point.z }, radius, time: peer.game._gameTimeMs / 1000 });
      return draw(point, radius, color);
    };
    const { audio } = peer.game;
    peer.game.audio = new Proxy({}, { get: (_, key) => (...args) => {
      if (EFFECT_NAMES.test(String(key))) clucks.get(peer).push(peer.game._gameTimeMs / 1000);
      return audio[key](...args);
    } });
  }
  const step = (frames = 1) => game.step(frames);
  const wait = (seconds) => step(Math.round(seconds / DT));
  // Anda até a condição valer. Devolve os segundos passados, ou null se estourar o prazo.
  const until = (done, limit, each = () => {}) => {
    for (let i = 0; i <= Math.round(limit / DT); i++) {
      if (done()) return i * DT;
      step();
      each();
    }
    return null;
  };
  const render = (peer) => {
    for (const body of peer.game.players.values()) body.meshGroup?.position.set(body.x, body.y, body.z);
    peer.game.scene.updateMatrixWorld(true);
  };
  const everyMesh = (peer) => {
    const found = [];
    peer.game.scene.traverse((node) => { if (node.isMesh || node.isSprite || node.isLine) found.push(node); });
    return found;
  };
  const boxCenter = (peer, meshes) => {
    render(peer);
    const box = new THREE.Box3();
    for (const mesh of meshes) if (attached(peer, mesh)) box.expandByObject(mesh);
    return box.isEmpty() ? null : box.getCenter(new THREE.Vector3());
  };
  const damages = (victimId) => sentOf(game.host, MSG.DAMAGE).filter((m) => m.victimId === victimId);
  const hurt = (victimId) => damages(victimId).reduce((sum, m) => sum + m.damage, 0);
  const stickyBooms = () => sentOf(game.host, MSG.GRENADE_EXPLODE).filter((m) => m.grenadeType === 'sticky_grenade');
  // Arremessa a Cola-Tudo (para a frente, -z) e devolve as malhas novas de cada tela.
  const stick = ({ by = 'a', from = [0, 0], look = [0, -0.6, -3] } = {}) => {
    const before = new Map(game.peers.map((peer) => [peer, new Set(everyMesh(peer))]));
    game.toss('sticky_grenade', { by, from, look });
    wait(0.4);
    return new Map(game.peers.map((peer) => [peer, everyMesh(peer).filter((m) => !before.get(peer).has(m))]));
  };
  const explode = (limit = 5) => {
    assert.ok(until(() => stickyBooms().length > 0, limit) !== null, 'a Cola-Tudo não explodiu');
    return stickyBooms()[0].point;
  };
  // Último valor do aviso da Cola-Tudo na tela; null sem aviso.
  const warning = (peer) => peer.ui.filter(([name]) => /sticky/i.test(name)).at(-1)?.[1] || null;
  const teams = (ids) => {
    for (const peer of game.peers) for (const [id, team] of Object.entries(ids)) player(peer, id).teamId = team;
  };
  const cooldown = (type, peer = game.host) => peer.ui.filter(([n]) => n === 'updateGrenadeCooldowns').at(-1)?.[1]?.[type];
  // Entra no meio da partida com um World real já montado antes do WELCOME.
  const late = async (id) => {
    const join = Game.prototype._joinRoom;
    const hook = t.mock.method(Game.prototype, '_joinRoom', function joinWithWorld(...args) {
      this.mapData = yardMap();
      this.world = new World(this.scene, this.mapData);
      return join.apply(this, args);
    });
    const newcomer = await connect(t, game.host, id);
    hook.mock.restore();
    return newcomer;
  };
  return { ...game, late, step, wait, until, render, everyMesh, boxCenter, damages, hurt, stickyBooms, stick, explode,
    warning, teams, cooldown, booms: (peer = game.host) => booms.get(peer), clucks: (peer = game.host) => clucks.get(peer) };
}

// Boneco de "owner" (arremessado de [0, 6]). shooterId é quem tem as teclas ligadas e a arma do teste.
export async function decoyRange(t, shooterId = 'b', owner = 'a') {
  const game = await live(t, { shooterId });
  const decoy = game.put('decoy', { by: owner, from: [0, 6] });
  const chest = near(decoy.point, 0, 0, 1.1);
  const fireAt = (id) => {
    game.stand(id, decoy.point.x, decoy.point.z + 3);
    game.trigger(chest, id);
    game.wait(0.7);
  };
  // Milissegundos de marca que a tela do dono mostra sobre "id"; 0 sem marca.
  const marked = (id, peer = game.peerOf(owner)) => Math.max(0, (player(peer, id).oddStatus.reveal || 0) - peer.game._gameTimeMs);
  return { ...game, decoy, chest, fireAt, marked };
}

// Bolha de "a" no chão. inside/outside são posições [x, z] a partir do centro.
export async function bubbleRange(t, { shooterId = 'b' } = {}) {
  const game = await live(t, { shooterId });
  const bubble = game.put('bubble', { by: 'a', from: [0, 6] });
  const centre = bubble.point;
  const standAt = (id, dz, dx = 0) => game.stand(id, centre.x + dx, centre.z + dz);
  const fire = (from, target) => {
    game.render(game.host);
    const victim = player(game.host, target);
    game.trigger({ x: victim.x, y: victim.y + 1.1, z: victim.z }, from);
    game.wait(0.3);
  };
  return { ...game, bubble, centre, standAt, fire };
}

// Galinha de "a" (arremessada de [0, 12] para -z) com os rivais onde o teste mandar.
export async function chickenRange(t, { shooterId, b = [-27, -27], c = [22, -22], prepare = () => {} } = {}) {
  const game = await live(t, { shooterId });
  prepare(game);
  game.stand('b', ...b);
  game.stand('c', ...c);
  const chicken = game.put('chicken_bomb', { by: 'a', from: [0, 12] });
  const where = (peer = game.host) => game.boxCenter(peer, chicken.meshes.get(peer));
  const gone = () => !game.alive(chicken);
  return { ...game, chicken, where, gone };
}
