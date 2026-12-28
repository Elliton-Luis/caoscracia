// Task 52, os acertos dos três tiros diretos que o convidado manda em `shots`.
import assert from 'node:assert/strict';
import test from 'node:test';
import { forced, lottery, relay, TARGET } from './lottery_gun_range.js';
import { player } from './fake_party_game.js';

// [efeito, campo de shots, vida que o host fica depois do tiro em 500].
const DIRECT = [['bala', 'bullet', 474], ['sniper', 'sniper_shot', 469], ['chumbo', 'buckshot', 344]];

test('T-52 Nunca: bala, sniper e chumbo de um convidado acertam e ferem o host', async (t) => {
  const { values } = await forced(t);
  const game = await lottery(t);
  const { host, guest } = game;
  game.stand('c', 20, -20);
  game.stand('a', 0, -3);
  assert.equal(player(host, 'a').getHitMeshes().length, 0, 'o jogador local do host não tem malha');
  assert.ok(player(guest, 'a').getHitMeshes().length > 0, 'o convidado vê a malha do host');
  for (const [effect, , health] of DIRECT) {
    game.wait(2.5);
    game.health(500, 'a');
    game.roll(values[effect]);
    game.click(TARGET);
    relay(host, guest);
    assert.equal(player(host, 'a').health, health, effect);
  }
});

const hit = { hitPoint: { x: 0, y: 1, z: -3 }, hitPlayerId: 'c', isHead: false, hitZone: 'body', distance: 3 };

test('T-52 Nunca: shots ausente ou malformado não fere nem quebra o host', async (t) => {
  const game = await forced(t);
  const forged = [undefined, null, 'x', 7, [], {}, { bullet: null, sniper_shot: 'x', buckshot: {} },
    { bullet: 5, sniper_shot: true, buckshot: 'abc' }, { bullet: [], sniper_shot: [], buckshot: [] },
    { bullet: [null], sniper_shot: [null], buckshot: [null, 7] }, { bullet: [{}], sniper_shot: [{}], buckshot: [{}] }];
  for (const shots of forged) {
    for (const [effect] of DIRECT) {
      const result = game.inject({ ...game.msg, shots }, game.values[effect]);
      assert.ok(['confete', 'recusado'].includes(result), `${effect} com ${JSON.stringify(shots)}: ${result}`);
    }
  }
});

test('T-52 Nunca: bagos demais em shots não passam do limite da arma', async (t) => {
  const game = await forced(t);
  const many = Array(50).fill(hit);
  const shots = { bullet: many, sniper_shot: many, buckshot: many };
  for (const [effect] of DIRECT) assert.equal(game.inject({ ...game.msg, shots }, game.values[effect]), effect);
});

test('T-52 Nunca: piercedPlayers na bala e no chumbo, que não varam, não fere ninguém', async (t) => {
  const game = await forced(t);
  const pierced = [{ ...hit, hitPlayerId: null,
    piercedPlayers: [{ playerId: 'c', isHead: true, hitZone: 'head', distance: 3 }] }];
  const shots = { bullet: pierced, sniper_shot: [], buckshot: pierced };
  for (const effect of ['bala', 'chumbo']) {
    assert.equal(game.inject({ ...game.msg, shots }, game.values[effect]), 'confete', effect);
  }
});

test('T-52 Nunca: acertos mandados só nos efeitos que não saíram não valem', async (t) => {
  const game = await forced(t);
  for (const [effect, field] of DIRECT) {
    const shots = { bullet: [hit], sniper_shot: [hit], buckshot: [hit], [field]: [] };
    assert.equal(game.inject({ ...game.msg, shots }, game.values[effect]), 'confete', effect);
  }
});
