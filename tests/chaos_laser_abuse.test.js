// Task 58, "Nunca": convidado acima de 10 pulsos por segundo e acerto sem linha de visão no host.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { assertStill, backWall, FRAME, hold, laser, PULSE, pulse, seconds } from './chaos_laser_range.js';

const pulsesTaken = (game) => (2000 - game.health()) / PULSE;

async function flooded(t) {
  const game = await laser(t, 'b');
  backWall(game);
  game.heal(2000);
  return game;
}

test('T-58 Nunca: mensagens repetidas do convidado não passam de 10 pulsos por segundo', async (t) => {
  const game = await flooded(t);
  const [host] = game.peers;
  const receive = host.game._onEventMessage.bind(host.game);
  host.game._onEventMessage = (peerId, msg) => {
    for (let i = 0; i < 6; i++) receive(peerId, structuredClone(msg));
  };
  hold(game, seconds(2), { follow: true });
  const pulses = pulsesTaken(game);
  assert.ok(pulses > 0, 'controle: nenhum pulso chegou');
  assert.ok(pulses <= 21, `${pulses} pulsos em 2 s`);
});

test('T-58 Nunca: o relógio acelerado do convidado não passa de 10 pulsos por segundo', async (t) => {
  const game = await flooded(t);
  const [, guest] = game.peers;
  // O convidado anda 3 quadros a cada quadro do host.
  hold(game, seconds(2), { follow: true, each: () => {
    guest.game._fixedUpdate(FRAME);
    guest.game._fixedUpdate(FRAME);
  } });
  const pulses = pulsesTaken(game);
  assert.ok(pulses > 0, 'controle: nenhum pulso chegou');
  assert.ok(pulses <= 21, `${pulses} pulsos em 2 s`);
});

for (const blocked of [false, true]) {
  test(`T-58 Nunca: ${blocked ? 'com parede só no host, não há' : 'controle, sem parede há'} empurrão e dano`, async (t) => {
    const game = await laser(t, 'b');
    const [host] = game.peers;
    backWall(game);
    // Parede entre os dois, encostada no rival, que a tela do convidado não tem.
    if (blocked) {
      host.game.world.colliders.push({ minX: -5, maxX: 5, minY: 0, maxY: 7, minZ: -5.68, maxZ: -5.62 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(10, 7, 0.06), new THREE.MeshBasicMaterial());
      mesh.position.set(0, 3.5, -5.65);
      mesh.updateMatrixWorld(true);
      host.game.world.solidMeshes.push(mesh);
    }
    pulse(game);
    assert.equal(game.health(), blocked ? 100 : 100 - PULSE);
    if (blocked) assertStill(game);
  });
}
