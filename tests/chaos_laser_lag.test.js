// Task 62, "Nunca": o voo a 75 m/s não é teleporte. O rival é o convidado, com 150 ms de atraso de rede.
import assert from 'node:assert/strict';
import test from 'node:test';
import { idleInput } from './fake_party_game.js';
import { FRAME, laser, player, seconds, SLAM } from './chaos_laser_range.js';

const DELAY = seconds(0.15);

// Roda os dois lados com as mensagens atrasadas. "bunch" junta as posições do convidado em rajadas.
function lagged(game, { bunch = 1 } = {}) {
  const [host, guest] = game.peers;
  const events = [];
  const states = [];
  const receive = guest.game._onEventMessage.bind(guest.game);
  guest.game._onEventMessage = (peerId, msg) => events.push({ at: frame + DELAY, peerId, msg });
  guest.states.length = 0;
  let frame = 0;
  let fire = false;
  host.game.input.getMoveInput = () => ({ ...idleInput(), fire });
  guest.game.input.getMoveInput = idleInput;
  const due = (queue) => queue.splice(0, queue.filter((item) => item.at <= frame).length);
  const jumps = [0];
  const step = (count, shoot = false) => {
    for (let i = 0; i < count; i++) {
      frame++;
      fire = shoot;
      for (const body of host.game.players.values()) {
        body.meshGroup?.position.set(body.x, body.y, body.z);
        body.meshGroup?.updateMatrixWorld(true);
      }
      host.game._fixedUpdate(FRAME);
      guest.game._fixedUpdate(FRAME);
      host.states.length = 0;
      states.push(...guest.states.splice(0).map((msg) => ({ at: frame + DELAY, msg })));
      for (const { msg } of guest.outbox.splice(0)) host.game._onEventMessage(guest.id, msg);
      for (; guest.read < host.outbox.length; guest.read++) {
        const { to, except, msg } = host.outbox[guest.read];
        if (to === guest.id || (to === null && except !== guest.id)) guest.game._onEventMessage('a', structuredClone(msg));
      }
      for (const { peerId, msg } of due(events)) receive(peerId, msg);
      if (frame % bunch) continue;
      const arrived = due(states);
      for (const { msg } of arrived) host.game._onStateMessage(guest.id, msg);
      const last = arrived.at(-1)?.msg;
      if (!last) continue;
      const copy = player(host, 'b');
      jumps.push(Math.hypot(copy.x - last.x, copy.y - last.y, copy.z - last.z));
      for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz']) copy[key] = last[key];
    }
  };
  return { step, jumps };
}

for (const [name, options] of [['constante', {}], ['em rajadas', { bunch: DELAY }]]) {
  for (const wall of [true, false]) {
    test(`T-62 Nunca: atraso ${name} de 150 ms, convidado a 75 m/s ${wall ? 'bate na parede e se fere' : 'sem parede não se fere (controle)'}`, async (t) => {
      const game = await laser(t, 'a');
      if (wall) game.wall({ x: [-10, 10], z: [-23, -21.3] });
      else {
        for (const peer of game.peers) {
          peer.game.world.colliders.splice(0, 4);
          peer.game.mapData.size = 700;
        }
      }
      game.heal(200);
      game.aim(0, 1.2, -6);
      const net = lagged(game, options);
      net.step(1, true);
      net.step(seconds(2));
      const lost = 200 - game.health();
      assert.ok(player(game.peers[1], 'b').z < -20, 'controle: o convidado não voou');
      assert.ok(Math.max(...net.jumps) > (options.bunch ? 8 : 1), `controle: saltos de ${Math.max(...net.jumps)} m`);
      assert.ok(lost === (wall ? SLAM : 0), `perdeu ${lost}`);
    });
  }
}
