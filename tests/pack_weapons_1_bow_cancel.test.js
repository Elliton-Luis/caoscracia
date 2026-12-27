// Task 51, comportamento 5 e "o Arco nunca atira sozinho depois que a carga foi cancelada".
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { both, drive, duel, ROLES } from './pack_weapons_1_range.js';
import { player, sentOf } from './fake_party_game.js';

const VOTE = { stage: 'rules', activeRules: [], bannedWeapons: [], remainingMs: 1000 };
// Cada perda acontece com o gatilho preso; o botão solta antes de o controle voltar.
const LOSSES = [
  ['trocar de arma', ({ equip, shooter, play }) => {
    equip('secondary', shooter.game.loadout.secondary);
    play(true, 4);
    play(false, 4);
    equip('primary', 'compound_bow');
  }],
  ['morrer', ({ host, targetId, shooterId, play, shooter }) => {
    host.game._hostProcessHit(targetId, shooterId, 999, false, false, 'ak47');
    play(true, 4, true);
    assert.equal(player(shooter, shooterId).alive, false);
    play(false, 640, true);
    assert.equal(player(shooter, shooterId).alive, true);
  }],
  ['pausar', ({ input, play }) => {
    input.isLocked = false;
    input.onLockChange(false);
    play(true, 8);
    play(false, 2);
    input.isLocked = true;
    input.onLockChange(true);
  }],
  ['a votação abrir', ({ shooter, play }) => {
    shooter.game._applyRuleVoteState({ ...VOTE, options: ['infinite_ammo'] });
    play(true, 4);
    play(false, 4);
    shooter.game._applyRuleVoteState({ ...VOTE, options: [] });
  }],
];

for (const [role, id] of ROLES) {
  for (const [loss, lose] of LOSSES) {
    test(`T-51 comp. 5 e Nunca: ${loss} apaga a carga do ${role} sem tiro`, async (t) => {
      const game = await duel(t, id, 'compound_bow');
      game.play(true, 40);
      lose(game);
      game.play(false, 120);
      assert.equal(game.shots().filter((shot) => shot.weaponId === 'compound_bow').length, 0);
    });
  }

  test(`T-51 comp. 5 e Nunca: o choque apaga a carga do ${role} sem tiro`, async (t) => {
    // O outro lado usa o Taser; "role" é quem segura o Arco.
    const attackerId = id === 'a' ? 'b' : 'a';
    const game = await duel(t, attackerId, 'taser');
    const holder = game.victim;
    holder.game._setupBindings();
    holder.game.input.isLocked = true;
    holder.game._requestWeaponSwitch('primary', 'compound_bow');
    both(game, 30);
    drive(holder, { fire: true });
    both(game, 30);
    drive(game.shooter, { fire: true });
    both(game, 3);
    assert.ok(game.health() < 100, 'o Taser não acertou');
    drive(game.shooter);
    both(game, 20);
    drive(holder);
    both(game, 120);
    assert.equal(sentOf(game.host, MSG.SHOT).filter((shot) => shot.shooterId === id).length, 0);
  });
}
