// Task 51, comportamentos 4 e 5: carga do Arco Composto, com o Game real no host e no convidado.
import assert from 'node:assert/strict';
import test from 'node:test';
import { duel, recorded, ROLES } from './pack_weapons_1_range.js';

// Segura "frames" quadros de 1/64 s e solta.
function shoot(game, frames) {
  game.play(true, frames);
  game.play(false, 3);
}

const near = (value, expected, slack = 4) => assert.ok(Math.abs(value - expected) <= slack, `${value}, esperado ${expected}`);

for (const [role, id] of ROLES) {
  // [quadros, carga esperada, dano esperado]: dano = 75% de 22 + 66 x carga.
  for (const [frames, charge, damage] of [[1, 0.02, 17], [29, 0.5, 41], [58, 1, 66], [160, 1, 66]]) {
    test(`T-51 comp. 4 e 6: o ${role} que segura ${frames} quadros atira com carga ${charge}`, async (t) => {
      const game = await duel(t, id, 'compound_bow');
      game.play(true, frames);
      assert.equal(game.times.length, 0, 'atirou antes de soltar');
      game.play(false, 3);
      assert.equal(game.times.length, 1);
      near(game.shots()[0].charge, charge, 0.06);
      near(100 - game.health(), damage);
    });
  }

  // [quadros, distância, acerta]: alcance = 30 + 90 x carga.
  for (const [frames, distance, hits] of [[1, 27, true], [1, 36, false], [29, 68, true], [29, 82, false],
    [60, 115, true], [60, 120.2, true], [60, 125, false]]) {
    test(`T-51 comp. 4: a flecha do ${role} com ${frames} quadros ${hits ? 'chega' : 'não chega'} a ${distance} m`, async (t) => {
      const game = await duel(t, id, 'compound_bow', { distance });
      shoot(game, frames);
      assert.equal(game.times.length, 1);
      assert.equal(game.health() < 100, hits);
    });
  }

  test(`T-51 comp. 4: o HUD do ${role} muda enquanto a carga cresce`, async (t) => {
    const game = await duel(t, id, 'compound_bow');
    const log = [];
    game.shooter.game.ui = recorded(game.shooter.game.ui, log);
    const seen = (fire, frames) => { log.length = 0; game.play(fire, frames); return log.map((c) => JSON.stringify(c)); };
    const idle = new Set(seen(false, 20));
    const half = seen(true, 29).filter((call) => !idle.has(call));
    assert.ok(half.length > 0, 'o HUD não mostra a carga');
    const full = seen(true, 29).filter((call) => !idle.has(call));
    assert.ok(full.some((call) => !half.includes(call)), 'a carga no HUD não cresce');
  });

  test(`T-51 comp. 5: o ${role} que segura na recarga carrega quando ela acaba`, async (t) => {
    const game = await duel(t, id, 'compound_bow');
    shoot(game, 60);
    game.heal();
    // Sobram 0,55 s de recarga; depois dela são ~0,3 s de carga.
    game.play(true, 55);
    game.play(false, 3);
    assert.equal(game.times.length, 2);
    near(game.shots()[1].charge, 0.33, 0.15);
  });

  test(`T-51 comp. 4 e 6: o 2º tiro com carga cheia do ${role} também dá 66`, async (t) => {
    const game = await duel(t, id, 'compound_bow');
    shoot(game, 60);
    game.play(false, 40);
    game.heal();
    shoot(game, 60);
    assert.equal(game.times.length, 2);
    near(100 - game.health(), 66, 1);
  });
}
