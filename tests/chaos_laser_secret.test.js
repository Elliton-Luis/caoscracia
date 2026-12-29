// Task 58, comportamentos 1 a 3 e a tabela: código secreto, segredo no menu e sorteios.
// Os testes "sem o código" vêm antes dos que liberam a arma no mesmo processo.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CHAOS_RULES, RuleVoteRound } from '../src/rule_vote.js';
import { WEAPONS, WEAPON_LIST } from '../src/config.js';
import { GUN_GAME_WEAPONS } from '../src/gun_game.js';
import { createStorage, mountMenu } from './fake_menu_dom.js';
import { rules } from './fake_party_game.js';
import { ID, laser, player, typeCode } from './chaos_laser_range.js';

const NAME = 'Raio do Caos';
const NOTICE = 'Arma secreta liberada: Raio do Caos';

const pageText = (menu) => menu.document.querySelectorAll('*').map((e) => e.textContent).join('\n');

function menuCards(menu) {
  menu.$('#btn-open-weapon-select').click();
  menu.$('[data-start-cat="primary"]').click();
  return menu.document.querySelectorAll('[data-start-weapon]');
}

function arsenalCards(menu) {
  menu.ui._hubCategory = 'primary';
  menu.ui.renderHubWeapons();
  return menu.document.querySelectorAll('[data-hub-weapon]');
}

const idsOf = (cards, attribute) => cards.map((card) => card.getAttribute(attribute));

test('T-58 comp. 2: sem o código a arma não está no menu, no arsenal, nos banimentos nem em texto', (t) => {
  const menu = mountMenu(t);
  const start = idsOf(menuCards(menu), 'data-start-weapon');
  const hub = idsOf(arsenalCards(menu), 'data-hub-weapon');
  assert.ok(start.includes('ak47') && hub.includes('ak47'), 'controle: as grades não foram montadas');
  assert.equal(start.includes(ID), false);
  assert.equal(hub.includes(ID), false);
  assert.equal(new RuleVoteRound().banCandidates().includes(ID), false);
  assert.equal(pageText(menu).includes(NAME), false);
});

for (const text of ['LASERCAO', 'LASERCAOSX', 'LASER CAOS', 'K7PM4']) {
  test(`T-58 comp. 1: "${text}" segue como código de sala e não libera a arma`, (t) => {
    const menu = typeCode(t, text);
    assert.equal(menu.calls.join.length, 1);
    assert.equal(pageText(menu).includes(NOTICE), false);
    assert.equal(idsOf(menuCards(menu), 'data-start-weapon').includes(ID), false);
  });
}

for (const text of ['LASERCAOS', 'lasercaos', '  LaserCaos  ']) {
  test(`T-58 comp. 1: "${text}" libera a arma sem entrar em sala`, (t) => {
    const menu = typeCode(t, text);
    assert.equal(menu.calls.join.length, 0);
    assert.equal(menu.$('#room-code-input').value, '');
    assert.ok(pageText(menu).includes(NOTICE), 'sem o aviso');
    assert.equal(idsOf(menuCards(menu), 'data-start-weapon').at(-1), ID);
  });
}

test('T-58 comp. 1: a tecla Enter também libera', (t) => {
  const menu = mountMenu(t);
  menu.$('#room-code-input').value = 'LASERCAOS';
  menu.$('#room-code-input').dispatch('keydown', { key: 'Enter' });
  assert.equal(menu.calls.join.length, 0);
  assert.equal(idsOf(menuCards(menu), 'data-start-weapon').at(-1), ID);
});

