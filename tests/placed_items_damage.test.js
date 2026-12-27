// Task 53, comportamento 6 e a coluna "vida" da tabela.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { player, sentOf } from './fake_party_game.js';
import { TYPES, yard } from './placed_items_range.js';

// Cada fonte: a arma a equipar e um ataque de verdade. A granada é a do World.
const SOURCES = {
  golpe: { equip: ['melee', 'knife'], attack: (game, item) => {
    const center = game.centerOf(item);
    game.stand('a', item.point.x, item.point.z + 1.2);
    game.trigger(center);
    game.wait(0.7);
  } },
  projétil: { equip: ['primary', 'bazooka'], attack: (game, item) => {
    const center = game.centerOf(item);
    game.stand('a', item.point.x, item.point.z + 6);
    game.trigger(center);
    game.wait(0.8);
  } },
  explosão: { attack: (game, item) => game.frag({ x: item.point.x + 0.6, y: 0.6, z: item.point.z + 0.6 }) },
};

for (const type of TYPES) {
  for (const [source, { equip, attack }] of Object.entries(SOURCES)) {
    test(`T-53 comp. 6: ${source} destrói ${type} antes do tempo dele`, async (t) => {
      const game = await yard(t);
      game.infinite();
      if (equip) game.equip(...equip);
      const item = game.put(type);
      for (let i = 0; i < 9 && game.alive(item); i++) attack(game, item);
      assert.ok(!game.alive(item), 'continuou de pé');
    });
  }
}

for (const [type, survives] of [['frog_mine', 0], ['c4', 0], ['trampoline', 1]]) {
  for (const shooterId of ['a', 'b']) {
    test(`T-53 comp. 6: ${type} aguenta ${survives} tiro(s) de "${shooterId}" e cai no seguinte`, async (t) => {
      const game = await yard(t, { shooterId });
      const item = game.put(type, { by: 'a' });
      for (let i = 0; i < survives; i++) game.shoot(item);
      assert.ok(game.alive(item), 'caiu cedo');
      game.shoot(item);
      assert.ok(!game.alive(item), 'não caiu');
    });
  }
}

for (const [type, distance] of [['frog_mine', 3], ['c4', 1.5]]) {
  test(`T-53 comp. 6: ${type} destruída explode na hora e a eliminação é de quem atirou`, async (t) => {
    const game = await yard(t, { shooterId: 'b' });
    const item = game.put(type, { by: 'a' });
    game.heal('c', 5);
    game.stand('c', item.point.x - distance, item.point.z);
    game.shoot(item);
    assert.ok(!game.alive(item));
    assert.equal(player(game.host, 'c').alive, false, 'não explodiu');
    const [death] = sentOf(game.host, MSG.DEATH).filter((msg) => msg.victimId === 'c');
    assert.equal(death.attackerId, 'b');
  });
}

for (const type of ['instant_wall', 'trampoline']) {
  test(`T-53 comp. 6: ${type} destruído some sem ferir quem está perto`, async (t) => {
    const game = await yard(t);
    const item = game.put(type);
    game.stand('c', item.point.x + 2.5, item.point.z);
    for (let i = 0; i < 10 && game.alive(item); i++) game.shoot(item);
    assert.ok(!game.alive(item));
    assert.equal(game.health('c'), 100);
  });
}
