// Task 53, comportamento 3: C4.
import assert from 'node:assert/strict';
import test from 'node:test';
import { player } from './fake_party_game.js';
import { detonatorShown, yard } from './placed_items_range.js';

const SURFACES = [
  ['chão', { from: [0, 0], look: [0, -0.7, -0.7] }, (p) => p.y < 0.5],
  ['parede', { from: [15, 0], look: [0, 0.1, -1] }, (p) => p.y > 0.5 && Math.abs(p.z + 2.5) < 0.4],
  ['teto', { from: [-15, 0], look: [0, 1, -0.1] }, (p) => p.y > 2.4 && p.y < 3.2],
];
for (const [surface, options, stuck] of SURFACES) {
  test(`T-53 comp. 3: a C4 gruda na primeira superfície: ${surface}`, async (t) => {
    const game = await yard(t);
    const item = game.put('c4', options);
    assert.ok(stuck(item.point), JSON.stringify(item.point));
  });
}

for (const shooterId of ['a', 'b']) {
  test(`T-53 comp. 3: a tecla de "${shooterId}" não detona antes de 0,5 s e detona depois`, async (t) => {
    const game = await yard(t, { shooterId });
    game.toss('c4');
    game.wait(0.25);
    game.press('c4');
    game.wait(0.2);
    assert.equal(game.adds('c4').length, 1, 'a C4 não assentou');
    const [item] = game.adds('c4');
    game.stand('c', item.point.x + 2.5, item.point.z);
    assert.equal(game.live('c4').length, 1, 'detonou cedo');
    game.wait(0.3);
    game.press('c4');
    game.wait(0.3);
    assert.equal(game.live('c4').length, 0, 'não detonou');
    assert.ok(game.health('c') < 100);
  });
}

// 110 no centro, raio 5 m, queda da Granada: 110 * max(0,2; 1 - d/5 * 0,8).
for (const [distance, min, max] of [[0.1, 90, 100], [2.5, 58, 72], [4.5, 20, 36], [5.6, 0, 0]]) {
  test(`T-53 comp. 3: a ${distance} m a C4 tira de ${min} a ${max}`, async (t) => {
    const game = await yard(t);
    const item = game.put('c4');
    game.stand('c', item.point.x + distance, item.point.z);
    game.press('c4');
    game.wait(0.3);
    assert.equal(game.live('c4').length, 0);
    const damage = 100 - game.health('c');
    assert.ok(damage >= min && damage <= max, `dano ${damage}`);
  });
}

test('T-53 comp. 3: o HUD mostra que a tecla detona só enquanto a C4 existe', async (t) => {
  const game = await yard(t, { shooterId: 'b' });
  assert.equal(detonatorShown(game.guest), false);
  game.put('c4');
  assert.equal(detonatorShown(game.guest), true);
  assert.equal(detonatorShown(game.host), false, 'o HUD de outra pessoa mudou');
  game.press('c4');
  game.wait(0.3);
  assert.equal(detonatorShown(game.guest), false);
});

test('T-53 comp. 3: morto, o dono não detona nem arremessa', async (t) => {
  const game = await yard(t);
  game.put('c4');
  game.host.outbox.length = 0;
  player(game.host, 'a').alive = false;
  game.press('c4');
  assert.equal(game.host.outbox.length, 0);
});
