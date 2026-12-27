// Task 54, "Nunca sobra objeto, malha, som ou aviso" e as regras gerais da task 53.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GRENADES, UTILITY_IDS } from '../src/config.js';
import { Game } from '../src/game.js';
import { MSG } from '../src/network/protocol.js';
import { drop, sentOf } from './fake_party_game.js';
import { ADD } from './placed_items_range.js';
import { attached, live, LIVE_TYPES } from './live_items_range.js';

const TABLE = [['decoy', 'Boneco de Posto', 30], ['sticky_grenade', 'Cola-Tudo', 30], ['bubble', 'Bolha', 40],
  ['chicken_bomb', 'Galinha-Bomba', 35]];

const leftovers = (items, peer) => items.flatMap((item) => item.meshes.get(peer)).filter((m) => attached(peer, m));

test('T-54 decisões: as quatro entram no arsenal com nome e recarga', async (t) => {
  const game = await live(t);
  for (const [id, name, seconds] of TABLE) {
    await t.test(id, () => {
      assert.ok(UTILITY_IDS.includes(id));
      assert.equal(GRENADES[id]?.name, name);
      game.press(id);
      assert.equal(game.cooldown(id), seconds);
    });
  }
});

for (const type of LIVE_TYPES) {
  test(`T-54 decisões: o limite de ${type} é 1, mesmo com munição infinita`, async (t) => {
    const game = await live(t);
    game.teams({ a: 0, b: 0, c: 0 });
    game.infinite();
    const first = game.put(type, { from: [-6, 6] });
    const second = game.put(type, { from: [6, 6] });
    assert.ok(!game.alive(first), 'o primeiro ficou');
    assert.ok(game.alive(second));
    assert.equal(leftovers([first], game.host).length, 0);
    assert.equal(game.booms().length, 0);
  });
}

test('T-54 decisões: a regra que proíbe utilitárias vale para as quatro', async (t) => {
  const game = await live(t);
  const thrown = () => sentOf(game.host, MSG.GRENADE_THROW).length;
  for (const peer of game.peers) peer.game._chaosEffects = { forcedWeapon: 'knife' };
  for (const [id] of TABLE) game.press(id);
  game.wait(1);
  assert.equal(thrown() + sentOf(game.host, ADD).length, 0);
  for (const peer of game.peers) peer.game._chaosEffects = {};
  for (const [id] of TABLE) game.press(id);
  assert.equal(thrown(), 4);
});

test('T-54 Nunca: depois de agir, não sobra malha, som nem aviso', async (t) => {
  const game = await live(t);
  game.stand('c', 0, -20);
  const items = LIVE_TYPES.map((type, i) => game.put(type, { from: [i * 8 - 8, 8] }));
  game.wait(16);
  for (const peer of game.peers) assert.equal(leftovers(items, peer).length, 0, peer.id);
  const heard = game.peers.map((peer) => game.clucks(peer).length);
  game.wait(2);
  assert.deepEqual(game.peers.map((peer) => game.clucks(peer).length), heard);
});

test('T-54 Nunca: a troca de mapa remove tudo, e a Cola-Tudo presa não explode no mapa novo', async (t) => {
  const game = await live(t);
  game.teams({ a: 0, b: 0, c: 1 });
  const items = LIVE_TYPES.map((type, i) => game.put(type, { from: [i * 8 - 8, 8] }));
  game.stand('c', 0, -3);
  game.stick();
  assert.ok(game.warning(game.guest) === null);
  for (const peer of game.peers) peer.game._loadMap = Game.prototype._loadMap;
  game.host.game._hostStartMapVote();
  game.host.game._hostFinishMapVote();
  game.wait(0.3);
  for (const peer of game.peers) assert.equal(leftovers(items, peer).length, 0, peer.id);
  const heard = game.clucks().length;
  game.wait(3);
  assert.equal(game.clucks().length, heard);
  assert.equal(game.stickyBooms().length, 0);
});

test('T-54 Nunca: a troca de mapa apaga o aviso da Cola-Tudo', async (t) => {
  const game = await live(t);
  game.stand('b', 0, -3);
  game.stick();
  assert.ok(game.warning(game.guest) > 0, 'sem aviso');
  for (const peer of game.peers) peer.game._loadMap = Game.prototype._loadMap;
  game.host.game._hostStartMapVote();
  game.host.game._hostFinishMapVote();
  game.wait(0.3);
  assert.equal(game.warning(game.guest), null);
});

test('T-54 decisões: a saída do dono remove o Boneco, a Bolha e a Galinha dele', async (t) => {
  const game = await live(t, { shooterId: 'b' });
  game.teams({ a: 0, b: 0, c: 0 });
  const items = LIVE_TYPES.map((type, i) => game.put(type, { by: 'b', from: [i * 8 - 8, 8] }));
  drop(game.host, 'b');
  game.host.game._fixedUpdate(0.05);
  assert.equal(leftovers(items, game.host).length, 0);
});
