// Task 51, comportamentos 7 a 9 e a ordem secreta do tambor. O host sorteia; o teste só observa vida e mensagens.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../src/seeded_random.js';
import { inject, shotMessage } from './pack_weapons_1_range.js';
import { connect, match, player, rules, sentOf } from './fake_party_game.js';
import { MSG } from '../src/network/protocol.js';

async function table(t, { seed = 7, ...options } = {}) {
  // A sala nasce sempre igual; a semente vale só depois, para o sorteio do tambor.
  const random = Math.random.mock ? Math.random : t.mock.method(Math, 'random', () => 0);
  random.mock.mockImplementation(() => 0);
  const host = await match(t, options);
  random.mock.mockImplementation(mulberry32(seed));
  const body = (id) => player(host, id);
  // "b" atira em "c"; devolve o tipo da bala pelo efeito nas vidas.
  const fire = (afterMs = 800, { target = 100, self = 100, extra = {} } = {}) => {
    for (const [id, health] of [['b', self], ['c', target]]) {
      if (!body(id).alive) body(id).setAlive(true);
      body(id).health = health;
    }
    assert.equal(inject(host, shotMessage('russian_roulette', 'c', extra), afterMs), true, 'recusado');
    if (!body('c').alive) return 'deadly';
    if (body('b').health === self - 50 && body('c').health === target) return 'treacherous';
    assert.deepEqual([body('b').health, body('c').health], [self, target - 30]);
    return 'normal';
  };
  return { host, fire, body };
}

const count = (drum) => ['deadly', 'treacherous', 'normal'].map((kind) => drum.filter((k) => k === kind).length);

test('T-51 comp. 7 e Nunca o convidado escolhe a bala: cada tambor tem 1 mortal, 1 traiçoeira e 4 normais', async (t) => {
  const { fire } = await table(t);
  const positions = new Set();
  for (let i = 0; i < 30; i++) {
    // 2,4 s entre tambores: a recarga. O convidado pede a bala mortal e o host ignora.
    const drum = Array.from({ length: 6 }, (_, shot) => fire(shot ? 800 : 2500,
      { extra: { bullet: 'deadly', roulette: 'deadly', chamber: 0, damage: 999 } }));
    assert.deepEqual(count(drum), [1, 1, 4], `tambor ${i}: ${drum}`);
    positions.add(drum.indexOf('deadly'));
  }
  assert.ok(positions.size >= 3, 'a bala mortal não muda de lugar');
});

test('T-51 comp. 7: recarregar no meio começa um tambor novo', async (t) => {
  const { fire } = await table(t);
  for (let i = 0; i < 10; i++) {
    for (let shot = 0; shot < 3; shot++) fire(shot ? 800 : 3000);
    const drum = Array.from({ length: 6 }, (_, shot) => fire(shot ? 800 : 3000));
    assert.deepEqual(count(drum), [1, 1, 4], `rodada ${i}: ${drum}`);
  }
});

// Repete tambores até sair a bala pedida, com as vidas dadas.
function until(fire, wanted, options) {
  for (let i = 0; i < 6; i++) if (fire(800, options) === wanted) return;
  assert.fail(`a bala ${wanted} não saiu em 6 tiros`);
}

// Antes da bala procurada as vidas voltam a cada tiro, por isso a normal não mata o alvo de 500.
test('T-51 comp. 8: a mortal elimina quem tem 500 de vida e dá o ponto', async (t) => {
  const { fire, body } = await table(t);
  until(fire, 'deadly', { target: 500 });
  assert.equal(body('b').kills, 1);
});

test('T-51 comp. 8: o dano da mortal no evento é no máximo a vida que o alvo tinha', async (t) => {
  const { host, fire } = await table(t);
  until(fire, 'deadly', { target: 37 });
  const event = sentOf(host, MSG.DAMAGE).filter((msg) => msg.victimId === 'c').at(-1);
  assert.equal(event.damage, 37);
});

