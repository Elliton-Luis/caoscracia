// Task 71, comportamentos 7, 8, 10 e 11: a regra da pesquisa, lida na lista que a pessoa vê.
import assert from 'node:assert/strict';
import test from 'node:test';
import { listHiddenWeapons } from '../src/weapon_groups.js';
import { HUB, MENUS, mountWeaponMenu, START } from './weapon_search_range.js';

const SECRET = 'chaos_laser';
const UNLOCKED = { profile: { secretWeaponUnlocked: true } };
const TITLES = ['# Grande', '# Pequena', '# Branca', '# Utilitária'];
const nothingFound = (text) => `Nada encontrado para "${text}".`;

function opened(t, menu, options) {
  const page = mountWeaponMenu(t, menu, options);
  page.open();
  return page;
}

function found(page, text) {
  page.search(text);
  return page.ids();
}

for (const [where, text, expected] of [
  ['o nome', 'katana', 'katana'],
  ['o nome curto', 'turbo', 'overdrive_pistol'],
  ['a descrição', 'levitar lentamente', 'levitate_pistol'],
  ['a descrição da utilitária', 'nuvem medica', 'heal'],
  ['a categoria', 'explosivas', 'bazooka'],
  ['um pedaço da palavra', 'kata', 'katana'],
]) {
  test(`T-71 comp. 7: a pesquisa olha ${where}: "${text}"`, (t) => {
    const ids = found(opened(t, START), text);
    assert.ok(ids.includes(expected), `${ids}`);
    assert.equal(ids.includes('ak47'), false, 'mostrou arma sem o texto');
  });
}

test('T-71 comp. 7: acento e maiúscula não mudam o resultado, no texto digitado nem no nome', (t) => {
  const page = opened(t, START);
  // A última forma tem o acento separado da letra, como alguns teclados enviam.
  for (const text of ['arpao', 'arpão', 'ARPÃO', 'ArPaO', 'arpão'.normalize('NFD')]) {
    assert.ok(found(page, text).includes('harpoon'), text);
  }
  for (const text of ['ima de', 'ÍMÃ DE', 'ímã de']) assert.ok(found(page, text).includes('magnet_pistol'), text);
});

test('T-71 comp. 7: "sapo" acha a Pistola Sapo e a Mina de Sapo', (t) => {
  const ids = found(opened(t, START), 'sapo');
  assert.ok(ids.includes('frog_pistol') && ids.includes('frog_mine'), `${ids}`);
});

test('T-71 comp. 7: com várias palavras, todas precisam aparecer, em qualquer ordem e campo', (t) => {
  const page = opened(t, START);
  for (const text of ['pistola sapo', 'sapo pistola', '  sapo   pistola ']) {
    assert.deepEqual(found(page, text), ['frog_pistol'], `"${text}"`);
  }
  // "Escopetas" é a categoria e "canos" está no nome.
  const crossed = found(page, 'escopetas canos');
  assert.ok(crossed.includes('double_barrel') && !crossed.includes('shotgun'), `${crossed}`);
  assert.deepEqual(found(page, 'katana sapo'), []);
});

test('T-71 comp. 7: campo vazio ou só com espaços mostra a lista da aba', (t) => {
  const page = opened(t, START);
  const before = page.rows();
  for (const text of ['', '   ']) {
    page.search('katana');
    page.search(text);
    assert.deepEqual(page.rows(), before, `"${text}"`);
  }
});

for (const menu of MENUS) {
  test(`T-71 comp. 8: ${menu.name}: os resultados de todas as abas saem com os quatro títulos, na ordem`, (t) => {
    const page = opened(t, menu);
    page.search('mola');
    const springs = page.rows();
    assert.ok(springs.indexOf('# Pequena') < springs.indexOf('boxing_glove'), `${springs}`);
    assert.ok(springs.indexOf('boxing_glove') < springs.indexOf('# Branca'), `${springs}`);
    assert.ok(springs.indexOf('# Branca') < springs.indexOf('spring_staff'), `${springs}`);
    assert.equal(springs.includes('# Utilitária'), false, 'título sem resultado');

    page.search('dano');
    const rows = page.rows();
    assert.deepEqual(rows.filter((row) => row.startsWith('# ')), TITLES);
    for (const [title, id] of [['# Grande', 'ak47'], ['# Pequena', 'pistol9mm'], ['# Branca', 'knife'],
      ['# Utilitária', 'frag']]) {
      const next = TITLES[TITLES.indexOf(title) + 1];
      assert.ok(rows.indexOf(title) < rows.indexOf(id), `${id} antes de ${title}`);
      if (next) assert.ok(rows.indexOf(id) < rows.indexOf(next), `${id} depois de ${next}`);
    }
  });
}

