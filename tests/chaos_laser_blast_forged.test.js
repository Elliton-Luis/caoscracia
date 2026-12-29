// Task 63, comportamento 12: a mensagem de rajada do convidado, repetida ou estragada.
import assert from 'node:assert/strict';
import test from 'node:test';
import { recording } from './chaos_laser_blast_range.js';

// Comp. 12: o que o convidado manda ao host.
const VALUES = [NaN, Infinity, -Infinity, '1', null, {}];

test('T-63 comp. 12: o host segura o convidado que repete a rajada sem esperar', async (t) => {
  const { game, replay, message } = await recording(t);
  assert.ok(replay(message) > 40, 'controle: a mensagem repetida depois da espera não vale');
  game.put('a', 0, -6);
  game.frames(2);
  let fastest = 0;
  for (let i = 0; i < 5; i++) fastest = Math.max(fastest, replay(message, 0));
  assert.ok(fastest < 0.01, `saiu sem espera: ${fastest}`);
});

test('T-63 comp. 12: alvos e posições dentro da mensagem não valem', async (t) => {
  const { game, replay, message } = await recording(t);
  game.put('c', 20, -20);
  const spoof = { x: 20, y: 1.6, z: -17 };
  const h = replay({ ...message, targets: ['c'], targetId: 'c', origin: spoof, position: spoof });
  assert.ok(h > 40, 'controle: o rival na frente não foi empurrado');
  assert.ok(Math.hypot(game.body('c').vx, game.body('c').vz) < 0.01, 'o host obedeceu ao alvo do convidado');
});

test('T-63 Nunca: rajada com direção inválida não empurra nem derruba o host', async (t) => {
  const { replay, message } = await recording(t);
  const keys = Object.keys(message).filter((key) => !['type', 'weaponId', 'playerId', 'attackerId', 'shooterId'].includes(key)
    && ['number', 'object'].includes(typeof message[key]));
  assert.ok(keys.length > 0, `sem direção na mensagem: ${JSON.stringify(message)}`);
  const spoil = (old, value) => {
    if (Array.isArray(old)) return old.map(() => value);
    if (old && typeof old === 'object') return Object.fromEntries(Object.keys(old).map((key) => [key, value]));
    return value;
  };
  for (const value of VALUES) {
    const bad = { ...message };
    for (const key of keys) bad[key] = spoil(message[key], value);
    assert.equal(replay(bad) < 0.01, true, `empurrou com ${String(value)}: ${JSON.stringify(bad)}`);
  }
  for (const value of ['x', null, [], undefined]) {
    const bad = { ...message };
    for (const key of keys) bad[key] = value;
    assert.equal(replay(bad) < 0.01, true, `empurrou com o campo ${String(value)}`);
  }
  assert.ok(replay(message) > 40, 'controle: o host parou de atender');
});
