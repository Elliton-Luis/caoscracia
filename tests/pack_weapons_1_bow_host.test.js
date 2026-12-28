// Task 51, comportamento 6: o host decide o dano do Arco, mesmo com convidado que mente a carga.
import assert from 'node:assert/strict';
import test from 'node:test';
import { inject, shotMessage } from './pack_weapons_1_range.js';
import { match, place, player } from './fake_party_game.js';

async function archer(t) {
  const host = await match(t);
  // Devolve o dano que o host aplicou em "c".
  return (charge, afterMs = 0, extra = {}) => {
    player(host, 'c').health = 100;
    assert.equal(inject(host, shotMessage('compound_bow', 'c', { charge, ...extra }), afterMs), true, 'recusado');
    return 100 - player(host, 'c').health;
  };
}

for (const [charge, damage] of [[0, 17], [0.5, 41], [1, 66], [5, 66], [-1, 17], [NaN, 17], [Infinity, 17],
  ['1', 17], [null, 17], [undefined, 17]]) {
  test(`T-51 comp. 6: o 1º tiro com charge ${String(charge)} dá ${damage} de dano`, async (t) => {
    const fire = await archer(t);
    assert.equal(fire(charge), damage);
  });
}

// [carga, alcance]: o ponto do acerto fica exatamente no fim do alcance.
for (const [charge, range] of [[0, 30], [0.5, 75], [1, 120]]) {
  test(`T-51 comp. 4: o acerto com carga ${charge} no limite de ${range} m vale`, async (t) => {
    const host = await match(t);
    place(host, 'b', 0, 0);
    place(host, 'c', 0, -range);
    const pellets = [{ hitPoint: { x: 0, y: 1.6, z: -range }, hitPlayerId: 'c', isHead: false, hitZone: 'body', distance: range }];
    assert.equal(inject(host, shotMessage('compound_bow', 'c', { charge, pellets })), true);
    assert.ok(player(host, 'c').health < 100, 'o host descartou o acerto');
  });
}

test('T-51 Nunca o convidado escolhe o dano: campos extras na mensagem não mudam o dano', async (t) => {
  const fire = await archer(t);
  assert.equal(fire(0, 0, { damage: 999 }), 17);
});

test('T-51 comp. 6 e Nunca carga falsa: 600 ms depois do tiro a carga cheia não é aceita', async (t) => {
  const fire = await archer(t);
  fire(1);
  // 600 ms com 25% de folga não chegam a 0,9 s de carga.
  const damage = fire(1, 600);
  assert.ok(damage < 66 && damage <= 61, `${damage}`);
});

test('T-51 comp. 6: com 1,5 s desde o último tiro o host aceita a carga cheia', async (t) => {
  const fire = await archer(t);
  fire(1);
  assert.equal(fire(1, 1500), 66);
});