test('T-51 Nunca: a lista piercedPlayers forjada numa Roleta não fere quem está nela', async (t) => {
  const { host, body } = await table(t);
  const forged = shotMessage('russian_roulette', 'c');
  forged.pellets[0].piercedPlayers = ['c', 'd', 'a'].map((playerId) => ({ playerId, isHead: false, distance: 3 }));
  for (let shot = 0; shot < 6; shot++) {
    for (const id of ['b', 'c']) {
      body(id).setAlive(true);
      body(id).health = 100;
    }
    assert.equal(inject(host, forged, 800), true);
    for (const id of ['d', 'a']) assert.deepEqual([body(id).alive, body(id).health], [true, 100], id);
  }
});

test('T-51 comp. 8: com Não Era Minha Hora a mortal deixa o alvo com 1 de vida', async (t) => {
  const { host, body } = await table(t);
  rules(host, 'second_chance');
  const results = Array.from({ length: 6 }, () => {
    Object.assign(body('c'), { health: 100 });
    body('c').oddStatus.secondChanceUsed = false;
    body('b').health = 100;
    inject(host, shotMessage('russian_roulette', 'c'), 800);
    return body('c').health;
  });
  assert.equal(results.filter((health) => health === 1).length, 1, `${results}`);
  assert.equal(body('c').alive, true);
});

for (const [label, prepare] of [['proteção de respawn', ({ body }) => { body('c').spawnProtectionTimer = 10; }],
  ['aliado', ({ body }) => { body('b').teamId = 'red'; body('c').teamId = 'red'; }]]) {
  test(`T-51 comp. 8: a mortal respeita ${label}`, async (t) => {
    const game = await table(t);
    for (let i = 0; i < 6; i++) {
      prepare(game);
      Object.assign(game.body('b'), { health: 100 });
      inject(game.host, shotMessage('russian_roulette', 'c'), 800);
      assert.deepEqual([game.body('c').alive, game.body('c').health], [true, 100]);
    }
  });
}

// Se o erro não gastasse a mortal, ela ficaria guardada e sairia nos 3 acertos de todo tambor.
test('T-51 comp. 8: errar gasta a bala mortal', async (t) => {
  const { host, fire, body } = await table(t);
  const miss = { ...shotMessage('russian_roulette', 'c'), pellets: [{ hitPoint: { x: 0, y: 30, z: -30 } }] };
  const mortals = Array.from({ length: 20 }, () => {
    for (let shot = 0; shot < 3; shot++) {
      body('b').health = 100;
      assert.equal(inject(host, miss, shot ? 800 : 2500), true);
    }
    return Array.from({ length: 3 }, () => fire()).filter((kind) => kind === 'deadly').length;
  });
  assert.ok(mortals.every((found) => found <= 1), `${mortals}`);
  assert.ok(mortals.includes(0), 'a mortal sempre sobra para um acerto');
});

test('T-51 comp. 9: a traiçoeira elimina o atirador com 50 de vida e ninguém ganha ponto', async (t) => {
  const { host, fire, body } = await table(t);
  for (let i = 0; i < 6 && body('b').deaths === 0; i++) {
    const kind = fire(800, { self: 50 });
    if (kind !== 'deadly') continue;
    body('b').kills = 0;
  }
  assert.equal(body('b').deaths, 1);
  assert.equal(body('b').alive, false);
  for (const id of ['a', 'c', 'd']) assert.equal(body(id).kills, 0, id);
  assert.ok(body('b').kills <= 0, `${body('b').kills}`);
  assert.equal(sentOf(host, MSG.DEATH).filter((msg) => msg.victimId === 'b').length, 1);
});

// Sementes diferentes dão ordens diferentes: se as mensagens do 1º tiro normal forem iguais, a ordem não sai.
test('T-51 Nunca a ordem do tambor sai do host: mensagens e entrada na sala não mudam com o sorteio', async (t) => {
  const seen = new Set();
  let compared = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { host, fire } = await table(t, { seed, ids: ['a', 'b', 'c'] });
    if (fire() !== 'normal') continue;
    const guest = await connect(t, host, 'e');
    assert.ok(guest.game.inMatch);
    seen.add(JSON.stringify(host.outbox));
    compared += 1;
  }
  assert.ok(compared >= 2, `${compared} sementes comparadas`);
  assert.equal(seen.size, 1, 'a mensagem muda com a ordem do tambor');
});
