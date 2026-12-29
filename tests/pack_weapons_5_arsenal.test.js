// Task 55, tabela e comportamento 8: dados, menu, Mapa de Teste, arte e sorteios das quatro armas.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS, WEAPON_CATEGORIES, WEAPON_LIST } from '../src/config.js';
import { GUN_GAME_WEAPONS } from '../src/gun_game.js';
import { Player } from '../src/player.js';
import { createReloadVisual, updateReloadVisual } from '../src/reload_visual.js';
import { RuleVoteRound } from '../src/rule_vote.js';
import { createWeaponIconDataURL } from '../src/textures.js';
import { mountMenu } from './fake_menu_dom.js';
import { arena } from './pack_weapons_5_range.js';

const TABLE = {
  saw_launcher: { slot: 66, name: 'Lança-Serras', damage: 45, rpm: 70, magSize: 5, reloadTime: 2.4 },
  harpoon: { slot: 67, name: 'Arpão', damage: 35, maxRange: 28, magSize: 1, reloadTime: 2.2 },
  grapple_gun: { slot: 68, name: 'Gancho', damage: 0, maxRange: 35, magSize: 2, reloadTime: 3 },
  gauss: { slot: 69, name: 'Canhão Gauss', damage: 115, maxRange: 140, headshotMultiplier: 1.3, magSize: 3,
    reloadTime: 3, rpm: 60, charge: { time: 1.4, minDamage: 30, minRange: 140 } },
};
const IDS = Object.keys(TABLE);
const categoryOf = (id) => (id === 'grapple_gun' ? 'secondary' : 'primary');

// Canvas falso que pinta de verdade: o "PNG" é a silhueta e getImageData devolve o que foi pintado.
function pixelCanvas() {
  const canvas = { width: 0, height: 0 };
  let mask = null;
  const pixels = () => (mask ??= Array(canvas.width * canvas.height).fill('.'));
  const context = {
    fillRect(x, y, w, h) {
      for (let row = Math.max(0, y); row < Math.min(canvas.height, y + h); row++) {
        for (let col = Math.max(0, x); col < Math.min(canvas.width, x + w); col++) pixels()[row * canvas.width + col] = '#';
      }
    },
    getImageData: (x, y, w, h) => {
      const data = new Uint8ClampedArray(w * h * 4);
      pixels().forEach((value, i) => { if (value === '#') data.fill(255, i * 4, i * 4 + 4); });
      return { data };
    },
  };
  canvas.getContext = () => new Proxy(context, { get: (target, key) => target[key] ?? (() => ({ addColorStop() {} })) });
  canvas.toDataURL = () => pixels().join('');
  return canvas;
}

// Os testes de arte vêm primeiro: o ícone e o relevo ficam em cache no processo.
function paint(t) {
  const previous = globalThis.document;
  globalThis.document = { createElement: () => pixelCanvas() };
  t.after(() => { globalThis.document = previous; });
}

test('T-55 comp. 8: cada arma tem desenho 64x36 próprio', (t) => {
  paint(t);
  const all = [...new Set([...WEAPON_LIST.map((w) => w.id), ...IDS, 'arma_sem_desenho'])];
  const art = Object.fromEntries(all.map((id) => [id, createWeaponIconDataURL(id)]));
  for (const id of IDS) {
    assert.ok(art[id].includes('#'), `${id} sem desenho`);
    assert.deepEqual(all.filter((o) => o !== id && art[o] === art[id]), [], id);
  }
});

// Formato da arma montada: vértices e posição de cada peça.
function shape(root) {
  const parts = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o.isMesh) parts.push([o.geometry.attributes.position.count, ...o.geometry.attributes.position.array,
      ...o.matrixWorld.elements].join(','));
  });
  return parts.join(';');
}

for (const view of ['viewmodelWeapon', 'remoteWeaponMesh']) {
  test(`T-55 comp. 8: as quatro têm arte própria (${view})`, (t) => {
    paint(t);
    const build = (id) => {
      const person = new Player({ id: 'x', name: 'x', isLocal: view === 'viewmodelWeapon', weaponId: id });
      if (view === 'viewmodelWeapon') person.createViewmodel();
      return shape(person[view]);
    };
    const all = [...new Set([...WEAPON_LIST.map((w) => w.id), ...IDS, 'arma_sem_desenho'])];
    const art = Object.fromEntries(all.map((id) => [id, build(id)]));
    for (const id of IDS) assert.deepEqual(all.filter((o) => o !== id && art[o] === art[id]), [], id);
  });
}

for (const [id, expected] of Object.entries(TABLE)) {
  test(`T-55 tabela: ${id} tem os valores do contrato`, () => {
    assert.equal(WEAPONS[id]?.id, id);
    assert.deepEqual(Object.fromEntries(Object.keys(expected).map((key) => [key, WEAPONS[id][key]])), expected);
  });
}

test('T-55 comp. 8: três são primárias, o Gancho é secundária, sem id nem slot repetido', () => {
  for (const id of IDS) {
    assert.deepEqual(Object.keys(WEAPON_CATEGORIES).filter((key) => WEAPON_CATEGORIES[key].includes(id)), [categoryOf(id)], id);
    assert.equal(WEAPON_LIST.filter((w) => w.id === id).length, 1, id);
    assert.equal(WEAPON_LIST.filter((w) => w.slot === TABLE[id].slot).length, 1, id);
  }
});

test('T-55 comp. 8: as quatro são escolhidas no menu', (t) => {
  const menu = mountMenu(t);
  for (const id of IDS) {
    menu.$('#btn-open-weapon-select').click();
    menu.$(`[data-start-cat="${categoryOf(id)}"]`).click();
    menu.$(`[data-start-weapon="${id}"]`).click();
    menu.$('#btn-create').click();
    assert.equal(menu.ui.selectedLoadout[categoryOf(id)], id);
  }
});

for (const id of IDS) {
  test(`T-55 comp. 8: ${id} é equipada pelo arsenal do Mapa de Teste`, async (t) => {
    const { host } = await arena(t, 'a', 'ak47');
    host.game._isTestMode = true;
    host.game._arsenalOpen = true;
    host.game._stageArsenalWeapon(categoryOf(id), id);
    host.game._confirmArsenalDraft();
    assert.equal(host.game.weapon.config.id, id);
  });
}

for (const id of IDS) {
  test(`T-55 comp. 8: ${id} mostra a peça de recarga só durante a recarga`, () => {
    const visual = createReloadVisual(id, 0xffccaa);
    assert.ok(visual, 'sem suprimento de recarga');
    updateReloadVisual(visual, 0.5, true);
    assert.equal(visual.visible, true);
    updateReloadVisual(visual, 0.5, false);
    assert.equal(visual.visible, false);
  });
}

test('T-55 comp. 8: o banimento sorteia as quatro e o Gun Game não muda', () => {
  const candidates = new RuleVoteRound().banCandidates();
  for (const id of IDS) assert.ok(candidates.includes(id), id);
  assert.deepEqual([...GUN_GAME_WEAPONS], ['minigun', 'bazooka', 'railgun', 'sniper', 'ak47', 'm4a1', 'shotgun',
    'crossbow', 'flamethrower', 'smg', 'grenade_launcher', 'deagle', 'uzi', 'pistol9mm', 'boomerang_gun',
    'knife']);
});
