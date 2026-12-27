// Task 54, comportamento 4: onde a Cola-Tudo gruda, quando explode e quanto fere.
import assert from 'node:assert/strict';
import test from 'node:test';
import { player } from './fake_party_game.js';
import { flat, live } from './live_items_range.js';

// 90 no centro, com a queda da Granada.
const splash = (game, id, point) => {
  const body = player(game.host, id);
  const distance = Math.hypot(body.x - point.x, body.y + 0.9 - point.y, body.z - point.z);
  return distance > 4.5 ? 0 : 90 * Math.max(0.2, 1 - (distance / 4.5) * 0.8);
};

test('T-54 comp. 4: gruda no rival, segue a pessoa e explode 2 s depois', async (t) => {
  const game = await live(t);
  game.stand('c', 0, -3);
  game.stick();
  game.stand('c', 10, -10);
  const seconds = game.until(() => game.stickyBooms().length > 0, 4);
  assert.ok(seconds !== null, 'não explodiu');
  assert.ok(seconds + 0.4 > 1.95 && seconds + 0.4 < 2.6, `explodiu em ${seconds + 0.4} s`);
  const [{ point }] = game.stickyBooms();
  assert.ok(flat(point, { x: 10, z: -10 }) < 1.2, `explodiu em ${point.x}, ${point.z}`);
  assert.ok(Math.abs(game.hurt('c') - splash(game, 'c', point)) <= 1.5, `dano ${game.hurt('c')}`);
});

test('T-54 comp. 4: o raio é de 4,5 m, com a queda da Granada', async (t) => {
  const game = await live(t);
  game.stand('c', 0, -3);
  game.stick();
  game.stand('b', 3, -3);
  game.stand('a', 0, 1.9);
  const point = game.explode();
  assert.ok(splash(game, 'b', point) > 30);
  assert.ok(Math.abs(game.hurt('b') - splash(game, 'b', point)) <= 1.5, `b: ${game.hurt('b')}`);
  assert.equal(game.hurt('a'), 0);
});

for (const [surface, look, high] of [['no chão', [0, -0.7, -0.7], false], ['na parede', [15, 0.6, -2.5], true]]) {
  test(`T-54 comp. 4: gruda ${surface} e explode 2 s depois`, async (t) => {
    const game = await live(t);
    const from = high ? [15, 3] : [0, 0];
    game.stick({ from, look: high ? [0, 0.8, -5.5] : look });
    game.stand('a', 22, 22);
    const seconds = game.until(() => game.stickyBooms().length > 0, 4);
    assert.ok(seconds !== null && seconds + 0.4 > 1.95 && seconds + 0.4 < 2.8, `explodiu em ${seconds}`);
    const [{ point }] = game.stickyBooms();
    assert.equal(point.y > 0.8, high, `y=${point.y}`);
    assert.ok(flat(point, { x: from[0], z: from[1] }) < 8, 'não ficou onde tocou');
  });
}

for (const [who, id, mates] of [['o dono', 'a', {}], ['o companheiro', 'b', { a: 0, b: 0, c: 1 }]]) {
  test(`T-54 comp. 4: não gruda em ${who.slice(2)}`, async (t) => {
    const game = await live(t);
    game.teams(mates);
    if (id === 'b') game.stand('b', 0, -3);
    game.stick(id === 'b' ? {} : { look: [0, -1, -0.05] });
    game.stand(id, 14, 14);
    const point = game.explode();
    assert.ok(flat(point, { x: 14, z: 14 }) > 6, `grudou em ${who}`);
  });
}

test('T-54 comp. 4: sem grudar, explode 4 s depois do arremesso', async (t) => {
  const game = await live(t);
  for (const peer of game.peers) Object.assign(player(peer, 'a'), { x: 0, y: 300, z: 0 });
  game.aim('a', 0, 301.6, -20);
  game.press('sticky_grenade');
  const seconds = game.until(() => game.stickyBooms().length > 0, 6);
  assert.ok(seconds !== null && Math.abs(seconds - 4) <= 0.2, `explodiu em ${seconds}`);
  assert.ok(game.stickyBooms()[0].point.y > 100);
});
