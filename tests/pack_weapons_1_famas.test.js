// Task 51, comportamento 1: a FAMAS dá 3 tiros por clique. Também a cadência máxima das outras armas novas.
import assert from 'node:assert/strict';
import test from 'node:test';
import { duel, inject, ROLES, shotMessage } from './pack_weapons_1_range.js';
import { match, player } from './fake_party_game.js';

for (const [role, id] of ROLES) {
  test(`T-51 comp. 1: um clique do ${role} dá 3 tiros com 70 ms entre eles, e 81 de dano`, async (t) => {
    const { click, play, times, health, shooter } = await duel(t, id, 'famas');
    click();
    play(false, 40);
    assert.equal(times.length, 3);
    for (const gap of [times[1] - times[0], times[2] - times[1]]) assert.ok(gap >= 60 && gap <= 100, `${gap} ms`);
    assert.equal(shooter.game.weapon.ammo, 27);
    assert.equal(health(), 100 - 81);
  });

  test(`T-51 comp. 1: o ${role} que segura o gatilho dá só 3 tiros`, async (t) => {
    const { play, times } = await duel(t, id, 'famas');
    play(true, 120);
    assert.equal(times.length, 3);
  });

  test(`T-51 comp. 1: com 2 balas no pente o clique do ${role} dá 2 tiros`, async (t) => {
    const { click, play, times, shooter } = await duel(t, id, 'famas');
    shooter.game.weapon.ammo = 2;
    shooter.game.weapon.ammoByWeapon.set('famas', 2);
    click();
    play(false, 40);
    assert.equal(times.length, 2);
    assert.equal(shooter.game.weapon.reloading, true);
  });
}

// [arma, ms recusado, ms aceito] depois do tiro anterior.
for (const [id, early, onTime] of [['famas', 40, 50], ['compound_bow', 520, 1600], ['russian_roulette', 550, 575],
  ['taser', 2600, 2750]]) {
  test(`T-51 Nunca cadência: o host recusa ${id} do convidado aos ${early} ms e aceita aos ${onTime} ms`, async (t) => {
    const host = await match(t);
    const fire = (afterMs) => {
      for (const victim of ['b', 'c']) player(host, victim).health = 100;
      return inject(host, shotMessage(id, 'c'), afterMs);
    };
    assert.equal(fire(0), true);
    assert.equal(fire(early), false);
    assert.equal(fire(onTime - early), true);
  });
}
