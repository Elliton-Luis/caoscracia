// Task 53, "Nunca um convidado cria, move, detona ou remove objeto de outra pessoa" e os times.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { player, sentOf } from './fake_party_game.js';
import { ADD, REMOVE, yard } from './placed_items_range.js';

const messagesOf = (peer, type) => peer.outbox.filter((m) => m.msg.type === type).map((m) => structuredClone(m.msg));

test('T-53 Nunca: o host ignora PLACED_ADD e PLACED_REMOVE que vêm de um convidado', async (t) => {
  const game = await yard(t);
  const items = ['instant_wall', 'trampoline', 'c4'].map((type, i) => game.put(type, { from: [i * 7 - 7, 0] }));
  const [add] = messagesOf(game.host, ADD);
  const boxes = game.colliders().length;
  const meshes = game.host.game.scene.children.length;
  for (const item of items) game.host.game._onEventMessage('b', { type: REMOVE, id: item.id });
  game.host.game._onEventMessage('b', { ...add, id: 'forged', ownerId: 'a', point: { x: 8, y: 0, z: 8 } });
  game.host.game._onEventMessage('b', { ...add, point: { x: 8, y: 0, z: 8 } });
  game.step(3);
  assert.equal(game.colliders().length, boxes);
  assert.equal(game.host.game.scene.children.length, meshes);
  for (const item of items) game.centerOf(item);
  assert.equal(sentOf(game.host, REMOVE).length, 0);
  assert.equal(sentOf(game.host, ADD).length, 3);
});

test('T-53 Nunca: o pedido de detonar do convidado não detona a C4 de outra pessoa', async (t) => {
  const game = await yard(t, { shooterId: 'b' });
  const theirs = game.put('c4', { by: 'a', from: [8, 0] });
  game.put('c4', { from: [-8, 0] });
  game.stand('c', theirs.point.x + 2, theirs.point.z);
  game.guest.outbox.length = 0;
  game.guest.game.equippedUtilities = ['c4', 'flash'];
  game.guest.game.input.onGrenadePressed(0);
  const request = game.guest.outbox.map((m) => structuredClone(m.msg)).filter((m) => m.type !== MSG.STATE);
  assert.ok(request.length > 0, 'o convidado não pediu a detonação');
  game.guest.outbox.length = 0;
  // O mesmo pedido, forjado com o nome e o objeto do outro.
  for (const msg of request) {
    game.host.game._onEventMessage('b', { ...msg, id: theirs.id, ownerId: 'a', shooterId: 'a', playerId: 'a' });
  }
  game.step(6);
  assert.ok(game.alive(theirs), 'detonou a C4 do outro');
  assert.equal(game.health('c'), 100);
});

for (const [label, idOf] of [['o id do objeto de outro', (mine) => mine.id], ['o prefixo de outro', () => 'gr-a-99'],
  ['um id sem prefixo', () => 'forged']]) {
  test(`T-53 Nunca: o host recusa o arremesso do convidado com ${label}`, async (t) => {
    const game = await yard(t);
    const mine = game.put('trampoline');
    game.host.outbox.length = 0;
    game.guest.read = 0;
    game.host.game._onEventMessage('b', { type: MSG.GRENADE_THROW, id: idOf(mine), shooterId: 'a', grenadeType: 'trampoline',
      origin: { x: 8, y: 1.6, z: 0 }, velocity: { x: 0, y: -8, z: -8 } });
    game.wait(4);
    assert.equal(sentOf(game.host, MSG.GRENADE_THROW).length, 0, 'o host aceitou');
    assert.equal(sentOf(game.host, ADD).length, 0);
    assert.equal(sentOf(game.host, REMOVE).length, 0, 'a cama do outro saiu');
    game.centerOf(mine);
  });
}

for (const type of ['frog_mine', 'c4']) {
  test(`T-53 comp. 6 e times: ${type} não fere o companheiro do dono, mas fere o rival`, async (t) => {
    const game = await yard(t);
    for (const peer of game.peers) {
      player(peer, 'a').teamId = 0;
      player(peer, 'b').teamId = 0;
      player(peer, 'c').teamId = 1;
    }
    const item = game.put(type);
    game.wait(1.2);
    game.stand('b', item.point.x - 1, item.point.z);
    game.stand('c', item.point.x + 1.8, item.point.z);
    if (type === 'c4') game.press(type);
    game.wait(1);
    assert.ok(!game.alive(item));
    assert.equal(game.health('b'), 100);
    assert.ok(game.health('c') < 100);
  });
}
