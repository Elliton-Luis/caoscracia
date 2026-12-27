// Task 51, comportamento 13 e a tabela: dados, menu, arte, recarga e sorteios das cinco armas.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS, WEAPON_CATEGORIES, WEAPON_LIST } from '../src/config.js';
import { createReloadVisual, updateReloadVisual } from '../src/reload_visual.js';
import { RuleVoteRound } from '../src/rule_vote.js';
import { createWeaponIconDataURL } from '../src/textures.js';
import { mountMenu } from './fake_menu_dom.js';

const IDS = ['famas', 'lever_rifle', 'compound_bow', 'russian_roulette', 'taser'];

// Canvas falso: o "PNG" é a silhueta. Fica antes do menu porque o ícone fica em cache.
function silhouetteCanvas() {
  const canvas = { width: 0, height: 0 };
  let mask = null;
  const pixels = () => (mask ??= Array(canvas.width * canvas.height).fill('.'));
  canvas.getContext = () => ({
    fillRect(x, y, w, h) {
      for (let row = Math.max(0, y); row < Math.min(canvas.height, y + h); row++) {
        for (let col = Math.max(0, x); col < Math.min(canvas.width, x + w); col++) pixels()[row * canvas.width + col] = '#';
      }
    },
  });
  canvas.toDataURL = () => pixels().join('');
  return canvas;
}

test('T-51 comp. 13: cada arma tem desenho 64x36 próprio', (t) => {
  const previous = globalThis.document;
  globalThis.document = { createElement: () => silhouetteCanvas() };
  t.after(() => { globalThis.document = previous; });
  const all = [...new Set([...WEAPON_LIST.map((w) => w.id), ...IDS, 'arma_sem_desenho'])];
  const art = Object.fromEntries(all.map((id) => [id, createWeaponIconDataURL(id)]));
  for (const id of IDS) {
    assert.equal(art[id].length, 64 * 36, id);
    assert.ok(art[id].includes('#'), `${id} sem desenho`);
    assert.deepEqual(all.filter((other) => other !== id && art[other] === art[id]), [], id);
  }
});

const TABLE = {
  famas: { slot: 60, name: 'FAMAS', damage: 27, burstCount: 3, burstDelay: 0.07, rpm: 150, magSize: 30, reloadTime: 2.1,
    headshotMultiplier: 1.5, maxRange: 120, spread: 0.012, adsSpread: 0.003 },
  lever_rifle: { slot: 61, name: 'Rifle de Alavanca', damage: 58, rpm: 75, magSize: 8, reloadTime: 2.4,
    headshotMultiplier: 1.7, maxRange: 130, automatic: false, spread: 0.02, adsSpread: 0.002,
    hitStreak: { step: 0.15, max: 3, window: 2.5 } },
  compound_bow: { slot: 62, name: 'Arco Composto', damage: 88, maxRange: 120, headshotMultiplier: 1.5, magSize: 1,
    reloadTime: 0.6, soundProfile: 'crossbow', charge: { time: 0.9, minDamage: 22, minRange: 30 } },
  russian_roulette: { slot: 63, name: 'Roleta-Russa', damage: 40, rpm: 80, magSize: 6, reloadTime: 2.4, maxRange: 70,
    headshotMultiplier: 1.5, roulette: { selfDamage: 50 } },
  taser: { slot: 64, name: 'Taser', damage: 15, maxRange: 9, magSize: 1, reloadTime: 3, headshotMultiplier: 1,
    hitEffect: 'stun', stunDuration: 1 },
};

for (const [id, expected] of Object.entries(TABLE)) {
  test(`T-51 tabela: ${id} tem os valores do contrato`, () => {
    assert.equal(WEAPONS[id]?.id, id);
    assert.deepEqual(Object.fromEntries(Object.keys(expected).map((key) => [key, WEAPONS[id][key]])), expected);
  });
}

const SECONDARY = ['russian_roulette', 'taser'];

test('T-51 comp. 13: três são primárias, duas secundárias, sem id nem slot repetido', () => {
  for (const id of IDS) {
    const category = SECONDARY.includes(id) ? 'secondary' : 'primary';
    assert.deepEqual(Object.keys(WEAPON_CATEGORIES).filter((key) => WEAPON_CATEGORIES[key].includes(id)), [category], id);
    assert.equal(WEAPON_LIST.filter((w) => w.id === id).length, 1, id);
    assert.equal(WEAPON_LIST.filter((w) => w.slot === TABLE[id].slot).length, 1, id);
  }
});

test('T-51 comp. 13: as cinco são escolhidas no menu', (t) => {
  const menu = mountMenu(t);
  for (const id of IDS) {
    const category = SECONDARY.includes(id) ? 'secondary' : 'primary';
    menu.$('#btn-open-weapon-select').click();
    menu.$(`[data-start-cat="${category}"]`).click();
    menu.$(`[data-start-weapon="${id}"]`).click();
    menu.$('#btn-create').click();
    assert.equal(menu.ui.selectedLoadout[category], id);
  }
});

test('T-51 comp. 13: o banimento de armas da votação sorteia as cinco', () => {
  const candidates = new RuleVoteRound().banCandidates();
  for (const id of IDS) assert.ok(candidates.includes(id), id);
});

for (const id of IDS) {
  test(`T-51 comp. 13: ${id} mostra a peça de recarga só durante a recarga`, () => {
    const visual = createReloadVisual(id, 0xffccaa);
    assert.ok(visual, 'sem suprimento de recarga');
    updateReloadVisual(visual, 0.5, true);
    assert.equal(visual.visible, true);
    updateReloadVisual(visual, 0.5, false);
    assert.equal(visual.visible, false);
  });
}
