// Task 55, comportamento 9: munição infinita, atordoamento, Balas Explosivas e Sinuca de Bala.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { rules, sentOf } from './fake_party_game.js';
import { arena, ROLES, seconds } from './pack_weapons_5_range.js';

// O que cada arma faz quando funciona.
const WORKS = {
  saw_launcher: (game) => game.health() < 500,
  harpoon: (game) => game.health() < 500,
  gauss: (game) => game.health() < 500,
  grapple_gun: (game, id) => game.body(id).z < -1,
};

async function ready(t, id, weaponId) {
  const game = await arena(t, id, weaponId);
  game.heal(500);
  if (weaponId === 'grapple_gun') {
    game.put(game.targetId, 20, 0);
    game.wall({ z: [-16, -15] });
    game.aim(0, 1.6, -15);
  } else game.aim(0, weaponId === 'saw_launcher' ? 1.6 : 1, -6);
  return game;
}

const pull = (game, id) => { game.frames(2, { [id]: { fire: true } }); game.frames(seconds(0.3)); };

for (const weaponId of Object.keys(WORKS)) {
  for (const [role, id] of ROLES) {
    for (const rule of ['explosive_shots', 'pinball']) {
      test(`T-55 comp. 9: ${weaponId} do ${role} funciona com ${rule}`, async (t) => {
        const game = await ready(t, id, weaponId);
        for (const peer of game.peers) rules(peer, rule);
        pull(game, id);
        assert.ok(WORKS[weaponId](game, id));
      });
    }

    test(`T-55 comp. 9: ${weaponId} do ${role} não recarrega com munição infinita`, async (t) => {
      const game = await ready(t, id, weaponId);
      for (const peer of game.peers) rules(peer, 'infinite_ammo');
      for (let i = 0; i < 7; i++) { pull(game, id); game.frames(seconds(1.2)); }
      assert.equal(game.shooter.game.weapon.reloading, false);
      assert.ok(game.shooter.game.weapon.hasInfiniteAmmo);
      pull(game, id);
      assert.equal(game.shooter.game.weapon.reloading, false);
    });

    test(`T-55 comp. 9: o ${role} atordoado não usa ${weaponId}`, async (t) => {
      const game = await ready(t, id, weaponId);
      for (const peer of game.peers) peer.game.players.get(id).oddStatus.stun = Number.MAX_SAFE_INTEGER;
      for (const peer of game.peers) peer.game.players.get(id).oddStatus.startle = Number.MAX_SAFE_INTEGER;
      pull(game, id);
      assert.equal(game.health(), 500);
      assert.equal(game.discs().length, 0);
      assert.ok(Math.hypot(game.body(id).x, game.body(id).z) < 0.05, 'foi puxado');
      assert.equal(sentOf(game.host, MSG.SHOT).length, 0);
    });
  }
}
