// Task 55, comportamentos 3 e 4: o Arpão fere, puxa e mostra a corda.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PLAYER } from '../src/config.js';
import { arena, gap, ROLES, seconds } from './pack_weapons_5_range.js';

const PULL = seconds(0.8) + 3;

async function cast(t, id, distance) {
  const game = await arena(t, id, 'harpoon', { distance });
  game.put(id, 0, 12);
  game.put(game.targetId, 0, 12 - distance);
  game.aim(0, 1, 12 - distance);
  return game;
}

for (const [role, id] of ROLES) {
  for (const distance of [10, 27]) {
    test(`T-55 comp. 3: o Arpão do ${role} a ${distance} m fere 26 e puxa até 2 m em 0,8 s`, async (t) => {
      const game = await cast(t, id, distance);
      game.trigger();
      game.frames(PULL);
      assert.equal(game.health(), 74);
      const held = gap(game, game.targetId, id);
      assert.ok(held <= 2.3 && held > 0.3, `ficou a ${held} m`);
      assert.ok(Math.abs(game.body(id).z - 12) < 0.01, 'o atirador saiu do lugar');
    });
  }

  test(`T-55 comp. 3: o Arpão do ${role} mostra a corda nas duas telas só durante o puxão`, async (t) => {
    const game = await cast(t, id, 20);
    game.trigger();
    game.frames(10);
    for (const peer of game.peers) {
      assert.ok(game.rope(peer, game.body(id), game.body(game.targetId)), `sem corda na tela de ${peer.id}`);
    }
    game.frames(seconds(1.2));
    for (const peer of game.peers) {
      assert.ok(!game.rope(peer, game.body(id), game.body(game.targetId)), `sobrou corda na tela de ${peer.id}`);
    }
  });

  test(`T-55 comp. 4: o Arpão do ${role} não alcança 29 m`, async (t) => {
    const game = await cast(t, id, 29);
    game.trigger();
    game.frames(PULL);
    assert.equal(game.health(), 100);
    assert.ok(gap(game, game.targetId, id) > 28.9);
  });

  test(`T-55 comp. 4: o Arpão do ${role} que erra mostra a corda e ela some`, async (t) => {
    const game = await cast(t, id, 10);
    game.put(game.targetId, 20, 0);
    game.aim(0, 1.6, -16);
    const end = { x: 0, z: -8 };
    let seen = false;
    game.trigger();
    const far = { x: 0, z: -16 };
    game.frames(30, {}, () => { seen ||= [end, far].some((point) => game.rope(game.shooter, game.body(id), point)); });
    assert.ok(seen, 'nenhuma corda');
    game.frames(seconds(1.5));
    assert.ok(!game.rope(game.shooter, game.body(id), end), 'a corda ficou');
  });

  test(`T-55 comp. 4: o Arpão do ${role} não fere nem puxa quem está atrás da parede`, async (t) => {
    const game = await cast(t, id, 10);
    game.wall({ z: [5, 6] });
    game.trigger();
    game.frames(PULL);
    assert.equal(game.health(), 100);
    assert.ok(gap(game, game.targetId, id) > 9.9);
  });

  test(`T-55 comp. 3 e Nunca: a parede solta o Arpão do ${role} sem prender o rival`, async (t) => {
    const game = await cast(t, id, 20);
    game.trigger();
    game.frames(6);
    game.wall({ z: [3, 4] });
    game.frames(PULL, {}, () => {
      const { z } = game.body(game.targetId);
      assert.ok(z < 3 || z > 4, `rival dentro da parede: z=${z}`);
    });
    assert.ok(game.body(game.targetId).z < 3, 'atravessou a parede');
    assert.ok(!game.rope(game.shooter, game.body(id), game.body(game.targetId)), 'a corda ficou');
  });

  test(`T-55 comp. 4 e Nunca: o Arpão do ${role} não deixa o rival dentro da quina`, async (t) => {
    const game = await cast(t, id, 20);
    // A linha de visão (x = 0) passa a 0,2 m do pilar: o corpo do rival encosta nele.
    game.wall({ x: [0.2, 1.2], z: [2, 3] });
    game.trigger();
    game.frames(PULL, {}, () => {
      const { x, z } = game.body(game.targetId);
      const clear = Math.hypot(x - Math.max(0.2, Math.min(1.2, x)), z - Math.max(2, Math.min(3, z)));
      assert.ok(clear >= PLAYER.RADIUS - 0.03, `rival dentro do pilar: ${x}, ${z}`);
    });
  });

  for (const [who, dead] of [['de quem atirou', () => id], ['do rival', (g) => g.targetId]]) {
    test(`T-55 comp. 3 e Nunca: a morte ${who} solta o Arpão do ${role}`, async (t) => {
      const game = await cast(t, id, 24);
      game.trigger();
      game.frames(8);
      game.kill(dead(game));
      const z = game.body(game.targetId).z;
      game.frames(20);
      assert.ok(game.body(game.targetId).z - z < 2, `continuou puxando: ${game.body(game.targetId).z - z}`);
      for (const peer of game.peers) {
        assert.ok(!game.rope(peer, game.body(id), game.body(game.targetId)), `sobrou corda na tela de ${peer.id}`);
      }
    });
  }

  test(`T-55 Nunca: trocar de arma não deixa corda do ${role}`, async (t) => {
    const game = await cast(t, id, 24);
    game.trigger();
    game.frames(8);
    game.equip('melee', 'knife');
    game.frames(4);
    for (const peer of game.peers) {
      assert.ok(!game.rope(peer, game.body(id), game.body(game.targetId)), `sobrou corda na tela de ${peer.id}`);
    }
  });

  test(`T-55 Nunca: trocar de mapa não deixa corda do ${role}`, async (t) => {
    const game = await cast(t, id, 24);
    game.trigger();
    game.frames(8);
    const ends = [{ ...game.body(id) }, { ...game.body(game.targetId) }];
    game.changeMap();
    for (const peer of game.peers) assert.ok(!game.rope(peer, ...ends), `sobrou corda na tela de ${peer.id}`);
  });

  test(`T-55 comp. 4: o Arpão do ${role} não fere nem puxa quem tem proteção de respawn`, async (t) => {
    const game = await cast(t, id, 10);
    for (const peer of game.peers) peer.game.players.get(game.targetId).spawnProtectionTimer = 10;
    game.trigger();
    game.frames(PULL);
    assert.equal(game.health(), 100);
    assert.ok(gap(game, game.targetId, id) > 9.9);
  });
}
