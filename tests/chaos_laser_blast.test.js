// Task 63, comportamentos 9 a 13: a rajada do botão direito. O atirador está em [0, 0] e mira -z.
// Suposição: o botão direito (e o toque de mirar) é input.onScopeToggle.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { damagesOf, sentOf } from './fake_party_game.js';
import { hold as equip, skill } from './pack_weapons_6_range.js';
import { grenade, ID, laser, player, pulse, ROLES, seconds, setAll, SLAM } from './chaos_laser_range.js';
import { at, peak, ready } from './chaos_laser_blast_range.js';

for (const [role, id] of ROLES) {
  test(`T-63 comp. 9: o botão direito do ${role} solta a rajada e não aproxima a mira`, async (t) => {
    const game = await ready(t, id);
    const push = peak(game);
    assert.ok(push.h > 40, `empurrão ${push.h}`);
    assert.equal(game.peerOf(id).game._isAiming, false);
  });

  for (const [name, meters, degrees, hit] of [['a 13 m', 13, 0, true], ['a 15 m', 15, 0, false],
    ['a 30 graus', 8, 30, true], ['a 30 graus do outro lado', 8, -30, true], ['a 41 graus', 8, 41, false],
    ['atrás', 4, 180, false]]) {
    test(`T-63 comp. 9: rival ${name} ${hit ? 'é' : 'não é'} empurrado pela rajada do ${role}`, async (t) => {
      const game = await ready(t, id, at(meters, degrees));
      const push = peak(game);
      if (!hit) return assert.ok(push.h < 0.01, `empurrado ${push.h}`);
      const { x, z } = at(meters, degrees);
      assert.ok((push.vx * x + push.vz * z) / (push.h * meters) > 0.95, `direção ${push.vx}, ${push.vz}`);
    });
  }

  for (const [meters, low, high] of [[2, 65, 77], [13, 43, 53]]) {
    test(`T-63 comp. 10: a rajada do ${role} joga de ${low} a ${high} m/s a ${meters} m, e para cima`, async (t) => {
      const game = await ready(t, id, at(meters));
      const push = peak(game);
      assert.ok(push.h >= low && push.h <= high, `empurrão ${push.h}`);
      assert.ok(push.up > 2, `levante ${push.up}`);
    });
  }

  test(`T-63 comp. 9: o cone da rajada do ${role} segue a mira e pega todos`, async (t) => {
    const game = await ready(t, id, { x: 6, z: 0 });
    game.put('c', 8, 2);
    game.aim(6, 1.2, 0);
    game.frames(2);
    // "c" não tem máquina no estande: vale o aviso de empurrão que o host manda para ele.
    const pushes = () => sentOf(game.peers[0], MSG.WEAPON_EFFECT).filter((msg) => msg.targetId === 'c').length;
    const before = pushes();
    assert.ok(peak(game).vx > 40);
    assert.equal(pushes(), before + 1);
  });

  test(`T-63 comp. 10 e Nunca: só a batida fere, uma vez por voo (rajada do ${role})`, async (t) => {
    const game = await ready(t, id);
    game.wall({ x: [-10, 10], z: [-17, -16] });
    peak(game);
    assert.equal(game.health(), 100, 'a rajada feriu sem batida');
    game.frames(seconds(2));
    assert.equal(game.health(), 100 - SLAM);
  });

  test(`T-63 comp. 10: rival já encostado na parede não perde vida na rajada do ${role}`, async (t) => {
    const game = await ready(t, id);
    game.wall({ x: [-10, 10], z: [-7.4, -6.35] });
    peak(game);
    game.frames(seconds(2));
    assert.equal(game.health(), 100);
  });

  for (const first of ['raio', 'rajada']) {
    test(`T-63 Nunca: ${first} primeiro e o outro depois ferem uma batida só por voo (${role})`, async (t) => {
      const game = await ready(t, id);
      for (const peer of game.peers) peer.game.mapData.size = 60;
      if (first === 'raio') { pulse(game); peak(game); } else { peak(game); pulse(game); }
      game.frames(seconds(2));
      assert.equal(damagesOf(game.peers[0], 'Raio do Caos').length, 1);
      assert.equal(game.health(), 100 - SLAM);
    });
  }

  const refusals = [
    ['o rival atrás da parede', (game) => game.wall({ x: [-10, 10], z: [-4, -3] })],
    ['o companheiro', (game) => { setAll(game, id, { teamId: 'blue' }); setAll(game, game.targetId, { teamId: 'blue' }); }],
    ['o protegido do respawn', (game) => setAll(game, game.targetId,
      { spawnProtectionTimer: 5, hasMovedSinceSpawn: false })],
    ['o morto', (game) => game.kill(game.targetId)],
    ['com quem atira assustado', (game) => game.peers.forEach((peer) => {
      const own = player(peer, id);
      own.oddStatus = { ...own.oddStatus, startle: 1e12 };
    })],
    ['com a partida encerrada', (game) => game.peers[0].game._hostEndMatch()],
  ];
  // Controle das recusas: o "comp. 9", o mesmo cenário sem o impedimento.
  for (const [name, block] of refusals) {
    test(`T-63 Nunca: a rajada do ${role} não empurra ${name}`, async (t) => {
      const game = await ready(t, id);
      block(game);
      game.frames(2);
      const push = peak(game);
      assert.ok(push.h < 0.01, `empurrado ${push.h}`);
    });
  }

  test(`T-63 comp. 9: a rajada do ${role} espera 1,5 s`, async (t) => {
    const game = await ready(t, id);
    assert.ok(peak(game).h > 40, 'controle: a primeira não saiu');
    const again = (wait) => {
      game.frames(seconds(wait));
      game.put(game.targetId, 0, -6);
      game.frames(2);
      return peak(game).h;
    };
    assert.ok(again(0.6) < 0.01, 'saiu antes de 1,5 s');
    assert.ok(again(0.9) > 40, 'não voltou depois de 1,5 s');
  });

  test(`T-63 comp. 9: o ${role} vê a espera da rajada no indicador de habilidade`, async (t) => {
    const game = await ready(t, id);
    // O estande grava cada chamada de tela em "peer.ui".
    const log = game.peerOf(id).ui;
    let start = 0;
    const waiting = () => log.slice(start).some(([name, rem]) => name === 'updateSkillHud' && rem > 0 && rem <= 1.5);
    game.frames(5);
    assert.equal(waiting(), false, 'controle: já mostrava espera');
    start = log.length;
    skill(game, id);
    game.frames(5);
    assert.ok(waiting(), JSON.stringify(log.slice(-3)));
  });

  test(`T-63 comp. 6 e 10: a rajada do ${role} empurra a granada do cone sem estourar`, async (t) => {
    const game = await ready(t, id, { x: 20, z: 0 });
    const inside = grenade(game, { x: 2, y: 1.2, z: -6 });
    const outside = grenade(game, { x: 10, y: 1.2, z: 3 }, { id: 'v', wait: 2 });
    skill(game, id);
    game.frames(3);
    const { x, z, vx, vz } = inside.get();
    assert.ok(Math.hypot(vx, vz) >= 34, `velocidade ${Math.hypot(vx, vz)}`);
    assert.ok(vz < -25 && vx > 5 && x > 2 && z < -6.5, `${vx}, ${vz}`);
    assert.ok(Math.hypot(outside.get().vx, outside.get().vz) < 0.01, 'fora do cone');
  });

  test(`T-63 comp. 9: outra arma na mão do ${role} não solta rajada`, async (t) => {
    const game = await ready(t, id);
    setAll(game, id, { weaponSwitchReadyAt: 0 });
    equip(game, id, 'primary', 'ak47');
    assert.ok(peak(game).h < 0.01);
    setAll(game, id, { weaponSwitchReadyAt: 0 });
    equip(game, id, 'primary', ID);
    assert.ok(peak(game).h > 40, 'controle: o raio não voltou a soltar');
  });
}
