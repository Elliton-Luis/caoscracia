// Task 71, comportamentos 6, 8, 9, 12 e 14: o campo e a escolha nos dois menus de armas.
import assert from 'node:assert/strict';
import test from 'node:test';
import { isVisible } from './fake_menu_dom.js';
import { HUB, MENUS, mountWeaponMenu, START } from './weapon_search_range.js';

const LABEL = 'Pesquisar arma ou utilitária';

function opened(t, menu) {
  const page = mountWeaponMenu(t, menu);
  page.open();
  return page;
}

for (const menu of MENUS) {
  const check = (name, run) => test(`T-71 ${name} (${menu.name})`, (t) => run(opened(t, menu), t));

  check('comp. 6: o campo tem rótulo, fica acima da lista e abre vazio', (page) => {
    const field = page.field();
    const label = field.getAttribute('aria-label') ?? page.document.querySelector(`label[for="${field.id}"]`)?.textContent
      ?? field.closest('label')?.textContent;
    assert.ok(label?.includes(LABEL), `rótulo: ${label}`);
    const order = page.overlay.querySelectorAll('*');
    assert.ok(order.indexOf(field) < order.indexOf(page.grid));
    assert.equal(field.value, '');
    assert.ok(isVisible(field));
  });

  check('comp. 6 e 8: o botão de limpar esvazia o campo e volta à lista da aba', (page) => {
    page.click(page.tab('melee'));
    const before = page.rows();
    page.search('sniper');
    assert.deepEqual(page.activeTabs(), [], 'a aba continua em destaque');
    assert.ok(isVisible(page.clearButton()));
    page.click(page.clearButton());
    assert.equal(page.field().value, '');
    assert.deepEqual(page.rows(), before);
    assert.deepEqual(page.activeTabs(), ['melee']);
  });

  for (const slot of ['primary', 'secondary']) {
    check(`comp. 8: clicar na aba ${slot} encerra a pesquisa e mostra a lista dela`, (page) => {
      page.click(page.tab(slot));
      const expected = page.rows();
      page.click(page.tab('primary'));
      page.search('katana');
      page.click(page.tab(slot));
      assert.equal(page.field().value, '');
      assert.deepEqual(page.rows(), expected);
      assert.deepEqual(page.activeTabs(), [slot]);
    });
  }

  for (const [text, id, picks] of [
    ['sniper', 'sniper', ['Sniper', 'Pistola 9mm', 'Faca', 'Granada', 'Flash']],
    ['pistola sapo', 'frog_pistol', ['AK-47', 'Pistola Sapo', 'Faca', 'Granada', 'Flash']],
    ['katana', 'katana', ['AK-47', 'Pistola 9mm', 'Katana', 'Granada', 'Flash']],
    ['mina de sapo', 'frog_mine', ['AK-47', 'Pistola 9mm', 'Faca', 'Flash', 'Mina de Sapo']],
  ]) {
    check(`comp. 9: com a aba Utilitárias aberta, clicar em ${id} escolhe no espaço certo`, (page) => {
      page.click(page.tab('utility'));
      page.search(text);
      page.click(page.card(id));
      assert.deepEqual(page.picks(), picks);
      assert.ok(page.card(id).classList.contains('selected'), 'o cartão não mostra a escolha');
      assert.equal(page.field().value, text);
      assert.ok([page.field(), page.card(id)].includes(page.focused()), 'o foco se perdeu');
    });

    check(`comp. 14: Enter escolhe ${id}, o primeiro resultado, e mantém o texto e o foco`, (page) => {
      page.search(text);
      page.press('Enter');
      assert.deepEqual(page.picks(), picks);
      assert.equal(page.field().value, text);
      assert.equal(page.focused(), page.field());
      assert.ok(isVisible(page.overlay), 'o menu fechou');
    });
  }

  check('comp. 14: Enter sem resultado ou com o campo vazio não muda as escolhas', (page) => {
    const before = page.picks();
    for (const text of ['xyzxyz', '']) {
      page.search(text);
      page.press('Enter');
      assert.deepEqual(page.picks(), before, `"${text}"`);
    }
  });

  check('comp. 12: escolher uma arma não mexe na rolagem, com e sem pesquisa', (page) => {
    page.grid.scrollTop = 340;
    page.click(page.card('sniper'));
    assert.equal(page.grid.scrollTop, 340, 'na aba');
    page.search('pistola');
    page.grid.scrollTop = 210;
    page.click(page.card('frog_pistol'));
    assert.equal(page.grid.scrollTop, 210, 'na pesquisa');
  });
}

test('T-71 comp. 9: cancelar as Armas iniciais desfaz a escolha feita pela pesquisa', (t) => {
  const page = opened(t, START);
  page.search('katana');
  page.press('Enter');
  page.click(page.document.querySelector('#btn-cancel-weapon-select'));
  assert.equal(page.picks()[2], 'Faca');
  page.open();
  assert.equal(page.field().value, '');
});

test('T-71 comp. 14: Enter pula a arma banida e, se só há banida, não escolhe nada', (t) => {
  const page = opened(t, HUB);
  page.ui.setBannedWeapons(new Set(['dmr', 'katana']));
  page.search('precisao');
  assert.equal(page.ids()[0], 'dmr', 'controle: a banida é a primeira');
  page.press('Enter');
  assert.deepEqual(page.game.calls, [`primary:${page.ids()[1]}`]);
  page.search('katana');
  page.press('Enter');
  assert.equal(page.game.calls.length, 1);
  assert.equal(page.picks()[2], 'Faca');
});
