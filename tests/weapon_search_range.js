// Os dois menus de armas (task 71) com um teclado que imita o navegador: a tecla vai para quem tem o foco,
// sobe até a janela, onde o jogo escuta, e só escreve no campo se ninguém a cancelou.
import { InputManager } from '../src/input.js';
import { UI } from '../src/ui.js';
import { createFakeDocument, createStorage, installGlobals, isVisible, readIndexHtml } from './fake_menu_dom.js';

export const START = { name: 'Armas iniciais', overlay: '#weapon-select-overlay', grid: '#weapon-select-grid',
  card: 'data-start-weapon', tab: 'data-start-cat', pick: 'menu-pick' };
export const HUB = { name: 'Hub', overlay: '#arsenal-overlay', grid: '#hub-weapons-grid',
  card: 'data-hub-weapon', tab: 'data-cat', pick: 'hub-pick' };
export const MENUS = [START, HUB];
const GAME_CALLBACKS = ['onReloadPressed', 'onScoreboardToggle', 'onWeaponSlotPressed', 'onMusicTogglePressed',
  'onMapVoteTogglePressed', 'onRequestRuleVote', 'onGrenadePressed'];

// No navegador, esvaziar a lista leva a rolagem para o topo.
function resetScrollWhenEmptied(grid) {
  const proto = Object.getPrototypeOf(grid);
  const { get, set } = Object.getOwnPropertyDescriptor(proto, 'innerHTML');
  Object.defineProperty(grid, 'innerHTML', { get, set(html) { grid.scrollTop = 0; set.call(grid, html); } });
  grid.replaceChildren = (...nodes) => { grid.scrollTop = 0; proto.replaceChildren.apply(grid, nodes); };
}

// O DOM falso não tem blur() nem select().
function giveBlur(document, node) {
  return Object.assign(node, {
    select() {},
    blur() { if (document.activeElement === node) { document.activeElement = null; node.dispatch('blur'); } },
  });
}

function createPage(t, storage) {
  const document = createFakeDocument(readIndexHtml());
  document.body = document.querySelector('body');
  const windowListeners = {};
  t.mock.timers.enable({ apis: ['setTimeout'] });
  installGlobals(t, {
    document, localStorage: storage,
    requestAnimationFrame: (callback) => setTimeout(callback, 16), cancelAnimationFrame: (id) => clearTimeout(id),
    window: { location: { search: '' }, innerWidth: 1366, innerHeight: 641,
      addEventListener: (type, listener) => (windowListeners[type] ??= []).push(listener) },
  });
  for (const node of document.querySelectorAll('input, button')) giveBlur(document, node);
  const { createElement } = document;
  document.createElement = (tag) => giveBlur(document, createElement(tag));
  return { document, windowListeners };
}

export function mountWeaponMenu(t, menu, { profile } = {}) {
  const storage = createStorage(profile);
  const { document, windowListeners } = createPage(t, storage);
  const ui = new UI();
  const game = { calls: [], draft: { primary: 'ak47', secondary: 'pistol9mm', melee: 'knife' }, utilities: ['frag', 'flash'] };
  ui.bindCallbacks({
    // Igual ao _stageArsenalWeapon do Game: guarda o rascunho e redesenha o Hub.
    onSelectArsenalWeapon: (slot, id) => {
      game.calls.push(`${slot}:${id}`);
      if (slot === 'utility') game.utilities = [game.utilities[1], id];
      else game.draft[slot] = id;
      ui.updateHubDraft(game.draft, game.utilities);
    },
    onCloseArsenal: () => ui.setArsenalVisible(false),
  });
  const input = new InputManager(document.createElement('canvas'));
  input.active = true;
  for (const name of GAME_CALLBACKS) input[name] = () => game.calls.push(name);
  input.onArsenalTogglePressed = () => {
    game.calls.push('onArsenalTogglePressed');
    const open = !isVisible(document.querySelector(HUB.overlay));
    ui.setArsenalVisible(open);
    if (open) ui.updateHubDraft(game.draft, game.utilities);
  };
  for (const type of ['keydown', 'keyup']) {
    document.addEventListener(type, (event) => windowListeners[type]?.forEach((listener) => listener(event)));
  }

  const overlay = document.querySelector(menu.overlay);
  const grid = document.querySelector(menu.grid);
  resetScrollWhenEmptied(grid);
  const focused = () => (document.contains(document.activeElement ?? document.body) && document.activeElement) || document.body;
  const field = () => {
    const found = overlay.querySelector('input');
    if (!found) throw new Error(`${menu.name}: sem o campo de pesquisa`);
    return found;
  };
  const tick = () => t.mock.timers.tick(100);

  function key(type, code, letter, extra) {
    let prevented = false;
    focused().dispatch(type, { code, key: letter, repeat: false, isComposing: false, ...extra,
      preventDefault() { prevented = true; }, stopImmediatePropagation() { this.stopPropagation(); } });
    return prevented;
  }
  function press(code, letter = code, extra = {}) {
    const prevented = key('keydown', code, letter, extra);
    const target = focused();
    if (!prevented && letter.length === 1 && target.tagName === 'INPUT') {
      target.value += letter;
      target.dispatch('input');
    }
    tick();
    return prevented;
  }
  const release = (code, letter = code) => { key('keyup', code, letter); tick(); };
  // O clique do mouse leva o foco para o botão, salvo se alguém cancela o mousedown.
  function click(node) {
    let prevented = false;
    node.dispatch('mousedown', { preventDefault() { prevented = true; } });
    if (!prevented && !node.disabled) node.focus();
    node.click();
    tick();
  }
  const card = (id) => grid.querySelector(`[${menu.card}="${id}"]`);

  return {
    ui, input, game, document, storage, overlay, grid, field, focused, press, release, click, card, tick,
    open() {
      if (menu === HUB) { press('KeyM', 'm'); release('KeyM', 'm'); game.calls.length = 0; } else click(document.querySelector('#btn-open-weapon-select'));
    },
    close: () => click(document.querySelector(menu === HUB ? '#btn-close-arsenal' : '#btn-close-weapon-select')),
    search(text) { field().focus(); field().value = text; field().dispatch('input'); tick(); },
    clearButton: () => overlay.querySelectorAll('button').find((button) =>
      /limpar/i.test(`${button.getAttribute('aria-label')} ${button.getAttribute('title')} ${button.textContent}`)),
    tab: (slot) => overlay.querySelector(`[${menu.tab}="${slot}"]`),
    activeTabs: () => overlay.querySelectorAll('.hub-tab').filter((tab) => tab.classList.contains('active'))
      .map((tab) => tab.getAttribute(menu.tab)),
    ids: () => grid.querySelectorAll(`[${menu.card}]`).map((node) => node.getAttribute(menu.card)),
    // A lista como a pessoa a lê: títulos com "# " e os ids dos cartões, de cima para baixo.
    rows: () => grid.querySelectorAll('*').flatMap((node) => {
      if (node.hasAttribute(menu.card)) return [node.getAttribute(menu.card)];
      const isTitle = !node.closest(`[${menu.card}]`) && node.children.length === 0 && node.textContent.trim();
      return isTitle ? [`# ${node.textContent.trim()}`] : [];
    }),
    picks: () => ['primary', 'secondary', 'melee', 'util-0', 'util-1']
      .map((slot) => document.querySelector(`#${menu.pick}-${slot}`).textContent),
  };
}
