// Task 56, "Nunca": o convidado forja golpes, investidas e acertos; o host decide.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { arena, seconds, shielded } from './pack_weapons_6_range.js';

const strike = (weaponId, victims, dir = { x: 0, y: 0, z: -1 }) => ({
  type: MSG.MELEE_ATTACK, attackerId: 'b', weaponId, isSkill: true, origin: { x: 0, y: 1.6, z: 0 }, dir,
  hits: victims.map((victimId) => ({ victimId, isHead: true, isBackstab: true, point: { x: 0, y: 1, z: -1 } })),
});

async function forge(t, weaponId, { distance = 10, dir, victims = ['a'], times = 1, setup = () => {} } = {}) {
  const game = await arena(t, 'b', weaponId, { distance });
  game.heal(500, 'a');
  game.heal(500, 'c');
  setup(game);
  for (let i = 0; i < times; i++) game.host.game._onEventMessage('b', structuredClone(strike(weaponId, victims, dir)));
  game.frames(seconds(3.3));
  return game;
}

test('T-56 Nunca: o acerto de Bumerangue que o convidado inventa não vale', async (t) => {
  // Arremesso para o lado contrário do rival.
  const game = await forge(t, 'boomerang', { dir: { x: 0, y: 0, z: 1 } });
  assert.equal(game.health('a'), 500);
});

test('T-56 Nunca: o acerto de Bumerangue atrás da parede não vale', async (t) => {
  const game = await forge(t, 'boomerang', { setup: (g) => g.wall({ z: [-6, -5] }) });
  assert.equal(game.health('a'), 500);
});

// Task 61: sem recarga, cabem dois voos seguidos nos 3,3 s. Cada voo acerta no máximo duas vezes (34 cada).
test('T-56 Nunca: cinco pedidos de arremesso juntos não ferem mais que dois arremessos seguidos', async (t) => {
  const game = await forge(t, 'boomerang', { times: 5 });
  assert.ok([432, 398, 364].includes(game.health('a')), `vida ${game.health('a')}`);
});

test('T-56 comp. 8 e Nunca: a investida forjada não fere quem está a 20 m', async (t) => {
  const game = await forge(t, 'riot_shield', { distance: 20 });
  assert.equal(game.health('a'), 500);
});

test('T-56 comp. 8 e Nunca: a investida forjada não fere atrás da parede', async (t) => {
  const game = await forge(t, 'riot_shield', { distance: 4, setup: (g) => g.wall({ z: [-2.5, -2] }) });
  assert.equal(game.health('a'), 500);
});

test('T-56 comp. 8 e Nunca: a investida forjada fere no máximo um rival', async (t) => {
  const game = await forge(t, 'riot_shield', { distance: 2, victims: ['a', 'c'], setup: (g) => g.put('c', 0.6, -2) });
  assert.ok(1000 - game.health('a') - game.health('c') <= 30, `${game.health('a')} e ${game.health('c')}`);
});

test('T-56 Nunca: o Escudo que só o convidado diz segurar não para o tiro', async (t) => {
  const game = await arena(t, 'a', 'ak47');
  game.body('b').setWeaponModel('riot_shield');
  game.guest.game.players.get('b').yaw = Math.PI;
  game.host.game._onEventMessage('b', { type: MSG.WEAPON_EFFECT, kind: 'shield', targetId: 'b', weaponId: 'riot_shield' });
  game.trigger();
  assert.equal(game.health('b'), 74);
});

test('T-56 comp. 7 e Nunca: o convidado não conserta o próprio Escudo quebrado', async (t) => {
  const game = await shielded(t, 'a');
  game.volley(7);
  game.heal();
  game.guest.game.players.get('b').oddStatus = {};
  game.host.game._onEventMessage('b', { type: MSG.WEAPON_EFFECT, kind: 'shield_repair', targetId: 'b',
    weaponId: 'riot_shield', health: 200 });
  game.shoot();
  assert.equal(game.health(), 74);
});
