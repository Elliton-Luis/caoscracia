// Task 70, Casca de Banana, no jogo real no host e no convidado. Suposição: é um objeto colocado.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { player, rules, sentOf } from './fake_party_game.js';
import { exists, listing, utility } from './util70_range.js';

const ID = 'banana_peel';
listing(ID, 'Casca de Banana', 20);

// "owner" joga a casca; "victim" fica 2 m depois dela, do lado +z, pronto para andar em -z.
async function peeled(t, owner = 'a', options = {}) {
  exists(ID);
  const game = await utility(t, { shooterId: owner, ...options });
  const victim = owner === 'a' ? 'b' : 'a';
  const peel = game.put(ID, { by: owner });
  game.stand(owner, -22, -22);
  game.stand(victim, peel.point.x, peel.point.z + 2);
  // Anda até a casca sumir, no máximo 2 s.
  const step = () => {
    for (let i = 0; i < 40 && game.alive(peel); i++) game.walk(victim, 0.05);
  };
  const body = () => game.own(victim);
  return { ...game, victim, peel, step, body };
}

for (const [owner, role] of [['a', 'convidado'], ['b', 'host']]) {
  test(`T-70 Banana: o ${role} pisa, desliza 1,5 s a 9 m/s no mesmo rumo, a casca some e não há dano`, async (t) => {
    const game = await peeled(t, owner);
    game.step();
    assert.ok(!game.alive(game.peel), 'a casca continuou');
    const from = { x: game.body().x, z: game.body().z };
    // Controle contrário: para trás e para o lado.
    game.walk(game.victim, 1, { moveZ: -1, moveX: 1 });
    assert.ok(from.z - game.body().z >= 8.5, `deslizou ${from.z - game.body().z} m em 1 s`);
    assert.ok(Math.abs(game.body().x - from.x) < 0.5, 'controlou o rumo');
    game.walk(game.victim, 1, {});
    const end = game.body().z;
    game.walk(game.victim, 0.5, { moveZ: -1 });
    assert.ok(game.body().z > end + 0.5, 'o controle não voltou');
    assert.equal(game.health(game.victim), 100);
  });

  test(`T-70 Banana: deslizando, o ${role} não atira; depois atira`, async (t) => {
    const game = await peeled(t, owner);
    game.step();
    const before = game.shots(game.victim);
    game.walk(game.victim, 1, { fire: true });
    assert.equal(game.shots(game.victim), before, 'atirou no deslize');
    game.walk(game.victim, 1, {});
    game.walk(game.victim, 0.5, { fire: true });
    assert.ok(game.shots(game.victim) > before, 'não voltou a atirar');
  });
}

test('T-70 Banana: o dono e o aliado pisam e não deslizam; a casca fica', async (t) => {
  const game = await peeled(t, 'a');
  game.teams({ a: 0, b: 0, c: 1 });
  for (const id of ['a', 'b']) {
    game.stand(id, game.peel.point.x, game.peel.point.z + 1);
    game.walk(id, 0.4);
    const z = game.own(id).z;
    game.walk(id, 0.3, {});
    assert.ok(Math.abs(game.own(id).z - z) < 0.5, `${id} deslizou`);
    game.stand(id, 22, 22);
  }
  assert.ok(game.alive(game.peel));
});

test('T-70 Banana: fica 40 s e some; a 4ª da mesma pessoa tira a mais antiga', async (t) => {
  exists(ID);
  const game = await utility(t);
  game.infinite();
  const peels = [0, 6, 12, -6].map((x) => game.put(ID, { from: [x, 10] }));
  assert.deepEqual(peels.map((peel) => game.alive(peel)), [false, true, true, true]);
  game.wait(36);
  assert.ok(game.alive(peels[3]), 'sumiu antes de 40 s');
  game.wait(5);
  assert.equal(game.items(ID).length, 0);
});

test('T-70 Banana: um tiro tira a casca, sem ferir', async (t) => {
  const game = await peeled(t, 'a');
  // A vítima sai da linha do tiro.
  game.stand(game.victim, 22, 22);
  game.shoot(game.peel, 'a');
  assert.ok(!game.alive(game.peel));
});

for (const [name, leave] of [
  ['a morte do dono', (game) => game.host.game._hostProcessHit('a', 'b', 999, false, false, 'ak47')],
  ['a saída do dono', (game) => game.leave()],
  ['a troca de mapa', (game) => game.changeMap()],
]) {
  test(`T-70 Banana Nunca: ${name} não deixa casca`, async (t) => {
    const game = await peeled(t, 'b');
    leave(game);
    game.wait(0.3);
    assert.ok(!game.alive(game.peel) || name === 'a troca de mapa', 'ficou');
    assert.equal(game.host.game.placed.items.size, 0);
  });
}

test('T-70 Banana forjado: o convidado não coloca nem tira casca por mensagem', async (t) => {
  exists(ID);
  const game = await utility(t, { shooterId: 'b' });
  const peel = game.put(ID, { by: 'a' });
  const forged = { type: MSG.PLACED_ADD, id: 'x', itemType: ID, ownerId: 'b', point: { x: 5, y: 0, z: 5 }, yaw: 0 };
  game.host.game._onEventMessage('b', forged);
  game.host.game._onEventMessage('b', { type: MSG.PLACED_REMOVE, id: peel.id });
  game.wait(0.3);
  assert.equal(game.host.game.placed.items.size, 1);
  assert.ok(game.host.game.placed.has(peel.id));
});

test('T-70 Banana forjado: repetir o arremesso do convidado dentro da recarga não cria outra casca', async (t) => {
  exists(ID);
  const game = await utility(t, { shooterId: 'b' });
  const wire = game.captured();
  game.put(ID, { by: 'b' });
  assert.equal(wire.kept.length, 1, 'o convidado não mandou o arremesso');
  wire.send(wire.kept[0]);
  game.wait(3);
  assert.equal(game.adds(ID).length, 1);
});

test('T-70 Banana controle: sem casca, o convidado anda a 6,5 m/s, atira e o host o vê', async (t) => {
  const game = await utility(t, { shooterId: 'b' });
  game.stand('b', 0, 8);
  game.walk('b', 1);
  assert.ok(Math.abs(game.own('b').z - 1.5) < 0.2, `${game.own('b').z}`);
  assert.ok(Math.abs(game.host.game.players.get('b').z - game.own('b').z) < 0.05);
  game.walk('b', 0.5, { fire: true });
  assert.ok(game.shots('b') > 0);
});
