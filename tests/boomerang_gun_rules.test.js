// Task 68: ficha da arma, objetos colocados e Bolha, e o tiro forjado do convidado.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS, WEAPON_CATEGORIES, WEAPON_LIST } from '../src/config.js';
import { MSG } from '../src/network/protocol.js';
import { RuleVoteRound } from '../src/rule_vote.js';
import { groupOf } from '../src/weapon_groups.js';
import { ID, meshes, ready, seconds } from './boomerang_gun_range.js';
import { mountMenu } from './fake_menu_dom.js';
import { yard } from './placed_items_range.js';

test('T-68 comp. 1 e Nunca: a ficha, o slot 78, Malucas, e o Raio do Caos continua o último', () => {
  const expected = { name: 'Lança-Bumerangues', slot: 78, magSize: 6, rpm: 480, automatic: true,
    category: 'primary' };
  assert.deepEqual(Object.fromEntries(Object.keys(expected).map((key) => [key, WEAPONS[ID]?.[key]])), expected);
  assert.equal(WEAPON_LIST.filter((weapon) => weapon.slot === 78).length, 1);
  assert.equal(groupOf(ID), 'weird');
  assert.equal(WEAPON_CATEGORIES.primary.at(-1), 'chaos_laser');
  assert.ok(new RuleVoteRound().banCandidates().includes(ID));
});

test('T-68 comp. 10: o menu mostra a arma com ícone e deixa escolher', (t) => {
  const menu = mountMenu(t);
  menu.$('#btn-open-weapon-select').click();
  menu.$('[data-start-cat="primary"]').click();
  menu.$(`[data-start-weapon="${ID}"]`).click();
  menu.$('#btn-create').click();
  assert.equal(menu.ui.selectedLoadout.primary, ID);
});

async function yarded(t) {
  const game = await yard(t);
  game.equip('primary', ID);
  assert.equal(game.host.game.weapon.config.id, ID);
  return game;
}

test('T-68 comp. 6: o bumerangue fere o Muro colocado, com pouco dano', async (t) => {
  const game = await yarded(t);
  const wall = game.put('instant_wall');
  const health = () => game.host.game.placed.items.get(wall.id).health;
  game.shoot(wall);
  game.wait(2);
  // Um ou dois acertos fracos; os objetos não usam a escala de dano em pessoas.
  assert.ok(health() < 300 && health() >= 260, `vida ${health()}`);
});

for (const [name, bubble, damage] of [['sem Bolha', false, 24], ['com Bolha', true, 0]]) {
  test(`T-68 comp. 5: ${name}, o alvo leva ${damage}`, async (t) => {
    const game = await yarded(t);
    const spot = bubble ? game.put('bubble', { from: [0, -10] }).point : { x: 0, z: -14 };
    game.stand('c', spot.x, spot.z);
    game.stand('a', spot.x, spot.z + 19.5);
    game.trigger({ x: spot.x, y: 1.1, z: spot.z });
    game.wait(2.5);
    assert.equal(100 - game.health('c'), damage);
  });
}

// O tiro de verdade do convidado, guardado para ser repetido e alterado.
async function captured(t) {
  const game = await ready(t, 'b');
  const receive = game.host.game._onEventMessage.bind(game.host.game);
  let shot = null;
  game.host.game._onEventMessage = (peerId, msg) => {
    if (msg.type === MSG.SHOT && msg.weaponId === ID) shot ??= structuredClone(msg);
    return receive(peerId, msg);
  };
  game.trigger();
  game.wait(3);
  assert.ok(shot, 'o convidado não mandou o tiro');
  assert.equal(game.taken(), 24);
  game.heal(500);
  const send = (msg = shot) => receive('b', structuredClone(msg));
  return { ...game, shot, send };
}

test('T-68 comp. 8: o host refaz o voo do tiro que o convidado manda', async (t) => {
  const game = await captured(t);
  game.send();
  game.wait(2.5);
  assert.equal(game.taken(), 24);
});

test('T-68 forjado: tiros em todo quadro não passam do pente e do ritmo', async (t) => {
  const game = await captured(t);
  for (let i = 0; i < seconds(2); i++) {
    game.send();
    game.frames(1);
  }
  game.wait(2.5);
  // Sobram 5 no pente; os que voltam (task 73) pagam no máximo mais duas levas de 6 nesses 2 s.
  assert.ok(game.taken() <= 17 * 24, `${game.taken()} de dano`);
});

test('T-68 forjado: direção NaN não fere, não quebra o host e não cria malha perdida', async (t) => {
  const game = await captured(t);
  // Todo número do tiro, menos a origem, vira NaN: a direção vai junto, com o nome que o código der.
  const spoil = (value) => {
    if (typeof value === 'number') return NaN;
    if (Array.isArray(value)) return value.map(spoil);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, spoil(item)]));
  };
  const forged = { ...game.shot, pellets: spoil(game.shot.pellets) };
  assert.doesNotThrow(() => { game.send(forged); game.frames(seconds(2)); });
  assert.equal(game.taken(), 0);
  for (const mesh of meshes(game.host)) assert.ok(mesh.position.toArray().every(Number.isFinite), 'malha em NaN');
});

for (const [name, spoil] of [
  ['com outra arma na mão', (game) => {
    game.equip('secondary', 'pistol9mm');
    assert.equal(game.host.game.players.get('b').weaponId, 'pistol9mm');
  }],
  ['morto', (game) => game.kill('b')],
  ['com a arma banida', (game) => { game.host.game._bannedWeapons = new Set([ID]); }],
]) {
  test(`T-68 forjado: o tiro do convidado ${name} não fere`, async (t) => {
    const game = await captured(t);
    spoil(game);
    game.frames(20);
    game.send();
    game.wait(2.5);
    assert.equal(game.taken(), 0);
  });
}
