// Task 66: Vaca de Paraquedas, com o jogo real no host e no convidado. Suposições: cow_drop_range.js. Controles: cow_drop_control.test.js.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GRENADES, UTILITY_IDS } from '../src/config.js';
import { MSG } from '../src/network/protocol.js';
import { flying, herd, inside, PROTECTED } from './cow_drop_range.js';
import { mountMenu } from './fake_menu_dom.js';
import { player, sentOf } from './fake_party_game.js';
import { DT, sceneMeshes } from './live_items_range.js';

test('T-66 comp. 1 e 6: cow_drop é a Vaca de Paraquedas, com 35 s de recarga e ícone', () => {
  assert.ok(UTILITY_IDS.includes('cow_drop'));
  assert.equal(GRENADES.cow_drop?.name, 'Vaca de Paraquedas');
  assert.equal(GRENADES.cow_drop.cooldown, 35);
  assert.ok(GRENADES.cow_drop.icon);
  assert.notEqual(GRENADES.cow_drop.icon, GRENADES.chicken_bomb.icon);
});

test('T-66 comp. 6: a vaca aparece na escolha de utilitárias do menu', (t) => {
  const menu = mountMenu(t);
  menu.$('#btn-open-weapon-select').click();
  menu.$('[data-start-cat="utility"]').click();
  assert.ok(menu.$('#weapon-select-grid').textContent.includes('Vaca de Paraquedas'));
});

for (const by of ['a', 'b']) {
  test(`T-66 comp. 1: o aviso de "${by}" dura 2,5 s, aparece nas duas telas, a vaca desce e muge`, async (t) => {
    const game = await herd(t, { shooterId: by });
    const before = new Map(game.peers.map((peer) => [peer, sceneMeshes(peer).length]));
    game.toss('cow_drop', { by });
    assert.ok(flying(game) > 0, 'não jogou o marcador');
    assert.ok(game.until(() => flying(game) === 0, 6) !== null, 'o marcador não parou');
    assert.ok(!game.solid(), 'pousou sem aviso');
    game.wait(0.3);
    for (const peer of game.peers) assert.ok(sceneMeshes(peer).length > before.get(peer), `${peer.id}: sem círculo`);
    const waited = game.until(() => game.solid(), 4);
    assert.ok(waited !== null && waited + 0.3 > 2.2 && waited + 0.3 < 2.8, `aviso de ${waited + 0.3} s`);
    game.wait(0.2);
    for (const peer of game.peers) assert.ok(game.solid(peer) && game.moos(peer) > 0, `${peer.id}: sem vaca ou mugido`);
  });
}

for (const [by, victim] of [['a', 'c'], ['b', 'c'], ['a', 'a'], ['b', 'b']]) {
  test(`T-66 comp. 3: a vaca de "${by}" tira 60 de "${victim}" e o empurra para fora`, async (t) => {
    const game = await herd(t, { shooterId: by });
    const spot = game.aimed(by);
    game.under(spot, [victim], by);
    assert.equal(game.health(victim), 40);
  });
}

test('T-66 comp. 3 e Nunca preso: o convidado embaixo sai para o lado, nas duas telas', async (t) => {
  const game = await herd(t);
  const spot = game.aimed();
  game.under(spot, ['b']);
  game.wait(1);
  for (const peer of game.peers) {
    const body = player(peer, 'b');
    const cow = game.box(peer);
    assert.equal(body.health, 40, peer.id);
    assert.ok(!inside(cow, body.x, body.z) || body.y >= cow.max.y - 0.05, `${peer.id}: preso em ${body.x}, ${body.z}`);
  }
});

test('T-66 comp. 3: o aliado não leva dano, o rival leva, e a eliminação é de quem jogou', async (t) => {
  const game = await herd(t, { shooterId: 'b' });
  const spot = game.aimed('b');
  game.teams({ a: 0, b: 1, c: 1 });
  game.heal('a', 60);
  // Sem regeneração: a vida continua abaixo do dano até o pouso.
  for (const peer of game.peers) player(peer, 'a').healthRegenTimer = 60;
  game.under(spot, ['c', 'a'], 'b');
  assert.equal(game.health('c'), 100);
  const [death] = sentOf(game.host, MSG.DEATH).filter((msg) => msg.victimId === 'a');
  assert.equal(death?.attackerId, 'b');
});

test('T-66 comp. 2: com teto, a vaca pousa em cima dele e não fere quem está embaixo', async (t) => {
  const game = await herd(t);
  const flat = game.aimed();
  // A laje do estande fica em x -19..-11, z -4..4, com o topo em 3,4.
  const from = [-15, -flat.z];
  let done = false;
  const { cow } = game.drop({ from, during: () => { done ||= game.solid(); if (!done) game.stand('c', -15, 0); } });
  assert.ok(Math.abs(cow.min.y - 3.4) < 0.2, `base em ${cow.min.y}`);
  assert.equal(game.health('c'), 100);
});

