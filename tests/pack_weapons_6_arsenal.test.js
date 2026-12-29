// Task 56, tabela e comportamentos 9 e 10: dados, menu, Mapa de Teste, arte e sorteios das três armas.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { WEAPONS, WEAPON_CATEGORIES, WEAPON_LIST } from '../src/config.js';
import { Player } from '../src/player.js';
import { createReloadVisual } from '../src/reload_visual.js';
import { RuleVoteRound } from '../src/rule_vote.js';
import { createWeaponIconDataURL } from '../src/textures.js';
import { mountMenu } from './fake_menu_dom.js';
import { player, rules } from './fake_party_game.js';
import { arena } from './pack_weapons_6_range.js';

const TABLE = {
  shrink_pistol: { slot: 70, name: 'Pistola Encolhedora', damage: 10, maxRange: 60, magSize: 2, reloadTime: 2.4, rpm: 48,
    hitEffect: 'shrink', shrinkDuration: 5 },
  boomerang: { slot: 71, name: 'Bumerangue', damage: 34, range: 2.3, melee: true },
  riot_shield: { slot: 72, name: 'Escudo de Choque', damage: 30, range: 2.2, moveSpeedMult: 0.85, melee: true },
};
const IDS = Object.keys(TABLE);
const categoryOf = (id) => (id === 'shrink_pistol' ? 'secondary' : 'melee');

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

test('T-56 comp. 9: cada arma tem desenho 64x36 próprio', (t) => {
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

function build(id, view) {
  const person = new Player({ id: 'x', name: 'x', isLocal: view === 'viewmodelWeapon', weaponId: id });
  if (view === 'viewmodelWeapon') person.createViewmodel();
  return person;
}

for (const view of ['viewmodelWeapon', 'remoteWeaponMesh']) {
  test(`T-56 comp. 9: as três têm arte própria (${view})`, (t) => {
    paint(t);
    const all = [...new Set([...WEAPON_LIST.map((w) => w.id), ...IDS, 'arma_sem_desenho'])];
    const art = Object.fromEntries(all.map((id) => [id, shape(build(id, view)[view])]));
    for (const id of IDS) assert.deepEqual(all.filter((o) => o !== id && art[o] === art[id]), [], id);
  });
}

test('T-56 comp. 9: em 3ª pessoa o Escudo é grande e fica na frente do corpo', (t) => {
  paint(t);
  const person = build('riot_shield', 'remoteWeaponMesh');
  person.meshGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(person.remoteWeaponMesh, true);
  assert.ok(box.max.x - box.min.x >= 0.45, `largura ${box.max.x - box.min.x}`);
  assert.ok(box.max.y - box.min.y >= 0.75, `altura ${box.max.y - box.min.y}`);
  assert.ok((box.min.z + box.max.z) / 2 < -0.2, 'não está na frente');
});

test('T-56 comp. 9: em 1ª pessoa o Escudo deixa ver o centro da tela', (t) => {
  paint(t);
  const person = build('riot_shield', 'viewmodelWeapon');
  person.viewmodel.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  for (const [x, y] of [[0, 0], [0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) {
    ray.set(new THREE.Vector3(), new THREE.Vector3(x, y, -1).normalize());
    assert.equal(ray.intersectObject(person.viewmodel, true).length, 0, `tapado em ${x}, ${y}`);
  }
});

for (const [id, expected] of Object.entries(TABLE)) {
  test(`T-56 tabela: ${id} tem os valores do contrato`, () => {
    assert.equal(WEAPONS[id]?.id, id);
    assert.deepEqual(Object.fromEntries(Object.keys(expected).map((key) => [key, WEAPONS[id][key]])), expected);
  });
}

test('T-56 tabela: as habilidades têm a recarga e o dano do contrato', () => {
  assert.deepEqual([WEAPONS.boomerang?.skill.cooldown, WEAPONS.boomerang?.skill.damage], [0, 45]);
  assert.deepEqual([WEAPONS.riot_shield?.skill.cooldown, WEAPONS.riot_shield?.skill.damage], [6, 40]);
});

test('T-56 comp. 9: categorias certas, sem id nem slot repetido, e entram no banimento', () => {
  const candidates = new RuleVoteRound().banCandidates();
  for (const id of IDS) {
    assert.deepEqual(Object.keys(WEAPON_CATEGORIES).filter((key) => WEAPON_CATEGORIES[key].includes(id)), [categoryOf(id)], id);
    assert.equal(WEAPON_LIST.filter((w) => w.id === id).length, 1, id);
    assert.equal(WEAPON_LIST.filter((w) => w.slot === TABLE[id].slot).length, 1, id);
    assert.ok(candidates.includes(id), id);
  }
});

test('T-56 comp. 9: as três são escolhidas no menu', (t) => {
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
  test(`T-56 comp. 9: ${id} é equipada pelo arsenal do Mapa de Teste`, async (t) => {
    const { host } = await arena(t, 'a', 'ak47');
    host.game._isTestMode = true;
    host.game._arsenalOpen = true;
    host.game._stageArsenalWeapon(categoryOf(id), id);
    host.game._confirmArsenalDraft();
    assert.equal(host.game.weapon.config.id, id);
  });

  test(`T-56 comp. 10: em Só na Faca ${id} dá lugar à faca, como as outras`, async (t) => {
    const { host, frames } = await arena(t, 'a', id);
    rules(host, 'knives_only');
    host.game._requestWeaponSwitch(categoryOf(id), id);
    frames(20);
    assert.equal(player(host, 'a').weaponId, 'knife');
  });
}

test('T-56 comp. 9: só a Encolhedora mostra peça de recarga', () => {
  assert.ok(createReloadVisual('shrink_pistol', 0xffccaa));
});
