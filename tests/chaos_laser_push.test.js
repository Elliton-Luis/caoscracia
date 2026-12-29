// Task 58, comportamentos 5 e 9 e "Nunca atravessar parede".
import assert from 'node:assert/strict';
import test from 'node:test';
import { hold, laser, player, pulse, ROLES, seconds } from './chaos_laser_range.js';

// Maior velocidade do rival ao longo de -z e para cima, nos 3 primeiros pulsos (0,25 s).
function burst(game) {
  const peak = { along: 0, up: 0, height: 0 };
  hold(game, seconds(0.25), { follow: true, each: () => {
    const rival = game.body(game.targetId);
    peak.along = Math.max(peak.along, -rival.vz);
    peak.up = Math.max(peak.up, rival.vy);
    peak.height = Math.max(peak.height, rival.y);
  } });
  return peak;
}

for (const [role, id] of ROLES) {
  test(`T-58 comp. 5 e 9: o raio do ${role} leva o rival a 75 m/s em até 3 pulsos e o tira do chão`, async (t) => {
    const game = await laser(t, id);
    const own = { x: game.body(id).x, z: game.body(id).z };
    const peak = burst(game);
    assert.ok(peak.along >= 74, `velocidade ${peak.along}`);
    assert.ok(peak.up >= 2.5 && peak.height > 0.1, `subida ${peak.up}, altura ${peak.height}`);
    assert.deepEqual({ x: game.body(id).x, z: game.body(id).z }, own, 'o atirador foi empurrado');
  });

  test(`T-58 comp. 5: o empurrão do ${role} continua no ar depois de soltar`, async (t) => {
    const game = await laser(t, id);
    game.put(game.targetId, 0, -6, 4);
    game.aim(0, 5, -6);
    pulse(game);
    const from = game.body(game.targetId).z;
    game.frames(seconds(0.1));
    const rival = game.body(game.targetId);
    assert.ok(rival.y > 1, 'controle: já caiu');
    // 75 m/s na direção do raio, que sobe: a parte horizontal é menor.
    assert.ok(rival.vz < -62 && from - rival.z > 6, `vz ${rival.vz}, andou ${from - rival.z}`);
  });

  test(`T-58 comp. 5: mirado de baixo para cima, o raio do ${role} joga para o alto`, async (t) => {
    const game = await laser(t, id);
    game.put(game.targetId, 0, -6, 4);
    game.aim(0, 4.9, -6);
    let up = 0;
    hold(game, seconds(0.25), { follow: true, each: () => { up = Math.max(up, game.body(game.targetId).vy); } });
    assert.ok(up > 10, `vertical ${up}`);
  });

  test(`T-58 comp. 9: com atraso de rede, o rival do ${role} não treme`, async (t) => {
    const game = await laser(t, id);
    const [host, guest] = game.peers;
    // Segura por 6 quadros o que o host manda ao convidado.
    const receive = guest.game._onEventMessage.bind(guest.game);
    const queue = [];
    guest.game._onEventMessage = (peerId, msg) => queue.push({ left: 6, peerId, msg });
    // Vida de sobra: a batida na borda não pode matar e renascer o rival no meio da medida.
    game.heal(1000);
    const trail = [game.body(game.targetId).z];
    hold(game, seconds(0.5), { follow: true, each: () => {
      for (const item of queue) item.left--;
      while (queue[0]?.left <= 0) { const { peerId, msg } = queue.shift(); receive(peerId, msg); }
      trail.push(game.body(game.targetId).z);
    } });
    assert.ok(trail.at(-1) < -12, `controle: não foi empurrado (${trail.at(-1)})`);
    assert.deepEqual(trail.filter((z, i) => i > 0 && z > trail[i - 1] + 0.01), [], `voltou: ${host.id}`);
  });

  for (const [name, dt, extra] of [['a 75 m/s', 1 / 64, 0], ['a 100 m/s', 1 / 64, -100], ['num passo lento', 0.1, 0]]) {
    test(`T-58 Nunca: o rival do ${role} não atravessa parede fina ${name}`, async (t) => {
      const game = await laser(t, id);
      game.wall({ x: [-10, 10], z: [-9.05, -9] });
      const peer = game.peerOf(game.targetId);
      // Um quadro só: a 75 m/s o rival chega à parede em 3.
      game.frames(1, { [id]: { fire: true } });
      if (extra) player(peer, game.targetId).vz = extra;
      assert.ok(game.body(game.targetId).vz < -60, 'controle: não foi empurrado');
      let lowest = 0;
      for (let i = 0; i < 30; i++) {
        peer.game._fixedUpdate(dt);
        lowest = Math.min(lowest, game.body(game.targetId).z);
      }
      assert.ok(lowest < -8 && lowest > -9, `chegou a z=${lowest}`);
    });
  }
}
