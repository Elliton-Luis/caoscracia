// Task 52, comportamentos 6 e 7 e as decisões: dados, menu, sorteios, Gun Game, arte colorida e confete.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS, WEAPON_CATEGORIES, WEAPON_LIST } from '../src/config.js';
import { GUN_GAME_WEAPONS } from '../src/gun_game.js';
import { RuleVoteRound } from '../src/rule_vote.js';
import { createWeaponIconDataURL } from '../src/textures.js';
import { mountMenu } from './fake_menu_dom.js';
import { forced, relay } from './lottery_gun_range.js';

// Canvas falso: o "PNG" é o tamanho; as cores pintadas ficam em "colors".
function paintCanvas(colors) {
  const canvas = { width: 0, height: 0 };
  const context = { fillStyle: '', fillRect() { colors.add(context.fillStyle); } };
  canvas.getContext = () => context;
  canvas.toDataURL = () => `${canvas.width}x${canvas.height}`;
  return canvas;
}

// Família da cor no arco-íris; cinza, branco e preto não contam.
function family(color) {
  const hex = /^#([0-9a-f]{6}|[0-9a-f]{3})(?:[0-9a-f]{2})?$/i.exec(color)?.[1];
  const [r, g, b] = (hex ? hex.match(hex.length === 6 ? /../g : /./g).map((h) => parseInt(h.padEnd(2, h), 16))
    : color.match(/\d+/g).map(Number)).map((n) => n / 255);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  if (delta < 0.35) return null;
  const sector = max === r ? ((g - b) / delta + 6) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  const hue = sector * 60;
  return [['vermelho', 14], ['laranja', 40], ['amarelo', 70], ['verde', 170], ['azul', 250], ['roxo', 325], ['vermelho', 360]]
    .find(([, end]) => hue <= end)[0];
}

test('T-52 comp. 7: a arte 64x36 usa as seis cores do arco-íris', (t) => {
  const previous = globalThis.document;
  const colors = new Set();
  globalThis.document = { createElement: () => paintCanvas(colors) };
  t.after(() => { globalThis.document = previous; });
  assert.equal(createWeaponIconDataURL('lottery_gun'), '64x36');
  const found = new Set([...colors].map(family).filter(Boolean));
  assert.deepEqual([...found].sort(), ['amarelo', 'azul', 'laranja', 'roxo', 'verde', 'vermelho']);
});

test('T-52 decisões: Loteria é primária, slot 65, com os valores do contrato', () => {
  const expected = { id: 'lottery_gun', name: 'Loteria', slot: 65, magSize: 4, reloadTime: 2, rpm: 70, automatic: false,
    summary: 'Cada tiro sai um efeito: bala, míssil, molotov, flash... · 4' };
  const weapon = WEAPONS.lottery_gun;
  assert.deepEqual(Object.fromEntries(Object.keys(expected).map((key) => [key, weapon?.[key]])), expected);
  assert.deepEqual(Object.keys(WEAPON_CATEGORIES).filter((key) => WEAPON_CATEGORIES[key].includes('lottery_gun')), ['primary']);
  assert.equal(WEAPON_LIST.filter((w) => w.id === 'lottery_gun').length, 1);
  assert.equal(WEAPON_LIST.filter((w) => w.slot === 65).length, 1);
});

test('T-52 comp. 6: está no menu (o mesmo do Mapa de Teste) e nas regras; o Gun Game não muda', (t) => {
  const menu = mountMenu(t);
  menu.$('#btn-open-weapon-select').click();
  menu.$('[data-start-cat="primary"]').click();
  menu.$('[data-start-weapon="lottery_gun"]').click();
  menu.$('#btn-create').click();
  assert.equal(menu.ui.selectedLoadout.primary, 'lottery_gun');
  assert.ok(new RuleVoteRound().banCandidates().includes('lottery_gun'));
  assert.equal(GUN_GAME_WEAPONS.includes('lottery_gun'), false);
});

// Cores que um tiro manda desenhar, ou "objeto na cena", em cada tela.
function drawing(peer) {
  const { world } = peer.game;
  const seen = { colors: new Set(), children: world.scene.children.length };
  for (const name of ['addImpactSparks', 'addTracer']) {
    const original = world[name];
    world[name] = (...args) => {
      seen.colors.add(args[2]);
      return original.apply(world, args);
    };
  }
  return () => world.scene.children.length > seen.children || seen.colors.size >= 3;
}

test('T-52 comp. 7: um tiro que não faz nada ainda solta confete colorido nas duas telas', async (t) => {
  const game = await forced(t);
  game.wait(2.5);
  game.clear();
  const screens = [drawing(game.host), drawing(game.guest)];
  game.roll(game.values.confete);
  game.click({ x: 0, y: 30, z: -3 });
  relay(game.host, game.guest);
  assert.deepEqual(screens.map((drew) => drew()), [true, true]);
});
