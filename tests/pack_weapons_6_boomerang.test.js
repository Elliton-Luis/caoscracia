// Task 56, comportamentos 4 e 5: golpe e arremesso do Bumerangue.
import assert from 'node:assert/strict';
import test from 'node:test';
import { arena, ROLES, seconds, skill } from './pack_weapons_6_range.js';

async function ready(t, id, distance = 10) {
  const game = await arena(t, id, 'boomerang', { distance });
  game.heal(500);
  game.heal(500, 'c');
  game.aim(0, 1.3, -30);
  return game;
}

const FLIGHT = seconds(3.3);

for (const [role, id] of ROLES) {
  for (const [distance, damage] of [[2, 34], [2.9, 0]]) {
    test(`T-56 comp. 4: o golpe do ${role} a ${distance} m tira ${damage}`, async (t) => {
      const game = await ready(t, id, distance);
      game.aim(0, 1, -distance);
      game.trigger();
      assert.equal(500 - game.health(), damage);
    });
  }

  for (const [distance, damage] of [[10, 90], [21.5, 90], [24, 0]]) {
    test(`T-56 comp. 4: o arremesso do ${role} a ${distance} m tira ${damage} na ida e volta`, async (t) => {
      const game = await ready(t, id, distance);
      skill(game, id);
      game.frames(FLIGHT);
      assert.equal(500 - game.health(), damage);
      assert.equal(game.health(id), 100, 'feriu quem jogou');
    });
  }

  test(`T-56 comp. 4: o arremesso do ${role} fere os dois rivais da linha`, async (t) => {
    const game = await ready(t, id, 6);
    game.put('c', 0, -12);
    skill(game, id);
    game.frames(FLIGHT);
    assert.equal(500 - game.health(), 90);
    assert.equal(500 - game.health('c'), 90);
  });

  test(`T-56 comp. 4: a parede faz o Bumerangue do ${role} voltar antes dela`, async (t) => {
    const game = await ready(t, id, 5);
    game.put('c', 0, -12);
    game.wall({ z: [-9, -8] });
    skill(game, id);
    game.frames(FLIGHT);
    assert.equal(500 - game.health(), 90);
    assert.equal(game.health('c'), 500);
  });

  test(`T-56 comp. 4: o Bumerangue volta para a mão do ${role} que andou`, async (t) => {
    const game = await ready(t, id);
    game.put(game.targetId, -20, 0);
    // No meio do caminho de volta entre o ponto de 22 m e a nova posição.
    game.put('c', 5, -11);
    skill(game, id);
    game.frames(2);
    game.put(id, 10, 0);
    game.frames(FLIGHT);
    assert.equal(500 - game.health('c'), 45);
  });

  test(`T-56 comp. 5: com o Bumerangue no ar o ${role} não golpeia, e golpeia quando ele volta`, async (t) => {
    const game = await ready(t, id);
    game.put(game.targetId, 20, 20);
    skill(game, id);
    game.frames(4);
    game.put(game.targetId, 1.8, 0);
    game.aim(1.8, 1, 0);
    game.trigger();
    assert.equal(game.health(), 500);
    game.frames(FLIGHT);
    game.aim(1.8, 1, 0);
    game.trigger();
    assert.equal(game.health(), 466);
  });

  test(`T-56 comp. 5: com o Bumerangue no ar o ${role} troca de arma e atira`, async (t) => {
    const game = await ready(t, id);
    skill(game, id);
    game.equip('primary', 'ak47');
    game.frames(20);
    assert.equal(game.shooter.game.weapon.config.id, 'ak47');
    const before = game.shots().length;
    game.aim(10, 3, 10);
    game.trigger();
    assert.equal(game.shots().length, before + 1);
  });

  test(`T-56 comp. 5: o Bumerangue do ${role} que não chega some em 3 s`, async (t) => {
    const game = await ready(t, id);
    game.put(game.targetId, 20, 20);
    skill(game, id);
    game.frames(4);
    game.wall({ x: [-20, 20], z: [-2, -1] });
    game.frames(FLIGHT);
    game.put(game.targetId, 1.8, 0);
    game.aim(1.8, 1, 0);
    game.trigger();
    assert.equal(game.health(), 466, 'a mão continua vazia');
  });

  test(`T-56 tabela: o ${role} só arremessa de novo depois de 4 s`, async (t) => {
    const game = await ready(t, id);
    skill(game, id);
    game.frames(seconds(3.6));
    game.heal(500);
    skill(game, id);
    game.frames(4);
    assert.equal(game.health(), 500);
    game.frames(seconds(0.6));
    game.aim(0, 1.3, -30);
    skill(game, id);
    game.frames(FLIGHT);
    assert.equal(game.health(), 410);
  });

  for (const [event, happen] of [
    ['a morte', (game) => game.kill(id)],
    ['a troca de mapa', (game) => game.changeMap()],
  ]) {
    test(`T-56 Nunca: ${event} não deixa o Bumerangue do ${role} no ar`, async (t) => {
      const game = await ready(t, id);
      game.put(game.targetId, 20, 20);
      skill(game, id);
      game.frames(2);
      happen(game);
      game.frames(2);
      game.put(game.targetId, 0, -12);
      game.heal(500);
      game.frames(FLIGHT);
      assert.equal(game.health(), 500);
    });
  }

  test(`T-56 comp. 10: o ${role} atordoado não arremessa`, async (t) => {
    const game = await ready(t, id);
    for (const peer of game.peers) peer.game.players.get(id).oddStatus.stun = Number.MAX_SAFE_INTEGER;
    skill(game, id);
    game.frames(FLIGHT);
    assert.equal(game.health(), 500);
  });
}
