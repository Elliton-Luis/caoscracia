// Task 54, comportamento 7: explosões, utilitárias, pessoas, golpes e duração da Bolha.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { player, sentOf } from './fake_party_game.js';
import { bubbleRange, flat, near } from './live_items_range.js';

for (const [side, blast, victim] of [['de fora', 4.5, 2], ['de dentro', 2, 4.5]]) {
  test(`T-54 comp. 7: a explosão ${side} não fere o outro lado`, async (t) => {
    const game = await bubbleRange(t);
    game.standAt('c', victim);
    // A granada nasce com o dono do mesmo lado, como num arremesso.
    game.standAt('a', blast);
    game.frag(near(game.centre, 0, blast, 0.3), 'a');
    assert.equal(game.hurt('c'), 0);
  });
}

test('T-54 comp. 7: a explosão fere quem está do mesmo lado', async (t) => {
  const game = await bubbleRange(t);
  game.standAt('c', 1);
  game.standAt('a', -1);
  game.frag(near(game.centre, 0, -1, 0.3), 'a');
  assert.ok(game.hurt('c') > 0);
});

test('T-54 comp. 7: a Granada arremessada de fora para na casca', async (t) => {
  const game = await bubbleRange(t);
  const from = [game.centre.x, game.centre.z + 7];
  game.toss('frag', { by: 'a', from, look: [0, 0.1, -1] });
  game.stand('a', 22, 22);
  game.wait(2.5);
  const [{ point }] = sentOf(game.host, MSG.GRENADE_EXPLODE);
  assert.ok(Math.hypot(flat(point, game.centre), point.y - game.centre.y) >= 3.4, `entrou: ${flat(point, game.centre)} m`);
  assert.ok(point.z > game.centre.z, 'atravessou');
});

test('T-54 comp. 7: pessoas atravessam a casca', async (t) => {
  const game = await bubbleRange(t);
  assert.equal(game.colliders().length, 0);
  game.standAt('a', 5);
  player(game.host, 'a').yaw = 0;
  game.host.game.input.getMoveInput = () => ({ moveX: 0, moveZ: 1, jump: false, sprint: false, crouch: false, fire: false });
  game.wait(1);
  assert.ok(player(game.host, 'a').z < game.centre.z + 2.5, 'parou na casca');
});

test('T-54 comp. 7: o golpe atravessa a casca', async (t) => {
  const game = await bubbleRange(t);
  game.equip('melee', 'knife', 'b');
  game.standAt('b', 4.1);
  game.standAt('c', 2.7);
  game.fire('b', 'c');
  assert.ok(game.hurt('c') > 0);
});

test('T-54 decisões: a Bolha dura 5 s, e depois o tiro passa', async (t) => {
  const game = await bubbleRange(t);
  game.wait(4);
  assert.ok(game.alive(game.bubble), 'sumiu antes');
  game.wait(1.2);
  assert.ok(!game.alive(game.bubble), 'não sumiu');
  game.standAt('b', 7);
  game.standAt('c', 0);
  game.fire('b', 'c');
  assert.ok(game.hurt('c') > 0, 'a casca ficou');
});
