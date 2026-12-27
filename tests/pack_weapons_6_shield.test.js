// Task 56, comportamento 6: o que o Escudo de Choque para e o que passa.
import assert from 'node:assert/strict';
import test from 'node:test';
import { face, ROLES, shielded } from './pack_weapons_6_range.js';

const degrees = (value) => (value * Math.PI) / 180;

for (const [role, id] of ROLES) {
  for (const [angle, blocked] of [[0, true], [55, true], [-55, true], [66, false], [-66, false], [90, false], [180, false]]) {
    test(`T-56 comp. 6: tiro do ${role} a ${angle} graus da frente ${blocked ? 'é parado' : 'fere'}`, async (t) => {
      const game = await shielded(t, id, { angle: degrees(angle) });
      game.shoot();
      assert.equal(game.health(), blocked ? 100 : 66);
    });
  }

  test(`T-56 comp. 6: o Escudo também protege a cabeça do tiro do ${role}`, async (t) => {
    const game = await shielded(t, id);
    game.shoot(1.7);
    assert.equal(game.health(), 100);
  });

  test(`T-56 comp. 6: o tiro do ${role} parado solta faíscas nas duas telas`, async (t) => {
    const game = await shielded(t, id);
    game.shoot();
    for (const peer of game.peers) assert.ok(game.deflections(peer.id).length > 0, `sem faísca em ${peer.id}`);
  });

  for (const [from, angle, hurt] of [['de frente', 0, false], ['pelas costas', 180, true]]) {
    test(`T-56 comp. 6: a faca arremessada pelo ${role} ${from} ${hurt ? 'fere' : 'é parada'}`, async (t) => {
      const game = await shielded(t, id, { angle: degrees(angle) });
      game.equip('primary', 'throwing_knives');
      game.frames(30);
      game.aim(0, 1.2, -6);
      game.trigger();
      game.frames(60);
      assert.equal(game.health() < 100, hurt, `vida ${game.health()}`);
    });
  }

  test(`T-56 comp. 6: a explosão do ${role} de frente fere`, async (t) => {
    const game = await shielded(t, id);
    game.equip('primary', 'bazooka');
    game.frames(30);
    game.heal(500);
    game.aim(0, 1, -6);
    game.trigger();
    game.frames(60);
    assert.ok(game.health() < 500);
  });

  test(`T-56 comp. 6: o golpe do ${role} de frente fere`, async (t) => {
    const game = await shielded(t, id);
    game.put(id, 0, -4.4);
    game.equip('melee', 'knife');
    game.frames(30);
    game.aim(0, 1, -6);
    game.trigger();
    assert.ok(game.health() < 100);
  });

  test(`T-56 comp. 6: o fogo fere quem segura o Escudo de frente para o ${role}`, async (t) => {
    const game = await shielded(t, id);
    game.host.game._addFirePatch({ id: 'fogo', point: { x: 0, y: 0, z: -5.5 }, duration: 3, shooterId: id });
    game.wait(1.5);
    assert.ok(game.health() < 100);
  });

  test(`T-56 comp. 6: virado de costas depois, o rival do ${role} leva o tiro`, async (t) => {
    const game = await shielded(t, id);
    game.shoot();
    face(game, game.targetId, 0);
    game.shoot();
    assert.equal(game.health(), 66);
  });
}
