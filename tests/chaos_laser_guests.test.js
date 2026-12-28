// Task 58, comportamento 9: empurrão e dano entre dois convidados.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { connect, deliver, idleInput, place, player } from './fake_party_game.js';
import { backWall, FRAME, laser, PULSE, seconds } from './chaos_laser_range.js';

test('T-58 comp. 9: o raio de um convidado empurra e fere outro convidado', async (t) => {
  const game = await laser(t, 'b');
  const [host, guest] = game.peers;
  const second = await connect(t, host, 'd');
  deliver(host, guest);
  // Mundo sólido vazio, igual ao dos outros dois, só com a física de verdade.
  second.game.world = Object.assign(Object.create(Object.getPrototypeOf(guest.game.world)), guest.game.world,
    { scene: new THREE.Scene(), colliders: [], solidMeshes: [], ramps: [], rockets: new Map(), grenades: new Map() });
  second.game.input.getMoveInput = idleInput;
  const peers = [host, guest, second];
  game.put('a', 20, 0);
  peers.forEach((peer) => { place(peer, 'd', 0, -6); player(peer, 'd').health = 100; });
  place(host, 'a', 20, 0);
  const step = (fire) => {
    guest.game.input.getMoveInput = () => ({ ...idleInput(), fire });
    for (const body of guest.game.players.values()) {
      body.meshGroup?.position.set(body.x, body.y, body.z);
      body.meshGroup?.updateMatrixWorld(true);
    }
    peers.forEach((peer) => peer.game._fixedUpdate(FRAME));
    for (const from of [guest, second]) {
      for (const { msg } of from.outbox.splice(0)) host.game._onEventMessage(from.id, msg);
    }
    deliver(host, guest);
    deliver(host, second);
    for (const peer of [host, guest]) {
      Object.assign(player(peer, 'd'), (({ x, y, z, vx, vy, vz }) => ({ x, y, z, vx, vy, vz }))(player(second, 'd')));
    }
  };
  host.game.net.connections.set('d', {});
  for (let i = 0; i < seconds(0.1); i++) step(false);
  let fastest = 0;
  for (let i = 0; i < seconds(0.2); i++) {
    step(true);
    fastest = Math.max(fastest, -player(second, 'd').vz);
    const rival = player(second, 'd');
    game.aim(rival.x, rival.y + 1, rival.z);
  }
  assert.ok(fastest >= 54, `velocidade ${fastest}`);
  // Encostado numa parede, o dano também chega.
  // O voo e a janela da batida da primeira parte acabam antes.
  for (let i = 0; i < seconds(2); i++) step(false);
  backWall(game);
  second.game.world.colliders.push({ ...guest.game.world.colliders.at(-1) });
  peers.forEach((peer) => { place(peer, 'd', 0, -6); player(peer, 'd').health = 100; });
  game.aim(0, 1, -6);
  for (let i = 0; i < 4; i++) step(false);
  step(true);
  for (let i = 0; i < 4; i++) step(false);
  assert.equal(player(second, 'd').health, 100 - PULSE);
});
