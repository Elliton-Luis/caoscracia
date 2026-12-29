// Task 51, comportamento 12: imunidade de 2 s e o host recusa quem está atordoado.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { inject, shotMessage } from './pack_weapons_1_range.js';
import { connect, deliver, match, place, player, rules, sentOf } from './fake_party_game.js';

// "a" e "c" têm Taser; "b" é o alvo e sobrevive pela Segunda Chance (task 69). probe() diz se o host aceita um tiro de "b".
async function room(t) {
  const host = await match(t, { ids: ['a', 'c', 'd'] });
  const guest = await connect(t, host, 'b');
  // Desde a task 69 o host confere o alcance do Taser: os atiradores ficam a 3 m do alvo.
  place(host, 'b', 0, -3);
  place(host, 'a', 0, 0);
  place(host, 'c', 0, 0);
  place(host, 'd', 27, 27);
  for (const peer of [host, guest]) rules(peer, 'second_chance');
  const advance = (ms) => { host.game._gameTimeMs += ms; guest.game._gameTimeMs += ms; };
  const shock = (shooterId) => {
    player(host, 'b').health = 100;
    delete player(host, 'b').oddStatus.secondChanceUsed;
    assert.equal(inject(host, shotMessage('taser', 'b'), 0, shooterId), true, `${shooterId} recusado`);
    deliver(host, guest);
    assert.equal(player(host, 'b').health, 1, 'o dano não contou');
  };
  const probe = () => {
    player(host, 'd').health = 100;
    host.game._hostLastShotTime.delete('b');
    return inject(host, shotMessage('pistol9mm', 'd'), 0);
  };
  return { host, guest, advance, shock, probe };
}

test('T-51 comp. 12 e Nunca: o host recusa o tiro do atordoado por 1 s, mesmo que ele limpe o próprio choque', async (t) => {
  const { host, guest, advance, shock, probe } = await room(t);
  shock('a');
  player(guest, 'b').oddStatus = {};
  advance(950);
  assert.equal(probe(), false);
  assert.equal(player(host, 'd').health, 100);
  advance(100);
  assert.equal(probe(), true);
});

// [tipo, arma, corpo da mensagem].
const ACTIONS = [
  ['o golpe', MSG.MELEE_ATTACK, 'knife', { isSkill: false, origin: { x: 0, y: 1, z: 0 }, dir: { x: 0, y: 0, z: -1 }, hits: [] }],
  ['o arremesso', MSG.GRENADE_THROW, 'pistol9mm', { id: 'g1', grenadeType: 'frag', origin: { x: 0, y: 2, z: 0 },
    velocity: { x: 0, y: 1, z: -1 } }],
  ['o foguete', MSG.ROCKET_SPAWN, 'bazooka', { id: 'r1', origin: { x: 0, y: 2, z: 0 }, direction: { x: 0, y: 0, z: -1 } }],
];

for (const [label, type, weaponId, body] of ACTIONS) {
  test(`T-51 comp. 12 e Nunca: o host recusa ${label} do convidado atordoado e aceita depois`, async (t) => {
    const { host, advance, shock } = await room(t);
    const send = () => {
      player(host, 'b').setWeaponModel(weaponId);
      const before = sentOf(host, type).length;
      host.game._onEventMessage('b', structuredClone({ type, weaponId, shooterId: 'b', attackerId: 'b', ...body }));
      return sentOf(host, type).length > before;
    };
    shock('a');
    advance(500);
    assert.equal(send(), false);
    advance(1000);
    assert.equal(send(), true);
  });
}

// O 1º choque é em t=0: preso até 1 s, imune até 3 s.
for (const [second, stunned] of [[1500, false], [2900, false], [3100, true]]) {
  test(`T-51 comp. 12 e Nunca sem intervalo: o 2º Taser aos ${second} ms ${stunned ? 'prende' : 'só fere'}`, async (t) => {
    const { advance, shock, probe } = await room(t);
    shock('a');
    advance(second);
    shock('c');
    advance(100);
    assert.equal(probe(), !stunned);
  });
}

test('T-51 Nunca: o choque recusado na imunidade não empurra o fim da imunidade', async (t) => {
  const { advance, shock, probe } = await room(t);
  shock('a');
  advance(2500);
  shock('c');
  advance(700);
  shock('a');
  advance(100);
  assert.equal(probe(), false);
});
