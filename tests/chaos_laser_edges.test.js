// Task 58, comportamentos 11 (borda da arena) e 12 (queda no vazio com crédito).
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { drop, sentOf } from './fake_party_game.js';
import { FRAME, hold, laser, player, PULSE, pulse, RADIUS, ROLES, seconds } from './chaos_laser_range.js';

// O mapa do estande tem 60 m e o muro, 7 m de altura: a borda fica em z = -30.
const EDGE = -30;

async function atEdge(t, id, z) {
  const game = await laser(t, id);
  game.put(id, 0, -22);
  game.put(game.targetId, 0, z, 9);
  game.aim(0, 10, z);
  return game;
}

for (const [role, id] of ROLES) {
  test(`T-58 comp. 11: o raio do ${role} não joga o rival por cima da borda, e ele volta ao chão do mapa`, async (t) => {
    const game = await atEdge(t, id, -27);
    game.heal(5000);
    let farthest = 0;
    let highest = 0;
    hold(game, seconds(1), { follow: true, each: () => {
      const rival = game.body(game.targetId);
      farthest = Math.min(farthest, rival.z);
      highest = Math.max(highest, rival.y);
    } });
    assert.ok(farthest < -29 && highest > 7, `controle: não chegou à borda acima do muro (${farthest}, ${highest})`);
    assert.ok(highest <= 45, `subiu ${highest} m`);
    assert.ok(farthest >= EDGE, `passou da borda: ${farthest}`);
    // Pode ter subido muito: dá tempo de cair.
    game.frames(seconds(10));
    const rival = game.body(game.targetId);
    assert.ok(rival.alive && Math.abs(rival.y) < 0.05 && rival.z > EDGE, `ficou em y=${rival.y}, z=${rival.z}`);
  });

  for (const [name, z, health] of [['na borda, acima do muro', EDGE + RADIUS + 0.05, 100 - PULSE],
    ['a 2 m da borda, sem voar 3 m até ela,', EDGE + 2, 100]]) {
    test(`T-58 comp. 11: o rival ${name} leva o raio do ${role} e fica com ${health}`, async (t) => {
      const game = await atEdge(t, id, z);
      // Dois quadros: a 75 m/s o rival ainda não voou os 3 m da batida.
      game.frames(1, { [id]: { fire: true } });
      game.frames(1);
      assert.equal(game.health(), health);
    });
  }

  // Empurra o rival, espera e o põe abaixo do mapa, na máquina que manda no corpo dele.
  async function fallAfter(t, wait, { push = true, leaves = false } = {}) {
    const game = await laser(t, id);
    game.floor();
    if (push) {
      pulse(game);
      assert.ok(game.body(game.targetId).vz < -10, 'controle: o pulso não chegou');
    }
    game.frames(seconds(wait));
    const [host] = game.peers;
    if (leaves) drop(host, id);
    player(game.peerOf(game.targetId), game.targetId).y = -30;
    // Sem o convidado, só o host continua a rodar.
    if (leaves) host.game._fixedUpdate(FRAME);
    else game.frames(10);
    const death = sentOf(host, MSG.DEATH).find((msg) => msg.victimId === game.targetId);
    assert.equal(death?.cause, 'void', 'controle: não morreu no vazio');
    return { game, death };
  }

  test(`T-58 comp. 12: a queda 4,5 s depois do empurrão conta para o ${role}, com o nome da arma`, async (t) => {
    const { game, death } = await fallAfter(t, 4.5);
    assert.deepEqual([death.attackerId, death.weaponName], [id, 'Raio do Caos']);
    for (const peer of game.peers) assert.equal(player(peer, id).kills, 1, `placar em ${peer.id}`);
  });

  for (const [name, wait, options] of [['5,5 s depois do empurrão', 5.5, {}], ['sem empurrão', 1, { push: false }]]) {
    test(`T-58 comp. 12: a queda ${name} fica sem autor (${role})`, async (t) => {
      const { death } = await fallAfter(t, wait, options);
      assert.equal(death.attackerId, null);
    });
  }

  if (id === 'b') {
    test('T-58 comp. 12: se o convidado que empurrou saiu da partida, a queda fica sem autor', async (t) => {
      const { death } = await fallAfter(t, 1, { leaves: true });
      assert.equal(death.attackerId, null);
    });
  }
}
