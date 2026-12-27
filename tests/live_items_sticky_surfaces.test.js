// Task 54, comportamento 4: a borda da arena não segura a Cola-Tudo, e o Muro que some a solta.
import assert from 'node:assert/strict';
import test from 'node:test';
import { player } from './fake_party_game.js';
import { live } from './live_items_range.js';

// Acima das paredes (7 m) só existe o limite invisível do mapa, em z = -30.
test('T-54 comp. 4: não gruda na borda da arena', async (t) => {
  const game = await live(t);
  for (const peer of game.peers) Object.assign(player(peer, 'a'), { x: 0, y: 20, z: -26 });
  game.aim('a', 0, 21.6, -40);
  game.press('sticky_grenade');
  game.stand('a', 22, 22);
  const point = game.explode(6);
  assert.ok(point.y < 0.6, `ficou presa na borda, em y=${point.y}`);
});

test('T-54 comp. 4: se o Muro em que grudou some, a Cola-Tudo cai', async (t) => {
  const game = await live(t);
  const wall = game.put('instant_wall', { from: [0, 6] });
  const box = game.boxOf(game.colliders());
  const x = (box.min.x + box.max.x) / 2;
  // O Muro dura 12 s: a granada gruda cerca de 1 s antes de ele sumir.
  game.wait(10.6);
  const meshes = game.stick({ from: [x, box.max.z + 3], look: [0, 0, -3] });
  game.stand('a', 22, 22);
  assert.ok(game.alive(wall), 'o Muro sumiu antes');
  assert.ok(game.boxCenter(game.host, meshes.get(game.host)).y > 0.8, 'não grudou no Muro');
  const point = game.explode();
  assert.ok(!game.alive(wall), 'o Muro não sumiu a tempo');
  assert.ok(point.y < 0.6, `ficou no ar, em y=${point.y}`);
});
