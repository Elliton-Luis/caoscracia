// Task 55, comportamento 5: o Gancho puxa quem atirou até a superfície.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PLAYER } from '../src/config.js';
import { arena, ROLES, seconds } from './pack_weapons_5_range.js';

// Parede com a face em z = face; o atirador parte de z = 20 e mira nela.
async function hook(t, id, face = -10, height = 4) {
  const game = await arena(t, id, 'grapple_gun');
  game.put(id, 0, 20);
  game.put(game.targetId, 20, 0);
  game.wall({ y: [0, 14], z: [face - 1, face] });
  game.aim(0, height, face);
  return game;
}

const speed = (game, id) => { const b = game.body(id); return Math.hypot(b.vx, b.vy, b.vz); };

for (const [role, id] of ROLES) {
  test(`T-55 comp. 5: o Gancho do ${role} puxa a 26 m/s e solta ao chegar, fora da parede`, async (t) => {
    const game = await hook(t, id);
    game.trigger();
    game.frames(8);
    assert.ok(Math.abs(speed(game, id) - 26) < 2, `${speed(game, id)} m/s`);
    let closest = Infinity;
    game.frames(seconds(2), {}, () => { closest = Math.min(closest, game.body(id).z - -10); });
    assert.ok(closest >= PLAYER.RADIUS - 0.02, `entrou na parede: ${closest}`);
    assert.ok(closest < 2.5, `não chegou: ${closest}`);
    assert.ok(speed(game, id) < 8, 'continua puxando');
  });

  for (const [face, pulls] of [[-14, true], [-16.5, false]]) {
    test(`T-55 comp. 5: o Gancho do ${role} ${pulls ? 'alcança' : 'não alcança'} ${20 - face} m`, async (t) => {
      const game = await hook(t, id, face, 1.6);
      game.trigger();
      game.frames(12);
      assert.equal(game.body(id).z < 18, pulls, `z=${game.body(id).z}`);
      assert.equal(game.shooter.game.weapon.ammo, 1);
    });
  }

  test(`T-55 comp. 5: o Gancho do ${role} que erra gasta a carga`, async (t) => {
    const game = await hook(t, id);
    game.aim(0, 60, 0);
    game.trigger();
    game.frames(12);
    assert.equal(game.shooter.game.weapon.ammo, 1);
    assert.ok(Math.hypot(game.body(id).x, game.body(id).z - 20) < 0.05);
  });

  test(`T-55 comp. 5: pular solta o Gancho do ${role} e mantém a velocidade`, async (t) => {
    const game = await hook(t, id, -10, 8);
    game.trigger();
    game.frames(16);
    game.frames(2, { [id]: { jump: true } });
    const before = game.body(id).vy;
    game.frames(1);
    const flat = Math.hypot(game.body(id).vx, game.body(id).vz);
    game.frames(9);
    assert.ok(game.body(id).vy < before - 1, 'a gravidade não voltou: continua preso');
    assert.ok(flat > 16, `perdeu a velocidade: ${flat}`);
  });

  test(`T-55 comp. 5: bater num obstáculo solta o Gancho do ${role}`, async (t) => {
    const game = await hook(t, id);
    game.trigger();
    game.frames(6);
    game.wall({ y: [0, 14], z: [8, 9] });
    game.frames(seconds(1), {}, () => assert.ok(game.body(id).z >= 9 + PLAYER.RADIUS - 0.02, 'entrou no obstáculo'));
    assert.ok(speed(game, id) < 8, 'continua puxando');
  });

  test(`T-55 comp. 5 e Nunca: a morte solta o Gancho do ${role}`, async (t) => {
    const game = await hook(t, id);
    game.trigger();
    game.frames(6);
    game.kill(id);
    game.frames(seconds(12));
    assert.equal(game.body(id).alive, true, 'não renasceu');
    const { x, z } = game.body(id);
    game.frames(30);
    assert.ok(Math.hypot(game.body(id).x - x, game.body(id).z - z) < 0.3, 'o puxão voltou depois de renascer');
    for (const peer of game.peers) assert.ok(!game.rope(peer, game.body(id), { x: 0, z: -10 }), `corda em ${peer.id}`);
  });

  test(`T-55 comp. 5: o Gancho do ${role} não puxa pessoas nem fere`, async (t) => {
    const game = await arena(t, id, 'grapple_gun');
    game.trigger();
    game.frames(seconds(1));
    assert.equal(game.health(), 100);
    assert.ok(Math.abs(game.body(game.targetId).z + 6) < 0.05, 'puxou o rival');
  });

  test(`T-55 comp. 5: o Gancho do ${role} dá 2 tiros e recarrega em 3 s`, async (t) => {
    const game = await arena(t, id, 'grapple_gun');
    game.aim(0, 60, 0);
    game.trigger();
    game.frames(seconds(1));
    game.trigger();
    assert.equal(game.shooter.game.weapon.ammo, 0);
    game.frames(seconds(2.8));
    assert.equal(game.shooter.game.weapon.reloading, true);
    game.frames(seconds(0.4));
    assert.equal(game.shooter.game.weapon.ammo, 2);
  });
}
