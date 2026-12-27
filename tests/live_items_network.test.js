// Task 54, comportamento 10, quem entra no meio e "Nunca um convidado escolhe o alvo ou o caminho".
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { player, sentOf } from './fake_party_game.js';
import { ADD, REMOVE } from './placed_items_range.js';
import { attached, chickenRange, live, LIVE_TYPES, sceneMeshes } from './live_items_range.js';

for (const type of ['decoy', 'bubble']) {
  test(`T-54 comp. 10: o convidado vê ${type} no mesmo lugar do host`, async (t) => {
    const game = await live(t);
    const item = game.put(type, { from: [0, 6] });
    assert.ok(game.centerOf(item, game.guest).distanceTo(game.centerOf(item, game.host)) < 0.6);
  });
}

test('T-54 comp. 10: o convidado vê a Galinha correndo no mesmo lugar do host', async (t) => {
  const game = await chickenRange(t, { c: [20, -20] });
  const start = game.where(game.guest);
  game.wait(1.5);
  assert.ok(game.where(game.guest).distanceTo(start) > 6, 'parada no convidado');
  assert.ok(game.where(game.guest).distanceTo(game.where(game.host)) < 1.2);
});

test('T-54 comp. 10: o convidado vê a Cola-Tudo presa seguir a pessoa', async (t) => {
  const game = await live(t);
  game.stand('c', 0, -3);
  const meshes = game.stick();
  game.stand('c', 9, -9);
  game.wait(0.5);
  const spot = game.boxCenter(game.guest, meshes.get(game.guest));
  assert.ok(spot, 'sem malha no convidado');
  assert.ok(Math.hypot(spot.x - 9, spot.z + 9) < 1.2, `ficou em ${spot.x}, ${spot.z}`);
});

test('T-54 decisões: quem entra no meio recebe o Boneco, a Bolha e a Galinha', async (t) => {
  const game = await live(t, {});
  game.teams({ a: 0, b: 0, c: 0 });
  const empty = sceneMeshes(await game.late('e')).length;
  const items = LIVE_TYPES.map((type, i) => game.put(type, { from: [i * 8 - 8, 6] }));
  const newcomer = await game.late('d');
  const expected = items.flatMap((item) => item.meshes.get(game.host).filter((m) => attached(game.host, m))).length;
  assert.ok(sceneMeshes(newcomer).length - empty >= expected * 0.9, 'faltam objetos');
});

test('T-54 Nunca: o host ignora objeto criado ou removido por um convidado', async (t) => {
  const game = await live(t);
  const item = game.put('decoy', { from: [0, 6] });
  const [add] = structuredClone(sentOf(game.host, ADD));
  const meshes = sceneMeshes(game.host).length;
  game.host.game._onEventMessage('b', { type: REMOVE, id: item.id });
  game.host.game._onEventMessage('b', { ...add, id: 'forged', itemType: 'chicken_bomb', ownerId: 'a' });
  game.step(3);
  assert.equal(sceneMeshes(game.host).length, meshes);
  assert.ok(game.alive(item));
  assert.equal(sentOf(game.host, ADD).length, 1);
});

test('T-54 Nunca: o convidado não escolhe em quem a Cola-Tudo gruda', async (t) => {
  const game = await live(t);
  game.stand('a', 0, 10);
  game.stand('c', 10, 10);
  game.stand('b', -10, 0);
  game.host.game._onEventMessage('b', { type: MSG.GRENADE_THROW, id: 'forged', shooterId: 'a', grenadeType: 'sticky_grenade',
    origin: { x: -10, y: 1.6, z: 0 }, velocity: { x: 0, y: -8, z: -8 }, stuckTo: 'a', targetId: 'a', victimId: 'a' });
  game.explode();
  assert.equal(game.hurt('a'), 0);
  assert.equal(player(game.host, 'a').health, 100);
});
