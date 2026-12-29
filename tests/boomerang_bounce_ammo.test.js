// Task 73, comportamentos 10 a 14: o que volta vai para o pente, sem recarga.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../src/config.js';
import { MSG } from '../src/network/protocol.js';
import { rules } from './fake_party_game.js';
import { lone, ROLES, seconds } from './boomerang_bounce_range.js';
import { ID, ready } from './boomerang_gun_range.js';

const weapon = (game) => game.shooter.game.weapon;
const own = (game) => game.peerOf(game.me);

test('T-73 comp. 14: o resumo diz que os bumerangues quicam e voltam para o pente', () => {
  assert.match(WEAPONS[ID].summary, /quic/i);
  assert.match(WEAPONS[ID].summary, /volt/i);
  assert.match(WEAPONS[ID].summary, /pente/i);
  assert.doesNotMatch(WEAPONS[ID].summary, /recarreg|recarga/i);
});

for (const [role, id] of ROLES) {
  test(`T-73 comp. 10 e 11: o pente do ${role} sobe 1 a cada volta, na hora, sem passar de 6 e sem recarga`, async (t) => {
    const game = await lone(t, id);
    game.track.fire();
    assert.equal(weapon(game).ammo, 5);
    let [landed, back] = [null, null];
    game.track.run(3, {}, (i) => {
      assert.equal(weapon(game).reloading, false);
      if (landed === null && i > 0 && game.track.air(own(game)) === 0) landed = i;
      // O aviso do host chega ao convidado no quadro seguinte.
      if (landed !== null && i === landed + 2) back = weapon(game).ammo;
    });
    assert.equal(back, 6, 'não voltou na hora');
    assert.equal(weapon(game).ammo, 6);
    const shown = own(game).ui.filter(([name]) => name === 'updateWeapon').map(([, ammo]) => String(ammo));
    assert.equal(shown.at(-1), '6', `HUD: ${shown.slice(-4)}`);
  });

  test(`T-73 comp. 11: com o pente vazio o gatilho do ${role} espera o primeiro voltar, e a tecla R não faz nada`, async (t) => {
    const game = await lone(t, id);
    const input = { [id]: { fire: true } };
    let lowest = 6;
    let emptiedAt = null;
    let seventh = null;
    game.track.run(2.6, input, (i) => {
      lowest = Math.min(lowest, weapon(game).ammo);
      assert.equal(weapon(game).reloading, false, 'recarregou sozinho');
      assert.ok(weapon(game).ammo + game.track.air(own(game)) <= 6, 'mais de 6 entre pente e ar');
      own(game).game.input.onReloadPressed?.();
      if (emptiedAt === null && game.shots().length >= 6) emptiedAt = i;
      if (seventh === null && game.shots().length >= 7) seventh = i;
    });
    assert.equal(lowest, 0);
    assert.ok(seventh !== null, 'não atirou de novo quando o primeiro voltou');
    assert.ok((seventh - emptiedAt) / 64 < 1.8, `esperou ${(seventh - emptiedAt) / 64} s`);
  });

  test(`T-73 comp. 12: o ${role} que troca de arma acha no pente o que voltou`, async (t) => {
    const game = await lone(t, id);
    game.track.run(1, { [id]: { fire: true } });
    game.equip('secondary', 'pistol9mm');
    game.track.run(3);
    assert.equal(game.track.air(own(game)), 0, 'controle: ainda no ar');
    game.equip('primary', ID);
    assert.equal(weapon(game).ammo, 6);
  });

  test(`T-73 comp. 12: o ${role} que renasce tem o pente cheio`, async (t) => {
    const game = await lone(t, id);
    game.track.run(1, { [id]: { fire: true } });
    game.kill(id);
    game.frames(seconds(12));
    assert.equal(weapon(game).ammo, 6);
    assert.equal(weapon(game).reloading, false);
  });

  test(`T-73 comp. 13: o host aceita do ${role} os 6 que voltaram, logo em seguida`, async (t) => {
    const game = await ready(t, id);
    game.hold(0.9);
    game.wait(2.5);
    assert.equal(game.taken(), 144, 'controle: a 1ª rajada');
    game.heal(500);
    game.hold(0.9);
    game.wait(2.5);
    assert.equal(game.taken(), 144, 'a 2ª rajada não contou');
  });

  test(`T-73 comp. 13: com munição infinita o ${role} tem no máximo 12 no ar`, async (t) => {
    const game = await lone(t, id);
    for (const peer of game.peers) rules(peer, 'infinite_ammo');
    let most = 0;
    game.track.run(4, { [id]: { fire: true } }, () => game.peers.forEach((peer) => { most = Math.max(most, game.track.air(peer)); }));
    assert.ok(game.shots().length > 13, `só ${game.shots().length} tiros`);
    assert.ok(most >= 8 && most <= 12, `${most} no ar`);
  });
}

test('T-73 comp. 13: o convidado forjado não põe mais de 6 no ar', async (t) => {
  const game = await lone(t, 'b');
  const receive = game.host.game._onEventMessage.bind(game.host.game);
  let shot = null;
  game.host.game._onEventMessage = (peerId, msg) => {
    if (msg.type === MSG.SHOT && msg.weaponId === ID) shot ??= structuredClone(msg);
    return receive(peerId, msg);
  };
  // Longe, para os bumerangues forjados ficarem no ar.
  game.track.fire();
  assert.ok(shot, 'o convidado não mandou o tiro');
  let most = 0;
  game.track.run(1.2, {}, () => {
    receive('b', structuredClone(shot));
    most = Math.max(most, game.track.air(game.host));
  });
  assert.equal(most, 6, `${most} no ar no host`);
});
