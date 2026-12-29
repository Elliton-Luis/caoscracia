// Task 64: as categorias de armas (módulo puro) e os cartões do menu.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GRENADES, WEAPONS } from '../src/config.js';
import { groupOf, listHiddenWeapons, normalizeWeaponGroups, WEAPON_GROUPS, WEIRD_UTILITIES } from '../src/weapon_groups.js';
import { createStorage, isVisible, mountMenu, PROFILE_KEY } from './fake_menu_dom.js';
import { ALWAYS, IDS, LABELS, TABLE } from './weapon_groups_range.js';

const PRIMARY_GROUPS = ['rifles', 'snipers', 'shotguns', 'explosives', 'weird'];
const sorted = (list) => [...list].sort();
const card = (menu, group) => menu.$(`[data-weapon-group="${group}"]`);
const created = (menu) => {
  menu.$('#btn-create').click();
  // O botão de criar salva o perfil; a partida real com os cartões está em weapon_groups_match.test.js.
  return sorted(JSON.parse(menu.storage.getItem(PROFILE_KEY)).weaponGroups);
};

test('T-64 interface: as sete categorias, na ordem da tela, com os nomes', () => {
  assert.deepEqual(Object.entries(WEAPON_GROUPS).map(([id, group]) => [id, group.label]), Object.entries(LABELS));
});

for (const group of IDS) {
  test(`T-64 tabela: a categoria ${group} tem as armas do contrato`, () => {
    // As armas da task 65 podem ainda não existir.
    assert.deepEqual(sorted(WEAPON_GROUPS[group].weapons.filter((id) => WEAPONS[id])), sorted(TABLE[group]));
    for (const id of TABLE[group]) assert.equal(groupOf(id), group, id);
  });
}

test('T-64 interface: listHiddenWeapons esconde as categorias desligadas, menos a 9mm e a Faca', () => {
  const on = ['snipers', 'weird'];
  const hidden = listHiddenWeapons(on);
  assert.ok(hidden instanceof Set);
  const expected = IDS.filter((group) => !on.includes(group)).flatMap((group) => TABLE[group])
    .filter((id) => !ALWAYS.includes(id));
  assert.deepEqual(sorted([...hidden].filter((id) => WEAPONS[id])), sorted(expected));
  assert.equal([...listHiddenWeapons(IDS)].filter((id) => WEAPONS[id]).length, 0);
});

for (const bad of [undefined, null, '', 'rifles', 7, {}, [], ['nada'], [null, 3], { rifles: true }]) {
  test(`T-64 Nunca: a lista malformada ${JSON.stringify(bad)} vale todas ligadas`, () => {
    assert.deepEqual(sorted(normalizeWeaponGroups(bad)), sorted(IDS));
  });
}

for (const list of [['pistols'], ['melee', 'pistols'], ['rifles', 'rifles', 'nada'], ['snipers']]) {
  test(`T-64 comp. 5: ${JSON.stringify(list)} vira lista válida, sem repetir e com arma Grande`, () => {
    const result = normalizeWeaponGroups(list);
    assert.ok(result.every((id) => IDS.includes(id)), `${result}`);
    assert.equal(new Set(result).size, result.length);
    assert.ok(result.some((id) => PRIMARY_GROUPS.includes(id)), `sem arma Grande: ${result}`);
  });
}

test('T-64 comp. 11: as utilitárias do Só Bizarrice são as do contrato', () => {
  const expected = ['frog_mine', 'trampoline', 'decoy', 'sticky_grenade', 'bubble', 'chicken_bomb', 'impulse', 'vortex',
    'cow_drop', 'banana_peel', 'swap_grenade', 'fan', 'portal'].filter((id) => GRENADES[id]);
  // A vaca (task 66) pode já estar na lista antes de existir.
  assert.deepEqual(sorted(WEIRD_UTILITIES.filter((id) => GRENADES[id])), sorted(expected));
});

test('T-64 comp. 1: no passo Modo há um cartão por categoria, e todas começam ligadas', (t) => {
  const menu = mountMenu(t);
  for (const group of IDS) {
    assert.ok(menu.panel('objective').contains(card(menu, group)), group);
    const shown = card(menu, group).closest('label') ?? card(menu, group);
    assert.ok(shown.textContent.includes(LABELS[group]), group);
  }
  assert.deepEqual(created(menu), sorted(IDS));
});

test('T-64 comp. 1: desligar um cartão vale na sala criada e fica salvo no navegador', (t) => {
  const storage = createStorage();
  const menu = mountMenu(t, { storage });
  card(menu, 'snipers').click();
  card(menu, 'explosives').click();
  const expected = sorted(IDS.filter((id) => !['snipers', 'explosives'].includes(id)));
  assert.deepEqual(created(menu), expected);
  assert.deepEqual(created(mountMenu(t, { storage })), expected, 'não voltou depois de recarregar');
});

test('T-64 comp. 5: a tela não deixa desligar a última categoria com arma Grande', (t) => {
  const menu = mountMenu(t);
  for (const group of PRIMARY_GROUPS) card(menu, group).click();
  const left = created(menu).filter((id) => PRIMARY_GROUPS.includes(id));
  assert.deepEqual(left, ['weird'], 'só a última tentada continua ligada');
});

for (const objective of ['gungame', 'bizarre']) {
  test(`T-64 comp. 8: em ${objective} o menu esconde os cartões das categorias`, (t) => {
    const menu = mountMenu(t);
    menu.tab('objective').click();
    menu.objective(objective).click();
    for (const group of IDS) assert.equal(isVisible(card(menu, group)), false, group);
    menu.objective('deathmatch').click();
    for (const group of IDS) assert.equal(isVisible(card(menu, group)), true, group);
  });
}

test('T-64 Nunca: perfil salvo com categorias malformadas vale todas ligadas', (t) => {
  for (const weaponGroups of ['lixo', 7, { a: 1 }, [null]]) {
    const menu = mountMenu(t, { storage: createStorage({ weaponGroups }) });
    assert.deepEqual(created(menu), sorted(IDS), JSON.stringify(weaponGroups));
  }
});

test('T-64 comp. 4: a escolha de armas do menu agrupa por categoria, com o nome como título', (t) => {
  const menu = mountMenu(t);
  menu.$('#btn-open-weapon-select').click();
  for (const [slot, groups] of [['primary', ['rifles', 'snipers', 'weird']], ['secondary', ['pistols', 'shotguns']],
    ['melee', ['melee', 'weird']]]) {
    menu.$(`[data-start-cat="${slot}"]`).click();
    const text = menu.$('#weapon-select-grid').textContent;
    for (const group of groups) assert.ok(text.includes(LABELS[group]), `${slot}: ${group}`);
  }
});

test('T-64 comp. 10 e 15: o cartão do Só Bizarrice tem o texto e um ícone próprio', (t) => {
  const menu = mountMenu(t);
  const shown = menu.objective('bizarre').closest('label');
  assert.ok(shown.textContent.includes('Só Bizarrice'));
  assert.ok(shown.textContent.includes('Armas malucas sorteadas a cada vida'));
  const icon = (value) => menu.objective(value).closest('label').querySelector('use').getAttribute('href');
  const others = ['deathmatch', 'ctf', 'gungame', 'leader_hunt', 'zone', 'coup'].map(icon);
  assert.ok(!others.includes(icon('bizarre')), 'ícone repetido');
  const svg = readFileSync(new URL('../public/menu-icons.svg', import.meta.url), 'utf8');
  assert.ok(svg.includes(`id="${icon('bizarre').split('#')[1]}"`), icon('bizarre'));
});
