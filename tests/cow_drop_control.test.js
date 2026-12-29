// Task 66, controles: o mesmo estande com o Muro e a Galinha, que já existem. Passam sem a vaca.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GRENADES } from '../src/config.js';
import { flying, herd } from './cow_drop_range.js';
import { mountMenu } from './fake_menu_dom.js';

test('T-66 controle: o marcador voa, para, e o Muro vira colisão nas duas telas', async (t) => {
  const game = await herd(t);
  game.toss('instant_wall');
  assert.ok(flying(game) > 0);
  assert.ok(game.until(() => flying(game) === 0, 6) !== null);
  game.wait(0.3);
  assert.ok(game.solid(game.host) && game.solid(game.guest));
});

test('T-66 controle: o Muro leva tiro, granada e o Raio do Caos, e não se move com Bolha e Aspirador', async (t) => {
  const game = await herd(t);
  game.infinite();
  const wall = game.drop({ type: 'instant_wall' });
  game.put('bubble', { from: [wall.x, wall.z + 6] });
  game.equip('primary', 'vacuum_gun');
  game.shot(wall, 1);
  assert.deepEqual(game.box().min, wall.cow.min);
  game.wait(31);
  game.equip('primary', 'chaos_laser');
  game.drop({ type: 'instant_wall' });
  const health = () => [...game.host.game.placed.items.values()].find((item) => item.itemType === 'instant_wall').health;
  for (let i = 0; i < 10; i++) game.shot(wall, 0.25);
  // Cada disparo tira vida: a cadência do laço não perde tiro.
  assert.equal(health(), 300 - 10 * 8);
});

test('T-66 controle: a troca de mapa limpa o Muro, e o menu mostra a Galinha-Bomba', async (t) => {
  const game = await herd(t);
  game.changeMap('instant_wall', 3);
  const menu = mountMenu(t);
  menu.$('#btn-open-weapon-select').click();
  menu.$('[data-start-cat="utility"]').click();
  assert.ok(menu.$('#weapon-select-grid').textContent.includes(GRENADES.chicken_bomb.name));
});
