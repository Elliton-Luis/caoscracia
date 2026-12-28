// Task 55, comportamento 6: carga do Canhão Gauss e tiro através de uma parede.
import assert from 'node:assert/strict';
import test from 'node:test';
import { arena, ROLES, seconds } from './pack_weapons_5_range.js';

const near = (value, expected, slack = 3) => assert.ok(Math.abs(value - expected) <= slack, `${value}, esperado ${expected}`);
const FULL = seconds(1.4) + 4;

// Rival a 10 m, atrás das paredes pedidas.
async function behind(t, id, walls = [[-5.5, -5]]) {
  const game = await arena(t, id, 'gauss', { distance: 10 });
  walls.forEach((z) => game.wall({ z }));
  return game;
}

for (const [role, id] of ROLES) {
  // Dano = 75% de 30 + 85 x carga.
  for (const [frames, damage] of [[1, 23], [45, 55], [FULL, 86]]) {
    test(`T-55 comp. 6: o ${role} que segura ${frames} quadros com o Gauss fere ${damage}`, async (t) => {
      const game = await arena(t, id, 'gauss');
      game.heal(500);
      game.frames(frames, { [id]: { fire: true } });
      assert.equal(game.shots().length, 0, 'atirou antes de soltar');
      game.frames(3);
      assert.equal(game.shots().length, 1);
      near(500 - game.health(), damage, 4);
    });
  }

  test(`T-55 tabela: o Gauss do ${role} dá 1,3x na cabeça`, async (t) => {
    const game = await arena(t, id, 'gauss');
    game.heal(500);
    game.aim(0, 1.7, -6);
    game.charge(FULL);
    near(500 - game.health(), 113, 1.5);
  });

  for (const [frames, hurt] of [[38, false], [52, true]]) {
    test(`T-55 comp. 6: o Gauss do ${role} com ${frames} quadros ${hurt ? 'atravessa' : 'não atravessa'} a parede`, async (t) => {
      const game = await behind(t, id);
      game.heal(500);
      game.charge(frames);
      assert.equal(game.health() < 500, hurt, `vida ${game.health()}`);
    });
  }

  for (const [depth, damage] of [[0.3, 52], [1.2, 52], [1.35, 0]]) {
    test(`T-55 comp. 6: o Gauss cheio do ${role} dá ${damage} através de ${depth} m`, async (t) => {
      const game = await behind(t, id, [[-5 - depth, -5]]);
      game.charge(FULL);
      near(100 - game.health(), damage, 1.5);
    });
  }

  test(`T-55 Nunca: o Gauss do ${role} não atravessa duas paredes`, async (t) => {
    const game = await behind(t, id, [[-4.3, -4], [-6.3, -6]]);
    game.charge(FULL);
    assert.equal(game.health(), 100);
  });

  for (const [name, walls] of [['depois da parede', [[-3.5, -3]]], ['sem parede', []]]) {
    test(`T-55 comp. 6: o Gauss do ${role} fere só uma pessoa ${name}`, async (t) => {
      const game = await arena(t, id, 'gauss', { distance: 6 });
      walls.forEach((z) => game.wall({ z }));
      game.put('c', 0, -9);
      game.charge(FULL);
      assert.ok(game.health() < 100, 'não feriu o primeiro');
      assert.equal(game.health('c'), 100);
    });
  }

  // O alvo vai para o lugar impossível no quadro do disparo, antes que a física o devolva.
  for (const [name, start, z, y, aimY] of [['o chão do mapa', 0, -6, -4, -3], ['o muro externo', -24, -32, 0, 1]]) {
    test(`T-55 Nunca: o Gauss do ${role} não atravessa ${name}`, async (t) => {
      const game = await arena(t, id, 'gauss');
      game.floor();
      game.put(id, 0, start);
      game.aim(0, aimY, z);
      game.frames(FULL, { [id]: { fire: true } });
      game.put(game.targetId, 0, z, y);
      game.frames(3);
      assert.equal(game.shots().length, 1);
      assert.equal(game.health(), 100);
    });
  }

  test(`T-55 comp. 6: o Gauss do ${role} que segura na recarga carrega quando ela acaba`, async (t) => {
    const game = await arena(t, id, 'gauss');
    for (let i = 0; i < 3; i++) { game.charge(1); game.frames(seconds(1.1)); }
    assert.equal(game.shooter.game.weapon.reloading, true);
    game.heal(500);
    game.frames(seconds(4), { [id]: { fire: true } });
    game.frames(3);
    assert.equal(game.shots().length, 4);
    assert.ok(500 - game.health() > 80, `${500 - game.health()}`);
  });

  for (const [loss, lose] of [
    ['trocar de arma', (game) => { game.equip('melee', 'knife'); game.frames(20); game.equip('primary', 'gauss'); }],
    ['morrer', (game) => { game.kill(id); game.frames(seconds(12), { [id]: { fire: false } }); }],
    ['pausar', (game) => {
      const { input } = game.shooter.game;
      input.isLocked = false;
      input.onLockChange(false);
      game.frames(4);
      input.isLocked = true;
      input.onLockChange(true);
    }],
  ]) {
    test(`T-55 comp. 6: ${loss} apaga a carga do ${role} sem tiro`, async (t) => {
      const game = await arena(t, id, 'gauss');
      game.frames(60, { [id]: { fire: true } });
      lose(game);
      game.frames(30);
      assert.equal(game.shots().length, 0);
    });
  }
}
