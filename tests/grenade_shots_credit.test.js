// Task 50: de quem é o utilitário e de quem é a eliminação.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../src/config.js';
import { createShotMessage, MSG } from '../src/network/protocol.js';
import { at, range, relay, SPOT } from './grenade_range.js';
import { player, sentOf } from './fake_party_game.js';

test('T-50 decisão: quem estoura o utilitário leva o dano e a eliminação', async (t) => {
  const game = await range(t, { weaponId: 'sniper' });
  game.stand('c', 1.5, -6);
  game.spawn('frag', SPOT, { owner: 'c' });
  player(game.host, 'c').health = 10;
  game.fire();
  assert.deepEqual(sentOf(game.host, MSG.DAMAGE).map((m) => [m.attackerId, m.victimId]), [['a', 'c']]);
  assert.equal(sentOf(game.host, MSG.DEATH)[0]?.attackerId, 'a');
});

test('T-50 decisão: quem empurrou por último vira o dono do utilitário', async (t) => {
  const game = await range(t);
  game.spawn('frag', SPOT, { owner: 'c', fuse: 1 });
  game.fire();
  relay(game.host, game.guest);
  game.stand('c', 1.5, -6);
  game.step(50, () => game.hold(SPOT));
  assert.deepEqual(sentOf(game.host, MSG.DAMAGE).map((m) => [m.attackerId, m.victimId]), [['a', 'c']]);
});

test('T-50 Nunca: o tiro forjado com dano 0 não empurra nem troca o dono', async (t) => {
  const game = await range(t, { shooterId: 'b', weaponId: 'cloak_device' });
  game.spawn('frag', SPOT, { owner: 'c', fuse: 1 });
  const pellet = { hitPoint: at(0, 0, 0.28), hitGrenadeId: 'u', distance: 5.72 };
  game.host.game._onEventMessage('b', createShotMessage('b', 'cloak_device', { x: 0, y: 1.6, z: 0 }, [pellet]));
  assert.deepEqual([game.get(game.host).vx, game.get(game.host).vz], [0, 0]);
  game.stand('c', 1.5, -6);
  game.step(50, () => game.hold(SPOT));
  assert.deepEqual(sentOf(game.host, MSG.DAMAGE).map((m) => [m.attackerId, m.victimId]), [['c', 'c']]);
});

test('T-50 decisão: o míssil que mata o rival e estoura o utilitário ao lado fica com a eliminação', async (t) => {
  const game = await range(t);
  game.spawn('frag', at(1.5), { owner: 'b' });
  game.stand('c', SPOT.x - 1.5, SPOT.z, SPOT.y - 0.9);
  player(game.host, 'c').health = 10;
  const { damage, splashRadius, projectileSpeed } = WEAPONS.bazooka;
  const rocket = game.host.game.world.spawnRocket({ id: 'r', shooterId: 'a', ownerDeaths: 0, weaponId: 'bazooka',
    origin: at(-0.5), direction: { x: 1, y: 0, z: 0 }, speed: projectileSpeed, splashRadius, damage });
  game.host.game._hostDetonateRocket(rocket, SPOT);
  game.step(3);
  assert.equal(game.explosions().length, 1);
  assert.deepEqual(sentOf(game.host, MSG.DEATH).map((m) => [m.attackerId, m.victimId, m.weaponId]), [['a', 'c', 'bazooka']]);
});
