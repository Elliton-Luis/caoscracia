// Estande da task 50: Game real (host "a", convidado "b", alvo "c") com a física de granadas e projéteis do World real.
import * as THREE from 'three';
import { MSG } from '../src/network/protocol.js';
import { World } from '../src/world.js';
import { armed, FRAME, relay } from './double_barrel_range.js';
import { idleInput, place, player, sentOf } from './fake_party_game.js';

export { FRAME, relay };

// Só o desenho sai; o resto do World é o de produção.
const DRAWING = ['addImpactSparks', 'addExplosion', 'addFragDebris', 'addSmokePuff', 'addFirePuff', 'addFlameStream',
  'addWindBurst', 'addTracer', 'addBulletHole', 'addMeleeMark', 'updateEffects', 'updateWater', 'updateLanterns',
  'updateAtmosphere', 'updateConfettiMarkers', 'updateLeaderMarker', 'updateZoneMarker', 'updateTeamMarkers',
  'setFlagPose', 'setChaosIce', 'setChaosBlackout', 'setCompanyRoster', 'setHurricane'];

// Altura em que o utilitário fica parado, perto da linha dos olhos, 6 m à frente do atirador.
export const SPOT = { x: 0, y: 1.6, z: -6 };
export const at = (dx = 0, dy = 0, dz = 0) => ({ x: SPOT.x + dx, y: SPOT.y + dy, z: SPOT.z + dz });
// O centro exato cai numa aresta da malha da esfera e o raio pode escapar por arredondamento.
const CENTER = at(0.013, 0.007);

function realWorld(game, sparks) {
  const world = Object.assign(Object.create(World.prototype), {
    scene: new THREE.Scene(), mapData: game.mapData, colliders: [], ramps: [], solidMeshes: [],
    _rocketRay: new THREE.Raycaster(), rockets: new Map(), grenades: new Map(),
    hunter: null, company: null, hurricane: null, playerShadows: { update() {} },
  });
  for (const name of DRAWING) world[name] = () => {};
  world.addImpactSparks = (point) => sparks.push({ x: point.x, y: point.y, z: point.z });
  return world;
}

export async function range(t, { shooterId = 'a', weaponId = 'ak47' } = {}) {
  const base = await armed(t, shooterId, weaponId);
  const { host, guest, shooter } = base;
  // Sorteio em 0: o tiro (e o 1º bago) sai exatamente no centro da mira.
  // Reaproveita o dublê do estande: um segundo mock do mesmo método não é desfeito por inteiro.
  Math.random.mock.mockImplementation(() => 0);
  const sparks = { a: [], b: [] };
  host.game.world = realWorld(host.game, sparks.a);
  guest.game.world = realWorld(guest.game, sparks.b);
  const peers = [host, guest];
  const stand = (id, x, z, y = 0) => peers.forEach((peer) => place(peer, id, x, z, y));
  stand('a', 20, 20);
  stand('b', -20, 20);
  stand('c', 20, -20);
  stand(shooterId, 0, 0);
  const trigger = (fire) => { shooter.game.input.getMoveInput = () => ({ ...idleInput(), fire }); };

  const get = (peer, id = 'u') => peer.game.world.grenades.get(id);
  // Para o utilitário no ponto, nas duas telas.
  const hold = (point, id = 'u') => peers.forEach((peer) => {
    const grenade = get(peer, id);
    if (!grenade) return;
    Object.assign(grenade, { x: point.x, y: point.y, z: point.z, vx: 0, vy: 0, vz: 0 });
    grenade.group.position.set(point.x, point.y, point.z);
  });
  const step = (frames = 1, each = () => {}) => {
    trigger(false);
    for (let i = 0; i < frames; i++) {
      each();
      host.game._fixedUpdate(FRAME);
      guest.game._fixedUpdate(FRAME);
      relay(host, guest);
    }
  };
  // Cria o utilitário nas duas telas e o deixa parado durante "frames" (0,3 s por padrão).
  const spawn = (type = 'frag', point = SPOT, { id = 'u', owner = 'c', frames = 20, fuse = 30, ...extra } = {}) => {
    for (const peer of peers) {
      peer.game.world.spawnGrenade({ id, shooterId: owner, grenadeType: type, origin: { ...point },
        velocity: { x: 0, y: 0, z: 0 }, fuse, ...extra });
    }
    step(frames, () => hold(point, id));
    // O último quadro aplicou gravidade: o tiro começa do utilitário parado.
    hold(point, id);
  };
  const aim = (point) => {
    const eye = player(shooter, shooterId).getEyePosition();
    const direction = new THREE.Vector3(point.x, point.y, point.z).sub(eye).normalize();
    shooter.game.camera.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), direction);
  };
  const render = () => {
    shooter.game.world.scene.updateMatrixWorld(true);
    for (const body of shooter.game.players.values()) {
      body.meshGroup?.position.set(body.x, body.y, body.z);
      body.meshGroup?.updateMatrixWorld(true);
    }
  };
  // Um quadro com o gatilho apertado. Com deliver = false as mensagens ficam na fila.
  const fire = (point = CENTER, deliver = true) => {
    stand(shooterId, 0, 0);
    aim(point);
    render();
    trigger(true);
    shooter.game._fixedUpdate(FRAME);
    trigger(false);
    if (deliver) relay(host, guest);
  };
  // Gravidade que o host aplicou no quadro do próprio tiro.
  const shotGravity = shooterId === 'a' ? 18 * FRAME : 0;
  const speed = (id = 'u') => { const g = get(host, id); return Math.hypot(g.vx, g.vy + shotGravity, g.vz); };
  const explosions = (id = 'u') => sentOf(host, MSG.GRENADE_EXPLODE)
    .filter((msg) => msg.id === id || String(msg.id).startsWith(`${id}-`));
  host.outbox.length = 0;
  guest.read = 0;
  guest.outbox.length = 0;
  return { ...base, peers, sparks, stand, get, hold, step, spawn, fire, aim, render, speed, shotGravity, explosions };
}