test('T-58 comp. 1: a liberação fica no perfil salvo e vale depois de recarregar', (t) => {
  const storage = createStorage();
  typeCode(t, 'LASERCAOS', { storage });
  const reloaded = mountMenu(t, { storage });
  assert.equal(idsOf(menuCards(reloaded), 'data-start-weapon').at(-1), ID);
  reloaded.$(`[data-start-weapon="${ID}"]`).click();
  reloaded.$('#btn-create').click();
  assert.equal(reloaded.ui.selectedLoadout.primary, ID);
  const again = mountMenu(t, { storage });
  assert.equal(again.ui.selectedLoadout.primary, ID);
  // Controle: outro perfil, sem o código, continua sem a arma.
  assert.equal(idsOf(menuCards(mountMenu(t)), 'data-start-weapon').includes(ID), false);
});

test('T-58 comp. 2: com o código ela é a última das principais, no arsenal também, com marca de secreta', (t) => {
  const menu = typeCode(t, 'LASERCAOS');
  assert.equal(idsOf(arsenalCards(menu), 'data-hub-weapon').at(-1), ID);
  const cards = menuCards(menu);
  const classesOf = (card) => [card, ...card.querySelectorAll('*')].flatMap((e) => String(e.className).split(/\s+/));
  const common = new Set(cards.slice(0, -1).flatMap(classesOf));
  const own = classesOf(cards.at(-1)).filter((name) => name && !common.has(name));
  assert.ok(own.length > 0 || /secret/i.test(cards.at(-1).textContent), 'sem marca visual de secreta');
});

test('T-58 tabela: os dados da arma', () => {
  const expected = { id: ID, name: NAME, slot: 73, damage: 8, rpm: 600, maxRange: 250, moveSpeedMult: 0.9 };
  assert.deepEqual(Object.fromEntries(Object.keys(expected).map((key) => [key, WEAPONS[ID]?.[key]])), expected);
  assert.equal(WEAPON_LIST.filter((w) => w.slot === 73).length, 1);
});

test('T-63 comp. 14: o resumo diz que empurra, quica, desvia e solta rajada no botão direito, e cabe no cartão', () => {
  const summary = String(WEAPONS[ID]?.summary);
  for (const word of [/empurr/i, /quic|ricoche/i, /desvi/i, /rajada/i, /direito/i]) assert.match(summary, word);
  assert.doesNotMatch(summary, /\b39\b/);
  const longest = Math.max(...WEAPON_LIST.filter((w) => w.id !== ID).map((w) => String(w.summary ?? '').length));
  assert.ok(summary.length <= longest, `${summary.length} letras (a maior das outras tem ${longest})`);
});

test('T-58 comp. 3: Gun Game e regras de arma forçada não usam a arma', () => {
  assert.ok(WEAPONS[ID], `a arma ${ID} não existe`);
  assert.equal(GUN_GAME_WEAPONS.includes(ID), false);
  assert.equal(Object.values(CHAOS_RULES).some((rule) => rule.effects?.forcedWeapon === ID), false);
});

test('T-58 comp. 3: a troca aleatória ao eliminar nunca entrega a arma', async (t) => {
  const game = await laser(t, 'a');
  const [host] = game.peers;
  const rule = Object.keys(CHAOS_RULES).find((id) => CHAOS_RULES[id].effects?.randomWeaponOnKill);
  rules(host, rule);
  const drawn = new Set();
  // Percorre o sorteio inteiro, do primeiro ao último da lista.
  const steps = WEAPON_LIST.length * 2;
  for (let i = 0; i < steps; i++) {
    host.game._switchLocalWeapon('ak47');
    game.frames(1);
    game.heal(100);
    Math.random.mock.mockImplementation(() => (i + 0.5) / steps);
    game.kill(game.targetId, 'a');
    drawn.add(host.game.weapon.config.id);
  }
  assert.ok(drawn.size > 20, `controle: o sorteio não rodou (${[...drawn]})`);
  assert.equal(drawn.has(ID), false);
});

test('T-58 comp. 3: em Só na Faca a arma dá lugar à faca', async (t) => {
  const game = await laser(t, 'a');
  const [host] = game.peers;
  rules(host, 'knives_only');
  host.game._requestWeaponSwitch('primary', ID);
  game.frames(20);
  assert.equal(player(host, 'a').weaponId, 'knife');
});
