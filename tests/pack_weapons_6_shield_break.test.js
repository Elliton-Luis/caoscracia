// Task 56, comportamentos 7 e 10: a vida do Escudo, a quebra e o conserto.
import assert from 'node:assert/strict';
import test from 'node:test';
import { recorded, ROLES, seconds, shielded } from './pack_weapons_6_range.js';

// 7 tiros de 34 passam dos 200; a vida do rival volta a 100.
const broken = (game) => { game.volley(7); game.heal(); };

// Os 5 primeiros tiros (170) são parados; o 6º quebra o Escudo sem deixar passar o excesso, e o 7º fere.
function lasts(game) {
  game.heal();
  game.volley(5);
  assert.equal(game.health(), 100, 'quebrou antes de 200');
  game.shoot();
  assert.equal(game.health(), 100, 'o excesso do tiro que quebra passou');
  game.shoot();
  assert.equal(game.health(), 74, 'aguentou mais que 200');
}

for (const [role, id] of ROLES) {
  test(`T-56 comp. 7: o Escudo aguenta 200 de dano do ${role}`, async (t) => {
    lasts(await shielded(t, id));
  });

  for (const [time, blocked] of [[7.3, false], [8.3, true]]) {
    test(`T-56 comp. 7: ${time} s depois de quebrado pelo ${role} o Escudo ${blocked ? 'volta' : 'não volta'}`, async (t) => {
      const game = await shielded(t, id);
      broken(game);
      game.wait(time);
      game.heal();
      game.shoot();
      assert.equal(game.health(), blocked ? 100 : 74);
    });
  }

  test(`T-56 comp. 7: o Escudo quebrado pelo ${role} volta cheio depois dos 8 s`, async (t) => {
    const game = await shielded(t, id);
    broken(game);
    game.wait(8.5);
    lasts(game);
  });

  test(`T-56 comp. 7: renascer devolve o Escudo cheio contra o ${role}`, async (t) => {
    const game = await shielded(t, id);
    broken(game);
    const spot = { x: game.body().x, z: game.body().z, yaw: game.body().yaw };
    game.kill(game.targetId);
    game.frames(seconds(12));
    assert.equal(game.body().alive, true);
    game.put(game.targetId, spot.x, spot.z);
    for (const peer of game.peers) peer.game.players.get(game.targetId).yaw = spot.yaw;
    const own = game.peerOf(game.targetId);
    own.game._requestWeaponSwitch('melee', 'riot_shield');
    game.frames(20);
    lasts(game);
  });

  test(`T-56 comp. 7: trocar de arma não conserta o Escudo quebrado pelo ${role}`, async (t) => {
    const game = await shielded(t, id);
    broken(game);
    const own = game.peerOf(game.targetId);
    // A pistola é a secundária do loadout: trocar para ela não esbarra na espera de 30 s.
    own.game._requestWeaponSwitch('secondary', 'pistol9mm');
    game.wait(1.5);
    assert.equal(own.game.weapon.config.id, 'pistol9mm');
    own.game._requestWeaponSwitch('melee', 'riot_shield');
    game.frames(20);
    assert.equal(own.game.weapon.config.id, 'riot_shield');
    game.shoot();
    assert.equal(game.health(), 74);
  });

  test(`T-56 comp. 7: o HUD de quem segura mostra o Escudo quebrado pelo ${role}`, async (t) => {
    const game = await shielded(t, id);
    const own = game.peerOf(game.targetId);
    const log = [];
    own.game.ui = recorded(own.game.ui, log);
    const seen = () => { log.length = 0; game.frames(30); return log.map((call) => JSON.stringify(call)); };
    const intact = new Set(seen());
    broken(game);
    game.wait(1);
    assert.ok(seen().some((call) => !intact.has(call)), 'o HUD é igual ao do Escudo inteiro');
  });

  test(`T-56 comp. 10: o Escudo para a bala mortal do ${role} e quebra`, async (t) => {
    const game = await shielded(t, id);
    game.equip('secondary', 'russian_roulette');
    game.frames(30);
    game.host.game.roulette.pull = () => 'lethal';
    game.shoot();
    assert.equal(game.health(), 100);
    game.host.game.roulette.pull = () => 'normal';
    game.frames(60);
    game.shoot();
    assert.equal(game.health(), 70);
  });
}
