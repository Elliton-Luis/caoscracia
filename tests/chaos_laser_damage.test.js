// Task 58, comportamentos 6 e 7, a cadência e a munição. Um pulso só decide cada limite de distância.
import assert from 'node:assert/strict';
import test from 'node:test';
import { backWall, hold, laser, PULSE, pulse, putItem, RADIUS, ROLES, seconds, player } from './chaos_laser_range.js';

// Rival em [0, -6]. "near" é a folga entre o corpo e a superfície.
const SURFACES = [
  ['parede atrás', (game, near) => game.wall({ z: [-8, -6 - RADIUS - near] })],
  ['parede ao lado', (game, near) => game.wall({ x: [RADIUS + near, 2], z: [-9, -4] })],
  ['caixa baixa atrás', (game, near) => game.wall({ x: [-1, 1], y: [0, 0.8], z: [-8, -6 - RADIUS - near] })],
  ['teto', (game, near) => game.wall({ x: [-5, 5], y: [1.8 + near, 3], z: [-9, -4] })],
  ['lateral de rampa', (game, near) => game.peers.forEach((peer) => peer.game.world.ramps.push(
    { minX: RADIUS + near, maxX: 4, minZ: -10, maxZ: -2, yLow: 0, yHigh: 3, dir: '-z' }))],
  ['Muro Instantâneo', (game, near) => putItem(game, 'instant_wall', 0, -6 - RADIUS - 0.175 - near)],
];

for (const [role, id] of ROLES) {
  for (const [name, build] of SURFACES) {
    for (const [near, expected] of [[0.13, 100 - PULSE], [0.19, 100]]) {
      test(`T-58 comp. 6: ${name} a ${near} m, raio do ${role}: vida ${expected}`, async (t) => {
        const game = await laser(t, id);
        build(game, near);
        pulse(game);
        assert.equal(game.health(), expected);
        // Contra a parede a velocidade zera: o pulso aparece no corpo que recuou até ela.
        const { z, vz } = game.body(game.targetId);
        assert.ok(vz < -10 || z < -6.1, `controle: o pulso não chegou (${z}, ${vz})`);
      });
    }
  }

  test(`T-58 comp. 6: a borda da arena conta como encostado (${role})`, async (t) => {
    const game = await laser(t, id);
    game.put(id, 0, -23);
    game.put(game.targetId, 0, -30 + RADIUS + 0.05);
    game.aim(0, 1, -30 + RADIUS);
    pulse(game);
    assert.equal(game.health(), 100 - PULSE);
  });

  for (const [name, y] of [['no chão', 0], ['no ar', 3]]) {
    test(`T-58 comp. 6: o rival ${name}, sem encostar em nada, não leva dano do ${role}`, async (t) => {
      const game = await laser(t, id);
      game.floor();
      game.put(game.targetId, 0, -6, y);
      game.aim(0, y + 1, -6);
      pulse(game);
      assert.equal(game.health(), 100);
      assert.ok(game.body(game.targetId).vz < -10, 'controle: o pulso não chegou');
    });
  }

  test(`T-58 tabela: o ${role} causa o dano de prensado na cabeça, sem bônus`, async (t) => {
    const game = await laser(t, id);
    backWall(game);
    game.aim(0, 1.7, -6);
    pulse(game);
    assert.equal(game.health(), 100 - PULSE);
  });

  test(`T-58 tabela: o ${role} causa o mesmo dano a 56 m`, async (t) => {
    const game = await laser(t, id);
    game.put(id, 0, 27);
    backWall(game, -28);
    game.put(game.targetId, 0, -28);
    game.aim(0, 1, -28);
    pulse(game);
    assert.equal(game.health(), 100 - PULSE);
  });

  for (const [distance, reached] of [[240, true], [260, false]]) {
    test(`T-62 tabela: o raio do ${role} ${reached ? 'chega' : 'não chega'} a ${distance} m`, async (t) => {
      const game = await laser(t, id);
      for (const peer of game.peers) {
        // O muro externo tem bloco e malha: a malha também pararia o raio.
        peer.game.world.colliders.splice(0, 4);
        peer.game.world.solidMeshes.splice(0, 4);
        peer.game.mapData.size = 700;
      }
      game.put(id, 0, 0);
      game.put(game.targetId, 0, -distance);
      backWall(game, -distance);
      game.aim(0, 1, -distance);
      pulse(game);
      assert.equal(game.health(), reached ? 100 - PULSE : 100);
    });
  }

  test(`T-58 tabela: 10 pulsos por segundo do ${role}`, async (t) => {
    const game = await laser(t, id);
    backWall(game);
    game.heal(1000);
    hold(game, seconds(2), { follow: true });
    game.frames(4);
    const pulses = (1000 - game.health()) / PULSE;
    assert.ok(pulses >= 19 && pulses <= 21, `${pulses} pulsos`);
  });

  test(`T-58 tabela: a munição do ${role} não acaba e não há recarga`, async (t) => {
    const game = await laser(t, id);
    backWall(game);
    game.heal(5000);
    hold(game, seconds(12), { follow: true });
    const before = game.health();
    hold(game, seconds(1), { follow: true });
    assert.ok((before - game.health()) / PULSE >= 9, `parou de atirar (${before} -> ${game.health()})`);
    assert.equal(game.peerOf(id).game.weapon.reloading, false);
  });

  test(`T-58 comp. 7: a eliminação conta para o ${role}, com o nome da arma no aviso`, async (t) => {
    const game = await laser(t, id);
    backWall(game);
    // Vida 1: a regeneração entre quadros não passa de um pulso.
    game.heal(1);
    // Sem isto, a regeneração do host (3) passa na frente do pulso (2) do convidado.
    player(game.peers[0], game.targetId).healthRegenTimer = 5;
    pulse(game);
    for (const peer of game.peers) {
      const feed = peer.ui.filter(([name]) => name === 'addKillFeed').at(-1);
      assert.deepEqual(feed?.slice(1, 5), [id, game.targetId, false, 'Raio do Caos'], `aviso em ${peer.id}`);
    }
  });
}
