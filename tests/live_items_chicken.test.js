// Task 54, comportamento 8 e "Nunca" da Galinha: para onde corre e quando explode.
import assert from 'node:assert/strict';
import test from 'node:test';
import { player } from './fake_party_game.js';
import { chickenRange, flat, live } from './live_items_range.js';

test('T-54 comp. 8: corre a 7 m/s para o rival mais próximo, não para o dono', async (t) => {
  const game = await chickenRange(t, { c: [14, -12], b: [-22, -22] });
  const before = game.where();
  game.wait(1);
  const after = game.where();
  assert.ok(Math.abs(flat(before, after) - 7) < 1, `andou ${flat(before, after)} m em 1 s`);
  const target = { x: 14, z: -12 };
  assert.ok(flat(before, target) - flat(after, target) > 6, 'não foi até o rival');
});

test('T-54 comp. 8: explode a até 1,3 m do rival, com raio de 3,5 m', async (t) => {
  const game = await chickenRange(t, { c: [0, -16] });
  game.stand('b', 0, -20);
  assert.ok(game.until(game.gone, 6) !== null, 'não explodiu');
  const [boom] = game.booms();
  assert.equal(boom.radius, 3.5);
  const distance = flat(boom.point, player(game.host, 'c'));
  assert.ok(distance <= 1.35 && distance > 0.8, `explodiu a ${distance} m`);
  assert.ok(game.hurt('c') > 30 && game.hurt('c') <= 75, `dano ${game.hurt('c')}`);
  assert.equal(game.hurt('b'), 0);
});

test('T-54 comp. 8: troca de alvo quando o primeiro morre', async (t) => {
  const game = await chickenRange(t, { c: [18, -8], b: [-20, -8] });
  game.host.game._hostKillPlayer(player(game.host, 'c'), null, { cause: 'void' });
  const before = game.where();
  game.wait(0.8);
  assert.ok(game.where().x < before.x - 3, 'não foi para o outro');
});

test('T-54 comp. 8: no fim dos 8 s explode onde está', async (t) => {
  const game = await chickenRange(t, { prepare: (g) => g.teams({ a: 0, b: 0, c: 0 }) });
  game.wait(7);
  assert.ok(!game.gone(), 'sumiu antes');
  const last = game.where();
  game.wait(1.2);
  assert.ok(game.gone(), 'passou de 8 s');
  assert.equal(game.booms().length, 1);
  assert.ok(flat(game.booms()[0].point, last) < 8);
});

test('T-54 comp. 8: sem rival, anda em volta do ponto onde nasceu', async (t) => {
  const game = await chickenRange(t, { prepare: (g) => g.teams({ a: 0, b: 0, c: 0 }) });
  const path = [];
  for (let i = 0; i < 12; i++) { game.wait(0.5); path.push(game.where()); }
  assert.ok(path.every((p) => flat(p, game.chicken.point) < 6), 'se afastou');
  assert.ok(path.some((p) => flat(p, path[0]) > 0.5), 'ficou parada');
});

test('T-54 comp. 8 e Nunca: contorna a parede, sem atravessar, e chega ao rival', async (t) => {
  // Parede do estande: x de 12 a 18, z de -3,5 a -2,5. A Galinha nasce de um lado e o rival fica do outro.
  const game = await live(t);
  game.stand('c', 15, -10);
  const chicken = game.put('chicken_bomb', { from: [15, 7] });
  const seen = [];
  game.until(() => !game.alive(chicken), 8.5, () => {
    const spot = game.boxCenter(game.host, chicken.meshes.get(game.host));
    if (spot) seen.push(spot);
  });
  assert.ok(chicken.point.z > -2.5, 'nasceu do lado errado');
  assert.equal(seen.filter((p) => p.x > 12 && p.x < 18 && p.z > -3.5 && p.z < -2.5).length, 0, 'atravessou a parede');
  assert.ok(game.hurt('c') > 0, 'não chegou ao rival');
});

test('T-54 Nunca: a Galinha no vazio some', async (t) => {
  const hole = { minX: -30, maxX: 30, minZ: -16, maxZ: -9 };
  const game = await chickenRange(t, { c: [0, -22], prepare: (g) => {
    for (const peer of g.peers) peer.game.mapData.groundHoles = [hole];
  } });
  const heights = [];
  game.until(game.gone, 8.5, () => { const spot = game.where(); if (spot) heights.push(spot.y); });
  assert.ok(game.gone(), 'ficou no mapa');
  assert.ok(Math.min(0, ...heights) > -25, 'caiu sem sumir');
});
