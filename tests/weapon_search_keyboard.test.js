// Task 71, comportamentos 13 e 15: o teclado e o cursor do campo de pesquisa nos dois menus de armas.
import assert from 'node:assert/strict';
import test from 'node:test';
import { isVisible } from './fake_menu_dom.js';
import { HUB, MENUS, mountWeaponMenu } from './weapon_search_range.js';

const GAME_KEYS = [['KeyM', 'm'], ['KeyB', 'b'], ['KeyQ', 'q'], ['KeyZ', 'z'], ['KeyR', 'r'], ['KeyN', 'n'], ['KeyV', 'v'],
  ['KeyT', 't'], ['Digit1', '1'], ['Digit2', '2'], ['Digit3', '3'], ['KeyW', 'w'], ['KeyA', 'a'], ['KeyS', 's'],
  ['KeyD', 'd'], ['Space', ' ']];

function opened(t, menu) {
  const page = mountWeaponMenu(t, menu);
  page.open();
  return page;
}

for (const menu of MENUS) {
  const check = (name, run) => test(`T-71 ${name} (${menu.name})`, (t) => run(opened(t, menu), t));

  check('comp. 13: com o foco no campo, as teclas do jogo só escrevem', (page) => {
    page.input.isLocked = true;
    page.field().focus();
    for (const [code, letter] of GAME_KEYS) {
      page.press(code, letter);
      assert.equal(page.input.keys.size, 0, `${code} chegou ao jogo`);
      page.release(code, letter);
    }
    assert.equal(page.field().value, GAME_KEYS.map(([, letter]) => letter).join(''));
    assert.deepEqual(page.game.calls, []);
    assert.ok(isVisible(page.overlay), 'uma tecla fechou o menu');
  });

  check('comp. 13: Esc limpa o campo; com o campo vazio, tira o cursor e o menu continua aberto', (page) => {
    const before = page.rows();
    page.search('katana');
    page.press('Escape');
    assert.equal(page.field().value, '');
    assert.deepEqual(page.rows(), before);
    assert.equal(page.focused(), page.field(), 'o primeiro Esc só limpa');
    page.press('Escape');
    assert.notEqual(page.focused(), page.field());
    assert.ok(isVisible(page.overlay), 'Esc fechou o menu');
  });

  // No teclado ABNT2 a barra é IntlRo, e a tecla Slash escreve ponto e vírgula.
  check('comp. 15: o menu abre sem o cursor no campo, e a barra o põe lá sem escrever', (page) => {
    for (const code of ['Slash', 'IntlRo', 'NumpadDivide']) {
      assert.notEqual(page.focused(), page.field(), `antes de ${code}`);
      page.press(code, '/');
      page.release(code, '/');
      assert.equal(page.focused(), page.field(), code);
      assert.equal(page.field().value, '', code);
      page.press('Escape');
    }
    page.press('Slash', ';');
    assert.notEqual(page.focused(), page.field(), 'ponto e vírgula não é a barra');
  });

  check('comp. 15: com o cursor no campo, a barra escreve normalmente', (page) => {
    page.press('Slash', '/');
    page.press('KeyA', 'a');
    page.press('Slash', '/');
    assert.equal(page.field().value, 'a/');
  });

  check('comp. 15: com o menu fechado, a barra não põe o cursor no campo', (page) => {
    page.close();
    page.press('Slash', '/');
    assert.notEqual(page.focused(), page.field());
    assert.equal(page.field().value, '');
  });

  check('comp. 15: o campo e a lista voltam limpos quando o menu reabre', (page) => {
    const before = page.rows();
    page.search('mina');
    page.close();
    assert.equal(isVisible(page.overlay), false);
    page.open();
    assert.equal(page.field().value, '');
    assert.deepEqual(page.rows(), before);
  });
}

for (const [code, letter] of [['KeyM', 'm'], ['KeyB', 'b']]) {
  test(`T-71 comp. 15: ${letter} abre o Hub, mesmo segurada, e ${letter} de novo o fecha`, (t) => {
    const page = mountWeaponMenu(t, HUB);
    page.press(code, letter);
    for (let i = 0; i < 3; i++) page.press(code, letter, { repeat: true });
    page.release(code, letter);
    assert.ok(isVisible(page.overlay), 'não abriu');
    assert.equal(page.field().value, '');
    page.press(code, letter);
    assert.equal(isVisible(page.overlay), false, 'não fechou');
  });
}

test('T-71 comp. 15: depois da pesquisa, Esc com o campo vazio tira o cursor e M fecha o Hub', (t) => {
  const page = opened(t, HUB);
  page.press('Slash', '/');
  page.press('KeyM', 'm');
  assert.equal(page.field().value, 'm', 'com o cursor no campo, M escreve');
  assert.ok(isVisible(page.overlay));
  page.press('Escape');
  page.press('Escape');
  page.press('KeyM', 'm');
  assert.equal(isVisible(page.overlay), false);
});

test('T-71 comp. 15: depois de fechar o Hub, o jogo recebe as teclas na hora', (t) => {
  const page = opened(t, HUB);
  page.search('katana');
  page.close();
  assert.notEqual(page.focused(), page.field());
  page.press('KeyW', 'w');
  assert.ok(page.input.keys.has('KeyW'));
  assert.equal(page.field().value, '');
  page.press('KeyM', 'm');
  assert.ok(isVisible(page.overlay), 'M não abriu o Hub de novo');
});

test('T-71 comp. 13: a tecla solta com o foco no campo não fica presa no jogo', (t) => {
  const page = opened(t, HUB);
  page.document.body.focus();
  page.press('KeyW', 'w');
  assert.ok(page.input.keys.has('KeyW'), 'controle: fora do campo a tecla vai para o jogo');
  page.field().focus();
  page.release('KeyW', 'w');
  assert.equal(page.input.keys.has('KeyW'), false);
});
