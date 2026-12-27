// Task 54, comportamento 7: a Bolha e o que já está em voo, e o que fica logo atrás da casca.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bubbleRange, flat, live } from './live_items_range.js';

const DOWN = [0, -1, -0.01];
const IN_FLIGHT = [
  ['a granada', 'grenades', (game) => game.toss('frag', { by: 'b', from: [0, 14], look: [0, 0, -1] })],
  ['o míssil', 'rockets', (game) => {
    game.equip('primary', 'bazooka', 'b');
    game.stand('b', 0, 20);
    game.trigger({ x: 0, y: 1.6, z: -30 }, 'b');
  }],
];

// Caminho do projétil nas duas telas, a partir do instante em que ele já passou do lugar da Bolha.
async function path(t, group, launch, withBubble) {
  const game = await live(t, { shooterId: 'b' });
  launch(game);
  const flying = (peer) => [...peer.game.world[group].values()].find((p) => group === 'rockets' || p.grenadeType === 'frag');
  assert.ok(game.until(() => flying(game.host)?.z < -4.5, 2) !== null, 'o projétil não passou do ponto');
  if (withBubble) game.toss('bubble', { by: 'a', from: [0, 0], look: DOWN });
  else game.stand('a', 0, 0);
  const seen = [];
  for (let i = 0; i < 10; i++) {
    game.step(1);
    seen.push(game.peers.map((peer) => {
      const p = flying(peer);
      return p ? [p.x, p.y, p.z].map((v) => v.toFixed(2)).join() : 'sumiu';
    }));
  }
  if (withBubble) assert.equal(game.adds('bubble').length, 1, 'a Bolha não nasceu');
  return { seen, booms: game.peers.map((peer) => game.booms(peer).map((b) => b.point.z.toFixed(1))) };
}

for (const [name, group, launch] of IN_FLIGHT) {
  test(`T-54 comp. 7: a Bolha que nasce entre o dono e ${name} em voo não a move nem a detona`, async (t) => {
    const flights = [];
    for (const withBubble of [false, true]) {
      await t.test(withBubble ? 'com a Bolha' : 'sem a Bolha', async (s) => { flights.push(await path(s, group, launch, withBubble)); });
    }
    assert.equal(flights.length, 2);
    assert.deepEqual(flights[1], flights[0]);
  });
}

// Várias distâncias: em alguma, um só passo do míssil cruza a casca e alcança o Boneco.
for (const distance of [9, 9.7, 10.4]) {
  test(`T-54 comp. 7: o míssil de ${distance} m para na casca, mesmo com o Boneco logo atrás`, async (t) => {
    const game = await live(t, { shooterId: 'b' });
    game.equip('primary', 'bazooka', 'b');
    const decoy = game.put('decoy', { by: 'a', from: [0, 3], look: DOWN });
    const bubble = game.put('bubble', { by: 'a', from: [0, 0], look: DOWN });
    game.stand('b', 0, bubble.point.z + distance);
    game.stand('c', 0, bubble.point.z);
    game.trigger({ x: 0, y: 1.1, z: decoy.point.z }, 'b');
    game.wait(1);
    const [boom] = game.booms();
    const reach = Math.hypot(flat(boom.point, bubble.point), boom.point.y - bubble.point.y);
    assert.ok(reach >= 3.4, `explodiu a ${reach} m do centro`);
    assert.equal(game.hurt('c'), 0);
    assert.ok(game.alive(decoy), 'o Boneco atrás da casca foi ferido');
  });
}

test('T-54 comp. 7: sem a Bolha, o mesmo míssil chega ao Boneco', async (t) => {
  const game = await bubbleRange(t);
  game.wait(5.5);
  game.equip('primary', 'bazooka', 'b');
  const decoy = game.put('decoy', { by: 'a', from: [0, 3], look: DOWN });
  game.stand('b', 0, 12);
  game.trigger({ x: 0, y: 1.1, z: decoy.point.z }, 'b');
  game.wait(1);
  assert.ok(Math.abs(game.booms()[0].point.z - decoy.point.z) < 1.2);
});