test('T-66 comp. 4: a vaca para o tiro e o corpo, dá para subir e muge quando leva tiro', async (t) => {
  const game = await herd(t);
  game.infinite();
  const { cow, x, z } = game.drop();
  game.stand('c', x, cow.min.z - 1);
  game.stand('a', x, cow.max.z + 2);
  const moos = game.moos();
  game.trigger({ x, y: (cow.min.y + cow.max.y) / 2, z: cow.min.z - 1 });
  game.wait(0.3);
  assert.equal(game.health('c'), 100, 'a bala atravessou');
  assert.ok(game.moos() > moos, 'não mugiu');
  for (const peer of game.peers) {
    assert.ok(peer.game.world.getGroundBelow({ x, y: cow.max.y + 1, z }).y > cow.max.y - 0.1, `${peer.id}: sem topo`);
  }
});

test('T-66 comp. 4: a vaca fica 20 s e some nas duas telas', async (t) => {
  const game = await herd(t);
  game.drop();
  game.wait(19);
  assert.ok(game.solid(game.host) && game.solid(game.guest), 'sumiu cedo');
  game.wait(1.5);
  assert.ok(!game.solid(game.host) && !game.solid(game.guest), 'ficou');
});

test('T-66 comp. 4: a vaca tem 250 de vida: aguenta 7 tiros de AK-47 e cai no 8º', async (t) => {
  const game = await herd(t);
  game.infinite();
  const spot = game.drop();
  for (let i = 0; i < 7; i++) game.shot(spot);
  assert.ok(game.solid(), 'caiu com 238 de dano');
  game.shot(spot);
  assert.ok(!game.solid(game.host) && !game.solid(game.guest), 'não caiu com 272 de dano');
});

test('T-66 comp. 4: a vaca nova tira a antiga da mesma pessoa', async (t) => {
  const game = await herd(t);
  game.drop();
  game.host.game._chaosEffects = { infiniteAmmo: true };
  game.wait(2);
  game.stand('a', 0, 0);
  game.toss('cow_drop', { from: [10, 0] });
  assert.ok(game.until(() => game.box().min.x > 5, 8) !== null, 'a antiga ficou ou a nova não veio');
});

for (const [name, at] of [['encostada', 0.6], ['em cima', 0]]) {
  test(`T-66 comp. 5: a granada ${name} fere a vaca até ela sair`, async (t) => {
    const game = await herd(t);
    const { cow, x } = game.drop();
    for (let i = 0; i < 9 && game.solid(); i++) game.frag({ x, y: 0.6, z: cow.max.z + at });
    assert.ok(!game.solid(), 'não levou dano de explosão');
  });
}

test('T-66 comp. 5: o Raio do Caos fere a vaca até ela sair', async (t) => {
  const game = await herd(t);
  game.infinite();
  game.equip('primary', 'chaos_laser');
  const spot = game.drop();
  // 250 de vida e 8 por disparo: 32 disparos, antes de a vaca acabar sozinha aos 20 s.
  const start = game.host.game._gameTimeMs;
  for (let i = 0; i < 40 && game.solid(); i++) game.shot(spot, 0.25);
  assert.ok(!game.solid(), 'o Raio não derrubou a vaca');
  assert.ok(game.host.game._gameTimeMs - start < 15_000, 'a vaca saiu pelo tempo');
});

test('T-66 comp. 5: o Aspirador e a Bolha não movem a vaca', async (t) => {
  const game = await herd(t);
  game.equip('primary', 'vacuum_gun');
  const spot = game.drop();
  game.shot(spot, 1);
  game.put('bubble', { from: [spot.x, spot.z + 6] });
  game.wait(1);
  assert.deepEqual(game.box().min, spot.cow.min);
});

test('T-66 Nunca: sobre um buraco, a vaca não cai no vazio', async (t) => {
  const game = await herd(t);
  const { x, z } = game.aimed();
  for (const peer of game.peers) peer.game.mapData.groundHoles = [{ minX: x - 3, maxX: x + 3, minZ: z - 3, maxZ: z + 3 }];
  game.toss('cow_drop');
  for (let i = 0; i < Math.round(8 / DT); i++) {
    game.step();
    for (const item of game.colliders()) assert.ok(item.minY > -0.5, `vaca no vazio: ${item.minY}`);
  }
  for (const peer of game.peers) {
    if (game.solid(peer)) assert.ok(!inside(game.box(peer), x, z), `${peer.id}: sobre o buraco`);
  }
});

for (const [name, protect] of Object.entries(PROTECTED)) {
  test(`T-66 Nunca: a vaca que cai em cima de ${name} pousa ao lado`, async (t) => {
    const game = await herd(t);
    const { x, z } = game.aimed();
    protect(game, { x, y: 0, z });
    game.drop();
    for (const peer of game.peers) {
      const cow = game.box(peer);
      assert.ok(!inside(cow, x, z), `${peer.id}: ${name} coberto`);
      assert.ok(Math.hypot(cow.min.x - x, cow.min.z - z) < 8, `${peer.id}: longe demais`);
    }
  });
}

for (const [name, seconds] of [['durante o aviso', 1], ['com a vaca no chão', 6]]) {
  test(`T-66 Nunca: a troca de mapa ${name} não deixa vaca, paraquedas nem círculo`, async (t) =>
    (await herd(t)).changeMap('cow_drop', seconds));
}
