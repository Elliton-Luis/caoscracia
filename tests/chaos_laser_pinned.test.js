// Task 58, comportamentos 13 (rampa) e 14 (prensado), hitPoint forjado e pulsos que chegam juntos.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { assertStill, backWall, hold, laser, PULSE, pulse, ROLES, seconds } from './chaos_laser_range.js';

const RAMP = { minX: -3, maxX: 3, minZ: -4, maxZ: -2, yLow: 0, yHigh: 3, dir: '+z' };

for (const [role, id] of ROLES) {
  for (const [name, peersWithRamp] of [['nas duas telas', (game) => game.peers],
    ['só no host', (game) => game.peers.slice(0, 1)], ['em nenhuma (controle)', () => []]]) {
    test(`T-58 comp. 13: rampa ${name} entre os dois, raio do ${role}`, async (t) => {
      const game = await laser(t, id);
      backWall(game);
      // Só no host: a recusa tem de ser dele. Para o host atirador, a tela dele é a do host.
      for (const peer of peersWithRamp(game)) peer.game.world.ramps.push({ ...RAMP });
      pulse(game);
      const blocked = peersWithRamp(game).length > 0;
      assert.equal(game.health(), blocked ? 100 : 100 - PULSE);
      if (blocked) assertStill(game);
    });
  }

  for (const [name, y] of [['no peito', 1.0], ['no alto da cabeça', 1.75]]) {
    test(`T-58 comp. 14: prensado, com a mira do ${role} ${name}, o rival não sobe a parede`, async (t) => {
      const game = await laser(t, id);
      backWall(game);
      game.heal(1000);
      game.aim(0, y, -6);
      let highest = 0;
      hold(game, seconds(1), { each: () => { highest = Math.max(highest, game.body(game.targetId).y); } });
      assert.ok(game.health() < 1000, 'controle: o raio não chegou');
      assert.ok(highest < 0.1, `subiu ${highest} m`);
    });
  }

  test(`T-58 comp. 14: prensado, a mira do ${role} para cima ainda sobe o rival`, async (t) => {
    const game = await laser(t, id);
    game.put(id, 0, -3);
    // Caixa até 3 m sob o rival e parede atrás dele.
    game.wall({ x: [-1, 1], y: [0, 3], z: [-6.3, -5] });
    game.wall({ z: [-8, -6.35] });
    game.put(game.targetId, 0, -6, 3);
    game.heal(1000);
    game.aim(0, 4, -6);
    let highest = 0;
    hold(game, seconds(0.4), { follow: true, each: () => { highest = Math.max(highest, game.body(game.targetId).y); } });
    assert.ok(highest > 3.8, `subiu só até ${highest}`);
  });

  test(`T-58 comp. 14: em cima de uma caixa, a caixa conta como chão (${role})`, async (t) => {
    const game = await laser(t, id);
    game.wall({ x: [-1, 1], y: [0, 1], z: [-7, -5] });
    game.put(game.targetId, 0, -6, 1);
    game.aim(0, 2, -6);
    pulse(game);
    assert.ok(game.body(game.targetId).vz < -10, 'controle: o pulso não chegou');
    assert.equal(game.health(), 100);
  });
}

// Troca o ponto atingido em cada tiro do raio que o convidado manda.
async function forged(t, hitPoint) {
  const game = await laser(t, 'b');
  const [host] = game.peers;
  const receive = host.game._onEventMessage.bind(host.game);
  let changed = 0;
  host.game._onEventMessage = (peerId, msg) => {
    if (msg.type === MSG.SHOT && msg.weaponId === 'chaos_laser') {
      for (const pellet of msg.pellets) pellet.hitPoint = { ...hitPoint };
      changed++;
    }
    receive(peerId, msg);
  };
  pulse(game);
  assert.equal(changed, 1, 'controle: o tiro não passou pela mensagem de tiro');
  return game.body(game.targetId);
}

for (const [name, point] of [['2,9 m à direita', { x: 2.9, y: 1, z: -6 }], ['2,9 m à esquerda', { x: -2.9, y: 1, z: -6 }],
  ['3 m acima', { x: 0, y: 4, z: -6 }], ['colado no atirador', { x: 0.6, y: 1.6, z: -0.5 }]]) {
  test(`T-58 Nunca: um hitPoint forjado ${name} do corpo não muda a direção do empurrão`, async (t) => {
    const rival = await forged(t, point);
    // Folga do tamanho do corpo: a 6 m, até uns 0,6 m para o lado.
    assert.ok(rival.vz < -68, `empurrado para vz ${rival.vz}`);
    assert.ok(Math.abs(rival.vx) < -rival.vz * 0.15, `desviado: vx ${rival.vx}`);
    // O levante do chão é de poucos m/s; um ponto 3 m acima daria uns 20.
    assert.ok(rival.vy < 16, `jogado para cima: vy ${rival.vy}`);
  });
}

test('T-58 Nunca: pulsos honestos que chegam juntos por atraso da rede contam todos', async (t) => {
  const game = await laser(t, 'b');
  const [host] = game.peers;
  backWall(game);
  game.heal(1000);
  const receive = host.game._onEventMessage.bind(host.game);
  const late = [];
  host.game._onEventMessage = (peerId, msg) => late.push([peerId, msg]);
  hold(game, seconds(0.8), { follow: true });
  game.frames(2);
  const shots = late.filter(([, msg]) => msg.type === MSG.SHOT).length;
  assert.ok(shots >= 7 && shots <= 10, `controle: ${shots} pulsos enviados`);
  assert.equal(game.health(), 1000, 'controle: a rede não segurou');
  for (const [peerId, msg] of late) receive(peerId, msg);
  game.frames(2);
  assert.equal((1000 - game.health()) / PULSE, shots);
});