test('T-71 comp. 8: em cada grupo, quem tem o texto no nome vem primeiro', (t) => {
  const page = opened(t, START);
  // Na aba, a Sniper e a Besta vêm antes do DMR; só o DMR tem "Precisão" no nome.
  const precise = found(page, 'precisao');
  assert.equal(precise[0], 'dmr', `${precise}`);
  assert.ok(precise.includes('sniper') && precise.includes('crossbow'), `${precise}`);
  // O Revólver é da categoria Pistolas, mas não tem "pistola" no nome.
  const pistols = found(page, 'pistola');
  for (const named of ['pistol9mm', 'frog_pistol', 'mortar_pistol']) {
    assert.ok(pistols.indexOf(named) >= 0 && pistols.indexOf(named) < pistols.indexOf('revolver'), `${named}: ${pistols}`);
  }
});

for (const menu of MENUS) {
  for (const text of ['xyzxyz', '.*', '\\', '<img src=x onerror=alert(1)>', '<b>katana</b>', '&lt;b&gt;']) {
    test(`T-71 comp. 10: ${menu.name}: "${text}" não acha nada e aparece como texto`, (t) => {
      const page = opened(t, menu);
      page.search(text);
      assert.deepEqual(page.ids(), []);
      assert.equal(page.grid.textContent.trim(), nothingFound(text));
      assert.equal(page.grid.querySelectorAll('img, b').length, 0, 'o texto virou HTML');
    });
  }

  test(`T-71 comp. 11: ${menu.name}: a pesquisa não conta que há arma secreta`, (t) => {
    const page = opened(t, menu);
    for (const text of ['raio do caos', 'desvia bombas', 'secret']) {
      page.search(text);
      assert.equal(page.ids().includes(SECRET), false, text);
      assert.equal(page.grid.textContent.trim(), nothingFound(text), 'a resposta difere da de um texto qualquer');
    }
  });

  test(`T-71 comp. 11: ${menu.name}: a arma secreta desbloqueada aparece na pesquisa`, (t) => {
    assert.deepEqual(found(opened(t, menu, UNLOCKED), 'raio do caos'), [SECRET]);
  });
}

test('T-71 comp. 11: a arma que a sala escondeu não aparece na pesquisa do Hub', (t) => {
  const page = opened(t, HUB, UNLOCKED);
  assert.ok(found(page, 'sniper').includes('sniper'), 'controle: a arma ligada aparece');
  page.ui.showRoomWeapons(listHiddenWeapons(['rifles']), '');
  for (const text of ['sniper', 'katana', 'raio do caos']) {
    page.search(text);
    assert.equal(page.grid.textContent.trim(), nothingFound(text));
  }
  assert.ok(found(page, 'ak-47').includes('ak47'));
  assert.ok(found(page, 'sapo').includes('frog_mine'), 'a categoria da sala não esconde utilitária');
});

test('T-71 comp. 11: a categoria da sala não muda a pesquisa das Armas iniciais', (t) => {
  const page = opened(t, START);
  page.ui.showRoomWeapons(listHiddenWeapons(['rifles']), '');
  assert.ok(found(page, 'sniper').includes('sniper'));
});

test('T-71 comp. 11: a arma banida aparece desligada no Hub, mesmo se o ban chega durante a pesquisa', (t) => {
  const page = opened(t, HUB);
  page.search('sniper');
  assert.equal(page.card('sniper').disabled, false);
  page.ui.setBannedWeapons(new Set(['sniper']));
  assert.equal(page.field().value, 'sniper');
  assert.equal(page.card('sniper').disabled, true);
  assert.match(page.card('sniper').textContent, /BANIDA NESTE MAPA/);
  page.click(page.card('sniper'));
  assert.deepEqual(page.game.calls, []);
});
