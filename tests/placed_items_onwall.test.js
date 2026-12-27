// Task 53, "Nunca um objeto fica no ar quando o Muro em que ele estava some".
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { yard } from './placed_items_range.js';

// Onde cada um é largado, em relação ao meio e à face do Muro.
const DROPS = {
  c4: (x, box) => ({ origin: { x, y: 1.2, z: box.max.z + 1 }, velocity: { x: 0, y: 1, z: -10 } }),
  frog_mine: (x, box) => ({ origin: { x, y: 3.4, z: (box.min.z + box.max.z) / 2 }, velocity: { x: 0, y: -2, z: 0 } }),
  trampoline: (x, box) => ({ origin: { x, y: 3.4, z: (box.min.z + box.max.z) / 2 }, velocity: { x: 0, y: -2, z: 0 } }),
};
const ENDS = {
  'o tempo': (game) => game.wait(12),
  'os tiros': (game, wall, box, x) => {
    for (let i = 0; i < 10 && game.alive(wall); i++) {
      game.stand('a', x + 1.4, box.max.z + 3);
      game.trigger({ x: x + 1.4, y: 0.8, z: box.max.z });
      game.wait(0.2);
    }
  },
};

for (const [type, drop] of Object.entries(DROPS)) {
  for (const [end, finish] of Object.entries(ENDS)) {
    test(`T-53 Nunca no ar: ${type} no Muro some sem explodir quando ${end} derrubam o Muro`, async (t) => {
      const game = await yard(t);
      const wall = game.put('instant_wall');
      const box = game.boxOf(game.colliders());
      const x = (box.min.x + box.max.x) / 2;
      game.stand('c', x - 2.6, box.max.z + 1);
      game.host.game._onEventMessage('b', { type: MSG.GRENADE_THROW, id: 'gr-b-1', shooterId: 'b',
        grenadeType: type, ...drop(x, box) });
      game.wait(1);
      const [item] = game.adds(type);
      assert.ok(item && item.point.y > 0.6, `não ficou no Muro: ${JSON.stringify(item?.point)}`);
      assert.ok(game.alive(item));
      finish(game, wall, box, x);
      game.wait(0.5);
      assert.ok(!game.alive(wall), 'o Muro não sumiu');
      assert.ok(!game.alive(item), 'ficou no ar');
      assert.equal(game.health('c'), 100, 'explodiu');
    });
  }
}
