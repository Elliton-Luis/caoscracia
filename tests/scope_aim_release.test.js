// Task 48 comp. 7: saídas da mira que o jogo dispara sozinho voltam ao nível 1.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../src/config.js';
import { idleInput } from './fake_party_game.js';
import { setup } from './scope_aim_peer.js';

const HIP_FOV = 75;

async function aimAtSecondLevel(t) {
  const s = await setup(t);
  s.hold('sniper');
  s.aim(2);
  assert.deepEqual([s.scoped(), s.fov()], [true, 11]);
  return s;
}

const assertAimRemoved = (s) => assert.deepEqual([s.scoped(), s.local.isAiming], [false, false]);

test('T-48 comp. 7: a recarga automática tira a mira e a próxima começa no nível 1', async (t) => {
  const s = await aimAtSecondLevel(t);
  s.game.weapon.ammo = 1;

  s.game.input.getMoveInput = () => ({ ...idleInput(), fire: true });
  s.wait(100);
  s.game.input.getMoveInput = idleInput;
  s.wait(6000);

  assert.equal(s.game.weapon.ammo, WEAPONS.sniper.magSize, 'a recarga não aconteceu');
  assertAimRemoved(s);
  assert.equal(s.fov(), HIP_FOV);
  s.aim();
  assert.equal(s.fov(), 26);
});

test('T-48 comp. 7: abrir a votação de regra tira a mira', async (t) => {
  const s = await aimAtSecondLevel(t);

  s.game._roomMode = 'democracy'; // só a sala Democracia vota por pedido
  s.game.input.onRequestRuleVote();

  assert.equal(s.game._ruleVoteOpen, true, 'a votação não abriu');
  assertAimRemoved(s);
  s.game._resetRuleRound();
  s.wait(800);
  assert.equal(s.fov(), HIP_FOV);
  s.aim();
  assert.equal(s.fov(), 26);
});

test('T-48 comp. 7: a troca de mapa por votação tira a mira', async (t) => {
  const s = await aimAtSecondLevel(t);

  s.game._applyMapChange('outro');

  assertAimRemoved(s);
  s.wait(800);
  assert.equal(s.fov(), HIP_FOV);
  s.aim();
  assert.equal(s.fov(), 26);
});
