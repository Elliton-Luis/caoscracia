// Task 53, comportamento 2: Mina de Sapo.
import assert from 'node:assert/strict';
import test from 'node:test';
import { player } from './fake_party_game.js';
import { yard } from './placed_items_range.js';

async function armedMine(t, options = {}) {
  const game = await yard(t, options);
  const mine = game.put('frog_mine');
  game.wait(1.2);
  const near = (distance, id = 'c') => game.stand(id, mine.point.x + distance, mine.point.z);
  return { ...game, mine, near };
}

test('T-53 comp. 2: a mina só arma em 1 s', async (t) => {
  const game = await yard(t);
  game.toss('frog_mine');
  for (let i = 0; i < 100 && !game.adds('frog_mine').length; i++) game.step();
  const [mine] = game.adds('frog_mine');
  assert.ok(mine, 'a mina não assentou');
  game.stand('a', -22, -22);
  game.stand('c', mine.point.x + 1, mine.point.z);
  game.wait(0.6);
  assert.ok(game.alive(mine), 'disparou antes de armar');
  assert.equal(game.health('c'), 100);
  game.wait(1.2);
  assert.ok(!game.alive(mine), 'armada, não disparou');
});

for (const [distance, fires] of [[1.8, true], [2.6, false]]) {
  test(`T-53 comp. 2: rival a ${distance} m ${fires ? 'dispara' : 'não dispara'} a mina`, async (t) => {
    const game = await armedMine(t);
    game.near(distance);
    game.wait(1);
    assert.equal(game.alive(game.mine), !fires);
    assert.equal(game.health('c') < 100, fires);
  });
}

test('T-53 comp. 2: a mina pula 1 m e explode 0,35 s depois do disparo', async (t) => {
  const game = await armedMine(t);
  const start = game.centerOf(game.mine).y;
  game.near(1.8);
  let top = start;
  game.step(4, 0.05, () => { if (game.alive(game.mine)) top = Math.max(top, game.centerOf(game.mine).y); });
  assert.equal(game.health('c'), 100, 'explodiu em menos de 0,2 s');
  game.step(2, 0.05, () => { if (game.alive(game.mine)) top = Math.max(top, game.centerOf(game.mine).y); });
  game.wait(0.3);
  assert.ok(!game.alive(game.mine));
  assert.ok(game.health('c') < 100);
  assert.ok(top - start > 0.5 && top - start <= 1.2, `pulo de ${top - start} m`);
});

test('T-53 comp. 2: no centro a explosão tira perto de 85', async (t) => {
  const game = await armedMine(t);
  game.near(1.8);
  game.step(2);
  game.near(0.1);
  game.wait(0.6);
  const damage = 100 - game.health('c');
  assert.ok(damage >= 74 && damage <= 85, `dano ${damage}`);
});

for (const [distance, hurt] of [[3.4, true], [4.6, false]]) {
  test(`T-53 comp. 2: raio de 4 m, quem está a ${distance} m ${hurt ? 'perde vida' : 'não perde'}`, async (t) => {
    const game = await armedMine(t);
    game.stand('b', game.mine.point.x - distance, game.mine.point.z);
    game.near(1.8);
    game.wait(1);
    assert.equal(game.health('b') < 100, hurt, `vida ${game.health('b')}`);
    // Queda da Granada: a 3,4 m sobra bem menos que no centro.
    assert.ok(100 - game.health('b') < 45);
  });
}

test('T-53 comp. 2: o dono, o companheiro de time e o rival morto não disparam', async (t) => {
  const game = await armedMine(t);
  for (const peer of game.peers) {
    player(peer, 'a').teamId = 0;
    player(peer, 'b').teamId = 0;
  }
  player(game.host, 'c').setAlive(false);
  game.near(0.5, 'a');
  game.near(1, 'b');
  game.near(1.5, 'c');
  game.wait(1);
  assert.ok(game.alive(game.mine));
  assert.deepEqual([game.health('a'), game.health('b')], [100, 100]);
});

test('T-53 comp. 2: o convidado rival dispara a mina e perde vida nas duas telas', async (t) => {
  const game = await armedMine(t);
  game.near(1.8, 'b');
  game.wait(1);
  assert.ok(!game.alive(game.mine));
  assert.ok(game.health('b') < 100);
  assert.equal(player(game.guest, 'b').health, game.health('b'));
});

test('T-53 comp. 2: rival atrás de um bloco não é visto', async (t) => {
  const game = await armedMine(t);
  const { x, z } = game.mine.point;
  game.host.game.world.getColliders().push({ minX: x + 0.8, maxX: x + 1, minY: 0, maxY: 4, minZ: z - 3, maxZ: z + 3 });
  game.near(1.8);
  game.wait(1);
  assert.ok(game.alive(game.mine));
});
