// Task 54, comportamentos 5 e 6: quem está com a Cola-Tudo.
import assert from 'node:assert/strict';
import test from 'node:test';
import { player } from './fake_party_game.js';
import { flat, live } from './live_items_range.js';

async function carried(t, victim = 'c', options) {
  const game = await live(t, options);
  game.stand(victim, 0, -3);
  game.stick();
  game.stand('a', 14, 14);
  return game;
}

test('T-54 comp. 5: só quem está com ela vê o aviso, e a contagem desce', async (t) => {
  const game = await carried(t, 'b');
  const first = game.warning(game.guest);
  assert.ok(first > 0 && first <= 2, `aviso: ${first}`);
  game.wait(1);
  assert.ok(game.warning(game.guest) < first, 'a contagem não desceu');
  assert.equal(game.warning(game.host), null);
  game.explode();
  game.wait(0.3);
  assert.equal(game.warning(game.guest), null);
});

test('T-54 comp. 5: se quem está com ela morre, ela fica no lugar', async (t) => {
  const game = await carried(t, 'b');
  game.host.game._hostKillPlayer(player(game.host, 'b'), null, { cause: 'void' });
  game.step(2);
  game.stand('b', -18, -18);
  const point = game.explode();
  assert.ok(flat(point, { x: 0, z: -3 }) < 1.2, `explodiu em ${point.x}, ${point.z}`);
  game.wait(0.3);
  assert.equal(game.warning(game.guest), null);
});

test('T-54 comp. 5: quem está com ela corre até o dono, e o dono também leva dano', async (t) => {
  const game = await carried(t);
  game.stand('c', 14, 13);
  game.explode();
  assert.ok(game.hurt('a') > 0, 'o dono não levou dano');
  assert.ok(game.hurt('c') > 0);
});

test('T-54 comp. 6: o tiro na granada presa fere a pessoa e não a detona', async (t) => {
  const game = await live(t);
  game.stand('c', 0, -3);
  game.stick();
  game.stand('a', 0, 0);
  game.trigger({ x: 0, y: 1.2, z: -3 }, 'a');
  game.wait(0.3);
  assert.ok(game.hurt('c') > 0, 'o tiro não feriu a pessoa');
  assert.equal(game.stickyBooms().length, 0, 'o tiro detonou a granada');
  game.explode();
});

test('T-54 comp. 6: presa no chão, o tiro forte a explode na hora, como a Granada', async (t) => {
  const game = await live(t);
  game.equip('secondary', 'revolver');
  const meshes = game.stick({ look: [0, -0.7, -0.7] });
  const spot = game.boxCenter(game.host, meshes.get(game.host));
  assert.ok(spot, 'sem malha da granada presa');
  game.stand('a', spot.x, spot.z + 3);
  game.trigger(spot, 'a');
  game.step(3);
  assert.equal(game.stickyBooms().length, 1, 'o tiro não a explodiu');
});
