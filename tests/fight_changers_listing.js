// Task 65, tabela e comportamento 12, iguais para as quatro armas: dados, menu, Mapa de Teste, sorteios, arte e som.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS, WEAPON_CATEGORIES, WEAPON_LIST } from '../src/config.js';
import { GUN_GAME_WEAPONS } from '../src/gun_game.js';
import { LOTTERY_EFFECTS } from '../src/lottery_shot.js';
import { Player } from '../src/player.js';
import { CHAOS_RULES, RuleVoteRound } from '../src/rule_vote.js';
import { createWeaponIconDataURL } from '../src/textures.js';
import { mountMenu } from './fake_menu_dom.js';
import { rules } from './fake_party_game.js';
import { player, ready, shoot } from './fight_changers_range.js';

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

// Formato da arma montada: vértices e posição de cada peça.
function shape(root) {
  const parts = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o.isMesh) parts.push([...o.geometry.attributes.position.array, ...o.matrixWorld.elements].join(','));
  });
  return parts.join(';');
}

export function listing(id, category, expected) {
  // A arte vem primeiro: ícone e relevo ficam em cache no processo.
  test(`T-65 comp. 12: ${id} tem ícone e arte própria em 1ª e 3ª pessoa`, (t) => {
    const previous = globalThis.document;
    globalThis.document = { createElement: () => pixelCanvas() };
    t.after(() => { globalThis.document = previous; });
    const all = [...new Set([...WEAPON_LIST.map((w) => w.id), id, 'arma_sem_desenho'])];
    const views = {
      icon: (weaponId) => createWeaponIconDataURL(weaponId),
      viewmodelWeapon: (weaponId) => {
        const person = new Player({ id: 'x', name: 'x', isLocal: true, weaponId });
        person.createViewmodel();
        return shape(person.viewmodelWeapon);
      },
      remoteWeaponMesh: (weaponId) => shape(new Player({ id: 'x', name: 'x', isLocal: false, weaponId }).remoteWeaponMesh),
    };
    for (const [name, draw] of Object.entries(views)) {
      const own = draw(id);
      assert.deepEqual(all.filter((other) => other !== id && draw(other) === own), [], name);
    }
  });

  test(`T-65 tabela: ${id} tem os dados do contrato`, () => {
    assert.equal(WEAPONS[id]?.id, id);
    assert.deepEqual(Object.fromEntries(Object.keys(expected).map((key) => [key, WEAPONS[id][key]])), expected);
    assert.equal(WEAPONS[id].category, category);
    assert.equal(WEAPON_LIST.filter((w) => w.slot === expected.slot).length, 1);
    assert.equal(WEAPON_CATEGORIES.primary.at(-1), 'chaos_laser', 'o Raio do Caos deixou de ser o último');
  });

  test(`T-65 comp. 12: ${id} está na categoria, no banimento, e fora do Gun Game e da Loteria`, () => {
    assert.ok(WEAPON_CATEGORIES[category].includes(id));
    assert.ok(new RuleVoteRound().banCandidates().includes(id));
    assert.equal(GUN_GAME_WEAPONS.includes(id), false);
    assert.equal(LOTTERY_EFFECTS.some((effect) => effect.source === id), false);
  });

  test(`T-65 comp. 12: ${id} é escolhida no menu`, (t) => {
    const menu = mountMenu(t);
    menu.$('#btn-open-weapon-select').click();
    menu.$(`[data-start-cat="${category}"]`).click();
    menu.$(`[data-start-weapon="${id}"]`).click();
    menu.$('#btn-create').click();
    assert.equal(menu.ui.selectedLoadout[category], id);
  });

  test(`T-65 comp. 12: ${id} é equipada no Mapa de Teste e sorteada ao eliminar`, async (t) => {
    const game = await ready(t, 'a', 'ak47');
    const [host] = game.peers;
    host.game._isTestMode = true;
    host.game._arsenalOpen = true;
    host.game._stageArsenalWeapon(category, id);
    host.game._confirmArsenalDraft();
    assert.equal(host.game.weapon.config.id, id);
    host.game._isTestMode = false;
    rules(host, Object.keys(CHAOS_RULES).find((rule) => CHAOS_RULES[rule].effects?.randomWeaponOnKill));
    const drawn = new Set();
    const steps = WEAPON_LIST.length * 2;
    for (let i = 0; i < steps && !drawn.has(id); i++) {
      host.game._switchLocalWeapon('ak47');
      game.frames(1);
      game.heal(100);
      Math.random.mock.mockImplementation(() => (i + 0.5) / steps);
      game.kill(game.targetId, 'a');
      drawn.add(player(host, 'a').weaponId);
    }
    assert.ok(drawn.has(id), `nunca saiu: ${[...drawn]}`);
  });

  for (const [role, shooter] of [['host', 'a'], ['convidado', 'b']]) {
    test(`T-65 comp. 12: o disparo de ${id} do ${role} tem som nas duas telas`, async (t) => {
      const game = await ready(t, shooter, id);
      const heard = game.peers.map((peer) => {
        const calls = [];
        const { audio } = peer.game;
        peer.game.audio = new Proxy({}, { get: (_, key) => (typeof audio[key] === 'function'
          ? (...args) => { if (/^play/.test(key)) calls.push(key); return audio[key](...args); } : audio[key]) });
        return calls;
      });
      shoot(game);
      for (const calls of heard) assert.ok(calls.length > 0, 'sem som');
    });
  }
}
