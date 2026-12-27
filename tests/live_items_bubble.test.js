// Task 54, comportamento 7 e "Nunca um tiro cruza a casca": tiros e projéteis.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bubbleRange, flat } from './live_items_range.js';

for (const [who, shooterId] of [['do rival', 'b'], ['do dono', 'a']]) {
  test(`T-54 comp. 7 e Nunca: o tiro ${who} não entra na Bolha`, async (t) => {
    const game = await bubbleRange(t, { shooterId });
    game.standAt('c', 0);
    game.standAt(shooterId, 7);
    game.fire(shooterId, 'c');
    assert.equal(game.hurt('c'), 0);
  });

  test(`T-54 comp. 7 e Nunca: o tiro ${who} não sai da Bolha`, async (t) => {
    const game = await bubbleRange(t, { shooterId });
    game.standAt(shooterId, 0);
    game.standAt('c', 7);
    game.fire(shooterId, 'c');
    assert.equal(game.hurt('c'), 0);
  });
}

test('T-54 comp. 7: quem está dentro acerta quem está dentro', async (t) => {
  const game = await bubbleRange(t);
  game.standAt('b', 2);
  game.standAt('c', -2);
  game.fire('b', 'c');
  assert.ok(game.hurt('c') > 0);
});

test('T-54 comp. 7: o tiro que passa por fora da casca não para', async (t) => {
  const game = await bubbleRange(t);
  game.standAt('b', 6, 4.5);
  game.standAt('c', -6, 4.5);
  game.fire('b', 'c');
  assert.ok(game.hurt('c') > 0);
});

for (const [side, from, to] of [['de fora', 9, 0], ['de dentro', 0, 9]]) {
  test(`T-54 comp. 7: o míssil ${side} para na casca e não fere o outro lado`, async (t) => {
    const game = await bubbleRange(t);
    game.equip('primary', 'bazooka', 'b');
    game.standAt('b', from);
    game.standAt('c', to);
    game.fire('b', 'c');
    game.wait(1);
    const [boom] = game.booms();
    assert.ok(boom, 'o míssil não explodiu');
    assert.ok(Math.abs(Math.hypot(flat(boom.point, game.centre), boom.point.y - game.centre.y) - 3.5) < 0.6,
      `explodiu a ${flat(boom.point, game.centre)} m do centro`);
    assert.equal(game.hurt('c'), 0);
  });
}
