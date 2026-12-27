// Task 53: comportamento 8, quem entra no meio e "Nunca sobra colisão ou malha".
import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/game.js';
import { MAPS } from '../src/config.js';
import { drop, player } from './fake_party_game.js';
import { attached, sceneMeshes, TYPES, yard } from './placed_items_range.js';

// Um de cada, lado a lado, por dono.
function putAll(game, by, z) {
  return TYPES.map((type, i) => game.put(type, { by, from: [i * 7 - 10, z] }));
}
const meshesLeft = (items, peer) => items.flatMap((item) => item.meshes.get(peer)).filter((m) => attached(peer, m));

function assertGone(game, items, peers = game.peers) {
  for (const peer of peers) {
    assert.equal(meshesLeft(items, peer).length, 0, `${peer.id}: sobrou malha`);
  }
}

test('T-53 comp. 8: o fim da partida remove tudo nas duas telas', async (t) => {
  const game = await yard(t);
  const items = putAll(game, 'a', 0);
  game.host.game._hostEndMatch();
  game.wait(0.3);
  assertGone(game, items);
  for (const peer of game.peers) assert.equal(game.colliders(peer).length, 0, peer.id);
});

test('T-53 comp. 8: a troca de mapa remove tudo, e o mapa novo não herda colisão nem explosão', async (t) => {
  const game = await yard(t);
  const items = putAll(game, 'a', 0);
  for (const peer of game.peers) peer.game._loadMap = Game.prototype._loadMap;
  game.host.game._hostStartMapVote();
  game.host.game._hostFinishMapVote();
  game.wait(0.3);
  assertGone(game, items);
  const { mapData, world } = game.host.game;
  assert.ok(MAPS[mapData.id], 'o mapa não trocou');
  for (const peer of game.peers) {
    const boxes = peer.game.world.getColliders().length;
    assert.equal(boxes, world.getColliders().length, peer.id);
  }
  game.stand('c', items[0].point.x + 1, items[0].point.z, items[0].point.y);
  game.heal('c');
  game.step(3);
  const newcomer = await game.late('d');
  assert.equal(meshesLeft(items, game.host).length, 0);
  assert.equal(game.health('c'), 100);
  assert.ok(player(newcomer, 'd'));
});

test('T-53 comp. 8: a saída do dono remove só os objetos dele', async (t) => {
  const game = await yard(t);
  const theirs = putAll(game, 'b', 0);
  const mine = game.put('trampoline', { from: [0, 10] });
  drop(game.host, 'b');
  game.step(3);
  for (const item of theirs) assert.equal(meshesLeft([item], game.host).length, 0, item.type);
  assert.equal(game.colliders(game.host).length, 0);
  assert.ok(game.alive(mine) && meshesLeft([mine], game.host).length);
});

for (const owner of ['a', 'b']) {
  test(`T-53 comp. 8: a morte de "${owner}" remove só a C4, sem explodir`, async (t) => {
    const game = await yard(t, { shooterId: owner });
    const items = putAll(game, owner, 0);
    const c4 = items[1];
    game.stand('c', c4.point.x + 2.5, c4.point.z);
    game.host.game._hostKillPlayer(player(game.host, owner), null, { cause: 'void' });
    game.step(3);
    assert.deepEqual(items.filter((item) => game.alive(item)).map((i) => i.type), ['frog_mine', 'instant_wall', 'trampoline']);
    assertGone(game, [c4]);
    assert.equal(game.health('c'), 100);
  });
}

test('T-53 decisões: quem entra no meio recebe os objetos que existem, e não os removidos', async (t) => {
  const game = await yard(t);
  const gone = game.put('trampoline', { from: [10, 10] });
  game.shoot(gone);
  game.shoot(gone);
  // Recarga da Cama.
  game.wait(26);
  const baseline = new Set((await game.late('e')).game.world.getColliders().map((b) => JSON.stringify(b)));
  const empty = sceneMeshes(await game.late('f')).length;
  const items = putAll(game, 'a', 0);
  const newcomer = await game.late('d');
  const walls = newcomer.game.world.getColliders().filter((b) => !baseline.has(JSON.stringify(b)));
  assert.deepEqual(walls.map((b) => b.minX), game.colliders(game.host).map((b) => b.minX));
  assert.ok(walls.length > 0, 'sem o Muro');
  const expected = items.reduce((sum, item) => sum + meshesLeft([item], game.host).length, 0);
  assert.equal(sceneMeshes(newcomer).length - empty, expected);
});
